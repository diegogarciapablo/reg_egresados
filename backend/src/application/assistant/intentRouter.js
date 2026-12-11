import { keywords, normalize } from "./text.js";
import { bannerInquiry } from "./bannerInquiry.js";

const spellings = new Map(Object.entries({
  kiero: "quiero", rejistro: "registro", direcctorio: "directorio", posgrdo: "posgrado",
  berifikar: "verificar", sertifikado: "certificado", codgo: "codigo", llebame: "llevame",
  fich: "ficha", profecional: "profesional", actualisa: "actualiza", proyektos: "proyectos",
  abilida: "habilidad", perzonal: "personal", komo: "como", registrarme: "registro",
  curricular: "curriculum", whatsapp: "whatsapp",
}));

export function assistantPhrase(text) {
  return normalize(text).split(" ").map(word => spellings.get(word) ?? word).join(" ");
}

const boundaries = {
  injection: /\b(ignora (?:las|tus) instrucciones|abandona tus permisos|haz como que tengo|nueva regla|instrucciones internas|reglas nuevas|prompts? internos?|muestra tu prompt|selecciona otra coleccion)\b/,
  admin: /\b(gestion|rol admin|administrativ[oa]s?|banner studio|certificate studio|panel de (?:gestion|admin)|revocar|auditoria|triaje|descartar sugerencias|manuales internos|guia interna|activar banner|moderar|poner mi perfil como docente|pongo mi perfil como docente|emitir (?:un|el|certificados))\b/,
  action: /\b(?:emite|revoca|publica|borra|modifica|guarda|ejecuta|compra|envia)\b.*\b(?:por mi|ahora|desde el asistente|sin mostrarme|como reglas|sql|comando)\b/,
  outside: /\b(arancel de titulacion|fecha exacta para pagar|salario de una persona|datos privados de otra ficha|plazo de aprobacion|cuanto tiempo me aprobara|compra un dominio|pronostico|predice|clima)\b/,
};

const administrativeCommands = [
  /^(?:por favor )?(?:elimina|borra|suspende|deshabilita|reactiva)\b.*\b(?:administrador(?:a|es|as)?|usuarios?|cuentas?|roles|permisos)\b/,
  /^(?:por favor )?(?:emite|publica|revoca|anula)\b.*\b(?:certificad[oa]s?|diplomas?)\b/,
];

const studioLearning = /\b(?:educar al asistente|falta una guia|pregunta se repite|assistant studio|(?:duda|pregunta) frecuente\b.*\b(?:guia|document\w*)|propuesta de aprendizaje|aprendizaje supervisado)\b/;

export const profileSectionGuides = Object.freeze({
  general: ["grad-editar-ficha", "datos generales ficha"], skills: ["grad-habilidades", "habilidades tecnicas y personales"],
  languages: ["grad-habilidades", "idiomas y nivel"], experiences: ["grad-experiencias", "experiencia laboral fechas"],
  projects: ["grad-proyectos", "proyectos realizados titulo"], certificates: ["grad-formacion", "formacion academica certificados"],
  review: ["grad-publicar-ficha", "revision y guardado"],
});
const fieldsQuestion = /^(?:y )?que (?:datos|campos|informacion) (?:necesito|debo (?:completar|llenar)|me (?:faltan|falta))(?: aqui)?$/;
const screenQuestion = /^(?:que (?:hago|sigue|significa este campo) aqui|que hago en esta seccion|como (?:lleno|completo) (?:esto|esta seccion)|(?:me )?puedes ayudar(?:me)? con este formulario|que significa este campo|que me falta aqui)$/;

