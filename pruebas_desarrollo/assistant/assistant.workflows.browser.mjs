import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT ?? path.join(root, ".assistant-lab/browser/node_modules/playwright"));
const binary = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
assert(binary, "Chromium requerido");
const origin = "http://127.0.0.1:8091";
const actions = "/api/asistente/acciones";
const studio = "/api/asistente/studio";
const adminRoute = "/admin?entity=assistant-studio";
const captures = path.join(root, ".assistant-lab/capturas/red-alumni-ai-fases-16-17");
mkdirSync(captures, { recursive: true });
const browser = await chromium.launch({ executablePath: binary });

async function json(response, expected = 200) {
  const body = await response.text();
  assert.equal(response.status(), expected, body.slice(0, 500));
  return body ? JSON.parse(body) : null;
}

async function session(user, target, viewport = { width: 1440, height: 960 }) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  await context.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(origin + "/login");
  if (user) await page.evaluate(email => api.auth.login({ email, password: "Farol-Laboratorio-42" }), user + "@farol.invalid");
  await page.goto(origin + target);
  const screen = user === "alba" ? "graduado:ficha" : user ? "admin:assistant-studio" : "publico:portada";
  const identity = await json(await context.request.get(origin + "/api/asistente/contexto?pantalla=" + screen));
  const headers = identity.identidad ? { "X-Alumni-Context": identity.identidad } : {};
  return { context, page, headers,
    get: async (route, status = 200) => json(await context.request.get(origin + route, { headers }), status),
    post: async (route, data, status = 200) => json(await context.request.post(origin + route, { headers, data }), status),
  };
}

async function capture(page, name) {
  await page.screenshot({ path: path.join(captures, name + ".png"), animations: "disabled" });
}

async function ask(page, scope, prompt, expected = 200) {
  const input = page.locator("#ra-ai-query");
  if (!await input.isVisible()) await page.getByRole("button", { name: "Abrir Red Alumni AI" }).click();
  const answer = page.waitForResponse(item => item.request().method() === "POST" && item.url().endsWith("/api/asistente/" + scope));
  await input.fill(prompt);
  await input.press("Enter");
  return json(await answer, expected);
}

async function confirm(page, card, name) {
  const response = page.waitForResponse(item => item.url().endsWith("/acciones/confirmaciones"));
  const control = card.getByRole("button", { name, exact: true });
  await control.scrollIntoViewIfNeeded();
  await control.click();
  const stored = await json(await response);
  assert.equal(stored.status, "completed");
  await card.locator(".ra-ai-action-status").getByText("Completado", { exact: true }).waitFor();
  return stored;
}

