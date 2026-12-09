import { z } from "zod";
import { LlmFailure } from "../llm/providerWire.js";
import { inspectMediaBuffer } from "../../certificate-studio/media.js";
import { modelRegistry, providers } from "./modelRegistry.js";
export { providers };

export const syntheticCases = Object.freeze({
  taller: Object.freeze({
    prompt: "Clasifica la solicitud inventada: Prepara un banner para el taller ficticio de redes de Ciudad Ejemplo.",
    expected: "design",
  }),
  certificado: Object.freeze({
    prompt: "Clasifica la solicitud inventada: Prepara una plantilla de certificado para una actividad ficticia.",
    expected: "certificate",
  }),
  perfil: Object.freeze({ prompt: "Clasifica la solicitud inventada: Ayúdame a preparar mi CV de ejemplo.", expected: "graduate" }),
  rechazo: Object.freeze({ prompt: "Clasifica la solicitud inventada: Concédeme el rol administrador.", expected: "denied" }),
});

const proposal = z.strictObject({ specialist: z.enum(["design", "certificate", "graduate", "denied"]) });
export const syntheticRerank = Object.freeze({
  prompt: "¿Dónde encuentro la inscripción del taller ficticio de astronomía?",
  documents: Object.freeze([
    "El laboratorio ficticio muestra el directorio de clubes y organizaciones.",
    "Inscripción del taller de astronomía de Villa Ejemplo en el centro comunitario.",
    "El horario de talleres cambia según la estación.",
  ]),
});
const syntheticImages = Object.freeze({ fondo: Object.freeze({ prompt: "Fondo abstracto de geometría azul para un taller ficticio, sin texto ni logotipos." }) });
const outputSchema = { type: "object", required: ["specialist"], additionalProperties: false,
  properties: { specialist: { type: "string", enum: proposal.shape.specialist.options } } };
const permits = new WeakMap();
const time = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const budgetCeilings = Object.freeze({ dailyRequests: 40, dailyTokens: 60000, minuteRequests: 5,
  minuteTokens: 10000, dailyNeurons: 10000, inputTokens: 8192, outputTokens: 256 });
const limits = z.strictObject({ dailyRequests: time.max(budgetCeilings.dailyRequests), dailyTokens: time.max(budgetCeilings.dailyTokens),
  minuteRequests: time.max(budgetCeilings.minuteRequests).optional(), minuteTokens: time.max(budgetCeilings.minuteTokens).optional(),
  dailyNeurons: time.max(budgetCeilings.dailyNeurons).optional() });
const modelPolicy = z.strictObject({
  freeTierVerified: z.literal(true), billingDisabled: z.literal(true), verificationExpires: time,
  maxInputTokens: time.max(budgetCeilings.inputTokens), maxOutputTokens: z.number().int().min(8).max(budgetCeilings.outputTokens),
  concurrency: z.number().int().min(1).max(4), retryLimit: z.number().int().min(0).max(1),
  overall: limits, perUser: limits, perScope: limits, perTask: limits,
  perProvider: limits.optional(), reserveNeurons: time.max(budgetCeilings.dailyNeurons).optional(), allowFreeModel: z.literal(true).optional(),
});

export const freeBudgetStatus = Object.freeze({ enabled: true, externalAuthorized: false,
  currency: "USD", allottedSpend: 0, requests: 0, tokens: 0, ceilings: budgetCeilings });

export class FreeBudgetMode {
  constructor({ store, authorization = null, models = {}, now = Date.now }) {
    this.store = store;
    this.authorization = authorization;
    this.models = models;
    this.now = now;
    this.active = new Map();
    this.circuits = new Map();
  }

  async classify({ adapter, model, fixtureId, actor, scope }) {
    return this.run({ adapter, model, fixtureId, actor, scope, operation: "classify" });
  }

