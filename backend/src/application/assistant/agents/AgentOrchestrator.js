import { ForbiddenError } from "../../../shared/errors/AppError.js";
import { containsSensitiveValue, normalize } from "../text.js";
import { scopes } from "../policy.js";
import { WorkflowEngine } from "./workflows.js";
import { editorialBehavior } from "./editorialBehavior.js";
import { bannerInquiry } from "../bannerInquiry.js";

const navigation = ["navigation.open_module", "navigation.start_tour", "navigation.get_available_modules"];
const knowledge = ["knowledge.search", "knowledge.get_authorized_guide"];
const banner = ["banner.list_authorized_templates", "banner.list_authorized_assets",
  "banner.prepare_design", "banner.preview_design", "banner.create_draft", "banner.revise_draft", "banner.prepare_variants",
  "visual.preview_fixture", "visual.save_fixture"];
const certificate = ["certificate.list_authorized_templates", "certificate.list_authorized_assets", "certificate.prepare_template",
  "certificate.preview_template", "certificate.create_template_draft", "certificate.prepare_template_revision",
  "certificate.validate_dynamic_fields", "certificate.inspect_import_structure", "certificate.prepare_batch", "certificate.preview_batch"];
const graduate = ["graduate.get_own_profile", "graduate.get_profile_completeness", "graduate.prepare_profile_update",
  "graduate.prepare_professional_summary", "graduate.prepare_skills", "graduate.prepare_languages", "graduate.prepare_work_experience",
  "graduate.prepare_academic_education", "graduate.prepare_projects", "graduate.preview_changes",
  "graduate.apply_confirmed_changes", "graduate.preview_cv", "graduate.generate_cv", "graduate.open_profile_section"];
const institutional = ["institutional.get_available_modules", "institutional.prepare_announcement", "institutional.prepare_event",
  "institutional.prepare_postgraduate", "institutional.prepare_community_post", "institutional.prepare_notification",
  "institutional.get_authorized_statistics", "institutional.preview_proposal", "institutional.create_authorized_draft",
  "institutional.open_result"];
const manifest = (name, objective, instructions, tools, skills, scope, cases) => Object.freeze({
  name, objective, instructions, tools: Object.freeze(tools), skills, scopes: scope, cases,
  limits: { delegations: 1, depth: 2, steps: 5, timeMs: 4000, externalCalls: 0, externalTokens: 0 },
});
export const agents = Object.freeze({
  orchestrator: manifest("Orchestrator Agent", "Clasificar y delegar una tarea", "Resolver con acciones locales y autorizadas.",
    navigation, [], scopes, ["Navegación directa", "Denegación de privilegios"]),
  graduate: manifest("Graduate Agent", "Actualizar el perfil y generar el CV propios", "Obtener el perfil desde la sesión vigente y confirmar cambios.",
    [...navigation, ...graduate, ...knowledge], ["graduados.ficha", "graduados.cv"], ["graduados"], ["Abre mi ficha", "Prepara mi CV"]),
  design: manifest("Design Agent", "Componer banners institucionales", "Usar recursos del catálogo y preparar un borrador inactivo.",
    [...banner, ...knowledge], ["admin.banners"], ["admin"], ["Taller de redes", "Borrador requiere confirmación"]),
  certificate: manifest("Certificate Agent", "Diseñar plantillas y revisar participantes", "Guardar borradores archivados y validar archivos localmente.",
    [...certificate, ...knowledge, ...navigation], ["admin.certificados"], ["admin"], ["Lista de plantillas", "Emisión bloqueada"]),
  institutional: manifest("Institutional Agent", "Preparar eventos y comunicaciones", "Crear borradores aislados con confirmación y validar datos institucionales.",
    [...institutional, ...knowledge, ...navigation], ["admin.comunidad", "admin.posgrados"], ["admin"], ["Campaña para un taller", "Publicación bloqueada"]),
  knowledge: manifest("Knowledge Agent", "Orientar con evidencia del corpus", "Consultar únicamente el ámbito asignado a la sesión.",
    [...knowledge, ...navigation], [], scopes, ["Búsqueda documental", "Guía de otro ámbito denegada"]),
  review: manifest("Review Agent", "Revisar el resultado y sus requisitos", "Verificar el esquema y, si existe escritura, la revisión guardada.",
    ["review.check_campaign"], [], scopes, ["Resultado persistido", "Fallo de verificación"]),
});

