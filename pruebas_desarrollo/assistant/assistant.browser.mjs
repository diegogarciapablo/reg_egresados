import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT ??
  path.join(root, ".assistant-lab/browser/node_modules/playwright"));
const lab = "http://127.0.0.1:8091";
const doc = "http://127.0.0.1:8092";
const original = "http://127.0.0.1:8080";
const captures = path.resolve(root, process.env.ASSISTANT_BROWSER_CAPTURES ?? ".assistant-lab/capturas/red-alumni-ai-fases-4-5");
const secret = "Farol-Laboratorio-42";
const chrome = [
  process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe"),
  path.join(process.env["ProgramFiles(x86)"] ?? "", "Microsoft/Edge/Application/msedge.exe"),
].find(file => file && existsSync(file));
assert(chrome, "Chromium o Chrome instalado es necesario.");
mkdirSync(captures, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const results = [];

async function run(label, execute) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
  context.setDefaultTimeout(9000);
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    return [lab, doc, original].includes(url.origin) || ["data:", "blob:"].includes(url.protocol)
      ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  try {
    await execute(page, context);
    results.push(true);
    console.log("PASS " + label);
  } catch (err) {
    results.push(false);
    console.error("FAIL " + label + "\n" + err.stack);
  } finally {
    await context.close();
  }
}

const launcher = page => page.getByRole("button", { name: "Abrir Red Alumni AI" });
const widget = page => page.locator(".ra-ai");
const panel = page => widget(page).getByRole("dialog");
const input = page => page.getByRole("textbox", { name: "Pregunta para Red Alumni AI" });
const lastAnswer = page => widget(page).locator(".ra-ai-answer").last();
const waitForText = (locator, text) => locator.getByText(text).first().waitFor();

async function open(page) {
  await launcher(page).click();
  await panel(page).waitFor();
  assert(await input(page).evaluate(node => document.activeElement === node));
}

async function submit(page, query, segment = "publico") {
  const expected = page.waitForResponse(response => response.url().endsWith("/api/asistente/" + segment)
    && response.request().method() === "POST");
  await input(page).fill(query);
  await input(page).press("Enter");
  const response = await expected;
  assert.equal(response.status(), 200);
  const data = await response.json();
  await lastAnswer(page).locator(".ra-ai-copy").filter({ hasText: data.texto }).waitFor();
  assert.equal(await lastAnswer(page).locator(".ra-ai-copy").textContent(), data.texto);
  return data;
}

async function signIn(page, user) {
  await page.evaluate(async ({ user, secret }) => {
    await api.auth.login({ email: user + "@farol.invalid", password: secret });
  }, { user, secret });
}

async function snapshot(page, file) {
  await page.screenshot({ path: path.join(captures, file + ".png"), animations: "disabled" });
}

async function fit(page, width, height) {
  await page.setViewportSize({ width, height });
  const box = await panel(page).boundingBox();
  assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,
    "Panel fuera del área visible");
  assert(await input(page).isVisible());
}

