import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import { env } from "../src/config/env.js";
import { assistantMigrations, assistantRoles, portalAssistantEnvironment } from "../src/application/assistant/portalConfig.js";
import { assistantPool, corpusRole, labDatabase } from "../src/adapters/persistence/postgres/assistant/roles.js";
import { AssistantCatalogs } from "../src/application/assistant/registries.js";
import { defaultCorpusRoot } from "../src/application/assistant/runtime.js";
import { collectGuides } from "../src/application/assistant/ingestion.js";
import { PgKnowledgeWriter } from "../src/adapters/persistence/postgres/assistant/PgKnowledgeWriter.js";
import { scopes } from "../src/application/assistant/policy.js";

export async function setupPortalFarol(environment = process.env) {
  const configuration = portalAssistantEnvironment(environment);
  if (env.db.database === labDatabase) throw new Error("La base de egresados y la biblioteca de Farol deben ser distintas.");
  const connection = { host: configuration.host, port: configuration.port, user: env.db.user,
    password: env.db.password, connectionTimeoutMillis: 5000 };
  const control = new pg.Client({ ...connection, database: env.db.database });
  const library = new pg.Client({ ...connection, database: labDatabase });
  try {
    await control.connect();
    await control.query("SELECT pg_advisory_lock(191814, 33)");
    const { rows: [role] } = await control.query("SELECT rolsuper FROM pg_roles WHERE rolname=session_user");
    if (!role?.rolsuper) throw new Error("La preparación requiere el operador de PostgreSQL.");
    const { rowCount } = await control.query("SELECT 1 FROM pg_database WHERE datname=$1", [labDatabase]);
    if (!rowCount) await control.query('CREATE DATABASE "red_alumni_ai_lab"');
    await library.connect();
    await library.query("BEGIN");
    try {
      const { rows: [info] } = await library.query(`SELECT current_database() AS db,
        current_setting('server_version_num')::int / 10000 AS major,
        to_regclass('public.graduates') IS NULL AS isolated,
        to_regclass('assistant_control.migrations') IS NOT NULL AS initialized`);
      if (info.db !== labDatabase || info.major !== 16 || !info.isolated) throw new Error("Destino de Farol inválido.");
      let initialized = info.initialized;
      for (const migration of assistantMigrations) {
        if (initialized && (await library.query(
          "SELECT 1 FROM assistant_control.migrations WHERE version=$1", [migration],
        )).rowCount) continue;
        const sql = await readFile(new URL("../migrations/assistant/" + migration + ".sql", import.meta.url), "utf8");
        // La conexión del operador ya comprobó el destino. Se conserva el resto de la guardia original.
        await library.query(sql.replace("session_user <> 'assistant_lab_owner'",
          "NOT (SELECT rolsuper FROM pg_roles WHERE rolname=session_user)"));
        initialized = true;
        console.info("Farol · migración " + migration);
      }
      for (const name of assistantRoles) {
        const { rows: [role] } = await library.query(`SELECT NOT (rolsuper OR rolbypassrls OR rolinherit OR
          rolcreaterole OR rolcreatedb OR rolreplication) AND rolcanlogin
          AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member=r.oid) AS safe,
          format('ALTER ROLE %I PASSWORD %L', $1::text, $2::text) AS ddl
          FROM pg_roles r WHERE rolname=$1`, [name, configuration.passwords[name]]);
        if (!role?.safe) throw new Error("Rol de Farol incompatible: " + name);
        await library.query(role.ddl);
      }
      await library.query("COMMIT");
    } catch (error) {
      await library.query("ROLLBACK");
      throw error;
    }

    const catalogs = new AssistantCatalogs(defaultCorpusRoot);
    await catalogs.reload();
    for (const scope of scopes) {
      const role = corpusRole("ingest", scope);
      const pool = assistantPool({ ...configuration, user: role, password: configuration.passwords[role], max: 1, portal: true });
      try {
        const guides = await collectGuides(catalogs, scope, { evaluation: true });
        const result = await new PgKnowledgeWriter(pool, scope).publish(guides);
        console.info(JSON.stringify({ scope, ...result }));
      } finally {
        await pool.end();
      }
    }
  } finally {
    await Promise.allSettled([library.end(), control.end()]);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await setupPortalFarol().catch(error => {
    console.error("Preparación de Farol rechazada:", error.code ?? error.message);
    process.exitCode = 1;
  });
}