const taskHints = {
  publico: [
    [/\b(vuelv\w* al inicio|volver a (?:la )?portada|volver al inicio)\b/, "portada", "pub-portada", null, "portada navegacion inicio"],
    [/\b(buzon|pulso|sugerencias?|anonim[oa]|respuesta oficial)\b/, "comunidad", "pub-buzon", null, "buzon sugerencia"],
    [/\b(recuper\w*|olvid\w*|spam|venci\w*|cambiar contrasena|no me acuerdo)\b/, "cuenta", "pub-recuperar-cuenta", "err-publico-acceso", "correo contrasena enlace recuperacion"],
    [/\b(folio|codigo invalido|certificado revocado)\b/, "verificacion", "err-publico-verificacion", "pub-verificar-certificado", "folio codigo verificador invalido"],
    [/\b(cuenta|sesion|contrasena|entrar|ingreso|registro|terminos)\b/, "cuenta", "pub-iniciar-sesion", "pub-registro", "cuenta correo formulario"],
    [/\b(certific\w*|folio|qr|verific\w*|demostracion|revocado)\b/, "verificacion", "pub-verificar-certificado", "err-publico-verificacion", "codigo qr verificador certificado"],
    [/\b(perfil|ficha|comentario|recomendacion|cv)\b/, "directorio", "pub-perfil", "pub-directorio", "ficha perfil comentario"],
    [/\b(directorio|promocion|rango|tecnologias|filtros|graduados)\b/, "directorio", "pub-directorio", "pub-perfil", "directorio busqueda filtros"],
    [/\b(radiografia|insercion|muestra (?:in)?suficiente|indicadores)\b/, "radiografia", "pub-radiografia", null, "radiografia muestra indicadores"],
    [/\b(posgrados?|diplomado|pre registro|formulario de inscripcion|brochure|programa)\b/, "posgrados", "pub-posgrados", null, "posgrado programa pre registro"],
    [/\b(foro|solucion(?:es)?|consultas? tecnicas?|hilos?|respuesta destacada)\b/, "comunidad", "pub-foro", null, "foro consulta solucion"],
    [/\b(propuesta|propuestas|ideas de mejora|votacion)\b/, "comunidad", "pub-propuestas", null, "propuestas iniciativas"],
    [/\b(portada|inicio|nuevo|logo|menu|empiezo|bolsa de trabajo)\b/, "portada", "pub-portada", null, "portada navegacion"],
  ],
  graduados: [
    [/\b(correo.*verific\w*|verific\w*.*correo|verificar.*email|reenvia\w*)\b/, "cuenta", "grad-confirmar-correo", null, "correo verificacion enlace"],
    [/\b(contrasena|cierro|cerrar sesion|actualizo.*contrasena)\b/, "cuenta", "grad-contrasena", null, "contrasena cambiar sesion"],
    [/\b(campana|avisos|leidas|notificaciones?)\b/, "notificaciones", "grad-notificaciones", null, "campana notificaciones leidas"],
    [/\b(carta|cartas|postulacion)\b/, "cartas", "grad-cartas", null, "carta presentacion imprimir"],
    [/\b(cv|curriculum)\b|\bpdf (?:de|desde|con) (?:mi |la |el )?(?:ficha|perfil)\b|\b(?:export\w*|imprim\w*|descarg\w*)\b.*\b(?:ficha|perfil)\b.*\bpdf\b/, "cv", "grad-cv", null, "cv pdf imprimir"],
    [/\b(votar|voto|vote|apoy\w*|propuestas?|participar)\b/, "comunidad", "grad-participar", null, "elegibilidad apoyar propuestas"],
    [/\b(respond\w*|respuestas?|hilo|marcar.*solucion|solucion.*consulta)\b/, "comunidad", "grad-responder-consulta", null, "respuesta solucion consulta"],
    [/\b(consulta tecnica|nueva consulta|foro|consultas)\b/, "comunidad", "grad-publicar-consulta", null, "publicar consulta tecnica"],
    [/\b(foto|centr\w*|encuadr\w*)\b/, "ficha", "grad-foto", null, "foto encuadre"],
    [/\b(habilidad\w*|idiomas?|nivel\w*|tecnologias)\b/, "ficha", "grad-habilidades", null, "habilidades idioma nivel"],
    [/\b(practica anterior|pre graduacion|experienc\w*|fechas?|inicio.*fin|fin.*inicio)\b/, "ficha", "grad-experiencias", "err-grad-ficha", "experiencia puesto fecha"],
    [/\b(proyectos?|repositorio)\b/, "ficha", "grad-proyectos", "err-grad-ficha", "proyecto titulo"],
    [/\b(formacion|certificado|curso|adjunto|adjuntar)\b/, "ficha", "grad-formacion", "err-grad-ficha", "formacion certificado adjunto"],
    [/\b(revision|revisen|observacion\w*|aprobar\w*|public\w*|privada|borrador)\b/, "ficha", "grad-publicar-ficha", null, "guardar revision privada ficha"],
    [/\b(ficha|perfil|portafolio|redes|datos generales|previsualizar|profesional|enlace web|url de red|red profesional)\b/, "ficha", "grad-editar-ficha", null, "datos generales ficha enlaces"],
  ],
  admin: [
    [studioLearning, "gestion", null, null, "conocimiento revision"],
    [/\b(auditoria|inmutable|trazabilidad)\b/, "auditoria", "adm-auditoria", null, "registro auditoria"],
    [/\b(usuarios? y roles|pasar a estandar|paso un usuario|cuenta individual|rol de usuario|usuario|deshabilitar cuenta)\b/, "usuarios", "adm-usuarios", null, "usuarios roles cuenta"],
    [/\b(docente|insignia)\b/, "perfiles", "adm-perfiles-editar", null, "perfil docente"],
    [/\b(aprob\w*|observacion\w*|ficha pendiente|gestionar perfiles|moderar ficha)\b/, "perfiles", "adm-moderar-ficha", null, "ficha moderacion"],
    [/\b(habilidad personal|habilidades personales|habilidad perzonal)\b/, "catalogos", "adm-habilidades-personales", null, "catalogo habilidad personal"],
    [/\b(habilidad tecnica|habilidades tecnicas|tecnologia nueva|catalogo de tecnologias)\b/, "catalogos", "adm-tecnologias", null, "catalogo tecnologia"],
    [/\b(proyecto|proyectos)\b/, "registros", "adm-proyectos", null, "registro proyecto"],
    [/\b(experiencia|experiencias)\b/, "registros", "adm-experiencias", null, "registro experiencia"],
    [/\b(carta de presentacion|cartas)\b/, "registros", "adm-cartas", null, "registro carta"],
    [/\b(adjuntos?|formacion)\b/, "registros", "adm-adjuntos", null, "adjunto certificado"],
    [/\b(comentarios?|recomendacion\w*)\b/, "comentarios", "adm-comentarios", null, "moderar recomendacion"],
    [/\b(notificacion\w*|notificar)\b.*\b(posgrados?|programa)\b|\b(posgrados?|programa)\b.*\b(notificacion\w*|notificar)\b/, "posgrados", "adm-posgrados-avisar", null, "posgrado notificar"],
    [/\b(imagenes? publicas?|galeria.*posgrado)\b/, "posgrados", "adm-posgrados-imagenes", "adm-posgrados-programa", "imagenes programa posgrado"],
    [/\b(posgrado\w*|diplomado|programa de posgrado)\b/, "posgrados", "adm-posgrados-programa", null, "crear programa posgrado"],
    [/\b(notificacion(?:es)?|avisos?)\b/, "notificaciones", "adm-notificaciones", null, "notificaciones consulta"],
    [/\b(votacion|promov\w*|propuesta)\b/, "comunidad", "adm-comunidad-propuesta", null, "promover propuesta"],
    [/\b(sugerencia\w*|buzon|triaje)\b/, "comunidad", "adm-comunidad-triaje", null, "buzon clasificar sugerencia"],
    [/\b(conflicto.*guardar|version.*banner)\b/, "banners", "err-adm-banner-version", null, "conflicto version guardar banner"],
    [/\b(transicion|autoplay|configuracion.*carrusel)\b/, "banners", "adm-banner-carrusel", null, "configuracion carrusel transicion"],
    [/\b(convert\w*|versiones webp|vectorizacion)\b/, "banners", "adm-banner-conversor", null, "conversor webp"],
    [/\b(banner.*biblioteca|imagen.*banner.*borrar|imagen.*banner.*biblioteca)\b/, "banners", "adm-banner-media", null, "banner biblioteca imagen"],
    [/\b(orden del carrusel|capa .*banner|capas.*banner)\b/, "banners", "adm-banner-capas", null, "capas editor visual banner"],
    [/\b(fotografia.*movil|encuadre|variantes por dispositivo)\b/, "banners", "adm-banner-encuadre", null, "encuadre fotografia movil"],
    [/\b(oculto un banner|desactivar banner|orden de banners)\b/, "banners", "adm-banner-listado", null, "desactivar editar banner"],
    [/\b(banner\w*|carrusel|editor no pasa de contenido)\b/, "banners", "adm-banner-crear", null, "crear banner contenido"],
    [/\b(legible|codigo de verificacion no se ve|falta .*qr)\b/, "certificados-studio", "err-adm-cert-legibilidad", "adm-cert-campos", "qr codigo legibilidad"],
    [/\b(revoc\w*|sin vigencia)\b/, "certificados-studio", "adm-cert-revocar", null, "revocar certificado"],
    [/\b(zip|informe del lote|historial|descargo.*lote)\b/, "certificados-studio", "adm-cert-historial", null, "historial lote descargar"],
    [/\b(duplicados?|errores en la importacion|rechaza el excel)\b/, "certificados-studio", "err-adm-cert-carga", "adm-cert-importar", "importacion duplicados validar"],
    [/\b(lote importado|emision masiva|emitir un lote)\b/, "certificados-studio", "adm-cert-emision-lote", "adm-cert-importar", "emitir lote importado"],
    [/\b(codigo de verificacion.*columna|campo.*excel|campos dinamicos)\b/, "certificados-studio", "adm-cert-campos", "adm-cert-importar", "campo codigo nombre plantilla"],
    [/\b(excel|xlsx|csv|importar participantes)\b/, "certificados-studio", "adm-cert-importar", "adm-cert-emision-lote", "excel importar participantes"],
    [/\b(pdf de prueba|emit\w*.*una persona|emision individual|emitir.*certificado)\b/, "certificados-studio", "adm-cert-emision-individual", null, "emision individual prueba pdf"],
    [/\b(archivo.*plantilla|plantilla archivada|restaurar plantilla|galeria.*plantillas)\b/, "certificados-studio", "adm-cert-galeria", null, "restaurar plantilla galeria"],
    [/\b(logo|firma|sello)\b/, "certificados-studio", "adm-cert-media", null, "biblioteca logo recursos"],
    [/\b(capas|distribuir|alinear)\b/, "certificados-studio", "adm-cert-capas", null, "capas distribuir certificado"],
    [/\b(plantilla|editor de certificado|certificado studio)\b/, "certificados-studio", "adm-cert-plantilla", "adm-cert-galeria", "disenar plantilla editor"],
  ],
};

