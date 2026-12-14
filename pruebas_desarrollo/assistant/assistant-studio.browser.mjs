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
assert(binary, "Instala Chromium o indica su ejecutable.");
const origin = "http://127.0.0.1:8091";
const lab = origin + "/api/asistente";
const captures = path.resolve(root, process.env.ASSISTANT_BROWSER_CAPTURES ?? ".assistant-lab/capturas/red-alumni-ai-fases-6-7-8");
mkdirSync(captures, { recursive: true });
const browser = await chromium.launch({ executablePath: binary, headless: true });
const capture = (page, name) => page.screenshot({ path: path.join(captures, name + ".png"), animations: "disabled" });
const guide = page => page.getByRole("region", { name: "Recorrido interactivo" });
const checks = [];

async function run(title, test) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
  ctx.setDefaultTimeout(12500);
  await ctx.route("**/*", request => request.request().url().startsWith(origin + "/") ? request.continue() : request.abort());
  const page = await ctx.newPage();
  page.on("dialog", dialog => dialog.accept());
  try { await test(page, ctx); checks.push(true); console.log("PASS " + title); }
  catch (error) { checks.push(false); console.error("FAIL " + title + "\n" + error.stack); }
  finally { await ctx.close(); }
}

async function signIn(page, user) {
  await page.goto(origin + "/login");
  await page.evaluate(user => api.auth.login({ email: user + "@farol.invalid", password: "Farol-Laboratorio-42" }), user);
}
async function requestStudio(ctx, resource, options = {}) {
  const info = await ctx.request.get(lab + "/contexto?pantalla=admin:assistant-studio");
  const membership = await info.json();
  return ctx.request.fetch(lab + "/studio" + resource, {
    ...options, headers: { "X-Alumni-Context": membership.identidad ?? "-", ...options.headers },
  });
}
async function expectResponse(response, code = 200) {
  assert.equal(response.status(), code, (await response.text()).slice(0, 320));
  return response.json();
}
const post = (ctx, resource, data) => requestStudio(ctx, resource, { method: "POST", data });
const change = (ctx, version, action) => post(ctx, "/transicion", { version, action });
const ref = ({ scope, kind, id, revision }) => ({ scope, kind, id, revision });

