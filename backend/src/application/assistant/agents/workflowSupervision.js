import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { containsSensitiveValue, hasInstructionInjection } from "../text.js";
import { reportProgress } from "../progressEvents.js";

const reviewStates = new Set(["verificado", "parcial", "requiere_correccion", "bloqueado", "no_verificable"]);
const bytes = value => Buffer.byteLength(JSON.stringify(value) ?? "");
const fail = (task, state, reason) => Object.assign(task, { state, reason });

export function validateSupervision(manifest, steps, agents) {
  const config = manifest.supervision;
  if (!config) return;
  const valid = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
  if (typeof config.version !== "string" || !/^[a-z0-9.-]{1,30}$/.test(config.version)
      || typeof config.objective !== "function" || !valid(config.retries, 0, 2) || !valid(config.maxCalls, 1, 12)
      || !valid(config.depth, 1, 5) || !valid(manifest.maxMs, 1, 10000) || !valid(manifest.maxContextBytes, 1, 24576)) {
    throw new Error("Política de supervisión inválida.");
  }
  const reviewed = new Set();
  const seen = new Map();
  for (const step of steps) {
    const depth = 1 + Math.max(0, ...step.after.map(id => seen.get(id).depth));
    if (!valid(step.calls ?? 1, 1, 5) || depth > config.depth || typeof step.project !== "function"
        || step.after.some(id => seen.get(id).confirmation)) throw new Error("Dependencia o presupuesto de tarea inválido.");
    if (step.fallback) {
      const { agent, tool } = step.fallback;
      if (step.confirmation || !Object.hasOwn(agents, agent) || !agents[agent].scopes.includes(manifest.scope)
          || !agents[agent].tools.includes(tool)) throw new Error("Alternativa de tarea no autorizada.");
    }
    if (step.reviewOf) {
      const target = seen.get(step.reviewOf);
      if (!step.after.includes(step.reviewOf) || target.agent === step.agent || target.reviewOf || step.confirmation
          || reviewed.has(step.reviewOf)) throw new Error("Revisión de tarea inválida.");
      reviewed.add(step.reviewOf);
    }
    seen.set(step.id, { ...step, depth });
  }
}

export function supervisedMemory(manifest, steps, topic) {
  verifyData(topic, manifest.maxContextBytes);
  const verdict = manifest.supervision.objective(topic);
  if (verdict !== true) throw new AppError(verdict === "imposible" ? "El objetivo excede las capacidades del plan."
    : "Aclara el objetivo antes de iniciar el plan.", 422);
  const context = manifest.maxContextBytes - bytes({ topic });
  if (context < 0) throw new AppError("La solicitud excede el contexto del flujo.", 429);
  return { version: manifest.supervision.version, budget: { calls: manifest.supervision.maxCalls, context,
    ms: manifest.maxMs, retries: manifest.supervision.retries }, tasks: steps.map(step => ({ id: step.id, agent: step.agent,
    after: step.after, ...(step.reviewOf ? { reviewOf: step.reviewOf } : {}), state: "pendiente", attempts: 0 })) };
}

function verifyData(value, ceiling) {
  const encoded = JSON.stringify(value);
  if (typeof encoded !== "string" || Buffer.byteLength(encoded) > ceiling) throw new AppError("Resultado fuera de presupuesto.", 429);
  if (!z.json().safeParse(value).success || containsSensitiveValue(encoded)) throw new AppError("Resultado fuera de contrato.", 422);
  const pending = [value];
  while (pending.length) {
    const entry = pending.pop();
    if (typeof entry === "string" && (hasInstructionInjection(entry) || containsSensitiveValue(entry))) {
      throw new ForbiddenError("Resultado no confiable.");
    }
    if (entry && typeof entry === "object") for (const [key, value] of Object.entries(entry)) {
      if (/^(password|secret|api[_ -]?key|token|credential|credencial|contrasena)$/i.test(key)) {
        throw new ForbiddenError("El plan no admite credenciales.");
      }
      pending.push(value);
    }
  }
}

function blockedDependencies(plan) {
  for (const task of plan.tasks) {
    if (task.state !== "pendiente") continue;
    if (task.after.some(id => plan.tasks.some(other => other.id === id
      && !["pendiente", "ejecutando", "verificado"].includes(other.state)))) fail(task, "bloqueado", "dependencia");
  }
}

function failedTasks(tasks) {
  return tasks.filter(task => !["verificado", "requiere_aprobacion_humana", "pendiente", "ejecutando"].includes(task.state)).map(task => task.id);
}