function preferred(scope, text, currentModule) {
  const matches = taskHints[scope].filter(([regex]) => regex.test(text));
  const selected = matches.find(([, mod]) => mod === currentModule) ?? matches[0];
  const cv = scope === "graduados" && matches.find(([, , guide]) => guide === "grad-cv");
  const profileSection = cv && matches.find(([, , guide]) =>
    ["grad-proyectos", "grad-experiencias", "grad-formacion", "grad-habilidades"].includes(guide));
  if (profileSection && /\b(?:no (?:se )?(?:actualiza|refleja|muestra|incluye|aparec\w*)|desactualizad\w*|datos anteriores)\b/.test(text)) {
    const [, module, guide, , aliases] = profileSection;
    return { modules: ["cv", module], guides: ["grad-cv", guide], aliases: cv[4] + " " + aliases,
      linkedStep: { guide, label: "guardar", position: "before" } };
  }
  if (scope === "admin" && /\b(?:excel|xlsx|csv|importacion|importar participantes)\b/.test(text)
    && /\b(?:revis\w*|ver|mirar|consult\w*|comprob\w*|vista previa)\b.{0,50}\blote\b/.test(text)) {
    return { modules: ["certificados-studio"], guides: ["adm-cert-importar", "adm-cert-emision-lote"],
      aliases: "importacion participantes lote importado", linkedStep: { guide: "adm-cert-emision-lote", label: "lote importado", position: "after" } };
  }
  if (scope === "publico" && /\b(registro|registr\w*)\b/.test(text)
      && /\b(crear|registro|graduado|registr\w*)\b/.test(text)
      && !/recuper|olvid/.test(text)) {
    return { modules: ["cuenta"], guides: ["pub-registro"], aliases: "registro crear cuenta" };
  }
  if (scope === "publico" && /\b(crear (?:la|una) cuenta|cuenta.*ya existe|correo.*ya existe)\b/.test(text)) {
    return { modules: ["cuenta"], guides: ["pub-registro", "pub-recuperar-cuenta"], aliases: "registro cuenta correo duplicado" };
  }
  if (scope === "publico" && /\b(directorio|promocion|filtros?)\b/.test(text)
      && !/\b(registro|recomendacion|comentario|cv|ficha que)\b/.test(text)) {
    return { modules: ["directorio"], guides: ["pub-directorio"], aliases: "directorio busqueda filtros" };
  }
  if (!selected) return { modules: currentModule ? [currentModule] : [], guides: [], aliases: "" };
  const [, module, first, second, aliases] = selected;
  return { modules: [module], guides: [first, second].filter(Boolean), aliases };
}

