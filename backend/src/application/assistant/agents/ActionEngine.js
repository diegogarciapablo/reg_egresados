import { randomUUID } from "node:crypto";
import { AppError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { scopes } from "../policy.js";

const writeTool = "banner.create_draft";
const blocked = new ForbiddenError("La operación no está autorizada para tu sesión.");

export class ActionEngine {
  constructor({ tools, store, saveDraft, writers = {}, enabled }) {
    this.tools = tools;
    this.store = store;
    this.writers = new Map(Object.entries({
      [writeTool]: {
        matches: row => row.base_version === 0 && row.resource === row.args?.id,
        save: async (row, execution) => {
          const saved = await saveDraft(row.args, execution);
          return { id: saved.id, version: saved.version,
            route: "/admin.html?entity=banners&draft=" + encodeURIComponent(saved.id) };
        },
      },
      ...writers,
    }));
    this.enabled = enabled;
    this.running = 0;
  }

  authorize(id, context) {
    const tool = this.tools.get(id);
    const { principal, scope, isCurrent } = context;
    if (!this.enabled || !tool || tool.level > 2 || !scopes.includes(scope) || !tool.scopes.includes(scope)
        || (scope !== "publico" && !(principal?.active && isCurrent()))
        || (scope === "admin" && principal.role !== "admin")
        || (scope === "graduados" && principal.role !== "graduate")
        || (tool.roles && !tool.roles.includes(principal?.role))
        || (tool.level === 2 && (!this.writers.has(id) || !context.binding || !tool.confirmation))) throw blocked;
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
    try { return await task(); }
    finally { this.running--; }
  }

  async execute(id, input, context, { agent, allowed }) {
    return this.bounded(async () => {
      const ledger = { steps: 0, deadline: Math.min(performance.now() + 4000, context.workflowDeadline ?? Infinity) };
      const started = performance.now();
      const resource = context.reissue ? context.reissue.resource : "farol-ai-" + randomUUID();
      const call = async (identifier, value, parents = []) => {
        if (++ledger.steps > 5 || parents.length >= 2 || parents.includes(identifier)
            || performance.now() >= ledger.deadline || !allowed.includes(identifier)) throw blocked;
        const tool = this.authorize(identifier, context);
        if (parents.length && tool.level >= 2) throw blocked;
        const parsed = tool.input.safeParse(value);
        if (!parsed.success) throw new AppError("Los argumentos de la herramienta no son válidos.");
        const timer = AbortSignal.timeout(Math.min(tool.timeoutMs, Math.max(1, Math.ceil(ledger.deadline - performance.now()))));
        timer.throwIfAborted();
        const reissue = context.reissue;
        const result = tool.output.parse(reissue && !parents.length && context.workClient && context.workflow && tool.confirmation
          ? reissue.result : await tool.run(parsed.data, { ...context, resource, signal: timer,
            previous: ids => this.store.lastCompleted(context.principal.id, context.binding, ids),
            invoke: async (next, args) => (await call(next, args, [...parents, identifier])).result }));
        timer.throwIfAborted();
        this.authorize(identifier, context);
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
      const authorize = row => {
        if (row.scope && row.scope !== context.scope) throw blocked;
        return this.authorize(toolId(row), context);
      };
      try {
        if (!context.principal?.active || !context.binding || !context.isCurrent()) throw blocked;
        const prepared = await lock(async (row, client) => {
          if (!row) throw new NotFoundError("Confirmación no disponible para esta sesión.");
          attempted = row;
          authorize(row);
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
          authorize(row);
          if (row.status === "pending") await this.store.start(client, id, event("ejecutando", row));
          return { status: "executing" };
        });
        if (prepared.status !== "executing") return prepared;
        return await lock(async (row, client) => {
          authorize(row);
          if (row.status === "completed") return row.result;
          if (row.status === "failed") return { status: "failed" };
          const writer = this.writers.get(toolId(row));
          if (row.expired || row.status !== "executing" || !writer?.matches(row)) throw blocked;
          let saved;
          try {
            saved = await writer.save(row, {
              user: context.user, operationId: id,
              isCurrent: () => context.isCurrent() && Date.parse(row.expires_at) > Date.now(),
            }, client);
          } catch (error) {
            if (!error.statusCode || error.statusCode >= 500) throw error;
            await this.store.finish(client, id, "failed", null, event(error.statusCode === 403 ? "denegada" : "fallida", row, auditCode(error)));
            return { status: "failed" };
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

function auditCode(error) {
  const codes = { 400: "INVALID_INPUT", 401: "NO_SESSION", 403: "DENIED", 404: "NOT_FOUND", 409: "CONFLICT", 429: "LIMIT" };
  return codes[error.statusCode] ?? (error.name === "TimeoutError" ? "TIMEOUT" : "UNAVAILABLE");
}
