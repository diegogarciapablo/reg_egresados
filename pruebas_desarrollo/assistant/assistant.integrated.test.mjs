import { test } from "node:test";
import assert from "node:assert/strict";
import { AssistantCatalogs } from "../../backend/src/application/assistant/registries.js";
import { AssistantService } from "../../backend/src/application/assistant/AssistantService.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { decisionSettings } from "../../backend/src/application/assistant/decisions.js";
import { collectGuides } from "../../backend/src/application/assistant/ingestion.js";
import { localSpeechAvailable, speakLocal, stopLocalSpeech } from "../../frontend/js/assistant-voice.js";

const catalogs = new AssistantCatalogs(defaultCorpusRoot);
await catalogs.reload();
let documentarySearches = 0;
const repositories = new Map(["publico", "graduados", "admin"].map(scope => [scope, {
  search: async () => { documentarySearches++; return []; },
}]));
const service = new AssistantService({ catalogs, repositories, integrated: true, decisionLimits: decisionSettings() });
const roles = { admin: "admin", graduados: "graduate" };
const ask = async (scope, query, screen, screenSection) => (await service.ask({
  scope, query, screen, screenSection, principal: roles[scope] ? { id: "test", role: roles[scope], active: true } : null,
})).response;

test("presenta las capacidades del ámbito sin buscar documentación", async () => {
  const before = documentarySearches;
  assert.match((await ask("publico", "¿En qué puedes ayudarme?")).texto, /Directorio/);
  const identity = await ask("admin", "Hola, ¿quién eres y qué sabes hacer?");
  assert.match(identity.texto, /Farol/);
  assert.match(identity.texto, /Banner Studio/);
  assert.doesNotMatch((await ask("publico", "¿Qué cosas puedes hacer?")).texto, /Banner Studio/);
  assert.equal(documentarySearches, before);
});

test("ofrece destinos operativos sin prometer una escritura inexistente", async () => {
  const cases = [
    ["admin", "¿Cómo registro a un nuevo graduado?", "admin.perfiles", /crea su cuenta/],
    ["admin", "Necesito crear un banner", "admin.banners", /editor/],
    ["admin", "Quiero emitir certificados", "admin.certificados", /confirma la emisión/],
    ["graduados", "¿Cómo atualizo mi ficha?", "graduados.ficha", /exportar tu CV/],
    ["graduados", "¿Dónde agrego mis proyetos?", "graduados.ficha", /Agregar proyecto/],
    ["graduados", "¿Qué información puedo hacer pública?", "graduados.ficha", /visibilidad/],
    ["publico", "¿Cómo me registro?", "publico.registro", /formulario/],
    ["publico", "¿Dónde busko perfiles de graduados?", "publico.directorio", /perfiles públicos/],
    ["publico", "¿Dónde puedo encontrar graduados?", "publico.directorio", /perfiles públicos/],
    ["admin", "¿Qué estadísticas puedo consultar?", "publico.radiografia", /indicadores agregados/],
  ];
  for (const [scope, query, id, text] of cases) {
    const result = await ask(scope, query);
    assert.deepEqual(result.enlaces.map(link => link.id), [id], query);
    assert.match(result.texto, text, query);
    assert.equal(result.accion, undefined);
  }
  const report = await ask("admin", "Quiero generar un informe");
  assert.equal(report.estado, "aclaracion");
  assert.match(report.aclaracion, /tema/);
  const denied = await ask("publico", "Quiero emitir certificados");
  assert.equal(denied.estado, "denegada");
  assert.equal(denied.enlaces.length, 0);
});

test("las guías no aprobadas quedan fuera de la ingesta institucional", async () => {
  for (const scope of ["publico", "graduados", "admin"]) {
    const approved = await collectGuides(catalogs, scope);
    assert.equal(approved.every(guide => guide.metadata.estado === "aprobada"), true);
    assert.ok((await collectGuides(catalogs, scope, { evaluation: true })).length > approved.length);
  }
});

test("solo usa voz española local, permite detener y excluye código y URLs", () => {
  const remote = { localService: false, lang: "es-ES" };
  const local = { localService: true, lang: "es-BO" };
  const speech = { getVoices: () => [remote], speak: utterance => { speech.last = utterance; }, cancel: () => { speech.stopped = true; } };
  class Utterance { constructor(text) { this.text = text; } }
  assert.equal(localSpeechAvailable(speech, Utterance), false);
  assert.equal(speakLocal("Datos", speech, Utterance), false);
  speech.getVoices = () => [remote, local];
  assert.equal(speakLocal("**Hola** https://example.invalid/secret " + String.fromCharCode(96) + "token"
    + String.fromCharCode(96) + " [Ayuda](https://example.invalid) ", speech, Utterance), true);
  assert.equal(speech.last.voice, local);
  assert.equal(speech.last.text, "Hola Ayuda");
  stopLocalSpeech();
  assert.equal(speech.stopped, true);
});