export function supervisedProgress(memory, row) {
  const plan = memory.supervision;
  const tasks = plan.tasks.map(task => {
    let { state, reason } = task;
    if (row.closed && ["pendiente", "ejecutando"].includes(state)) ({ state, reason } = { state: "cancelado", reason: "cancelacion" });
    if (state === "requiere_aprobacion_humana") {
      const id = memory.steps.find(entry => entry.id === task.id)?.action.confirmation?.id;
      const operation = row.operations.find(item => item.confirmation === id);
      if (operation?.state === "completed") state = "verificado";
      if (["expired", "failed", "cancelled"].includes(operation?.state)) ({ state, reason } = { state: "bloqueado", reason: "confirmacion" });
    }
    return { id: task.id, agent: task.agent, after: task.after, ...(task.reviewOf ? { reviewOf: task.reviewOf } : {}),
      state, attempts: task.attempts, ...(reason ? { reason } : {}) };
  });
  const ms = plan.lease ? Math.max(0, Math.min(plan.budget.ms, plan.lease.until - Date.now())) : plan.budget.ms;
  return { budget: { ...plan.budget, ms }, tasks };
}

export async function runSupervised(engine, id, definition, context) {
  const { steps, manifest } = definition;
  const { store } = engine;
  const token = randomUUID();
  const controller = new AbortController();
  const upstream = [context.requestSignal, context.decisionBudget?.signal, controller.signal].filter(Boolean);
  const save = async (task, client, phase = "preparando") => {
    if (!await store.checkpointWorkflow(client, task, phase, failedTasks(task.memory.supervision.tasks))) {
      throw new ForbiddenError("La tarea perdió vigencia.");
    }
  };
  const current = async () => context.isCurrent() && (!context.authorizeActor || await context.authorizeActor()) && context.isCurrent();
  if (!await current()) throw new ForbiddenError("La sesión perdió vigencia.");
  if (engine.activeSupervised.size >= 2 && !engine.activeSupervised.has(id)) throw new AppError("Hay planes en curso.", 429);
  if (engine.activeSupervised.has(id)) return engine.status(id, context);
  engine.activeSupervised.set(id, controller);

  const lock = (work, onClosed) => store.withTask(id, context, async (task, client) => {
    const plan = task?.memory?.supervision;
    if (!plan || task.manifest !== manifest.id) throw new NotFoundError("La tarea supervisada ya no está disponible.");
    if (plan.version !== manifest.supervision.version) throw new AppError("Cambió el contrato del plan.", 409);
    if (!context.isCurrent()) return null;
    if (task.closed) return onClosed?.() ?? null;
    return work(task, client, plan);
  });
  let started;
  try {
    const lease = await lock(async (task, client, plan) => {
      if (plan.lease) {
        if (plan.lease.until > Date.now()) return null;
        for (const item of plan.tasks) {
          if (item.state === "ejecutando") fail(item, "no_verificable", "interrupcion");
          if (item.state === "pendiente") fail(item, "bloqueado", "plazo");
        }
        plan.budget.ms = 0;
        delete plan.lease;
        task.memory.revision++;
        await save(task, client, "fallido");
        return null;
      }
      if (!plan.tasks.some(item => item.state === "pendiente")) return null;
      started = performance.now();
      plan.lease = { token, until: Date.now() + plan.budget.ms };
      await save(task, client);
      return plan.budget.ms;
    });
    if (lease === null) return engine.status(id, context);
    const deadline = Math.min(started + lease, context.decisionBudget?.deadline ?? Infinity);
    const signal = AbortSignal.any([...upstream, AbortSignal.timeout(Math.max(1, Math.ceil(deadline - performance.now())))]);
    let pause = false;
    while (!pause) {
      const valid = await current();
      const batch = await lock(async (task, client, plan) => {
        if (plan.lease?.token !== token) return null;
        blockedDependencies(plan);
        const pending = plan.tasks.filter(item => item.state === "pendiente");
        const eligible = pending.filter(item => item.after.every(id => plan.tasks.find(other => other.id === id).state === "verificado")).slice(0, 2);
        const sensitive = eligible.find(item => steps.find(step => step.id === item.id).confirmation);
        const ready = sensitive ? [sensitive] : eligible;
        if (signal.aborted || !valid) {
          for (const item of pending) fail(item, valid && signal.reason?.name === "AbortError" ? "cancelado" : "bloqueado",
            !valid ? "revocacion" : signal.reason?.name === "TimeoutError" ? "plazo" : "cancelacion");
          await save(task, client);
          return null;
        }
        if (!ready.length) {
          await save(task, client);
          return null;
        }
        const completed = Object.fromEntries(task.memory.steps.map(({ id, action }) => [id, action]));
        const claims = [];
        for (const item of ready) {
          const step = steps.find(step => step.id === item.id);
          const calls = step.calls ?? 1;
          const selection = item.attempts ? step.fallback : step;
          let input, size;
          try {
            input = step.input({ topic: task.memory.topic, style: task.memory.style }, completed);
            size = bytes(input);
            verifyData(input, manifest.maxContextBytes);
          } catch {
            fail(item, "no_verificable", "entrada");
            continue;
          }
          if (calls > plan.budget.calls || size > plan.budget.context) {
            fail(item, "bloqueado", "presupuesto");
            continue;
          }
          plan.budget.calls -= calls;
          plan.budget.context -= size;
          item.attempts++;
          fail(item, "ejecutando", null);
          claims.push({ step, selection, input, calls, ceiling: plan.budget.context });
        }
        await save(task, client);
        return claims;
      });
      if (batch === null) break;
      if (batch.length) context.onProgress?.("plan", "ejecutando", id);
      const reviewEvent = state => {
        reportProgress(event => engine.log(event), { event: "assistant_institutional_review", scope: context.scope, state });
        context.onProgress?.("revision", state, id);
      };
      const reviews = batch.filter(({ step }) => step.reviewOf);
      reviews.forEach(() => reviewEvent("ejecutando"));

      const outcomes = await Promise.allSettled(batch.map(async claim => {
        const { step, selection, input, ceiling } = claim;
        let calls = claim.calls;
        const tool = engine.authorizeTool(selection.tool, context);
        if (Boolean(tool.confirmation) !== Boolean(step.confirmation) || (step.fallback && tool.level !== 0)) {
          throw new ForbiddenError("Herramienta incompatible con el plan.");
        }
        let result;
        const action = await engine.propose(selection.tool, input, { ...context, workflow: id, workflowDeadline: deadline,
          requestSignal: signal, decisionBudget: { ...context.decisionBudget, signal, deadline,
            takeStep: () => !signal.aborted && calls-- > 0 && (context.decisionBudget?.takeStep() ?? true) },
          workflowReadOnly: Boolean(step.fallback), validateResult: (value, { root }) => {
            verifyData(value, ceiling);
            if (!root) return;
            result = step.project(value);
            verifyData(result, ceiling);
            if (step.reviewOf && !reviewStates.has(result?.state)) throw new AppError("Revisión fuera de contrato.", 422);
          },
          authorizeActor: async () => Boolean(await current()),
        }, selection.agent);
        const confirmation = action.confirmation && { id: action.confirmation.id, expires: action.confirmation.expires,
          version: action.confirmation.version };
        return { agent: action.agent, tool: action.tool, result, ...(confirmation ? { confirmation } : {}) };
      }));
      const stillValid = await current();
      const saved = await lock(async (task, client, plan) => {
        if (plan.lease?.token !== token) return null;
        for (const [index, { step }] of batch.entries()) {
          const item = plan.tasks.find(item => item.id === step.id);
          const outcome = outcomes[index];
          if (!stillValid || (signal.aborted && signal.reason?.name !== "TimeoutError")) fail(item, stillValid && signal.reason?.name === "AbortError" ? "cancelado" : "bloqueado",
            !stillValid ? "revocacion" : signal.reason?.name === "TimeoutError" ? "plazo" : "cancelacion");
          else if (outcome.status === "rejected") {
            const error = outcome.reason;
            if (step.fallback && item.attempts === 1 && plan.budget.retries > 0
                && error?.code === "temporario") {
              plan.budget.retries--;
              fail(item, "pendiente", "alternativa");
            } else fail(item, error?.statusCode === 403 || error?.statusCode === 429 ? "bloqueado" : "no_verificable",
              error?.statusCode === 403 ? "autorizacion_o_contenido" : error?.statusCode === 429 ? "presupuesto"
                : error?.name === "TimeoutError" ? "plazo" : "resultado");
          } else {
            const { value } = outcome;
            const size = bytes(value);
            if (size > plan.budget.context && !value.confirmation) fail(item, "bloqueado", "presupuesto");
            else {
              const receiptOnly = size > plan.budget.context;
              plan.budget.context = Math.max(0, plan.budget.context - size);
              const action = receiptOnly ? { agent: value.agent, tool: value.tool,
                confirmation: { id: value.confirmation.id, expires: value.confirmation.expires } } : value;
              task.memory.steps.push({ id: step.id, action });
              fail(item, value.confirmation ? "requiere_aprobacion_humana" : "verificado", null);
              if (step.reviewOf) {
                const review = plan.tasks.find(other => other.id === step.reviewOf);
                const reason = value.result.state === "verificado" ? null : "revision";
                fail(review, value.result.state, reason);
                fail(item, value.result.state, reason);
              }
              pause ||= Boolean(step.checkpoint);
            }
          }
        }
        await save(task, client);
        return reviews.map(({ step }) => plan.tasks.find(item => item.id === step.id).state);
      }, () => reviews.map(() => "cancelado"));
      if (!saved) break;
      for (const state of saved) reviewEvent(state);
    }
    await lock(async (task, client, plan) => {
      if (plan.lease?.token !== token) return;
      delete plan.lease;
      task.memory.revision++;
      plan.budget.ms = Math.max(0, plan.budget.ms - Math.ceil(performance.now() - started));
      blockedDependencies(plan);
      const unfinished = plan.tasks.some(item => item.state === "pendiente");
      await save(task, client, unfinished ? "preparando" : task.memory.steps.length ? "preparado" : "fallido");
    });
    if (!await current()) throw new ForbiddenError("La sesión perdió vigencia.");
    return engine.status(id, context);
  } finally { engine.activeSupervised.delete(id); }
}
