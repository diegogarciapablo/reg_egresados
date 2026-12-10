import { plainText } from "./text.js";
import { assistantPersonality } from "./llm/config.js";

const baseResponse = (intent, status, text = "") => ({
  texto: text, intencion: intent, estado: status, informacionInsuficiente: status === "sin_evidencia",
  fuentes: [], enlaces: [], pasos: [], tutorialId: null, tutorial: null, accionesSugeridas: [], aclaracion: null,
  modoRespuesta: "documental", sugerenciasRelacionadas: [],
});

const suggestions = {
  banners: [
    ["adm-banner-crear", "Crear un banner"], ["adm-banner-capas", "Añadir una capa"],
    ["adm-banner-encuadre", "Ajustar el encuadre en móvil"], ["adm-banner-listado", "Publicar un diseño"],
  ],
  "certificados-studio": [
    ["adm-cert-plantilla", "Crear una plantilla"], ["adm-cert-campos", "Añadir campos dinámicos"],
    ["adm-cert-importar", "Importar desde Excel"], ["adm-cert-historial", "Consultar la verificación en el historial"],
  ],
  ficha: [
    ["grad-editar-ficha", "Completar Mi ficha"], ["grad-experiencias", "Registrar experiencia"],
    ["grad-formacion", "Registrar formación académica"], ["grad-cv", "Exportar el CV"],
  ],
  verificacion: [["pub-verificar-certificado", "Verificar un certificado"]],
};

export class ContextBuilder {
  build({ scope, intent, evidence, catalog, skills, module, evaluation }) {
    const destination = evidence && catalog.navigation.get(evidence.best.destination);
    const tour = evidence && intent.intent === "tutorial" ? this.pickTutorial(catalog, skills, evidence, evaluation) : null;
    const evidenceLinks = new Map((evidence?.related ?? []).map(source => [source.id, catalog.navigation.get(source.destination)]));
    const related = (suggestions[module ?? intent.modules[0]] ?? []).flatMap(([id, label]) => {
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
    if (intent.reason === "assistant_studio_pendiente") {
      if (context.studioDestination) {
        const { id, ruta } = context.studioDestination;
        return { ...baseResponse(type, "respondida", "Abre Assistant Studio en Gestión. En Aprendizaje, revisa la señal y vincula un borrador. Evalúa el cambio con un caso sintético antes de enviarlo a aprobación."),
          enlaces: [{ id, ruta, titulo: "Assistant Studio" }], accionesSugeridas: [{ tipo: "ofrecer_enlace", destino: id }] };
      }
      if (context.originalLocal) {
        return baseResponse(type, "respondida", "Assistant Studio conserva sus permisos editoriales en el laboratorio separado.");
      }
      return baseResponse(type, "respondida", "Assistant Studio aún no está disponible. El flujo previsto es registrar una señal sin datos personales, preparar una guía con evidencia, someterla a revisión humana e indexarla solo después de su aprobación. Después se evalúa si la guía resuelve la consulta.");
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
    const { best, sections, desired } = evidence;
    const from = name => sections.filter(section => section.section === name);
    const procedures = from("procedimiento").flatMap(section =>
      [...section.content.matchAll(/^\s*\d+\. +(.+(?:\n(?!\s*\d+\. +).+)*)/gm)].map(match => plainText(match[1]))
    ).filter(Boolean).slice(0, 8).map((text, index) => ({ numero: index + 1, texto: text }));
    const section = type === "navegacion" || type === "orientacion"
      ? from("descripcion")[0]
      : (from(desired === "procedimiento" ? "descripcion" : desired)[0] ?? sections[0]);
    const validation = type === "tecnica" ? from("validaciones")[0] : null;
    const overview = [section?.content ?? best.content, validation?.content].filter(Boolean).join("\n\n");
    const concise = (input.preferences?.formato === "breve" || intent.brief || intent.simplification) && type !== "tutorial";
    const simpler = intent.simplification ? from("resultado-esperado").find(item => item.content !== section?.content) : null;
    const progress = intent.finishedStep > 0 && intent.finishedStep <= procedures.length;
    const shownSteps = progress ? procedures.slice(intent.finishedStep, intent.finishedStep + 1) : concise ? [] : procedures;
    const content = progress
      ? (shownSteps.length ? "Este es el siguiente paso de la guía." : "Has indicado que completaste el último paso de la guía.")
      : simpler?.content ?? (concise ? section?.content ?? best.content : overview);
    const result = baseResponse(type, "respondida", plainText(content).slice(0, 1800));
    result.sugerenciasRelacionadas = context.related;
    const usedSections = [progress ? null : (simpler?.section ?? section?.section), concise || progress ? null : validation?.section,
      progress || shownSteps.length ? "procedimiento" : null].filter(Boolean);
    result.fuentes = [{ id: best.id, titulo: best.title, version: best.version, secciones: [...new Set(usedSections)] }];
    if (destination) {
      result.enlaces = [{ id: destination.id, titulo: best.title, ruta: destination.ruta }];
      result.accionesSugeridas.push({ tipo: "ofrecer_enlace", destino: destination.id });
    }
    result.pasos = shownSteps;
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
