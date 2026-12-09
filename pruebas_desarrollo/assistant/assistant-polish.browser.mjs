import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT ?? path.join(root, ".assistant-lab/browser/node_modules/playwright"));
const executablePath = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
assert(executablePath, "Chromium requerido");
const browser = await chromium.launch({ executablePath });
const integrated = "http://127.0.0.1:8081";
const farol = "http://127.0.0.1:8091";
const original = "http://127.0.0.1:8080";
const launcher = page => page.getByRole("button", { name: "Abrir Red Alumni AI" });
const notices = /Datos originales · asistente documental local|Laboratorio de Alumni AI · perfiles y cuentas ficticios/;
const notice = origin => origin === farol ? /Laboratorio de Alumni AI · perfiles y cuentas ficticios/ : /Datos originales · asistente documental local/;

async function cleanLayout(page) {
  assert.equal(await page.getByText(notices).and(page.locator(":visible")).count(), 0, page.url());
  assert.equal(await page.locator(".assistant-environment-note").count(), 0);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Desbordamiento en " + page.url());
}

async function login(page, user) {
  const response = await page.request.post(farol + "/api/auth/login", { data: { email: user + "@farol.invalid", password: "Farol-Laboratorio-42" } });
  assert.equal(response.status(), 200, "Inicio de sesión del fixture " + user);
  assert.equal((await response.json()).user.role === "admin", user === "admin");
}

async function hero(page, origin) {
  await page.goto(origin + "/");
  await page.locator(".hero__stage[data-photo], .hero__stage[data-content-position]").waitFor();
  return page.evaluate(() => {
    const get = selector => document.querySelector(selector).getBoundingClientRect();
    return { gap: get("#portada").top - get("#topbar").bottom, height: get(".hero__stage").height };
  });
}

try {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const mobile = viewport.width < 600;
    const context = await browser.newContext({ viewport, reducedMotion: mobile ? "reduce" : "no-preference" });
    await context.route("**/*", route => [original, integrated, farol].some(origin => route.request().url().startsWith(origin + "/"))
      ? route.continue() : route.abort());
    let page = await context.newPage();
    page.setDefaultTimeout(9500);
    const reference = await hero(page, original);
    for (const origin of [integrated, farol]) {
      const banner = await hero(page, origin);
      assert(Math.abs(banner.gap) <= 1, JSON.stringify({ origin, banner }));
      assert(Math.abs(banner.height - reference.height) <= 2, JSON.stringify({ origin, banner, reference }));
      await cleanLayout(page);
      const robot = launcher(page).locator('img[src="/assets/alumni-robot.svg"]');
      await robot.evaluate(img => img.decode());
      await launcher(page).hover();
      assert.equal(await robot.evaluate(img => getComputedStyle(img).transitionDuration), mobile ? "0s" : "0.22s");
      await launcher(page).click();
      await page.locator(".ra-ai-mark img").evaluate(img => img.decode());
      assert.match(await page.locator("#ra-ai-environment").innerText(), notice(origin));
      if (origin === farol) {
        const row = await page.locator(".ra-ai-form").evaluate(node => [...node.children].filter(child => !child.hidden).map(child => child.getBoundingClientRect().top));
        assert(row.every(y => Math.abs(y - row[0]) <= 1), "El micrófono y envío deben compartir fila");
      }
      await page.evaluate(() => showToast("Comprobación visual", "success"));
      const toast = page.locator(".toast").filter({ hasText: "Comprobación visual" });
      await toast.locator(".toast-close").click();
      await toast.waitFor({ state: "hidden" });
      if (mobile) {
        await page.locator('[aria-controls="topbarNav"]').click();
        await page.locator("#topbarNav.is-open").waitFor();
        await page.locator(".ra-ai").waitFor({ state: "hidden" });
        await page.keyboard.press("Escape");
        await launcher(page).waitFor();
      }
      await page.evaluate(() => showCreditsModal());
      await page.locator("#creditsModal [role=dialog]").waitFor();
      await page.locator(".ra-ai").waitFor({ state: "hidden" });
      for (const route of ["/directorio", "/comunidad", "/posgrados", "/verificar-certificado"]) {
        await page.goto(origin + route);
        await launcher(page).waitFor();
        await cleanLayout(page);
      }
      if (origin === integrated) {
        await page.evaluate(async () => {
          const { mountAssistantStudioReadOnly } = await import("/js/assistant-studio-readonly.js");
          const surface = document.createElement("section");
          document.body.append(surface);
          await mountAssistantStudioReadOnly(surface, { context: async () => ({ entorno: "original-local",
            studioConsulta: { candidatos: [], laboratorioUrl: "http://127.0.0.1:8091/admin?entity=assistant-studio" } }) });
        });
        assert.match(await page.locator(".as-environment").innerText(), notice(integrated));
      }
    }

    await login(page, "alba");
    await page.goto(farol + "/fichapersonal");
    await launcher(page).waitFor();
    await cleanLayout(page);
    await page.close();
    await context.clearCookies();
    page = await context.newPage();
    page.setDefaultTimeout(9500);
    await login(page, "admin");
    await page.goto(farol + "/admin.html?entity=assistant-studio&agentView=agentes");
    await launcher(page).waitFor();
    await page.getByRole("heading", { name: "Alumni Agent Studio" }).waitFor();
    assert.match(await page.locator(".as-environment").innerText(), notice(farol));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Desbordamiento en Agent Studio");
    await page.goto(farol + "/admin?entity=banners&draft=farol-ai-d0bf39a9-5088-4034-870c-a58c27742c61");
    const frame = page.frameLocator("iframe.banner-studio-frame");
    await frame.locator('.step-indicator[data-step="5"]').click();
    await frame.locator("#ve-btn-fullscreen").click();
    await frame.locator(".visual-editor-card.is-fullscreen").waitFor();
    await page.locator(".ra-ai").waitFor({ state: "hidden" });
    await frame.locator("#ve-btn-fullscreen").click();
    await launcher(page).waitFor();
    await page.goto(farol + "/admin?entity=certificate-studio&templateDraft=396adfe4-56a6-4f24-aed5-91a9e4cb82ae");
    const fullscreen = page.locator('#cs-panel-editor [data-action="fullscreen"]');
    const expand = page.locator('#cs-panel-editor [data-action="expand"]');
    await fullscreen.click();
    await page.waitForFunction(() => document.fullscreenElement || document.querySelector("#certificateStudioSection.cs-studio-expanded"));
    await page.locator(".ra-ai").waitFor({ state: "hidden" });
    await expand.click();
    await launcher(page).waitFor();
    console.log(`PASS ${viewport.width} px: portada, panel, avisos, Toasts, diálogos, ficha y Studios`);
    await context.close();
  }
} finally {
  await browser.close();
}
