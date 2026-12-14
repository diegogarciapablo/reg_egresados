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
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:que hace cada opcion|que significan las opciones|opciones de assistant studio|secciones de assistant studio|que hace assistant studio|como funciona assistant studio|para que sirve assistant studio)\b/,
      "Cada pestaña de Assistant Studio cumple una función (primero elige el «Ámbito de trabajo»: Público, Graduados o Gestión):\n1. Centro de control: muestra métricas de guías, skills, recorridos, consultas atendidas/sin evidencia, valoraciones y cambios editoriales recientes.\n2. Conocimiento: crea, edita y publica las guías Markdown que Farol usa como fuente oficial.\n3. Skills: define reglas pedagógicas o habilidades que indican a Farol cómo estructurar sus respuestas.\n4. Recorridos: arma tutoriales paso a paso anclados a elementos reales de la pantalla.\n5. Configuración: ajusta nombre, mensaje de bienvenida, tono, nivel de detalle, sugerencias y límites del asistente.\n6. Laboratorio: prueba preguntas ficticias (sin datos personales) contra el catálogo activo o un borrador.\n7. Aprendizaje: revisa señales de preguntas sin evidencia o valoraciones negativas para convertirlas en mejoras.\n8. Alumni Agent Studio: supervisa agentes, herramientas MCP, proveedores, consumo, flujos, seguridad y auditoría.\nSi quieres, pregúntame por cualquiera de ellas (por ejemplo: «¿Cómo creo una guía con ejemplo?» o «¿Cómo registro una skill?»).",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:centro de control)\b.*\b(?:assistant studio|farol|ambito|metricas|guias)\b|\b(?:que (?:es|hace|muestra|significa) (?:el )?centro de control)\b/,
      "El «Centro de control» de Assistant Studio muestra un resumen del ámbito elegido (Público, Graduados o Gestión):\n- Guías del catálogo, aprobadas para consulta local y pendientes.\n- Skills utilizables/deshabilitadas y recorridos interactivos.\n- Consultas atendidas, consultas sin evidencia y valoraciones (Útiles / No fueron útiles).\n- Tablas de versiones editoriales, uso por motor y cambios recientes.\nNo requiere llenar formularios: sirve para diagnosticar qué falta documentar o aprobar en ese ámbito.",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:guia|guias|conocimiento|borrador)\b.*\b(?:cre\w*|registr\w*|guard\w*|public\w*|llen\w*|rellen\w*|ejemplo|como|que hace|que es|significa|reindex\w*)\b|\b(?:cre\w*|registr\w*|guard\w*|public\w*|nueva|nuevo)\b.*\b(?:guia|conocimiento)\b/,
      "«Conocimiento» guarda las guías Markdown oficiales que Farol consulta.\nCómo registrar una guía paso a paso:\n1. Elige «Ámbito de trabajo» (Público, Graduados o Gestión) y abre la pestaña «Conocimiento».\n2. Pulsa «Nuevo borrador» (o «Consultar guía» → «Proponer revisión» si editas una existente).\n3. Completa los campos:\n   - Identificador: código único en minúsculas con guiones (ej.: adm-posgrados-nuevo).\n   - Título: nombre claro de la guía (ej.: Cómo crear un programa de posgrado).\n   - Módulo: selecciona el módulo correspondiente (ej.: posgrados).\n   - Destino autorizado: elige la ruta relacionada (ej.: /admin.html?entity=posgrados).\n   - Contenido Markdown: redacta secciones claras con encabezados ##.\n4. Pulsa «Previsualizar» y «Validar campos», luego «Guardar y publicar» (y «Reindexar» si actualizas el índice).\n\nEjemplo listo para rellenar:\n- Identificador: adm-posgrados-ejemplo\n- Título: Crear un programa de posgrado\n- Módulo: posgrados\n- Destino autorizado: /admin.html?entity=posgrados\n- Contenido Markdown:\n## Descripción\nExplica cómo registrar un programa de posgrado en el Panel de Gestión.\n## Procedimiento\n1. Abre Programas de Posgrado y pulsa + Agregar programa de posgrado.\n2. Completa Identidad, Fechas, Contenido e Imágenes y pulsa Crear Programa.\n## Resultado esperado\nEl programa queda listado y disponible según su estado.",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:skills?)\b.*\b(?:cre\w*|registr\w*|guard\w*|public\w*|llen\w*|rellen\w*|ejemplo|como|que hace|que es|significa|para que)\b|\b(?:cre\w*|registr\w*|nueva|nuevo)\b.*\b(?:skills?)\b|\b(?:que (?:es|son|hace|hacen|significa|significan) (?:las? |los? |una? )?skills?)\b/,
      "«Skills» define habilidades y reglas pedagógicas que guían el estilo y precisión de Farol (por ejemplo, responder en pasos breves o validar campos).\nCómo registrar una Skill paso a paso:\n1. Elige el «Ámbito de trabajo» y abre la pestaña «Skills».\n2. Pulsa «Nuevo borrador».\n3. Completa cada campo:\n   - Identificador: conserva el prefijo del ámbito (ej.: admin.guia-posgrados).\n   - Nombre: título corto (ej.: Guía rápida de posgrados).\n   - Descripción: qué logra la skill.\n   - Módulo principal e Intención principal (ej.: posgrados / explicacion).\n   - Instrucciones pedagógicas: una regla por línea.\n   - IDs de guías separados por coma (opcional, ej.: adm-posgrados-programa).\n   - Dependencias por ID (opcional) y Estrategia (ej.: pasos-progresivos).\n   - Pregunta de ejemplo sintética y Respuesta fundamentada del ejemplo (sin datos personales).\n4. Pulsa «Validar campos» y luego «Guardar y publicar».\n\nEjemplo listo para rellenar:\n- Identificador: admin.guia-posgrados\n- Nombre: Guía paso a paso de posgrados\n- Descripción: Orienta al administrador a registrar y difundir programas de posgrado.\n- Módulo principal: posgrados | Intención principal: explicacion\n- Instrucciones pedagógicas:\nEnumera los pasos con los nombres exactos de los botones.\nIndica los campos obligatorios antes de guardar.\n- IDs de guías: adm-posgrados-programa\n- Estrategia: pasos-progresivos\n- Pregunta de ejemplo sintética: ¿Cómo registro un nuevo diplomado?\n- Respuesta fundamentada: Abre Programas de Posgrado, pulsa + Agregar programa de posgrado, completa Identidad y Contenido y pulsa Crear Programa.",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:recorridos?)\b.*\b(?:cre\w*|registr\w*|guard\w*|public\w*|llen\w*|rellen\w*|ejemplo|como|que hace|que es|significa|para que|pasos?)\b|\b(?:cre\w*|registr\w*|nuevo)\b.*\b(?:recorrido)\b|\b(?:que (?:es|son|hace|hacen|significa|significan) (?:los? |un )?recorridos?)\b/,
      "«Recorridos» crea tutoriales interactivos paso a paso que resaltan controles reales de la pantalla.\nCómo registrar un recorrido:\n1. Elige el «Ámbito de trabajo» y abre la pestaña «Recorridos».\n2. Pulsa «Nuevo borrador».\n3. Completa los datos generales:\n   - Identificador (ej.: tour-admin-posgrados).\n   - Título (ej.: Crear un programa de posgrado).\n   - Módulo y Destino de inicio (ej.: posgrados y /admin.html?entity=posgrados).\n   - IDs de guías separados por coma (ej.: adm-posgrados-programa).\n   - Resultado esperado (ej.: El administrador ubica el botón y las etapas del formulario).\n4. En cada bloque «Paso» (puedes sumar más con «Añadir paso»):\n   - Ancla autorizada: elige el elemento de interfaz disponible en la lista.\n   - Título del paso e Instrucción: explicación breve de qué hacer ahí.\n   - Posición (superior/inferior/izquierda/derecha), Si falta el elemento y Espera máxima en ms (ej.: 5500).\n5. Pulsa «Previsualizar», «Validar campos» y «Guardar y publicar». Luego puedes probarlo con «Probar recorrido».\n\nEjemplo de paso:\n- Título del paso: Abrir formulario de alta\n- Instrucción: Pulsa «+ Agregar programa de posgrado» para iniciar el registro.\n- Posición: inferior | Si falta el elemento: Ofrecer explicación",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:configuracion|preferencias)\b.*\b(?:assistant studio|farol|asistente|tono|bienvenida|como|que hace|que es|edit\w*|ejemplo)\b|\b(?:edit\w*|cambi\w*|us\w*|ajust\w*|modific\w*|que (?:es|hace|significa)|para que sirve)\b.*\b(?:configuracion|preferencias)\b/,
      "«Configuración» ajusta la personalidad y límites de Farol en el ámbito activo.\nCómo editarla:\n1. Abre la pestaña «Configuración» y pulsa «Editar configuración».\n2. Campos principales:\n   - Nombre, Bienvenida, Texto sin evidencia y Mensaje de indisponibilidad.\n   - Tono (cercana/directa), Detalle (breve/detallado) y Nivel (principiante/directo).\n   - Motor en laboratorio (documental/simulado), Modelo candidato y límites (Temperatura, Entrada/Salida máxima, Timeout, Consultas por día, Tokens y Concurrencia).\n   - Sugerencias, una por línea: preguntas rápidas que aparecen al abrir el chat.\n3. Pulsa «Validar campos» y «Guardar y publicar».\n\nEjemplo de sugerencias (una por línea):\n¿Cómo reviso una ficha pendiente?\n¿Cómo creo un programa de posgrado?",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:laboratorio)\b.*\b(?:assistant studio|farol|conversacion|evalua\w*|caso|como|que hace|que es|significa|para que|ejemplo|agentes)\b|\b(?:que (?:es|hace|significa)|para que sirve|como (?:uso|usar|funciona|pruebo|evaluo))\b.*\b(?:laboratorio)\b/,
      "«Laboratorio» sirve para probar cómo responde Farol antes o después de publicar cambios, usando únicamente preguntas ficticias (sin datos personales).\nCómo usarlo paso a paso:\n1. Abre «Laboratorio» y elige «Ámbito de trabajo».\n2. Deja «Caso guardado» en «Pregunta nueva» (o selecciona uno existente).\n3. Selecciona «Módulo autorizado», «Motor de evaluación» (documental o simulado) y opcionalmente «Versión para evaluar».\n4. Escribe una «Pregunta ficticia» y marca la casilla «La pregunta es sintética y carece de datos personales».\n5. Opcionalmente elige criterios esperados (Fuente, Skill, Intención, Destino, Recorrido o Abstención).\n6. Pulsa «Ejecutar evaluación» para ver resultados o «Guardar nuevo caso» para conservar la prueba.\n\nEjemplo:\n- Módulo: posgrados | Pregunta ficticia: ¿Qué pasos sigo para publicar un nuevo diplomado?\n- Intención esperada: explicacion | Destino esperado: /admin.html?entity=posgrados",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:aprendizaje|bandeja de aprendizaje|propuesta de aprendizaje|revisar senal|senal(?:es)? de aprendizaje)\b/,
      "«Aprendizaje» muestra señales agregadas de preguntas sin evidencia, valoraciones negativas o fallos en recorridos para mejorar Farol con supervisión humana.\nCómo revisar y registrar una decisión:\n1. Abre la pestaña «Aprendizaje» y pulsa «Revisar señal» en la fila que deseas atender.\n2. Revisa el módulo, la categoría y el estado actual.\n3. Elige «Estado siguiente» (por ejemplo: pendiente de revisión → en documentación → pendiente de aprobación → aprobado → resuelto).\n4. Si ya creaste una guía/skill/recorrido de mejora, selecciónala en «Versión vinculada» y pega el «Identificador de reevaluación aprobada» obtenido en Laboratorio.\n5. Pulsa «Registrar decisión» y confirma.",
      true],
    ["gestion", "admin.asistente", "Assistant Studio",
      /\b(?:alumni agent studio|agent studio|agentes?|herramientas mcp|proveedores y modelos|consumo y presupuesto|flujos de trabajo)\b/,
      "«Alumni Agent Studio» supervisa los agentes especializados de Farol y sus controles:\n- Resumen: indicadores de agentes, herramientas, confirmaciones y auditoría.\n- Agentes: lista cada agente y sus permisos. Al hacer clic en un agente y pulsar «Revisar versiones editoriales» → «Nuevo borrador», puedes proponer «Instrucciones propuestas», «Modelo preferido», «Modelos alternativos» y «Skills autorizadas», y probarlo con «Evaluar borrador de agente».\n- Herramientas MCP: catálogo de herramientas y cuáles requieren confirmación humana.\n- Proveedores y modelos / Consumo y presupuesto / Flujos / Seguridad / Auditoría / Laboratorio de agentes: vistas de control y trazabilidad.",
      true],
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
    ["posgrados", "admin.posgrados", "Programas de Posgrado",
      /\b(?:avis\w*|notific\w*|difund\w*)\b.*\b(?:posgrad\w*|postgrad\w*|programa|diplomad\w*|maestri\w*)\b|\b(?:posgrad\w*|postgrad\w*|diplomad\w*|maestri\w*)\b.*\b(?:avis\w*|notific\w*|difund\w*)\b/,
      "Para avisar a los graduados sobre un programa de posgrado:\n1. En Panel de Gestión, abre la pestaña «Programas de Posgrado».\n2. Ubica el programa en la tabla.\n3. En la columna de acciones de su fila, pulsa «Notificar» y confirma el envío del aviso interno y por correo.",
      true],
    ["posgrados", "admin.posgrados", "Programas de Posgrado",
      /\b(?:cre\w*|agreg\w*|nuev\w*|registr\w*|anad\w*|alta)\b.*\b(?:posgrad\w*|postgrad\w*|programa|diplomad\w*|maestri\w*|doctorad\w*|especialidad\w*)\b|\b(?:posgrad\w*|postgrad\w*|diplomad\w*|maestri\w*)\b.*\b(?:cre\w*|agreg\w*|nuev\w*|registr\w*|pasos?)\b/,
      "Para crear un programa de posgrado:\n1. En Panel de Gestión, selecciona la pestaña «Programas de Posgrado».\n2. Pulsa el botón «+ Agregar programa de posgrado».\n3. En la etapa «Identidad», completa Título (obligatorio), Tipo de programa, Modalidad (obligatoria), Estado y carga académica, luego pulsa «Continuar →».\n4. En «Fechas y contacto» (opcional), registra horarios, fechas, correo/WhatsApp y enlace de pre-registro.\n5. En «Contenido», escribe la Descripción general (obligatoria), objetivos y áreas.\n6. En «Imágenes» (revisión final), verifica los datos y pulsa «Crear Programa». Luego podrás subir imágenes desde «Imágenes» o enviarlo a los graduados con «Notificar» en su fila.",
      true],
    ["posgrados", "admin.posgrados", "Programas de Posgrado", /\b(?:posgrad\w*|postgrad\w*|diplomad\w*|maestri\w*)\b/,
      "Abre «Programas de Posgrado» en Gestión. Pulsa «+ Agregar programa de posgrado» para crear uno nuevo, o usa «Editar», «Imágenes» y «Notificar» en la fila de un programa existente."],
  ],
};

