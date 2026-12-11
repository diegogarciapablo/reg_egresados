import { LlmFailure } from "../llm/providerWire.js";
import { awaitAbortable } from "../../../shared/awaitAbortable.js";

export function runVoice(slot, operation, timeoutMs, signal) {
  return withTimeout(async childSignal => {
    if (slot.busy) throw new LlmFailure("voz_ocupada");
    slot.busy = true;
    try {
      try {
        await slot.beforeVoice?.();
      } catch (error) {
        if (error instanceof LlmFailure && error.code === "voz_ocupada") throw error;
        throw new LlmFailure("voz_indisponible");
      }
      childSignal.throwIfAborted();
      return await operation(childSignal);
    } finally {
      // The process adapters settle after close, even if the caller has already timed out.
      slot.busy = false;
    }
  }, timeoutMs, "voz_tiempo_agotado", signal);
}

export async function withTimeout(operation, ms, code, signal) {
  if (signal?.aborted) throw new LlmFailure("voz_cancelada");
  const controller = new AbortController();
  const cancel = () => controller.abort(new LlmFailure("voz_cancelada"));
  const timer = setTimeout(() => controller.abort(new LlmFailure(code)), ms);
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    return await awaitAbortable(() => operation(controller.signal), controller.signal);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
