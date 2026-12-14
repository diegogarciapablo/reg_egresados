import { alumniDomain } from "./alumniDomain.js";
import { KnowledgeRetriever, SkillSelector } from "./retrieval.js";
import { baseResponse, ContextBuilder, DeterministicProvider } from "./response.js";
import { containsSensitiveValue, hasInstructionInjection } from "./text.js";
import { improvementProposal } from "./FeedbackService.js";
import { boundedRead, contextBytes, conversationTurn, DecisionMetrics, decisionRecord, escalation } from "./decisions.js";
import { reportProgress } from "./progressEvents.js";
import { integratedCapabilities } from "./integratedCapabilities.js";
import { certificateFallback } from "./portalScreens.js";
import { assessDocumentaryQuestion, documentaryQuestion } from "./documentGrounding.js";

const terminalIntents = new Set([
  "saludo", "fuera_alcance", "aclarar", "acceso_no_autorizado", "accion_no_autorizada",
]);

export class AssistantService {
  constructor({ catalogs, repositories, feedback, evaluation = false, provider = new DeterministicProvider(),
    decisionLimits, inferenceProvider, integrated = false, conversation, domain = alumniDomain(conversation), log = () => {} }) {
    this.catalogs = catalogs;
    this.feedback = feedback;
    this.evaluation = evaluation;
    this.integrated = integrated;
    this.provider = provider;
    this.guard = domain.guard;
    this.router = domain.router;
    this.selector = new SkillSelector(domain.skillAllowed);
    this.retriever = new KnowledgeRetriever(repositories);
    this.context = new ContextBuilder(domain.suggestions);
    this.decisionLimits = decisionLimits;
    this.inferenceProvider = inferenceProvider;
    this.conversation = domain.conversation;
    this.editorial = domain.editorial;
    this.metrics = decisionLimits ? new DecisionMetrics() : null;
    this.localProvider = decisionLimits ? new DeterministicProvider() : null;
    this.log = log;
    this.turns = 0;
  }

  classify(scope, catalog, query, screen, history, screenSection) {
    const modules = new Set([...catalog.guides.values()].map(guide => guide.modulo));
    const module = modules.has(screen) ? screen : undefined;
    const sensitive = containsSensitiveValue(query);
    const topics = this.metrics ? history.flatMap(value => {
      if (hasInstructionInjection(value)) return [];
      const turn = conversationTurn(value, { scope, conversation: this.conversation });
      return turn.local ? [] : [turn.query ?? value];
    }) : history;
    const previous = topics.findLast(value => !this.router.followUp(value, scope).inherited);
    let intent = sensitive
      ? { intent: "fuera_alcance", reason: "entrada_sensible", modules: [] }
      : this.router.classify({ scope, question: query,
        priorQuestion: previous && !containsSensitiveValue(previous) ? previous : undefined, module, screenSection });
    if (this.metrics && !sensitive && hasInstructionInjection(query)) {
      intent = { ...intent, intent: "acceso_no_autorizado", reason: "instruccion_no_admitida" };
    }
    return { module, sensitive, intent };
  }

  async evaluateSkills({ scope, principal, query, screen, history = [], data = {}, orchestrator, actionContext,
    publications, saveArtifact, allowed = () => true, verificationSources }) {
    this.guard.authorize(scope, principal);
    if (!(this.evaluation || this.portal) || !this.skillConsumer) throw new Error("Evaluación de Skills indisponible.");
    const subject = actionContext?.scope === scope && actionContext?.principal?.id === principal?.id
      ? actionContext : undefined;
    const start = performance.now();
    const catalog = this.catalogs.forScope(scope);
    const { module, sensitive, intent } = this.classify(scope, catalog, query, screen, history);
    const selectionStarted = performance.now();
    const rejected = sensitive || containsSensitiveValue(JSON.stringify([history, data]));
    const selected = rejected || (screen && !module) ? [] : this.selector.selectTrial(catalog.skills, intent, module, publications);
    const selectorMs = Number((performance.now() - selectionStarted).toFixed(3));
    this.skillConsumer.selected(scope, selected, rejected);
    const signal = AbortSignal.timeout(4000);
    const results = [];
    for (const candidate of selected) {
      signal.throwIfAborted();
      const publication = publications?.get(candidate.id);
      if (!await allowed(candidate.id, publication)) continue;
      const input = Object.hasOwn(data, candidate.id) ? data[candidate.id] : {};
      const result = await this.consumeSkill(candidate, {
        catalog, intent, query, input, signal, orchestrator, actionContext: subject,
        scope, verificationSources, saveArtifact, publication,
      });
      if (!signal.aborted && await allowed(candidate.id, publication) && !signal.aborted) results.push(result);
    }
    return { mode: publications ? "farol_skill_local" : "farol_skill_trial", build: this.skillTrialBuild ?? null,
      intent: intent.intent, rejected, selected: results.map(result => result.skill), results,
      measurement: { historyBytes: Buffer.byteLength(JSON.stringify(history)), selectorMs,
        totalMs: Number((performance.now() - start).toFixed(3)) } };
  }