try {
  await run("Recorrido público en 320 y 390 px, teclado, pausa, reanudación y finalización", async page => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(origin + "/directorio");
    const launcher = page.getByRole("button", { name: "Guía · Buscar graduados en el Directorio" });
    await launcher.focus();
    await page.keyboard.press("Enter");
    await guide(page).getByText("Paso 1 de 3", { exact: true }).waitFor();
    await page.locator(".ra-tour-ring").waitFor();
    await capture(page, "recorrido-directorio-320");
    await guide(page).getByRole("button", { name: "Pausar" }).click();
    await guide(page).getByText("Recorrido pausado", { exact: true }).waitFor();
    await page.reload();
    await guide(page).getByText("Recorrido pausado", { exact: true }).waitFor();
    await guide(page).getByRole("button", { name: "Reanudar" }).click();
    await guide(page).getByRole("button", { name: "Siguiente" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await guide(page).getByRole("button", { name: "Siguiente" }).click();
    await guide(page).getByRole("button", { name: "Finalizar" }).click();
    await guide(page).getByText("Recorrido finalizado", { exact: true }).waitFor();
    await guide(page).getByRole("button", { name: "Cerrar recorrido" }).click();
    await guide(page).waitFor({ state: "hidden" });
  });

  await run("Continuidad entre pantallas, ancla ausente y denegación de recorridos privados", async (page, ctx) => {
    await page.goto(origin + "/");
    await page.getByRole("button", { name: "Abrir Red Alumni AI" }).click();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("alumni:start-tour", {
      detail: { id: "tour-verificacion", scope: "publico" },
    })));
    await guide(page).getByRole("button", { name: "Abrir módulo" }).click();
    await page.waitForURL("**/verificar-certificado");
    await guide(page).getByText("Paso 1 de 3").waitFor();
    await guide(page).getByRole("button", { name: "Cancelar recorrido" }).click();
    assert.equal((await ctx.request.get(lab + "/admin/recorridos/tour-banner")).status(), 401);
    assert.equal((await ctx.request.get(lab + "/publico/recorridos/tour-banner")).status(), 404);
    await page.goto(origin + "/directorio");
    await page.locator('main [data-tour-id="directorio.buscar"]').evaluate(node => node.removeAttribute("data-tour-id"));
    await page.getByRole("button", { name: "Guía · Buscar graduados en el Directorio" }).click();
    await guide(page).getByRole("button", { name: "Reintentar elemento" }).waitFor();
    await guide(page).getByRole("button", { name: "Siguiente" }).click();
    await guide(page).getByText("Paso 2 de 3").waitFor();
  });

  await run("Mi ficha y revocación al cerrar la sesión", async page => {
    await signIn(page, "alba");
    await page.goto(origin + "/fichapersonal");
    await page.getByRole("button", { name: /^Guía · .*ficha/i }).first().click();
    await guide(page).getByText("Paso 1 de 8").waitFor();
    await page.evaluate(() => api.auth.logout());
    await guide(page).waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => sessionStorage.getItem("red-alumni.tour")), null);
  });

  await run("Pilotos de Banner, plantilla y Excel con controles reales", async page => {
    await signIn(page, "admin");
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(origin + "/admin?entity=banners");
    await page.getByRole("button", { name: /^Guía · Crear un banner/ }).click();
    await guide(page).getByText("Paso 1 de 7").waitFor();
    const next = guide(page).getByRole("button", { name: "Siguiente" });
    assert(await next.isDisabled());
    await page.frameLocator("iframe.banner-studio-frame").locator('[data-tour-id="banner.inicio"]').click();
    await next.click();
    await guide(page).getByText("Paso 2 de 7").waitFor();
    await capture(page, "recorrido-banner-1920");
    await guide(page).getByRole("button", { name: "Cancelar recorrido" }).click();
    await page.goto(origin + "/admin?entity=certificate-studio");
    await page.getByRole("button", { name: /^Guía · .*plantilla/i }).first().click();
    await guide(page).getByText("Paso 1 de 8").waitFor();
    await page.getByRole("tab", { name: "Mis plantillas", exact: true }).click();
    await next.click();
    await guide(page).getByText("Paso 2 de 8").waitFor();
    await guide(page).getByRole("button", { name: "Cancelar recorrido" }).click();
    await page.getByRole("button", { name: /^Guía · .*Excel/i }).click();
    await page.getByRole("tab", { name: "Importar participantes", exact: true }).click();
    await next.click();
    await guide(page).getByText("Paso 2 de 8").waitFor();
    await capture(page, "recorrido-excel-1920");
  });

  await run("Assistant Studio en cinco resoluciones, formularios y laboratorio", async page => {
    await signIn(page, "admin");
    await page.goto(origin + "/admin?entity=assistant-studio");
    const studio = page.locator("#assistantStudioSection");
    await studio.getByRole("heading", { name: "Resumen del ámbito" }).waitFor();
    const guidance = await page.evaluate(async () => {
      const scope = await api.assistant.context("admin:assistant-studio");
      return api.assistant.ask("admin", scope.identidad, { consulta: "¿Cómo reviso una propuesta de aprendizaje en Assistant Studio?" });
    });
    assert(guidance.enlaces.some(item => item.id === "admin.asistente"));
    for (const [width, height] of [[1920,1080], [1366,768], [768,1024], [390,844], [320,568]]) {
      await page.setViewportSize({ width, height });
      const box = await studio.boundingBox();
      assert(box && box.x >= 0 && box.x + box.width <= width + 1);
      if ([1920,390].includes(width)) await capture(page, "assistant-studio-" + width);
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    await studio.getByRole("button", { name: "Conocimiento" }).click();
    await studio.getByRole("button", { name: "Consultar guía", exact: true }).first().click();
    await studio.locator(".as-markdown").waitFor();
    await studio.getByRole("button", { name: "Nuevo borrador" }).click();
    await studio.getByLabel("Contenido Markdown").fill("## Demostración\n<img src=x onerror=alert(1)>");
    await studio.getByRole("button", { name: "Previsualizar" }).click();
    assert.equal(await studio.locator(".as-preview img").count(), 0);
    await studio.getByRole("button", { name: "Laboratorio" }).click();
    await studio.getByLabel("Módulo autorizado").selectOption("directorio");
    await studio.getByLabel("Pregunta ficticia").fill("¿Dónde está el Directorio de graduados?");
    await studio.getByLabel("La pregunta es sintética").check();
    await studio.getByRole("button", { name: "Ejecutar evaluación" }).click();
    await studio.getByRole("heading", { name: "Resultado" }).waitFor();
    await capture(page, "laboratorio-1366");
    await studio.getByRole("button", { name: "Aprendizaje" }).click();
    await studio.getByRole("heading", { name: "Bandeja de aprendizaje" }).waitFor();
    await capture(page, "aprendizaje-1366");
  });

  await run("Ciclo editorial, autorización dual, índice y reevaluación de aprendizaje", async (page, author) => {
    const reviewer = await browser.newContext();
    const reviewPage = await reviewer.newPage();
    try {
      assert.equal((await author.request.get(lab + "/studio/resumen?scope=publico")).status(), 401);
      await signIn(page, "admin");
      await signIn(reviewPage, "revision");
      const suffix = Date.now().toString(36);
      const id = "prueba-calibrador-" + suffix;
      const query = "¿Qué es el calibrador farol " + suffix + "?";
      const body = { scope: "publico", kind: "guia", id, base: 0,
        payload: { title: "Calibrador farol " + suffix, module: "directorio", destination: "publico.directorio",
          content: "## Descripción\nEl calibrador farol " + suffix + " es una referencia ficticia de verificación del índice." } };
      const saved = ref(await expectResponse(await post(author, "/version", body)));
      await expectResponse(await post(author, "/version", body), 409);
      await expectResponse(await post(reviewer, "/version", body), 403);
      const before = await expectResponse(await author.request.post(lab + "/publico", { data: { consulta: query, modulo: "directorio" } }));
      assert(!before.fuentes.some(source => source.id === id));
      const caseId = (await expectResponse(await post(author, "/casos", { scope:"publico", module:"directorio",
        question:query, synthetic:true, expected:{ source:id, intent:"explicacion" } }))).id;
      await expectResponse(await change(author, saved, "enviar"));
      await expectResponse(await change(author, saved, "aprobar"), 403);
      await expectResponse(await change(reviewer, saved, "aprobar"), 409);
      const test = await expectResponse(await post(author, "/evaluar", { scope:"publico", mode:"documental", caseId, candidate:saved }));
      assert.deepEqual(test.checks, { intencion:true, evidencia:true });
      await expectResponse(await change(reviewer, saved, "aprobar"));
      await expectResponse(await change(reviewer, saved, "activar"));
      const reindex = await expectResponse(await post(reviewer, "/reindexar", { scope:"publico" }));
      assert(reindex.unchanged);
      assert.deepEqual(reindex.stale, []);
      const live = await expectResponse(await author.request.post(lab + "/publico", { data: { consulta: query, modulo: "directorio" } }));
      assert(live.fuentes.some(source => source.id === id));
      const verified = await expectResponse(await post(reviewer, "/evaluar", { scope:"publico", mode:"documental", caseId, candidate:saved }));
      assert(Object.values(verified.checks).every(Boolean));
      assert.equal((await author.request.post(lab + "/publico/recorridos/tour-directorio/senal", {
        data: { category:"recorrido_incompleto" },
      })).status(), 204);
      const learning = state => ({ scope:"publico", module:"directorio", category:"recorrido_incompleto", state });
      const records = await expectResponse(await requestStudio(author, "/aprendizaje?scope=publico"));
      const record = records.find(row => row.module === "directorio" && row.category === "recorrido_incompleto");
      if (record.state === "resuelto") {
        await expectResponse(await post(author, "/aprendizaje", learning("pendiente_revision")));
        record.state = "pendiente_revision";
      }
      if (record.state === "detectado") await expectResponse(await post(author, "/aprendizaje", learning("pendiente_revision")));
      if (["detectado","pendiente_revision"].includes(record.state)) {
        await expectResponse(await post(author, "/aprendizaje", learning("en_documentacion")));
        await expectResponse(await post(author, "/aprendizaje", { ...learning("pendiente_aprobacion"), candidate:saved }));
        await expectResponse(await post(reviewer, "/aprendizaje", learning("aprobado")));
        await expectResponse(await post(reviewer, "/aprendizaje", { ...learning("resuelto"), runId:verified.runId }));
      }
      await expectResponse(await change(reviewer, saved, "retirar"));
      const restored = await expectResponse(await change(author, saved, "restaurar"));
      assert.equal(restored.state, "borrador");
      assert.equal(restored.revision, 2);
      const archived = await expectResponse(await author.request.post(lab + "/publico", { data: { consulta: query, modulo: "directorio" } }));
      assert(!archived.fuentes.some(source => source.id === id));
    } finally { await reviewer.close(); }
  });

  await run("Validación de Skills, destinos y configuración sin acceso al proveedor real", async (page, ctx) => {
    await signIn(page, "admin");
    const summary = await expectResponse(await requestStudio(ctx, "/resumen?scope=publico"));
    assert.equal(summary.egreso, false);
    assert(!JSON.stringify(summary).includes("ASSISTANT_LLM_API_KEY"));
    const candidate = { ...summary.catalog.skills[0], id: "publico.prueba-" + Date.now().toString(36) };
    const input = { scope:"publico", kind:"skill", id:candidate.id, base:0, payload:candidate };
    await expectResponse(await post(ctx, "/validar", {
      ...input, payload: { ...candidate, permisos:["visitante","rol-admin"] },
    }), 400);
    await expectResponse(await post(ctx, "/validar", {
      ...input, payload: { ...candidate, dependeDe:[candidate.id] },
    }), 400);
    const draft = await expectResponse(await post(ctx, "/version", input));
    assert.equal(draft.state,"borrador");
    const revision = await expectResponse(await post(ctx, "/version", { ...input, base:1,
      payload:{ ...candidate, descripcion:"Segunda revisión sintética, con las mismas restricciones." } }));
    assert.equal(revision.revision, 2);
    const old = await expectResponse(await requestStudio(ctx, "/version?scope=publico&kind=skill&id=" + input.id + "&revision=1"));
    assert.equal(old.payload.descripcion, candidate.descripcion);
    await expectResponse(await post(ctx, "/validar", {
      scope:"publico", kind:"preferencias", id:"preferencias", base:0,
      payload:{ ...summary.catalog.preferences, engine:"groq" },
    }), 400);
    const bad = structuredClone(summary.catalog.tours[0]);
    bad.pasos[0].elemento = "data-tour-id:banner.inicio";
    await expectResponse(await post(ctx, "/validar", {
      scope:"publico", kind:"recorrido", id:bad.id, base:0, payload:bad,
    }), 400);
  });
} finally {
  await browser.close();
}
console.log(JSON.stringify({ aprobadas:checks.filter(Boolean).length,total:checks.length }));
if (checks.some(ok => !ok)) process.exitCode = 1;