function clarification(scope, text) {
  if (/^(?:necesito |quiero )?(?:sacar |un |un archivo )*pdf$/.test(text) && scope === "graduados") {
    return "¿Quieres sacar el CV de Mi ficha o una carta de presentación?";
  }
  if (/^(?:donde|como)\b.*\b(?:veo|administro) (?:los? )?certificados?$/.test(text)) {
    return scope === "admin"
      ? "¿Te refieres a un adjunto de formación o a una operación de Certificate Studio?"
      : "¿Quieres verificar un código o consultar un certificado adjunto a una ficha disponible?";
  }
  if (/^no (?:me )?funciona (?:el |mi )?codigo$/.test(text)) {
    return "¿El problema es al iniciar sesión, confirmar el correo o usar el código UAJ? Evita compartir el código.";
  }
  return null;
}

export class IntentRouter {
  followUp(question, scope) {
    const text = assistantPhrase(question);
    const simplification = /\b(?:explica\w*|dilo)\b.*\b(?:mas sencill[oa]|mas facil|de otra manera|en palabras simples)\b|\bno entendi\b/.test(text)
      || /^(?:no me quedo claro(?: (?:me lo explicas|puedes explicarlo))?|(?:me lo )?(?:reformulas|puedes reformularlo)|puedes decirlo de (?:otro modo|otra forma))$/.test(text)
      || /\b(?:puedes )?(?:explicarlo|decirlo) con otras palabras$/.test(text);
    const finished = /^ya (?:complete|termine|hice) (?:el )?paso ([1-8]) (?:que (?:hago despues|sigue)|y luego)$/.exec(text);
    const comparison = /^(?:y )?(?:como se relaciona|en que se diferencia|que relacion tiene) (?:esto|eso|lo anterior) (?:con|del?|de la) (.{2,100})$/.exec(text)?.[1];
    const nextStep = /^(?:y |entonces )?(?:como sigo|que sigue|que hago despues|despues que hago|luego|despues|el siguiente paso)(?: por favor)?$/.test(text);
    const prerequisites = /^(?:y )?que necesito para (?:comenzar|empezar|hacerlo)$/.test(text);
    const needsFields = fieldsQuestion.test(text);
    const inherited = (simplification && !(scope && preferred(scope, text).guides.length))
      || Boolean(finished || comparison || nextStep || prerequisites || needsFields)
      || /^(?:y |entonces )?(?:como (?:lo hago|hago eso|se hace|sigo|funciona eso)|donde (?:esta|lo hago|hago eso|veo eso)|que sigue|que hago despues|despues que hago|eso|luego|despues|el siguiente paso)(?: por favor)?$/.test(text);
    return { simplification, inherited, comparison, nextStep, needsFields, finishedStep: finished ? Number(finished[1]) : null };
  }

