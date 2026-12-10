import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT ?? path.join(root, ".assistant-lab/browser/node_modules/playwright"));
const binary = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
assert(binary, "Instala Chromium o indica su ejecutable.");
const original = "http://127.0.0.1:8080";
const integrated = "http://127.0.0.1:8081";
const farol = "http://127.0.0.1:8091";
const browser = await chromium.launch({ executablePath: binary, headless: true });
const results = [];

async function run(name, work) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
  context.setDefaultTimeout(10000);
  await context.route("**/*", route => [original, integrated, farol].some(url => route.request().url().startsWith(url + "/"))
    ? route.continue() : route.abort());
  try {
    const page = await context.newPage();
    await work(context, page);
    results.push(true);
    console.log("PASS " + name);
  } catch (error) {
    results.push(false);
    console.error("FAIL " + name + "\n" + error.stack);
  } finally {
    await context.close();
  }
}

try {
  await run("El Directorio integrado utiliza los mismos registros originales y conserva Farol separado", async context => {
    const datasets = await Promise.all([original, integrated, farol].map(async url => {
      const response = await context.request.get(url + "/api/graduates");
      assert.equal(response.status(), 200);
      return response.json();
    }));
    const [main, bridge, isolated] = datasets;
    assert(main.total > 0);
    assert.equal(bridge.total, main.total);
    assert(main.items.every((row, index) => row.id === bridge.items[index]?.id));
    assert(!JSON.stringify(bridge).includes("FAROL-"));
    assert(JSON.stringify(isolated).includes("FAROL-"));
    console.log("Directorios HTTP " + [main.total, bridge.total, isolated.total].join("/"));
  });

  await run("Portada con banners, Directorio y verificación sin errores de aplicación", async (context, page) => {
    const exceptions = [];
    const consoleErrors = [];
    page.on("pageerror", error => exceptions.push(error.message));
    page.on("console", message => {
      const source = message.location().url;
      if (message.type() === "error" && source.startsWith(integrated)) consoleErrors.push(source);
    });
    const configured = async base => {
      const response = await context.request.get(base + "/api/banner-studio/public");
      assert.equal(response.status(), 200);
      return response.json();
    };
    const [regular, local] = await Promise.all([configured(original), configured(integrated)]);
    assert(regular.banners.length > 0);
    assert.deepEqual(regular.banners.map(banner => banner.id), local.banners.map(banner => banner.id));
    await page.goto(integrated + "/");
    await page.locator(".hero__slides .slide:not([hidden]):not(.hero__fallback)").first().waitFor();
    assert.equal(await page.locator(".assistant-environment-note").count(), 0);
    await page.getByRole("button", { name: "Abrir Red Alumni AI" }).click();
    await page.locator("#ra-ai-environment").waitFor();
    assert.equal((await page.locator("#ra-ai-environment").innerText()).trim(), "Datos originales · asistente documental local");
    await page.goto(integrated + "/directorio");
    await page.locator("#directoryGrid .graduate-card").first().waitFor();
    await page.goto(integrated + "/verificar-certificado");
    await page.locator("#verification-code-form").waitFor();
    assert.deepEqual(exceptions, []);
    assert.deepEqual(consoleErrors, []);
    console.log("Banners HTTP activos " + local.banners.length);
  });

  await run("Burbuja documental, navegación autorizada y recorrido de interfaz sobre los datos originales", async (context, page) => {
    const rejected = await context.request.post(original + "/api/asistente/publico", { data: { consulta: "¿Dónde está el Directorio?" } });
    assert.equal(rejected.status(), 404);
    const view = await context.request.get(integrated + "/api/asistente/contexto?pantalla=publico:directorio");
    const evaluation = (await view.json()).evaluacionLocal === true;
    await page.goto(integrated + "/directorio");
    await page.getByRole("button", { name: "Abrir Red Alumni AI" }).click();
    const dialog = page.locator(".ra-ai").getByRole("dialog");
    const response = page.waitForResponse(item => item.request().method() === "POST" && item.url().endsWith("/api/asistente/publico"));
    await dialog.getByRole("textbox", { name: "Pregunta para Red Alumni AI" }).fill("¿Dónde está el Directorio de graduados?");
    await dialog.getByRole("button", { name: "Enviar consulta" }).click();
    const answer = await (await response).json();
    assert.equal(answer.modoRespuesta, "documental");
    assert.equal(answer.feedbackTicket, null);
    if (evaluation) {
      assert(answer.fuentes.some(source => source.id === "pub-directorio"));
      await page.getByRole("button", { name: "Cerrar conversación" }).click();
      await page.getByRole("button", { name: "Guía · Buscar graduados en el Directorio" }).click();
    } else {
      assert.equal(answer.tutorialId, "tour-directorio");
      assert.deepEqual(answer.fuentes, []);
      await dialog.locator("[data-tutorial='tour-directorio'] summary").click();
      await dialog.getByRole("button", { name: "Iniciar recorrido interactivo" }).click();
    }
    const tour = page.getByRole("region", { name: "Recorrido interactivo" });
    await tour.getByText("Paso 1 de 3", { exact: true }).waitFor();
    await tour.getByRole("button", { name: "Siguiente" }).click();
    await tour.getByText("Paso 2 de 3", { exact: true }).waitFor();
    await tour.getByRole("button", { name: "Cancelar recorrido" }).click();
    await tour.waitFor({ state: "hidden" });
    // Ningún nombre, folio, consulta real ni registro de producción se guarda en la prueba.
  });

  await run("Gestión y los dos estudios conservan la protección original y el laboratorio no presta permisos", async (context, page) => {
    for (const suffix of ["/api/admin/entities", "/api/banner-studio/admin/banners", "/api/certificate-studio/admin/templates"]) {
      const res = await context.request.get(integrated + suffix);
      assert([401, 403].includes(res.status()), suffix + " devolvió " + res.status());
    }
    const labCookie = "alumni_lab_session=prueba; alumni_lab_session.sig=prueba";
    const privateAssistant = await context.request.get(integrated + "/api/asistente/contexto?pantalla=admin:banners",
      { headers: { cookie: labCookie } });
    assert.equal(privateAssistant.status(), 401);
    assert.equal((await context.request.get(integrated + "/api/asistente/studio/resumen?scope=publico")).status(), 404);
    assert.equal((await context.request.get(integrated + "/api/asistente/contexto?pantalla=publico:directorio",
      { headers: { origin: "https://otro-origen.invalid" } })).status(), 404);
    await page.goto(integrated + "/admin.html");
    await page.waitForURL(url => /^\/login(?:\.html)?$/.test(url.pathname));
    await page.locator("#loginForm").waitFor();
  });
} finally { await browser.close(); }

console.log(JSON.stringify({ aprobadas: results.filter(Boolean).length, total: results.length }));
if (results.some(result => !result)) process.exitCode = 1;
