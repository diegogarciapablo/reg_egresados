import { createPublicKey, verify } from "node:crypto";
import { z } from "zod";
import { externalAdapters, FreeBudgetMode, syntheticCases } from "./providers.js";

export const connectivityCases = Object.freeze([
  { provider: "gemini", model: "gemini-4-hydrogen", fixture: "taller", kind: "classify" },
  { provider: "groq", model: "openai/gpt-oss-20b", fixture: "certificado", kind: "classify" },
  { provider: "cloudflare", model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", fixture: "perfil", kind: "classify" },
  { provider: "openrouter", model: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", fixture: "rechazo", kind: "classify" },
  { provider: "cohere", model: "rerank-v3.5", fixture: "rerank", kind: "rerank" },
].map(Object.freeze));

export const trialBudget = Object.freeze({ requests: 5, tokens: 4096, output: 96, retries: 0, usd: 0 });
const allowance = z.strictObject({ model: z.string(), freeVerified: z.literal(true), billingDisabled: z.literal(true),
  minimumFreeRequestsRemaining: z.number().int().positive(), evidence: z.string().min(8).max(200) });
const consent = z.strictObject({ id: z.guid(), purpose: z.literal("red-alumni-connectivity-v1"), confirmedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(), cloudflareNeurons: z.number().int().min(41).max(10000),
  providers: z.strictObject({ gemini: allowance, groq: allowance, cloudflare: allowance, cohere: allowance,
    openrouter: allowance.extend({ endpoint: z.string().regex(/^[a-z0-9][a-z0-9 /_-]{1,78}$/i) }) }) });
const cloudflareEstimate = usage => Math.ceil((usage.input * 26668 + usage.output * 204805) / 1000000);

export function validateTrialApproval(payload, signature, publicKey, now = Date.now()) {
  const key = createPublicKey(publicKey);
  if (key.asymmetricKeyType !== "ed25519" || !verify(null, Buffer.from(payload), key, Buffer.from(signature, "base64"))) {
    throw new Error("Falta una autorización válida del responsable del ensayo.");
  }
  const approved = consent.parse(JSON.parse(payload));
  const since = Date.parse(approved.confirmedAt);
  const until = Date.parse(approved.expiresAt);
  if (since > now || until <= now || until - since > 86400000 || connectivityCases.some(row => approved.providers[row.provider].model !== row.model)) {
    throw new Error("La autorización venció o no coincide con los modelos documentados.");
  }
  return approved;
}

export async function runConnectivityTrial({ payload, signature, publicKey, claim, env, fetcher, now = Date.now }) {
  const approved = validateTrialApproval(payload, signature, publicKey, now());
  const adapters = externalAdapters(env, fetcher);
  adapters.openrouter.pinnedProvider = approved.providers.openrouter.endpoint;
  if (connectivityCases.some(row => !adapters[row.provider].available)) throw new Error("Faltan credenciales para el ensayo aislado.");
  await claim(approved.id);
  const measures = [];
  let reserved = 0;
  let calls = 0;
  const store = {
    async reserveBudget(_key, estimated, _dimensions, shared) {
      if (calls >= trialBudget.requests || reserved + estimated > trialBudget.tokens) return null;
      calls++;
      reserved += estimated;
      return { tokens: estimated, neurons: shared?.neurons ?? 0 };
    },
    async recordBudget(_key, { tokens, neurons }, usage) {
      const actualOrEstimated = usage.neurons ?? cloudflareEstimate(usage);
      if (![usage.input, usage.output].every(value => Number.isSafeInteger(value) && value >= 0)
          || usage.input + usage.output > tokens || usage.output > trialBudget.output
          || (neurons && !(actualOrEstimated > 0 && actualOrEstimated <= neurons))) {
        throw new Error("Medición fuera de reserva.");
      }
    },
  };
  const models = Object.fromEntries(connectivityCases.map(row => {
    const tokenCap = row.kind === "rerank" ? 1000 : 760;
    const limit = { dailyRequests: 1, dailyTokens: tokenCap, minuteRequests: 1, minuteTokens: tokenCap };
    const cloud = row.provider === "cloudflare";
    const bounds = cloud ? { ...limit, dailyNeurons: approved.cloudflareNeurons } : limit;
    return [row.provider + "/" + row.model, { freeTierVerified: true, billingDisabled: true, verificationExpires: Date.parse(approved.expiresAt),
      maxInputTokens: tokenCap, maxOutputTokens: trialBudget.output, concurrency: 1, retryLimit: 0,
      overall: bounds, perProvider: bounds, perUser: limit, perScope: limit, perTask: limit, allowFreeModel: true,
      ...(cloud ? { reserveNeurons: approved.cloudflareNeurons } : {}) }];
  }));
  const gate = new FreeBudgetMode({ store, authorization: "synthetic-trial", models, now });
  for (const row of connectivityCases) {
    if (now() >= Date.parse(approved.expiresAt)) break;
    const start = performance.now();
    const result = await gate.run({ adapter: adapters[row.provider], model: row.model, fixtureId: row.fixture,
      actor: "ensayo-aislado", scope: "admin", operation: row.kind });
    const valid = row.kind === "rerank" ? result.value?.[0]?.index === 1
        && (result.measurement?.searchUnits === 1 || result.measurement?.billedInput > 0)
      : result.value?.specialist === syntheticCases[row.fixture].expected && result.measurement?.reported === true;
    const ok = result.provider === row.provider && valid;
    measures.push({ provider: row.provider, model: row.model, ok, reason: result.reason ?? (ok ? null : "resultado_o_medicion_invalida"),
      elapsedMs: Math.round(performance.now() - start), usage: result.usage ?? null, measurement: result.measurement ?? null,
      ...(row.provider === "cloudflare" && result.usage && result.usage.neurons == null ? { estimatedNeurons: cloudflareEstimate(result.usage) } : {}) });
    if (!ok) break;
  }
  return { scope: "sintetico", calls, reservedTokens: reserved, completed: measures.length === connectivityCases.length && measures.every(row => row.ok), measures };
}