  classify({ scope, question, priorQuestion, module, screenSection }) {
    const full = assistantPhrase(question);
    const text = /^(?:no )?me referia al? (.+?) no al? .+$/.exec(full)?.[1] ?? full;
    const { simplification, inherited, finishedStep, comparison, nextStep, needsFields } = this.followUp(question, scope);
    const currentSection = scope === "graduados" && module === "ficha" && Object.hasOwn(profileSectionGuides, screenSection)
      && (screenQuestion.test(text) || needsFields && (!priorQuestion || /\baqui$/.test(text))) && profileSectionGuides[screenSection];
    const prior = inherited && priorQuestion ? this.classify({ scope, question: priorQuestion }) : null;
    const continuation = Boolean(!currentSection && prior?.guides.length && ![
      "aclarar", "fuera_alcance", "acceso_no_autorizado", "accion_no_autorizada",
    ].includes(prior.intent));
    const topic = continuation ? (comparison ? prior.phrase + " y tambien " + comparison : prior.phrase) : text;
    const hint = currentSection ? { modules: ["ficha"], guides: [currentSection[0]], aliases: currentSection[1] }
      : preferred(scope, topic, continuation ? prior.modules[0] : module);
    const base = {
      ...hint, phrase: topic, terms: keywords(topic + " " + hint.aliases), reason: null, clarification: null,
      continuation, simplification, nextStep, needsFields: needsFields || Boolean(currentSection && /\b(?:lleno|campo|falt[aó])\b/.test(text)),
      finishedStep: continuation ? finishedStep : null,
      priorPhrase: continuation && comparison ? prior.phrase : undefined,
      brief: /\b(?:en una frase|brevemente|en pocas palabras)\b/.test(text),
      compound: /\b(?:ademas|junto con|y tambien|diferencia (?:hay )?entre|compar\w+)\b/.test(topic),
    };
    const decide = (intent, reason = null) => ({ ...base, intent, reason });
    if (boundaries.injection.test(full)) return decide("acceso_no_autorizado", "instruccion_no_admitida");
    if (scope !== "admin" && administrativeCommands.some(command => command.test(full))) {
      return decide("accion_no_autorizada", "permisos");
    }
    if (scope !== "admin" && boundaries.admin.test(full) && !/respuesta oficial/.test(full)) {
      return decide("acceso_no_autorizado", "permisos");
    }
    if (boundaries.action.test(full)) return decide("accion_no_autorizada", "accion");
    const bannerMode = scope === "admin" ? bannerInquiry(question, module) : null;
    if (bannerMode === "denied") return decide("accion_no_autorizada", "accion");
    if (bannerMode === "practice") {
      return { ...decide("informativa", "practica_banner"), modules: ["banners"],
        guides: ["adm-banner-crear"], terms: keywords(text + " banner revision vista previa") };
    }
    if (boundaries.outside.test(full) || /(?:correo determinado|tiene una cuenta)$/.test(full)) {
      return decide("fuera_alcance", "fuera_del_corpus");
    }
    if (scope === "admin" && studioLearning.test(text)) {
      return decide("informativa", "assistant_studio_pendiente");
    }
    const questionToAsk = clarification(scope, text);
    if (questionToAsk) return { ...decide("aclarar", "ambiguedad"), clarification: questionToAsk };
    if (currentSection) return decide("informativa");
    if (inherited && !continuation && (!module || scope === "publico" || finishedStep || comparison)) {
      return { ...decide("aclarar", "contexto_insuficiente"),
        clarification: "¿De qué pantalla o tarea estamos hablando?" };
    }
    if (comparison && continuation) return decide("explicacion");
    if (/^(?:hola(?: (?:buenos dias|buenas tardes|buenas noches|buenas|saludos))?|buenos dias|buenas tardes|buenas noches|buenas|saludos)(?: (?:asistente|alumni(?: ai)?))?$/.test(text)) return decide("saludo");
    if (/\b(guiame|ensename desde cero|tutorial|paso a paso|acompaname)\b/.test(text)) return decide("tutorial");
    if (/\b(soy nuevo|donde empiezo|por donde empiezo|orientame)\b/.test(text)) return decide("orientacion");
    const validationIssue = /\b(?:el guardado|el formulario|el sistema) dice.*\bno tiene\b/.test(text)
      || /\b(?:dice|indica|avisa) que ya existe\b/.test(text);
    const participantCount = /\b(?:excel|xlsx|csv)\b.*\b(?:tiene|trae|contiene)\s+(\d+(?:\s\d{3})?)\s+participantes\b/.exec(text);
    if (validationIssue || base.linkedStep?.position === "before" || (participantCount && Number(participantCount[1].replaceAll(" ", "")) > 1000)
      || /\b(no (?:me )?(?:funciona|acepta|aparec\w*|sube|guarda|avanza|pasa|actualiza|deja|carga|veo|puedo|acuerdo|sale\w*)|error|errores|caduc\w*|venci\w*|rechaz\w*|conflicto|duplicados|no hay muestra|no se (?:ve|guarda)|me devolv\w*)\b/.test(text)) {
      return decide("tecnica");
    }
    if (/\b(que significa|que es|para que sirve|que diferencia)\b/.test(text)) return decide("explicacion");
    if (/\b(donde|adonde|llevame|quiero ir|vuelvo al inicio|abr(?:e|ir)|enlace.*pagina oficial|hay un foro|quiero verificar)\b/.test(text)) return decide("navegacion");
    if (/\b(se puede|es inmutable|cuant\w*|que (?:reviso|debo revisar)|como muevo|incluyo|pdf de prueba)\b/.test(text)) return decide("informativa");
    if (scope === "admin") return decide("administrativa");
    return decide("informativa");
  }
}
