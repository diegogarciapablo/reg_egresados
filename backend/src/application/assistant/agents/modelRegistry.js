const observed = "2026-12-09";
const groqQuota = { minuteRequests: 30, dailyRequests: 1000, minuteTokens: 8000, dailyTokens: 200000 };
const geminiQuota = { minuteRequests: 5, dailyRequests: 20, minuteTokens: 250000 };
const entry = (provider, id, name, task, context, capabilities, priority, quota = null) => Object.freeze({
  provider, id, name, task, context, capabilities, priority, observed, quota,
  modalities: task === "image" ? ["texto", "imagen"] : task === "transcribe" ? ["audio", "texto"] : ["texto"],
  privacy: provider === "local" || provider === "simulado" ? "local" : "sintetica",
  availability: provider === "cohere" ? "trial-desarrollo" : "evaluacion",
  status: provider === "local" || provider === "simulado" ? "local" : "deshabilitado",
  cost: provider === "local" || provider === "simulado" ? 0 : null,
  evaluation: "sin_medicion_real",
});

export const modelRegistry = Object.freeze([
  entry("local", "documental", "Motor documental", "local", null, [], 0),
  entry("simulado", "gemini-fixture", "Proveedor simulado", "classify", null, ["structured"], 100),
  entry("groq", "openai/gpt-oss-20b", "GPT-OSS 20B", "classify", 131072, ["structured", "tools"], 10, groqQuota),
  entry("groq", "openai/gpt-oss-120b", "GPT-OSS 120B", "classify", 131072, ["structured", "tools"], 20, groqQuota),
  entry("groq", "whisper-large-v3", "Whisper Large V3", "transcribe", null, [], 0, { minuteRequests: 20, dailyRequests: 2000, dailyAudioSeconds: 28800 }),
  entry("groq", "whisper-large-v3-turbo", "Whisper Large V3 Turbo", "transcribe", null, [], 0, { minuteRequests: 20, dailyRequests: 2000, dailyAudioSeconds: 28800 }),
  entry("groq", "qwen/qwen3.8-27b", "Qwen 3.8 27B", "classify", null, ["tools"], 25, groqQuota),
  entry("groq", "openai/gpt-oss-safeguard-20b", "GPT-OSS Safeguard 20B", "review", null, [], 10,
    { ...groqQuota, minuteRequests: 3, minuteTokens: 2000 }),
  entry("gemini", "gemini-4-hydrogen", "Gemini 4 Hydrogen", "classify", 1048576, ["structured", "tools"], 15, geminiQuota),
  entry("gemini", "gemini-3.8-flash", "Gemini 3.8 Flash", "classify", 1048576, ["structured", "tools"], 25, geminiQuota),
  entry("gemini", "gemini-decision-1", "Gemini Decision 1", "decision", null, [], 10,
    { minuteRequests: 200, minuteTokens: 50000, dailyRequests: 10000 }),
  entry("gemini", "gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite", "classify", null, ["structured", "tools"], 30),
  entry("gemini", "gemini-3.1-flash-lite", "Gemini 3.1 Flash-Lite", "classify", null, ["structured", "tools"], 35),
  Object.freeze({ ...entry("cloudflare", "@cf/meta/llama-3.1-8b-instruct-fast", "Llama 3.1 8B Instruct Fast", "classify", null, ["structured", "tools"], 40), status: "retirado_documental" }),
  entry("cloudflare", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "Llama 3.3 70B Instruct FP8 Fast", "classify", null, ["structured", "tools"], 40),
  entry("cloudflare", "@cf/black-forest-labs/flux-1-schnell", "FLUX.1 schnell", "image", null, [], 10),
  entry("openrouter", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", "Nemotron 3 Nano Omni (free)",
    "classify", null, ["tools"], 50, { minuteRequests: 20, dailyRequests: 50 }),
  entry("cohere", "rerank-v3.5", "Cohere Rerank 3.5", "rerank", 4096, [], 10, { minuteRequests: 10 }),
]);

export const providers = Object.freeze(Object.fromEntries([...new Set(modelRegistry.map(model => model.provider))]
  .map(provider => [provider, Object.freeze(modelRegistry.filter(model => model.provider === provider).map(model => model.id))])));

export const dataClasses = Object.freeze(["publica_autorizada", "sintetica", "interna", "personal", "administrativa", "secreta"]);

export class SmartModelRouter {
  constructor({ budget, adapters = {}, priority = {}, observations = {} }) {
    Object.assign(this, { budget, adapters, priority, observations });
  }

  async select({ task = "classify", complexity = "normal", privacy, capabilities = [], fixtureId, actor, scope }) {
    if (task === "local" || privacy !== "sintetica" || this.budget.authorization !== "synthetic-trial") {
      return { provider: "local", reason: "resolucion_local" };
    }
    const candidates = modelRegistry.filter(model => model.task === task && model.privacy === privacy && model.status !== "retirado_documental"
      && this.budget.models[model.provider + "/" + model.id] && this.adapters[model.provider]?.available
      && capabilities.every(capability => model.capabilities.includes(capability)));
    const score = model => {
      const key = model.provider + "/" + model.id;
      const metric = this.observations[key];
      const reasoning = complexity === "alta" && /120b|hydrogen/.test(model.id) ? 15 : 0;
      return (this.priority[key] ?? model.priority) - reasoning - (metric?.quality ?? 0) * 10 + (metric?.p95Ms ?? 0) / 1000;
    };
    candidates.sort((first, second) => score(first) - score(second));
    for (const candidate of candidates) {
      const result = await this.budget.run({ adapter: this.adapters[candidate.provider], model: candidate.id,
        fixtureId, actor, scope, operation: task });
      if (result.provider !== "local") return result;
      if (["proveedor_429", "circuito_abierto", "proveedor_indisponible", "presupuesto_indisponible"].includes(result.reason)) return result;
    }
    return { provider: "local", reason: "sin_proveedor_disponible" };
  }
}