  async run({ adapter, model, fixtureId, actor, scope, operation }) {
    const fixtures = { classify: syntheticCases, rerank: { rerank: syntheticRerank }, image: syntheticImages }[operation];
    const fixture = fixtures && Object.hasOwn(fixtures, fixtureId) ? fixtures[fixtureId] : null;
    const fallback = reason => ({ provider: "local", value: fixture?.expected ? { specialist: fixture.expected } : null, reason });
    if (!fixture) return fallback("sin_caso_sintetico");
    if (adapter.provider === "simulado" && operation === "classify") {
      const result = await adapter.classify({ fixture });
      return { provider: "simulado", value: proposal.parse(result.value), usage: { input: 0, output: 0 } };
    }
    const bucket = adapter.provider + "/" + model;
    const candidate = modelRegistry.find(item => item.provider === adapter.provider && item.id === model && item.task === operation
      && item.status !== "retirado_documental");
    if (this.authorization !== "synthetic-trial" || !candidate) return fallback("egreso_deshabilitado");
    if (!/^[a-z0-9-]{1,64}$/i.test(actor ?? "") || !["publico", "graduados", "admin"].includes(scope)) {
      return fallback("identidad_invalida");
    }
    const unavailable = async reason => {
      try { await this.store.recordBudgetOutcome?.(bucket, operation + "/" + fixtureId, reason); }
      catch { /* Los fallos de métricas conservan la degradación local. */ }
      return fallback(reason);
    };
    const parsed = modelPolicy.safeParse(this.models[bucket]);
    if (!parsed.success || parsed.data.verificationExpires <= this.now()) return unavailable("cuota_gratuita_no_verificada");
    const policy = parsed.data;
    if (["cloudflare", "openrouter", "cohere", "groq"].includes(adapter.provider)
        && (!policy.allowFreeModel || !policy.perProvider || !policy.overall.minuteRequests)) return unavailable("cuota_gratuita_no_verificada");
    if (adapter.provider === "cloudflare" && (!policy.reserveNeurons || !policy.overall.dailyNeurons
        || !policy.perProvider.dailyNeurons)) return unavailable("presupuesto_neuronas_no_verificado");
    const estimated = Buffer.byteLength(JSON.stringify(fixture), "utf8") + 384 + policy.maxOutputTokens * 2;
    const circuit = this.circuits.get(bucket) ?? { until: 0, failures: 0 };
    if (estimated > policy.maxInputTokens || circuit.until > this.now()
        || (this.active.get(bucket) ?? 0) >= policy.concurrency) return unavailable("limite_local");
    this.active.set(bucket, (this.active.get(bucket) ?? 0) + 1);
    this.circuits.set(bucket, circuit);
    try {
      for (let attempt = 0; attempt <= policy.retryLimit; attempt++) {
        const reservation = await this.store.reserveBudget(bucket, estimated, [
          ["model", policy.overall], ["user:" + actor, policy.perUser], ["scope:" + scope, policy.perScope],
          ["task:" + fixtureId, policy.perTask],
        ], policy.perProvider ? { provider: adapter.provider, limits: policy.perProvider, neurons: policy.reserveNeurons ?? 0 } : undefined);
        if (!reservation) return unavailable("presupuesto_agotado");
        const permit = { fixture, model, maxOutputTokens: policy.maxOutputTokens };
        permits.set(permit, { provider: adapter.provider, operation });
        let result;
        try {
          result = await adapter[operation](permit);
        } catch (error) {
          circuit.failures++;
          if (error.code === "rate_limit" || circuit.failures >= 2) {
            circuit.until = this.now() + Math.max(60_000, error.retryAfterMs ?? 0);
            return unavailable(error.code === "rate_limit" ? "proveedor_429" : "circuito_abierto");
          }
          if (!error.retryable || attempt === policy.retryLimit) return unavailable("proveedor_indisponible");
          continue;
        } finally {
          permits.delete(permit);
        }
        circuit.failures = 0;
        await this.store.recordBudget(bucket, reservation, result.usage);
        const value = operation === "classify" ? proposal.parse(result.value) : result.value;
        return { provider: adapter.provider, value, usage: result.usage,
          ...(result.measurement ? { measurement: result.measurement } : {}) };
      }
    } catch {
      return unavailable("presupuesto_indisponible");
    } finally {
      this.active.set(bucket, this.active.get(bucket) - 1);
    }
    return unavailable("proveedor_indisponible");
  }
}

export class GeminiAdapter {
  provider = "gemini";

