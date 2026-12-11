import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { makeVisualFixture } from "../../backend/src/application/assistant/agents/visualTools.js";

const origin = "http://127.0.0.1:18094";
const logicalOrigin = "http://127.0.0.1:8093";
const api = "/api/asistente";
const clone = process.env.FAROL_TEST_DB ?? "farol-28a9-db-pruebas";
const relay = http.createServer((request, response) => {
  const headers = { ...request.headers, host: new URL(logicalOrigin).host };
  if (headers.origin === origin) headers.origin = logicalOrigin;
  const upstream = http.request({ hostname: "127.0.0.1", port: 18093, path: request.url,
    method: request.method, headers }, incoming => {
    response.writeHead(incoming.statusCode, incoming.headers);
    incoming.pipe(response);
  });
  upstream.on("error", () => { if (!response.headersSent) response.writeHead(502); response.end(); });
  response.on("close", () => { if (!response.writableEnded) upstream.destroy(); });
  request.pipe(upstream);
});
const expected = process.env.FAROL_CANDIDATE_SHA256;
assert.match(expected ?? "", /^[a-f0-9]{64}$/);
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), ".assistant-lab/browser/node_modules/playwright"));
const binary = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
assert(binary, "Chromium local no disponible");
const browser = await chromium.launch({ executablePath: binary });
await once(relay.listen(18094, "127.0.0.1"), "listening");
const synthetic = makeVisualFixture().buffer;
const file = { name: "geometria-sintetica.png", mimeType: "image/png", buffer: synthetic };

async function checked(response, status = 200) {
  const raw = await response.text();
  assert.equal(response.status(), status, response.url() + " " + raw.slice(0, 350));
  return raw ? JSON.parse(raw) : null;
}

async function user(email, screen) {
  const browserContext = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce" });
  await browserContext.route("**/*", async route => {
    if (!route.request().url().startsWith(logicalOrigin + "/")) return route.abort();
    const response = await route.fetch({ url: origin + route.request().url().slice(logicalOrigin.length), maxRedirects: 0 });
    return route.fulfill({ response });
  });
  const request = browserContext.request;
  await checked(await request.post(origin + "/api/auth/login", { data: { email: email + "@farol.invalid",
    password: "Farol-Laboratorio-42" } }));
  const config = await checked(await request.get(origin + api + "/contexto?pantalla=" + screen));
  return { browserContext, config, request, headers: { "X-Alumni-Context": config.identidad } };
}

const post = (user, suffix, data) => user.request.post(origin + api + suffix, { data, headers: user.headers });
const settle = (user, id, decision) => post(user, "/acciones/confirmaciones", { id, decision });
const attach = (user, id, bytes) => user.request.post(origin + api + "/admin/banner-imagen/" + id,
  { data: bytes, headers: { ...user.headers, "content-type": "image/png" } });
const list = async (user, entity) => checked(await user.request.get(origin + "/api/banner-studio/admin/" + entity));
const publicList = async user => (await checked(await user.request.get(origin + "/api/banner-studio/public"))).banners;
const sql = (database, query) => execFileSync("docker",
  ["exec", clone, "psql", "-U", process.env.FAROL_TEST_DB_USER ?? "farol_validation_root", "-d", database, "-XtA", "-v", "ON_ERROR_STOP=1", "-c", query],
  { encoding: "utf8" }).trim();

