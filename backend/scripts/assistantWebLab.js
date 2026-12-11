import http from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import bcrypt from "bcrypt";
import { labEnvironment, labPassword, loadLabCorpus, prepareLab, runLabCommand } from "./assistantLab.js";
import { assistantPool, assertRestrictedRole, labHost, labOwner } from "../src/adapters/persistence/postgres/assistant/roles.js";
import { ActionStore } from "../src/adapters/persistence/postgres/assistant/ActionStore.js";
import { createAssistantGateway } from "../src/adapters/http/assistantGateway.js";

const modes = { simulado: 8091, documental: 8092, "skills-trial": 8093 };
const mode = process.argv[2];
const appUser = "assistant_lab_ui";
const appDatabase = "red_alumni_ai_ui";
const voiceDir = "/tmp/red-alumni-farol/voice";
const ttsDir = "/tmp/red-alumni-farol/tts";
const studioCapabilities = new Map([
  ["admin@farol.invalid", ["consultar", "editar", "evaluar", "configurar", "auditar"]],
  ["revision@farol.invalid", ["consultar", "aprobar", "publicar", "evaluar", "configurar", "auditar"]],
]);

async function prepareApplication() {
  const pool = assistantPool({ host: labHost, user: labOwner, password: process.env.ASSISTANT_LAB_BOOTSTRAP_PASSWORD, max: 1 });
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('red_alumni_ai_ui'))");
    const { rows: [owner] } = await client.query("SELECT current_user AS role, current_database() AS db");
    if (owner.role !== labOwner || owner.db !== "red_alumni_ai_lab") throw new Error("Destino inválido");
    if (!(await client.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [appUser])).rowCount) {
      await client.query("CREATE ROLE assistant_lab_ui LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT");
    }
    const { rows: [role] } = await client.query(
      "SELECT NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls) AS safe FROM pg_roles WHERE rolname=$1", [appUser]
    );
    if (!role.safe) throw new Error("Rol de laboratorio inválido");
    const { rows: [password] } = await client.query(
      "SELECT format('ALTER ROLE assistant_lab_ui PASSWORD %L', $1::text) AS sql", [labPassword(appUser)]
    );
    await client.query(password.sql);
    if (!(await client.query("SELECT 1 FROM pg_database WHERE datname=$1", [appDatabase])).rowCount) {
      await client.query("CREATE DATABASE red_alumni_ai_ui OWNER assistant_lab_ui");
    }
    const { rows: [db] } = await client.query(
      "SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname=$1", [appDatabase]
    );
    if (db.owner !== appUser) throw new Error("Base de laboratorio inválida");
    await client.query("REVOKE CONNECT, TEMPORARY ON DATABASE red_alumni_ai_ui FROM PUBLIC");
  } finally {
    client.release();
    await pool.end();
  }
}

async function seedFixtures(pool) {
  const { labFixturePassword } = await import("./assistantWebLabFixtures.js");
  const hash = await bcrypt.hash(labFixturePassword, 10);
  const people = [
    ["admin@farol.invalid", "admin", "", "", ""],
    ["revision@farol.invalid", "admin", "", "", ""],
    ["alba@farol.invalid", "graduate", "FAROL-A-001", "Alba", "Práctica"],
    ["bruno@farol.invalid", "graduate", "FAROL-B-002", "Bruno", "Ensayo"],
  ];
  const capabilities = new Map();
  for (const [email, role, code, name, surname] of people) {
    const { rows: [user] } = await pool.query(`
      INSERT INTO users (email, password_hash, role, is_active, email_verified, terms_accepted_at)
      VALUES ($1, $2, $3, true, true, now())
      ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, role=EXCLUDED.role, is_active=true
      RETURNING id
    `, [email, hash, role]);
    if (studioCapabilities.has(email)) capabilities.set(user.id, new Set(studioCapabilities.get(email)));
    if (code) await pool.query(`
      INSERT INTO graduates (user_id, registration_code, first_name, last_name, graduation_year, visibility)
      VALUES ($1, $2, $3, $4, 2020, 'public') ON CONFLICT (user_id) DO NOTHING
    `, [user.id, code, name, surname]);
  }
  return capabilities;
}

async function loadFixtureCapabilities(pool) {
  const { rows } = await pool.query(
    "SELECT id, email FROM users WHERE role = 'admin' AND is_active AND email = ANY($1::text[])",
    [[...studioCapabilities.keys()]],
  );
  if (rows.length !== studioCapabilities.size) throw new Error("Faltan los fixtures administrativos de Farol.");
  return new Map(rows.map(({ id, email }) => [id, new Set(studioCapabilities.get(email))]));
}

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });
}

