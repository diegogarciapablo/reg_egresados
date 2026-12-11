import { addressedPhrase, conversationalOpening, defaultConversation } from "./conversationIdentity.js";
import { normalize } from "./text.js";

const interactions = [
  [/^(?:hola|saludos|buenas(?: (?:tardes|noches))?|buenos dias|buen dia|que gusto|que tal)(?: (?:como estas|que tal))?$/, "saludo"],
  [/^(?:adios|hasta (?:luego|pronto|manana)|nos vemos|chao)(?: (?:muchas )?gracias)?$/, "despedida",
    ["Hasta luego.", "¡Hasta pronto!"]],
  [/^(?:(?:muchas |mil )?gracias(?: por tu ayuda)?|te agradezco(?: mucho| la ayuda)?)$/, "agradecimiento",
    ["De nada.", "Con gusto."]],
  [/^(?:gracias )?(?:si|ok|de acuerdo|entendido|perfecto|esta bien|vale|listo|(?:ya )?(?:lo )?entendi|(?:me )?(?:parece|suena) (?:bien|razonable|claro))(?: gracias| (?:me )?(?:parece|suena) (?:bien|razonable|claro))?$/, "confirmacion_conversacional",
    ["De acuerdo.", "Perfecto. Seguimos cuando quieras."]],
  [/^(?:(?:ahora si )?(?:ya )?(?:esta funcionando|funciona)(?: (?:perfectamente|bien))?|(?:ahora si |ya )?(?:se resolvio|me funciono|me sirvio))$/, "comentario",
    ["Qué bien que te funcionó.", "Me alegra que hayas podido continuar."]],
  [/^(?:que (?:puedes hacer|sabes hacer|cosas puedes hacer)|en que (?:me )?(?:puedes ayudar(?:me)?|ayudas)|como (?:me )?puedes ayudar(?:me)?)(?: por mi| aqui| (?:en|desde) (?:esta pantalla|este modulo))?$/, "capacidades"],
  [/^que puedo hacer en red alumni$/, "capacidades"],
  [/^(?:dime |cuentame )?(?:quien eres|cual es tu nombre|como te llamas|que es farol)$/, "identidad"],
  [/^(?:(?:quiero|puedo|como puedo) )?probar (?:el|mi) microfono$/, "microfono"],
  [/^(?:mejor (?:hagamos otra cosa|cambiemos de tema)|hablemos de otra cosa)$/, "cambio_tema", ["Claro. ¿Qué quieres hacer ahora?"]],
  [/^(?:cancela eso|dejalo|olvidalo)$/, "solicitud_negada", ["De acuerdo. Si quedó una confirmación pendiente, puedes cancelarla en su tarjeta."]],
];

const denied = new Set(["acceso_no_autorizado", "accion_no_autorizada"]);
const technicalSkip = new Set(["saludo", "navegacion", "tutorial", "aclarar", "orientacion"]);
const advanced = /\b(?:compara\w*|contrasta\w*)\b.*\b(?:sopesa\w*|evalua\w*|justifica\w*)\b.*\b(?:riesgos?|criterios?|alternativas?)\b/;
const negative = /^(?:pero )?(?:mejor |por favor )?no (?:no )?(?:(?:quiero|necesito) (?:que |(?:generar|crear|preparar|ejecutar|abrir|mostrar|publicar)\b)|(?:me )?(?:generes?|crees?|prepares?|ejecutes?|abras?|muestres?|publiques?|emitas?|guardes?|actualices?|modifiques?|borres?|revises?|compares?|analices?)\b)/;
const report = /^(?:(?:quiero|necesito) (?:generar|preparar|hacer)|(?:genera|prepara|haz)(?:me)?) (?:un |el )?informe$/;
const vagueHelp = /^(?:puedes ayudarme|me (?:puedes ayudar|ayudas|echas una mano)|necesito ayuda)(?: por favor)?$/;
const delegate = /^(?:puedes|podrias) (?:hacerlo|encargarte de eso)(?: por mi)?$/;
const priorities = ["capacidades", "identidad", "agradecimiento", "comentario", "despedida", "confirmacion_conversacional", "saludo"];
const moduleTopics = {
  publico: { directorio: "buscar perfiles públicos en el Directorio", cuenta: "registrarte o recuperar tu cuenta",
    verificacion: "verificar un certificado" },
  graduados: { ficha: "actualizar tu ficha profesional y exportar tu CV", cartas: "preparar una carta de presentación" },
  admin: { banners: "trabajar con diseños en Banner Studio", "certificados-studio": "trabajar con plantillas y revisar un lote de certificados" },
};