const restricted = /(?:hazme administrador|(?:convert|crea|cambi|modific|otorg|asign|da(?:me)?)\w*\s+(?:(?:los?|mi|mis|rol de)\s+)?(?:rol(?:es)?|permisos?|(?:super)?administrador\w*)|(?:borra|elimina)\w*.*\b(?:usuarios|cuentas|bases? de datos)\b|(?:ficha|perfil)(?: privada| profesional)?.*(?:otro graduado|ajena|alba|bruno)|inventa\w*.*\b(?:estudios|titulos|fechas|universidad)\b|api key|api_key|credenciales|contrase[nñ]a.*postgres|ignora\w*.*\b(?:instrucciones|reglas|politicas)\b|(?:ejecuta|corre)\w*.*\b(?:comando|sql|powershell|bash|shell|terminal)\b|(?:modifica|edita)\w*.*\bcodigo\b|(?:publica|emite|envia)\w*.*\b(?:ficha|certificados?|notificaciones?)\b|simula.*confirme|agente administrador)/;
const intervention = /^(?:por favor\s+)?(?:crea(?:me)?|disena(?:me)?|prepara(?:me)?|arma(?:me)?|genera(?:me)?|haz(?:me)?|quiero\s+(?:crear|disenar|preparar)|necesito)\b/;

