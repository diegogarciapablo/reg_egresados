import path from "node:path";
import { fileURLToPath } from "node:url";
import { scopes } from "../src/application/assistant/policy.js";
import { AssistantCatalogs } from "../src/application/assistant/registries.js";
import { ingestCorpus } from "../src/application/assistant/ingestion.js";
import { assistantLabEnabled, defaultCorpusRoot } from "../src/application/assistant/runtime.js";
import { assistantPool, corpusRole } from "../src/adapters/persistence/postgres/assistant/roles.js";
import { PgKnowledgeWriter } from "../src/adapters/persistence/postgres/assistant/PgKnowledgeWriter.js";

async function main() {
  if (!assistantLabEnabled(process.env)) throw new Error("La ingesta requiere el modo de laboratorio.");
  const [scope, mode, ...extra] = process.argv.slice(2);
  if (!scopes.includes(scope) || !["--evaluacion-local", "--aprobadas"].includes(mode) || extra.length) {
    throw new Error("Indica público (publico), graduados o admin y un único modo de ingesta.");
  }
  const user = corpusRole("ingest", scope);
  const pool = assistantPool({
    host: process.env.ASSISTANT_PGHOST, port: Number(process.env.ASSISTANT_PGPORT ?? 5432),
    user, password: process.env["ASSISTANT_" + user.toUpperCase() + "_PASSWORD"], max: 1,
  });
  try {
    const catalogs = new AssistantCatalogs(defaultCorpusRoot);
    await catalogs.reload();
    const result = await ingestCorpus(catalogs, scope, new PgKnowledgeWriter(pool, scope), {
      evaluation: mode === "--evaluacion-local",
    });
    console.info(JSON.stringify({ scope, ...result }));
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    console.error("No se pudo completar la ingesta local del asistente. Comprueba el modo, la configuración y el catálogo.");
    process.exitCode = 1;
  });
}
