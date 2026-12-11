import assert from "node:assert/strict";
import { assistantPool, labDatabase, labHost, labOwner } from "../../backend/src/adapters/persistence/postgres/assistant/roles.js";
import { ActionStore } from "../../backend/src/adapters/persistence/postgres/assistant/ActionStore.js";
import { PgKnowledgeRepository } from "../../backend/src/adapters/persistence/postgres/assistant/PgKnowledgeRepository.js";
import { PgLlmBudget } from "../../backend/src/adapters/persistence/postgres/assistant/PgLlmBudget.js";

const tableDefinitions = `
    CREATE TEMP TABLE evidence (id text, hash text, version text, module_id text, destination_id text,
      title text, section_id text, heading text, content text, ordinal integer, search_vector tsvector, editorial_status text);
    CREATE TEMP TABLE llm_budget (day date, bucket text, requests integer, reserved_tokens integer,
      input_tokens integer DEFAULT 0, output_tokens integer DEFAULT 0, PRIMARY KEY(day,bucket));
    CREATE TEMP TABLE farol_sessions (digest text PRIMARY KEY, actor uuid, expires timestamptz);
    CREATE TEMP TABLE workflow_runs (id uuid PRIMARY KEY, actor uuid, binding text, manifest text,
      objective_key text, memory_until timestamptz, session_digest text, memory jsonb, created_at timestamptz DEFAULT now(),
      paused boolean DEFAULT false, closed boolean DEFAULT false, phase text, missing integer, failed_steps text[]);
    CREATE TEMP TABLE confirmations (id uuid PRIMARY KEY, actor uuid, binding text, tool text, resource text,
      base_version integer, args jsonb, expires_at timestamptz, scope text, agent text, workflow_id uuid,
      status text DEFAULT 'pending', result jsonb, superseded boolean DEFAULT false);
    CREATE TEMP TABLE events (id bigint GENERATED ALWAYS AS IDENTITY, date timestamptz DEFAULT now(), actor uuid,
      scope text, agent text, tool text, confirmation uuid, decision text, status text, resource text,
      workflow_id uuid, elapsed_ms integer, error_code text);
    CREATE TEMP TABLE saved (operation uuid PRIMARY KEY, value integer);
`;

function fixtureAdapters(pool, schema) {
  const translate = sql => sql.replaceAll("assistant_actions.", schema + ".").replaceAll("assistant_events.", schema + ".");
  const query = (sql, args) => pool.query(translate(sql), args);
  const connection = { query };
  const adapterPool = { query, async connect() {
    const client = await pool.connect();
    return { query: (sql, args) => client.query(translate(sql), args), release: () => client.release() };
  } };
  const repository = new PgKnowledgeRepository(connection, "admin");
  repository.view = schema + ".evidence";
  return { query, repository, store: () => new ActionStore(adapterPool), budget: () => new PgLlmBudget(connection, "simulado") };
}

function seed(domain, content) {
  return domain.query(`INSERT INTO ${domain.repository.view} VALUES('manual', 'huella-ficticia-comun', '1.0.0', 'gestion', 'gestion',
    'Protocolo de inventario', 'descripcion', 'Inventario', $1, 1, to_tsvector('pg_catalog.spanish', $1), 'aprobada')`, [content]);
}

export async function postgresDomain(t, content) {
  const pool = assistantPool({ host: labHost, user: labOwner, max: 1, password: process.env.ASSISTANT_LAB_BOOTSTRAP_PASSWORD });
  let client;
  t.after(async () => { client?.release(); await pool.end(); });
  client = await pool.connect();
  const { rows: [server] } = await client.query("SELECT current_database() AS db, current_user AS role");
  assert.deepEqual(server, { db: labDatabase, role: labOwner });
  await client.query(tableDefinitions);
  const query = client.query.bind(client);
  const domain = fixtureAdapters({ query, connect: async () => ({ query, release() {} }) }, "pg_temp");
  await seed(domain, content);
  return domain;
}

export async function durablePostgresDomain(pool, database, actor, content) {
  const { rows: [server] } = await pool.query(`SELECT current_database() AS db, current_user AS role,
    current_setting('cluster_name') AS cluster`);
  assert.deepEqual(server, { db: database, role: actor, cluster: "farol_25d_fixture" });
  const domain = fixtureAdapters(pool, "farol_fixture");
  if (content) {
    await pool.query("CREATE SCHEMA farol_fixture");
    await pool.query(tableDefinitions.replaceAll("CREATE TEMP TABLE ", "CREATE TABLE farol_fixture."));
    await seed(domain, content);
  }
  return domain;
}