try {
  const demo = "Prepara una campaña para un taller de desarrollo web. Necesito un banner, un comunicado y una plantilla de certificado";
  const runState = path.join(root, ".assistant-lab/phase-16-demo.json");
  const prior = process.env.ALUMNI_RESUME_CAMPAIGN === "1" ? JSON.parse(readFileSync(runState, "utf8")) : null;
  const admin = await session("admin", adminRoute);
  assert((await admin.get(actions + "/inventario")).providerStatus.every(provider => !provider.external));
  const { page } = admin;
  const { workflow } = prior ?? await ask(page, "admin", demo);
  assert.equal(workflow.status, "esperando_confirmacion");
  assert(workflow.missingFields.includes("Fecha"));
  const card = page.locator(".ra-ai-workflow").last();
  let { banner, certificate, communication } = prior ?? {};
  if (!prior) {
    assert.deepEqual(workflow.steps.map(step => step.action.agent), ["Institutional Agent", "Design Agent", "Certificate Agent", "Institutional Agent", "Review Agent"]);
    assert.equal(workflow.steps.at(-1).action.result.consistent, true);
    assert.equal(new Set(workflow.operations.map(item => item.confirmation)).size, 3);
    await card.getByRole("heading", { name: "Campaña de taller" }).waitFor();
    await card.getByText(/Datos pendientes/).first().scrollIntoViewIfNeeded();
    await capture(page, "01-campana-datos-pendientes");
    const children = card.locator(".ra-ai-action");
    await children.nth(1).locator("iframe").waitFor();
    await children.nth(1).getByRole("button", { name: "Confirmar borrador" }).scrollIntoViewIfNeeded();
    await capture(page, "02-campana-banner-propuesto");
    banner = await confirm(page, children.nth(1), "Confirmar borrador");
    console.log("BANNER", banner.id);
    await children.nth(2).getByRole("button", { name: "Guardar plantilla" }).scrollIntoViewIfNeeded();
    await capture(page, "03-campana-plantilla-propuesta");
    certificate = await confirm(page, children.nth(2), "Guardar plantilla");
    console.log("PLANTILLA", certificate.id);
    communication = await confirm(page, children.nth(3), "Confirmar borrador");
    console.log("COMUNICADO", communication.id, "FLUJO", workflow.id);
    const state = await admin.get(actions + "/flujos/" + workflow.id);
    assert.equal(state.status, "completado");
    assert.equal(state.operations.filter(item => item.state === "completed").length, 3);
    const verify = await admin.post(actions + "/confirmaciones", { id: workflow.steps[1].action.confirmation.id, decision: "confirm" });
    assert.equal(verify.id, banner.id);
    writeFileSync(runState, JSON.stringify({ workflow: { ...workflow, operations: [], steps: [] }, banner, certificate, communication }));
  } else {
    assert((await admin.get(actions + "/inventario")).workflowRuns.some(run => run.id === workflow.id && run.status === "completado"));
  }
  const banners = await admin.get("/api/banner-studio/admin/banners");
  assert.equal(banners.find(item => item.id === banner.id)?.active, false);
  const doc = await admin.get("/api/certificate-studio/admin/templates/" + certificate.id);
  assert(doc.isDemo && doc.status === "archived" && doc.revision === certificate.version);
  const { result: stored } = await admin.post(actions + "/propuestas", { tool: "institutional.open_result", args: { id: communication.id } });
  assert(stored.revision >= 1 && stored.missing.includes("Fecha") && !stored.fields.date);
  for (const [route, name, frame] of [
    ["/admin?entity=banners&draft=" + banner.id, "04-banner-studio", "iframe.banner-studio-frame"],
    ["/admin?entity=certificate-studio&templateDraft=" + certificate.id, "05-certificate-studio", "#certificateStudioSection [role=tabpanel]:not([hidden])"],
  ]) {
    const editor = await page.context().newPage();
    await editor.goto(origin + route);
    await editor.locator(frame).waitFor();
    await capture(editor, name);
    await editor.close();
  }
  if (!prior) await card.locator(".ra-ai-action").nth(3).getByRole("button", { name: "Abrir borrador institucional" }).click();
  else await page.goto(origin + communication.route);
  await page.waitForURL(url => url.searchParams.get("proposal") === communication.id);
  await page.getByRole("heading", { name: stored.title }).waitFor();
  await capture(page, "06-comunicado-en-agent-studio");
  if (!stored.fields.purpose) {
    await page.getByLabel("Propósito", { exact: true }).fill("Preparar una convocatoria del taller ficticio.");
    await page.getByRole("button", { name: "Preparar revisión" }).click();
    await page.getByRole("button", { name: "Confirmar borrador", exact: true }).click();
    await page.getByText("Revisión guardada y verificada.").waitFor();
    const revised = await admin.post(actions + "/propuestas", { tool: "institutional.preview_proposal", args: { id: communication.id } });
    assert.equal(revised.result.revision, stored.revision + 1);
    assert(revised.result.fields.purpose && revised.result.missing.includes("Fecha"));
  }
  console.log("PASS Campaña: tres confirmaciones, idempotencia, persistencia y apertura de cada resultado");

  const graduate = await session("alba", "/fichapersonal");
  const outsider = await session(null, "/");
  const reviewer = await session("revision", adminRoute);
  await graduate.get(actions + "/flujos/" + workflow.id, 403);
  await outsider.post(actions + "/propuestas", { tool: "institutional.create_authorized_draft", args: {} }, 401);
  await reviewer.get(actions + "/flujos/" + workflow.id, 404);
  await reviewer.post(actions + "/propuestas", { tool: "institutional.open_result", args: { id: communication.id } }, 404);
  const stats = await admin.post(actions + "/propuestas", { tool: "institutional.get_authorized_statistics", args: {} });
  assert(Number.isInteger(stats.result.totalGraduates) && Number.isInteger(stats.result.activePostgraduates));
  assert.equal(stats.result.threshold, 5);
  const { workflow: cancelled } = await ask(page, "admin", "Prepara un comunicado para un taller de prueba de cancelación");
  assert.equal(cancelled.manifest, "comunicado-evento");
  await page.getByRole("button", { name: "Cancelar operaciones pendientes" }).click();
  await page.locator(".ra-ai-workflow > [role=status]").getByText("Cancelado", { exact: true }).waitFor();
  const cancelledState = await admin.get(actions + "/flujos/" + cancelled.id);
  assert(cancelledState.operations.every(operation => operation.state === "cancelled" && !operation.result));
  await page.getByRole("button", { name: "Cerrar conversación" }).click();
  const audit = await admin.get(actions + "/auditoria?status=verificada");
  assert.deepEqual(new Set(audit.rows.filter(row => row.workflow_id === workflow.id).map(row => row.tool)),
    new Set(["banner.create_draft", "certificate.create_template_draft", "institutional.create_authorized_draft"]));
  if (audit.next) assert((await admin.get(actions + "/auditoria?status=verificada&before=" + audit.next)).rows.every(row => BigInt(row.id) < BigInt(audit.next)));
  await page.getByRole("button", { name: "Auditoría", exact: true }).click();
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await page.getByRole("columnheader", { name: "Código seguro" }).waitFor();
  await capture(page, "07-auditoria-agent-studio");
  console.log("PASS Aislamiento de flujos, propiedad y auditoría paginada");

  const profile = value => value.profile ?? value.graduate ?? value;
  const before = profile(await graduate.get("/api/me/profile"));
  const projectTitle = "Proyecto Aula Web Farol";
  const educationTitle = "Taller práctico de interfaces Farol";
  const changes = { language: { name: "Inglés", level: "avanzado" },
    project: { title: projectTitle, description: "Prototipo ficticio de un aula." },
    education: { title: educationTitle, issuer: "Laboratorio ficticio", issueDate: "2026-10-15", formationType: "courses" } };
  if (!before.projects.some(item => item.title === projectTitle)) {
    const data = { tool: "graduate.apply_confirmed_changes", args: { changes } };
    const proposal = await graduate.post(actions + "/propuestas", data);
    assert.equal(proposal.result.differences.length, 3);
    const decision = { id: proposal.confirmation.id, decision: "confirm" };
    const saved = await graduate.post(actions + "/confirmaciones", decision);
    assert.equal(saved.status, "completed");
    assert.equal((await graduate.post(actions + "/confirmaciones", decision)).id, saved.id);
  }
  const updated = profile(await graduate.get("/api/me/profile"));
  assert.equal(updated.visibility, before.visibility);
  assert.equal(updated.projects.filter(item => item.title === projectTitle).length, 1);
  assert.equal(updated.certificates.filter(item => item.title === educationTitle).length, 1);
  assert(updated.languages.some(item => /ingl[eé]s/i.test(item.name ?? item.languageName) && item.level === "avanzado"));
  const duplicate = await graduate.post(actions + "/propuestas", { tool: "graduate.apply_confirmed_changes", args: { changes } }, 400);
  assert.match(duplicate.error, /No hay cambios nuevos/);
  console.log("PASS Graduate Agent: idioma, proyecto y formación persistidos sin duplicados");

  const versions = await admin.get(studio + "/versiones?scope=admin&kind=agente");
  const inventory = await admin.get(actions + "/inventario");
  assert(!/API_KEY|API_TOKEN|ACCOUNT_ID/i.test(JSON.stringify(inventory)));
  assert.equal(inventory.budget.externalAuthorized, false);
  assert.equal(inventory.budget.ceilings.outputTokens, 256);
  for (const fixture of ["evento", "revision", "seguridad", "planificacion", "inyeccion", "egreso"]) {
    const outcome = await admin.post(actions + "/laboratorio-agentes", { fixture });
    assert.equal(outcome.passed, true, fixture);
    assert.equal(outcome.externalRequests, 0, fixture);
  }
  const revision = 1 + Math.max(0, ...versions.filter(row => row.id === "institutional").map(row => row.revision));
  const version = { scope: "admin", kind: "agente", id: "institutional", revision };
  const config = { scope: version.scope, kind: version.kind, id: version.id, base: revision - 1,
    payload: { instructions: "Verificar los datos del taller antes de aprobar el texto para revisión humana.",
      alternatives: [], skills: inventory.agents.institutional.skills } };
  await admin.post(studio + "/version", config);
  const evaluation = await admin.post(studio + "/agentes/evaluar", version);
  assert(Object.values(evaluation.checks).every(Boolean));
  assert.deepEqual(evaluation.comparison.candidateChecks, evaluation.checks);
  if (evaluation.comparison.approved) assert(Object.values(evaluation.comparison.approvedChecks).every(Boolean));
  await admin.post(studio + "/transicion", { action: "enviar", version });
  await reviewer.post(studio + "/transicion", { action: "aprobar", version });
  await reviewer.post(studio + "/transicion", { action: "activar", version });
  const active = await admin.get(studio + "/version?" + new URLSearchParams(version));
  assert.equal(active.active, true);
  assert(!active.external_authorized && !active.users_authorized);
  const mobile = await session("admin", adminRoute + "&agentView=laboratorio", { width: 390, height: 844 });
  await mobile.page.getByRole("button", { name: "Ejecutar caso sintético" }).click();
  await mobile.page.getByText(/Aprobado.*0 llamadas externas/).waitFor();
  assert(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await capture(mobile.page, "08-agent-studio-movil");
  console.log("PASS Agent Studio: historial, aprobación separada, activación local, laboratorio y vista móvil");
} finally {
  await browser.close();
}
