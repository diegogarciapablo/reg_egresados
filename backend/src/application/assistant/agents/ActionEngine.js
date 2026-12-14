import { randomUUID } from "node:crypto";
import { AppError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { awaitAbortable } from "../../../shared/awaitAbortable.js";
import { alumniActionScope } from "../policy.js";
import { portalSessionDigest } from "./actionPolicy.js";

const writeTool = "banner.create_draft";
const blocked = new ForbiddenError("La operación no está autorizada para tu sesión.");
const bannerResult = saved => ({ id: saved.id, version: saved.version,
  route: "/admin.html?entity=banners&draft=" + encodeURIComponent(saved.id) });

export class ActionEngine {
  constructor({ tools, store, saveDraft, reconcileDraft, writers = {}, enabled, allowsScope = alumniActionScope }) {
    this.tools = tools;
    this.store = store;
    this.writers = new Map(Object.entries({
      ...(saveDraft ? { [writeTool]: {
        matches: row => row.base_version === 0 && row.resource === row.args?.id,
        save: async (row, execution) => bannerResult(await saveDraft(row.args, execution)),
        ...(reconcileDraft && { reconcile: async (row, execution) => {
          const saved = await reconcileDraft(row.args, execution);
          return saved && bannerResult(saved);
        } }),
      } } : {}),
      ...writers,
    }));
    this.enabled = enabled;
    this.allowsScope = allowsScope;
    this.running = 0;
  }

  authorize(id, context) {
    const tool = this.tools.get(id);
    const { principal, scope, isCurrent } = context;
    if (!this.enabled || !tool || !Number.isInteger(tool.level) || tool.level < 0 || tool.level > 2
        || !this.allowsScope(scope, principal) || !tool.scopes.includes(scope)
        || (scope !== "publico" && !(principal?.active && isCurrent?.()))
        || (tool.roles && !tool.roles.includes(principal?.role))
        || (tool.level === 2 && !tool.confirmation)
        || (tool.confirmation && (!this.writers.has(id) || !principal?.active || !context.binding || !isCurrent?.()))) throw blocked;
    return tool;
  }

  definitions(context) {
    return [...this.tools].filter(([id]) => {
      try { this.authorize(id, context); return true; }
      catch { return false; }
    });
  }

  event(context, agent, id, status, confirmation = null, resource = null) {
    return {
      actor: context.principal?.id ?? null, scope: context.scope, agent,
      tool: this.tools.has(id) ? id : "operacion_restringida", status, confirmation, resource,
      decision: status === "denegada" ? "denegar" : "permitir",
      workflow: context.workflow,
    };
  }

  auditDenied(context, agent, id) {
    return this.store.audit(this.event(context, agent, id, "denegada"));
  }

  async bounded(task) {
    if (this.running >= 4) throw new AppError("Hay operaciones en curso. Intenta nuevamente.", 429);
    this.running++;
    let pending = 1;
    const release = () => { if (--pending === 0) this.running--; };
    const hold = async operation => {
      pending++;
      try { return await operation(); }
      finally { release(); }
    };
    try { return await task(hold); }
    finally { release(); }
  }

  async execute(id, input, context, { agent, allowed }) {
    return this.bounded(async hold => {
      const callerSignals = [context.decisionBudget?.signal, context.requestSignal].filter(Boolean);
      const parentSignal = callerSignals.length ? AbortSignal.any(callerSignals) : undefined;
      const ledger = { steps: 0, deadline: Math.min(performance.now() + 4000, context.workflowDeadline ?? Infinity,
        context.decisionBudget?.deadline ?? Infinity) };
      const started = performance.now();
      const resource = context.reissue ? context.reissue.resource : "farol-ai-" + (context.attachedBanner?.draft ?? randomUUID());
      const verifyActor = async () => {
        if (!await context.authorizeActor()) throw blocked;
      };
      const call = async (identifier, value, parents = [], inheritedSignal = parentSignal) => {
        inheritedSignal?.throwIfAborted();
        if (performance.now() >= ledger.deadline) throw deadlineError();
        if (++ledger.steps > 5 || parents.length >= 2 || parents.includes(identifier)
            || !allowed.includes(identifier)
            || context.decisionBudget?.reject || context.decisionBudget?.editorialOnly) throw blocked;
        const tool = this.authorize(identifier, context);
        if (context.workflowReadOnly && (tool.level !== 0 || tool.confirmation)) throw blocked;
        if (context.decisionBudget && !context.decisionBudget.takeStep()) {
          throw Object.assign(new AppError("La operación excede el límite disponible para esta solicitud.", 429), { code: "presupuesto_pasos" });
        }
        if (parents.length && tool.level >= 2) throw blocked;
        const parsed = tool.input.safeParse(value);
        if (!parsed.success) throw new AppError("Los argumentos de la herramienta no son válidos.");
        const deadline = Math.min(ledger.deadline, performance.now() + tool.timeoutMs);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(deadlineError()), Math.max(1, Math.ceil(deadline - performance.now()))).unref();
        const signal = inheritedSignal ? AbortSignal.any([controller.signal, inheritedSignal]) : controller.signal;
        const check = () => {
          if (!signal.aborted && performance.now() >= deadline) controller.abort(deadlineError());
          signal.throwIfAborted();
        };
        const reissue = context.reissue;
        let result;
        try {
          if (context.authorizeActor) await awaitAbortable(verifyActor, signal);
          check();
          const output = reissue && !parents.length && context.workClient && context.workflow && tool.confirmation
            ? reissue.result : await awaitAbortable(() => hold(() => tool.run(parsed.data, { ...context, resource, signal,
              previous: ids => { check(); return this.store.lastCompleted(context.principal.id, context.binding, ids); },
              invoke: async (next, args) => { check(); return (await call(next, args, [...parents, identifier], signal)).result; },
            })), signal);
          check();
          if (context.authorizeActor && (parents.length || tool.confirmation)) await awaitAbortable(verifyActor, signal);
          this.authorize(identifier, context);
          result = tool.output.parse(output);
          context.validateResult?.(result, { root: !parents.length });
          check();
        } finally {
          clearTimeout(timer);
          controller.abort();
        }
        if (!tool.confirmation) return { result };
        const token = randomUUID();
        const operation = tool.prepareConfirmation?.(result) ?? {
          resource, version: 0, args: result, before: "Sin registro", after: "Borrador inactivo",
          warning: "Revisa el diseño antes de guardarlo.",
        };
        const expires = await this.store.propose({ id: token, actor: context.principal.id, binding: context.binding,
          tool: identifier, resource: operation.resource, args: operation.args, version: operation.version },
        this.event(context, agent, identifier, "pendiente", token, operation.resource), context.workClient);
        if (!expires) throw new AppError("Hay demasiadas confirmaciones abiertas.", 429);
        return { result, confirmation: { id: token, expires, resource: operation.resource, version: operation.version, affected: 1,
          before: operation.before, after: operation.after, warning: operation.warning } };
      };
      try {
        const result = await call(id, input);
        if (!result.confirmation) await this.store.audit({ ...this.event(context, agent, id, "completada"),
          elapsed: Math.round(performance.now() - started) }, context.workClient);
        if (context.authorizeActor) await verifyActor();
        parentSignal?.throwIfAborted();
        this.authorize(id, context);
        return result;
      } catch (error) {
        const event = this.event(context, agent, id, error.statusCode === 403 ? "denegada" : "fallida");
        await this.store.audit({ ...event, elapsed: Math.round(performance.now() - started), errorCode: auditCode(error) }, context.workClient);
        throw error;
      }
    });
  }

  async settle(id, decision, context) {
    if (decision !== "confirm" && decision !== "cancel") throw new AppError("Confirmación inválida.");
    return this.bounded(async () => {
      let attempted = null;
      const toolId = row => row.tool ?? writeTool;
      const started = performance.now();
      const event = (status, row, errorCode) => ({ ...this.event({ ...context, workflow: row.workflow_id },
        row.agent ?? "design", toolId(row), status, id, row.resource), elapsed: Math.round(performance.now() - started), errorCode });
      const lock = fn => this.store.locked(id, context.principal.id, context.binding, fn);
      const authorize = async row => {
        if (!row || (row.scope && row.scope !== context.scope)
            || (context.authorizeActor && !await context.authorizeActor())) throw blocked;
        this.authorize(toolId(row), context);
      };
      try {
        if (!context.principal?.active || !context.binding || !context.isCurrent()) throw blocked;
        const prepared = await lock(async (row, client) => {
          if (!row) throw new NotFoundError("Confirmación no disponible para esta sesión.");
          attempted = row;
          await authorize(row);
          if (row.status === "completed" || row.status === "cancelled" || row.status === "failed") {
            return row.result ?? { status: row.status };
          }
          if (row.expired || row.status === "expired") {
            if (row.status !== "expired") await this.store.finish(client, id, "expired", null, event("vencida", row));
            return { status: "expired" };
          }
          if (decision === "confirm" && row.status === "pending" && (row.workflow_paused || row.workflow_closed)) {
            throw new AppError("Reanuda la tarea antes de confirmar.", 409);
          }
          if (decision === "cancel") {
            if (row.status === "executing") throw new AppError("La acción ya está en ejecución.", 409);
            await this.store.finish(client, id, "cancelled", null, event("cancelada", row));
            return { status: "cancelled" };
          }
          const claimed = row.status === "pending";
          if (claimed) await this.store.start(client, id, event("ejecutando", row));
          return { status: "executing", claimed };
        });
        if (prepared.status !== "executing") return prepared;
        return await lock(async (row, client) => {
          await authorize(row);
          if (row.status === "completed") return row.result;
          if (row.status === "failed") return { status: "failed" };
          const writer = this.writers.get(toolId(row));
          if (row.expired || Date.parse(row.expires_at) <= Date.now()
              || row.status !== "executing" || !writer?.matches(row)) throw blocked;
          const execution = {
            user: context.user, operationId: id, binding: context.binding,
            isCurrent: () => context.isCurrent() && Date.parse(row.expires_at) > Date.now(),
          };
          execution.isCurrent[portalSessionDigest] = context.portalSessionDigest;
          let saved;
          if (prepared.claimed) {
            if (row.workflow_closed || row.workflow_paused) throw new AppError("La tarea ya no admite esta confirmación.", 409);
            try {
              saved = await writer.save(row, execution, client);
            } catch (error) {
              if (!error.statusCode || error.statusCode >= 500) throw error;
              await this.store.finish(client, id, "failed", null, event(error.statusCode === 403 ? "denegada" : "fallida", row, auditCode(error)));
              return { status: "failed" };
            }
          } else {
            // Una confirmación ya iniciada solo puede completarse con evidencia del efecto anterior.
            saved = await writer.reconcile?.(row, execution, client);
            if (!saved) throw new AppError("El resultado de esta confirmación está pendiente de verificación.", 409);
          }
          const result = { status: "completed", ...saved };
          await this.store.finish(client, id, "completed", result, event("verificada", row));
          return result;
        });
      } catch (error) {
        const status = [403, 404].includes(error.statusCode) ? "denegada" : "fallida";
        await this.store.audit(attempted ? event(status, attempted, auditCode(error)) :
          { ...this.event(context, "orchestrator", null, status), errorCode: auditCode(error) });
        throw error;
      }
    });
  }
}

function deadlineError() {
  return Object.assign(new AppError("La herramienta excedió su plazo de ejecución.", 504), { name: "TimeoutError" });
}

function auditCode(error) {
  const codes = { 400: "INVALID_INPUT", 401: "NO_SESSION", 403: "DENIED", 404: "NOT_FOUND", 409: "CONFLICT", 429: "LIMIT" };
  if (error.name === "AbortError") return "CANCELLED";
  return codes[error.statusCode] ?? (error.name === "TimeoutError" ? "TIMEOUT" : "UNAVAILABLE");
}