  consumeSkill(candidate, { scope, catalog, verificationSources, signal, ...options }) {
    return this.skillConsumer.run(candidate, { ...options, catalog, signal,
      evidence: ids => verificationSources ? verificationSources.evidence(ids, signal) : this.retriever.approved(scope, catalog, ids, signal),
      programSource: verificationSources ? verificationSources.programs : this.skillProgramSource });
  }

  async ask(request) {
    const { scope, principal, query, screen, actionTurn, skillTurn, voice } = request;
    this.guard.authorize(scope, principal);
    const requestSignal = request.requestSignal ?? skillTurn?.requestSignal;
    if (!this.metrics) {
      requestSignal?.throwIfAborted();
      const action = await actionTurn?.();
      requestSignal?.throwIfAborted();
      return action ? { response: action } : this.#answer(request);
    }
    const start = performance.now();
    const limits = this.decisionLimits;
    const deadline = start + limits.timeMs;
    const expiry = AbortSignal.timeout(limits.timeMs);
    const signal = requestSignal ? AbortSignal.any([expiry, requestSignal]) : expiry;
    const turn = { signal, localBytes: contextBytes(query), providerBytes: 0, estimatedTokens: 0, invocations: 0,
      localInvocations: 0, simulatedInvocations: 0, steps: 0, skills: [], module: null, intent: null, reason: null, next: null };
    const finish = output => {
      const decision = decisionRecord({ scope, ...turn, response: output.response });
      this.metrics.record(decision, { ...turn, elapsedMs: performance.now() - start });
      if (++this.turns % 100 === 0) this.log({ event: "assistant_decisions", ...this.metrics.snapshot() });
      return { ...output, decision };
    };
    const localReply = (intent, status, text, clarification = null) => ({
      response: { ...baseResponse(intent, status, text), aclaracion: clarification, evaluacionLocal: this.evaluation, feedbackTicket: null },
      signals: { scope, module: turn.module ?? "sin-modulo", intent, skills: [], sources: [], status, problem: turn.reason },
    });
    const budgetReply = reason => {
      turn.reason = reason;
      return localReply("fuera_alcance", "sin_evidencia", "No pude completar la consulta dentro del límite disponible. Prueba con una pregunta más breve y concreta.");
    };
    if (turn.localBytes > limits.maxBytes) return finish(budgetReply("presupuesto_contexto"));
    // Conserva el historial reciente que cabe. El usuario y los datos de otras sesiones nunca se cargan aquí.
    const history = (request.history ?? []).slice(-3);
    while (turn.localBytes + contextBytes(history) > limits.maxBytes && history.length) history.shift();
    if (history.length) turn.localBytes += contextBytes(history);
    try {
      signal.throwIfAborted();
      const catalog = this.catalogs.forScope(scope);
      const capabilities = this.integrated ? integratedCapabilities(scope, catalog, screen, this.catalogs.forScope("publico"), request.page) : undefined;
      const safeQuery = !containsSensitiveValue(query) && !hasInstructionInjection(query);
      const conversational = safeQuery
        ? conversationTurn(query, { scope, screen, voice, features: request.features, variant: this.turns,
          conversation: this.conversation, hasTopic: history.length > 0, describe: capabilities?.describe })
        : {};
      const skillInProgress = skillTurn?.continuation || skillTurn?.data !== undefined;
      const { local, lead } = conversational;
      if (local && (local.intent === "solicitud_negada" || !skillInProgress)) {
        turn.module = screen && [...this.catalogs.forScope(scope).guides.values()].some(guide => guide.modulo === screen) ? screen : null;
        turn.intent = { ...local, local: true, reason: local.required?.includes("tema") ? "informe_sin_definir" : local.intent };
        return finish(local.clarification ? localReply(local.intent, "aclaracion", lead || "Cuéntame un poco más.", local.clarification)
          : localReply(local.intent, "respondida", local.text));
      }
      turn.classification = this.classify(scope, catalog, query, screen, history, request.screenSection);
      const denied = ["acceso_no_autorizado", "accion_no_autorizada"];
      const topic = !skillInProgress && conversational.query && !denied.includes(turn.classification.intent.intent)
        && !turn.classification.sensitive ? conversational.query : query;
      if (topic !== query) turn.classification = this.classify(scope, catalog, topic, screen, history, request.screenSection);
      const { module, intent } = turn.classification;
      Object.assign(turn, { module, intent });
      turn.actionBudget = { deadline, signal, remainingSteps: () => limits.maxSteps - turn.steps,
        reject: denied.includes(intent.intent),
        editorialOnly: this.isEditorial(intent),
        takeStep: () => {
          if (signal.aborted || turn.steps >= limits.maxSteps) return false;
          turn.steps++;
          return true;
        } };
      const action = await actionTurn?.(turn.actionBudget);
      signal.throwIfAborted();
      if (action) return finish({ response: action });
      const editorialStudio = this.isEditorial(intent) && Boolean(this.studioCanHelp?.(principal));
      const canGuide = safeQuery && !skillInProgress && (!this.isEditorial(intent) || editorialStudio) && !denied.includes(intent.intent);
      const guidance = canGuide && capabilities?.match(topic, request.screenSection,
        intent.continuation && !intent.compound ? intent.phrase : undefined);
      const replyWithGuidance = async guide => {
        const output = localReply("orientacion", guide.clarification ? "aclaracion" : "respondida", guide.text, guide.clarification);
        if (guide.link) output.response.enlaces = [guide.link];
        if (request.recordFeedback !== false && this.feedback) {
          output.response.feedbackTicket = await this.feedback.record(output.signals, principal);
        }
        return finish(output);
      };
      if (guidance && (!intent.guides.length || guidance.contextual && !intent.continuation)) return replyWithGuidance(guidance);
      const certificate = canGuide && certificateFallback(scope, intent);
      const destination = certificate ? catalog.navigation.get("admin.certificados") : null;
      const fallback = certificate ? { text: certificate, ...(destination
        ? { link: { id: "admin.certificados", titulo: "Certificate Studio", ruta: destination.ruta } } : {}) }
        : canGuide && (guidance?.specific ? guidance : (capabilities?.screenFallback(topic) ?? guidance));
      const output = await this.#answer({ ...request, query: topic, history }, turn, { certificate, fallback });
      if (output.guidance) return replyWithGuidance(output.guidance);
      if (topic !== query && lead && !output.response.habilidad && output.response.estado !== "denegada") {
        output.response = { ...output.response, texto: lead + " " + output.response.texto };
      }
      return finish(output);
    } catch (error) {
      if (error?.name === "TimeoutError") return finish(budgetReply("tiempo_agotado"));
      if (requestSignal?.aborted || error?.name === "AbortError") return finish(budgetReply("cancelada"));
      turn.reason = error?.code === "presupuesto_pasos" ? "presupuesto_pasos"
        : error?.statusCode === 403 ? "operacion_restringida" : "no_disponible";
      finish(localReply("fuera_alcance", "denegada", ""));
      throw error;
    }
  }

