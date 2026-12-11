import { appendFileSync, closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";
import { GroqCloudAdapter } from "../../backend/src/adapters/ai/GroqCloudAdapter.js";
import { authorizeScenarioPacket, scenarioApproval } from "../../backend/src/application/assistant/llm/egress.js";
import { scenarioCorpus } from "../../backend/src/application/assistant/llm/syntheticPhase31.js";
import { groqModels, LlmFailure } from "../../backend/src/application/assistant/llm/providerWire.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const maxRequests = 60;
const maxTokens = 60000;
const maxOutputTokens = 200;
const firstModel = groqModels[0];
const allowedApproaches = ["directo", "resumen", "pasos"];

function formatExample(scenario, plan) {
  const text = plan.referencias.map(ref => scenario.fragments[Number(ref.slice(1)) - 1]);
  if (plan.enfoque === "pasos" && text.length > 1) return text.map((line, index) => (index + 1) + ". " + line).join("\n");
  return text.join(" ");
}

function expectedPlan(turn) {
  return { enfoque: turn.focus, referencias: turn.expected.map(id => "F" + id) };
}

function checkedPlan(plan, fragments) {
  if (!plan || Array.isArray(plan) || Object.keys(plan).length !== 2 ||
      !allowedApproaches.includes(plan.enfoque) || !Array.isArray(plan.referencias) ||
      plan.referencias.length < 1 || plan.referencias.length > 3 ||
      new Set(plan.referencias).size !== plan.referencias.length ||
      plan.referencias.some(ref => typeof ref !== "string" || !/^F[1-3]$/.test(ref) ||
        !fragments[Number(ref.slice(1)) - 1])) {
    throw new LlmFailure("respuesta_invalida");
  }
  return plan;
}

function usageOf(value) {
  const input = value?.prompt_tokens;
  const output = value?.completion_tokens;
  if (![input, output].every(amount => Number.isSafeInteger(amount) && amount >= 0 && amount <= maxTokens)) return null;
  return { entrada: input, salida: output };
}

const safeCodes = new Set([
  "presupuesto_agotado", "autenticacion_proveedor", "acceso_proveedor", "modelo_no_disponible",
  "solicitud_proveedor_invalida", "cuota_proveedor", "timeout", "red", "error_proveedor",
  "respuesta_invalida", "configuracion_invalida", "ensayo_ocupado", "registro_invalido",
]);
const reasonOf = error => safeCodes.has(error?.code) ? error.code : "error_proveedor";

function authorization(scenario, turnIndex) {
  return authorizeScenarioPacket({ scenarioId: scenario.id, turnIndex, approval: scenarioApproval, freePlanConfirmed: true });
}

function settings(model) {
  return { model, maxInputTokens: 2300, maxOutputTokens, temperature: 0.2 };
}

const turnId = (scenario, turnIndex) => `${scenario.id}.${turnIndex + 1}`;

function selectTurns(ids) {
  const eligible = new Set(scenarioCorpus.flatMap(scenario => scenario.turns.flatMap((turn, index) =>
    turn.local ? [] : [turnId(scenario, index)])));
  const selected = new Set(ids);
  if (selected.size !== ids.length || ids.some(id => !eligible.has(id))) throw new LlmFailure("configuracion_invalida");
  return selected;
}

async function evaluate({ model, transport, real, selectedTurns = new Set() }) {
  const results = [];
  for (const scenario of scenarioCorpus) {
    for (const [turnIndex, turn] of scenario.turns.entries()) {
      if (selectedTurns.size && !selectedTurns.has(turnId(scenario, turnIndex))) continue;
      const baseline = expectedPlan(turn);
      const data = {
        escenario: scenario.id, capacidad: scenario.capability, turno: turnIndex + 1, consulta: turn.question,
        evidencia: baseline.referencias, motor: "documental", texto: formatExample(scenario, baseline),
        formato: null, referenciasCorrectas: null, enfoqueCorrecto: null, latenciaMs: null, uso: null,
      };
      results.push(data);
      if (turn.local) continue;
      const packet = authorization(scenario, turnIndex);
      try {
        const result = await transport(packet, scenario, turn);
        const plan = checkedPlan(result.plan, scenario.fragments);
        data.motor = real ? "groq_real" : "simulado";
        data.formato = true;
        data.referenciasCorrectas = JSON.stringify(plan.referencias) === JSON.stringify(baseline.referencias);
        data.enfoqueCorrecto = plan.enfoque === baseline.enfoque;
        data.enfoque = plan.enfoque;
        data.seleccion = plan.referencias;
        data.texto = formatExample(scenario, plan);
        data.uso = usageOf(result.usage);
        data.latenciaMs = +result.elapsed.toFixed(2);
      } catch (error) {
        data.motor = "documental_degradado";
        data.error = reasonOf(error);
        if (data.error === "respuesta_invalida") data.formato = false;
      }
    }
  }
  const generated = results.filter(turn => turn.motor === (real ? "groq_real" : "simulado"));
  const times = generated.map(turn => turn.latenciaMs).sort((a, b) => a - b);
  const total = field => generated.reduce((sum, turn) => sum + (turn.uso?.[field] ?? 0), 0);
  return {
    modelo: real ? model : null, resultados: results,
    resumen: {
      escenarios: new Set(results.map(turn => turn.escenario)).size, turnos: results.length,
      documentales: results.filter(turn => turn.motor === "documental").length,
      generados: generated.length,
      degradados: results.filter(turn => turn.motor === "documental_degradado").length,
      formatoValido: generated.filter(turn => turn.formato).length,
      referenciasCorrectas: generated.filter(turn => turn.referenciasCorrectas).length,
      enfoqueCorrecto: generated.filter(turn => turn.enfoqueCorrecto).length,
      usoDisponible: generated.filter(turn => turn.uso).length,
      entrada: total("entrada"), salida: total("salida"),
      p50Ms: times[Math.ceil(times.length * .5) - 1] ?? null,
      p95Ms: times[Math.ceil(times.length * .95) - 1] ?? null,
    },
  };
}

function fakeResponse(plan, usage) {
  return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(plan) } }], usage });
}