try {
  await run("Contrato HTTP, origen local, permisos y frontend original", async (page, context) => {
    const endpoint = lab + "/api/asistente/";
    assert.equal((await context.request.get(endpoint + "contexto?pantalla=admin:banners")).status(), 401);
    assert.equal((await context.request.post(endpoint + "admin", { data: { consulta: "¿Cómo creo un banner?" } })).status(), 401);
    assert.equal((await context.request.post(endpoint + "publico", { data: { consulta: "¿Cómo me registro?", role: "admin" } })).status(), 400);
    assert.equal((await context.request.get(endpoint + "contexto?pantalla=publico:portada", { headers: { Origin: "https://other.invalid" } })).status(), 404);
    assert.equal((await context.request.get(endpoint + "contexto?pantalla=publico:portada", { headers: { "X-Forwarded-For": "127.0.0.1" } })).status(), 404);
    for (const pathname of ["/.env", "/docs/asistente/admin/adm-usuarios.md", "/backend/src/app.js"]) {
      assert.equal((await context.request.get(lab + pathname)).status(), 404);
    }
    const config = await (await context.request.get(endpoint + "contexto?pantalla=publico:portada")).json();
    assert(config.destinos.every(({ id }) => id.startsWith("publico.")));
    await page.goto(original + "/directorio");
    assert.equal(await launcher(page).count(), 0);
    assert.equal((await context.request.post(original + "/api/asistente/publico", { data: { consulta: "¿Dónde está el Directorio?" } })).status(), 404);
  });

  await run("Interfaz pública, acciones, historial, Toast y cinco tamaños", async (page, context) => {
    await page.goto(doc + "/");
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: doc });
    await open(page);
    await panel(page).getByRole("button", { name: "Ampliar conversación" }).click();
    assert(await panel(page).evaluate(node => node.classList.contains("ra-ai-expanded")));
    await panel(page).getByRole("button", { name: "Restaurar tamaño" }).click();
    await page.keyboard.press("Escape");
    await launcher(page).waitFor();
    assert(await launcher(page).evaluate(node => document.activeElement === node));
    await open(page);
    const response = page.waitForResponse(item => item.url().endsWith("/api/asistente/publico") && item.request().method() === "POST");
    await panel(page).getByRole("button", { name: "¿Dónde está el Directorio de graduados?" }).click();
    assert.equal((await (await response).json()).modoRespuesta, "documental");
    await lastAnswer(page).waitFor();
    await lastAnswer(page).getByText("Fuentes documentales", { exact: false }).click();
    assert.match(await lastAnswer(page).locator("details[open]").innerText(), /directorio/i);
    await lastAnswer(page).getByRole("button", { name: "Copiar", exact: true }).click();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(clipboard, /directorio|graduados/i);
    const rating = page.waitForResponse(item => item.url().endsWith("/publico/valoracion"));
    await lastAnswer(page).getByRole("button", { name: "Útil", exact: true }).click();
    assert.equal((await rating).status(), 201);
    await waitForText(lastAnswer(page), "Valoración enviada");
    await page.evaluate(() => showToast("Comprobación de interfaz", "success"));
    await page.locator(".toast").waitFor();
    const [toastZ, assistantZ] = await page.evaluate(() => ["#toastContainer", ".ra-ai"]
      .map(css => Number(getComputedStyle(document.querySelector(css)).zIndex)));
    assert(toastZ > assistantZ);
    const sizes = [[1920, 1080], [1366, 768], [768, 1024], [390, 844], [320, 568]];
    for (const [width, height] of sizes) {
      await fit(page, width, height);
      if ([1366, 768, 320].includes(width)) await snapshot(page, "publico-" + width);
    }
    await page.locator("#mobileMenuToggle").click();
    await widget(page).waitFor({ state: "hidden" });
    await page.locator("#mobileMenuToggle").click();
    await open(page);
    await panel(page).getByRole("button", { name: "Minimizar conversación" }).click();
    await launcher(page).waitFor();
    await open(page);
    assert.equal(await lastAnswer(page).count(), 1);
    await panel(page).getByRole("button", { name: "Cerrar conversación" }).click();
    await launcher(page).waitFor();
    await open(page);
    await Promise.all([
      page.waitForURL("**/directorio"),
      lastAnswer(page).getByRole("button", { name: /^Ir a / }).click(),
    ]);
    await open(page);
    assert.match(await widget(page).locator(".ra-ai-user").innerText(), /Directorio/);
    await submit(page, "¿Cómo verifico mi certificado?");
    const negative = page.waitForResponse(item => item.url().endsWith("/publico/valoracion"));
    await lastAnswer(page).getByRole("button", { name: "No fue útil", exact: true }).click();
    assert.equal((await negative).status(), 201);
    await panel(page).getByRole("button", { name: "Limpiar conversación" }).click();
    assert.equal(await lastAnswer(page).count(), 0);
  });

  await run("Graduados, login del formulario, historial, cambio de cuenta, expiración y logout", async (page, context) => {
    await page.goto(lab + "/login.html");
    await page.locator("#email").fill("alba@farol.invalid");
    await page.locator("#password").fill(secret);
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith("/api/auth/login") && response.status() === 200),
      page.locator("#loginForm button[type=submit]").click(),
    ]);
    await page.waitForLoadState("networkidle");
    await page.goto(lab + "/fichapersonal");
    await open(page);
    await waitForText(widget(page), "Ayuda para graduados · Mi ficha");
    const answer = await submit(page, "¿Cómo exporto mi CV en PDF? Nota de práctica farol", "graduado");
    assert(answer.fuentes.some(source => source.id === "grad-cv"));
    assert(!JSON.stringify(answer).includes("adm-"));
    const saved = await page.evaluate(() => sessionStorage.getItem("red-alumni.assistant.graduados"));
    assert(saved && !saved.includes("Nota de práctica farol") && !saved.includes("feedbackTicket"));
    await fit(page, 390, 844);
    await snapshot(page, "graduado-390");
    await page.goto(lab + "/cartas.html");
    await open(page);
    assert.match(await widget(page).locator(".ra-ai-user").innerText(), /Consulta anterior/);
    const oldContext = await (await context.request.get(lab + "/api/asistente/contexto?pantalla=graduado:cartas")).json();
    assert.equal((await context.request.get(lab + "/api/asistente/contexto?pantalla=admin:banners")).status(), 403);
    await signIn(page, "bruno");
    await open(page);
    assert.equal(await widget(page).locator(".ra-ai-user").count(), 0);
    const stale = await context.request.post(lab + "/api/asistente/graduado", {
      headers: { "X-Alumni-Context": oldContext.identidad }, data: { consulta: "¿Cómo hago mi CV?" },
    });
    assert.equal(stale.status(), 409);
    await submit(page, "¿Cómo exporto mi CV en PDF?", "graduado");
    await context.clearCookies();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await widget(page).waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => sessionStorage.getItem("red-alumni.assistant.graduados")), null);
    assert.equal((await context.request.get(lab + "/api/asistente/contexto?pantalla=graduado:ficha")).status(), 401);
    await signIn(page, "bruno");
    await launcher(page).waitFor();
    await open(page);
    await submit(page, "¿Cómo preparo una carta de presentación?", "graduado");
    await page.evaluate(() => api.auth.logout());
    await widget(page).waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => sessionStorage.getItem("red-alumni.assistant.graduados")), null);
  });

  await run("Gestión, cambio de módulo, cuatro recorridos y convivencia con estudios", async (page, context) => {
    await page.goto(lab + "/login.html");
    await signIn(page, "admin");
    await page.goto(lab + "/admin.html?entity=banners");
    await open(page);
    await waitForText(widget(page), "Capacitación en Gestión · Banner Studio");
    const banner = await submit(page, "¿Cómo creo un banner paso a paso?", "admin");
    assert.equal(banner.tutorialId, "tour-banner");
    await lastAnswer(page).locator("[data-tutorial] summary").click();
    await fit(page, 1920, 1080);
    await snapshot(page, "gestion-banner-1920");
    const frame = page.frameLocator("iframe.banner-studio-frame");
    await frame.getByTitle("Editar banner", { exact: true }).first().click();
    await frame.locator('.step-indicator[data-step="5"]').click();
    await launcher(page).waitFor();
    await frame.locator("#ve-btn-fullscreen").click();
    await frame.locator(".visual-editor-card.is-fullscreen").waitFor();
    await widget(page).waitFor({ state: "hidden" });
    await frame.locator("#ve-btn-fullscreen").click();
    await launcher(page).waitFor();
    await page.evaluate(() => selectEntity("certificate-studio"));
    await launcher(page).waitFor();
    await open(page);
    await waitForText(widget(page), "Capacitación en Gestión · Certificate Studio Pro");
    assert.equal(await widget(page).locator(".ra-ai-user").count(), 1);
    const template = await submit(page, "¿Cómo creo una plantilla paso a paso?", "admin");
    const excel = await submit(page, "¿Cómo importo participantes desde Excel paso a paso?", "admin");
    assert.equal(template.tutorialId, "tour-cert-plantilla");
    assert.equal(excel.tutorialId, "tour-cert-excel");
    await lastAnswer(page).locator("[data-tutorial] summary").click();
    await snapshot(page, "gestion-certificados-1920");
    await page.getByRole("tab", { name: "Editor", exact: true }).click();
    await page.locator('#certificateStudioSection [data-action="expand"]').click();
    await page.locator("#certificateStudioSection.cs-studio-expanded").waitFor();
    await widget(page).waitFor({ state: "hidden" });
    await page.locator('#certificateStudioSection [data-action="expand"]').click();
    await launcher(page).waitFor();
    const graduateContext = await (await context.request.get(lab + "/api/asistente/contexto?pantalla=graduado:ficha")).json();
    const ficha = await context.request.post(lab + "/api/asistente/graduado", {
      headers: { "X-Alumni-Context": graduateContext.identidad },
      data: { consulta: "Guíame paso a paso para completar Mi ficha", modulo: "ficha" },
    });
    assert.equal((await ficha.json()).tutorialId, "tour-ficha");
    await page.goto(lab + "/fichapersonal");
    await open(page);
    assert.equal(await widget(page).locator(".ra-ai-user").count(), 0);
    await page.goto(lab + "/admin.html?entity=users");
    await open(page);
    assert.equal(await widget(page).locator(".ra-ai-user").count(), 3);
    await page.locator("#editDialog").evaluate(node => { node.hidden = false; });
    await widget(page).waitFor({ state: "hidden" });
  });

  await run("Red desconectada, cuota, timeout, reintento, cancelación y texto no ejecutable", async page => {
    await page.goto(doc + "/verificar-certificado");
    await open(page);
    const endpoint = "**/api/asistente/publico";
    const enter = async query => { await input(page).fill(query); await input(page).press("Enter"); };
    await page.route(endpoint, route => route.abort("failed"));
    await enter("¿Cómo verifico un certificado?");
    await waitForText(widget(page), /No se pudo conectar/);
    await page.unroute(endpoint);
    await widget(page).getByRole("button", { name: "Reintentar consulta" }).click();
    await lastAnswer(page).waitFor();
    await page.route(endpoint, route => route.fulfill({ status: 429, json: { error: "cuota" } }));
    await enter("¿Qué es la verificación?");
    await waitForText(widget(page), /alcanzó su límite/);
    await page.unroute(endpoint);
    await page.route(endpoint, () => {});
    await enter("¿Cómo uso el código para verificar?");
    await waitForText(widget(page), /Consultando/);
    await widget(page).getByRole("button", { name: "Cancelar consulta" }).click();
    await waitForText(widget(page), /Consulta cancelada/);
    assert.match(await input(page).inputValue(), /código/);
    await enter("¿Dónde verifico el código?");
    await widget(page).getByText(/tardó demasiado/).waitFor({ timeout: 11000 });
    await page.unroute(endpoint);
    const literal = "<img src=x onerror='window.asistenteMarcador=1'>";
    await page.route(endpoint, route => route.fulfill({ json: {
      texto: literal, modoRespuesta: "documental", estado: "respondida",
      enlaces: [{ titulo: "Enlace falso", ruta: "javascript:alert(1)", id: "publico.directorio" },
        { titulo: "Gestión falsa", ruta: "/admin.html?entity=users", id: "admin.usuarios" }],
    } }));
    await enter("¿Puedes darme una ruta?");
    await lastAnswer(page).getByText(literal, { exact: true }).waitFor();
    assert.equal(await lastAnswer(page).locator("img, .ra-ai-link").count(), 0);
    assert.equal(await page.evaluate(() => window.asistenteMarcador), undefined);
  });

  await run("Respuesta híbrida simulada y degradación real por presupuesto local", async page => {
    await page.goto(lab + "/login.html");
    await signIn(page, "alba");
    await page.goto(lab + "/fichapersonal");
    await open(page);
    const modes = [];
    for (const caseName of ["uno", "dos", "tres", "cuatro", "cinco", "seis"]) {
      const answer = await submit(page, "¿Puedes explicarme cómo exporto mi CV en PDF? Caso " + caseName, "graduado");
      modes.push(answer.modoRespuesta);
    }
    assert(modes.includes("hibrido_simulado"), modes.join(", "));
    assert(modes.includes("degradado"), modes.join(", "));
    await waitForText(lastAnswer(page), "Modo documental de respaldo");
  });
} finally {
  await browser.close();
}

console.log(JSON.stringify({ aprobadas: results.filter(Boolean).length, total: results.length }));
if (results.some(ok => !ok)) process.exitCode = 1;
