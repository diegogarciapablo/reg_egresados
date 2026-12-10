import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { zipSync, unzipSync, strFromU8, strToU8 } from "fflate";
import { ActionEngine } from "../../backend/src/application/assistant/agents/ActionEngine.js";
import { AgentOrchestrator } from "../../backend/src/application/assistant/agents/AgentOrchestrator.js";
import { createToolCatalog } from "../../backend/src/application/assistant/agents/catalog.js";
import { CloudflareAdapter, CohereRerankAdapter, CompatibleChatAdapter, FreeBudgetMode,
  SimulatedGeminiAdapter, syntheticCases } from "../../backend/src/application/assistant/agents/providers.js";
import { SmartModelRouter } from "../../backend/src/application/assistant/agents/modelRegistry.js";
import { compareSyntheticRanking, evidenceForScope } from "../../backend/src/application/assistant/agents/syntheticRetrieval.js";
import { buildParticipantTemplateXlsx } from "../../backend/src/application/certificate-studio/participantWorkbook.js";
import { ActionStore } from "../../backend/src/adapters/persistence/postgres/assistant/ActionStore.js";
import { assistantPool } from "../../backend/src/adapters/persistence/postgres/assistant/roles.js";

const openModel = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free";
const cloudModel = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const dimensions = { dailyRequests: 4, dailyTokens: 15000, minuteRequests: 2, minuteTokens: 4000, dailyNeurons: 3000 };
const policy = {
  allowFreeModel: true, billingDisabled: true, freeTierVerified: true, verificationExpires: Date.now() + 60000,
  maxInputTokens: 4096, maxOutputTokens: 96, concurrency: 1, retryLimit: 0, reserveNeurons: 100,
  overall: dimensions, perUser: dimensions, perScope: dimensions, perTask: dimensions, perProvider: dimensions,
};
const budgetStore = { reserveBudget: async () => ({ day: "2026-12-09" }), recordBudget: async () => {} };
const persona = { actor: "farol-test", scope: "admin" };
const published = value => new Response(JSON.stringify(value));

test("OpenRouter acepta únicamente la variante explícita gratuita y aplica límites de precio y privacidad", async () => {
  let calls = 0;
  const adapter = new CompatibleChatAdapter({ provider: "openrouter", apiKey: "ficticia",
    fetcher(url, options) {
      calls++;
      assert.equal(new URL(url).hostname, "openrouter.ai");
      assert.equal(options.redirect, "error");
      const body = JSON.parse(options.body);
      assert.equal(body.model, openModel);
      assert.equal(body.provider.allow_fallbacks, false);
      assert.equal(body.provider.zdr, true);
      assert.deepEqual(body.provider.max_price, { prompt: 0, completion: 0 });
      return published({ choices: [{ message: { content: '{"specialist":"design"}' } }],
        usage: { prompt_tokens: 25, completion_tokens: 6 } });
    } });
  const budget = new FreeBudgetMode({ store: budgetStore, authorization: "synthetic-trial",
    models: { ["openrouter/" + openModel]: policy } });
  assert.equal((await budget.classify({ ...persona, adapter, model: openModel, fixtureId: "taller" })).provider, "openrouter");
  const unapproved = await budget.classify({ ...persona, adapter, model: openModel.replace(":free", ""), fixtureId: "taller" });
  assert.equal(unapproved.provider, "local");
  assert.equal(calls, 1);
});

