import { PermissionGuard } from "./policy.js";
import { IntentRouter } from "./intentRouter.js";
import { KnowledgeRetriever, SkillSelector } from "./retrieval.js";
import { ContextBuilder, DeterministicProvider } from "./response.js";
import { containsSensitiveValue } from "./text.js";
import { improvementProposal } from "./FeedbackService.js";

const terminalIntents = new Set([
  "saludo", "fuera_alcance", "aclarar", "acceso_no_autorizado", "accion_no_autorizada",
]);

export class AssistantService {
  constructor({ catalogs, repositories, feedback, evaluation = false, provider = new DeterministicProvider() }) {
    this.catalogs = catalogs;
    this.feedback = feedback;
    this.evaluation = evaluation;
    this.provider = provider;
    this.guard = new PermissionGuard();
    this.router = new IntentRouter();
    this.selector = new SkillSelector();
    this.retriever = new KnowledgeRetriever(repositories);
    this.context = new ContextBuilder();
  }

  async ask({ scope, principal, query, screen, history = [], preferences = {}, clientIp, recordFeedback = true }) {
    this.guard.authorize(scope, principal);
    const provider = this.providerFor?.(scope) ?? this.provider;
    const signal = AbortSignal.timeout(provider.configuration.timeoutMs);
    const catalog = this.catalogs.forScope(scope);
    const modules = new Set([...catalog.guides.values()].map(guide => guide.modulo));
    const module = modules.has(screen) ? screen : undefined;
    const sensitive = containsSensitiveValue(query);
    const previous = history.findLast(value => !containsSensitiveValue(value) && !this.router.followUp(value).inherited);
    const intent = sensitive
      ? { intent: "fuera_alcance", reason: "entrada_sensible", modules: [] }
      : this.router.classify({ scope, question: query,
        priorQuestion: previous, module });
    const shouldRetrieve = !terminalIntents.has(intent.intent) && intent.reason !== "assistant_studio_pendiente";
    const studioGuide = scope === "admin" && intent.reason === "assistant_studio_pendiente" && this.studioCanHelp?.(principal);
    const skills = shouldRetrieve || studioGuide ? this.selector.select(catalog.skills, intent, this.evaluation, preferences) : [];
    const evidence = shouldRetrieve
      ? await this.retriever.retrieve(scope, intent, skills, catalog, this.evaluation, signal) : null;
    const context = this.context.build({ scope, intent, evidence, catalog, skills, module, evaluation: this.evaluation });
    context.originalLocal = this.originalLocal;
    if (studioGuide) context.studioDestination = catalog.navigation.get("admin.asistente");
    if (!evidence) context.interfaceHelp = this.interfaceHelp?.(scope, intent, catalog);
    const response = await provider.response(context, signal, {
      query, history, preferences, identity: { user: principal?.id, role: principal?.role, ip: clientIp },
    });
    if (sensitive) response.texto = "Escribe la consulta sin correos, códigos personales ni credenciales.";
    const signals = {
      scope, module: intent.modules[0] ?? module ?? "sin-modulo", intent: intent.intent,
      skills: skills.map(skill => skill.id), sources: response.fuentes.map(source => source.id),
      status: response.estado,
      problem: intent.reason ?? (response.informacionInsuficiente ? "sin_evidencia"
        : intent.intent === "tutorial" && !response.tutorialId ? "recorrido_faltante"
        : evidence && !skills.length ? "skill_faltante"
        : intent.intent === "tecnica" && evidence && !evidence.sections.some(section => section.section === evidence.desired)
          ? "guia_incompleta" : null),
    };
    signals.improvement = improvementProposal(signals);
    const feedbackTicket = recordFeedback ? await this.feedback?.record(signals, principal) : null;
    return { response: { ...response, evaluacionLocal: this.evaluation, feedbackTicket: feedbackTicket ?? null }, signals };
  }
}
