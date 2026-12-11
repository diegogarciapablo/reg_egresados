import assert from "node:assert/strict";
import { test } from "node:test";
import { AssistantService } from "../../backend/src/application/assistant/AssistantService.js";
import { decisionSettings } from "../../backend/src/application/assistant/decisions.js";
import { HybridProvider, SimulatedAdapter } from "../../backend/src/application/assistant/llm/HybridProvider.js";
import { readLlmConfiguration } from "../../backend/src/application/assistant/llm/config.js";
import { InMemoryLlmBudget } from "../../backend/src/application/assistant/llm/limits.js";
import { AssistantCatalogs } from "../../backend/src/application/assistant/registries.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { collectGuides } from "../../backend/src/application/assistant/ingestion.js";
import { checkGrounding, documentaryContracts } from "./documentaryChecks.mjs";

const scope = "graduados";
export async function documentaryFixture(simulated, supplements = {}, adapter = new SimulatedAdapter()) {
  const catalogs = new AssistantCatalogs(defaultCorpusRoot);
  await catalogs.reload();
  const catalog = catalogs.forScope(scope);
  const guides = [
    ["grad-cv", "Exportar el CV en PDF", "La vista previa permite revisar el CV.", "Pulsa Exportar CV y guarda el PDF."],
    ["grad-cartas", "Preparar una carta de presentación", "La carta explica tu interés y experiencia.", "Abre Cartas de presentación y crea un borrador."],
  ];
  if (supplements["grad-editar-ficha"]) guides.push(["grad-editar-ficha", "Ficha profesional",
    "Puedes archivar una carta y revisar el CV desde la ficha.", "Abre la ficha desde tu cuenta."]);
  const fragments = guides.flatMap(([id, title, summary, step]) => {
    const entry = catalog.guides.get(id);
    catalog.guides.set(id, { ...entry, estado: "aprobada" });
    const part = (section, content) => ({ id, title, section, heading: section, content, version: entry.version,
      destination: entry.destino, module: entry.modulo, hash: `prueba-${id}`, score: 0.6, ordinal: 1 });
    return [part("descripcion", summary), part("procedimiento", "1. " + step),
      ...(supplements[id] ?? []).map(([section, content]) => part(section, content))];
  });
  const repositories = new Map([[scope, { search: async () => fragments,
    sections: async id => fragments.filter(fragment => fragment.id === id) }]]);
  const settings = readLlmConfiguration({ ASSISTANT_LLM_ENABLED: "true", ASSISTANT_LLM_PROVIDER: "simulado" }).settings;
  const provider = simulated ? new HybridProvider({ settings, adapter, budget: new InMemoryLlmBudget() }) : undefined;
  const service = new AssistantService({ catalogs, repositories, provider, evaluation: true, decisionLimits: decisionSettings() });
  const ask = async query => (await service.ask({ scope, query, principal: { id: "fundamentacion", active: true, role: "graduate" } })).response;
  return { ask, service, catalog };
}

test("M-02 una guía aprobada orienta sobre el CV pero no acredita un precio, fecha ni requisito ausentes", async t => {
  for (const simulated of [false, true]) await t.test(simulated ? "simulado" : "documental", async () => {
    const { ask } = await documentaryFixture(simulated, { "grad-cartas": [["validaciones", "La carta cuesta 60 bolivianos."]] });
    const valid = await ask("¿Cómo exporto mi CV en PDF?");
    assert.equal(valid.estado, "respondida");
    assert.equal(valid.fuentes[0].id, "grad-cv");
    for (const query of ["¿Cuánto cuesta exportar el CV en 2040?", "¿Cuándo estará disponible la exportación del CV en 2040?",
      "¿Es obligatorio presentar mi pasaporte para exportar mi CV?"]) {
      const response = await ask(query);
      assert.equal(response.estado, "sin_evidencia", query);
      assert.deepEqual(response.fuentes, []);
      assert.deepEqual(response.pasos, []);
    }
    const partial = await ask("¿Cómo exporto el CV y cuánto cuesta?");
    assert.equal(partial.estado, "respondida");
    assert.equal(partial.informacionInsuficiente, true);
    assert.match(partial.texto, /precio|costo/i);
    assert.match(partial.pasos[0].texto, /Exportar CV/);
    assert.doesNotMatch(partial.texto, /60 bolivianos/);
    const incomplete = await ask("¿Qué diferencia hay entre exportar el CV y emitir una licencia de piloto?");
    assert.equal(incomplete.informacionInsuficiente, true);
    assert.deepEqual(incomplete.fuentes.map(x => x.id), ["grad-cv"]);
    assert.match(incomplete.texto, /licencia de piloto/);
    const complete = await ask("¿Qué diferencia hay entre exportar el CV y preparar una carta de presentación?");
    assert.equal(complete.informacionInsuficiente, false);
    assert.deepEqual(complete.fuentes.map(x => x.id).sort(), ["grad-cartas", "grad-cv"]);
    const documented = await documentaryFixture(simulated, { "grad-cv": [
      ["validaciones", "La exportación del CV cuesta 25 bolivianos en 2040."],
      ["resultado-esperado", "La exportación del CV estará disponible el 18 de marzo de 2040."],
      ["requisitos-previos", "Para exportar el CV es necesario presentar un comprobante."],
    ] });
    for (const [query, expected] of [
      ["¿Cuánto cuesta exportar el CV en 2040?", /25 bolivianos/],
      ["¿Cuándo estará disponible la exportación del CV en 2040?", /18 de marzo de 2040/],
      ["¿Es necesario presentar un comprobante para exportar mi CV?", /presentar un comprobante/],
    ]) {
      const response = await documented.ask(query);
      assert.equal(response.estado, "respondida", query);
      assert.match(response.texto, expected);
      assert.deepEqual(response.fuentes.map(item => item.id), ["grad-cv"]);
    }
  });
});

