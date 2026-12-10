import { test } from "node:test";
import assert from "node:assert/strict";
import { createAssistantWeb } from "../../backend/src/adapters/http/routes/assistantWebContext.js";
import { IntentRouter } from "../../backend/src/application/assistant/intentRouter.js";
import { ResponseBuilder } from "../../backend/src/application/assistant/response.js";
import { readLlmConfiguration } from "../../backend/src/application/assistant/llm/config.js";

test("la identidad del widget cambia al renovar sesión o rol y el servidor elimina la sesión vencida", () => {
  const web = createAssistantWeb();
  const runtime = { catalogs: { forScope: () => ({ navigation: { routes: new Map() } }) } };
  const req = { user: { id: "ficticio", role: "admin" }, get() { return this.header; } };
  web.startSession(req, "ficticio");
  const first = web.context(req, runtime, "admin:banners");
  req.header = first.identidad;
  assert(web.accepts(req, "admin"));
  web.startSession(req, "ficticio");
  assert(!web.accepts(req, "admin"));
  const next = web.context(req, runtime, "admin:banners");
  req.header = next.identidad;
  req.user.role = "graduate";
  assert(!web.accepts(req, "admin"));
  assert.throws(() => web.context(req, runtime, "admin:banners"), { statusCode: 403 });
  req.session.assistantExpiry = Date.now() - 1;
  let passed = false;
  web.checkExpiry(req, null, () => { passed = true; });
  assert(passed);
  assert.equal(req.session, null);
  assert.throws(() => web.context(req, runtime, "graduado:ficha"), { statusCode: 401 });
});

const builder = new ResponseBuilder();
const router = new IntentRouter();
const best = { id: "grad-cv", title: "CV", version: "1.0.0", content: "Exporta tu CV." };
const evidence = {
  best, desired: "descripcion",
  sections: [
    { section: "descripcion", content: "El sistema arma una vista imprimible." },
    { section: "resultado-esperado", content: "Puedes guardar un archivo PDF." },
    { section: "procedimiento", content: "PDF es un tipo de archivo.\n\n1. Abre la vista.\n2. Elige Imprimir.\n3. Guarda como PDF." },
  ],
};
const priorQuestion = "¿Cómo exporto mi CV en PDF?";
const build = question => builder.build({
  scope: "graduados", evidence, related: [],
  intent: router.classify({ scope: "graduados", priorQuestion, question }),
});

test("una definición sin numeración queda fuera de los pasos y el seguimiento muestra solo el próximo paso explícito", () => {
  const first = build(priorQuestion);
  assert.deepEqual(first.pasos.map(step => step.texto), ["Abre la vista.", "Elige Imprimir.", "Guarda como PDF."]);
  const next = build("Ya completé el paso 2. ¿Qué hago después?");
  assert.deepEqual(next.pasos, [{ numero: 3, texto: "Guarda como PDF." }]);
  assert.deepEqual(next.fuentes[0].secciones, ["procedimiento"]);
  const invalid = router.classify({ scope: "graduados", question: "Ya completé el paso 2. ¿Qué hago después?" });
  assert.equal(invalid.intent, "aclarar");
});

test("una reformulación usa el resultado documentado y una respuesta breve omite el procedimiento", () => {
  const simple = build("¿Me lo explicas en palabras simples?");
  assert.equal(simple.texto, "Puedes guardar un archivo PDF.");
  assert.deepEqual(simple.pasos, []);
  assert.deepEqual(simple.fuentes[0].secciones, ["resultado-esperado"]);
  assert.deepEqual(build("¿Cómo exporto mi CV en PDF en una frase?").pasos, []);
});

test("GPT-OSS 120B queda como candidato y 20B sigue siendo configurable", () => {
  const env = { ASSISTANT_LLM_ENABLED: "true", ASSISTANT_LLM_PROVIDER: "groq" };
  assert.equal(readLlmConfiguration(env).settings.model, "openai/gpt-oss-120b");
  assert.equal(readLlmConfiguration({ ...env, ASSISTANT_LLM_MODEL: "openai/gpt-oss-20b" }).settings.model, "openai/gpt-oss-20b");
});
