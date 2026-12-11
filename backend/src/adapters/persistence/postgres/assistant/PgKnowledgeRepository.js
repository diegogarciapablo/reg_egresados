import { isDeepStrictEqual } from "node:util";
import { corpusRole, corpusTables, assertRestrictedRole } from "./roles.js";
import { normalize } from "../../../../application/assistant/text.js";

export class PgKnowledgeRepository {
  constructor(pool, scope, { evaluation = false } = {}) {
    this.pool = pool;
    this.scope = scope;
    this.evaluation = evaluation;
    this.schema = corpusTables(scope);
    this.view = this.schema + "." + (evaluation ? "current_fragments" : "published_fragments");
  }

  async assertReady() {
    await assertRestrictedRole(this.pool, corpusRole(this.evaluation ? "eval" : "read", this.scope), [this.view], [this.schema]);
    await this.pool.query("SELECT id FROM " + this.view + " LIMIT 0");
  }

  async verifyIndex(guides) {
    const expected = guides.flatMap(({ metadata, hash, destination, fragments }) => fragments.map(fragment => ({
      id: metadata.id, title: metadata.titulo, module: metadata.modulo, destination, version: metadata.version,
      status: metadata.estado, hash, ...fragment,
    })));
    const search = expected.map(row => ({ id: row.id, section: row.section, ordinal: row.ordinal,
      title: normalize(`${row.title} ${row.module}`), heading: normalize(row.heading), content: normalize(row.content) }));
    const { rows } = await this.pool.query(`
      SELECT f.id, f.title, f.module_id AS module, f.destination_id AS destination, f.version,
        f.editorial_status AS status, f.hash, f.section_id AS section, f.ordinal, f.heading, f.content,
        f.search_vector = (setweight(to_tsvector('pg_catalog.spanish', e.title), 'A') ||
          setweight(to_tsvector('pg_catalog.spanish', e.heading), 'B') ||
          setweight(to_tsvector('pg_catalog.spanish', e.content), 'D')) AS vector_ok
      FROM ${this.view} f LEFT JOIN jsonb_to_recordset($1::jsonb)
        AS e(id text, section text, ordinal int, title text, heading text, content text)
        ON e.id = f.id AND e.section = f.section_id AND e.ordinal = f.ordinal`, [JSON.stringify(search)]);
    const key = row => `${row.id}/${row.section}/${row.ordinal}`;
    const remaining = new Map(expected.map(fragment => [key(fragment), fragment]));
    for (const { vector_ok, ...row } of rows) {
      const identifier = key(row);
      if (!vector_ok || !isDeepStrictEqual(row, remaining.get(identifier))) {
        throw new Error(`Índice incompatible (${this.scope}): ${identifier}`);
      }
      remaining.delete(identifier);
    }
    if (remaining.size) throw new Error(`Fragmento ausente en el índice (${this.scope}): ${remaining.keys().next().value}`);
    return { documents: guides.length, fragments: expected.length };
  }

  async search({ terms, phrase, modules, preferredGuides, section, limit = 18 }) {
    const words = terms.filter(word => /^[a-z0-9]{2,40}$/.test(word));
    if (!words.length) return [];
    const { rows } = await this.pool.query(`
      WITH search AS (
        SELECT to_tsquery('pg_catalog.spanish', $1) AS relaxed,
               websearch_to_tsquery('pg_catalog.spanish', $2) AS focused
      ), ranked AS (
        SELECT f.id, f.module_id AS module, f.destination_id AS destination, f.title,
               f.section_id AS section, f.heading, f.content, f.version, f.hash, f.ordinal,
               ts_rank_cd(f.search_vector, s.relaxed, 32) * 4
                 + CASE WHEN f.search_vector @@ s.focused THEN .2 ELSE 0 END
                 + CASE WHEN f.module_id = ANY($3::text[]) THEN .28 ELSE 0 END
                 + CASE WHEN f.id = ANY($4::text[]) THEN .28 ELSE 0 END
                 + CASE WHEN f.id = $8 THEN .85 ELSE 0 END
                 + CASE WHEN f.section_id = $5 THEN .07 ELSE 0 END AS score
        FROM ${this.view} f CROSS JOIN search s
        WHERE f.search_vector @@ s.relaxed
          AND ($6::boolean OR f.editorial_status = 'aprobada')
      )
      SELECT * FROM ranked ORDER BY score DESC, id, section, ordinal LIMIT $7
    `, [words.join(" | "), normalize(phrase), modules, preferredGuides, section, this.evaluation, limit, preferredGuides[0] ?? null]);
    return rows;
  }

  async sections(id, hash) {
    const { rows } = await this.pool.query(`
      SELECT id, hash, version, module_id AS module, destination_id AS destination,
        section_id AS section, heading, content, ordinal FROM ${this.view}
      WHERE id=$1 AND hash=$2 AND ($3::boolean OR editorial_status='aprobada')
      ORDER BY section_id, ordinal LIMIT 25
    `, [id, hash, this.evaluation]);
    return rows;
  }

  async guide(id) {
    const { rows } = await this.pool.query(`
      SELECT heading,content FROM ${this.view}
      WHERE id=$1 AND ($2::boolean OR editorial_status='aprobada')
      ORDER BY ordinal LIMIT 25`, [id, this.evaluation]);
    return rows;
  }

  async approvedGuide(id, version) {
    const { rows } = await this.pool.query(`
      SELECT id, title, version, destination_id AS destination, section_id AS section, heading, content
      FROM ${this.view} WHERE id=$1 AND version=$2 AND editorial_status='aprobada'
      ORDER BY ordinal LIMIT 25`, [id, version]);
    return rows;
  }
}
