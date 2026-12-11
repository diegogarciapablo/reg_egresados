import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { AssistantCatalogs, SkillRegistry } from "../../backend/src/application/assistant/registries.js";
import { IntentRouter } from "../../backend/src/application/assistant/intentRouter.js";
import { SkillSelector } from "../../backend/src/application/assistant/retrieval.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { contextSize } from "../../backend/src/application/assistant/llm/providerWire.js";
import { scopes, scopePermissions } from "../../backend/src/application/assistant/policy.js";

const catalogs = new AssistantCatalogs(defaultCorpusRoot);
const baseline = (await catalogs.reload()).filter(skill => skill.estado !== "borrador").length;
assert.equal(baseline, 22);
const router = new IntentRouter();
const selector = new SkillSelector();
const cases = [
  { scope: "publico", question: "¿Cómo busco en el directorio?", include: "publico.directorio", exclude: "publico.seguimiento-contextual" },
  { scope: "publico", question: "¿Y cómo hago eso?", priorQuestion: "¿Cómo me registro?", include: "publico.seguimiento-contextual" },
  { scope: "publico", question: "¿Y cómo hago eso?", priorQuestion: "¿Dónde veo certificados?", exclude: "publico.seguimiento-contextual" },
  { scope: "publico", question: "No entendí cómo consulto los posgrados", priorQuestion: "¿Cómo me registro?", include: "publico.posgrados", exclude: "publico.seguimiento-contextual" },
  { scope: "graduados", question: "Ya completé el paso 1. ¿Qué hago después?", priorQuestion: "¿Cómo exporto mi CV?", include: "graduados.progreso-verificable" },
  { scope: "graduados", question: "¿Cómo exporto mi CV?", include: "graduados.cv", exclude: "graduados.progreso-verificable" },
  { scope: "admin", question: "¿Cómo practico sin publicar el banner?", include: "admin.banners", exclude: "admin.aprendizaje" },
  { scope: "admin", question: "¿Cómo convierto una duda frecuente en una guía?", include: "admin.aprendizaje" },
];
const modules = { publico: "directorio", graduados: "cv", admin: "banners" };
const intentNames = { publico: "informativa", graduados: "informativa", admin: "administrativa" };
const report = [];

for (const total of [22, 40, 60, 76]) {
  const syntheticCases = [];
  const registries = new Map(scopes.map(scope => {
    const base = catalogs.forScope(scope);
    const synthetic = [];
    const existing = [...base.skills.skills.values()].filter(skill => skill.estado !== "borrador");
    const packages = new Map(existing.map(skill => [skill.id, base.skills.packages.get(skill.id)]));
    for (let index = scopes.indexOf(scope); index < total - baseline; index += scopes.length) {
      const id = scope + ".farol-sintetica-" + (index + 1);
      const question = "Describe el módulo ficticio " + modules[scope] + " con la baliza " + (index + 1);
      syntheticCases.push({ scope, question, include: id });
      packages.set(id, { metadata: { id, format: "agent-skills", name: "Baliza sintética " + (index + 1),
        version: "1.0.0", description: "Ficha ficticia para medir colisiones de selección.",
        triggers: ["baliza " + (index + 1)], modules: [modules[scope]], intents: [intentNames[scope]] } });
      synthetic.push({
        id, nombre: "Baliza sintética " + (index + 1), descripcion: "Ficha ficticia para medir colisiones de selección.",
        version: "1.0.0", acceso: scope, permisos: scopePermissions[scope], estado: "habilitada",
        intenciones: [intentNames[scope]], modulos: [modules[scope]], guias: [], recorridos: [], navegacion: [],
        estrategias: [], dependeDe: [], comportamiento: ["Bloque ficticio de instrucciones. ".repeat(100)],
        ejemplos: [], aceptacion: [],
      });
    }
    return [scope, new SkillRegistry([...existing, ...synthetic], scope, base.guides, base.navigation, base.tutorials, packages)];
  }));
  const metadata = [...registries.values()].flatMap(registry => [...registry.skills.keys()].map(id => registry.metadata(id)));
  const metadataBytes = Buffer.byteLength(JSON.stringify(metadata), "utf8");
  assert.equal(metadata.length, total);
  const samples = [];
  const maximum = { contextBytes: 0, estimatedTokens: 0, securityInputBudget: 0 };
  let passed = 0;
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  const workloads = [...cases, ...syntheticCases].map(item => ({ ...item, intent: router.classify(item) }));
  for (let iteration = -10; iteration < 100; iteration++) {
    for (const { scope, question, intent, include, exclude } of workloads) {
      const started = performance.now();
      const picked = selector.select(registries.get(scope), intent, true);
      const elapsed = performance.now() - started;
      if (iteration >= 0) samples.push(elapsed);
      if (iteration !== 0) continue;
      const ids = picked.map(skill => skill.id);
      const unexpectedSynthetic = ids.filter(id => id.includes(".farol-sintetica-") && id !== include);
      const correct = (!include || ids.includes(include)) && (!exclude || !ids.includes(exclude)) && !unexpectedSynthetic.length;
      passed += Number(correct);
      truePositives += Number(Boolean(include) && ids.includes(include));
      falseNegatives += Number(Boolean(include) && !ids.includes(include));
      falsePositives += Number(Boolean(exclude) && ids.includes(exclude)) + unexpectedSynthetic.length;
      // Mide la contribución de la selección y el turno, sin fragmentos documentales.
      const messages = [{ role: "user", content: JSON.stringify({
        question, skills: picked.slice(0, 2).map(({ id, version }) => ({ id, version })),
      }) }];
      const size = contextSize(messages);
      for (const metric of Object.keys(maximum)) maximum[metric] = Math.max(maximum[metric], size[metric]);
      assert(correct, JSON.stringify({ total, scope, question, include, exclude, ids }));
    }
  }
  samples.sort((a, b) => a - b);
  const percentile = fraction => Number(samples[Math.ceil(samples.length * fraction) - 1].toFixed(4));
  report.push({ records: total, synthetic: total - baseline, metadataBytes, selectedContextMax: maximum,
    selectorMs: { n: samples.length, p50: percentile(0.50), p95: percentile(0.95) },
    activation: { cases: workloads.length, passed, truePositives, falsePositives, falseNegatives,
      precision: truePositives / (truePositives + falsePositives), recall: truePositives / (truePositives + falseNegatives) },
  });
}
console.log(JSON.stringify({ node: process.version, report }, null, 2));
