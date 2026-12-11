import { LlmFailure, readChatPlan, tokenBudget } from "../../application/assistant/llm/providerWire.js";

// La dirección y ruta no provienen de una consulta, publicación ni URL de configuración.
export class LocalChatAdapter {
  external = false;
  kind = "local";
  #endpoint;
  #fetch;

  constructor({ port, settings, engine, fetchImpl = globalThis.fetch }) {
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Puerto local de inferencia inválido.");
    this.#endpoint = `http://127.0.0.1:${port}/v1/chat/completions`;
    this.#fetch = fetchImpl;
    this.settings = settings;
    this.engine = engine;
  }

  constraints(count, paired = false) {
    if (!Number.isInteger(count) || count < 1 || count > 6) throw new LlmFailure("referencia_invalida");
    const quoted = value => JSON.stringify(JSON.stringify(value));
    const choices = values => values.map(quoted).join(" | ");
    // F1 es la fuente principal certificada. Los demás terminales se generan solo a partir del número de fuentes.
    const grammar = [
      'root ::= ' + JSON.stringify('{"enfoque":') + ' enfoque ' + JSON.stringify(',"referencias":["F1"') +
        (paired ? ' ' + JSON.stringify(',"F2"') : count > 1 ? ' ("," referencia)?' : '') + ' "]}"',
      'enfoque ::= ' + choices(["directo", "resumen", "pasos"]),
      ...(count > 1 && !paired ? ['referencia ::= ' + choices(Array.from({ length: count - 1 }, (_, i) => "F" + (i + 2)))] : []),
    ].join("\n");
    return { grammar };
  }

  async generate(packet, signal, level = 2, onSend) {
    const { model, maxInputTokens, maxOutputTokens } = this.settings;
    const constraint = this.constraints(packet.fragments.length, packet.paired);
    if (tokenBudget(packet.messages, constraint) > maxInputTokens) throw new LlmFailure("presupuesto_contexto");
    if (level !== 2 && (level !== 3 || !this.settings.reasoning)) throw new LlmFailure("razonamiento_no_habilitado");
    signal.throwIfAborted();
    const request = deadline => this.#request({ model, messages: packet.messages, ...constraint,
      max_tokens: maxOutputTokens, temperature: 0, stream: false, cache_prompt: false,
      chat_template_kwargs: { enable_thinking: level === 3 } }, deadline, onSend);
    return this.engine ? this.engine.use(request, signal) : request(signal);
  }

  async #request(body, signal, onSend) {
    try {
      signal.throwIfAborted();
      onSend?.();
      const response = await this.#fetch(this.#endpoint, {
        method: "POST", redirect: "error", signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new LlmFailure(response.status === 429 ? "cuota_proveedor" : "no_disponible");
      }
      return await readChatPlan(response, { expectedModel: body.model });
    } catch (error) {
      if (signal.aborted) throw new LlmFailure("timeout");
      throw error instanceof LlmFailure ? error : new LlmFailure("no_disponible");
    }
  }
}
