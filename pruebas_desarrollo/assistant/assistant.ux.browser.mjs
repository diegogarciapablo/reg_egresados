import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import { once } from "node:events";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), ".assistant-lab/browser/node_modules/playwright"));
const binary = [process.env.ASSISTANT_BROWSER_EXECUTABLE, chromium.executablePath(),
  path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe")].find(file => file && existsSync(file));
const [mode, digest] = process.argv.slice(2);
assert(binary);
assert.match(digest ?? "", /^[a-f0-9]{64}$/);
const baseline = mode !== "nueva";
const origin = "http://127.0.0.1:8093";
const transport = baseline ? origin : "http://127.0.0.1:18094";
const output = path.resolve(process.env.ASSISTANT_UX_OUTPUT ?? ".assistant-lab/fase28a11-desarrollo/capturas");
const microphone = path.resolve(".assistant-lab/fase28a11-desarrollo/dictado-sintetico.wav");
await mkdir(output, { recursive: true });
const phrase = "Hola, ¿quién eres y qué puedes hacer por mí?";

// El navegador conserva su origen habitual y envía el WAV binario al clon por TCP.
const relay = http.createServer((request, response) => {
  const target = new URL(request.url, origin);
  if (![origin, transport].includes(target.origin)) return response.writeHead(404).end();
  const headers = { ...request.headers, host: new URL(origin).host };
  if (headers.origin === transport) headers.origin = origin;
  const upstream = http.request({ hostname: "127.0.0.1", port: 18093,
    path: target.pathname + target.search, method: request.method, headers }, incoming => {
    response.writeHead(incoming.statusCode, incoming.headers);
    incoming.pipe(response);
  });
  upstream.on("error", () => { if (!response.headersSent) response.writeHead(502); response.end(); });
  response.on("close", () => { if (!response.writableEnded) upstream.destroy(); });
  request.pipe(upstream);
});
if (!baseline) await once(relay.listen(18094, "127.0.0.1"), "listening");
const browser = await chromium.launch({ executablePath: binary, args: baseline ? [] : [
  "--proxy-server=" + transport, "--proxy-bypass-list=<-loopback>",
  "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
  "--use-file-for-fake-audio-capture=" + microphone, "--autoplay-policy=no-user-gesture-required",
] });

async function session(email, route, zoom = "desktop") {
  const sizes = { desktop: [1440, 960], laptop: [1366, 768], mobile: [390, 844], narrow: [320, 740] };
  const [width, height] = sizes[zoom];
  const touch = zoom === "mobile" || zoom === "narrow";
  const context = await browser.newContext({ viewport: { width, height },
    isMobile: touch, hasTouch: touch, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await context.route("**/*", intercepted => intercepted.request().url().startsWith(origin + "/")
    ? intercepted.continue() : intercepted.abort());
  if (email) {
    const login = await context.request.post(transport + "/api/auth/login", {
      data: { email: email + "@farol.invalid", password: "Farol-Laboratorio-42" },
    });
    assert.equal(login.status(), 200);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(14000);
  const loaded = await page.goto(origin + route);
  assert.equal(loaded.headers()["x-farol-release-sha256"], digest);
  await page.getByRole("button", { name: "Abrir Farol" }).click();
  return { context, page, panel: page.locator("#ra-ai-panel") };
}

async function ask({ page }, question, scope) {
  const post = page.waitForResponse(response => response.url().endsWith("/api/asistente/" + scope)
    && response.request().method() === "POST");
  const field = page.locator("#ra-ai-query");
  await field.fill(question);
  await field.press("Enter");
  const response = await post;
  assert.equal(response.status(), 200);
  await page.getByRole("button", { name: "Enviar consulta" }).waitFor();
  return response.json();
}

async function captures(view, viewport) {
  const answer = await ask(view, phrase, "graduado");
  assert.match(answer.texto, /Soy Farol/);
  const document = await ask(view, "¿Cómo descargo mi CV en PDF?", "graduado");
  assert(document.fuentes.some(source => source.id === "grad-cv"));
  const sources = view.panel.getByText(/Fuentes(?: documentales)? \(1\)/).last();
  await sources.waitFor();
  await view.panel.screenshot({ path: path.join(output, (baseline ? "antes-" : "despues-") + viewport + ".png") });
  return answer;
}

async function dictation(view) {
  const { page, panel } = view;
  let posts = 0;
  let uploads = 0;
  page.on("request", request => {
    if (request.method() === "POST" && request.url().endsWith("/api/asistente/graduado")) posts++;
    if (request.method() === "POST" && request.url().endsWith("/graduado/transcribir")) uploads++;
  });
  const mic = panel.getByRole("button", { name: "Iniciar dictado", exact: true });
  const confirm = panel.getByRole("button", { name: "Enviar dictado", exact: true });
  const cancel = panel.getByRole("button", { name: "Cancelar dictado", exact: true });
  await mic.focus();
  await page.keyboard.press("Enter");
  await confirm.waitFor();
  await panel.locator(".ra-ai-wave path").waitFor();
  await cancel.click();
  await mic.waitFor();
  assert.equal(await mic.evaluate(button => document.activeElement === button), true);
  assert.equal(posts + uploads, 0);

  await mic.click();
  await confirm.waitFor();
  await page.waitForFunction(() => document.querySelector(".ra-ai-voice-time")?.textContent === "0:02");
  const wave = panel.locator(".ra-ai-wave path");
  await page.waitForFunction(() => {
    const points = document.querySelector(".ra-ai-wave path")?.getAttribute("d") ?? "";
    return new Set([...points.matchAll(/,([-\d.]+)/g)].map(item => item[1])).size > 2;
  });
  const coordinates = await wave.getAttribute("d");
  assert(coordinates);
  const release = Promise.withResolvers();
  await page.route("**/graduado/transcribir", async intercepted => {
    await release.promise;
    await intercepted.abort().catch(() => {});
  }, { times: 1 });
  const transcribing = page.waitForRequest(request => request.url().endsWith("/graduado/transcribir"));
  try {
    await confirm.click();
    await transcribing;
    await panel.getByRole("button", { name: "Cancelar transcripción" }).click();
  } finally { release.resolve(); }
  await mic.waitFor();
  assert.equal(posts, 0);
  assert.equal(uploads, 1);

  await mic.click();
  await page.waitForFunction(() => document.querySelector(".ra-ai-voice-time")?.textContent === "0:03");
  const heard = page.waitForResponse(response => response.url().endsWith("/graduado/transcribir"));
  const submitted = page.waitForResponse(response => response.url().endsWith("/api/asistente/graduado")
    && response.request().method() === "POST", { timeout: 26000 }).catch(error => error);
  await confirm.click();
  const result = await heard;
  assert.equal(result.status(), 200, await result.text());
  const transcript = await result.json();
  assert.equal(transcript.simulated, false);
  assert(transcript.text.trim().length >= 2);
  const turn = await submitted;
  if (turn instanceof Error) throw turn;
  assert.equal(turn.status(), 200);
  assert.equal(turn.request().postDataJSON().consulta, transcript.text.trim());
  assert.equal(posts, 1);
  assert.equal(uploads, 2);
  console.log("PASS micrófono virtual, forma de onda, tiempo, cancelación y una entrega mediante Whisper real");

  await panel.getByRole("button", { name: "Enviar consulta" }).waitFor();
  for (const fixture of [
    { status: 422, payload: { error: "No se detectó sonido suficiente." }, notice: "No se detectó sonido suficiente." },
    { status: 200, payload: { text: "   ", simulated: false }, notice: "No se obtuvo un dictado utilizable." },
  ]) {
    const url = "**/graduado/transcribir";
    await page.route(url, interception => interception.fulfill({ status: fixture.status, json: fixture.payload }), { times: 1 });
    await mic.click();
    await page.waitForFunction(() => document.querySelector(".ra-ai-voice[data-phase='recording'] .ra-ai-voice-time")?.textContent === "0:01");
    await confirm.click();
    await panel.getByText(fixture.notice, { exact: true }).waitFor();
    assert.equal(posts, 1);
  }
  console.log("PASS protección de interfaz ante rechazo de audio y transcripción vacía");
}

try {
  const desktop = await session("alba", "/fichapersonal");
  if (mode === "tdd") {
    assert.equal(await desktop.panel.locator(".ra-ai-mark img").getAttribute("src"), "/assets/alumni-robot.svg");
    await desktop.panel.getByRole("button", { name: "Iniciar dictado", exact: true }).waitFor();
  }
  const answer = await captures(desktop, "escritorio");
  const mobile = await session("alba", "/fichapersonal", "mobile");
  await captures(mobile, "movil");
  if (baseline) {
    const settings = await desktop.context.request.get(transport + "/api/asistente/contexto?pantalla=graduado:ficha");
    const { identidad } = await settings.json();
    const sample = await desktop.context.request.post(transport + "/api/asistente/graduado/escuchar/" + answer.vozId,
      { headers: { "X-Alumni-Context": identidad } });
    assert.equal(sample.status(), 200);
    const wav = await sample.body();
    assert.equal(wav.subarray(0, 4).toString(), "RIFF");
    await writeFile(microphone, wav);
  } else {
    for (const [size, width] of [["laptop", 1366], ["narrow", 320]]) {
      const view = await session("alba", "/fichapersonal", size);
      await captures(view, String(width));
      assert(await view.panel.evaluate(panel => {
        const bounds = panel.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth + 1 && panel.scrollWidth <= panel.clientWidth + 1;
      }));
      await view.context.close();
    }
    assert.equal(await desktop.panel.locator(".ra-ai-mark img").getAttribute("src"), "/assets/alumni-robot.svg");
    assert.equal(await mobile.panel.evaluate(panel => panel.getBoundingClientRect().width <= innerWidth), true);
    const source = mobile.panel.getByText(/Fuentes \(1\)/).last();
    await source.focus();
    await mobile.page.keyboard.press("Enter");
    assert(await source.evaluate(item => item.parentElement.open));
    await mobile.panel.getByRole("button", { name: "Iniciar dictado" }).click();
    await mobile.panel.getByRole("button", { name: "Enviar dictado" }).waitFor();
    await mobile.panel.getByRole("button", { name: "Cancelar dictado" }).click();
    await mobile.panel.getByRole("button", { name: "Iniciar dictado" }).waitFor();
    await desktop.page.bringToFront();
    const copy = desktop.panel.getByRole("button", { name: "Copiar respuesta" }).last();
    assert.equal(await copy.textContent(), "");
    const feedback = desktop.page.waitForResponse(response => response.url().endsWith("/graduado/valoracion"));
    await desktop.panel.getByRole("button", { name: "Útil", exact: true }).last().click();
    assert.equal((await feedback).status(), 201);
    await desktop.panel.getByText("Valoración enviada", { exact: true }).waitFor();
    const settings = desktop.panel.getByLabel("Configuración de Farol", { exact: true });
    await settings.focus();
    await desktop.page.keyboard.press("Enter");
    const auto = desktop.panel.getByRole("checkbox", { name: "Lectura automática" });
    await auto.waitFor();
    assert.equal(await auto.isChecked(), false);
    await auto.focus();
    await desktop.page.keyboard.press("Space");
    assert.equal(await auto.isChecked(), true);
    await desktop.page.keyboard.press("Space");
    await desktop.page.keyboard.press("Escape");
    assert.equal(await settings.evaluate(item => document.activeElement === item), true);
    const listen = desktop.panel.getByRole("button", { name: "Escuchar respuesta" }).last();
    const wav = desktop.page.waitForResponse(response => response.url().includes("/graduado/escuchar/"));
    await listen.click();
    assert.equal((await wav).status(), 200);
    await desktop.panel.getByText("Reproduciendo…", { exact: true }).waitFor();
    await desktop.panel.getByRole("button", { name: "Detener lectura" }).click();
    await desktop.panel.getByRole("button", { name: "Detener lectura" }).waitFor({ state: "hidden" });
    await desktop.page.keyboard.press("Escape");
    assert.equal(await desktop.page.getByRole("button", { name: "Abrir Farol" }).evaluate(item => document.activeElement === item), true);
    await desktop.page.getByRole("button", { name: "Abrir Farol" }).click();
    await dictation(desktop);
    console.log("PASS foco, fuentes, configuración, Piper y detención de lectura");
  }
} finally {
  await browser.close();
  if (!baseline) relay.close();
}