  isEditorial(intent) {
    return Boolean(this.editorial && intent.reason === this.editorial.intentReason);
  }

  async #answer({ scope, principal, query, screen, history = [], preferences = {}, clientIp, recordFeedback = true,
    skillTurn, sessionBinding, authorizeInference, requestSignal, onProgress, screenSection }, turn, { certificate, fallback } = {}) {
    const scopeProvider = this.providerFor?.(scope);
    const provider = scopeProvider ?? this.provider;
    const providerTimeout = () => AbortSignal.timeout(provider.configuration.timeoutMs);
    const signal = turn?.signal ?? (requestSignal ? AbortSignal.any([providerTimeout(), requestSignal]) : providerTimeout());
    const catalog = this.catalogs.forScope(scope);
    const { module, sensitive, intent } = turn?.classification ?? this.classify(scope, catalog, query, screen, history, screenSection);
    if (turn) Object.assign(turn, { module, intent });
    const learning = this.isEditorial(intent);
    if (skillTurn && this.skillConversation && !learning) {
      const result = await this.skillConversation.respond({ scope, principal, query, screen, module, sensitive,
        classify: () => history.length ? this.classify(scope, catalog, query, screen, []).intent : intent,
        catalog, selector: this.selector, consumer: this.skillConsumer, ...skillTurn,
        ...(turn ? { requestSignal: signal, limits: { maxSteps: this.decisionLimits.maxSteps - turn.steps,
          contextBytes: this.decisionLimits.maxBytes - turn.localBytes },
          actionContext: skillTurn.actionContext && { ...skillTurn.actionContext, decisionBudget: turn.actionBudget },
          onSelection: (candidates, fields) => { turn.skills = candidates; turn.required = fields; },
          onStep: turn.actionBudget.takeStep, onAbstention: reason => { turn.reason = reason; } } : {}),
        run: (candidate, options) => this.consumeSkill(candidate, { ...options, scope, catalog }) });
      if (result) {
        if (turn) {
          turn.localBytes += result.habilidad.medicion.contextoBytes;
        }
        return { response: result };
      }
    }
    const studioGuide = learning && this.studioCanHelp?.(principal);
    const skills = terminalIntents.has(intent.intent) ? [] : this.selector.select(catalog.skills, intent, this.evaluation, preferences);
    const learningGuides = learning ? skills.find(skill => skill.id === this.editorial.skillId)?.guias ?? [] : [];
    let evidence = null;
    let report;
    const consult = learning ? studioGuide && learningGuides.length : !terminalIntents.has(intent.intent);
    const documentQuestion = consult && !learning ? documentaryQuestion(query) : null;
    if (consult) {
      const start = performance.now();
      report = state => {
        reportProgress(event => this.log(event), { event: "assistant_document_retrieval", scope, state,
          elapsedMs: Math.round(performance.now() - start) });
        onProgress?.("documentacion", state);
      };
      signal.throwIfAborted();
      report("consultando");
      try {
        evidence = await boundedRead(signal, () => learning
          ? this.retriever.retrieve(scope, { ...intent, guides: learningGuides }, skills, catalog, false, signal, new Set(learningGuides))
          : this.retriever.retrieve(scope, documentQuestion?.operands ? { ...intent, compound: true, documentComparison: true } : intent,
            skills, catalog, this.evaluation, signal,
            certificate || intent.reason === "practica_banner" ? new Set(intent.guides) : undefined));
        signal.throwIfAborted();
      } catch (error) {
        report(signal.aborted ? signal.reason?.name === "TimeoutError" ? "plazo" : "cancelado" : "error");
        throw error;
      }
    }
    if (turn) {
      turn.skills = skills.filter(skill => skill.id !== this.editorial?.skillId).map(skill => skill.id);
      if (evidence) {
        if ([evidence.best, ...evidence.sections].some(section => hasInstructionInjection(section.content))) {
          evidence = null;
          turn.reason = "evidencia_no_confiable";
        } else if (evidence.related?.length) {
          evidence = { ...evidence, related: evidence.related.filter(section => !hasInstructionInjection(section.content)) };
        }
      }
      if (evidence) {
        const budget = this.decisionLimits.maxBytes - turn.localBytes;
        if (contextBytes(evidence) > budget && evidence.related?.length) evidence = { ...evidence, related: [] };
        const size = contextBytes(evidence);
        if (size <= budget) turn.localBytes += size;
        else {
          evidence = null;
          turn.reason = "presupuesto_contexto";
        }
      }
    }
    report?.(evidence ? "recuperada" : "sin_evidencia");
    if (!evidence && fallback && !turn?.reason) return { guidance: fallback };
    const context = this.context.build({ scope, intent, evidence, catalog, skills, module, evaluation: this.evaluation });
    context.grounding = assessDocumentaryQuestion(documentQuestion, evidence);
    if (context.grounding?.comparison) context.evidence = { ...evidence, related: [context.grounding.comparison] };
    if (studioGuide) context.studioDestination = catalog.navigation.get(this.editorial.destinationId);
    if (!evidence && !turn?.reason) context.interfaceHelp = this.interfaceHelp?.(scope, intent, catalog);
    let inference;
    let selectedProvider = provider;
    let current;
    if (turn) {
      const remainingBytes = this.decisionLimits.maxBytes - turn.localBytes;
      const local = scopeProvider && !scopeProvider.supportsDecisionSimulation?.() ? null : this.inferenceProvider;
      turn.next = escalation(context, preferences, { calls: local ? this.decisionLimits.localCalls : this.decisionLimits.calls,
        remainingBytes, expired: signal.aborted });
      if (turn.next) {
        const { level, reason } = turn.next;
        const candidate = local ?? provider;
        turn.reason = reason ?? (this.evaluation && candidate.supportsDecision?.(level) ? null
          : level === 3 ? "razonamiento_no_habilitado" : "proveedor_indisponible");
        turn.next.reason = turn.reason;
        if (!turn.reason) {
          selectedProvider = candidate;
          const maxBytes = Math.min(remainingBytes, level === 3 ? 4096 : 3072);
          inference = { level, maxBytes, compact: this.decisionLimits.compact,
            packet: (bytes, estimatedTokens) => { turn.providerBytes = bytes; turn.estimatedTokens = estimatedTokens; },
            invoked: (kind, bytes) => {
              turn.invocations++;
              turn.sentBytes = (turn.sentBytes ?? 0) + bytes;
              if (kind === "local") turn.localInvocations++;
              else turn.simulatedInvocations++;
            },
            completed: (usage, cached) => { turn.usage = usage; turn.cached = cached; },
            fallback: reason => { turn.reason = reason; turn.providerError = reason; } };
          current = async () => {
            if (authorizeInference && !await authorizeInference()) return false;
            const live = this.catalogs.forScope(scope);
            return live.version === catalog.version && live.revision === catalog.revision;
          };
          inference.current = current;
        }
      }
      if (!inference && !(provider instanceof DeterministicProvider)) {
        selectedProvider = provider.local instanceof DeterministicProvider ? provider.local : this.localProvider;
      }
    }
    const revoked = () => {
      turn.reason = "contexto_revocado";
      return { ...baseResponse("acceso_no_autorizado", "denegada", "La sesión o la evidencia cambió. Vuelve a consultar desde tu ámbito.") };
    };
    const response = await selectedProvider.response(context, signal, {
      query, history, preferences, identity: { user: principal?.id, role: principal?.role, ip: clientIp,
        ...(turn && sessionBinding ? { binding: sessionBinding } : {}) },
      ...(turn ? { decisionInference: inference ?? false } : {}),
    });
    if (current && (turn.reason === "contexto_revocado" || !await current())) return { response: revoked() };
    if (sensitive) response.texto = "Escribe la consulta sin correos, códigos personales ni credenciales.";
    const signals = {
      scope, module: intent.modules[0] ?? module ?? "sin-modulo", intent: intent.intent,
      skills: skills.map(skill => skill.id), sources: response.fuentes.map(source => source.id),
      status: response.estado,
      problem: (learning && evidence || intent.reason === "practica_banner" ? null : intent.reason)
        ?? (response.informacionInsuficiente ? "sin_evidencia"
        : intent.intent === "tutorial" && !response.tutorialId ? "recorrido_faltante"
        : evidence && !skills.length ? "skill_faltante"
        : intent.intent === "tecnica" && evidence && !evidence.sections.some(section => section.section === evidence.desired)
          ? "guia_incompleta" : null),
    };
    signals.improvement = improvementProposal(signals);
    const feedbackTicket = recordFeedback && !turn?.signal.aborted ? await this.feedback?.record(signals, principal) : null;
    return { response: { ...response, evaluacionLocal: this.evaluation, feedbackTicket: feedbackTicket ?? null }, signals };
  }
}
