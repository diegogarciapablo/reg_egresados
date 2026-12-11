import { createHmac, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { scopes } from "../src/application/assistant/policy.js";
import { assistantPool, corpusRole, labDatabase, labHost, labOwner } from "../src/adapters/persistence/postgres/assistant/roles.js";

const bootstrapPassword = process.env.ASSISTANT_LAB_BOOTSTRAP_PASSWORD;
const isLab = process.env.NODE_ENV === "test" && Boolean(bootstrapPassword);
const migrations = ["020_assistant_lexical", "021_assistant_llm_budget", "022_assistant_studio", "023_assistant_actions", "024_assistant_specialists",
  "025_assistant_workflows", "026_assistant_budget_metrics", "027_assistant_working_memory", "028_assistant_visual_fixture"];
const labRoles = [...scopes.flatMap(scope => ["ingest", "eval", "read"].map(kind => corpusRole(kind, scope))),
  "ai_events", "ai_evaluator", "ai_llm_budget", "ai_studio", "ai_studio_signal", "ai_actions",
  ...scopes.map(scope => "ai_catalog_" + scope)];

export function labPassword(role) {
  if (!isLab) throw new Error("Laboratorio no autorizado.");
  return createHmac("sha256", bootstrapPassword).update(role).digest("base64url");
}

export function labEnvironment() {
  return {
    PATH: process.env.PATH, NODE_ENV: "test", ASSISTANT_MODE: "laboratorio", ASSISTANT_ENABLED: "true",
    ASSISTANT_PGHOST: labHost, ASSISTANT_PGPORT: "5432",
    SESSION_SECRET: randomBytes(32).toString("base64url"), DB_HOST: "127.0.0.1",
    DB_USER: "sin_conexion_en_pruebas", DB_NAME: "sin_conexion_en_pruebas",
    DB_PASSWORD: randomBytes(24).toString("base64url"),
    ...Object.fromEntries(labRoles.map(role => ["ASSISTANT_" + role.toUpperCase() + "_PASSWORD", labPassword(role)])),
  };
}

export async function prepareLab() {
  if (!isLab) throw new Error("Laboratorio no autorizado.");
  const pool = assistantPool({ host: labHost, user: labOwner, password: bootstrapPassword, max: 1 });
  const db = await pool.connect();
  const result = { database: labDatabase, applied: [], alreadyApplied: [] };
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [migrations[0]]);
    const { rows: [info] } = await db.query(`
      SELECT current_database() AS db, session_user AS role, current_setting('server_version_num') AS v,
        to_regclass('public.graduates') IS NULL AS isolated,
        to_regclass('assistant_control.migrations') IS NOT NULL AS initialized
    `);
    if (info.db !== labDatabase || info.role !== labOwner || !info.v.startsWith("16") || !info.isolated) {
      throw new Error("Destino de laboratorio inválido.");
    }
    let initialized = info.initialized;
    for (const migration of migrations) {
      const applied = initialized && (await db.query(
        "SELECT 1 FROM assistant_control.migrations WHERE version=$1", [migration]
      )).rowCount === 1;
      if (applied) result.alreadyApplied.push(migration);
      else {
        const sql = await readFile(new URL("../migrations/assistant/" + migration + ".sql", import.meta.url), "utf8");
        await db.query(sql);
        initialized = true;
        result.applied.push(migration);
      }
    }
    const testEnv = labEnvironment();
    for (const role of labRoles) {
      const password = testEnv["ASSISTANT_" + role.toUpperCase() + "_PASSWORD"];
      const { rows: [alter] } = await db.query(
        "SELECT format('ALTER ROLE %I PASSWORD %L', $1::text, $2::text) AS ddl", [role, password]
      );
      await db.query(alter.ddl);
    }
    await db.query("COMMIT");
    console.info(JSON.stringify(result));
    return testEnv;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
    await pool.end();
  }
}

export function runLabCommand(testEnv, args) {
  const result = spawnSync(process.execPath, args, { env: testEnv, stdio: "inherit", timeout: 90000 });
  if (result.status !== 0) throw new Error("Una comprobación del laboratorio no concluyó correctamente.");
}

export function loadLabCorpus(testEnv) {
  for (const scope of scopes) runLabCommand(testEnv, ["backend/scripts/ingest_assistant.js", scope, "--evaluacion-local"]);
}

async function regressions() {
  const testEnv = await prepareLab();
  loadLabCorpus(testEnv);
  runLabCommand(testEnv, ["--test",
    "pruebas_desarrollo/banner-studio/validation.test.mjs",
    "pruebas_desarrollo/certificate-studio/pro.test.mjs",
    "pruebas_desarrollo/assistant/assistant.test.mjs",
    "pruebas_desarrollo/assistant/assistant.integration.test.mjs",
    "pruebas_desarrollo/assistant/assistant.llm.test.mjs",
    "pruebas_desarrollo/assistant/assistant.groq-phase31.test.mjs",
  ]);
  runLabCommand(testEnv, ["pruebas_desarrollo/assistant/evaluate-phase3.mjs"]);
  runLabCommand(testEnv, ["--test", "pruebas_desarrollo/assistant/assistant.web.test.mjs"]);
  runLabCommand(testEnv, ["--test", "pruebas_desarrollo/assistant/assistant.studio.test.mjs"]);
  runLabCommand(testEnv, ["--test", "pruebas_desarrollo/assistant/assistant.original.test.mjs"]);
  runLabCommand(testEnv, ["--test", "pruebas_desarrollo/assistant/assistant.actions.test.mjs",
    "pruebas_desarrollo/assistant/assistant.specialists.test.mjs", "pruebas_desarrollo/assistant/assistant.workflows.test.mjs",
    "pruebas_desarrollo/assistant/assistant.advanced.test.mjs", "pruebas_desarrollo/assistant/assistant.voice.test.mjs"]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await regressions();
  } catch (error) {
    console.error("Laboratorio: " + (typeof error.code === "string" && /^[A-Z0-9_]{2,15}$/.test(error.code)
      ? error.code : error.message.split("\n")[0].slice(0, 150)));
    process.exitCode = 1;
  }
}