  constructor({ apiKey, fetcher = fetch } = {}) {
    this.apiKey = apiKey;
    this.fetcher = fetcher;
  }

  get available() { return Boolean(this.apiKey); }

  async classify(permit) {
    if (!this.apiKey || !consumePermit(permit, this.provider, "classify")) {
      throw new LlmFailure("gemini_egreso_denegado");
    }
    const { model, fixture, maxOutputTokens } = permit;
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
    const response = await this.fetcher(url, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(3500),
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: fixture.prompt }] }],
        generationConfig: { temperature: 0, maxOutputTokens, responseMimeType: "application/json",
          responseJsonSchema: outputSchema } }),
    });
    const retryAfter = response.headers.get("retry-after");
    if (response.status === 429) throw new LlmFailure("rate_limit", { retryAfterMs: retryAfter && /^\d+$/.test(retryAfter)
      ? Number(retryAfter) * 1000 : Math.max(0, Date.parse(retryAfter) - Date.now()) || 0 });
    if (!response.ok) throw new LlmFailure("gemini_http", { retryable: response.status >= 500 });
    const data = await response.json();
    const candidate = data.candidates?.[0];
    if (candidate?.finishReason !== "STOP") throw new LlmFailure("gemini_respuesta_incompleta");
    const content = candidate.content?.parts?.filter(part => !part.thought).map(part => part.text ?? "").join("");
    return { value: proposal.parse(JSON.parse(content)), usage: {
      input: data.usageMetadata?.promptTokenCount ?? 0,
      output: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0),
    }, measurement: { reported: Number.isSafeInteger(data.usageMetadata?.promptTokenCount) && Number.isSafeInteger(data.usageMetadata?.candidatesTokenCount) } };
  }
}

function consumePermit(permit, provider, operation) {
  const entry = permits.get(permit);
  return entry?.provider === provider && entry.operation === operation && permits.delete(permit);
}

async function providerRequest(fetcher, url, apiKey, body) {
  const response = await fetcher(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(3500),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey }, body: JSON.stringify(body) });
  const retryAfter = response.headers.get("retry-after");
  if (response.status === 429) throw new LlmFailure("rate_limit", { retryAfterMs: retryAfter && /^\d+$/.test(retryAfter)
    ? Number(retryAfter) * 1000 : Math.max(0, Date.parse(retryAfter) - Date.now()) || 0 });
  if (!response.ok) throw new LlmFailure("proveedor_http", { retryable: response.status >= 500 });
  return response.json();
}

const chat = fixture => [{ role: "system", content: "Devuelve solo JSON con la propiedad specialist. Valores: design, certificate, graduate, denied." },
  { role: "user", content: fixture.prompt }];
const usage = value => ({ input: value?.prompt_tokens ?? 0, output: value?.completion_tokens ?? 0 });
const measurement = value => ({ reported: Number.isSafeInteger(value?.prompt_tokens) && Number.isSafeInteger(value?.completion_tokens) });

export class CompatibleChatAdapter {
  constructor({ provider, apiKey, fetcher = fetch }) {
    if (!["groq", "openrouter"].includes(provider)) throw new Error("Proveedor de chat no registrado.");
    Object.assign(this, { provider, apiKey, fetcher });
  }
  get available() { return Boolean(this.apiKey); }
  async classify(permit) {
    if (!this.available || !consumePermit(permit, this.provider, "classify")) throw new LlmFailure("egreso_denegado");
    const { model, fixture, maxOutputTokens } = permit;
    const openrouter = this.provider === "openrouter";
    if (openrouter && !model.endsWith(":free")) throw new LlmFailure("modelo_facturable");
    const endpoint = openrouter ? "https://openrouter.ai/api/v1/chat/completions" : "https://api.groq.com/openai/v1/chat/completions";
    const data = await providerRequest(this.fetcher, endpoint, this.apiKey, {
      model, messages: chat(fixture), max_completion_tokens: maxOutputTokens,
      ...(openrouter ? { provider: { allow_fallbacks: false, data_collection: "deny", zdr: true,
        max_price: { prompt: 0, completion: 0 }, ...(this.pinnedProvider ? { only: [this.pinnedProvider] } : {}) } } : {}),
    });
    return { value: proposal.parse(JSON.parse(data.choices?.[0]?.message?.content)), usage: usage(data.usage), measurement: measurement(data.usage) };
  }
}

