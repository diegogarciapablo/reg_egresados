import { createHash, randomUUID } from "node:crypto";
import { AppError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { containsSensitiveValue, normalize, plainText } from "../text.js";
import { runSupervised, supervisedMemory, supervisedProgress, validateSupervision } from "./workflowSupervision.js";

const prepareEvent = { id: "evento", agent: "institutional", tool: "institutional.prepare_event", after: [],
  input: ({ topic }) => ({ topic }) };
const prepareMessage = { id: "comunicado", agent: "institutional", tool: "institutional.create_authorized_draft", after: ["evento"],
  confirmation: true, input: (_, state) => ({ ...state.evento.result.fields, category: "notification" }) };
const plan = (id, title, steps) => Object.freeze({
  id, title, scope: "admin", roles: ["admin"], maxSteps: 5, maxMs: 10000,
  inputs: ["topic"], failure: "Conservar éxitos y omitir pasos que dependan de un fallo.", steps,
});

const campaignParts = ["banner", "certificado", "comunicado"];
export const workflowManifests = Object.freeze([
  plan("campana-taller", "Campaña de taller", [
    prepareEvent,
    { id: "banner", agent: "design", tool: "banner.create_draft", after: ["evento"], confirmation: true,
      input: ({ style }, state) => ({ topic: state.evento.result.fields.topic, style, placeholders: true }) },
    { id: "certificado", agent: "certificate", tool: "certificate.create_template_draft", after: ["evento"], confirmation: true,
      input: ({ style }, state) => ({ topic: state.evento.result.fields.topic, orientation: "horizontal", style }) },
    prepareMessage,
    { id: "revision", agent: "review", tool: "review.check_campaign", after: ["evento", ...campaignParts],
      input: (_, state) => ({ topic: state.evento.result.fields.topic,
        titles: [state.banner.result.title.join(" "), state.certificado.result.name, state.comunicado.result.title],
        missing: state.evento.result.missing }) },
  ]),
  plan("comunicado-evento", "Comunicado de evento", [prepareEvent, prepareMessage]),
  plan("diseno-banner", "Diseño de banner", [{ id: "banner", agent: "design", tool: "banner.create_draft", after: [],
    confirmation: true, input: ({ bannerArgs }) => bannerArgs }]),
  plan("diseno-certificado", "Diseño de certificado", [{ id: "certificado", agent: "certificate", tool: "certificate.create_template_draft", after: [],
    confirmation: true, input: ({ topic, style }) => ({ topic, style }) }]),
]);

export function publicWorkflowManifest(manifest) {
  const { steps, ...data } = manifest;
  return { ...data, steps: steps.map(({ input, ...step }) => step) };
}

export function orderedSteps(manifest, agents) {
  const nodes = new Map(manifest.steps.map(step => [step.id, step]));
  if (nodes.size !== manifest.steps.length || !nodes.size || nodes.size > manifest.maxSteps || manifest.maxSteps > 5) {
    throw new Error("Límite de pasos o identificadores inválidos.");
  }
  if (manifest.maxContextBytes !== undefined && (!Number.isSafeInteger(manifest.maxContextBytes)
      || manifest.maxContextBytes < 1 || manifest.maxContextBytes > 24576)) throw new Error("Límite de contexto inválido.");
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();
  const visit = id => {
    if (visited.has(id)) return;
    const node = nodes.get(id);
    const agent = node && Object.hasOwn(agents, node.agent) ? agents[node.agent] : null;
    if (!node || visiting.has(id) || !agent?.tools.includes(node.tool)
        || !agent.scopes.includes(manifest.scope)) throw new Error("Dependencia cíclica, inexistente o no autorizada.");
    visiting.add(id);
    for (const dependency of node.after) visit(dependency);
    visiting.delete(id);
    visited.add(id);
    ordered.push(node);
  };
  for (const id of nodes.keys()) visit(id);
  validateSupervision(manifest, ordered, agents);
  return ordered;
}

export function workflowStatus(row) {
  const states = row.operations.map(operation => operation.state);
  const total = states.filter(status => status === "completed").length;
  const incomplete = row.failed_steps.length || states.some(state => ["expired", "failed", "cancelled"].includes(state));
  if (row.phase === "preparando") {
    if (row.closed) return "cancelado";
    if (row.created_at && Date.now() - Date.parse(row.created_at) > 15000) return "fallido";
    return states.length ? "preparando" : "pendiente";
  }
  if (states.includes("executing")) return "ejecutando";
  if (row.paused) return "pausado";
  if (states.includes("pending")) return "esperando_confirmacion";
  if (total) return incomplete ? "parcialmente_completado" : "completado";
  if (row.closed) return "cancelado";
  if (row.phase === "fallido" || row.failed_steps.length || states.some(state => ["failed", "expired"].includes(state))) return "fallido";
  if (states.length && states.every(state => state === "cancelled")) return "cancelado";
  return row.missing ? "esperando_informacion" : "completado";
}

export function projectWorkflow(row) {
  const { memory, ...summary } = row;
  if (memory?.supervision) {
    const progress = supervisedProgress(memory, row);
    const states = progress.tasks.map(task => task.state);
    const lease = memory.supervision.lease;
    const phase = row.closed || (!memory.steps.length && states.includes("cancelado")) ? "cancelado"
      : lease && states.some(state => ["pendiente", "ejecutando"].includes(state)) ? progress.budget.ms ? "ejecutando" : "interrumpido"
        : states.includes("pendiente") ? "pausado" : states.includes("requiere_aprobacion_humana") ? "esperando_confirmacion"
        : states.every(state => state === "verificado") ? "completado"
          : memory.steps.length ? "parcialmente_completado" : "fallido";
    const operations = row.operations.map(({ confirmation, tool, state }) => ({ confirmation, tool, state }));
    return { ...summary, operations, status: phase, title: memory.title, topic: memory.topic, steps: memory.steps, revision: memory.revision, progress };
  }
  return { ...summary, status: workflowStatus(row), ...(memory ? { title: memory.title, topic: memory.topic,
    missingFields: memory.missingFields, steps: memory.steps, revision: memory.revision } : {}) };
}

export class WorkflowEngine {
  constructor({ store, agents, propose, authorizeTool, manifests = workflowManifests, log = () => {} }) {
    this.store = store;
    this.propose = propose;
    this.authorizeTool = authorizeTool;
    this.log = log;
    this.activeSupervised = new Map();
    this.manifests = new Map(manifests.map(manifest => [manifest.id, { manifest, steps: orderedSteps(manifest, agents) }]));
  }

  authorize(context) {
    if (context.scope !== "admin" || context.principal?.role !== "admin" || !context.principal.active
        || !context.binding || !context.isCurrent()) throw new ForbiddenError("El flujo requiere una sesión administrativa de Farol.");
  }

  async prepare(id, topic, context, style = "cinematic", bannerArgs) {
    this.authorize(context);
    const definition = this.manifests.get(id);
    if (!definition) throw new NotFoundError("Flujo no registrado.");
    if (definition.manifest.scope !== context.scope || (definition.manifest.roles && !definition.manifest.roles.includes(context.principal.role))) {
      throw new ForbiddenError("El perfil no tiene acceso a este flujo.");
    }
    if (context.decisionBudget && definition.steps.length > context.decisionBudget.remainingSteps()) {
      throw Object.assign(new AppError("El flujo supera el número de pasos disponible. Solicita una operación más breve.", 429),
        { code: "presupuesto_pasos" });
    }
    if (typeof topic !== "string" || topic.length > 100 || containsSensitiveValue(topic) || !plainText(topic).trim()) {
      throw new AppError("Indica un tema sin datos personales.");
    }
    topic = plainText(topic).trim();
    const supervision = definition.manifest.supervision && supervisedMemory(definition.manifest, definition.steps, topic);
    if (supervision && ((context.authorizeActor && !await context.authorizeActor()) || !context.isCurrent())) {
      throw new ForbiddenError("La sesión perdió vigencia.");
    }
    let remainingBytes = definition.manifest.maxContextBytes;
    const account = value => {
      if (remainingBytes === undefined) return true;
      const size = Buffer.byteLength(JSON.stringify(value) ?? "");
      if (size > remainingBytes) return false;
      remainingBytes -= size;
      return true;
    };
    if (!supervision && !account({ topic, style, bannerArgs })) throw new AppError("La solicitud excede el contexto del flujo.", 429);
    const run = randomUUID();
    const objective = [id, normalize(topic), style, bannerArgs?.eventDate, bannerArgs?.placeholders];
    if (supervision) objective.push(supervision.version);
    const key = createHash("sha256").update(JSON.stringify(objective)).digest("hex");
    const memory = { title: definition.manifest.title, topic, module: context.module ?? "gestion", missingFields: [],
      style, revision: 1, certificateStyle: style, steps: [], ...(supervision ? { supervision } : bannerArgs ? { bannerArgs } : {}) };
    const current = await this.store.startWorkflow(run, context, id, key, memory);
    if (current === null) throw new AppError("Pausa o cancela una tarea antes de abrir otra.", 429);
    if (current && current !== run) return this.status(current, context);
    if (supervision) return runSupervised(this, run, definition, context);
    context.onProgress?.("plan", "ejecutando", run);
    const completed = Object.create(null);
    const failed = [];
    const started = performance.now();
    const pending = [...definition.steps];
    const finished = new Set();
    while (pending.length) {
      const ready = pending.filter(step => step.after.every(id => finished.has(id))).slice(0, 2);
      for (const step of ready) pending.splice(pending.indexOf(step), 1);
      const results = await Promise.allSettled(ready.map(async step => {
        if (performance.now() - started > definition.manifest.maxMs || step.after.some(item => !completed[item]) || !context.isCurrent()
            || context.requestSignal?.aborted || context.decisionBudget?.signal?.aborted) {
          throw new Error("Dependencia incompleta.");
        }
        const input = step.input({ topic, style, bannerArgs }, completed);
        if (!account(input)) throw new AppError("Se agotó el contexto del flujo.", 429);
        const review = state => { if (step.agent === "review") context.onProgress?.("revision", state, run); };
        review("ejecutando");
        try {
          const result = await this.propose(step.tool, input,
            { ...context, workflow: run, workflowDeadline: started + definition.manifest.maxMs }, step.agent);
          if (Boolean(result.confirmation) !== Boolean(step.confirmation)) throw new Error("Confirmación incompatible.");
          review(result.result?.consistent === false ? "parcial" : "verificado");
          return result;
        } catch (error) {
          review(context.requestSignal?.aborted ? "cancelado" : "no_verificable");
          throw error;
        }
      }));
      for (const [index, step] of ready.entries()) {
        const result = results[index];
        finished.add(step.id);
        if (result.status === "fulfilled" && account(result.value)) completed[step.id] = result.value;
        else failed.push(step.id);
      }
    }
    const missing = completed.evento?.result.missing ?? [];
    memory.missingFields = missing;
    memory.steps = definition.steps.flatMap(step => completed[step.id] ? [{ id: step.id, action: completed[step.id] }] : []);
    await this.store.finishWorkflow(run, missing.length, failed, memory.steps.length ? "preparado" : "fallido", memory);
    return { ...memory, ...(await this.status(run, context)) };
  }

  async list(context) {
    this.authorize(context);
    const rows = await this.store.workflows({ actor: context.principal.id, binding: context.binding });
    return rows.filter(row => row.memory).map(row => ({ id: row.id, topic: row.memory.topic, title: row.memory.title,
      status: projectWorkflow(row).status, revision: row.memory.revision, closed: row.closed }));
  }

  async revise(id, changes, context) {
    this.authorize(context);
    const resume = await this.store.withTask(id, context, async (task, client) => {
      if (!task?.memory) throw new NotFoundError("La memoria de esta tarea ya no está disponible.");
      if (task.closed || (task.paused && changes.command !== "resume")) throw new AppError("Reanuda una tarea activa antes de editar.", 409);
      const memory = task.memory;
      if (changes.revision !== memory.revision) throw new AppError("La tarea cambió. Abre la revisión vigente.", 409);
      if (memory.supervision) {
        const definition = this.manifests.get(task.manifest);
        if (changes.command !== "resume" || !definition?.manifest.supervision) throw new AppError("Operación no admitida por este plan.", 409);
        return definition;
      }
      if (["pause", "resume"].includes(changes.command)) task.paused = changes.command === "pause";
      else {
        const stepId = { banner: "banner", layout: "banner", certificate: "certificado", brief: "comunicado", renew: changes.step }[changes.command];
        const step = memory.steps.find(item => item.id === stepId);
        const previous = step?.action.confirmation?.id;
        const renew = changes.command === "renew";
        if (!previous || !await this.store.replaceTaskStep(client, id, previous, context, renew)) {
          throw new AppError("El paso ya se guardó o está en ejecución. Usa su editor para revisarlo.", 409);
        }
        const owner = this.manifests.get(task.manifest).steps.find(item => item.id === stepId);
        const event = memory.steps.find(item => item.id === "evento")?.action;
        if (changes.command === "banner") memory.style = changes.style;
        if (changes.command === "layout") memory.variant = "fondo_titulo";
        if (changes.command === "certificate") memory.certificateStyle = memory.style;
        if (changes.command === "brief") memory.brief = true;
        const args = {
          banner: { ...(memory.bannerArgs ?? { placeholders: true }), topic: memory.topic, style: memory.style,
            ...(memory.variant ? { variant: memory.variant } : {}) },
          certificado: { topic: memory.topic, style: memory.certificateStyle, orientation: "horizontal" },
          comunicado: { ...event?.result.fields, category: "notification", ...(memory.brief ? { message: `Próximamente · ${memory.topic}.` } : {}) },
        }[stepId];
        const reissue = renew ? { resource: step.action.confirmation.resource, result: step.action.result } : undefined;
        step.action = await this.propose(owner.tool, args, { ...context, workflow: id, workClient: client, reissue }, owner.agent);
      }
      memory.revision++;
      await this.store.updateTask(client, task);
      await this.store.audit({ actor: context.principal.id, scope: context.scope, workflow: id, agent: "orchestrator",
        tool: ["pause", "resume"].includes(changes.command) ? "workflow." + changes.command : "workflow.revise",
        status: "completada", decision: "permitir" }, client);
    });
    if (resume) return runSupervised(this, id, resume, context);
    return this.status(id, context);
  }

  async status(id, context) {
    this.authorize(context);
    const [row] = await this.store.workflows({ id, actor: context.principal.id, binding: context.binding });
    if (!row) throw new NotFoundError("Flujo no disponible para esta sesión.");
    if (row.memory?.supervision && ((context.authorizeActor && !await context.authorizeActor()) || !context.isCurrent())) {
      throw new ForbiddenError("La sesión perdió vigencia.");
    }
    return projectWorkflow(row);
  }

  async stylePanel(id, context) {
    this.authorize(context);
    const [row] = await this.store.workflows({ id, actor: context.principal.id, binding: context.binding });
    if (!row?.memory || row.closed || row.paused) throw new AppError("La tarea debe estar disponible y activa.", 409);
    return { topic: row.memory.topic, style: row.memory.style };
  }

  async cancel(id, context) {
    this.authorize(context);
    if (!await this.store.cancelWorkflow(id, context.principal.id, context.binding)) throw new NotFoundError("Flujo no disponible.");
    this.activeSupervised.get(id)?.abort();
    return this.status(id, context);
  }
}

export function reviewCampaign({ topic, titles, missing }) {
  return { consistent: titles.every(title => normalize(title).includes(normalize(topic))), missing,
    reviewed: titles.length, warning: "Las fechas y el enlace pendientes se deben completar antes de difundir." };
}
