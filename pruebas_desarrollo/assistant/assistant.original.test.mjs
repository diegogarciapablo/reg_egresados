import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { originalLocalRequest, originalSessionCookie, readOriginalPrincipal, startOriginalAssistantGateway }
  from "../../backend/src/adapters/http/originalAssistantGateway.js";

const id = "08100000-0000-4000-8000-000000000001";
const cookie = "session=original; session.sig=firma-de-prueba";

test("la puerta de enlace distingue una sesión del sistema de las cookies del laboratorio", () => {
  assert.equal(originalSessionCookie("alumni_lab_session=uno; alumni_lab_session.sig=dos"), "");
  assert.equal(originalSessionCookie("session=sin-firma"), "");
  assert.equal(originalSessionCookie(cookie + "; session=duplicada"), "");
  assert.equal(originalSessionCookie("alumni_lab_session=otro; " + cookie), cookie);
  const req = { url: "/directorio", headers: { host: "127.0.0.1:8081" } };
  assert(originalLocalRequest(req));
  assert(!originalLocalRequest({ ...req, headers: { ...req.headers, origin: "https://fuera.invalid" } }));
  assert(!originalLocalRequest({ ...req, headers: { ...req.headers, "x-forwarded-for": "127.0.0.1" } }));
  assert(!originalLocalRequest({ ...req, url: "//fuera.invalid/ruta" }));
});

test("la identidad y el rol del asistente proceden de la sesión validada por la API original", async () => {
  const upstream = new URL("http://portal-interno");
  const verified = await readOriginalPrincipal(upstream, cookie, async (url, options) => {
    assert.equal(url.href, "http://portal-interno/api/auth/me");
    assert.equal(options.headers.cookie, cookie);
    assert.equal(options.redirect, "error");
    return Response.json({ user: { id, isActive: true, role: "admin", email: "omitido@example.test" } });
  });
  assert.deepEqual(verified.user, { id, role: "admin" });
  assert.equal(verified.session.userId, id);
  assert(!JSON.stringify(verified).includes("firma-de-prueba"));
  const fromGraduate = await readOriginalPrincipal(upstream, cookie, async () => Response.json({ user: { id, isActive: true } }));
  assert.equal(fromGraduate.user.role, "graduate");
  const inactive = await readOriginalPrincipal(upstream, cookie, async () => Response.json({ user: { id, isActive: false, role: "admin" } }));
  assert.equal(inactive, null);
});

function request(port, route, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: route, method: body ? "POST" : "GET",
      headers: { host: "127.0.0.1:8081", ...(body ? { "content-type": "application/json" } : {}), ...headers },
    }, res => {
      const chunks = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) }));
    });
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