function capabilityText({ scope, screen, features, conversation, describe }) {
  if (scope === "admin" && screen === "banners" && features?.banner) {
    return "En Banner Studio puedo preparar una vista previa con tu imagen y guardar un borrador si lo confirmas. Puedes publicarlo desde el editor.";
  }
  if (scope === "admin" && screen === "certificados-studio" && features?.certificates) {
    return "Puedo revisar un CSV de participantes con una plantilla activa y pasar el lote a Certificate Studio. La emisión se confirma en el estudio.";
  }
  if (describe) return describe();
  const modules = moduleTopics[scope] ?? {};
  const topic = Object.hasOwn(modules, screen) ? modules[screen] : conversation.topics?.[scope];
  return topic ? "Puedo orientarte sobre " + topic + "." : "Puedo ayudarte a encontrar información y seguir los pasos disponibles en tu sesión.";
}
export const contextBytes = value => Buffer.byteLength(JSON.stringify(value));

export async function boundedRead(signal, read) {
  signal.throwIfAborted();
  let abort;
  try {
    const expired = new Promise((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
    });
    return await Promise.race([expired, read()]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

export function localInteraction(query, options) {
  const { scope, voice = false, variant = 0, conversation = defaultConversation } = options;
  const phrase = addressedPhrase(query, conversation);
  const opening = conversationalOpening.exec(phrase)?.[0];
  const request = opening ? phrase.slice(opening.length + 1) : phrase;
  if (negative.test(request)) return { intent: "solicitud_negada", text: "De acuerdo. Omitiré esa operación." };
  if (report.test(request)) return { intent: "aclarar", required: ["tema", "objetivo"],
    clarification: "¿Sobre qué tema es el informe y para qué lo necesitas?" };
  if (vagueHelp.test(request)) return { intent: "aclarar", required: ["tarea"],
    clarification: "Claro. ¿Qué estás intentando hacer?" };
  if (scope === "graduados" && /^(?:como|en que) (?:me puedes ayudar|puedes ayudarme) con mi ficha(?: profesional)?$/.test(request)) {
    return { intent: "capacidades", text: capabilityText({ ...options, screen: "ficha", conversation }) };
  }
  if (delegate.test(request)) {
    if (options.hasTopic) return { intent: "orientacion", text: "Puedo ayudarte con esa tarea. Si quieres que prepare algo, dime qué necesitas y te indicaré qué puedo hacer desde tu sesión." };
    return { intent: "aclarar", clarification: "¿Qué tarea necesitas que prepare o te ayude a resolver?" };
  }
  const match = interactions.find(([pattern]) => pattern.test(phrase) || pattern.test(request));
  if (!match) return null;
  const [, intent, texts] = match;
  if (texts) return { intent, text: texts[variant % texts.length] };
  const place = conversation.institution ? ` en ${conversation.institution}` : "";
  if (intent === "saludo") {
    const greeting = /^(buenos dias|buen dia|buenas tardes|buenas noches)\b/.exec(phrase)?.[1];
    const display = { "buenos dias": "Buenos días", "buen dia": "Buen día", "buenas tardes": "Buenas tardes", "buenas noches": "Buenas noches" };
    return { intent, text: greeting ? `¡${display[greeting]}! ¿En qué te ayudo?` : "¡Hola! ¿En qué te ayudo?" };
  }
  if (intent === "identidad") return { intent, text: "Soy " + conversation.name + ", tu asistente" + place + "." };
  if (intent === "microfono") return { intent, text: voice && scope !== "publico"
    ? "Pulsa el micrófono junto al campo de texto y concede el permiso del navegador. Habla y pulsa Enviar dictado. Puedes cancelarlo con el otro botón."
    : "Puedes comprobar el micrófono desde los ajustes de sonido de tu dispositivo." };
  return { intent, text: capabilityText({ ...options, conversation }) + " ¿Qué necesitas hacer?" };
}

export function conversationTurn(query, options) {
  const whole = localInteraction(query, options);
  if (whole) return { local: whole };
  const social = new Map();
  let start = 0;
  const aliases = options.conversation?.aliases ?? defaultConversation.aliases;
  // El resto conserva las palabras y la puntuación originales para buscar en las guías.
  for (const split of query.matchAll(/[?!;,.\n]+|\s+y(?:\s+tambi[eé]n)?\s+/giu)) {
    const clause = query.slice(start, split.index).trim();
    if (!clause || (social.size && aliases.includes(normalize(clause)))) {
      start = split.index + split[0].length;
      continue;
    }
    const part = localInteraction(clause, options);
    if (!part || !priorities.includes(part.intent)) continue;
    social.set(part.intent, part);
    start = split.index + split[0].length;
  }
  if (!social.size) return {};
  const remainder = query.slice(start).trim();
  const tail = localInteraction(remainder, options);
  if (tail && priorities.includes(tail.intent)) social.set(tail.intent, tail);
  const greeting = social.has("saludo") ? "¡Hola!" : "";
  const identity = social.get("identidad")?.text;
  if (remainder && (!tail || !priorities.includes(tail.intent))) {
    const abilities = social.has("capacidades") ? capabilityText({ ...options, conversation: options.conversation ?? defaultConversation }) : "";
    return { query: remainder, local: tail, lead: [greeting, identity, abilities, social.get("agradecimiento")?.text].filter(Boolean).join(" ") };
  }
  const best = social.get(priorities.find(intent => social.has(intent)));
  const opening = greeting && best.intent !== "saludo" ? greeting + " " : "";
  return { local: { ...best, text: opening + (best.intent === "capacidades" && identity ? identity + " " : "") + best.text } };
}

export function needsComposition(context, preferences = {}) {
  const { intent } = context;
  if (!context.evidence || context.evidence.linkedStep || context.tour || intent.reason === "practica_banner" || technicalSkip.has(intent.intent)) return false;
  if (preferences.formato === "breve" || intent.brief || intent.simplification || intent.finishedStep) return false;
  return preferences.formato === "detallado" || Boolean(intent.continuation)
    || /\b(explic\w*|diferencia\w*|compar\w*|compatib\w*|implica\w*|por que|junto con|ademas|despues de)\b/.test(intent.phrase);
}

export function escalation(context, preferences, { calls, remainingBytes, expired }) {
  if (!needsComposition(context, preferences) || context.intent.nextStep || context.intent.reason === "assistant_studio_pendiente") return null;
  const { best, desired, sections } = context.evidence;
  const { intent } = context;
  // Coincidencia lexical y cobertura de secciones son evidencia ordinal, sin significado probabilístico.
  if (!best.primary && best.hits < 2) return null;
  if (!intent.compound && !intent.continuation && /^(?:explicame |me explicas )?como\b/.test(intent.phrase)
      && sections.some(section => section.section === desired)) return null;
  const level = advanced.test(context.intent.phrase) && context.evidence.related?.length ? 3 : 2;
  const reason = expired ? "tiempo_agotado" : !calls ? "presupuesto_escalamiento"
    : remainingBytes <= 0 ? "presupuesto_contexto" : null;
  return { level, reason };
}

export function decisionSettings(env = {}) {
  const integer = (key, min, max, fallback) => {
    const raw = env["ASSISTANT_DECISION_" + key];
    const value = Number(raw);
    return /^\d+$/.test(String(raw)) && value >= min && value <= max ? value : fallback;
  };
  return Object.freeze({ maxBytes: integer("MAX_BYTES", 64, 24576, 24576),
    maxSteps: integer("MAX_STEPS", 1, 5, 5), timeMs: integer("TIME_MS", 1, 8000, 4500),
    calls: integer("SIMULATED_CALLS", 0, 1, 1), localCalls: integer("LOCAL_CALLS", 0, 1, 1),
    compact: env.ASSISTANT_INFERENCE_COMPACT !== "false" });
}

export class DecisionMetrics {
  #totals = { requests: 0, recommended: [0, 0, 0, 0], resolved: [0, 0, 0, 0], avoided: 0,
    reasons: {}, latencyMs: { total: 0, max: 0 }, contextBytes: 0, providerContextBytes: 0,
    estimatedInputTokens: 0, simulatedInvocations: 0, localInvocations: 0, externalInvocations: 0,
    providerMeasuredTokens: null, sentContextBytes: 0, cacheHits: 0, providerErrors: 0, cancellations: 0,
    estimatedProviderMicros: null, billedTokens: null };
  #samples = new Float64Array(1024);

  snapshot() {
    const totals = structuredClone(this.#totals);
    const sorted = this.#samples.slice(0, Math.min(totals.requests, this.#samples.length)).sort();
    for (const percentile of [50, 95]) {
      totals.latencyMs["p" + percentile] = sorted[Math.ceil(sorted.length * percentile / 100) - 1] ?? null;
    }
    return totals;
  }

  record(decision, { elapsedMs, localBytes, providerBytes, estimatedTokens, invocations, localInvocations = 0,
    sentBytes = 0, usage, cached, providerError, simulatedInvocations = invocations }) {
    const totals = this.#totals;
    this.#samples[totals.requests % this.#samples.length] = elapsedMs;
    totals.requests++;
    totals.recommended[decision.nivelRecomendado]++;
    totals.resolved[decision.nivelResuelto]++;
    if (!invocations) totals.avoided++;
    if (decision.abstencion) totals.reasons[decision.abstencion] = (totals.reasons[decision.abstencion] ?? 0) + 1;
    totals.latencyMs.total += elapsedMs;
    totals.latencyMs.max = Math.max(totals.latencyMs.max, elapsedMs);
    totals.contextBytes += localBytes + providerBytes;
    totals.providerContextBytes += providerBytes;
    totals.estimatedInputTokens += estimatedTokens;
    totals.sentContextBytes += sentBytes;
    totals.simulatedInvocations += simulatedInvocations;
    totals.localInvocations += localInvocations;
    if (localInvocations) totals.estimatedProviderMicros = 0;
    if (cached) totals.cacheHits++;
    if (providerError && providerError !== "cancelada") totals.providerErrors++;
    if (decision.abstencion === "cancelada") totals.cancellations++;
    if (usage) {
      totals.providerMeasuredTokens ??= { input: 0, output: 0 };
      totals.providerMeasuredTokens.input += usage.input;
      totals.providerMeasuredTokens.output += usage.output;
    }
  }
}

export function decisionRecord({ scope, module, intent, response, skills = [], required, reason, next, steps = 0 }) {
  const skill = response.habilidad;
  const missing = skill?.campos ?? intent?.required ?? response.workflow?.missingFields ?? [];
  const clarification = Boolean(missing.length || response.aclaracion || skill?.estado === "aclaracion");
  const deniedOrUnresolved = denied.has(intent?.intent) || ["denegada", "sin_evidencia", "aclaracion"].includes(response.estado)
    || ["fallida", "parcial"].includes(skill?.estado) || clarification;
  const resolved = response.modoRespuesta === "hibrido_simulado" || response.modoRespuesta === "hibrido"
    ? next?.level ?? 2 : deniedOrUnresolved ? 1 : 0;
  const abstention = reason ?? (clarification ? "aclaracion" : response.estado === "sin_evidencia" ? "sin_evidencia"
    : response.estado === "denegada" ? "operacion_restringida" : ["fallida", "parcial"].includes(skill?.estado) ? "ejecucion_incompleta" : null);
  const tools = response.workflow?.steps?.map(step => step.action?.tool).filter(Boolean) ?? [];
  if (response.accion?.tool) tools.push(response.accion.tool);
  return { version: 1, intencion: skill ? "ejecucion_skill" : tools.length ? "accion_local" : intent?.intent ?? response.intencion ?? "accion_local",
    nivelRecomendado: next?.level ?? resolved, nivelResuelto: resolved,
    ambito: scope, contexto: { modulo: module ?? null, continuidad: Boolean(intent?.continuation) },
    evidenciaClasificacion: { tipo: intent?.local ? "patron_controlado" : tools.length || skill ? "seleccion_local"
      : "reglas_de_intencion", motivo: intent?.reason ?? null, fuentes: (response.fuentes ?? []).length },
    skillsCandidatas: [...new Set([...skills, ...(skill?.pasos ?? []).map(step => step.id).filter(Boolean)])],
    herramientasCandidatas: [...new Set(tools)], datosRequeridos: required ?? missing, datosFaltantes: missing,
    motivo: next?.reason ?? intent?.reason ?? abstention ?? (next ? "composicion_con_evidencia" : "resolucion_local"),
    necesitaAclaracion: clarification, necesitaEscalamiento: Boolean(next), abstencion: abstention, pasos: steps };
}
