import { z } from "zod";
import { defaultGroqModel, groqModels } from "./providerWire.js";

export { groqModels };

const defaultSettings = {
  enabled: false, provider: "local", model: "documental", temperature: 0.2,
  maxInputTokens: 4500, maxOutputTokens: 300, timeoutMs: 3000,
  dailyRequests: 40, dailyTokens: 100000, fallback: true, concurrency: 2,
  userPerMinute: 5, ipPerMinute: 12, cacheSeconds: 30,
};

const settingsSchema = z.strictObject({
  enabled: z.boolean(), provider: z.enum(["local", "groq", "simulado"]), model: z.string().min(1).max(80),
  temperature: z.number().min(0).max(1),
  maxInputTokens: z.number().int().min(1200).max(12000), maxOutputTokens: z.number().int().min(100).max(1500),
  timeoutMs: z.number().int().min(50).max(10000), dailyRequests: z.number().int().min(1).max(1000),
  dailyTokens: z.number().int().min(500).max(200000), fallback: z.boolean(),
  concurrency: z.number().int().min(1).max(4), userPerMinute: z.number().int().min(1).max(20),
  ipPerMinute: z.number().int().min(1).max(30), cacheSeconds: z.number().int().min(0).max(120),
});

export function readLlmConfiguration(env) {
  if (env.ASSISTANT_LLM_ENABLED !== "true") return { settings: defaultSettings };
  const number = (name, value) => env["ASSISTANT_LLM_" + name] === undefined
    ? value : Number(env["ASSISTANT_LLM_" + name]);
  const provider = env.ASSISTANT_LLM_PROVIDER ?? "groq";
  const parsed = settingsSchema.safeParse({
    ...defaultSettings, enabled: true, provider,
    model: env.ASSISTANT_LLM_MODEL || (provider === "groq" ? defaultGroqModel : "documental"),
    temperature: number("TEMPERATURE", defaultSettings.temperature),
    maxInputTokens: number("MAX_INPUT_TOKENS", defaultSettings.maxInputTokens),
    maxOutputTokens: number("MAX_OUTPUT_TOKENS", defaultSettings.maxOutputTokens),
    timeoutMs: number("TIMEOUT_MS", defaultSettings.timeoutMs),
    dailyRequests: number("DAILY_REQUEST_LIMIT", defaultSettings.dailyRequests),
    dailyTokens: number("DAILY_TOKEN_LIMIT", defaultSettings.dailyTokens),
    fallback: env.ASSISTANT_LLM_FALLBACK_ENABLED !== "false",
    concurrency: number("CONCURRENCY", defaultSettings.concurrency),
    userPerMinute: number("USER_PER_MINUTE", defaultSettings.userPerMinute),
    ipPerMinute: number("IP_PER_MINUTE", defaultSettings.ipPerMinute),
    cacheSeconds: number("CACHE_SECONDS", defaultSettings.cacheSeconds),
  });
  if (!parsed.success || (provider === "groq" && !groqModels.includes(parsed.data.model))) {
    return { settings: defaultSettings, reason: "configuracion_invalida" };
  }
  const settings = parsed.data;
  if (provider !== "groq") return { settings };
  return {
    settings,
    apiKey: env.ASSISTANT_LLM_API_KEY?.trim(),
    approvedFixture: env.ASSISTANT_LLM_APPROVED_FIXTURE,
    freePlanConfirmed: env.ASSISTANT_LLM_FREE_PLAN_CONFIRMED === "true",
  };
}

export function readLocalInference(env) {
  if (env.ASSISTANT_INFERENCE_LOCAL !== "true") return null;
  const port = Number(env.ASSISTANT_INFERENCE_PORT);
  const model = env.ASSISTANT_INFERENCE_MODEL ?? "";
  const version = env.ASSISTANT_INFERENCE_MODEL_SHA256 ?? "";
  const timeoutMs = Number(env.ASSISTANT_INFERENCE_TIMEOUT_MS ?? 3500);
  if (!/^\d{4,5}$/.test(env.ASSISTANT_INFERENCE_PORT ?? "") || port < 1024 || port > 65535 ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,79}$/.test(model) || !/^[a-f0-9]{64}$/.test(version) ||
      !Number.isInteger(timeoutMs) || timeoutMs < 250 || timeoutMs > 7500) return null;
  return { port, settings: { ...defaultSettings, enabled: true, provider: "llama_local", model, version,
    reasoning: env.ASSISTANT_INFERENCE_REASONING === "true", temperature: 0,
    maxInputTokens: 4096, maxOutputTokens: 192, timeoutMs, concurrency: 1,
    dailyRequests: 36, dailyTokens: 90000, cacheSeconds: 20 } };
}

const personalities = {
  cercana: ["Hola. Soy Alumni AI. ¿Qué te gustaría hacer en Red Alumni?", "Podemos revisarlo paso a paso.", "Veamos los puntos principales."],
  directa: ["Hola. Soy Alumni AI. ¿En qué módulo necesitas ayuda?", "Sigue estos pasos.", "Estos son los puntos principales."],
};

export function assistantPersonality(env = {}) {
  const name = Object.hasOwn(personalities, env.ASSISTANT_PERSONALITY) ? env.ASSISTANT_PERSONALITY : "cercana";
  const [greeting, stepByStep, overview] = personalities[name];
  return Object.freeze({ name, greeting, stepByStep, overview });
}
