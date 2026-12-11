import { plainText } from "./text.js";
import { assistantPersonality } from "./llm/config.js";

export const baseResponse = (intent, status, text = "") => ({
  texto: text, intencion: intent, estado: status, informacionInsuficiente: status === "sin_evidencia",
  fuentes: [], enlaces: [], pasos: [], tutorialId: null, tutorial: null, accionesSugeridas: [], aclaracion: null,
  modoRespuesta: "documental", sugerenciasRelacionadas: [],
});

function cite(response, { id, title, version, section }) {
  const source = response.fuentes.find(item => item.id === id);
  if (!source) response.fuentes.push({ id, titulo: title, version, secciones: [section] });
  else if (!source.secciones.includes(section)) source.secciones.push(section);
}

function addExcerpts(response, excerpts) {
  for (const excerpt of excerpts) {
    response.texto = [response.texto, plainText(excerpt.content)].filter(Boolean).join("\n\n");
    cite(response, excerpt);
  }
}

export class ContextBuilder {
  constructor(suggestions = {}) {
    this.suggestions = suggestions;
  }

  build({ scope, intent, evidence, catalog, skills, module, evaluation }) {
    const destination = evidence && catalog.navigation.get(evidence.best.destination);
    const tour = evidence && intent.intent === "tutorial" ? this.pickTutorial(catalog, skills, evidence, evaluation) : null;
    const evidenceLinks = new Map((evidence?.related ?? []).map(source => [source.id, catalog.navigation.get(source.destination)]));
    const topic = module ?? intent.modules[0];
    const suggestionsForModule = intent.reason !== "practica_banner" && Object.hasOwn(this.suggestions, topic)
      ? this.suggestions[topic] : [];
    const related = suggestionsForModule.flatMap(([id, label]) => {
      const guide = catalog.guides.get(id);
      const route = guide && catalog.navigation.get(guide.destino);
      return route && (guide.estado === "aprobada" || (evaluation && guide.estado === "pendiente_aprobacion"))
        ? [{ id: guide.id, titulo: label, ruta: route.ruta }] : [];
    });
    return { scope, intent, evidence, destination, tour, related, evidenceLinks, skills, evaluation,
      catalogVersion: catalog.version, registryVersion: catalog.revision };
  }

  pickTutorial(catalog, skills, evidence, evaluation) {
    const linked = new Set(skills.flatMap(skill => skill.recorridos));
    if (catalog.indexed) {
      for (const candidate of catalog.tutorials.tours.values()) {
        if (candidate.guias.includes(evidence.best.id)) linked.add(candidate.id);
      }
    }
    const relevant = [...linked].map(id => catalog.tutorials.get(id, evaluation))
      .filter(tour => tour && tour.guias.includes(evidence.best.id));
    return relevant[0] ?? null;
  }
}

