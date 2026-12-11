import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { conversationFixture } from "./conversation-fixtures.mjs";
import { trialBuildFingerprint } from "../../backend/src/application/assistant/skills/trialBuild.js";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT
  ?? fileURLToPath(new URL("../../.assistant-lab/browser/node_modules/playwright", import.meta.url)));
const executablePath = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(name => name && existsSync(name));
const password = process.env.FAROL_TRIAL_FIXTURE_PASSWORD;
const farol = "http://127.0.0.1:8093";
assert(password && executablePath, "Se requieren el acceso del fixture de Farol y Chromium local.");
const digest = buffer => createHash("sha256").update(buffer).digest("hex");
const expectedBuild = await trialBuildFingerprint();
const fixture = await conversationFixture();
let browser;
const checks = [];

async function pageFor(width, origin) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block" });
  await context.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  return { context, page };
}

async function open(page, origin) {
  await page.goto(origin + "/admin.html?entity=assistant-studio");
  await page.getByRole("button", { name: "Abrir Farol" }).click();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}

async function ask(page, text, field = "Pregunta para Farol") {
  await page.getByRole("textbox", { name: field }).fill(text);
  const response = page.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/api/asistente/admin"));
  await page.getByRole("button", { name: "Enviar consulta" }).click();
  const result = await response;
  assert.equal(result.status(), 200);
  return result.json();
}

try {
  browser = await chromium.launch({ executablePath, headless: true });
  for (const width of [1366, 390]) {
    const live = await pageFor(width, farol);
    try {
      const login = await live.page.request.post(farol + "/api/auth/login", { data: { email: "admin@farol.invalid", password } });
      assert.equal(login.status(), 200);
      await open(live.page, farol);
      for (const file of ["js/assistant.js", "js/assistant-render.js", "js/api.js", "css/assistant.css"]) {
        const asset = await live.page.request.get(farol + "/" + file);
        assert.equal(asset.status(), 200);
        assert.equal(digest(await asset.body()), digest(readFileSync(new URL("../../frontend/" + file, import.meta.url))));
      }
      const unavailable = await ask(live.page, "Compón análisis de datos");
      assert.equal(unavailable.habilidad.build, expectedBuild);
      assert.equal(unavailable.habilidad.estado, "denegada");
      await live.page.getByText("La capacidad solicitada no está disponible para esta sesión y ámbito.", { exact: true }).first().waitFor();
      assert.equal(await live.page.getByRole("button", { name: "Aportar datos JSON" }).count(), 0);
    } finally {
      await live.page.request.post(farol + "/api/auth/logout");
      await live.context.close();
    }
    const isolated = await pageFor(width, fixture.origin);
    try {
      assert.equal((await isolated.page.request.post(fixture.origin + "/fixture/session/alice")).status(), 204);
      await open(isolated.page, fixture.origin);
      const initial = await ask(isolated.page, "Genera un gráfico descargable");
      assert.equal(initial.habilidad.estado, "aclaracion");
      await isolated.page.getByRole("button", { name: "Aportar datos JSON" }).click();
      const complete = await ask(isolated.page, JSON.stringify({ title: "Prueba Chromium", series: [{ label: "Muestra", value: 7 }] }),
        "Datos JSON de la habilidad");
      assert.equal(complete.habilidad.estado, "completada");
      const downloadPromise = isolated.page.waitForEvent("download");
      await isolated.page.getByRole("button", { name: "Descargar farol.pdf" }).click();
      const download = await downloadPromise;
      const buffer = readFileSync(await download.path());
      assert.equal(download.suggestedFilename(), "farol.pdf");
      assert.equal(digest(buffer), complete.habilidad.pasos[0].archivo.sha256);
      assert.equal(await isolated.page.getByText(/Prueba Chromium/).count(), 0);
      assert.equal(await isolated.page.getByRole("textbox", { name: "Pregunta para Farol" }).count(), 1);

      const plan = await isolated.page.evaluate(async () => {
        const { workflowCard } = await import("/js/assistant-actions.js");
        const workflow = { title: "Plan sintético", status: "ejecutando", reviewOf: "solo-local",
          progress: { tasks: [
            { id: "comprobar", agent: "analisis", state: "verificado", after: [] },
            { id: "revisar", agent: "revision", state: "ejecutando", after: ["comprobar"], reviewOf: "comprobar" },
            { id: "entregar", agent: "documentacion", state: "bloqueado", after: ["revisar"], reason: "dependencia" },
            { id: "contrastar", agent: "investigacion", state: "ejecutando", after: [] },
          ] },
        };
        const card = workflowCard(workflow, { farol: "Farol" }, { answer: { workflow } }, {});
        const checkpoint = { ...workflow, status: "parcialmente_completado",
          progress: { tasks: [{ id: "confirmar", agent: "documentacion", state: "requiere_aprobacion_humana", after: [] }] } };
        const partial = workflowCard(checkpoint, { farol: "Farol" }, { answer: { workflow: checkpoint } }, {});
        return {
          text: card.textContent,
          partial: partial.textContent,
          accessible: card.querySelector("ul").getAttribute("aria-label"),
          tasks: card.querySelectorAll("li").length,
        };
      });
      assert.equal(plan.accessible, "Agentes y tareas del plan");
      assert.equal(plan.tasks, 4);
      assert.match(plan.text, /Coordinando agentes/);
      assert.match(plan.text, /Revisando resultados.*Depende de comprobar.*Bloqueado.*Dependencia sin completar/);
      assert.match(plan.partial, /Parcialmente completado.*Esperando aprobación/);
      assert.doesNotMatch(plan.text, /solo-local/);
    } finally { await isolated.context.close(); }
    checks.push({ width, live: "borradores bloqueados y activos iguales", synthetic: "aclaración, continuación y PDF con SHA-256" });
  }
  console.log(JSON.stringify(checks));
} finally {
  await browser?.close();
  await fixture.close();
}