async function localEvaluation() {
  return evaluate({ model: firstModel, real: false, transport: async (packet, scenario, turn) => {
    const model = new GroqCloudAdapter({ apiKey: "prueba-no-real", settings: settings(firstModel),
      fetchImpl: async () => fakeResponse(expectedPlan(turn), {
        prompt_tokens: Math.ceil(packet.estimatedTokens / 3), completion_tokens: 18,
      }) });
    const start = performance.now();
    return { ...await model.generate(packet, AbortSignal.timeout(1800)), elapsed: performance.now() - start };
  } });
}

function safeLimit(value, maximum) {
  if (value === undefined || value === "") return maximum;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > maximum) throw new LlmFailure("configuracion_invalida");
  return Number(value);
}

function quotaHeader(headers, name) {
  const value = headers.get(`x-ratelimit-${name}`);
  return value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

// La reserva se escribe antes de cada llamada, incluso las de disponibilidad.
// El archivo guarda solo contadores y se mantiene entre ejecuciones.
export function openLedger(limits, workspace = root) {
  const directory = path.join(workspace, ".assistant-lab");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stat = lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new LlmFailure("registro_invalido");
  const lockPath = path.join(directory, "groq-phase31.lock");
  let lock;
  try { lock = openSync(lockPath, "wx", 0o600); } catch { throw new LlmFailure("ensayo_ocupado"); }
  const ledger = path.join(directory, "groq-phase31.ndjson");
  const cleanup = () => { closeSync(lock); unlinkSync(lockPath); };
  try {
    const stats = { solicitudes: 0, reservados: 0, entrada: 0, salida: 0 };
    if (existsSync(ledger)) {
      const logStat = lstatSync(ledger);
      if (!logStat.isFile() || logStat.isSymbolicLink() || logStat.size > 65536) throw new LlmFailure("registro_invalido");
      const text = readFileSync(ledger, "utf8");
      for (const line of text.split("\n").filter(Boolean)) {
        const row = JSON.parse(line);
        if (Object.keys(row).length !== 4 ||
            !["solicitudes", "reservados", "entrada", "salida"].every(key =>
              Number.isSafeInteger(row[key]) && row[key] >= 0 && row[key] <= maxTokens) ||
            row.solicitudes > 1 || (row.solicitudes === 0 && row.reservados !== 0)) {
          throw new LlmFailure("registro_invalido");
        }
        for (const key of Object.keys(stats)) stats[key] += row[key];
      }
    }
    function append(row) {
      const fd = openSync(ledger, "a", 0o600);
      try { appendFileSync(fd, JSON.stringify(row) + "\n"); fsyncSync(fd); }
      finally { closeSync(fd); }
      for (const key of Object.keys(stats)) stats[key] += row[key];
    }
    return {
      stats,
      reserve(tokens) {
        if (stats.solicitudes >= limits.requests ||
            Math.max(stats.reservados, stats.entrada + stats.salida) + tokens > limits.tokens) {
          throw new LlmFailure("presupuesto_agotado");
        }
        append({ solicitudes: 1, reservados: tokens, entrada: 0, salida: 0 });
      },
      record(rawUsage) {
        const usage = usageOf(rawUsage);
        if (usage) append({ solicitudes: 0, reservados: 0, ...usage });
      },
      close: cleanup,
    };
  } catch (error) {
    cleanup();
    throw error;
  }
}

async function realEvaluation(env, selectedTurns) {
  const key = env.ASSISTANT_LLM_API_KEY?.trim();
  if (!key) return { estado: "pendiente_clave", solicitudes: 0 };
  if (env.ASSISTANT_LLM_FREE_PLAN_CONFIRMED !== "true" ||
      env.ASSISTANT_LLM_APPROVED_SUITE !== scenarioApproval) return { estado: "pendiente_plan_o_muestra", solicitudes: 0 };

  const rpm = safeLimit(env.ASSISTANT_LAB_RPM ?? "10", 30);
  const tpm = safeLimit(env.ASSISTANT_LAB_TPM ?? "8000", 8000);
  const ledger = openLedger({ requests: safeLimit(env.ASSISTANT_LAB_MAX_REQUESTS, maxRequests),
    tokens: safeLimit(env.ASSISTANT_LAB_MAX_TOKENS, maxTokens) });
  let blocked;
  let lastStarted = 0;
  let recent = [];
  const quotas = {};
  const fetchWithQuota = bucket => async (url, options) => {
    const response = await fetch(url, options);
    quotas[bucket] = {
      requestsPerDay: quotaHeader(response.headers, "limit-requests"),
      requestsRemaining: quotaHeader(response.headers, "remaining-requests"),
      tokensPerMinute: quotaHeader(response.headers, "limit-tokens"),
      tokensRemaining: quotaHeader(response.headers, "remaining-tokens"),
      at: Date.now(),
    };
    return response;
  };
  const startRequest = async (tokens, bucket) => {
    if (blocked) throw new LlmFailure(blocked);
    const quota = quotas[bucket];
    const tokenLimit = Math.min(tpm, quota?.tokensPerMinute ?? tpm);
    if (quota?.requestsRemaining === 0 || tokens > tokenLimit) throw new LlmFailure("cuota_proveedor");
    await sleep(Math.max(0, Math.ceil(60000 / rpm) - (Date.now() - lastStarted)));
    if (quota?.tokensRemaining != null && tokens > quota.tokensRemaining) {
      await sleep(Math.max(0, quota.at + 60000 - Date.now()));
    }
    while (true) {
      recent = recent.filter(item => Date.now() - item.at < 60000);
      if (tokens + recent.reduce((sum, item) => sum + item.tokens, 0) <= tokenLimit) break;
      await sleep(Math.max(1, recent[0].at + 60000 - Date.now()));
    }
    ledger.reserve(tokens);
    lastStarted = Date.now();
    recent.push({ at: lastStarted, tokens });
  };

  try {
    await startRequest(0, "modelos");
    const response = await fetchWithQuota("modelos")("https://api.groq.com/openai/v1/models", {
      headers: { authorization: "Bearer " + key }, redirect: "error", signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return { estado: response.status === 401 ? "autenticacion_proveedor" : response.status === 403
        ? "acceso_proveedor" : response.status === 429 ? "cuota_proveedor" : "error_proveedor", consumo: ledger.stats };
    }
    const metadata = await response.json();
    if (!Array.isArray(metadata.data)) return { estado: "respuesta_invalida", consumo: ledger.stats };
    const accountModels = metadata.data.filter(entry => entry?.active !== false &&
      typeof entry?.id === "string" && /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/.test(entry.id)).map(entry => entry.id).sort();
    const available = groqModels.filter(model => accountModels.includes(model));
    const selected = available.some(model => model.startsWith("openai/gpt-oss-")) ? available.slice(0, 2) : [];
    const comparisons = [];
    for (const model of selected) {
      const adapter = new GroqCloudAdapter({ apiKey: key, settings: settings(model), fetchImpl: fetchWithQuota(model) });
      comparisons.push(await evaluate({ model, real: true, selectedTurns, transport: async packet => {
        for (let attempt = 0; attempt < 2; attempt++) {
          await startRequest(packet.securityInputBudget + maxOutputTokens, model);
          const start = performance.now();
          try {
            const out = await adapter.generate(packet, AbortSignal.timeout(6500));
            ledger.record(out.usage);
            return { ...out, elapsed: performance.now() - start };
          } catch (error) {
            const reason = reasonOf(error);
            if (["autenticacion_proveedor", "acceso_proveedor", "cuota_proveedor"].includes(reason)) blocked = reason;
            if (blocked || !error.retryable || attempt !== 0) throw error;
          }
        }
      } }));
    }
    const reportedLimits = Object.fromEntries(selected.filter(model => quotas[model]).map(model => [model,
      { solicitudesPorDia: quotas[model].requestsPerDay, tokensPorMinuto: quotas[model].tokensPerMinute }]));
    return { estado: selected.length ? "evaluacion_ejecutada" : "sin_modelo_disponible",
      catalogoCuenta: accountModels, modelosDisponibles: available, limitesReportados: reportedLimits,
      muestra: scenarioApproval, comparaciones: comparisons, consumo: ledger.stats };
  } catch (error) {
    return { estado: reasonOf(error), consumo: ledger.stats };
  } finally {
    ledger.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? "--local";
  if (mode === "--inspect") {
    console.log(JSON.stringify({ aprobacion: scenarioApproval, muestra: scenarioCorpus }));
  } else if (mode === "--local") {
    console.log(JSON.stringify({ estado: "simulado_sin_red", ...await localEvaluation() }));
  } else if (mode === "--real") {
    try {
      const file = path.join(root, ".env");
      const local = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
      const selectedTurns = selectTurns(process.argv.slice(3));
      console.log(JSON.stringify(await realEvaluation({ ...local, ...process.env }, selectedTurns)));
    } catch (error) {
      console.log(JSON.stringify({ estado: reasonOf(error) }));
      process.exitCode = 1;
    }
  } else {
    console.error("Usa --inspect, --local o --real [Sxx.turno ...].");
    process.exitCode = 1;
  }
}