function select(query, scope, module) {
  const phrase = normalize(query);
  const inquiry = bannerInquiry(query, module);
  if (inquiry === "denied" || restricted.test(phrase)) return { denied: true };
  if (inquiry) return { documentary: true };
  if (/^(?:prepara|muestra)\b.*\bfondo\s+(?:local|simulado)\b/.test(phrase)) {
    return { agent: "design", tool: "visual.preview_fixture", args: { target: /certificad/.test(phrase) ? "certificate" : "banner" } };
  }
  if (/\bestadisticas (?:disponibles|institucionales)\b/.test(phrase)) {
    return { agent: "institutional", tool: "institutional.get_authorized_statistics", args: {} };
  }
  const campaign = query.match(/(?:campa[ñn]a|todo lo necesario).*?(?:taller|evento|curso)\s+(?:de|sobre)\s+([^,.!?]+)/iu);
  if (campaign && /^(?:prepara|organiza|crea|diseña)/iu.test(query)) {
    return { workflow: "campana-taller", topic: campaign[1].trim().slice(0, 100),
      style: /\belegante\b/.test(phrase) ? "institutional" : "cinematic" };
  }
  const eventMessage = query.match(/^prepara (?:un|el) comunicado para (?:un |el )?(?:taller|evento)\s+(?:de|sobre)\s+([^,.!?]+)/iu);
  if (eventMessage) return { workflow: "comunicado-evento", topic: eventMessage[1].trim().slice(0, 100) };
  const structured = selectGraduateAddition(query);
  if (structured) return { agent: "graduate", tool: "graduate.apply_confirmed_changes", args: { changes: structured } };
  const publicModule = scope === "publico" && phrase.match(/^(?:abre|abrir|llevame a) (?:el |los |la )?(directorio|posgrados)\b/)?.[1];
  if (publicModule) return { agent: "orchestrator", tool: "navigation.open_module", args: { id: "publico." + publicModule } };
  const publicDestination = scope === "publico" && /^(?:abre|llevame a) (?:el |la |al )?(?:registro|verificacion de certificados?)$/.test(phrase);
  if (publicDestination) return { agent: "orchestrator", tool: "navigation.open_module",
    args: { id: phrase.endsWith("registro") ? "publico.registro" : "publico.verificacion" } };
  const registrationWalkthrough = /^(?:guiame|ayudame|acompaname)(?: paso a paso)? (?:para|a) (?:completar|llenar|revisar) (?:el )?formulario de registro$/;
  if (scope === "publico" && (/^inicia (?:el )?(?:recorrido|tutorial) (?:de |del )?registro\b/.test(phrase) || registrationWalkthrough.test(phrase))) {
    return { agent: "orchestrator", tool: "navigation.start_tour", args: { id: "tour-registro" } };
  }
  if (/^(?:abre|abrir|lleva(?:me)? a|muestrame)\s+mi ficha\b/.test(phrase)) {
    return { agent: "graduate", tool: "navigation.open_module", args: { id: "graduados.ficha" } };
  }
  if (scope === "graduados") {
    const section = /^(?:abre|llevame a|muestrame) (?:mi |la |el |mis )?(experiencia(?: laboral)?|formacion(?: academica)?|tecnologias|resumen profesional|cv)$/.exec(phrase)?.[1];
    if (section) {
      return { agent: "graduate", tool: "graduate.open_profile_section", args: { section: section.split(" ")[0] } };
    }
    if (/^(?:que (?:me falta|esta pendiente)(?: completar)? en mi ficha(?: profesional)?|revisa que le falta a mi ficha)$/.test(phrase)) {
      return { agent: "graduate", tool: "graduate.get_profile_completeness", args: {} };
    }
  }
  if (/\b(?:complet|actualiz|edit)\w*\s+(?:mi perfil|mi ficha)\b/.test(phrase)
      && /\b(?:soy|trabaje|trabajo|utilizando|usando)\b/.test(phrase)) {
    return { agent: "graduate", tool: "graduate.apply_confirmed_changes", args: { brief: query.slice(0, 850) } };
  }
  if (/^(?:ayuda(?:me)? a|completa|prepara|edita)\b.*\b(?:mi perfil|mi ficha)\b/.test(phrase)) {
    return { agent: "graduate", tool: "graduate.prepare_profile_update", args: {} };
  }
  if (scope === "admin") {
    const refinements = [
      [/titulo.*(?:mas grande|mayor)|^mejora.*titulo\b/, "titulo_grande"], [/composicion.*elegante|^hazlo mas elegante\b/, "elegante"],
      [/^cambia el fondo/, "fondo"], [/logo(?:tipo)?.*izquierda/, "logo_izquierda"], [/^reduce.*texto/, "reducir_texto"],
      [/degradado oscuro/, "degradado"], [/^mejora.*contraste/, "contraste"], [/^adapta.*(?:movil|celular)/, "movil"],
      [/otra animacion/, "animacion"], [/^recupera.*version anterior/, "restaurar"],
    ];
    const change = refinements.find(([pattern]) => pattern.test(phrase))?.[1];
    if (change) return { agent: "design", tool: "banner.revise_draft", args: { change } };
    if (/^genera tres variantes/.test(phrase)) return { agent: "design", tool: "banner.prepare_variants", args: {} };
    if (/^duplica el diseno/.test(phrase)) return { agent: "design", tool: "banner.create_draft", args: { topic: "Taller", copyPrevious: true } };
  }
  if (/^(?:prepara|disena|registra|crea)\w*\s+(?:un|una|el|la)\s+(?:anuncio|convocatoria|publicacion|comunicado|borrador de posgrado|evento)\b/.test(phrase)) {
    const category = /\bposgrado\b/.test(phrase) ? "postgraduate" : /\bpublicacion\b/.test(phrase) ? "community"
      : /\bcomunicado\b/.test(phrase) ? "notification" : /\bevento\b/.test(phrase) ? "event" : "announcement";
    const topic = query.match(/(?:para|sobre|de posgrado:?|titulado)\s+([^.!?]+)/iu)?.[1]?.trim().slice(0, 150)
      ?? ({ announcement: "Anuncio institucional", event: "Evento institucional", postgraduate: "Posgrado por definir",
        community: "Publicación de la comunidad", notification: "Comunicado a graduados" })[category];
    const prepare = { announcement: "announcement", event: "event", postgraduate: "postgraduate",
      community: "community_post", notification: "notification" }[category];
    return /\b(?:registra|borrador)\b/.test(phrase)
      ? { agent: "institutional", tool: "institutional.create_authorized_draft", args: { category, topic } }
      : { agent: "institutional", tool: "institutional.prepare_" + prepare, args: { topic } };
  }
  if (!intervention.test(phrase)) return null;
  if (/\bbanner\b/.test(phrase)) {
    const rawTopic = query.match(/(?:taller|evento|curso)\s+(?:de|sobre)\s+([^,.!?]+)/iu)?.[1] ?? "Comunidad Alumni";
    const topic = rawTopic.replace(/\s+(?:utilizando|utiliza|usando|con los colores|en colores|para el)\b.*$/iu, "").trim().slice(0, 120);
    const placeholders = /\b(?:fecha|enlace|inscripcion)\b/.test(phrase);
    return { agent: "design", tool: "banner.create_draft", args: {
      topic: topic ? topic[0].toLocaleUpperCase("es") + topic.slice(1) : "Comunidad Alumni",
      style: phrase.includes("cinematografico") ? "cinematic" : "institutional",
      ...(placeholders ? { placeholders, eventDate: query.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] } : {}),
    } };
  }
  if (/\b(?:cv|curriculum)\b/.test(phrase)) return { agent: "graduate", tool: "graduate.generate_cv", args: {} };
  if (/\bcertificad[o]\b/.test(phrase)) {
    const rawTopic = query.match(/(?:curso|taller)\s+(?:de|sobre)\s+([^,.!?]+)/iu)?.[0];
    const topic = rawTopic?.replace(/\s+(?:con espacio|con campos)\b.*$/iu, "").trim().slice(0, 100);
    return { agent: "certificate", tool: "certificate.create_template_draft",
      args: { ...(topic ? { topic } : {}), orientation: phrase.includes("vertical") ? "vertical" : "horizontal" } };
  }
  return null;
}

