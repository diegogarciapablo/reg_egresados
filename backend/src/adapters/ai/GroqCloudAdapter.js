import { groqModels, groqResponseFormat, LlmFailure, tokenBudget } from "../../application/assistant/llm/providerWire.js";
import { isApprovedExternalPacket } from "../../application/assistant/llm/egress.js";

const endpoint = "https://api.groq.com/openai/v1/chat/completions";
const maxResponseBytes = 32768;

function retryAfter(value) {
  if (!value) return 30000;
  const ms = /^\d+(?:\.\d+)?$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.min(86400000, Math.max(1000, ms)) : 30000;
}

async function responseJson(response) {
  if (!response.body) throw new LlmFailure("respuesta_invalida");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxResponseBytes) throw new LlmFailure("respuesta_invalida");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new LlmFailure("respuesta_invalida");
  }
}

export class GroqCloudAdapter {
  #apiKey;
  #fetch;

  constructor({ apiKey, settings, fetchImpl = globalThis.fetch }) {
    this.#apiKey = apiKey;
    this.#fetch = fetchImpl;
    this.settings = settings;
    this.external = true;
  }

  async generate(packet, signal) {
    if (!isApprovedExternalPacket(packet)) throw new LlmFailure("egreso_no_autorizado");
    const { model, maxInputTokens, maxOutputTokens, temperature } = this.settings;
    if (!this.#apiKey || !groqModels.includes(model)) throw new LlmFailure("modelo_no_disponible");
    if (tokenBudget(packet.messages) > maxInputTokens) throw new LlmFailure("presupuesto_contexto");
    let response;
    try {
      response = await this.#fetch(endpoint, {
        method: "POST", redirect: "error", signal,
        headers: { "content-type": "application/json", authorization: "Bearer " + this.#apiKey },
        body: JSON.stringify({
          model, messages: packet.messages, temperature, max_completion_tokens: maxOutputTokens,
          service_tier: "on_demand", response_format: groqResponseFormat, stream: false,
          ...(model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
        }),
      });
    } catch {
      throw new LlmFailure(signal.aborted ? "timeout" : "red", { retryable: !signal.aborted });
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      if (response.status === 429) throw new LlmFailure("cuota_proveedor", { retryAfterMs: retryAfter(response.headers.get("retry-after")) });
      if (response.status === 401) throw new LlmFailure("autenticacion_proveedor");
      if (response.status === 403) throw new LlmFailure("acceso_proveedor");
      if (response.status === 404) throw new LlmFailure("modelo_no_disponible");
      if (response.status === 400) throw new LlmFailure("solicitud_proveedor_invalida");
      throw new LlmFailure("error_proveedor", { retryable: [502, 503, 504].includes(response.status) });
    }
    const data = await responseJson(response);
    const choice = data.choices?.[0];
    if (choice?.finish_reason !== "stop" || choice.message?.tool_calls?.length ||
        typeof choice.message?.content !== "string") throw new LlmFailure("respuesta_invalida");
    try {
      return { plan: JSON.parse(choice.message.content), usage: data.usage ?? null };
    } catch {
      throw new LlmFailure("respuesta_invalida");
    }
  }
}
