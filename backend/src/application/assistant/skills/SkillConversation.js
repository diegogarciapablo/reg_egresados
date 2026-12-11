import { randomUUID } from "node:crypto";
import { assistantPhrase } from "../intentRouter.js";
import { containsSensitiveValue } from "../text.js";
import { inputIssues, skillContextLimit } from "./SkillConsumer.js";
import { conversationRecipes } from "./conversationRecipes.js";

const inputLimit = 6144;
const maxSteps = 4;
const ttl = 5 * 60_000;
const bytes = value => Buffer.byteLength(JSON.stringify(value));
const blockedIntent = new Set(["saludo", "fuera_alcance", "acceso_no_autorizado", "accion_no_autorizada", "navegacion", "tutorial"]);
const direct = /^(?:por favor )?(?:(?:me )?(?:puedes|podrias) |(?:quiero|necesito) )?(?:ejecutar?|comparar?|extrae(?:r)?|detectar?|generar?|calcular?|descompon(?:er)?|desglosar?|priorizar?|analizar?|sanear?|validar?|exportar?|mide|medir|buscar?|ordenar?|contrastar?|previsualizar?|simular?|comprueba|comprobar|neutralizar?|identificar?|revisar?|traduce|traducir|deduplicar?|agrupar?|enmascarar?|reduce|reducir|verificar?|preparar?|crear?|hazme)\b/;
const informational = /\b(?:como (?:puedo|se|hago|hacer)|que (?:es|significa)|en que consiste|para que sirve|instrucciones para|paso a paso)\b/;
const reserved = new Set(["__proto__", "constructor", "prototype"]);

function boundedInput(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const pending = [[value, 0]];
  let nodes = 0;
  while (pending.length) {
    const [node, depth] = pending.pop();
    if (++nodes > 640 || depth > 10) return false;
    if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (reserved.has(key) || key.length > 100) return false;
        pending.push([child, depth + 1]);
      }
    } else if (typeof node === "number" && !Number.isFinite(node)) return false;
  }
  return bytes(value) <= inputLimit;
}

async function beforeDeadline(operation, signal) {
  if (signal.aborted) return false;
  let expired;
  try {
    return await Promise.race([operation(), new Promise(resolve => {
      expired = () => resolve(false);
      signal.addEventListener("abort", expired, { once: true });
    })]);
  } finally { signal.removeEventListener("abort", expired); }
}

export class SkillConversation {
  constructor({ now = Date.now } = {}) {
    this.now = now;
    this.pending = new Map();
  }

  prune() {
    const now = this.now();
    for (const [id, value] of this.pending) if (value.expires <= now) this.pending.delete(id);
  }

  take(token, owner) {
    const saved = this.pending.get(token);
    if (!saved || saved.expires <= this.now() || saved.owner.binding !== owner.binding
        || saved.owner.scope !== owner.scope || saved.owner.actor !== owner.actor) return null;
    this.pending.delete(token);
    return saved;
  }

  store(owner, plan, input) {
    this.prune();
    if (this.pending.size >= 64 || [...this.pending.values()].filter(value => value.owner.binding === owner.binding).length >= 2) return null;
    const token = randomUUID();
    this.pending.set(token, { owner, plan, input, expires: this.now() + ttl });
    return token;
  }

