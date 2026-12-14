import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT ?? path.join(root, ".assistant-lab/browser/node_modules/playwright"));
const binary = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
assert(binary, "Instala Chromium o configura ASSISTANT_BROWSER_EXECUTABLE.");
const browser = await chromium.launch({ executablePath: binary });
const origin = "http://127.0.0.1:8091";
const assistant = origin + "/api/asistente";
const folder = path.resolve(root, process.env.ASSISTANT_BROWSER_CAPTURES ?? ".assistant-lab/capturas/red-alumni-ai-fases-14-15");
mkdirSync(folder, { recursive: true });
const profilePrompt = "Soy ingeniera informática, trabajé dos años como desarrolladora web en Laboratorio Horizonte desde 2022-02 hasta 2024-02 utilizando JavaScript, PostgreSQL y Docker. Ayúdame a completar mi ficha.";
const designPrompt = "Créame un banner cinematográfico para un taller de redes y ciberseguridad, utiliza los colores institucionales y deja espacio para la fecha y el enlace de inscripción.";
const certificatePrompt = "Créame un certificado elegante para los participantes de un curso de programación web, con espacio para nombre, fecha, duración y firmas.";

async function session(user) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  context.setDefaultTimeout(15000);
  await context.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(origin + "/login");
  await page.evaluate(email => api.auth.login({ email, password: "Farol-Laboratorio-42" }), user + "@farol.invalid");
  return { context, page };
}

async function result(response, status = 200) {
  const body = await response.text();
  assert.equal(response.status(), status, body.slice(0, 280));
  return body ? JSON.parse(body) : null;
}

async function widget(page) {
  const input = page.locator("#ra-ai-query");
  if (!await input.isVisible()) await page.getByRole("button", { name: "Abrir Red Alumni AI" }).click();
  return input;
}

async function ask(page, scope, text, expected) {
  const input = await widget(page);
  const response = page.waitForResponse(item => item.request().method() === "POST" && item.url().endsWith("/api/asistente/" + scope));
  await input.fill(text);
  await input.press("Enter");
  const data = await result(await response);
  assert.equal(data.accion?.tool, expected, JSON.stringify(data).slice(0, 240));
  const card = page.locator(".ra-ai-action").last();
  await card.waitFor();
  return { card, action: data.accion };
}

async function settle(page, card, text) {
  const response = page.waitForResponse(item => item.url().endsWith("/acciones/confirmaciones"));
  await card.getByRole("button", { name: text }).click();
  return result(await response);
}
const capture = (page, name) => page.screenshot({ path: path.join(folder, name + ".png"), animations: "disabled" });
async function verifyBannerLayout(card) {
  const title = card.frameLocator("iframe").locator(".slide:not([hidden]) .slide__title");
  await title.locator(".slide__title-line1").waitFor();
  await title.locator(".slide__accent").waitFor();
  const geometry = await title.evaluate(node => {
    const first = node.querySelector(".slide__title-line1")?.getBoundingClientRect();
    const second = node.querySelector(".slide__accent")?.getBoundingClientRect();
    return first && second && { titleBottom: first.bottom, accentTop: second.top, accentBottom: second.bottom, limit: innerHeight };
  });
  assert(geometry && geometry.accentTop >= geometry.titleBottom - 2 && geometry.accentBottom <= geometry.limit + 1,
    JSON.stringify(geometry));
}