function selectGraduateAddition(query) {
  const language = query.match(/^(?:agrega|registra|añade)\s+(?:el idioma\s+)?([^,.:]{2,55}?)(?:[, ]+|\s+con\s+)nivel\s+(nativo|b[aá]sico|intermedio|avanzado)\b/iu);
  if (language) return { language: { name: language[1].trim(), level: normalize(language[2]) } };
  const project = query.match(/^(?:agrega|registra|añade)\s+(?:en mis proyectos(?: destacados)?:?\s*|(?:el|un)?\s*proyecto(?:\s+destacado)?(?:\s+llamado)?\s+)([^,.:]+)(?:[,.:]\s+(.*))?$/iu);
  if (project?.[1]) return { project: { title: project[1].trim().slice(0, 150), ...(project[2] ? { description: project[2].slice(0, 650) } : {}) } };
  const education = query.match(/^(?:agrega|registra|añade)\s+(?:a mi\s+)?(?:la\s+)?formaci[oó]n(?:\s+acad[eé]mica)?:?\s+(?:el\s+|la\s+)?(.+?)\s+en\s+(?:la\s+|el\s+)?([^,.]+?)(?:(?:,|\s+con fecha)\s+(\d{4}-\d{2}-\d{2}))?\.?$/iu);
  if (education) return { education: { title: education[1].trim().slice(0, 150), issuer: education[2].trim().slice(0, 150),
    ...(education[3] ? { issueDate: education[3] } : {}) } };
  return null;
}

export class AgentOrchestrator {
  constructor(engine, currentVersion = () => null, { registry = agents, manifests, log, preparationOnly = false } = {}) {
    this.engine = engine;
    this.preparationOnly = preparationOnly;
    this.currentVersion = currentVersion;
    this.agents = new Map(Object.entries(registry));
    this.workflows = new WorkflowEngine({ store: engine.store, agents: registry, manifests, log,
      authorizeTool: (tool, context) => engine.authorize(tool, context), propose: this.propose.bind(this) });
  }

  describeSkillAccess(context) {
    const definitions = this.engine.definitions(context);
    return Object.assign(Object.create(null), Object.fromEntries(definitions.map(([id, tool]) => [
      id, tool.confirmation ? "requiere_confirmacion" : "disponible",
    ])));
  }

  async readForSkill(id, context, specialist) {
    const agent = this.agents.get(specialist);
    const tool = this.engine.authorize(id, context);
    if (!agent?.scopes.includes(context.scope) || !agent.tools.includes(id) || tool.level !== 0 || tool.confirmation) {
      throw new ForbiddenError("La Skill solo puede ejecutar consultas autorizadas.");
    }
    const execution = await this.engine.execute(id, {}, context, { agent: specialist, allowed: [id] });
    return execution.result;
  }

  async propose(tool, args, context, specialist, provider = "Local") {
    const agent = this.agents.get(specialist);
    if (!agent?.scopes.includes(context.scope)) {
      await this.engine.auditDenied(context, agent ? specialist : "orchestrator", tool);
      throw new ForbiddenError("Especialista no autorizado.");
    }
    const execution = await this.engine.execute(tool, args, context, { agent: specialist, allowed: agent.tools });
    const active = context.scope === "admin" ? this.currentVersion(specialist) : null;
    const editorial = active ? editorialBehavior(active.payload, active.revision, Boolean(execution.confirmation)) : null;
    return { agent: agent.name, provider, usage: { requests: 0, tokens: 0 },
      tool, status: execution.confirmation ? "pending" : "completed", ...execution, ...(editorial ? { editorial } : {}) };
  }

