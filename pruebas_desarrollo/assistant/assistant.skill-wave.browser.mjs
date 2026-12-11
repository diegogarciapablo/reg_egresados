import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { trialBuildFingerprint } from "../../backend/src/application/assistant/skills/trialBuild.js";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ASSISTANT_PLAYWRIGHT
  ?? fileURLToPath(new URL("../../.assistant-lab/browser/node_modules/playwright", import.meta.url)));
const binary = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(file => file && existsSync(file));
assert(binary, "Se requiere Chromium local.");
const origin = "http://127.0.0.1:8093";
const password = process.env.FAROL_TRIAL_FIXTURE_PASSWORD;
assert(password, "La prueba requiere la credencial del fixture Farol suministrada al proceso.");
const expected = await trialBuildFingerprint();
const digest = value => createHash("sha256").update(value).digest("hex");
const screenshots = process.env.FAROL_27_SCREENSHOTS;
if (screenshots) mkdirSync(screenshots, { recursive: true });
const browser = await chromium.launch({ executablePath: binary, headless: true });
const checks = [];

async function farolPanel(page, width) {
  const farol = page.locator(".ra-ai-farol");
  const launch = page.getByRole("button", { name: "Abrir Farol" });
  await launch.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Farol" });
  await dialog.waitFor();
  const input = dialog.getByRole("textbox", { name: "Pregunta para Farol" });
  assert(await input.evaluate(node => node === document.activeElement));
  assert.match(await dialog.ariaSnapshot(), /heading "Farol"|dialog "Farol"/);
  assert.equal(await farol.getAttribute("data-activity"), "disponible");
  await dialog.locator('.ra-ai-mark img[src="/assets/farol.svg"]').evaluate(img => img.decode());
  assert.equal(await dialog.locator(".ra-ai-agent-list").count(), 0);
  if (screenshots) await dialog.screenshot({ animations: "disabled", path: join(screenshots, `farol-${width}-inicio.png`) });

  await input.fill("Buen día, Farol. ¿Quién eres?");
  await page.keyboard.press("Enter");
  await dialog.getByText(/^Soy Farol/).waitFor();
  await dialog.getByText("Guías y reglas locales", { exact: true }).waitFor();
  const contrast = await dialog.locator(".ra-ai-answer-label").evaluate(node => {
    const style = getComputedStyle(node);
    const luminance = value => value.match(/\d+/g).slice(0, 3).map(channel => Number(channel) / 255)
      .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
    const colors = [luminance(style.color), luminance(style.backgroundColor)];
    return (Math.max(...colors) + .05) / (Math.min(...colors) + .05);
  });
  assert(contrast >= 4.5);
  if (screenshots) await dialog.screenshot({ animations: "disabled", path: join(screenshots, `farol-${width}-respuesta.png`) });

  let release;
  let sawRequest;
  const requested = new Promise(resolve => { sawRequest = resolve; });
  const intercepted = new Promise(resolve => { release = resolve; });
  await page.route("**/api/asistente/publico", async route => {
    sawRequest();
    await intercepted;
    await route.abort().catch(() => {});
  }, { times: 1 });
  await input.fill("¿Dónde está el Directorio?");
  await dialog.getByRole("button", { name: "Enviar consulta" }).click();
  const cancel = dialog.getByRole("button", { name: "Cancelar consulta" });
  try {
    await requested;
    await cancel.waitFor();
    assert.equal(await farol.getAttribute("data-activity"), "procesando");
    assert(await cancel.evaluate(node => node === document.activeElement));
    if (width < 600) {
      assert.equal(await dialog.locator(".ra-ai-mark").evaluate(node => getComputedStyle(node, "::after").animationName), "none");
    } else {
      assert.equal(await dialog.locator(".ra-ai-mark").evaluate(node => getComputedStyle(node, "::after").animationIterationCount), "3");
    }
    await cancel.press("Enter");
    await dialog.getByText("Consulta cancelada.", { exact: true }).waitFor();
    assert.equal(await farol.getAttribute("data-activity"), "cancelado");
  } finally { release(); }
  await page.route("**/api/asistente/publico", route => route.fulfill({ status: 503, json: { error: "Error sintético" } }), { times: 1 });
  await input.press("Enter");
  await dialog.getByRole("button", { name: "Reintentar consulta" }).waitFor();
  assert.equal(await farol.getAttribute("data-activity"), "error");
  assert.equal(await dialog.locator(".ra-ai-mark").evaluate(node => getComputedStyle(node, "::after").animationName), "none");
  await input.press("Escape");
  await launch.waitFor();
  assert(await launch.evaluate(node => node === document.activeElement));
  await launch.click();
}