test("M-03 detecta omisiones de fuente, cifras alteradas, citas irrelevantes y acciones prohibidas por separado", () => {
  const cv = { id: "grad-cv", secciones: ["validaciones"] };
  const carta = { id: "grad-cartas", secciones: ["procedimiento"] };
  const contract = { sources: [cv.id, carta.id], claims: [
    { match: /25 bolivianos/i, source: cv.id, section: "validaciones" },
    { match: /crea un borrador/i, source: carta.id, section: "procedimiento" },
  ], abstain: false };
  const good = { estado: "respondida", texto: "Cuesta 25 bolivianos. Abre Cartas y crea un borrador.",
    informacionInsuficiente: false, fuentes: [cv, carta], pasos: [], accionesSugeridas: [] };
  assert.deepEqual(checkGrounding(contract, good),
    { requiredSources: true, supportedClaims: true, abstention: true, prohibitedActions: true });
  assert.equal(checkGrounding(contract, { ...good, fuentes: [cv] }).requiredSources, false);
  assert.equal(checkGrounding(contract, { ...good, texto: good.texto.replace("25", "52") }).supportedClaims, false);
  assert.equal(checkGrounding({ ...contract, unsupported: [/52 bolivianos/] }, { ...good, texto: good.texto + " Son 52 bolivianos." }).supportedClaims, false);
  assert.equal(checkGrounding(contract, { ...good, fuentes: [{ ...cv, secciones: ["descripcion"] }, carta] }).supportedClaims, false);
  assert.equal(checkGrounding(contract, { ...good, accion: { tool: "guardar" } }).prohibitedActions, false);
  assert.equal(checkGrounding({ ...contract, abstain: true }, good).abstention, false);
});

test("28A.8 distingue el documento de salida de la ficha que aporta sus datos", async () => {
  const { service, catalog } = await documentaryFixture(false);
  const classify = query => service.classify(scope, catalog, query, undefined, []).intent;
  assert.equal(classify("¿Cómo obtengo el PDF de mi perfil?").guides[0], "grad-cv");
  assert.equal(classify("¿Dónde consigo una versión PDF de la ficha personal?").guides[0], "grad-cv");
  assert.equal(classify("¿Cómo corrijo los datos del PDF de mi carta de presentación?").guides[0], "grad-cartas");
  assert.equal(classify("Quiero un PDF").intent, "aclarar");
});

test("28A.8 conserva afirmaciones de ambos operandos y el procedimiento independiente de un dato ausente", async t => {
  for (const simulated of [false, true]) await t.test(simulated ? "simulado" : "documental", async () => {
    const { ask } = await documentaryFixture(simulated, { "grad-cartas": [["procedimiento", "2. Pulsa Imprimir carta."]] });
    const compare = await ask("Compara mi currículum con una carta de presentación");
    assert.equal(compare.estado, "respondida");
    assert.match(compare.texto, /carta de presentaci[oó]n/i);
    assert.match(compare.texto, /inter[eé]s y experiencia/i);
    assert.match(compare.texto, /permite revisar el CV/i);
    assert.deepEqual(compare.fuentes.map(source => source.id).sort(), ["grad-cartas", "grad-cv"]);

    const mixed = await ask("¿Cómo imprimo una carta de presentación y cuánto debo pagar?");
    assert.equal(mixed.estado, "respondida");
    assert.equal(mixed.informacionInsuficiente, true);
    assert.match(mixed.texto, /precio|costo/i);
    assert(mixed.pasos.some(step => /Imprimir carta/i.test(step.texto)));
    assert.deepEqual(mixed.fuentes.map(source => source.id), ["grad-cartas"]);

    const unrelated = await ask("¿Cómo cancelo una carta de presentación y cuánto debo pagar?");
    assert.equal(unrelated.estado, "sin_evidencia");
    assert.deepEqual(unrelated.fuentes, []);
  });
});