async function main() {
  if (!Object.hasOwn(modes, mode) || process.env.NODE_ENV !== "test") throw new Error("Modo de laboratorio inválido.");
  const port = modes[mode];
  const skillTrial = mode === "skills-trial";
  const generationDir = "/tmp/red-alumni-farol/generation";
  const managedGeneration = skillTrial && existsSync(generationDir + "/enabled");
  const resume = skillTrial && process.argv[3] !== "--prepare";
  const launchMode = skillTrial ? "simulado" : mode;
  const host = "127.0.0.1:" + port;
  const env = resume ? labEnvironment() : await prepareLab();
  if (!resume) {
    loadLabCorpus(env);
    await prepareApplication();
  }
  const appEnv = {
    NODE_ENV: "test", DB_HOST: labHost, DB_PORT: "5432", DB_NAME: appDatabase, DB_USER: appUser,
    DB_PASSWORD: labPassword(appUser), SESSION_SECRET: mode === "simulado" ? labPassword("farol-cookie-simulado") : randomBytes(32).toString("base64url"), COOKIE_SECURE: "false",
    FRONTEND_URL: "http://" + host, FAROL_BANNER_MEDIA_DIR: "/tmp/red-alumni-farol/banners",
    ...(skillTrial && { FAROL_DB_DEADLINES: "true" }),
  };
  if (!resume) runLabCommand({ ...env, ...appEnv }, ["backend/scripts/migrate.js"]);
  Object.assign(process.env, appEnv);
  const { pool } = await import("../src/config/database.js");
  const capabilities = await (resume ? loadFixtureCapabilities(pool) : seedFixtures(pool));
  const { createApp } = await import("../src/app.js");
  const { createAssistantWeb } = await import("../src/adapters/http/routes/assistantWebContext.js");
  const { openConfiguredAssistant } = await import("../src/application/assistant/runtime.js");
  const runtime = await openConfiguredAssistant({
    ...env, ASSISTANT_LLM_ENABLED: "true", ASSISTANT_LLM_PROVIDER: "simulado",
    ASSISTANT_DECISION_ENGINE: skillTrial ? "true" : "false",
    ASSISTANT_DECISION_MAX_BYTES: process.env.ASSISTANT_DECISION_MAX_BYTES,
    ASSISTANT_DECISION_MAX_STEPS: process.env.ASSISTANT_DECISION_MAX_STEPS,
    ASSISTANT_DECISION_TIME_MS: process.env.ASSISTANT_DECISION_TIME_MS ?? (managedGeneration ? "8000" : undefined),
    ASSISTANT_DECISION_SIMULATED_CALLS: process.env.ASSISTANT_DECISION_SIMULATED_CALLS,
    ASSISTANT_DECISION_LOCAL_CALLS: process.env.ASSISTANT_DECISION_LOCAL_CALLS,
    ASSISTANT_INFERENCE_COMPACT: process.env.ASSISTANT_INFERENCE_COMPACT,
    ASSISTANT_MANAGED_INFERENCE_DIR: managedGeneration ? generationDir : undefined,
    ASSISTANT_CONVERSATION_NAME: process.env.ASSISTANT_CONVERSATION_NAME,
    ASSISTANT_FILE_MAX_BYTES: process.env.ASSISTANT_FILE_MAX_BYTES,
    ASSISTANT_FILE_STORE_BYTES: process.env.ASSISTANT_FILE_STORE_BYTES,
    ASSISTANT_FILE_TTL_SECONDS: process.env.ASSISTANT_FILE_TTL_SECONDS,
    ASSISTANT_VOICE_ENABLED: process.env.ASSISTANT_VOICE_ENABLED ?? (skillTrial && existsSync(voiceDir + "/enabled") ? "true" : "false"),
    ASSISTANT_VOICE_THREADS: process.env.ASSISTANT_VOICE_THREADS,
    ASSISTANT_WHISPER_BINARY: process.env.ASSISTANT_WHISPER_BINARY ?? voiceDir + "/whisper-cli",
    ASSISTANT_WHISPER_MODEL: process.env.ASSISTANT_WHISPER_MODEL ?? voiceDir + "/ggml-tiny-q5_1.bin",
    ASSISTANT_TTS_DIR: skillTrial && existsSync(ttsDir + "/enabled") ? ttsDir : undefined,
    ASSISTANT_SKILLS_20B2_TRIAL: skillTrial ? "true" : "false",
  });
  const { openAssistantStudio } = await import("../src/application/assistant/studioRuntime.js");
  await openAssistantStudio(runtime, env, capabilities, launchMode);
  const closeActions = launchMode === "simulado" ? await openActions(runtime, env, !resume) : null;
  const registry = runtime.actionStore;
  const assistantWeb = createAssistantWeb(registry ? { registry, key: labPassword("farol-binding-" + mode),
    restoredSessions: await registry.activeSessions() } : undefined);
  const app = createApp({ assistantRuntime: runtime, assistantWeb });
  const origin = "http://" + host;
  const inner = http.createServer(app);
  await listen(inner, 0, "127.0.0.1");
  const gateway = createAssistantGateway(inner.address().port, port, process.env.FAROL_RELEASE_SHA256);
  await listen(gateway, port, "0.0.0.0");
  console.info("Interfaz de laboratorio en " + origin);
  const stop = async () => {
    gateway.close();
    inner.close();
    await Promise.all([runtime.close(), pool.end(), closeActions?.()]);
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}

async function openActions(runtime, env, expireOnStart) {
  const pool = assistantPool({ host: labHost, user: "ai_actions", max: 4,
    password: env.ASSISTANT_AI_ACTIONS_PASSWORD });
  try {
    await assertRestrictedRole(pool, "ai_actions",
      ["confirmations", "events", "budget", "minute_budget", "workflow_runs", "institutional_drafts", "budget_outcomes", "farol_sessions"]
        .map(table => "assistant_actions." + table), ["assistant_actions"], true);
    runtime.actionStore = new ActionStore(pool);
    const expire = () => runtime.actionStore.expire().catch(error =>
      console.warn("Limpieza de confirmaciones pendiente", error.code ?? error.name));
    if (expireOnStart) await expire();
    const timer = setInterval(expire, 60_000).unref();
    return () => {
      clearInterval(timer);
      return pool.end();
    };
  } catch (error) {
    await pool.end();
    throw error;
  }
}

try {
  await main();
} catch (error) {
  console.error("Inicio de laboratorio rechazado", error.code ?? error.name);
  process.exit(1);
}