test("Cohere y Cloudflare validan respuestas usando transporte simulado y reservan cuota compartida", async () => {
  const charge = [];
  const budget = new FreeBudgetMode({ authorization: "synthetic-trial",
    models: { ["cloudflare/" + cloudModel]: policy,
      ["cloudflare/@cf/black-forest-labs/flux-1-schnell"]: policy, "cohere/rerank-v3.5": policy },
    store: { reserveBudget: async (_, __, ___, shared) => { charge.push(shared); return {}; }, recordBudget: async () => {} },
  });
  const bitmap = await readFile(new URL("../../frontend/banner-studio/assets/images/banner-02.webp", import.meta.url));
  const cloud = new CloudflareAdapter({ accountId: "0".repeat(32), apiKey: "ficticia", fetcher(url, options) {
    assert.equal(new URL(url).hostname, "api.cloudflare.com");
    assert(!options.body.includes("secreto"), "Solo se envía el caso sintético autorizado.");
    return url.endsWith("flux-1-schnell")
      ? published({ success: true, result: { image: bitmap.toString("base64"), usage: { neurons: 88 } } })
      : published({ success: true, result: { response: '{"specialist":"certificate"}' } });
  } });
  const cohere = new CohereRerankAdapter({ apiKey: "ficticia", fetcher(url, options) {
    assert.equal(url, "https://api.cohere.com/v2/rerank");
    assert.equal(JSON.parse(options.body).documents.length, 3);
    return published({ results: [{ index: 1, relevance_score: .9 }, { index: 0, relevance_score: .5 }] });
  } });
  assert.equal((await budget.classify({ ...persona, adapter: cloud, model: cloudModel, fixtureId: "certificado" })).value.specialist, "certificate");
  const generated = await budget.run({ ...persona, adapter: cloud, model: "@cf/black-forest-labs/flux-1-schnell",
    fixtureId: "fondo", operation: "image" });
  assert.equal(generated.value.mime, "image/webp");
  assert.equal(generated.usage.neurons, 88);
  const ranking = await budget.run({ ...persona, adapter: cohere, model: "rerank-v3.5", fixtureId: "rerank", operation: "rerank" });
  assert.deepEqual(ranking.value.map(item => item.index), [1, 0]);
  assert.deepEqual(charge.map(item => item.provider), ["cloudflare", "cloudflare", "cohere"]);
  assert.equal(charge[1].neurons, 100);
});

test("el router bloquea datos personales, respeta prioridad y degrada tras 429 sin cambiar de proveedor", async () => {
  let fallbackCalls = 0;
  const adapters = {
    openrouter: new CompatibleChatAdapter({ provider: "openrouter", apiKey: "ficticia",
      fetcher: async () => new Response(null, { status: 429, headers: { "Retry-After": "120" } }) }),
    cloudflare: new CloudflareAdapter({ apiKey: "ficticia", accountId: "0".repeat(32),
      fetcher: async () => { fallbackCalls++; throw new Error("fuera de presupuesto"); } }),
  };
  const budget = new FreeBudgetMode({ store: budgetStore, authorization: "synthetic-trial", models: {
    ["openrouter/" + openModel]: policy, ["cloudflare/" + cloudModel]: policy,
  } });
  const router = new SmartModelRouter({ budget, adapters, priority: { ["openrouter/" + openModel]: 1 } });
  assert.equal((await router.select({ ...persona, task: "classify", privacy: "personal", fixtureId: "perfil" })).provider, "local");
  assert.equal((await router.select({ ...persona, task: "classify", privacy: "sintetica", fixtureId: "perfil" })).reason, "proveedor_429");
  assert.equal((await router.select({ ...persona, task: "classify", privacy: "sintetica", fixtureId: "perfil" })).provider, "local");
  assert.equal(fallbackCalls, 1, "Un circuito ya abierto permite evaluar el presupuesto de otra candidata.");
});

test("evidencia autorizada se filtra por ámbito y estado antes de simular el reranking", () => {
  const entry = { id: "a", section: "s", content: "contenido" };
  const catalog = new Map([["a", { scope: "publico", state: "aprobada" }],
    ["b", { scope: "admin", state: "aprobada" }], ["c", { scope: "publico", state: "pendiente_aprobacion" }]]);
  assert.deepEqual(evidenceForScope([entry, entry, { ...entry, id: "b" }, { ...entry, id: "c" }], "publico", catalog), [entry]);
  const comparison = compareSyntheticRanking(items => [...items].reverse());
  assert.equal(comparison.lexical[0], "sintetico-1");
  assert.deepEqual(comparison.reranked, [...comparison.lexical].reverse());
});

