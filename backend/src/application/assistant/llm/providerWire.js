// Contrato de transporte compartido por el servicio y la prueba aislada sin base de datos.
export const groqModels = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"];
export const defaultGroqModel = "openai/gpt-oss-120b";

export const groqResponseFormat = {
  type: "json_schema",
  json_schema: {
    name: "alumni_composicion", strict: true,
    schema: {
      type: "object", additionalProperties: false, required: ["enfoque", "referencias"],
      properties: {
        enfoque: { type: "string", enum: ["directo", "resumen", "pasos"] },
        referencias: { type: "array", items: { type: "string" } },
      },
    },
  },
};

export class LlmFailure extends Error {
  constructor(code, options = {}) {
    super(code);
    this.code = code;
    this.retryable = options.retryable ?? false;
    this.retryAfterMs = options.retryAfterMs ?? 0;
  }
}

export function contextSize(messages, constraint = { response_format: groqResponseFormat }) {
  const contextBytes = Buffer.byteLength(JSON.stringify({ messages, ...constraint }), "utf8");
  return { contextBytes, estimatedTokens: Math.ceil(contextBytes / 4), securityInputBudget: contextBytes + 96 };
}

export function tokenBudget(messages, constraint) {
  return contextSize(messages, constraint).securityInputBudget;
}

export async function readChatPlan(response, { limit = 32768, expectedModel } = {}) {
  if (!response.body) throw new LlmFailure("respuesta_invalida");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw new LlmFailure("respuesta_excesiva");
    chunks.push(chunk);
  }
  let usage;
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (expectedModel && data.model !== expectedModel) throw new LlmFailure("modelo_no_disponible");
    usage = data.usage;
    const choice = data.choices?.[0];
    if (data.choices?.length !== 1 || choice?.finish_reason !== "stop" || choice.message?.tool_calls?.length ||
        choice.message?.function_call || choice.message?.refusal || typeof choice.message?.content !== "string" ||
        Buffer.byteLength(choice.message.content) > 1024) throw new LlmFailure("respuesta_invalida");
    return { plan: JSON.parse(choice.message.content), usage: usage ?? null };
  } catch (error) {
    const failure = error instanceof LlmFailure ? error : new LlmFailure("respuesta_invalida");
    failure.usage = usage;
    throw failure;
  }
}
