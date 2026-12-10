import { test } from "node:test";
import assert from "node:assert/strict";
import { AssistantCatalogs } from "../../backend/src/application/assistant/registries.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { getWebTour, listWebTours, projectTour } from "../../backend/src/application/assistant/webTours.js";
import { buildStudioScope, IndexedStudioRepository } from "../../backend/src/application/assistant/studioRuntime.js";
import { validateDraft, validLearningTransition, preferencesSchema, defaultPreferences } from "../../backend/src/application/assistant/studioRules.js";
import { SkillSelector } from "../../backend/src/application/assistant/retrieval.js";
import { IntentRouter } from "../../backend/src/application/assistant/intentRouter.js";
import { unavailableStudioRoutes } from "../../backend/src/application/assistant/studioRoutesAudit.js";

const files = new AssistantCatalogs(defaultCorpusRoot);
await files.reload();

test("los 4 pilotos y 8 recorridos adicionales pertenecen al catálogo de anclas", () => {
  const scopes = ["publico", "graduados", "admin"];
  const web = scopes.flatMap(scope => listWebTours(buildStudioScope(files.forScope(scope), scope, [], "documental"), scope, true));
  assert.equal(web.length, 12);
  assert.equal(new Set(web.map(item => item.id)).size, 12);
  assert.equal(web.filter(item => item.steps.some(step => step.observed)).length, 3);
  assert.equal(getWebTour(files.forScope("publico"), "publico", "tour-banner", true), null);
  const base = files.forScope("admin");
  const forged = structuredClone(base.tutorials.get("tour-banner", true));
  forged.pasos[0].elemento = "data-tour-id:excel.previa";
  assert.equal(projectTour(forged, base, "admin"), null);
});

test("el índice editorial incorpora únicamente las versiones activas proyectadas al ámbito", async () => {
  const scope = "publico";
  const base = files.forScope(scope);
  const version = { id:"prueba-solo-indice", kind:"guia", scope, revision:2, payload: {
    title:"Baliza sintética", module:"directorio", destination:"publico.directorio",
    content:"## Descripción\nLa baliza se encuentra en la zona ficticia.\n## Procedimiento\n1. Consulta la muestra.",
  } };
  let catalog = buildStudioScope(base, scope, [], "documental");
  const repository = new IndexedStudioRepository({ search: async () => [], sections: async () => [] }, () => catalog);
  const query = { terms:["baliza"], modules:["directorio"], preferredGuides:[], section:"descripcion", limit:10 };
  assert.deepEqual(await repository.search(query), []);
  catalog = buildStudioScope(base, scope, [version], "documental");
  const [hit] = await repository.search(query);
  assert.equal(hit.version, "1.0.2");
  assert.equal((await repository.sections(hit.id, hit.hash)).length, 2);
  assert.equal(catalog.revision, buildStudioScope(base,scope,[version],"documental").revision);
});

test("la Skill adicional solo es candidata con un paso previo explícito", () => {
  const scope = "graduados";
  const catalog = buildStudioScope(files.forScope(scope), scope, [], "documental");
  const router = new IntentRouter();
  const selector = new SkillSelector();
  const id = "graduados.progreso-verificable";
  const priorQuestion = "¿Cómo exporto mi CV en PDF?";
  const ordinary = router.classify({ scope, question: priorQuestion });
  const continued = router.classify({ scope, priorQuestion, question:"Ya completé el paso 1. ¿Qué hago después?" });
  assert(!selector.select(catalog.skills, ordinary, true).some(skill => skill.id === id));
  assert(selector.select(catalog.skills, continued, true).some(skill => skill.id === id));
});

test("la configuración, los permisos y las transiciones de aprendizaje tienen contratos fijos", () => {
  assert(preferencesSchema.safeParse(defaultPreferences).success);
  assert(!preferencesSchema.safeParse({ ...defaultPreferences, engine:"groq" }).success);
  assert(!preferencesSchema.safeParse({ ...defaultPreferences, apiKey:"sintetica" }).success);
  assert(!validLearningTransition("detectado","resuelto"));
  assert(validLearningTransition("aprobado","resuelto"));
  assert.throws(() => validateDraft({ scope:"publico", kind:"guia", id:"prueba", payload:{
    title:"Prueba", module:"directorio", destination:"admin.usuarios", content:"Referencia sintética.",
  } }, files.forScope("publico")), { status:400 });
});

test("la auditoría distingue los alias reales de un destino estático desaparecido", async () => {
  const publicCatalog = files.forScope("publico");
  const testDest = { id:"publico.ficticio", ruta:"/farol-ausente.html" };
  const result = await unavailableStudioRoutes([...publicCatalog.navigation.routes.values(), testDest],
    [{ modulo:"directorio", destino:"publico.ficticio" }]);
  assert.deepEqual(result, [{ id:"publico.ficticio", module:"directorio" }]);
});
