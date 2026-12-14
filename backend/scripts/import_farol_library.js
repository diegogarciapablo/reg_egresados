import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import pg from "pg";
import { z } from "zod";
import { env } from "../src/config/env.js";
import { labDatabase } from "../src/adapters/persistence/postgres/assistant/roles.js";
import { AssistantCatalogs } from "../src/application/assistant/registries.js";
import { defaultCorpusRoot } from "../src/application/assistant/runtime.js";
import { buildStudioScope } from "../src/application/assistant/studioRuntime.js";
import { cleanEditorial, kinds, validateDraft } from "../src/application/assistant/studioRules.js";
import { key, scopeSchema } from "../src/application/assistant/catalogSchemas.js";

const manifestSchema = z.strictObject({
  version: z.literal(1),
  records: z.array(z.strictObject({
    scope: scopeSchema, kind: z.enum(kinds), id: key.min(2), revision: z.number().int().positive(),
    payload: z.record(z.string(), z.unknown()),
    state: z.enum(["borrador", "revision", "aprobado_local", "retirado"]),
    active: z.boolean(),
  }).refine(row => !row.active || row.state === "aprobado_local")).max(2000),
});

function databaseOptions(database) {
  const { host, port, user, password } = env.db;
  return { host, port, user, password, database, connectionTimeoutMillis: 5000 };
}

export async function importFarolLibrary(input, { author, reviewer, dryRun = false }) {
  if (env.db.database === labDatabase) throw new Error("El importador debe ejecutarse desde un portal existente.");
  const { records } = manifestSchema.parse(input);
  if (!records.length) return { inserted: 0, existing: 0, dryRun };
  z.uuid().parse(author);
  if (reviewer) z.uuid().parse(reviewer);
  if (reviewer && reviewer === author) throw new Error("El editor y el revisor deben ser distintos.");
  const portal = new pg.Client(databaseOptions(env.db.database));
  const library = new pg.Client(databaseOptions(labDatabase));
  try {
    await portal.connect();
    if (!(await portal.query("SELECT to_regclass('public.portal_sessions') IS NOT NULL AS ready")).rows[0]?.ready) {
      throw new Error("El destino no es el portal migrado.");
    }
    const actors = [author, ...(reviewer ? [reviewer] : [])];
    const { rowCount } = await portal.query(
      "SELECT id FROM users WHERE id=ANY($1::uuid[]) AND role='admin' AND is_active", [actors],
    );
    if (rowCount !== actors.length) throw new Error("Los responsables editoriales deben ser administradores activos.");
    const catalogs = new AssistantCatalogs(defaultCorpusRoot);
    await catalogs.reload();
    await library.connect();
    await library.query("BEGIN");
    try {
      await library.query("SELECT pg_advisory_xact_lock(191814, 34)");
      let inserted = 0;
      let existing = 0;
      const unique = new Set();
      for (const row of records) {
        const { scope, kind, id, revision, payload, state, active } = row;
        const ref = [scope, kind, id, revision];
        const identifier = ref.join("/");
        if (unique.has(identifier)) throw new Error("Revisión repetida en el manifiesto: " + identifier);
        unique.add(identifier);
        cleanEditorial(payload);
        const { rows: [previous] } = await library.query(`SELECT payload,state,active,author,reviewer
          FROM assistant_studio.versions WHERE scope=$1 AND kind=$2 AND object_id=$3 AND revision=$4`, ref);
        const rowReviewer = state === "aprobado_local" ? reviewer ?? null : null;
        if (previous) {
          if (!isDeepStrictEqual(previous, { payload, state, active, author, reviewer: rowReviewer })) {
            throw new Error("El destino ya contiene una revisión diferente: " + identifier);
          }
          existing++;
          continue;
        }
        if (kind === "skill" && payload.type === "farol_skill_package") {
          // La validación de compilación y la activación se realizan en el portal.
          throw new Error("Verifica en Assistant Studio el paquete " + id + " antes de publicarlo.");
        }
        await library.query(`INSERT INTO assistant_studio.versions
          (scope,kind,object_id,revision,payload,state,active,author,reviewer)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [...ref, JSON.stringify(payload), state, active, author, rowReviewer]);
        inserted++;
      }
      for (const scope of new Set(records.map(row => row.scope))) {
        const { rows } = await library.query(`SELECT scope,kind,object_id AS id,revision,payload
          FROM assistant_studio.versions WHERE scope=$1 AND active ORDER BY kind,object_id`, [scope]);
        const base = buildStudioScope(catalogs.forScope(scope), scope, rows, "simulado");
        for (const item of records.filter(row => row.scope === scope)) validateDraft(item, base);
      }
      await library.query(dryRun ? "ROLLBACK" : "COMMIT");
      return { inserted, existing, dryRun };
    } catch (error) {
      await library.query("ROLLBACK");
      throw error;
    }
  } finally {
    await Promise.allSettled([library.end(), portal.end()]);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: {
      manifest: { type: "string" }, author: { type: "string" }, reviewer: { type: "string" }, "dry-run": { type: "boolean" },
    } });
    if (!values.manifest) throw new Error("Indica el manifiesto revisado con --manifest.");
    const input = JSON.parse(await readFile(values.manifest, "utf8"));
    console.info(JSON.stringify(await importFarolLibrary(input, {
      author: values.author, reviewer: values.reviewer, dryRun: values["dry-run"],
    })));
  } catch (error) {
    console.error("Importación de Farol rechazada:", error.code ?? error.message);
    process.exitCode = 1;
  }
}
