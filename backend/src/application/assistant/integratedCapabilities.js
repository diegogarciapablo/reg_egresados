import { assistantPhrase } from "./intentRouter.js";

const capabilities = {
  publico: [
    ["cuenta", "publico.registro", "Registro", /\b(?:registrarme|registrarse|me registr(?:o|aria)|cre(?:ar|o) (?:una |mi )?cuenta|darme de alta)\b/,
      "Abre Registro y completa el formulario con tus datos."],
    ["inicio-sesion", "publico.login", "Iniciar sesión", /\b(?:inici\w* sesion|ingresar al sistema|entrar a mi cuenta)\b/,
      "Introduce tu correo y contraseña y pulsa Ingresar al sistema."],
    ["inicio-sesion", "publico.recuperacion", "Recuperar contraseña", /\b(?:recuper\w* (?:mi |la )?contrasena|olvide (?:mi |la )?contrasena)\b/,
      "Abre Recuperar contraseña y solicita el enlace para tu cuenta."],
    ["comunidad", "publico.foro", "Foro de ayuda técnica", /\b(?:foro|consulta tecnica)\b/,
      "Abre el Foro de ayuda técnica para buscar o leer consultas de la Comunidad."],
    ["comunidad", "publico.buzon", "Buzón", /\b(?:buzon|envi\w* (?:una )?sugerencia)\b/,
      "Abre el Buzón de Comunidad para consultar el formulario de sugerencias."],
    ["directorio", "publico.directorio", "Directorio", /\b(?:directorio|(?:busc\w*|busk\w*|encontr\w*|localiz\w*|consult\w*) (?:a )?(?:(?:un[oa]?|los|las) )?(?:perfiles? de )?graduad[oa]s?)\b/,
      "Abre el Directorio para buscar perfiles públicos."],
    ["posgrados", "publico.posgrados", "Posgrados", /\b(?:posgrados?|postgrados?|maestrias?|doctorados?)\b/,
      "Consulta la oferta publicada en Posgrados."],
    ["verificacion", "publico.verificacion", "Verificar certificado", /\b(?:verific\w*|valid\w*|folio)\b.*\bcertificad\w*\b/,
      "Abre Verificar certificado e introduce el código del documento."],
    ["radiografia", "publico.radiografia", "Radiografía Laboral", /\b(?:radiografia laboral|estadisticas (?:laborales|de graduados))\b/,
      "Consulta los indicadores agregados disponibles en Radiografía Laboral."],
  ],
  graduados: [
    ["ficha", "graduados.ficha", "Mi ficha", /\bmis? proyec?tos?\b/,
      "En Mi ficha, abre Proyectos, pulsa Agregar proyecto, completa los campos y guarda los cambios."],
    ["ficha", "graduados.ficha", "Mi ficha", /\b(?:visibilidad|privacidad|(?:informacion|datos|perfil|ficha)\b.*\bpublic\w*|hacer public\w*)\b/,
      "En Mi ficha, previsualiza los datos que mostraría tu ficha y revisa su visibilidad. Para aparecer en el Directorio, pulsa Solicitar publicar ficha. Gestión debe revisar la solicitud. Si tu ficha ya está publicada, puedes ocultarla desde la misma pantalla."],
    ["ficha", "graduados.ficha", "Mi ficha", /\b(?:experienc\w*|extracto|resumen profesional|cargo actual)\b/,
      "En Mi ficha, revisa el cargo y el resumen en la sección general. Para añadir una experiencia, abre Experiencia, elige la pestaña correspondiente y usa Guardar experiencias."],
    ["ficha", "graduados.ficha", "Mi ficha", /\b(?:mi (?:ficha|perfil)|cv|curriculum)\b/,
      "Abre Mi ficha para revisar o actualizar tu perfil. Desde allí también puedes exportar tu CV."],
    ["cartas", "graduados.cartas", "Cartas de presentación", /\b(?:cartas? de presentacion)\b/,
      "Abre Cartas de presentación para preparar o revisar tus borradores."],
  ],
  admin: [
    ["radiografia", "publico.radiografia", "Radiografía Laboral", /\b(?:estadisticas?|indicadores?|radiografia laboral)\b/,
      "En Radiografía Laboral puedes consultar indicadores agregados de trayectoria y cobertura laboral, cuando hay datos suficientes. ¿Te interesan esos indicadores o buscas un informe de un tema específico?"],
    ["perfiles", "admin.perfiles", "Graduados", /\b(?=.*\b(?:registr\w*|ajreg\w*|agreg\w*|cre\w*|altas?)\b)(?=.*\bgraduad[oa]s?\b)/,
      "El graduado crea su cuenta y completa el Registro. Después puedes abrir Graduados en Gestión para revisar y moderar su ficha."],
    ["perfiles", "admin.perfiles", "Graduados", /\b(?:moder\w*|revis\w*|aprob\w*)\b.*\bfichas?\b/,
      "En Graduados, busca la ficha y abre Revisar Ficha. Desde allí puedes enviar una observación o guardar y aprobar tras revisar su visibilidad."],
    ["catalogos", "admin.tecnologias", "Habilidades técnicas", /\b(?:tecnologias?|habilidades tecnicas)\b/,
      "Abre Habilidades técnicas en Gestión para revisar o añadir tecnologías al catálogo."],
    ["catalogos", "admin.habilidades", "Habilidades personales", /\bhabilidades personales\b/,
      "Abre Habilidades personales en Gestión para revisar o editar su catálogo."],
    ["banners", "admin.banners", "Banner Studio", /\b(?:banner\w*|carrusel)\b/,
      "Abre Banner Studio para preparar y revisar el diseño. La publicación se realiza en el editor."],
    ["certificados-studio", "admin.certificados", "Certificate Studio", /\b(?:certificad\w*|diplomas?)\b/,
      "Abre Certificate Studio. Elige una plantilla y el tipo de emisión, individual o por lote. Revisa el resultado y confirma la emisión en el estudio."],
    ["posgrados", "admin.posgrados", "Posgrados", /\b(?:posgrados?|postgrados?|maestrias?)\b/,
      "Abre Gestión de posgrados para revisar los programas."],
  ],
};