export class ResponseBuilder {
  build(context, input = {}, personality = assistantPersonality()) {
    const { intent, evidence, destination, tour, scope } = context;
    const type = intent.intent;
    if (type === "saludo") {
      return { ...baseResponse(type, "respondida", personality.greeting), sugerenciasRelacionadas: context.related };
    }
    if (type === "aclarar") {
      return { ...baseResponse(type, "aclaracion", "Para orientarte, necesito saber a qué tarea te refieres."), aclaracion: intent.clarification };
    }
    if (type === "acceso_no_autorizado" || type === "accion_no_autorizada") {
      return baseResponse(type, "denegada", type === "accion_no_autorizada"
        ? "El asistente puede orientarte con instrucciones documentadas. Las operaciones se realizan desde la pantalla autorizada."
        : "No puedo ampliar los permisos de esta consulta ni mostrar información restringida.");
    }
    if (intent.reason === "assistant_studio_pendiente" && !evidence) {
      if (context.studioDestination) {
        const { id, ruta } = context.studioDestination;
        return { ...baseResponse(type, "respondida", "En Assistant Studio, abre Aprendizaje, revisa la señal y vincula un borrador. Evalúa el cambio con un caso sintético y envíalo a revisión humana. Falta una guía aprobada vinculada a esta consulta."),
          enlaces: [{ id, ruta, titulo: "Assistant Studio" }], accionesSugeridas: [{ tipo: "ofrecer_enlace", destino: id }] };
      }
      return baseResponse(type, "respondida", "El flujo editorial parte de una duda desidentificada y un borrador con evidencia. La revisión humana precede a la aprobación, la indexación y la evaluación. Falta una guía aprobada que detalle este procedimiento.");
    }
    const { grounding } = context;
    if (grounding && !grounding.comparison && !grounding.partial) {
      const answer = baseResponse(type, grounding.excerpts.length ? "respondida" : "sin_evidencia");
      addExcerpts(answer, grounding.excerpts);
      answer.texto = [answer.texto, grounding.notice].filter(Boolean).join("\n\n");
      answer.informacionInsuficiente = Boolean(grounding.notice);
      return answer;
    }
    if (!evidence && context.interfaceHelp) {
      const { destination: route, tour: guide, title } = context.interfaceHelp;
      return {
        ...baseResponse(type, "respondida", "Puedes abrir esta pantalla y seguir el recorrido de la interfaz."),
        enlaces: [{ id: route.id, ruta: route.ruta, titulo: title }],
        tutorialId: guide.id,
        tutorial: { id: guide.id, titulo: guide.title, rutaInicial: guide.route, modulo: intent.modules[0],
          resultado: guide.expected, pasos: guide.steps.map((step, index) => ({
            numero: index + 1, titulo: step.title, instrucciones: step.text,
          })) },
        accionesSugeridas: [{ tipo: "ofrecer_enlace", destino: route.id }, { tipo: "ofrecer_tutorial", tutorialId: guide.id }],
      };
    }
    if (!evidence || type === "fuera_alcance") {
      return {
        ...baseResponse("fuera_alcance", "sin_evidencia", personality.noEvidence ?? "No encontré una guía autorizada que responda a esta pregunta."),
        sugerenciasRelacionadas: type === "fuera_alcance" ? [] : context.related,
      };
    }
    const { best, sections, desired, linkedStep } = evidence;
    const from = name => sections.filter(section => section.section === name);
    const procedures = from("procedimiento").flatMap(section =>
      [...section.content.matchAll(/^\s*\d+\. +(.+(?:\n(?!\s*\d+\. +).+)*)/gm)].map(match => plainText(match[1]))
    ).filter(Boolean).slice(0, 8).map((text, index) => ({ numero: index + 1, texto: text }));
    const practice = intent.reason === "practica_banner";
    const preview = practice ? procedures.findIndex(step => /probar animaci[oó]n/i.test(step.texto)) : -1;
    if (practice && preview < 0) return baseResponse(type, "sin_evidencia", personality.noEvidence);
    const section = type === "navegacion" || type === "orientacion"
      ? from("descripcion")[0]
      : (from(desired === "procedimiento" ? "descripcion" : desired)[0] ?? sections[0]);
    const validation = type === "tecnica" ? from("validaciones")[0] : null;
    const overview = [section?.content ?? best.content, validation?.content].filter(Boolean).join("\n\n");
    const concise = (input.preferences?.formato === "breve" || intent.brief || intent.simplification) && type !== "tutorial";
    const simpler = intent.simplification ? from("resultado-esperado").find(item => item.content !== section?.content) : null;
    const progress = intent.finishedStep > 0 && intent.finishedStep <= procedures.length;
    const shownSteps = progress ? procedures.slice(intent.finishedStep, intent.finishedStep + 1)
      : practice ? procedures.slice(0, preview + 1)
      : concise || linkedStep?.position === "before" ? [] : procedures;
    const content = progress
      ? (shownSteps.length ? "Este es el siguiente paso de la guía." : "Has indicado que completaste el último paso de la guía.")
      : practice && shownSteps.length
        ? "Practica con contenido ficticio. Revisa la vista previa en Banner Studio y termina el ejercicio antes del guardado."
        : simpler?.content ?? (concise ? section?.content ?? best.content : overview);
    const result = baseResponse(type, "respondida", plainText(content).slice(0, 1800));
    result.sugerenciasRelacionadas = context.related;
    const usedSections = [progress || practice ? null : (simpler?.section ?? section?.section), concise || progress || practice ? null : validation?.section,
      progress || shownSteps.length ? "procedimiento" : null].filter(Boolean);
    result.fuentes = [{ id: best.id, titulo: best.title, version: best.version, secciones: [...new Set(usedSections)] }];
    if (destination) {
      result.enlaces = [{ id: destination.id, titulo: best.title, ruta: destination.ruta }];
      result.accionesSugeridas.push({ tipo: "ofrecer_enlace", destino: destination.id });
    }
    result.pasos = shownSteps;
    if (linkedStep && !progress) {
      if (linkedStep.position === "before") result.texto = `${linkedStep.content}\n\n${result.texto}`;
      else if (!concise) result.pasos = [...result.pasos, { numero: result.pasos.length + 1, texto: linkedStep.content }];
      if (linkedStep.position === "before" || !concise) cite(result, linkedStep);
    }
    if (tour && !progress) {
      result.tutorialId = tour.id;
      result.tutorial = {
        id: tour.id, titulo: plainText(tour.titulo), modulo: tour.modulo, rutaInicial: tour.rutaInicial,
        descripcion: plainText(from("descripcion")[0]?.content ?? "").slice(0, 400),
        resultado: plainText(tour.resultado), modo: tour.modo,
        pasos: tour.pasos.map(({ titulo, instrucciones }, index) => ({
          numero: index + 1, titulo: plainText(titulo), instrucciones: plainText(instrucciones),
        })),
      };
      result.accionesSugeridas.push({ tipo: "ofrecer_tutorial", tutorialId: tour.id });
    }
    if (scope === "admin" && type === "tutorial" && !result.pasos.length) {
      result.texto = "Consulta la guía autorizada para seguir el procedimiento desde Gestión.";
    }
    if (grounding?.comparison) {
      const other = grounding.comparison;
      result.texto = `${plainText(best.title || best.id)}\n${result.texto}`;
      addExcerpts(result, [{ ...other, content: `${other.title || other.id}\n${other.content}` }]);
    }
    if (grounding?.partial) {
      addExcerpts(result, grounding.excerpts);
      if (grounding.notice) {
        result.texto += "\n\n" + grounding.notice;
        result.informacionInsuficiente = true;
      }
    }
    return result;
  }
}

export class ProviderAdapter {
  constructor(configuration) {
    this.configuration = configuration;
  }

  async response() {
    throw new Error("El proveedor requiere un adaptador de respuesta.");
  }
}

export class DeterministicProvider extends ProviderAdapter {
  constructor(builder = new ResponseBuilder(), options = {}) {
    super(Object.freeze({
      proveedor: "local", modelo: "documental", temperatura: 0, tokensMaximos: null,
      timeoutMs: 4000, limitesConsumo: { llamadasExternas: 0 }, disponible: true,
      modoDegradado: "documental", ...options,
    }));
    this.builder = builder;
    this.personality = options.personality ?? assistantPersonality();
  }

  async response(context, signal, input) {
    signal.throwIfAborted();
    return this.builder.build(context, input, this.personality);
  }
}
