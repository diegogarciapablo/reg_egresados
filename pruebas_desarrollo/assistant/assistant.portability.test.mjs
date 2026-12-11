import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { AssistantService } from "../../backend/src/application/assistant/AssistantService.js";
import { createAssistantDomain } from "../../backend/src/application/assistant/assistantDomain.js";
import { decisionSettings } from "../../backend/src/application/assistant/decisions.js";
import { ActionEngine } from "../../backend/src/application/assistant/agents/ActionEngine.js";
import { ArtifactStore, describeArtifact } from "../../backend/src/application/assistant/skills/ArtifactStore.js";
import { SkillRegistry } from "../../backend/src/application/assistant/registries.js";
import { SkillConsumer } from "../../backend/src/application/assistant/skills/SkillConsumer.js";
import { defaultCorpusRoot, readAlumniRuntimeSettings } from "../../backend/src/application/assistant/runtime.js";
import { labHost } from "../../backend/src/adapters/persistence/postgres/assistant/roles.js";
import { normalize } from "../../backend/src/application/assistant/text.js";
import { ForbiddenError } from "../../backend/src/shared/errors/AppError.js";

const scope = "graduados";
const toolId = "inventario.contar";
const skillId = "graduados.calcular-cajas";
const guideId = "manual-inventario";
const route = { id: "inventario", ruta: "/inventario" };

function fixture(id, name, units) {
  const allowsScope = (requested, actor) => requested === scope && actor?.active && actor.domain === id && actor.role === "operador";
  const guard = { authorize(requested, actor) { if (!allowsScope(requested, actor)) throw new ForbiddenError("Ámbito restringido."); } };
  const router = {
    followUp: () => ({ inherited: false }),
    classify({ question }) {
      const phrase = normalize(question);
      const intent = phrase.startsWith("cerrar") ? "accion_no_autorizada"
        : /existencias|calcular cajas/.test(phrase) ? "informativa" : "fuera_alcance";
      return { intent, phrase, modules: ["inventario"], guides: [guideId], terms: ["inventario"] };
    },
  };
  const domain = createAssistantDomain({ id, conversation: { name, aliases: [name], institution: "Almacén de prueba",
    topics: { [scope]: "existencias y cajas" } }, router, guard });
  const guides = new Map([[guideId, { id: guideId, estado: "aprobada", version: "1.0.0", modulo: "inventario", destino: route.id }]]);
  const navigation = new Map([[route.id, route]]);
  const packages = new Map([[skillId, {
    metadata: { trial: true, modules: ["inventario"], intents: ["informativa"], triggers: ["calcular cajas"] },
    instructions: async () => `## Contrato operativo\n\x60\x60\x60json\n{"strategy":"${skillId}","limit":10}\n\x60\x60\x60\n`,
  }]]);
  const skills = new SkillRegistry([{ id: skillId, acceso: scope, permisos: ["sesion-activa"], estado: "habilitada",
    version: "1.0.0", modulos: ["inventario"], guias: [guideId], intenciones: ["informativa"], estrategias: [],
    navegacion: [], recorridos: [], ejemplos: [], dependeDe: [] }], scope, guides, navigation, { tours: new Map() }, packages);
  const catalog = { guides, navigation, skills, version: "1.0.0", revision: id };
  const fragment = { id: guideId, version: "1.0.0", hash: id, module: "inventario", destination: route.id,
    title: "Manual de inventario", section: "descripcion", heading: "Existencias", score: 1,
    content: `${name} registra ${units} unidades en la zona de ensayo.` };
  const repository = { search: async () => [fragment], sections: async () => [fragment], approvedGuide: async () => [fragment] };
  const service = new AssistantService({ domain, repositories: new Map([[scope, repository]]), evaluation: true,
    catalogs: { forScope: requested => { assert.equal(requested, scope); return catalog; } }, decisionLimits: decisionSettings() });
  service.skillConsumer = new SkillConsumer({ strategyRegistry: { [skillId]: {
    input: z.strictObject({ unidades: z.number().int().positive(), capacidad: z.number().int().positive() }),
    async run({ input, evidence }) {
      const [source] = await evidence([guideId]);
      return { status: "ok", text: source.sections[0].content, data: { cajas: Math.ceil(input.unidades / input.capacidad) } };
    },
  } } });
  const audit = [];
  const tools = new Map([[toolId, { level: 0, scopes: [scope], timeoutMs: 1000, input: z.strictObject({}),
    output: z.strictObject({ unidades: z.number().int() }), run: async () => ({ unidades: units }) }]]);
  const engine = new ActionEngine({ tools, store: { audit: async event => audit.push(event) }, enabled: true, allowsScope });
  const principal = { id: "operador-1", domain: id, role: "operador", active: true };
  const request = { scope, principal, recordFeedback: false };
  const context = { scope, principal, binding: "sesion-1", isCurrent: () => true };
  const execute = (ctx = context, id = toolId) => engine.execute(id, {}, ctx, { agent: "operaciones", allowed: [toolId] });
  return { service, engine, tools, audit, context, request, repository, fragment, execute };
}