const contextualQuestion = /^(?:y )?(?:como (?:lleno|yeno|relleno|completo) (?:mis datos|(?:el|este) formulario|esto)|que (?:pongo|escribo) aqui|que hago (?:aqui|ahora|en esta seccion)|que (?:datos?|informacion) necesito(?: aqui)?|como (?:continuo|avanzo|sigo)|cual es el siguiente paso|que (?:datos? )?me falta(?:n)?|ayudame a (?:completar|llenar) (?:esto|mis datos|(?:el|este) formulario))(?: por favor)?$/;
const factQuestion = /^(?:en )?(?:cuando|cuanto (?:cuesta|vale|dura)|cual es (?:el (?:precio|costo|plazo)|la fecha)|que (?:fecha|precio|costo|requisitos?))\b/;

const screenHelp = {
  publico: {
    "inicio-sesion": "Introduce tu correo y contraseña y pulsa Ingresar al sistema. Si olvidaste la contraseña, abre el enlace de recuperación.",
    directorio: "Usa Buscar por texto o ajusta los filtros, luego pulsa Buscar para ver los perfiles públicos.",
    posgrados: "Usa Buscar programa y abre el programa que te interesa para consultar su ficha.",
    comunidad: "Elige la sección que necesitas. En el Foro de ayuda técnica puedes consultar preguntas, en Propuestas puedes revisar iniciativas y en el Buzón encontrarás el formulario de sugerencias.",
    verificacion: "Introduce el código de verificación UAJ del documento y pulsa Verificar código.",
    radiografia: "Revisa los indicadores agregados que aparecen en la pestaña Radiografía laboral. Si te interesa uno, dime cuál.",
  },
  graduados: {
    cartas: "Pulsa Nueva carta, completa los datos del remitente y la vacante y sigue con Continuar. Puedes revisar la vista previa antes de guardar o imprimir.",
    comunidad: "Abre el Foro de ayuda técnica para buscar consultas o participar. En Propuestas puedes revisar las iniciativas publicadas.",
  },
  admin: {
    gestion: "Abre el menú Gestión y elige el módulo que quieres usar, por ejemplo Graduados, Banner Studio o Certificate Studio.",
    perfiles: "Busca al graduado y pulsa Revisar Ficha en su fila. Desde allí puedes revisar la información y decidir el siguiente paso.",
    catalogos: "Elige el catálogo que quieres revisar, como tecnologías o habilidades personales, y busca primero la entrada por su nombre.",
    comunidad: "En Gestión de Comunidad, abre el buzón para revisar sugerencias o el listado de propuestas para consultar su estado.",
  },
};

const profileHelp = {
  general: "Revisa tus datos en la sección general y usa Continuar para pasar a la siguiente etapa.",
  skills: "Revisa tus habilidades técnicas y personales. Usa el botón de guardar de cada grupo para conservar los cambios.",
  languages: "Usa Agregar idioma y, al terminar, pulsa Guardar idiomas.",
  experiences: "Elige la pestaña de experiencia que corresponda, agrega la entrada y pulsa Guardar experiencias.",
  projects: "Pulsa Agregar proyecto, completa sus campos y luego pulsa Guardar proyectos.",
  certificates: "Usa Agregar formación y luego pulsa Guardar formación académica.",
  review: "Revisa los cambios y usa Guardar todas las modificaciones de la ficha cuando estés listo.",
};

export const statisticsDestination = "publico.radiografia";

export function integratedCapabilities(scope, catalog, screen, publicCatalog) {
  const getDestination = id => catalog.navigation.get(id) ??
    (scope === "admin" && id === statisticsDestination ? publicCatalog?.navigation.get(id) : undefined);
  const enabled = capabilities[scope].filter(([, id]) => getDestination(id));
  const current = Object.hasOwn(screenHelp[scope], screen) ? screenHelp[scope][screen]
    : enabled.find(([module]) => module === screen)?.[4];
  const destinations = [...new Set(enabled.map(([, , title]) => title))];
  return {
    describe: () => current ?? "Puedo orientarte y abrir estos destinos disponibles en tu sesión: " + destinations.join(", ") + ".",
    match(query, section, previousTopic) {
      const phrase = assistantPhrase(query);
      if (contextualQuestion.test(phrase)) {
        if (scope === "graduados" && screen === "ficha") {
          return Object.hasOwn(profileHelp, section) ? { text: profileHelp[section] }
            : { text: "Puedo orientarte en ese paso.", clarification: "¿En qué sección de Mi ficha estás y qué quieres completar?" };
        }
        if (current) return { text: current };
        return { text: "Puedo orientarte en ese paso.", clarification: "¿Qué pantalla o formulario tienes abierto y qué paso quieres completar?" };
      }
      const subject = previousTopic ?? phrase;
      if (factQuestion.test(phrase) || factQuestion.test(subject)) return null;
      const entry = enabled.find(([, , , match]) => match.test(subject));
      if (!entry) return null;
      const [, id, titulo, , text] = entry;
      return { text, link: { id, titulo, ruta: getDestination(id).ruta } };
    },
  };
}