test("un proveedor simulado y una respuesta de formato real recorren exactamente la misma autorización", async () => {
  const audit = [];
  const catalog = createToolCatalog({ runtime: {}, bannerRepo: { mediaList: async () => [] } });
  const store = { audit: async event => audit.push(event), propose: async () => new Date() };
  const engine = new ActionEngine({ enabled: true, tools: catalog, store, saveDraft: () => assert.fail("sin confirmar") });
  const planner = new AgentOrchestrator(engine);
  const simulation = await new SimulatedGeminiAdapter().classify({ fixture: syntheticCases.taller });
  const parsed = z.object({ specialist: z.literal("design") }).parse(simulation.value);
  const statement = "Créame un banner cinematográfico para un taller de redes.";
  const member = { scope: "graduados", principal: { id: "a", active: true, role: "graduate" }, binding: "same", isCurrent: () => true };
  await assert.rejects(planner.plan(statement, member, { provider: "simulado", value: parsed }), { statusCode: 403 });
  await assert.rejects(planner.plan(statement, member, { provider: "gemini", value: parsed }), { statusCode: 403 });
  assert.equal(audit.filter(item => item.status === "denegada").length, 2);
});

test("el parser de Excel opera sobre el lector real y devuelve columnas de un archivo sintético", async () => {
  const catalog = createToolCatalog({ runtime: {} });
  const tool = catalog.get("certificate.inspect_import_structure");
  const parts = unzipSync(buildParticipantTemplateXlsx([{ key: "nombre", label: "Nombre completo", required: true }], 3));
  const sheet = "xl/worksheets/sheet1.xml";
  parts[sheet] = strToU8(strFromU8(parts[sheet]).replace("</sheetData>",
    '<row r="2"><c r="A2" t="inlineStr"><is><t>Participante Local</t></is></c></row></sheetData>'));
  const workbook = Buffer.from(zipSync(parts));
  const result = await tool.run({ fileName: "ficticio.xlsx", base64: workbook.toString("base64") });
  assert(result.headers.includes("Nombre completo"));
  assert(result.sheets.length);
});

test("un lote sintético marca fechas y duraciones inválidas y detecta participantes duplicados", async () => {
  const id = "50b2c997-82d0-49c0-a0b0-f72f00174418";
  const catalog = createToolCatalog({ runtime: {}, certificateRepo: { async getTemplate() {
    return { status: "active", document: { fields: [
      { key: "nombre", label: "Nombre", required: true }, { key: "fecha", label: "Fecha", required: true },
      { key: "duracion", label: "Duración", required: true },
    ] } };
  } } });
  const tool = catalog.get("certificate.preview_batch");
  const contents = "nombre;fecha;duracion\nCaso Ficticio;2026-12-09;8 horas\nCaso Ficticio;2026-12-09;8 horas\nOtro Ejemplo;2026-02-30;varias\n";
  const result = await tool.run({ id, file: { fileName: "ficticio.csv", base64: Buffer.from(contents).toString("base64") } }, {});
  assert.equal(result.accepted, 1);
  assert.equal(result.total, 3);
  assert(result.warnings.some(warning => warning.includes("Duplicado")));
  assert(result.warnings.some(warning => warning.includes("Fecha inválida")));
  assert(result.warnings.some(warning => warning.includes("Duración inválida")));
});

test("PostgreSQL concilia gasto observado y limita neuronas y solicitudes por minuto entre modelos", {
  skip: !process.env.ASSISTANT_AI_ACTIONS_PASSWORD || process.env.ASSISTANT_MODE !== "laboratorio",
}, async t => {
  const pool = assistantPool({ host: process.env.ASSISTANT_PGHOST, user: "ai_actions", max: 2,
    password: process.env.ASSISTANT_AI_ACTIONS_PASSWORD });
  t.after(() => pool.end());
  const ledger = new ActionStore(pool);
  const provider = "sintetico-" + randomUUID();
  const a = provider + "/uno";
  const b = provider + "/dos";
  const all = { dailyRequests: 10, dailyTokens: 250, minuteRequests: 2, minuteTokens: 150, dailyNeurons: 100 };
  const dims = [["model", { dailyRequests: 10, dailyTokens: 250, minuteRequests: 3, minuteTokens: 250, dailyNeurons: 100 }]];
  const first = await ledger.reserveBudget(a, 50, dims, { provider, limits: all, neurons: 45 });
  assert(first);
  await ledger.recordBudget(a, first, { input: 60, output: 10, neurons: 56 });
  assert.equal(await ledger.reserveBudget(b, 40, dims, { provider, limits: all, neurons: 45 }), null);
  assert(await ledger.reserveBudget(b, 70, dims, { provider, limits: all, neurons: 35 }));
  assert.equal(await ledger.reserveBudget(a, 1, dims, { provider, limits: all, neurons: 1 }), null);
});