  async respond({ scope, principal, query, classify, sensitive, module, screen, catalog, selector, consumer,
    continuation, data, policy, actionContext, authorizeActor, orchestrator, saveArtifact, run, build, requestSignal,
    limits, onSelection, onStep, onAbstention }) {
    const started = performance.now();
    const phrase = assistantPhrase(query);
    const recipeName = phrase.match(/^compon (?:el flujo de )?(.+)$/)?.[1];
    const explicit = Boolean(continuation || recipeName || data !== undefined || /^ejecutar?\b/.test(phrase));
    const isRequest = (recipeName || direct.test(phrase)) && !informational.test(phrase);
    if (!explicit && !isRequest) return null;
    let contextBytes = 0;
    let executed = 0;
    const steps = [];
    const reply = (status, text, detail = {}) => ({ estado: status === "denegada" ? "denegada" : "respondida",
      texto: text, modoRespuesta: "habilidad_local", fuentes: [], enlaces: [], habilidad: { estado: status, pasos: steps, ...detail,
        medicion: { contextoBytes: contextBytes, pasosEjecutados: executed, resultadosBytes: bytes(steps),
          latenciaMs: Number((performance.now() - started).toFixed(3)) }, build } });
    const denied = () => reply("denegada", "La capacidad solicitada no está disponible para esta sesión y ámbito.");
    const failed = () => reply(steps.some(step => step.estado === "ok") ? "parcial" : "fallida",
      steps.some(step => step.estado === "ok") ? "Se conservaron los resultados completados. El flujo se detuvo en el paso indicado."
        : "No fue posible completar la ejecución con los datos y permisos vigentes.");
    if (!policy || scope === "publico" || !actionContext?.binding || !actionContext.isCurrent?.()
        || principal?.id !== actionContext.principal?.id || actionContext.scope !== scope) return explicit ? denied() : null;
    const intent = classify();
    if (sensitive || (screen && !module) || blockedIntent.has(intent.intent)) return explicit ? denied() : null;
    if (data !== undefined && (!boundedInput(data) || containsSensitiveValue(JSON.stringify(data)))) {
      return reply("denegada", "Envía un objeto JSON dentro del límite y sin correos, credenciales ni códigos personales.");
    }
    const deadline = AbortSignal.timeout(4000);
    const signal = requestSignal ? AbortSignal.any([deadline, requestSignal]) : deadline;
    const owner = { binding: actionContext.binding, scope, actor: principal.id };
    let plan;
    let input;
    if (continuation) {
      if (!["continuar habilidad", "cancelar habilidad"].includes(phrase)) return denied();
      const saved = this.take(continuation, owner);
      if (!saved) return reply("denegada", "La solicitud pendiente venció o ya fue utilizada. Inicia una nueva solicitud.");
      if (phrase === "cancelar habilidad") return reply("cancelada", "Solicitud de habilidad cancelada.");
      ({ plan } = saved);
      input = { ...saved.input, ...data };
    } else {
      if (!isRequest) return explicit ? denied() : null;
      const publications = await beforeDeadline(() => policy.active(scope), signal);
      if (!publications || !actionContext.isCurrent()) return denied();
      const recipe = recipeName && scope === "admin" && conversationRecipes.get(recipeName);
      if (recipeName && !recipe) return denied();
      const selected = recipe ? recipe.steps.map(({ id }) => id)
        : selector.selectTrial(catalog.skills, intent, module, publications).map(({ id }) => id);
      if (!selected.length) return explicit ? denied() : null;
      if (!recipe && selected.length !== 1) {
        onSelection?.(selected);
        return reply("aclaracion", "Indica una sola operación o solicita un flujo compatible con «Compón».");
      }
      plan = { recipe: recipeName, query, parts: selected.map(id => ({ id, fingerprint: publications.get(id) })) };
      input = data ?? {};
    }
    if (!boundedInput(input) || containsSensitiveValue(JSON.stringify(input))) {
      return reply("denegada", "El conjunto de datos supera el límite permitido para esta solicitud.");
    }
    const recipe = plan.recipe && conversationRecipes.get(plan.recipe);
    const candidates = plan.parts.map(({ id }) => catalog.skills.selection.get(id));
    const permitted = async parts => {
      if (signal.aborted || !actionContext.isCurrent()) return false;
      const verdicts = await beforeDeadline(() => Promise.all([authorizeActor(), ...parts.map(({ id, fingerprint }) => fingerprint
        && policy.allowed(scope, id, fingerprint))]), signal);
      return Boolean(verdicts && verdicts.every(Boolean) && !signal.aborted && actionContext.isCurrent());
    };
    if (candidates.length > maxSteps || new Set(candidates).size !== candidates.length || candidates.some(candidate => !candidate
        || candidate.acceso !== scope || (module && !candidate.modulos.includes(module)) || !consumer.inputSchema(candidate))
        || !await permitted(plan.parts)) return denied();
    if (limits && candidates.length > limits.maxSteps) {
      onAbstention?.("presupuesto_pasos");
      return reply("fallida", "El flujo supera el número de pasos disponible. Solicita una operación más breve.");
    }

    const clarify = (fields, text) => {
      const token = this.store(owner, plan, input);
      return token ? reply("aclaracion", text, { continuacion: token, campos: fields })
        : reply("fallida", "Hay demasiadas solicitudes pendientes. Cancela una o espera a que expire.");
    };
    const schema = recipe?.input ?? consumer.inputSchema(candidates[0]);
    onSelection?.(candidates.map(({ id }) => id), Object.entries(schema.shape ?? {})
      .filter(([, field]) => !field.isOptional()).map(([name]) => name));
    const parsed = schema.safeParse(input);
    if (!parsed.success) return clarify(inputIssues(parsed.error.issues), "Completa o corrige los campos indicados en un objeto JSON.");
    const previous = new Map();
    const contextLimit = Math.min(skillContextLimit, limits?.contextBytes ?? skillContextLimit);
    let spent = 0;
    for (const [index, candidate] of candidates.entries()) {
      const part = plan.parts[index];
      const provenance = plan.parts.slice(0, index + 1);
      if (!await permitted(provenance)) {
        if (steps.length && !await permitted(provenance.slice(0, -1))) steps.length = 0;
        steps.push({ estado: "blocked", texto: "Cambió la autorización o el tiempo disponible para continuar." });
        return failed();
      }
      const step = recipe?.steps[index];
      if (spent >= contextLimit) {
        onAbstention?.("presupuesto_contexto");
        return failed();
      }
      let stepInput;
      try { stepInput = step ? step.input(parsed.data, previous) : parsed.data; }
      catch {
        steps.push({ id: part.id, estado: "blocked", texto: "Los datos del paso anterior no permiten continuar." });
        return failed();
      }
      if (containsSensitiveValue(JSON.stringify(stepInput))) return failed();
      if (onStep && !onStep()) {
        onAbstention?.(signal.aborted ? "tiempo_agotado" : "presupuesto_pasos");
        return failed();
      }
      let file;
      let packet = { contextBytes: 0, securityInputBudget: 0 };
      executed++;
      const result = await run(candidate, { intent: { ...intent, continuation: false }, query: plan.query,
        input: stepInput, signal, orchestrator, actionContext, publication: part.fingerprint,
        contextLimit: contextLimit - spent, onContext: size => { packet = size; },
        saveArtifact: async (artifact, description) => {
          if (await permitted(provenance)) file = await saveArtifact?.(artifact, description, provenance);
          return file;
        } });
      spent += packet.securityInputBudget;
      contextBytes += packet.contextBytes;
      if (!await permitted(provenance)) {
        if (steps.length && !await permitted(provenance.slice(0, -1))) steps.length = 0;
        steps.push({ estado: "blocked", texto: "Cambió la autorización o el tiempo disponible durante la ejecución." });
        return failed();
      }
      const output = step?.output && result.status === "ok" ? step.output.safeParse(result.data) : null;
      let status = result.status;
      let text = result.text;
      if (output && (!output.success || (step.accepts && !step.accepts(output.data)))) {
        status = "blocked";
        text = "Revisa el resultado de este paso antes de continuar.";
      }
      const item = { id: part.id, estado: status, texto: text, ...(file ? { archivo: file }
        : !step?.hideData && result.data !== null ? { datos: result.data } : {}) };
      if (bytes([...steps, item]) > skillContextLimit - 256) {
        steps.push({ estado: "blocked", texto: "El resultado supera el presupuesto disponible." });
        return failed();
      }
      if (!recipe && status === "needs_input") {
        const fields = Array.isArray(result.data) && result.data.every(field => typeof field === "string") ? result.data : [];
        return clarify(fields, text);
      }
      steps.push(item);
      if (status !== "ok") return failed();
      if (output) previous.set(part.id, output.data);
    }
    return reply("completada", "Ejecución completada.");
  }
}