test("25A usa los mismos componentes con dos dominios sintéticos de almacén", async () => {
  const north = fixture("deposito-norte", "Brújula", 24);
  const south = fixture("deposito-sur", "Linterna", 75);
  for (const [instance, other, name, units] of [[north, south, "Brújula", 24], [south, north, "Linterna", 75]]) {
    const { service, request, execute } = instance;
    const identity = await service.ask({ ...request, query: `¿Quién eres, ${name}?` });
    assert.match(identity.response.texto, new RegExp(name));
    const reply = await service.ask({ ...request, query: "Consulta de existencias" });
    assert.equal(reply.response.intencion, "informativa");
    assert.deepEqual(reply.response.fuentes.map(({ id }) => id), [guideId]);
    assert.match(reply.response.texto, new RegExp(`${name} registra ${units}`));
    const result = await service.evaluateSkills({ ...request, query: "Calcular cajas", data: { [skillId]: { unidades: 13, capacidad: 5 } } });
    assert.deepEqual(result.selected, [skillId]);
    assert.deepEqual(result.results[0].data, { cajas: 3 });
    const action = await service.ask({ ...request, query: "Contar existencias", actionTurn: async decisionBudget => ({
      estado: "respondida", accion: { tool: toolId, ...await execute({ ...instance.context, decisionBudget }) },
    }) });
    assert.deepEqual(action.response.accion.result, { unidades: units });
    await assert.rejects(service.ask({ ...request, principal: other.request.principal, query: "Consulta de existencias" }), { statusCode: 403 });
    await assert.rejects(execute(other.context), { statusCode: 403 });
    await assert.rejects(execute(instance.context, "inventario.cerrar"), { statusCode: 403 });
    const denied = await service.ask({ ...request, query: "Cerrar inventario" });
    assert.equal(denied.response.estado, "denegada");
    assert.deepEqual(denied.response.fuentes, []);
    assert.equal(instance.audit.filter(event => event.status === "completada").length, 1);
  }
});

test("25B descarta evidencia de una revisión ajena a la sección solicitada", async () => {
  const primary = fixture("deposito-norte", "Brújula", 24);
  const other = fixture("deposito-sur", "Linterna", 75);
  primary.repository.sections = async () => [primary.fragment, other.fragment];
  const answer = await primary.service.ask({ ...primary.request, query: "Consulta de existencias" });
  assert.equal(answer.response.estado, "sin_evidencia");
  assert.deepEqual(answer.response.fuentes, []);
});

test("25B descarta el resultado de una herramienta con sesión revocada y propaga cancelación y timeout", async () => {
  const { context, tools, execute, engine, audit } = fixture("deposito-norte", "Brújula", 24);
  const tool = tools.get(toolId);
  let current = true;
  tool.run = async () => { current = false; return { unidades: 24 }; };
  await assert.rejects(execute({ ...context, isCurrent: () => current }), { statusCode: 403 });

  const controller = new AbortController();
  tool.run = async (_, { signal }) => { controller.abort(); signal.throwIfAborted(); };
  await assert.rejects(execute({ ...context, requestSignal: controller.signal }), { name: "AbortError" });

  tool.timeoutMs = 10;
  tool.run = (_, { signal }) => new Promise((resolve, reject) => {
    const fallback = setTimeout(() => resolve({ unidades: 24 }), 1000);
    signal.addEventListener("abort", () => { clearTimeout(fallback); reject(signal.reason); }, { once: true });
  });
  await assert.rejects(execute(), { name: "TimeoutError" });
  assert.equal(engine.running, 0);
  assert.equal(audit.some(event => event.status === "completada"), false);
  assert.equal(audit.at(-1).errorCode, "TIMEOUT");
});

test("25B la descarga exige la sesión propietaria vigente, una huella autorizada y una fecha válida", async () => {
  let now = 0;
  const store = new ArtifactStore({ maxBytes: 1024, totalBytes: 1024, ttlMs: 100, now: () => now });
  const buffer = Buffer.from("\ufeffzona,existencias\r\nprueba,24\r\n");
  const description = describeArtifact("csv", buffer);
  const owner = { principal: { id: "fixture", active: true, role: "admin" }, binding: "sesion-1", scope: "admin", isCurrent: () => true };
  const { downloadId } = store.put({ buffer }, description, owner, { fingerprint: "fixture-firmada" });
  const authorized = permission => permission.fingerprint === "fixture-firmada";
  assert.deepEqual((await store.get(downloadId, owner, authorized)).buffer, buffer);
  assert.equal(await store.get(downloadId, { ...owner, binding: "sesion-2" }, authorized), null);
  assert.equal(await store.get(downloadId, { ...owner, scope }, authorized), null);
  assert.equal(await store.get(downloadId, owner, () => false), null);
  assert.equal(await store.get(downloadId, owner, () => { now = 100; return true; }), null);
  store.prune();
  assert.equal(store.bytes, 0);
});

test("25A el perfil valida identidad y reutiliza los límites y las condiciones vigentes del laboratorio", () => {
  assert.throws(() => createAssistantDomain({ id: "mal", conversation: { name: "\n?", aliases: [], institution: "" } }));
  const options = { host: labHost, root: defaultCorpusRoot, evaluation: true };
  const config = { NODE_ENV: "test", ASSISTANT_MODE: "laboratorio", ASSISTANT_DECISION_ENGINE: "true",
    ASSISTANT_DECISION_MAX_BYTES: "999999", ASSISTANT_LLM_ENABLED: "true", ASSISTANT_LLM_PROVIDER: "groq",
    ASSISTANT_SKILLS_20B2_TRIAL: "true", ASSISTANT_TTS_DIR: "ruta-sintetica", ASSISTANT_CONVERSATION_NAME: "?" };
  const settings = readAlumniRuntimeSettings(config, options);
  assert.equal(settings.domain.conversation.name, "Farol");
  assert.equal(settings.decisionLimits.maxBytes, decisionSettings().maxBytes);
  assert.equal(settings.llm.settings.enabled, false);
  assert.equal(settings.trial, true);
  assert.equal(readAlumniRuntimeSettings(config, { ...options, evaluation: false }).synthesisDirectory, undefined);
  assert.equal(readAlumniRuntimeSettings({ ...config, ASSISTANT_LLM_PROVIDER: "simulado" }, options).llm.settings.enabled, true);
});