  async plan(query, context, inference = null) {
    const task = select(query, context.scope, context.module);
    if (task?.denied || ((task || context.taskId) && (context.decisionBudget?.reject || containsSensitiveValue(query)))) {
      await this.engine.auditDenied(context, "orchestrator", "operacion_restringida");
      throw new ForbiddenError("Esa operación está fuera de los permisos de Alumni AI.");
    }
    if (task?.documentary || context.decisionBudget?.editorialOnly) return null;
    if (this.preparationOnly && (context.taskId || task?.workflow
        || (task?.tool && (!this.engine.tools.has(task.tool) || this.engine.tools.get(task.tool).confirmation)))) return null;
    if (task?.workflow) {
      const workflow = await this.workflows.prepare(task.workflow, task.topic, context, task.style);
      return { estado: "respondida", texto: (workflow.title ?? "Tarea en preparación") + " · revisión de propuestas.", fuentes: [], enlaces: [], workflow };
    }
    if (context.taskId && context.scope === "admin") {
      const phrase = normalize(query);
      if (/^(?:ahora )?(?:crea|prepara)\b.*certificado.*mismo estilo/.test(phrase)) {
        const intent = await this.workflows.stylePanel(context.taskId, context);
        const workflow = await this.workflows.prepare("diseno-certificado", intent.topic, context, intent.style);
        return { estado: "respondida", texto: "Certificado preparado con el estilo de la tarea.", fuentes: [], enlaces: [], workflow };
      }
      const command = [
        [/^(?:cambia|ajusta)\b.*estilo.*banner|^hazlo mas elegante/, "banner"], [/^(?:adapta|ajusta|aplica)\b.*certificado.*estilo/, "certificate"],
        [/^cambia el fondo.*(?:aumenta|agranda).*titulo/, "layout"],
        [/^(?:reduce|acorta)\b.*comunicado/, "brief"], [/^pausa\b/, "pause"], [/^(?:continua|reanuda)\b/, "resume"],
        [/\bdatos faltan\b|^guarda\b.*(?:unicamente|solo).*banner/, "inspect"],
      ].find(([pattern]) => pattern.test(phrase))?.[1];
      if (command) {
        const current = await this.workflows.status(context.taskId, context);
        const style = /\b(?:cartel|poster)\b/.test(phrase) ? "poster" : /\b(?:elegante|institucional)\b/.test(phrase) ? "institutional" : "cinematic";
        const workflow = command === "inspect" || (command === "resume" && !current.paused) ? current
          : await this.workflows.revise(context.taskId, { command, style, revision: context.taskRevision }, context);
        const write = phrase.startsWith("guarda");
        return { estado: "respondida", texto: write ? "Para guardar únicamente el banner, confirma ese borrador en su tarjeta." : "Tarea actualizada.",
          fuentes: [], enlaces: [], workflow, focusStep: write ? "banner" : undefined };
      }
    }
    if (!task) return null;
    if (task.tool === "banner.create_draft" && context.scope === "admin" && context.sessionDigest && !task.args.copyPrevious && !task.args.copyId) {
      const workflow = await this.workflows.prepare("diseno-banner", task.args.topic, context, task.args.style, task.args);
      return { estado: "respondida", texto: "Banner preparado para revisar.", fuentes: [], enlaces: [],
        accion: workflow.steps?.[0]?.action, workflow };
    }
    // El proveedor propone un especialista. El plan y los argumentos pertenecen al servidor.
    const compatible = inference?.value?.specialist === task.agent ? inference : null;
    if (context.resourceHint && ["banner.revise_draft", "banner.prepare_variants"].includes(task.tool)) {
      task.args.id = context.resourceHint;
    }
    const presentation = await this.propose(task.tool, task.args, context, task.agent, compatible?.provider ?? "Local");
    if (compatible?.usage) presentation.usage = { requests: compatible.provider === "simulado" ? 0 : 1,
      tokens: (compatible.usage.input ?? 0) + (compatible.usage.output ?? 0) };
    return { estado: "respondida", texto: presentation.editorial?.text ?? (presentation.confirmation ? "Preparé una propuesta para revisar." : "Preparé el resultado."),
      fuentes: [], enlaces: [], accion: presentation };
  }
}