try {
  const probe = await fetch(origin);
  assert.equal(probe.status, 200);
  assert.equal(probe.headers.get("x-farol-release-sha256"), expected);
  const admin = await user("admin", "admin:banners");
  const other = await user("admin", "admin:banners");
  const graduate = await user("alba", "graduado:ficha");
  assert.equal(admin.config.bannerConversacional, true);
  assert.equal(graduate.config.bannerConversacional, undefined);
  const initial = [await list(admin, "banners"), await list(admin, "media"), await publicList(admin)];
  await checked(await post(graduate, "/admin", { consulta: "Crea un banner", banner: {} }), 403);

  const cancel = await checked(await post(admin, "/admin", { consulta: "Crea un banner", banner: {} }));
  assert.deepEqual(cancel.banner.missing, ["imagen", "título", "descripción"]);
  await checked(await attach(other, cancel.banner.id, synthetic), 404);
  await checked(await attach(graduate, cancel.banner.id, synthetic), 403);
  await checked(await attach(admin, cancel.banner.id, Buffer.alloc(3 * 1024 * 1024 + 1)), 413);
  const attached = await checked(await attach(admin, cancel.banner.id, synthetic), 201);
  const temporary = origin + api + "/admin/banner-imagen/" + cancel.banner.id + "/" + attached.image;
  await checked(await other.request.get(temporary), 404);
  const cancelReady = await checked(await post(admin, "/admin", { consulta: "Revisar banner",
    banner: { id: cancel.banner.id, title: "Demo descartada", description: "Texto sintético para cancelar." } }));
  const cancelId = cancelReady.accion.confirmation.id;
  await checked(await settle(other, cancelId, "confirm"), 404);
  assert.equal((await checked(await settle(admin, cancelId, "cancel"))).status, "cancelled");
  assert.equal((await checked(await settle(admin, cancelId, "confirm"))).status, "cancelled");
  await checked(await admin.request.get(temporary), 404);
  assert.deepEqual([await list(admin, "banners"), await list(admin, "media"), await publicList(admin)], initial);
  console.log("PASS rol, límite de tamaño, aislamiento y cancelación sin escrituras");

  const page = await admin.browserContext.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(logicalOrigin + "/admin?entity=banners");
  await page.getByRole("button", { name: "Abrir Farol" }).click();
  const query = page.locator("#ra-ai-query");
  const awaiting = (suffix, method = "POST") => page.waitForResponse(response =>
    response.url().endsWith(suffix) && response.request().method() === method);
  async function ask(text) {
    await query.fill(text);
    const result = awaiting(api + "/admin");
    await query.press("Enter");
    return checked(await result);
  }
  const started = await ask("Crea un banner. Título: Taller sintético Farol");
  assert.deepEqual(started.banner.missing, ["imagen", "descripción"]);
  await page.getByLabel("Imagen PNG o WebP").setInputFiles({ ...file, buffer: Buffer.from("imagen inválida") });
  await page.getByRole("button", { name: "Actualizar borrador" }).click();
  await page.getByText(/Imagen inválida/).waitFor();
  await page.getByLabel("Imagen PNG o WebP").setInputFiles(file);
  const partialResponse = awaiting(api + "/admin");
  await page.getByRole("button", { name: "Actualizar borrador" }).click();
  assert.deepEqual((await checked(await partialResponse)).banner.missing, ["descripción"]);
  await page.getByLabel("Descripción", { exact: true }).fill("Taller de muestra con imagen proporcionada por Gestión.");
  const readyResponse = awaiting(api + "/admin");
  await page.getByRole("button", { name: "Actualizar borrador" }).click();
  const prepared = await checked(await readyResponse);
  const originalToken = prepared.accion.confirmation.id;
  const preview = page.frameLocator(".ra-ai-action-preview").locator("img[src*='banner-imagen']").first();
  await preview.waitFor();
  assert.equal(await preview.evaluate(img => img.decode().then(() => img.naturalWidth)), 960);
  const revised = await ask("Título: Taller sintético corregido");
  assert.equal(revised.banner.description, prepared.banner.description);
  assert.notEqual(revised.accion.confirmation.id, originalToken);
  assert.equal((await checked(await settle(admin, originalToken, "confirm"))).status, "cancelled");
  assert.deepEqual(await list(admin, "banners"), initial[0]);
  assert.deepEqual(await list(admin, "media"), initial[1]);
  console.log("PASS navegador, campos faltantes, PNG inválido, vista previa real y corrección");

  const confirmed = awaiting(api + "/acciones/confirmaciones");
  await page.getByRole("button", { name: "Confirmar y guardar borrador" }).click();
  const saved = await checked(await confirmed);
  assert.equal(saved.status, "completed");
  assert.match(saved.id, /^farol-ai-[0-9a-f-]{36}$/);
  const decisionId = revised.accion.confirmation.id;
  assert.deepEqual(await checked(await settle(admin, decisionId, "confirm")), saved);
  const drafts = await list(admin, "banners");
  assert.equal(drafts.length, initial[0].length + 1);
  const draft = drafts.find(item => item.id === saved.id);
  assert.equal(draft.active, false);
  assert.equal(draft.title.join(" "), "Taller sintético corregido");
  assert.equal((await list(admin, "media")).length, initial[1].length + 1);
  assert.deepEqual(await publicList(admin), initial[2]);
  assert.deepEqual(await (await admin.request.get(origin + draft.desktopImage)).body(), synthetic);
  assert.equal(sql("red_alumni_ai_ui",
    "SELECT count(*) FROM audit_logs WHERE entity_type='banner_studio' AND details='" + decisionId +
    "' AND action IN ('upload_media','save_draft')"), "2");
  assert.equal(sql("red_alumni_ai_lab",
    "SELECT count(*) FROM assistant_actions.events WHERE confirmation='" + decisionId + "' AND status='verificada'"), "1");
  console.log("PASS guardado real, medio idéntico, recibo, auditoría y confirmación repetida");

  await page.getByRole("button", { name: "Abrir borrador en el editor" }).click();
  await page.waitForURL(url => url.searchParams.get("draft") === saved.id);
  const editor = page.frameLocator("iframe.banner-studio-frame");
  await editor.locator("#panel-wizard").waitFor();
  assert.equal(await editor.locator("#step-title-1").inputValue(), draft.title[0]);
  assert.equal(await editor.locator("#step-description").inputValue(), draft.description);
  await editor.getByRole("button", { name: /Revisión y publicación/ }).click();
  const publish = editor.locator("#btn-save-and-publish");
  page.once("dialog", dialog => dialog.dismiss());
  await publish.click();
  assert.deepEqual(await publicList(admin), initial[2]);
  page.once("dialog", dialog => dialog.accept());
  const publishing = awaiting("/api/banner-studio/admin/banners/" + saved.id, "PUT");
  await publish.click();
  await checked(await publishing);
  await editor.locator("#toast-container").getByText(/Banner publicado con éxito/).waitFor();
  assert((await publicList(admin)).some(item => item.id === saved.id && item.active));
  const anonymous = await browser.newContext();
  assert.deepEqual(await (await anonymous.request.get(origin + draft.desktopImage)).body(), synthetic);
  await anonymous.close();
  console.log("PASS editor real, cancelación de publicación, publicación confirmada y Toasts");

  const reviewer = await user("revision", "admin:banners");
  const pending = await checked(await post(reviewer, "/admin", { consulta: "Crea un banner", banner: {} }));
  await checked(await attach(reviewer, pending.banner.id, synthetic), 201);
  const proposal = await checked(await post(reviewer, "/admin", { consulta: "Revisar banner",
    banner: { id: pending.banner.id, title: "Ensayo de revocación", description: "Debe quedar sin guardar." } }));
  const beforeRevoke = [await list(admin, "banners"), await list(admin, "media")];
  sql("red_alumni_ai_ui", "UPDATE users SET role='graduate' WHERE email='revision@farol.invalid'");
  try {
    assert([401, 403].includes((await settle(reviewer, proposal.accion.confirmation.id, "confirm")).status()));
    assert.deepEqual([await list(admin, "banners"), await list(admin, "media")], beforeRevoke);
  } finally {
    sql("red_alumni_ai_ui", "UPDATE users SET role='admin' WHERE email='revision@farol.invalid'");
  }
  await checked(await settle(reviewer, proposal.accion.confirmation.id, "cancel"));
  console.log("PASS revocación de rol en PostgreSQL antes de confirmar");

  const fresh = await checked(await post(other, "/admin", { consulta: "Crea un banner", banner: {} }));
  await checked(await attach(other, fresh.banner.id, synthetic), 201);
  const interrupted = await checked(await post(other, "/admin", { consulta: "Revisar banner",
    banner: { id: fresh.banner.id, title: "Ensayo de recibo", description: "Recuperación después del guardado." } }));
  const operation = interrupted.accion.confirmation.id;
  assert.match(operation, /^[a-f0-9-]{36}$/);
  const injection = "farol_28a9_" + operation.replaceAll("-", "");
  sql("red_alumni_ai_lab",
    "CREATE SEQUENCE assistant_actions." + injection + "; GRANT USAGE ON SEQUENCE assistant_actions." + injection + " TO ai_actions; " +
    "CREATE FUNCTION assistant_actions." + injection + "() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN " +
    "IF NEW.id='" + operation + "' AND NEW.status='completed' THEN " +
    "IF nextval('assistant_actions." + injection + "')=1 THEN RAISE EXCEPTION 'Fallo sintético del recibo'; END IF; END IF; " +
    "RETURN NEW; END; $$; REVOKE ALL ON FUNCTION assistant_actions." + injection + "() FROM PUBLIC; CREATE TRIGGER " + injection +
    " BEFORE UPDATE ON assistant_actions.confirmations FOR EACH ROW EXECUTE FUNCTION assistant_actions." + injection + "()");
  await checked(await settle(other, operation, "confirm"), 503);
  const result = await checked(await settle(other, operation, "confirm"));
  assert.equal(result.status, "completed");
  assert.equal((await list(admin, "banners")).filter(item => item.id === result.id).length, 1);
  assert.equal(sql("red_alumni_ai_ui",
    "SELECT count(*) FROM audit_logs WHERE entity_type='banner_studio' AND details='" + operation +
    "' AND action IN ('upload_media','save_draft')"), "2");
  console.log("PASS fallo después del guardado y recuperación por recibo sin duplicar la imagen");
} finally {
  await browser.close();
  relay.close();
}
