import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { ActionEngine } from "../../backend/src/application/assistant/agents/ActionEngine.js";
import { createAssistantWeb } from "../../backend/src/adapters/http/routes/assistantWebContext.js";
import { durablePostgresDomain } from "./farol-domain-postgres.mjs";

const stage = process.env.FAROL_DURABLE_STAGE;
const enabled = process.env.NODE_ENV === "test";
const actor = "25d00000-0000-4000-8000-000000000001";
const nonce = "25d00000-0000-4000-8000-000000000002";
const task = "25d00000-0000-4000-8000-000000000003";
const operation = "25d00000-0000-4000-8000-000000000004";
const key = "clave-exclusiva-del-banco-25d";
const digest = createHmac("sha256", key).update("farol-session:" + nonce).digest("hex");
const binding = createHmac("sha256", key).update(JSON.stringify([actor, "admin", nonce])).digest("hex");
const candidates = [["norte", 17], ["sur", 28]];
const tool = "fixture.autorizar";
const quota = { dailyRequests: 2, dailyTokens: 300 };
const pool = (database, role) => new pg.Pool({ host: "127.0.0.1", port: 55439, database, user: role,
  password: process.env.FAROL_DURABLE_FIXTURE_PASSWORD, max: 2, connectionTimeoutMillis: 2000, statement_timeout: 3000 });

function authorized(domain, name) {
  const store = domain.store();
  const engine = new ActionEngine({ enabled: true, tools: new Map([[tool, { level: 2, scopes: ["admin"], confirmation: true }]]), store,
    writers: { [tool]: { matches: row => row.args.name === name, async save(row, execution, client) {
      assert(execution.isCurrent());
      await client.query("INSERT INTO farol_fixture.saved VALUES ($1,$2)", [execution.operationId, row.args.value]);
      return { name, value: row.args.value };
    } } } });
  return { store, engine };
}

test("25D escribe dos dominios sintéticos en bases separadas con IDs idénticos", { skip: !enabled || stage !== "preparar" }, async t => {
  const root = pool("postgres", "postgres");
  t.after(() => root.end());
  const { rows: [server] } = await root.query("SELECT current_setting('cluster_name') AS name, pg_postmaster_start_time() AS started");
  assert.equal(server.name, "farol_25d_fixture");
  for (const [name, value] of candidates) {
    const db = "farol_" + name;
    const role = "fixture_" + name;
    // Tanto los nombres como la contraseña de estas dos cuentas pertenecen exclusivamente al clúster efímero.
    await root.query(`CREATE ROLE ${role} LOGIN PASSWORD 'credencial-ficticia-25d'`);
    await root.query(`CREATE DATABASE ${db} OWNER ${role}`);
    await root.query(`REVOKE CONNECT ON DATABASE ${db} FROM PUBLIC`);
    const owned = pool(db, role);
    try {
      const domain = await durablePostgresDomain(owned, db, role, `Inventario sintético ${name} con ${value} cajas.`);
      const { store } = authorized(domain, name);
      const owner = { principal: { id: actor }, binding, sessionDigest: digest };
      await store.changeSession(null, { digest, userId: actor, expires: Date.now() + 120_000 });
      await store.startWorkflow(task, owner, "muestra", "objetivo", { name, serverStarted: server.started.toISOString() });
      await store.propose({ id: operation, actor, binding, tool, resource: "muestra-id", args: { name, value } },
        { actor, scope: "admin", agent: "fixture", tool, status: "pendiente", decision: "permitir", resource: name, confirmation: operation });
      assert(await domain.budget().reserve(value, quota));
    } finally { await owned.end(); }
  }
});

test("25D reabre conexiones tras reiniciar PostgreSQL y conserva evidencia, sesión, cuotas y confirmaciones aisladas",
  { skip: !enabled || stage !== "reabrir" }, async () => {
    const ownerSessions = [];
    for (const [name, value] of candidates) {
      const db = "farol_" + name;
      const role = "fixture_" + name;
      const connection = pool(db, role);
      const foreign = pool("farol_" + (name === "norte" ? "sur" : "norte"), role);
      try {
        await assert.rejects(foreign.query("SELECT current_database()"), { code: "42501" });
        const domain = await durablePostgresDomain(connection, db, role);
        const { store, engine } = authorized(domain, name);
        const [row] = await store.workflows({ id: task, actor, binding });
        const { rows: [server] } = await connection.query("SELECT pg_postmaster_start_time() AS started");
        assert(server.started > new Date(row.memory.serverStarted));
        assert.equal(row.memory.name, name);
        assert.deepEqual(await store.workflows({ id: task, actor, binding: "otra-sesion" }), []);
        assert.match((await domain.repository.sections("manual", "huella-ficticia-comun"))[0].content, new RegExp(name + " con " + value));
        const web = createAssistantWeb({ registry: store, key, restoredSessions: await store.activeSessions() });
        const req = { session: { userId: actor, assistantNonce: nonce, assistantExpiry: Date.now() + 120_000 },
          user: { id: actor, role: "admin" } };
        const restored = { ...web.actionSession(req), scope: "admin" };
        assert.equal(restored.binding, binding);
        assert(restored.isCurrent());
        await assert.rejects(engine.settle(operation, "confirm", { ...restored, binding: "otra-sesion" }), { statusCode: 404 });
        const confirmed = { status: "completed", name, value };
        assert.deepEqual(await engine.settle(operation, "confirm", restored), confirmed);
        assert.deepEqual(await engine.settle(operation, "confirm", restored), confirmed);
        assert.deepEqual((await connection.query("SELECT value FROM farol_fixture.saved")).rows, [{ value }]);
        const audit = await store.auditPage({});
        assert(audit.rows.some(event => event.status === "pendiente" && event.resource === name));
        assert.equal(audit.rows.filter(event => event.status === "verificada").length, 1);
        assert.equal((await connection.query("SELECT reserved_tokens FROM farol_fixture.llm_budget")).rows[0].reserved_tokens, value);
        assert(await domain.budget().reserve(10, quota));
        assert.equal(await domain.budget().reserve(10, quota), null);
        ownerSessions.push(restored.binding);
      } finally { await Promise.all([connection.end(), foreign.end()]); }
    }
    assert.deepEqual(ownerSessions, [binding, binding]);
  });
