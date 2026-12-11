import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import express from "express";
import { AssistantService } from "../../backend/src/application/assistant/AssistantService.js";
import { AssistantCatalogs } from "../../backend/src/application/assistant/registries.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { collectGuides } from "../../backend/src/application/assistant/ingestion.js";
import { buildStudioScope, IndexedStudioRepository } from "../../backend/src/application/assistant/studioRuntime.js";
import { decisionSettings } from "../../backend/src/application/assistant/decisions.js";
import { CertificateConversation } from "../../backend/src/application/assistant/agents/CertificateConversation.js";
import { assistantRoutes } from "../../backend/src/adapters/http/routes/assistantRoutes.js";
import { mapParticipants, validateParticipants } from "../../backend/src/application/certificate-studio/participants.js";

const require = createRequire(import.meta.url);
const { chromium } = require(resolve(".assistant-lab/browser/node_modules/playwright"));
const executablePath = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  resolve(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
assert(executablePath, "Chromium local no disponible");
const output = resolve(".assistant-lab/fase29-capturas");
await mkdir(output, { recursive: true });

const id = "13757b9f-8d91-456c-91ab-79df69d99ca5";
const template = { id, name: "Taller ficticio", status: "active", revision: 1, category: "participacion", document: {
  width: 297, height: 210, background: "#fbf8f3", layers: [{ type: "text", x: 15, y: 43, width: 267, height: 35,
    font: "montserrat", size: 17, align: "center", color: "#651d3a", text: "Taller de demostración" }],
  fields: [{ key: "nombre", label: "Nombre completo", required: true }, { key: "taller", label: "Taller", required: true }],
} };
const repository = { async getTemplate() { return template; }, async listTemplates() { return [template]; } };
const catalogs = new AssistantCatalogs(defaultCorpusRoot);
await catalogs.reload();
const scopes = ["publico", "graduados", "admin"];
const staged = new Map(await Promise.all(scopes.map(async scope => {
  const rows = (await collectGuides(catalogs, scope, { evaluation: true })).map(({ metadata, fragments, destination }) => ({
    id: metadata.id, kind: "guia", revision: 1,
    payload: { module: metadata.modulo, destination, title: metadata.titulo, content: fragments.map(({ heading, content }) => `## ${heading}\n${content}`).join("\n\n") },
  }));
  return [scope, buildStudioScope(catalogs.forScope(scope), scope, rows, "documental")];
})));
const empty = { approvedGuide: async () => [], search: async () => [], sections: async () => [] };
const service = new AssistantService({ catalogs: { forScope: scope => staged.get(scope) }, evaluation: true, decisionLimits: decisionSettings(),
  repositories: new Map(scopes.map(scope => [scope, new IndexedStudioRepository(empty, () => staged.get(scope))])) });
const roles = { admin: { id: "gestion-ficticia", role: "admin", isActive: true, emailVerified: true, termsAccepted: true },
  graduate: { id: "graduada-ficticia", role: "graduate", isActive: true, emailVerified: true, termsAccepted: true } };
const app = express();
const registrations = [];
app.use((req, _res, next) => {
  const value = /^prueba=(admin|graduate)$/.exec(req.get("cookie") ?? "")?.[1];
  req.user = roles[value];
  req.session = req.user ? { userId: req.user.id } : null;
  next();
});
const web = {
  accepts: (req, scope) => scope === "publico" || req.get("X-Alumni-Context") === req.user?.id,
  actionSession(req) { return { binding: req.user?.id, principal: req.user, isCurrent: () => Boolean(req.user?.isActive) }; },
  context(req, _runtime, page) {
    const role = req.user?.role;
    const ambito = role === "admin" ? "admin" : role === "graduate" ? "graduados" : "publico";
    const modulo = page === "publico:cuenta" ? "cuenta" : page === "graduado:ficha" ? "ficha" : "certificados-studio";
    const titulo = { cuenta: "Acceso y registro", ficha: "Mi ficha", "certificados-studio": "Certificate Studio" }[modulo];
    return { ambito, modulo, identidad: req.user?.id ?? null, titulo, farol: "Farol", entorno: "laboratorio",
      evaluacionLocal: true, destinos: [], sugerencias: [], presentacion: {}, ...(role === "graduate" ? { vozLocal: true } : {}) };
  },
};
app.use("/api/asistente", assistantRoutes({ catalogs, service, transcription: { status: async () => ({ available: true }) }, actions: {
  certificateConversation: new CertificateConversation(repository), orchestrator: { plan: async () => null },
} }, web, id => Object.values(roles).find(user => user.id === id)));
const certificateApi = express.Router();
certificateApi.get("/templates", (_req, res) => res.json([template]));
certificateApi.get("/templates/:id", (_req, res) => res.json(template));
certificateApi.post("/imports/map", express.json(), (req, res) => res.json(mapParticipants(template.document.fields, req.body.rows, req.body.mapping)));
certificateApi.post("/imports/validate", express.json(), (req, res) => res.json(validateParticipants(template.document.fields, req.body.participants)));
app.use("/api/certificate-studio/admin", certificateApi);
app.get("/api/auth/me", (req, res) => res.status(req.user ? 200 : 401).json({ user: req.user }));
app.post("/api/auth/register", express.json(), (req, res) => {
  registrations.push({ email: req.body.email, termsAccepted: req.body.termsAccepted });
  res.status(201).json({ success: true });
});
app.get("/api/admin/entities", (_req, res) => res.json([{ key: "users", label: "Usuarios", columns: [] }]));
app.get("/fichapersonal", (_req, res) => res.sendFile(resolve("frontend/dashboard.html")));
app.use(express.static(resolve("frontend"), { extensions: ["html"] }));
app.use("/api", (_req, res) => res.json([]));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath });

async function open(route, role, mobile = false) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
  await context.route("**/*", request => request.request().url().startsWith(origin + "/") ? request.continue() : request.abort());
  if (role) await context.addCookies([{ name: "prueba", value: role, url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  await page.goto(origin + route);
  await page.evaluate(async () => (await import("/js/assistant.js")).mountAssistant(api.assistant));
  await page.getByRole("button", { name: "Abrir Farol" }).click();
  return { page, panel: page.locator("#ra-ai-panel"), context };
}

async function ask({ panel }, query) {
  const field = panel.locator("#ra-ai-query");
  await field.fill(query);
  await field.press("Enter");
}

try {
  const visitor = await open("/registro.html", null, true);
  await ask(visitor, "Buenas tardes, ¿quién eres y qué puedes hacer por mí?");
  await visitor.panel.getByText(/Soy Farol.*registrarte/).waitFor();
  await ask(visitor, "¿Qué información me falta?");
  await visitor.panel.getByText(/Ingresa tus nombres/).waitFor();
  await visitor.panel.getByRole("button", { name: "Ir al formulario" }).click();
  assert.equal(await visitor.page.evaluate(() => document.activeElement.id), "firstName");
  await visitor.page.locator("#firstName").fill("Lina");
  await visitor.page.locator("#lastName").fill("Prueba");
  await visitor.page.locator("#graduationYear").selectOption("2026");
  await visitor.page.locator("#registroNextBtn").click();
  await visitor.page.getByRole("button", { name: "Abrir Farol" }).click();
  await ask(visitor, "No puedo continuar");
  await visitor.panel.getByText(/correo electrónico válido/).waitFor();
  assert(await visitor.panel.evaluate(panel => panel.scrollWidth <= panel.clientWidth && panel.getBoundingClientRect().right <= innerWidth + 1));
  await visitor.panel.screenshot({ path: resolve(output, "registro-movil.png") });
  await ask(visitor, "¿Para qué sirve la verificación pública de certificados?");
  await visitor.panel.getByText(/^Fuentes \(/).last().waitFor();
  await ask(visitor, "¿Cuándo vence el arancel de titulación?");
  await visitor.panel.getByText("Información sin confirmar.").waitFor();
  await ask(visitor, "Abre el panel de Gestión.");
  await visitor.panel.getByText("Consulta limitada por permisos.").waitFor();
  await visitor.panel.getByRole("button", { name: "Cerrar conversación" }).click();
  await visitor.page.locator("#email").fill("alumna@farol.invalid");
  const syntheticPassword = "Desarrollo-Ficticio-29";
  await visitor.page.locator("#password").fill(syntheticPassword);
  await visitor.page.locator("#registroNextBtn").click();
  await visitor.page.getByRole("button", { name: "Abrir Farol" }).click();
  await ask(visitor, "¿Cómo termino el registro?");
  await visitor.panel.getByText(/Lee los términos/).waitFor();
  assert.equal(await visitor.page.locator("#termsAccepted").isChecked(), false);
  assert.equal(registrations.length, 0);
  assert(!await visitor.page.evaluate(secret => JSON.stringify(sessionStorage).includes(secret), syntheticPassword));
  await visitor.panel.getByRole("button", { name: "Cerrar conversación" }).click();
  await visitor.page.locator("#termsAccepted").check();
  const registered = visitor.page.waitForResponse(response => response.url().endsWith("/api/auth/register"));
  await visitor.page.getByRole("button", { name: "Crear mi cuenta" }).click();
  assert.equal((await registered).status(), 201);
  assert.deepEqual(registrations, [{ email: "alumna@farol.invalid", termsAccepted: true }]);

  const graduate = await open("/fichapersonal", "graduate");
  await ask(graduate, "Hola. ¿Quién eres y cómo me puedes ayudar?");
  await graduate.panel.getByText(/Soy Farol.*ficha/).waitFor();
  await ask(graduate, "¿Cómo exporto mi CV en PDF?");
  const source = graduate.panel.getByText(/^Fuentes \(/).last();
  await source.waitFor();
  await source.focus();
  assert(await source.evaluate(node => node.matches(":focus-visible")));
  await graduate.page.keyboard.press("Enter");
  assert(await source.evaluate(node => node.parentElement.open));
  await graduate.context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await graduate.panel.getByRole("button", { name: "Copiar respuesta" }).last().click();
  assert.match(await graduate.page.evaluate(() => navigator.clipboard.readText()), /Guardar en PDF/i);
  await graduate.panel.getByRole("button", { name: "Ampliar conversación" }).click();
  await graduate.panel.getByRole("button", { name: "Minimizar conversación" }).click();
  await graduate.page.getByRole("button", { name: "Abrir Farol" }).click();
  await graduate.panel.getByRole("button", { name: "Restaurar tamaño" }).click();
  await graduate.panel.screenshot({ path: resolve(output, "graduado-escritorio.png") });
  await graduate.page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
      throw new DOMException("Permiso denegado", "NotAllowedError");
    } });
  });
  await graduate.panel.getByRole("button", { name: "Iniciar dictado" }).click();
  await graduate.panel.getByText(/Revisa el permiso del navegador/).waitFor();
  await graduate.panel.getByRole("button", { name: "Iniciar dictado" }).waitFor();
  await graduate.panel.getByRole("button", { name: "Cerrar conversación" }).click();

  const admin = await open("/admin?entity=certificate-studio", "admin");
  await ask(admin, "¿Quién eres y en qué me puedes ayudar?");
  await admin.panel.getByText(/Soy Farol.*CSV/).waitFor();
  await ask(admin, "Necesito preparar certificados para los participantes del taller");
  const file = admin.panel.getByLabel("CSV de participantes");
  await file.setInputFiles({ name: "formulas.csv", mimeType: "text/csv", buffer: Buffer.from("Nombre completo,Taller\n=SUMA(1),Visión") });
  await admin.panel.getByText(/celdas que parecen fórmulas/).waitFor();
  await file.setInputFiles({ name: "taller.csv", mimeType: "text/csv", buffer: Buffer.from("Nombre completo,Taller\nPaula Prueba,Visión\nRafael Prueba,Visión") });
  await admin.panel.getByText("2 de 2", { exact: true }).waitFor();
  await admin.panel.getByText("Vista previa de plantilla", { exact: true }).click();
  await admin.panel.getByText("Taller de demostración", { exact: true }).waitFor();
  await admin.panel.screenshot({ path: resolve(output, "certificados-escritorio.png") });
  await admin.panel.getByRole("button", { name: "Confirmar y abrir importador" }).click();
  await admin.page.locator(".cs-toast").getByText("Lote recibido de Farol. Revisa la asignación de columnas para continuar.").waitFor();
  await admin.page.locator("#cs-panel-import").getByRole("button", { name: "Continuar" }).click();
  const participant = admin.page.locator("#cs-panel-import [data-validation]").getByRole("textbox", { name: "Fila 2, Nombre completo" });
  await participant.waitFor();
  assert.equal(await participant.inputValue(), "Paula Prueba");
  await admin.page.screenshot({ path: resolve(output, "certificados-importador.png") });
  console.log("PASS Chromium con repositorios en memoria: visitante, graduado y gestión; registro por etapa, fuentes, teclado, panel y traspaso a Certificate Studio.");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