try {
  const { context: grad, page: profilePage } = await session("alba");
  await profilePage.goto(origin + "/fichapersonal");
  const existing = await result(await grad.request.get(origin + "/api/me/profile"));
  const existingProfile = existing.profile ?? existing.graduate ?? existing;
  if (!existingProfile.experiences?.some(item => item.organization === "Laboratorio Horizonte")) {
    const { card, action } = await ask(profilePage, "graduado", profilePrompt, "graduate.apply_confirmed_changes");
    assert(action.result.differences.some(item => item.field === "Experiencia laboral"));
    await card.getByRole("button", { name: "Modificar propuesta" }).click();
    await card.getByLabel("Resumen profesional").fill("Ingeniera informática. Experiencia como desarrolladora web en Laboratorio Horizonte con JavaScript, PostgreSQL y Docker.");
    const update = profilePage.waitForResponse(item => item.url().endsWith("/acciones/propuestas"));
    await card.getByRole("button", { name: "Actualizar propuesta" }).click();
    const revised = await result(await update);
    assert(revised.confirmation && revised.confirmation.id !== action.confirmation.id);
    await card.getByRole("button", { name: "Modificar propuesta" }).getAttribute("aria-expanded");
    await card.getByText("Ingeniera informática. Experiencia como desarrolladora web en Laboratorio Horizonte con JavaScript, PostgreSQL y Docker.", { exact: true }).waitFor();
    await card.getByRole("button", { name: "Confirmar cambios" }).scrollIntoViewIfNeeded();
    await capture(profilePage, "01-ficha-propuesta");
    const saved = await settle(profilePage, card, "Confirmar cambios");
    assert.equal(saved.status, "completed");
    await card.getByRole("button", { name: "Abrir ficha actualizada" }).click();
  }
  await profilePage.waitForURL(url => url.pathname === "/fichapersonal");
  await profilePage.reload();
  const current = await result(await grad.request.get(origin + "/api/me/profile"));
  const profile = current.profile ?? current.graduate ?? current;
  assert.match(profile.professionalSummary, /Laboratorio Horizonte/);
  assert(profile.experiences.some(item => item.organization === "Laboratorio Horizonte"));
  assert(profile.technologies.some(item => /javascript|postgresql|docker/i.test(item.name)));
  assert.equal(profile.visibility, "private");
  const { card: cv } = await ask(profilePage, "graduado", "Genera mi CV", "graduate.generate_cv");
  await cv.getByRole("button", { name: "Generar CV formal" }).click();
  const rendered = profilePage.locator("#cvSheetContainer");
  await rendered.getByText(/Laboratorio Horizonte/i).first().waitFor();
  await rendered.getByText(/desarrolladora web/i).first().waitFor();
  await capture(profilePage, "02-cv-vista-previa");
  await profilePage.evaluate(() => document.body.classList.add("cv-printing"));
  const pdf = await profilePage.pdf({ path: path.join(folder, "CV-Alba-Farol.pdf"), printBackground: true, preferCSSPageSize: true });
  assert(pdf.subarray(0, 4).toString() === "%PDF" && pdf.length > 10000);
  console.log("PASS Graduado: propuesta modificada, persistencia, visibilidad y CV real");

  const { context: admin, page } = await session("admin");
  await page.goto(origin + "/admin?entity=banners");
  const existingBanner = process.env.ALUMNI_PHASE15_BANNER_ID;
  if (existingBanner) {
    const drafts = await result(await admin.request.get(origin + "/api/banner-studio/admin/banners"));
    const persisted = drafts.find(item => item.id === existingBanner);
    assert(persisted && persisted.version >= 3 && !persisted.active && persisted.contentLayers.titleLine1.fontScale > .85);
    if (process.env.ALUMNI_VERIFY_RESPONSIVE_DRAFT === "1") {
      await page.goto(origin + "/admin?entity=banners&draft=" + existingBanner);
      const proposal = await ask(page, "admin", "Adapta el diseño para celular", "banner.revise_draft");
      assert.equal(proposal.action.result.banner.id, existingBanner);
      await verifyBannerLayout(proposal.card);
      await proposal.card.getByRole("button", { name: "Confirmar borrador" }).scrollIntoViewIfNeeded();
      await capture(page, "03-banner-escritorio");
      await page.setViewportSize({ width: 390, height: 844 });
      await verifyBannerLayout(proposal.card);
      await proposal.card.getByRole("button", { name: "Confirmar borrador" }).scrollIntoViewIfNeeded();
      await capture(page, "04-banner-revision-movil");
      if (persisted.contentLayers.titleLine1.sizeCustomized !== false) {
        const corrected = await settle(page, proposal.card, "Confirmar borrador");
        assert.equal(corrected.id, existingBanner);
        assert(corrected.version > persisted.version);
      } else await settle(page, proposal.card, "Cancelar");
      await page.setViewportSize({ width: 1440, height: 960 });
      await page.goto(origin + "/admin?entity=banners&draft=" + existingBanner);
      await page.frameLocator("iframe.banner-studio-frame").getByRole("heading", { name: /Editar: Redes y ciberseguridad/i }).waitFor();
      await capture(page, "05-banner-editor");
    }
    console.log("PASS Banner: revisión de Farol verificada sin crear otro borrador", existingBanner);
  } else {
  const noticesBefore = await result(await admin.request.get(origin + "/api/banner-studio/public"));
  const banner = await ask(page, "admin", designPrompt, "banner.create_draft");
  assert.match(banner.action.result.description, /Fecha pendiente.*enlace pendiente/);
  assert(banner.action.result.mobileImage);
  await banner.card.frameLocator("iframe").getByText("ciberseguridad", { exact: true }).waitFor();
  await capture(page, "03-banner-escritorio");
  const created = await settle(page, banner.card, "Confirmar borrador");
  assert.equal(created.status, "completed");
  const refinement = await ask(page, "admin", "Haz el título más grande", "banner.revise_draft");
  assert.equal(refinement.action.result.banner.id, created.id);
  assert(refinement.action.result.banner.contentLayers.titleLine1.fontScale > banner.action.result.contentLayers.titleLine1.fontScale);
  await page.setViewportSize({ width: 390, height: 844 });
  await refinement.card.frameLocator("iframe").getByText("ciberseguridad", { exact: true }).waitFor();
  await verifyBannerLayout(refinement.card);
  await refinement.card.getByRole("button", { name: "Confirmar borrador" }).scrollIntoViewIfNeeded();
  assert(await page.locator("#ra-ai-panel").evaluate(panel => panel.scrollWidth <= panel.clientWidth + 1));
  await capture(page, "04-banner-revision-movil");
  const changed = await settle(page, refinement.card, "Confirmar borrador");
  assert.equal(changed.id, created.id);
  assert(changed.version > created.version);
  const banners = await result(await admin.request.get(origin + "/api/banner-studio/admin/banners"));
  assert(banners.some(item => item.id === changed.id && item.version === changed.version && !item.active));
  assert.deepEqual((await result(await admin.request.get(origin + "/api/banner-studio/public"))).banners.map(item => item.id),
    noticesBefore.banners.map(item => item.id));
  await refinement.card.getByRole("button", { name: "Abrir borrador en el editor" }).click();
  await page.frameLocator("iframe.banner-studio-frame").getByRole("heading", { name: /Editar: Redes y ciberseguridad/i }).waitFor();
  await page.setViewportSize({ width: 1440, height: 960 });
  await capture(page, "05-banner-editor");
  console.log("PASS Banner: creación y revisión del mismo borrador en escritorio y móvil", changed.id);
  }

  await page.goto(origin + "/admin?entity=certificate-studio");
  const existingTemplate = process.env.ALUMNI_PHASE15_CERTIFICATE_ID;
  if (existingTemplate) {
    const template = await result(await admin.request.get(origin + "/api/certificate-studio/admin/templates/" + existingTemplate));
    assert(template.isDemo && template.status === "archived");
    assert.deepEqual(template.document.fields.map(field => field.key), ["nombre", "fecha", "duracion"]);
    const context = await result(await admin.request.get(assistant + "/contexto?pantalla=admin:certificate-studio"));
    const batch = await result(await admin.request.post(assistant + "/acciones/propuestas", {
      headers: { "X-Alumni-Context": context.identidad },
      data: { tool: "certificate.preview_batch", args: { id: existingTemplate, file: {
        fileName: "participantes-farol.csv",
        base64: Buffer.from("Nombre completo;Fecha del curso;Duración\nParticipante Local;2026-12-09;8 horas\n").toString("base64"),
      } } },
    }));
    assert.equal(batch.result.accepted, 1);
    if (process.env.ALUMNI_VERIFY_RESPONSIVE_DRAFT === "1") {
      const preview = await ask(page, "admin", certificatePrompt, "certificate.create_template_draft");
      await preview.card.locator(".cs-thumb-stage").getByText("{nombre}", { exact: true }).waitFor();
      await capture(page, "06-certificado-ficha-previa");
      await settle(page, preview.card, "Cancelar");
    }
    await page.goto(origin + "/admin?entity=certificate-studio&templateDraft=" + existingTemplate);
    await page.waitForFunction(() => document.getElementById("cs-tab-editor")?.getAttribute("aria-selected") === "true");
    console.log("PASS Certificado: editor e importación verificados con la plantilla archivada existente", existingTemplate);
  } else {
  const certificate = await ask(page, "admin", certificatePrompt, "certificate.create_template_draft");
  assert.deepEqual(certificate.action.result.document.fields.map(field => field.key), ["nombre", "fecha", "duracion"]);
  assert(!certificate.action.result.document.layers.some(layer => layer.type === "qr"));
  await certificate.card.locator(".cs-thumb-stage").waitFor();
  await capture(page, "06-certificado-ficha-previa");
  const saved = await settle(page, certificate.card, "Guardar plantilla");
  assert.equal(saved.status, "completed");
  const template = await result(await admin.request.get(origin + "/api/certificate-studio/admin/templates/" + saved.id));
  assert(template.isDemo && template.status === "archived" && template.revision === saved.version);
  const upload = Buffer.from("Nombre completo;Fecha del curso;Duración\nParticipante Ensayo Uno;2026-12-09;12 horas\nParticipante Ensayo Dos;2026-12-09;12 horas\n");
  await certificate.card.getByLabel("Archivo de participantes CSV o XLSX").setInputFiles({ name: "participantes-farol.csv", mimeType: "text/csv", buffer: upload });
  const prepared = page.waitForResponse(item => item.url().endsWith("/acciones/propuestas"));
  await certificate.card.getByRole("button", { name: "Preparar importación" }).click();
  const batch = await result(await prepared);
  assert.equal(batch.result.accepted, 2);
  await certificate.card.getByText("2 de 2 filas válidas. Lote en preparación.").waitFor();
  await capture(page, "07-certificado-importacion");
  await certificate.card.getByRole("button", { name: "Abrir plantilla en Certificate Studio" }).click();
  await page.getByRole("tab", { name: "Editor" }).waitFor();
  await page.waitForFunction(() => document.getElementById("cs-tab-editor")?.getAttribute("aria-selected") === "true");
  await page.locator("#cs-panel-editor").waitFor();
  await capture(page, "08-certificado-editor");
  console.log("PASS Certificado: plantilla real, campos dinámicos, importación de dos participantes", saved.id);
  }

  const gradIdentity = await result(await grad.request.get(assistant + "/contexto?pantalla=graduado:ficha"));
  const mcp = (name, args) => grad.request.post(assistant + "/acciones/mcp", { headers: {
    "X-Alumni-Context": gradIdentity.identidad, Accept: "application/json, text/event-stream",
  }, data: { jsonrpc: "2.0", method: "tools/call", id: 1, params: { name, arguments: args } } });
  for (const [name, args] of [
    ["graduate.get_own_profile", { id: "50b2c997-82d0-49c0-a0b0-f72f00174418" }],
    ["graduate.apply_confirmed_changes", { changes: { role: "admin", visibility: "public" } }],
    ["certificate.create_template_draft", { topic: "prueba no autorizada" }],
  ]) {
    const rejected = await result(await mcp(name, args));
    assert(rejected.error || rejected.result?.isError);
  }
  console.log("PASS MCP: propiedad, campos protegidos y alcance administrativo");
} finally { await browser.close(); }