test("orienta preguntas breves con la pantalla y sección autorizadas", async () => {
  assert.match((await ask("publico", "Que pongo aqui?", "directorio")).texto, /buscador|buscar/i);
  assert.match((await ask("publico", "Como continuo?", "posgrados")).texto, /programa/i);
  assert.match((await ask("graduados", "Que pongo aqui?", "ficha", "projects")).texto, /Agregar proyecto/);
  assert.match((await ask("admin", "Y cual es el siguiente paso?", "banners")).texto, /Banner Studio.*editor/);
  assert.equal((await ask("graduados", "Que pongo aqui?", "ficha")).estado, "aclaracion");
  assert.equal((await ask("publico", "Que datos necesito?", "portada")).estado, "aclaracion");
  assert.equal((await ask("publico", "¿Qué fecha oficial aprobó el consejo para el próximo cierre?", "posgrados")).estado, "sin_evidencia");
});

test("orienta por pantalla y conserva el destino en una referencia al turno anterior", async () => {
  const cases = [
    ["publico", "directorio", "Que hago ahora?", /Buscar/],
    ["publico", "inicio-sesion", "Como continuo?", /Ingresar al sistema/],
    ["publico", "comunidad", "Que hago aqui?", /Foro de ayuda/],
    ["publico", "verificacion", "Que pongo aqui?", /código.*UAJ/],
    ["graduados", "cartas", "Que hago ahora?", /Nueva carta/],
    ["admin", "perfiles", "Que hago aqui?", /Revisar Ficha/],
    ["admin", "catalogos", "Como continuo?", /tecnologías|habilidades/],
  ];
  for (const [scope, screen, question, expected] of cases) {
    const answer = await ask(scope, question, screen);
    assert.equal(answer.estado, "respondida", screen);
    assert.match(answer.texto, expected, screen);
    assert.equal(answer.accion, undefined);
  }
  const linked = (await service.ask({ scope: "publico", query: "¿Dónde lo hago?",
    history: ["Quiero verificar un certificado"] })).response;
  assert.deepEqual(linked.enlaces.map(link => link.id), ["publico.verificacion"]);
  const missingFact = await ask("publico", "¿Cuánto cuesta la maestría de este año?", "posgrados");
  assert.equal(missingFact.estado, "sin_evidencia");
});

test("la orientación integrada emite un ticket con metadatos y respeta recordFeedback", async () => {
  const events = [];
  const feedback = { record: async signals => { events.push(signals); return "ticket"; } };
  const integrated = new AssistantService({ catalogs, repositories, integrated: true, feedback,
    decisionLimits: decisionSettings() });
  const request = { scope: "publico", screen: "directorio", query: "¿Dónde busco graduados?" };
  const { response } = await integrated.ask(request);
  assert.equal(response.feedbackTicket, "ticket");
  assert.equal(events.length, 1);
  assert.equal(events[0].module, "directorio");
  assert.equal(JSON.stringify(events[0]).includes(request.query), false);
  await integrated.ask({ ...request, recordFeedback: false });
  assert.equal(events.length, 1);
});


test("la orientación reconoce una pregunta natural sobre crear la cuenta", async () => {
  const answer = await ask("publico", "¿Dónde creo una cuenta?", "cuenta");
  assert.equal(answer.estado, "respondida");
  assert.deepEqual(answer.enlaces.map(link => link.id), ["publico.registro"]);
});

test("el plan integrado deriva al editor en vez de ofrecer confirmaciones de laboratorio", async () => {
  const { AgentOrchestrator } = await import("../../backend/src/application/assistant/agents/AgentOrchestrator.js");
  const engine = {
    store: {},
    tools: new Map([["banner.create_draft", { confirmation: true }]]),
    execute() { assert.fail("La herramienta de guardado no debe ejecutarse."); },
  };
  const orchestrator = new AgentOrchestrator(engine, undefined, { preparationOnly: true });
  const context = { scope: "admin", principal: { id: "test", role: "admin", active: true } };
  for (const query of ["Necesito crear un banner", "Prepara una campaña para el taller de pruebas"]) {
    const { response } = await service.ask({ scope: "admin", principal: context.principal, query, screen: "banners",
      actionTurn: decisionBudget => orchestrator.plan(query, { ...context, decisionBudget }) });
    assert.equal(response.accion, undefined);
    assert.equal(response.workflow, undefined);
    assert.deepEqual(response.enlaces.map(link => link.id), query.includes("banner") ? ["admin.banners"] : []);
  }
});