test("el acceso integrado revalida la autorización y mantiene la aplicación tras el mismo proxy", async t => {
  let active = true;
  let revokeDuringQuery = false;
  let lastActor;
  const upstream = http.createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/api/auth/me") {
      const valid = active && req.headers.cookie === cookie;
      return res.end(JSON.stringify({ user: valid ? { id, isActive: true, role: "admin" } : null }));
    }
    res.end(JSON.stringify({ path: req.url, cookies: req.headers.cookie ?? null }));
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  t.after(() => { upstream.close(); upstream.closeAllConnections(); });

  const empty = { navigation: { routes: new Map() } };
  const gateway = await startOriginalAssistantGateway({
    upstream: new URL("http://127.0.0.1:" + upstream.address().port), port: 0, bind: "127.0.0.1",
    runtime: {
      originalLocal: true, evaluation: false, catalogs: { forScope: () => empty },
      service: { ask: async params => {
        lastActor = params.principal;
        if (revokeDuringQuery) active = false;
        return { response: { texto: "Prueba local" } };
      } },
    },
  });
  t.after(() => gateway.close());
  const { port } = gateway;
  const proxied = await request(port, "/api/graduates?page=1", { headers: { cookie: "alumni_lab_session=ficticia; " + cookie } });
  assert.deepEqual(proxied.body, { path: "/api/graduates?page=1", cookies: cookie });
  const denied = await request(port, "/api/asistente/contexto?pantalla=admin:gestion", { headers: { cookie: "alumni_lab_session=ficticia" } });
  assert.equal(denied.status, 401);
  const context = await request(port, "/api/asistente/contexto?pantalla=admin:gestion", { headers: { cookie } });
  assert.equal(context.body.entorno, "original-local");
  assert.equal(context.body.evaluacionLocal, false);
  assert.equal(context.body.studio, false);
  assert.equal(context.body.ambito, "admin");
  const body = { consulta: "¿Dónde está Gestión?" };
  const headers = { cookie, "x-alumni-context": context.body.identidad };
  const seguimiento = "08100000-0000-4000-8000-000000000002";
  const content = await request(port, "/api/asistente/admin", { headers, body: { ...body, seguimiento } });
  assert.equal(content.status, 200);
  assert.deepEqual(lastActor, { id, role: "admin", active: true });
  const progress = await request(port, "/api/asistente/admin/progreso/" + seguimiento, { headers });
  assert.equal(progress.status, 200);
  assert.deepEqual(progress.body.events, [{ sequence: 1, type: "consulta", state: "completada" }]);
  revokeDuringQuery = true;
  const interrupted = await request(port, "/api/asistente/admin", { headers, body });
  assert.equal(interrupted.status, 403);
  assert(!interrupted.body.texto);
  const revoked = await request(port, "/api/asistente/admin", { headers, body });
  assert.equal(revoked.status, 401);
  const studio = await request(port, "/api/asistente/studio/resumen?scope=publico", { headers: { cookie } });
  assert.equal(studio.status, 404);
});

test("la vista de solo consulta de Assistant Studio y la modalidad de evaluación local respetan el aislamiento", async t => {
  const upstream = http.createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/api/auth/me") {
      return res.end(JSON.stringify({ user: req.headers.cookie === cookie ? { id, isActive: true, role: "admin" } : null }));
    }
    res.end(JSON.stringify({ ok: true }));
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  t.after(() => { upstream.close(); upstream.closeAllConnections(); });

  const empty = { navigation: { routes: new Map([["admin.asistente", { id: "admin.asistente", ruta: "/admin.html?entity=assistant-studio" }]]) } };
  const gateway = await startOriginalAssistantGateway({
    upstream: new URL("http://127.0.0.1:" + upstream.address().port), port: 0, bind: "127.0.0.1",
    runtime: {
      originalLocal: true, evaluation: true,
      catalogs: { forScope: () => empty },
      studioReadOnlySummary: () => ({ guias: 68, pendientes: 68, aprobadas: 0, skills: 22, recorridos: 12, recorridosActivos: 12, evaluacionLocal: true, motor: "documental", candidatoPredeterminado: "openai/gpt-oss-120b", candidatos: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"], laboratorioUrl: "http://127.0.0.1:8091/admin.html?entity=assistant-studio" }),
      service: { ask: async () => ({ response: { texto: "Evaluación local", evaluacionLocal: true } }) },
    },
  });
  t.after(() => gateway.close());

  const adminCtx = await request(gateway.port, "/api/asistente/contexto?pantalla=admin:assistant-studio", { headers: { cookie } });
  assert.equal(adminCtx.status, 200);
  assert.equal(adminCtx.body.evaluacionLocal, true);
  assert.equal(adminCtx.body.studio, false);
  assert.equal(adminCtx.body.studioConsulta.guias, 68);
  assert.equal(adminCtx.body.studioConsulta.aprobadas, 0);
  const pubCtx = await request(gateway.port, "/api/asistente/contexto?pantalla=publico:directorio");
  assert.equal(pubCtx.status, 200);
  assert.equal(pubCtx.body.evaluacionLocal, true);
  assert.equal(pubCtx.body.studioConsulta, undefined);
  const studioApi = await request(gateway.port, "/api/asistente/studio/resumen?scope=publico", { headers: { cookie } });
  assert.equal(studioApi.status, 404);
});
