const prefix = "red-alumni.assistant.";
const scopes = ["publico", "graduados", "admin"];
const ttl = 20 * 60 * 1000;
export const maxTurns = 12;

function access(operation) {
  try { return operation(sessionStorage); } catch { return null; }
}

export function clearHistory(scope) {
  access(storage => storage.removeItem(prefix + scope));
}

export function bindHistory(identity) {
  const value = identity ?? "visitante";
  access(storage => {
    if (storage.getItem(prefix + "identity") === value) return;
    for (const scope of scopes) storage.removeItem(prefix + scope);
    storage.setItem(prefix + "identity", value);
  });
}

export function restoreHistory(context) {
  return access(storage => {
    const raw = storage.getItem(prefix + context.ambito);
    if (!raw || raw.length > 160_000) return [];
    const record = JSON.parse(raw);
    if (record.identity !== context.identidad || record.until <= Date.now() || !Array.isArray(record.turns)) {
      storage.removeItem(prefix + context.ambito);
      return [];
    }
    return record.turns.slice(-maxTurns).filter(item => item && typeof item.answer?.texto === "string")
      .map(item => ({ question: item.suggestion || "Consulta anterior", followUp: item.suggestion,
        suggestion: item.suggestion, answer: item.answer }));
  }) ?? [];
}

export function saveHistory(context, turns) {
  const safe = turns.slice(-maxTurns).map(({ suggestion, answer }) => ({
    suggestion: suggestion?.slice(0, 180),
    answer: {
      texto: answer.texto, aclaracion: answer.aclaracion, estado: answer.estado,
      modoRespuesta: answer.modoRespuesta, informacionInsuficiente: answer.informacionInsuficiente,
      fuentes: answer.fuentes, enlaces: answer.enlaces, pasos: answer.pasos, tutorial: answer.tutorial,
    },
  }));
  access(storage => storage.setItem(prefix + context.ambito, JSON.stringify({
    identity: context.identidad, until: Math.min(Date.now() + ttl, context.expiracion ?? Infinity), turns: safe,
  })));
}