async function voicePanel(page, width) {
  await page.bringToFront();
  await page.getByRole("button", { name: "Abrir Farol" }).click();
  const dialog = page.getByRole("dialog", { name: "Farol" });
  const input = dialog.getByRole("textbox", { name: "Pregunta para Farol" });
  const auto = dialog.getByRole("button", { name: "Lectura automática" });
  assert.equal(await auto.getAttribute("aria-pressed"), "false");
  await input.fill("¿Quién eres, Farol?");
  await input.press("Enter");
  const listen = dialog.locator(".ra-ai-answer").last().getByRole("button", { name: "Escuchar respuesta" });
  await listen.waitFor();
  const [audio] = await Promise.all([
    page.waitForResponse(response => response.url().includes("/escuchar/"), { timeout: 22000 }),
    listen.click(),
  ]);
  assert.equal(audio.status(), 200);
  const wav = await audio.body();
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  await page.locator('.ra-ai-farol[data-activity="reproduciendo"]').waitFor();
  if (screenshots) await dialog.screenshot({ animations: "disabled", path: join(screenshots, `farol-${width}-voz.png`) });

  // Solo el micrófono es sintético. El WAV procede de Piper y pasa por el worklet y Whisper reales.
  await page.evaluate(async bytes => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      await audio.resume();
      const source = audio.createBufferSource();
      source.buffer = await audio.decodeAudioData(Uint8Array.from(bytes).buffer);
      source.loop = true;
      const destination = audio.createMediaStreamDestination();
      const track = destination.stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => { stop(); void audio.close(); };
      source.connect(destination);
      source.start();
      return destination.stream;
    };
  }, [...wav]);
  await dialog.getByRole("button", { name: "Micrófono" }).click();
  const record = dialog.getByRole("button", { name: "Iniciar grabación" });
  await record.click();
  await page.locator('.ra-ai-farol[data-activity="escuchando"]').waitFor();
  assert.equal(await dialog.getByRole("button", { name: "Detener lectura" }).isVisible(), false);
  await dialog.getByRole("button", { name: "Cancelar grabación" }).click();
  await dialog.getByText("Grabación cancelada.", { exact: true }).waitFor();
  await page.locator('.ra-ai-farol[data-activity="disponible"]').waitFor();
  await record.click();
  await dialog.locator(".ra-ai-voice-meter").getByText("2 s", { exact: true }).waitFor();
  const transcription = page.waitForResponse(response => response.url().endsWith("/transcribir"), { timeout: 20000 });
  await dialog.getByRole("button", { name: "Detener grabación" }).click();
  await page.locator('.ra-ai-farol[data-activity="transcribiendo"]').waitFor();
  const result = await transcription;
  assert.equal(result.status(), 200);
  const transcript = await result.json();
  assert.equal(transcript.simulated, false);
  await dialog.getByText("Transcripción local lista.", { exact: false }).waitFor();
  assert.equal(await input.inputValue(), transcript.text);
  await input.fill("Transcripción editada por el usuario.");
  await page.locator('.ra-ai-farol[data-activity="disponible"]').waitFor();
  await dialog.getByRole("button", { name: "Cerrar conversación" }).click();
  await dialog.waitFor({ state: "hidden" });
}