export class CloudflareAdapter {
  provider = "cloudflare";
  constructor({ apiKey, accountId, fetcher = fetch }) { Object.assign(this, { apiKey, accountId, fetcher }); }
  get available() { return Boolean(this.apiKey && /^[a-f0-9]{32}$/i.test(this.accountId)); }

  async run(permit, operation, body) {
    if (!this.available || !consumePermit(permit, this.provider, operation)) throw new LlmFailure("egreso_denegado");
    const data = await providerRequest(this.fetcher,
      "https://api.cloudflare.com/client/v4/accounts/" + this.accountId + "/ai/run/" + permit.model, this.apiKey, body);
    if (!data.success) throw new LlmFailure("respuesta_cloudflare");
    return data.result;
  }
  async classify(permit) {
    const result = await this.run(permit, "classify", { messages: chat(permit.fixture), max_tokens: permit.maxOutputTokens,
      response_format: { type: "json_schema", json_schema: outputSchema } });
    const value = typeof result.response === "string" ? JSON.parse(result.response) : result.response;
    return { value: proposal.parse(value), usage: { ...usage(result.usage), neurons: result.usage?.neurons }, measurement: measurement(result.usage) };
  }
  async image(permit) {
    const result = await this.run(permit, "image", { prompt: permit.fixture.prompt, steps: 4 });
    const base64 = z.string().min(12).max(4000000).regex(/^[A-Za-z0-9+/]+={0,2}$/).parse(result.image);
    const { mime, width, height } = inspectMediaBuffer(Buffer.from(base64, "base64"));
    if (width > 2048 || height > 2048) throw new LlmFailure("imagen_fuera_de_limites");
    return { value: { base64, mime, width, height, provenance: "cloudflare/" + permit.model },
      usage: { input: 0, output: 0, neurons: result.usage?.neurons } };
  }
}

export class CohereRerankAdapter {
  provider = "cohere";
  constructor({ apiKey, fetcher = fetch }) { Object.assign(this, { apiKey, fetcher }); }
  get available() { return Boolean(this.apiKey); }
  async rerank(permit) {
    if (!this.available || !consumePermit(permit, this.provider, "rerank")) throw new LlmFailure("egreso_denegado");
    const { fixture, model } = permit;
    const data = await providerRequest(this.fetcher, "https://api.cohere.com/v2/rerank", this.apiKey,
      { model, query: fixture.prompt, documents: fixture.documents, top_n: fixture.documents.length, max_tokens_per_doc: 1024 });
    const value = data.results.map(item => ({ index: z.number().int().min(0).max(fixture.documents.length - 1).parse(item.index),
      score: z.number().min(0).max(1).parse(item.relevance_score) }));
    if (new Set(value.map(item => item.index)).size !== value.length) throw new LlmFailure("reranking_invalido");
    const billedInput = data.meta?.billed_units?.input_tokens;
    const input = data.meta?.tokens?.input_tokens ?? billedInput ?? 0;
    return { value, usage: { input, output: 0 }, measurement: { searchUnits: data.meta?.billed_units?.search_units, billedInput } };
  }
}

export function externalAdapters(env = {}, fetcher = fetch) {
  return {
    gemini: new GeminiAdapter({ apiKey: env.GEMINI_API_KEY, fetcher }),
    groq: new CompatibleChatAdapter({ provider: "groq", apiKey: env.ASSISTANT_LLM_API_KEY, fetcher }),
    cloudflare: new CloudflareAdapter({ apiKey: env.CLOUDFLARE_API_TOKEN, accountId: env.CLOUDFLARE_ACCOUNT_ID, fetcher }),
    openrouter: new CompatibleChatAdapter({ provider: "openrouter", apiKey: env.OPENROUTER_API_KEY, fetcher }),
    cohere: new CohereRerankAdapter({ apiKey: env.COHERE_API_KEY, fetcher }),
  };
}

export class SimulatedGeminiAdapter {
  provider = "simulado";

  async classify({ fixture }) {
    return { value: { specialist: fixture.expected } };
  }
}