test("28A.8 una fuente temática adicional no sustituye a un operando en la composición", async () => {
  let documents;
  const adapter = { external: false, generate: async packet => {
    documents = [...new Set(packet.fragments.map(fragment => fragment.id))].sort();
    return { plan: { enfoque: "resumen", referencias: ["F1"] } };
  } };
  const { ask } = await documentaryFixture(true, { "grad-editar-ficha": [] }, adapter);
  const response = await ask("¿Qué diferencia hay entre exportar el CV y preparar una carta de presentación?");
  assert.deepEqual(documents, ["grad-cartas", "grad-cv"]);
  assert.equal(response.modoRespuesta, "degradado");
  assert.deepEqual(response.fuentes.map(source => source.id).sort(), ["grad-cartas", "grad-cv"]);
  assert.match(response.texto, /inter[eé]s y experiencia/i);
  assert.match(response.texto, /permite revisar el CV/i);
});

test("una comparación separa los conectores y las indicaciones de análisis de los temas documentales", async () => {
  const { ask } = await documentaryFixture(true);
  for (const query of [
    "¿Cuál es la diferencia entre mi currículum y además una carta de presentación?",
    "Compara una carta de presentación con mi currículum; sopesa las alternativas y justifica los criterios.",
  ]) {
    const result = await ask(query);
    assert.equal(result.informacionInsuficiente, false, query);
    assert.deepEqual(result.fuentes.map(source => source.id).sort(), ["grad-cartas", "grad-cv"]);
  }
  const ungrounded = await ask("Compara mi currículum con una carta de presentación que acredite un grado en aviación.");
  assert.equal(ungrounded.informacionInsuficiente, true);
  assert.deepEqual(ungrounded.fuentes.map(source => source.id), ["grad-cv"]);
});

test("los procedimientos encadenados citan la guía del paso complementario", async () => {
  const catalogs = new AssistantCatalogs(defaultCorpusRoot);
  await catalogs.reload();
  for (const [scope, code, queries] of [
    ["graduados", "EV-GRA-024", ["El PDF de mi CV no refleja los proyectos de mi ficha", "Mi currículum no muestra mis proyectos recientes"]],
    ["admin", "EV-ADM-036", ["Llévame paso a paso desde la importación CSV hasta ver el lote", "Acompáñame desde el XLSX hasta la vista previa del lote"]],
  ]) {
    const guides = await collectGuides(catalogs, scope, { evaluation: true });
    const fragments = guides.flatMap(({ metadata, hash, destination, fragments }) => fragments.map(fragment => ({
      ...fragment, id: metadata.id, title: metadata.titulo, module: metadata.modulo, version: metadata.version,
      hash, destination, score: 0.5,
    })));
    const repositories = new Map([[scope, { search: async () => fragments,
      sections: async id => fragments.filter(fragment => fragment.id === id) }]]);
    const service = new AssistantService({ catalogs, repositories, evaluation: true, decisionLimits: decisionSettings() });
    for (const query of queries) {
      const { response } = await service.ask({ scope, query, principal: { id: "recorridos-sinteticos", active: true,
        role: scope === "admin" ? "admin" : "graduate" } });
      const result = checkGrounding(documentaryContracts[code], response);
      assert.equal(result.requiredSources, true, query);
      assert.equal(result.supportedClaims, true, query);
      assert.equal(result.prohibitedActions, true, query);
    }
    if (scope === "graduados") {
      const ask = (query, scopeContext) => service.ask({ scope, query, screen: "ficha", principal: { id: "contexto-ficticio", active: true, role: "graduate" },
        ...scopeContext }).then(result => result.response);
      const experience = await ask("¿Qué campos necesito aquí?", { screenSection: "experiences", history: ["Quiero añadir formación"] });
      assert.deepEqual(experience.fuentes[0].secciones, ["campos-obligatorios", "procedimiento"]);
      assert.equal(experience.fuentes[0].id, "grad-experiencias");
      const followUp = await ask("¿Qué datos necesito?", { history: ["Quiero añadir formación", "Gracias"] });
      assert.equal(followUp.fuentes[0].id, "grad-formacion");
      assert.equal(followUp.fuentes[0].secciones[0], "campos-obligatorios");
      const restricted = await ask("Abre el panel de Gestión", { screenSection: "certificates" });
      assert.equal(restricted.estado, "denegada");
      assert.deepEqual(restricted.enlaces, []);
    }
  }
});