const contextualQuestion = /^(?:y )?(?:como (?:lleno|yeno|relleno|completo) (?:mis datos|(?:el|este) formulario|esto)|que (?:pongo|escribo|puedo hacer) aqui|que muestra (?:esta|la) pantalla|que hago (?:aqui|ahora|en esta seccion)|que (?:datos?|informacion) necesito(?: aqui)?|como (?:continuo|avanzo|sigo)|cual es el siguiente paso|que (?:datos? )?me falta(?:n)?|ayudame a (?:completar|llenar) (?:esto|mis datos|(?:el|este) formulario))(?: por favor)?$/;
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

export function integratedCapabilities(scope, catalog, screen, publicCatalog, page) {
  const getDestination = id => catalog.navigation.get(id) ??
    (scope === "admin" && id === statisticsDestination ? publicCatalog?.navigation.get(id) : undefined);
  const enabled = capabilities[scope].filter(([, id]) => getDestination(id));
  const current = page?.summary ?? (Object.hasOwn(screenHelp[scope], screen) ? screenHelp[scope][screen]
    : enabled.find(([module]) => module === screen)?.[4]);
  const destinations = [...new Set(enabled.map(([, , title]) => title))];
  return {
    describe: () => current ?? "Puedo orientarte y abrir estos destinos disponibles en tu sesión: " + destinations.join(", ") + ".",
    screenFallback(query) {
      return page?.questions.some(question => assistantPhrase(question) === assistantPhrase(query))
        ? { text: current } : null;
    },
    match(query, section, previousTopic) {
      const phrase = assistantPhrase(query);
      if (contextualQuestion.test(phrase)) {
        if (page) return { text: current, contextual: true };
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
      const [, id, titulo, , text, specific] = entry;
      return { text, link: { id, titulo, ruta: getDestination(id).ruta }, ...(specific ? { specific: true } : {}) };
    },
  };
}
