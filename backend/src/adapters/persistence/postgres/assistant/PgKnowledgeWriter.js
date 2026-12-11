import { corpusRole, corpusTables, assertRestrictedRole } from "./roles.js";
import { normalize } from "../../../../application/assistant/text.js";

export class PgKnowledgeWriter {
  constructor(pool, scope) {
    this.pool = pool;
    this.scope = scope;
    this.schema = corpusTables(scope);
  }

  async publish(guides) {
    const schema = this.schema;
    const relations = ["documents", "versions", "fragments"].map(name => schema + "." + name);
    await assertRestrictedRole(this.pool, corpusRole("ingest", this.scope), relations, [schema], true);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await this.publishWithClient(client, guides);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async publishWithClient(client, guides) {
    const schema = this.schema;
    const result = { unchanged: 0, updated: 0, retired: 0, fragments: 0 };
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [schema]);
    for (const { metadata, hash, destination, source, fragments } of guides) {
      const { id, modulo, titulo, version, estado, revision_codigo } = metadata;
      const { rows: [current] } = await client.query(`
        SELECT d.module_id, d.destination_id, d.retired_at, v.hash, v.source_ref
        FROM ${schema}.documents d LEFT JOIN ${schema}.versions v ON v.document_id=d.id AND v.active
        WHERE d.id=$1
      `, [id]);
      if (current?.hash === hash && !current.retired_at && current.destination_id === destination
          && current.module_id === modulo && current.source_ref === source) {
        result.unchanged++;
        continue;
      }
      await client.query(`
        INSERT INTO ${schema}.documents(id,module_id,destination_id) VALUES($1,$2,$3)
        ON CONFLICT(id) DO UPDATE SET module_id=EXCLUDED.module_id, destination_id=EXCLUDED.destination_id, retired_at=NULL
      `, [id, modulo, destination]);
      await client.query(`UPDATE ${schema}.versions SET active=false WHERE document_id=$1 AND active`, [id]);
      const inserted = await client.query(`
        INSERT INTO ${schema}.versions(document_id,hash,version,title,editorial_status,source_ref,code_revision,active)
        VALUES($1,$2,$3,$4,$5,$6,$7,true)
        ON CONFLICT(document_id,hash) DO NOTHING
      `, [id, hash, version, titulo, estado, source, revision_codigo]);
      if (!inserted.rowCount) {
        await client.query(`UPDATE ${schema}.versions SET active=true, source_ref=$3 WHERE document_id=$1 AND hash=$2`,
          [id, hash, source]);
      } else {
        for (const fragment of fragments) {
          await client.query(`
            INSERT INTO ${schema}.fragments(document_id,hash,section_id,ordinal,heading,content,search_title,search_heading,search_body)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
          `, [id, hash, fragment.section, fragment.ordinal, fragment.heading, fragment.content,
            normalize(titulo + " " + modulo), normalize(fragment.heading), normalize(fragment.content)]);
        }
        result.fragments += fragments.length;
      }
      result.updated++;
    }
    const withdrawn = await client.query(`
      UPDATE ${schema}.documents SET retired_at=now() WHERE retired_at IS NULL AND NOT (id=ANY($1::text[]))
    `, [guides.map(guide => guide.metadata.id)]);
    result.retired = withdrawn.rowCount;
    return result;
  }
}
