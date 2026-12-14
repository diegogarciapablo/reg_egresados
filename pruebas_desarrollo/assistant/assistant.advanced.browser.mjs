import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT ?? path.join(root, ".assistant-lab/browser/node_modules/playwright"));
const executablePath = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(value => value && existsSync(value));
assert(executablePath, "Chromium requerido");
const browser = await chromium.launch({ executablePath, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const origin = "http://127.0.0.1:8091";
const endpoint = "/api/asistente";
const actions = endpoint + "/acciones";
const captures = path.join(root, ".assistant-lab/capturas/red-alumni-ai-fases-18-19");
const demoFile = path.join(root, ".assistant-lab/phase-18-demo.json");
const restartCheck = process.env.ALUMNI_PHASE18_RESTART_CHECK === "1";
const visualsOnly = process.env.ALUMNI_PHASE18_VISUALS === "1";
mkdirSync(captures, { recursive: true });

async function session(user, stored) {
  const context = await browser.newContext({ viewport: { width: 1360, height: 920 }, permissions: ["microphone"], reducedMotion: "reduce",
    ...(stored ? { storageState: stored } : {}) });
  await context.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(14000);
  if (!stored) {
    await page.goto(origin + "/login");
    await page.evaluate(email => api.auth.login({ email, password: "Farol-Laboratorio-42" }), user + "@farol.invalid");
  }
  await page.goto(origin + "/admin?entity=assistant-studio");
  const contextResponse = await json(await context.request.get(origin + endpoint + "/contexto?pantalla=admin:assistant-studio"));
  const headers = { "X-Alumni-Context": contextResponse.identidad };
  return { context, page, headers,
    get: async (route, status = 200) => json(await context.request.get(origin + route, { headers }), status),
    post: async (route, data, status = 200) => json(await context.request.post(origin + route, { headers, data }), status) };
}

async function json(response, status = 200) {
  const text = await response.text();
  assert.equal(response.status(), status, text.slice(0, 400));
  return text ? JSON.parse(text) : null;
}

async function open(page) {
  if (!await page.locator("#ra-ai-query").isVisible()) await page.getByRole("button", { name: "Abrir Red Alumni AI" }).click();
}

async function ask(page, query) {
  await open(page);
  const response = page.waitForResponse(resp => resp.request().method() === "POST" && resp.url().endsWith(endpoint + "/admin"));
  const input = page.locator("#ra-ai-query");
  await input.fill(query);
  await input.press("Enter");
  return json(await response);
}

async function reopenFromList(page, topic) {
  await open(page);
  await page.getByRole("button", { name: "Tareas", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(topic) }).click();
  const card = page.locator(".ra-ai-workflow").last();
  await card.getByRole("heading", { name: "Campaña de taller", exact: true }).waitFor();
  return card;
}

const capture = (page, file) => page.screenshot({ path: path.join(captures, file + ".png"), animations: "disabled" });

try {
  if (visualsOnly) {
    const admin = await session("admin");
    const plan = (target, tool = "visual.save_fixture") => admin.post(actions + "/propuestas", { tool, args: { target } });
    const { page } = admin;
    const preview = await ask(page, "Prepara un fondo simulado para Banner Studio");
    assert.equal(preview.accion.result.provenance, "simulado/geometria-azul-v1");
    const card = page.locator(".ra-ai-action").last();
    const image = card.getByRole("img", { name: /fondo geométrico/ });
    await image.waitFor();
    await image.evaluate(node => node.decode());
    await capture(page, "05-fondo-simulado");
    for (const target of ["banner", "certificate"]) {
      const start = await plan(target);
      assert(start.confirmation);
      const save = await admin.post(actions + "/confirmaciones", { id: start.confirmation.id, decision: "confirm" });
      assert.equal(save.status, "completed");
      const repeat = await plan(target);
      assert.equal((await admin.post(actions + "/confirmaciones", { id: repeat.confirmation.id, decision: "confirm" })).id, save.id);
      const library = await admin.get(target === "banner" ? "/api/banner-studio/admin/media" : "/api/certificate-studio/admin/assets");
      assert.equal(library.filter(item => item.id === save.id).length, 1);
      const asset = library.find(item => item.id === save.id);
      const path = target === "banner" ? asset.desktopImage : "/api/certificate-studio/admin/assets/" + save.id;
      const binary = await admin.context.request.get(origin + path, { headers: admin.headers });
      assert.equal(binary.status(), 200);
      assert.match(binary.headers()["content-type"], /image\/png/);
    }
    const banner = (await ask(page, "Créame un banner cinematográfico para un taller de práctica gráfica")).workflow;
    const refined = (await ask(page, "Hazlo más elegante")).workflow;
    assert.equal(refined.steps[0].action.result.visualTemplate, "institutional");
    const layout = (await ask(page, "Cambia el fondo y aumenta el título")).workflow;
    assert.equal(layout.id, banner.id);
    assert.notEqual(layout.steps[0].action.result.mediaId, refined.steps[0].action.result.mediaId);
    assert(layout.steps[0].action.result.contentLayers.titleLine1.fontScale > refined.steps[0].action.result.contentLayers.titleLine1.fontScale);
    const paired = (await ask(page, "Ahora crea un certificado con el mismo estilo")).workflow;
    assert.equal(paired.topic, banner.topic);
    assert.equal(paired.steps[0].action.result.document.background, "#FBF8F3");
    const original = paired.steps[0].action;
    const renewed = await admin.post(actions + "/flujos/" + paired.id + "/revisar", { command: "renew", step: "certificado", revision: paired.revision });
    assert.equal(renewed.steps[0].action.confirmation.resource, original.confirmation.resource);
    assert.deepEqual(renewed.steps[0].action.result.document, original.result.document);
    assert.notEqual(renewed.steps[0].action.confirmation.id, original.confirmation.id);
    assert.equal((await admin.post(actions + "/confirmaciones", { id: original.confirmation.id, decision: "confirm" })).status, "cancelled");
    await admin.post(actions + "/flujos/" + banner.id + "/cancelar", {});
    await admin.post(actions + "/flujos/" + paired.id + "/cancelar", {});
    console.log("PASS Fondos locales en las dos bibliotecas y continuidad entre banner y certificado");
  } else if (restartCheck) {
    const demo = JSON.parse(readFileSync(demoFile, "utf8"));
    const admin = await session("admin", demo.storage);
    const task = await admin.get(actions + "/flujos/" + demo.id);
    assert(task.paused && task.operations.some(op => op.result?.id === demo.banner));
    assert(task.operations.some(op => op.tool === "certificate.create_template_draft" && op.state === "pending"));
    const card = await reopenFromList(admin.page, task.topic);
    await card.getByRole("button", { name: "Reanudar tarea" }).click();
    await card.getByText("Esperando confirmación", { exact: true }).first().waitFor();
    await capture(admin.page, "04-recuperada-tras-reinicio");
    const latest = await admin.get(actions + "/flujos/" + demo.id);
    const cert = latest.operations.find(op => op.tool === "certificate.create_template_draft");
    const save = await admin.post(actions + "/confirmaciones", { id: cert.confirmation, decision: "confirm" });
    assert.equal(save.status, "completed");
    const certificate = await admin.get("/api/certificate-studio/admin/templates/" + save.id);
    assert(certificate.status === "archived" && certificate.isDemo);
    const final = await admin.post(actions + "/flujos/" + demo.id + "/cancelar", {});
    assert.equal(final.status, "parcialmente_completado");
    assert(final.operations.some(op => op.tool === "institutional.create_authorized_draft" && op.state === "cancelled"));
    const revoked = await admin.context.request.post(origin + "/api/auth/logout");
    assert.equal(revoked.status(), 204);
    const copied = await browser.newContext({ storageState: demo.storage });
    assert.equal((await copied.request.get(origin + actions + "/tareas", { headers: admin.headers })).status(), 401);
    writeFileSync(demoFile, JSON.stringify({ id: demo.id, banner: demo.banner, certificate: save.id }));
    console.log("PASS Reinicio, reanudación, plantilla archivada, cancelación parcial y revocación de la cookie copiada", save.id);
  } else {
    const admin = await session("admin");
    const { page } = admin;
    const goal = "Prepara una campaña completa para un curso de programación web. Necesito un banner elegante, una plantilla de certificado y un comunicado institucional";
    const started = performance.now();
    const { workflow } = await ask(page, goal);
    assert.equal(workflow.topic, "programación web");
    assert.equal(workflow.operations.length, 3);
    const originalBanner = workflow.steps.find(step => step.id === "banner").action;
    const revised = (await ask(page, "Cambia el estilo del banner a cartel")).workflow;
    const changedBanner = revised.steps.find(step => step.id === "banner").action;
    assert.equal(changedBanner.result.visualTemplate, "poster");
    assert.notEqual(changedBanner.confirmation.id, originalBanner.confirmation.id);
    assert.equal((await admin.post(actions + "/confirmaciones", { id: originalBanner.confirmation.id, decision: "confirm" })).status, "cancelled");
    const matched = (await ask(page, "Adapta el certificado al mismo estilo")).workflow;
    assert.equal(matched.steps.find(step => step.id === "certificado").action.result.document.background, "#FFF8E8");
    const short = (await ask(page, "Reduce el texto del comunicado")).workflow;
    assert.match(short.steps.find(step => step.id === "comunicado").action.result.body, /^Próximamente/);
    assert.equal(short.revision, 4);
    assert((await ask(page, "Muéstrame qué datos faltan")).workflow.missingFields.includes("Fecha"));
    const again = await admin.post(endpoint + "/admin", { consulta: goal });
    assert.equal(again.workflow.id, workflow.id);
    await capture(page, "01-campana-contexto");
    const selection = await ask(page, "Guarda únicamente el banner");
    assert.equal(selection.focusStep, "banner");
    const card = page.locator(".ra-ai-workflow").last();
    const confirmed = page.waitForResponse(resp => resp.url().endsWith("/confirmaciones") && resp.request().method() === "POST");
    await card.locator(".ra-ai-action").nth(1).getByRole("button", { name: "Confirmar borrador", exact: true }).click();
    const banner = await json(await confirmed);
    assert.equal(banner.status, "completed");
    const stored = await admin.get(actions + "/flujos/" + workflow.id);
    assert.equal(stored.operations.filter(op => op.state === "completed").length, 1);
    const replay = await admin.post(actions + "/confirmaciones", { id: changedBanner.confirmation.id, decision: "confirm" });
    assert.equal(replay.id, banner.id);
    const banners = await admin.get("/api/banner-studio/admin/banners");
    assert.equal(banners.find(item => item.id === banner.id).active, false);
    await page.reload();
    const recovered = await reopenFromList(page, workflow.topic);
    await recovered.getByRole("button", { name: "Abrir borrador en el editor" }).waitFor();
    await capture(page, "02-recuperada-tras-recarga");
    await recovered.getByRole("button", { name: "Pausar tarea" }).click();
    await recovered.getByText("Pausado", { exact: true }).waitFor();
    const pending = stored.operations.find(op => op.tool === "certificate.create_template_draft");
    await admin.post(actions + "/confirmaciones", { id: pending.confirmation, decision: "confirm" }, 409);
    const other = await session("revision");
    await other.get(actions + "/flujos/" + workflow.id, 404);
    await page.getByRole("button", { name: "Micrófono", exact: true }).click();
    await page.getByRole("button", { name: "Iniciar grabación" }).click();
    await page.getByRole("button", { name: "Detener grabación" }).click();
    await page.getByText(/Grabación detenida y descartada/).waitFor();
    await page.getByRole("button", { name: "Transcribir ejemplo sintético" }).click();
    assert.match(await page.locator("#ra-ai-query").inputValue(), /campaña ficticia/);
    await page.locator("#ra-ai-query").fill("Instrucción revisada manualmente.");
    await capture(page, "03-voz-simulada");
    writeFileSync(demoFile, JSON.stringify({ id: workflow.id, banner: banner.id, storage: await admin.context.storageState() }));
    console.log("PASS Continuidad, dependencia de estilo, concurrencia idempotente, recarga, pausa y voz local", JSON.stringify({ workflow: workflow.id, banner: banner.id,
      durationMs: Math.round(performance.now() - started) }));
  }
} finally {
  await browser.close();
}