try {
  for (const width of [1366, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block",
      reducedMotion: width < 600 ? "reduce" : "no-preference", colorScheme: width < 600 ? "dark" : "light",
      isMobile: width < 600, hasTouch: width < 600 });
    try {
      await context.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      await page.goto(origin + "/");
      const frontend = {};
      for (const name of ["assistant.js", "assistant-studio.js", "ui.js", "admin.js"]) {
        const asset = await page.request.get(origin + "/js/" + name);
        assert.equal(asset.status(), 200);
        frontend[name] = digest(await asset.body());
        assert.equal(frontend[name], digest(readFileSync(new URL("../../frontend/js/" + name, import.meta.url))));
      }
      await farolPanel(page, width);
      await page.locator(".ra-ai-form").waitFor();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.evaluate(() => showToast("Comprobación visual", "success"));
      const toast = page.locator(".toast").filter({ hasText: "Comprobación visual" });
      await toast.locator(".toast-close").click();
      await toast.waitFor({ state: "hidden" });

      const signed = await page.request.post(origin + "/api/auth/login", {
        data: { email: "admin@farol.invalid", password },
      });
      assert.equal(signed.status(), 200);
      await page.goto(origin + "/admin.html?entity=assistant-studio");
      await page.locator("#assistantStudioSection").getByRole("heading", { name: "Resumen del ámbito" }).waitFor();
      await voicePanel(page, width);
      const result = await page.evaluate(async () => {
        const contextual = await fetch("/api/asistente/contexto?pantalla=admin:assistant-studio");
        const { identidad } = await contextual.json();
        const response = await fetch("/api/asistente/admin/evaluar-skills", {
          method: "POST", headers: { "content-type": "application/json", "x-alumni-context": identidad },
          body: JSON.stringify({
            consulta: "Devuelve un objeto JSON con datos estructurados",
            datos: { "admin.extraccion-estructurada": { text: "Cupos: 12", fields: [{ field: "cupos", type: "entero" }] } },
          }),
        });
        return { status: response.status, body: await response.json() };
      });
      assert.equal(result.status, 200);
      assert.equal(result.body.build, expected);
      assert.deepEqual(result.body.selected, ["admin.extraccion-estructurada"]);
      assert.equal(result.body.results[0].data.data.cupos, 12);
      assert.equal(result.body.results[0].data.origins.cupos[0], 1);
      const studio = page.locator("#assistantStudioSection");
      await studio.getByLabel("Ámbito de trabajo").selectOption("admin");
      await studio.getByRole("button", { name: "Skills", exact: true }).click();
      await studio.getByRole("row").filter({ hasText: "generar-presentacion" })
        .getByRole("button", { name: "Consultar Skill" }).click();
      await studio.getByText("Falta aprobación humana.", { exact: true }).waitFor();
      assert.equal(await studio.getByRole("button", { name: "Verificar paquete" }).count(), 1);
      assert.equal(await studio.getByRole("button", { name: "Aprobar versión y huella" }).count(), 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

      const fileResult = await page.evaluate(async () => {
        const contextual = await fetch("/api/asistente/contexto?pantalla=admin:assistant-studio");
        const { identidad } = await contextual.json();
        const response = await fetch("/api/asistente/admin/evaluar-skills", {
          method: "POST", headers: { "content-type": "application/json", "x-alumni-context": identidad },
          body: JSON.stringify({
            consulta: "Genera un archivo PowerPoint con el ejemplo",
            datos: { "admin.generar-presentacion": { slides: [{ title: "Ejemplo", points: ["Resultado"] }] } },
          }),
        });
        const body = await response.json();
        const file = body.results?.[0]?.data;
        const path = "/api/asistente/admin/archivos/" + file?.downloadId;
        const actual = await fetch(path, { headers: { "x-alumni-context": identidad } });
        const denied = await fetch(path);
        return { status: response.status, body, actualStatus: actual.status, deniedStatus: denied.status,
          mime: actual.headers.get("content-type"), disposition: actual.headers.get("content-disposition"),
          bytes: Array.from(new Uint8Array(await actual.arrayBuffer())) };
      });
      assert.equal(fileResult.status, 200);
      assert.equal(fileResult.body.build, expected);
      assert.deepEqual(fileResult.body.selected, ["admin.generar-presentacion"]);
      const { status, data } = fileResult.body.results[0];
      assert.equal(status, "ok");
      assert.equal(data.filename, "farol.pptx");
      assert.equal(data.content, undefined);
      assert.equal(fileResult.actualStatus, 200);
      assert.equal(fileResult.deniedStatus, 409);
      assert.equal(fileResult.mime, data.mimeType);
      assert.match(fileResult.disposition, /^attachment; filename="farol\.pptx"$/);
      assert.equal(digest(Buffer.from(fileResult.bytes)), data.sha256);

      await page.goto(origin + "/admin.html?entity=banners");
      await page.locator('iframe[src*="banner-studio"]').waitFor({ state: "attached" });
      await page.goto(origin + "/admin.html?entity=certificate-studio");
      await page.locator("#certificateStudioSection .cs-studio-frame").waitFor();
      checks.push({ width, frontend, backend: expected, status: "PASS" });
    } finally {
      await context.request.post(origin + "/api/auth/logout");
      await context.close();
    }
  }
  console.log(JSON.stringify({ chromium: true, origin, checks }));
} finally {
  await browser.close();
}
