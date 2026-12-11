export function reportProgress(log, event) {
  try {
    log(event);
  } catch {
    // The observational sink must not interrupt a request or a saved workflow.
  }
}

const states = {
  documentacion: new Set(["consultando", "recuperada", "sin_evidencia", "plazo", "cancelado", "error"]),
  plan: new Set(["ejecutando"]),
  revision: new Set(["ejecutando", "pendiente", "verificado", "parcial", "requiere_correccion", "bloqueado",
    "no_verificable", "cancelado"]),
  consulta: new Set(["completada", "cancelado", "error"]),
};

export function turnProgressStore() {
  const turns = new Map();
  const key = (owner, id) => JSON.stringify([owner.scope, owner.principal.id, owner.binding, id]);
  const prune = () => {
    const now = Date.now();
    for (const [id, entry] of turns) if (entry.expires <= now) turns.delete(id);
  };
  return {
    begin(owner, id) {
      prune();
      const turn = key(owner, id);
      if (turns.has(turn)) return null;
      if (turns.size >= 64) {
        const completed = [...turns].find(([, item]) => item.expires !== Infinity);
        if (!completed) return null;
        turns.delete(completed[0]);
      }
      const events = [];
      const entry = { expires: Infinity, events };
      const add = (type, state, workflow) => {
        if (!Object.hasOwn(states, type) || !states[type].has(state) || entry.expires !== Infinity || events.length >= 31) return;
        events.push({ sequence: events.length + 1, type, state, ...(["plan", "revision"].includes(type) && workflow ? { workflow } : {}) });
      };
      turns.set(turn, entry);
      return {
        add,
        finish(state) {
          if (entry.expires !== Infinity || !states.consulta.has(state)) return;
          events.push({ sequence: events.length + 1, type: "consulta", state });
          entry.expires = Date.now() + 30000;
        },
      };
    },
    get(owner, id) {
      prune();
      const entry = turns.get(key(owner, id));
      return entry ? { events: entry.events, done: entry.expires !== Infinity } : null;
    },
  };
}
