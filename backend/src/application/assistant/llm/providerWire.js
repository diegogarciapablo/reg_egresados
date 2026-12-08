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

export function tokenBudget(messages) {
  return Buffer.byteLength(JSON.stringify({ messages, response_format: groqResponseFormat }), "utf8") + 96;
}
