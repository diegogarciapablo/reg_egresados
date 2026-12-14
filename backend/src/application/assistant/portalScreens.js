// Guidance is keyed by an internal screen ID. It never inspects values in a form.
const screens = {
  "publico:portada": ["publico", "portada", "Portada",
    "Aquí tienes accesos a los servicios del portal y novedades de la carrera.",
    "¿Dónde está el Directorio de graduados?", "¿Dónde encuentro los programas de posgrado?", "¿Cómo verifico mi certificado?"],
  "publico:directorio": ["publico", "directorio", "Directorio",
    "El Directorio muestra fichas publicadas. Busca por texto o ajusta los filtros de habilidades y años de graduación y pulsa Buscar.",
    "¿Cómo busco un graduado?", "¿Cómo abro un perfil público?"],
  "publico:perfil": ["publico", "directorio", "Perfil público",
    "Esta ficha muestra la información que el graduado tiene publicada. Revisa sus secciones o vuelve al Directorio para buscar otro perfil.",
    "¿Cómo consulto un perfil público?", "¿Dónde está el Directorio de graduados?"],
  "publico:login": ["publico", "cuenta", "Iniciar sesión",
    "El formulario pide tu correo y contraseña. Puedes ingresar o solicitar el enlace de recuperación.",
    "¿Cómo inicio sesión?", "¿Cómo recupero mi contraseña?"],
  "publico:cuenta": ["publico", "cuenta", "Acceso y registro",
    "Aquí puedes crear tu cuenta, recuperar el acceso o completar la verificación del correo.",
    "¿Cómo me registro?", "¿Cómo recupero mi contraseña?"],
  "publico:cuenta:registro": ["publico", "cuenta", "Crear cuenta",
    "El registro te guía por los datos personales y de promoción, los datos de acceso y la revisión de los términos.",
    "¿Cómo me registro?", "¿Cómo confirmo mi correo?"],
  "publico:cuenta:recuperacion": ["publico", "cuenta", "Recuperar contraseña",
    "Escribe el correo de tu cuenta en el formulario para pedir un enlace de recuperación, o vuelve a iniciar sesión.",
    "¿Cómo recupero mi contraseña?", "¿Cómo inicio sesión?"],
  "publico:cuenta:restablecer": ["publico", "cuenta", "Restablecer contraseña",
    "Introduce y confirma una nueva contraseña. Si el enlace venció, solicita uno nuevo.",
    "¿Cómo recupero mi contraseña?", "¿Cómo inicio sesión?"],
  "publico:cuenta:verificar": ["publico", "cuenta", "Verificar correo",
    "Esta pantalla muestra el resultado de la verificación. Si se confirma, inicia sesión. Si falla, sigue las indicaciones de la página.",
    "¿Cómo confirmo mi correo?", "¿Cómo inicio sesión?"],
  "publico:posgrados": ["publico", "posgrados", "Posgrados",
    "Aquí se muestran los programas publicados. Usa Buscar programa y los filtros disponibles y abre la ficha del programa.",
    "¿Dónde encuentro los programas de posgrado?", "¿Dónde reviso los requisitos de admisión?"],
  "publico:posgrados:detalle": ["publico", "posgrados", "Ficha del programa",
    "Esta ficha muestra la información publicada del programa. Revisa sus requisitos y abre el enlace de pre-registro si el programa lo ofrece.",
    "¿Dónde reviso los requisitos de admisión?", "¿Cómo me preinscribo?"],
  "publico:comunidad": ["publico", "comunidad", "Propuestas y mejoras",
    "Aquí puedes consultar las propuestas publicadas y sus estados, o pasar al Foro, el Buzón o Radiografía Laboral.",
    "¿Cómo consulto las propuestas?", "¿Dónde encuentro el foro?", "¿Cómo envío una sugerencia?"],
  "publico:comunidad:ayuda": ["publico", "comunidad", "Foro de ayuda técnica",
    "El foro reúne consultas técnicas y respuestas. Busca un tema y ábrelo para revisar la conversación.",
    "¿Cómo busco una consulta técnica?", "¿Cómo reviso las respuestas?"],
  "publico:comunidad:buzon": ["publico", "comunidad", "Buzón de sugerencias",
    "El Buzón muestra el pulso de la carrera y el formulario de opiniones. Completa los pasos y revisa las opciones de anonimato y respuesta disponibles antes de enviar.",
    "¿Cómo envío una sugerencia?", "¿Qué opciones de anonimato y respuesta hay?"],
  "publico:radiografia": ["publico", "radiografia", "Radiografía Laboral",
    "Aquí se muestran indicadores agregados cuando hay datos suficientes. Elige el indicador que te interesa y revisa su descripción.",
    "¿Qué muestra Radiografía Laboral?", "¿Dónde encuentro las propuestas?"],
  "publico:verificacion": ["publico", "verificacion", "Verificar certificado",
    "Escribe el código de verificación UAJ en el formulario y pulsa Verificar código. Si tienes el QR, puedes escanearlo para abrir la consulta.",
    "¿Cómo verifico mi certificado?", "¿Dónde encuentro el código UAJ?"],
  "graduado:ficha": ["graduados", "ficha", "Mi ficha",
    "Revisa tu perfil, completa las secciones que necesites y guarda tus cambios. En Revisión puedes repasar los datos antes de solicitar la publicación.",
    "¿Cómo completo Mi ficha?", "¿Cómo solicito publicar mi ficha?", "¿Cómo exporto mi CV en PDF?"],
  "graduado:cartas": ["graduados", "cartas", "Cartas de presentación",
    "Completa los pasos de remitente, vacante, motivación y competencias para redactar tu carta e imprimirla o guardarla en PDF. El borrador solo se mantiene durante tu sesión activa.",
    "¿Cómo preparo una carta de presentación?", "¿Cómo reviso e imprimo mi carta?"],
  "admin:gestion": ["admin", "gestion", "Gestión",
    "Desde el menú Gestión puedes elegir la sección administrativa correspondiente a tu tarea.",
    "¿Cómo me oriento en Gestión?", "¿Cómo reviso las fichas pendientes?"],
  "admin:users": ["admin", "usuarios", "Usuarios y roles",
    "La tabla lista cuentas y roles. Busca una cuenta para revisar su estado y las acciones de su fila.",
    "¿Cómo reviso los roles de usuario?", "¿Cómo reviso el estado de una cuenta?"],
  "admin:graduates": ["admin", "perfiles", "Perfiles",
    "La lista muestra perfiles y su visibilidad. Busca un graduado y pulsa Revisar Ficha para consultar sus datos, enviar observaciones o autorizar tras revisar.",
    "¿Cómo reviso una ficha pendiente?", "¿Cómo envío una observación?"],
  "admin:technologies": ["admin", "catalogos", "Habilidades técnicas",
    "Consulta las habilidades técnicas del catálogo. Busca por nombre y, si corresponde, abre la edición o el formulario para agregar una tecnología.",
    "¿Cómo agrego una tecnología nueva?", "¿Cómo busco una habilidad técnica?"],
  "admin:soft_skills": ["admin", "catalogos", "Habilidades personales",
    "Consulta las habilidades personales del catálogo. Busca una entrada para revisarla o abre el formulario para agregar una habilidad.",
    "¿Cómo gestiono las habilidades personales?", "¿Cómo busco una habilidad personal?"],
  "admin:notifications": ["admin", "notificaciones", "Notificaciones",
    "Esta sección lista los avisos registrados. Busca el aviso para consultar su contenido y estado.",
    "¿Dónde reviso las notificaciones?", "¿Cómo consulto el estado de una notificación?"],
  "admin:audit_logs": ["admin", "auditoria", "Registro de Auditoría",
    "Esta sección muestra operaciones registradas por el portal. Usa los filtros disponibles para ubicar el registro.",
    "¿Qué se registra en la auditoría?", "¿Cómo busco una operación registrada?"],
  "admin:posgrados": ["admin", "posgrados", "Programas de Posgrado",
    "Esta pantalla lista los programas de posgrado y su estado. Pulsa «+ Agregar programa de posgrado» para crear uno nuevo, o usa «Editar», «Imágenes» y «Notificar» en la fila de cada programa.",
    "¿Cómo creo un programa de posgrado?", "¿Cómo aviso de un programa de posgrado?"],
  "admin:comunidad": ["admin", "comunidad", "Gestión de Comunidad",
    "Esta sección muestra los aportes del Buzón y sus estados. Puedes revisar, clasificar o promover una sugerencia desde las acciones de su ficha.",
    "¿Cómo clasifico una sugerencia del buzón?", "¿Cómo promuevo una propuesta?"],
  "admin:banners": ["admin", "banners", "Banner Studio",
    "Puedes revisar los banners, abrir su editor o gestionar recursos. Previsualiza el diseño antes de guardar o publicar.",
    "¿Cómo creo un banner paso a paso?", "¿Cómo agrego una capa al banner?", "¿Cómo publico un banner?"],
  "admin:certificate-studio": ["admin", "certificados-studio", "Certificate Studio",
    "Este estudio reúne plantillas, participantes, emisión e historial. Abre la pestaña de la operación que buscas.",
    "¿Cómo preparo una plantilla?", "¿Cómo emito un lote?", "¿Cómo descargo el ZIP de un lote de certificados?", "¿Cómo revoco un certificado?"],
  "admin:assistant-studio": ["admin", "gestion", "Assistant Studio",
    "Aquí gestionas la biblioteca y comportamiento de Farol por ámbito (Público, Graduados o Gestión). Cada pestaña cumple una función: Centro de control (métricas), Conocimiento (guías), Skills (reglas de respuesta), Recorridos (tutoriales guiados), Configuración (tono y límites), Laboratorio (pruebas), Aprendizaje (mejoras) y Alumni Agent Studio (agentes y herramientas).",
    "¿Qué hace cada opción de Assistant Studio?", "¿Cómo creo una guía en Conocimiento con ejemplo?", "¿Cómo registro una skill con ejemplo?", "¿Cómo creo un recorrido con ejemplo?"],
};

const sections = {
  "publico:cuenta:registro": {
    personal: ["Datos personales y promoción", "Completa los datos de identidad y promoción que solicita el paso. Pulsa Continuar para pasar a los datos de acceso."],
    account: ["Correo y contraseña", "Completa el correo y la contraseña en el formulario. Puedes volver a los datos personales o continuar a la revisión."],
    review: ["Revisión y términos", "Comprueba el resumen. Puedes volver para corregir datos o aceptar los términos y enviar el registro."],
  },
  "graduado:ficha": {
    general: ["Información general", "Revisa datos personales, fotografía, contacto y redes. Guarda tus cambios o continúa a Habilidades."],
    skills: ["Habilidades", "Puedes agregar o revisar habilidades técnicas y personales. Guarda cada grupo en su sección."],
    languages: ["Idiomas", "Usa Agregar idioma y completa el idioma y nivel. Puedes quitar una fila o guardar los idiomas."],
    experiences: ["Experiencias", "Elige el tipo de experiencia, completa los datos de la entrada y pulsa Guardar experiencias. También puedes editar una entrada existente."],
    projects: ["Proyectos", "Pulsa Agregar proyecto y completa sus datos. Puedes revisar lo escrito o guardar los proyectos."],
    certificates: ["Formación", "Puedes agregar formación, completar sus datos y adjuntar el respaldo que corresponda. Guarda la formación académica al terminar."],
    review: ["Revisión de ficha", "Revisa el resumen, vuelve a una sección para corregirla o guarda todas las modificaciones. Gestiona la visibilidad desde las opciones de tu ficha."],
  },
  "publico:comunidad:buzon": {
    pulso: ["Pulso de la carrera", "La primera etapa muestra preguntas de valoración opcionales. Puedes elegir una categoría y pulsar Continuar para escribir tu aporte."],
    opinion: ["Opinión y envío", "Describe qué mantener y qué cambiar. Revisa las opciones de anonimato y respuesta disponibles. Puedes volver al Pulso o enviar al Buzón."],
  },
  "admin:posgrados": {
    identity: ["Identidad y carga académica", "Completa el título, el tipo, la modalidad y la carga académica del programa. Revisa su estado antes de continuar."],
    dates: ["Horarios, fechas y contacto", "Puedes completar horarios, fechas, datos de contacto y enlace de pre-registro. Continúa a Contenido cuando termines."],
    content: ["Objetivos, descripción y áreas", "Completa la descripción y revisa los objetivos y áreas del programa. Puedes volver a fechas o continuar a la revisión."],
    media: ["Imágenes y revisión", "Revisa el resumen y los recursos del programa. Puedes volver para editar los datos o guardar cuando estén listos."],
  },
  "graduado:cartas": {
    sender: ["Remitente", "Completa los datos del remitente y envío en el formulario y pulsa Continuar."],
    target: ["Empresa y vacante", "Completa los datos de la empresa y la vacante. Puedes volver al remitente o seguir a Motivación."],
    narrative: ["Formación y motivación", "Revisa la formación y redacta tu motivación. Puedes volver a la vacante o continuar."],
    skills: ["Competencias y vista previa", "Revisa las competencias y la vista previa. Puedes volver a editar, copiar el texto o imprimir/guardar en PDF."],
  },
  "admin:certificate-studio": {
    dashboard: ["Centro de control", "El Centro de control muestra indicadores y lotes. Puedes abrir el Historial o crear una plantilla."],
    templates: ["Mis plantillas", "Esta galería muestra tus plantillas. Usa Editar en una plantilla existente o crea una nueva."],
    editor: ["Editor de certificados", "Edita el diseño, agrega campos dinámicos o carga recursos. Previsualiza la plantilla antes de guardar."],
    import: ["Importar participantes", "Selecciona una plantilla y carga la hoja. Revisa el mapeo de columnas y las filas detectadas antes de pasar a Emitir certificados."],
    generate: ["Emitir certificados", "Elige la plantilla y el modo de emisión. Completa una emisión individual o selecciona un lote importado. Revisa el aviso de prueba o validez real antes de confirmar."],
    history: ["Historial de certificados", "El historial muestra los lotes emitidos. Abre un lote para descargar su ZIP o revisar las acciones de sus certificados."],
    media: ["Biblioteca multimedia", "Puedes revisar los recursos existentes o cargar imágenes para usarlas en una plantilla."],
  },
  "admin:assistant-studio": {
    resumen: ["Centro de control (Assistant Studio)",
      "Muestra el estado de Farol para el ámbito seleccionado (Público, Graduados o Gestión): guías aprobadas y pendientes, skills, recorridos interactivos, consultas atendidas o sin evidencia, valoraciones, versiones editoriales, uso por motor y cambios recientes. Usa «Ámbito de trabajo» para cambiar de audiencia."],
    guia: ["Conocimiento (Guías de Farol)",
      "Administra las guías Markdown que Farol usa como fuente oficial. Pulsa «Nuevo borrador» para crear una guía nueva, o «Consultar guía» → «Proponer revisión» para editar una existente. Completa Identificador, Título, Módulo, Destino autorizado y Contenido Markdown, luego usa «Previsualizar», «Validar campos» y «Guardar y publicar». Pulsa «Reindexar» para actualizar la búsqueda."],
    skill: ["Skills (Habilidades de Farol)",
      "Define reglas pedagógicas y habilidades que orientan cómo responde Farol según módulo e intención. Pulsa «Nuevo borrador» para crear una skill (Identificador con prefijo del ámbito, Nombre, Descripción, Módulo, Intención, Instrucciones pedagógicas, IDs de guías, Estrategia y un ejemplo de pregunta/respuesta) o «Consultar Skill» para revisar paquetes y sus permisos."],
    recorrido: ["Recorridos (Tutoriales interactivos)",
      "Crea guías paso a paso que resaltan botones y secciones reales de la interfaz. Pulsa «Nuevo borrador», completa Identificador, Título, Módulo, Destino de inicio, IDs de guías y Resultado esperado; luego agrega pasos con «Añadir paso» eligiendo un Ancla autorizada, Título del paso e Instrucción. También puedes probar recorridos existentes con «Probar recorrido»."],
    preferencias: ["Configuración de Farol",
      "Controla la identidad y parámetros del asistente por ámbito: Nombre, Bienvenida, Texto sin evidencia, Tono, Detalle, Nivel, Motor en laboratorio, límites de tokens/timeout y preguntas sugeridas. Pulsa «Editar configuración», ajusta los campos y guarda con «Validar campos» → «Guardar y publicar»."],
    laboratorio: ["Laboratorio de conversación",
      "Permite probar preguntas sintéticas (sin datos personales) contra el catálogo activo o contra un borrador antes de aprobarlo. Escribe una Pregunta ficticia, marca la casilla de confirmación sintética, opcionalmente define criterios esperados (Fuente, Skill, Intención, Destino o Recorrido) y pulsa «Ejecutar evaluación» o «Guardar nuevo caso»."],
    aprendizaje: ["Bandeja de aprendizaje",
      "Reúne señales agregadas de consultas sin evidencia, valoraciones negativas y recorridos fallidos para mejorar Farol con revisión humana. Pulsa «Revisar señal», selecciona el Estado siguiente, vincula opcionalmente una Versión vinculada y el ID de reevaluación del Laboratorio, y pulsa «Registrar decisión»."],
    agentes: ["Alumni Agent Studio",
      "Centraliza la arquitectura multiagente de Farol: Resumen, Agentes (especialidades y revisiones editoriales), Herramientas MCP, Proveedores y modelos, Consumo y presupuesto, Flujos de trabajo, Seguridad y permisos, Auditoría y Laboratorio de agentes. Para editar instrucciones de un agente, abre «Agentes», elige uno y pulsa «Revisar versiones editoriales»."],
  },
};

const roleDestinations = {
  graduate: {
    "publico:portada": ["graduados.ficha", "Abrir Mi ficha"],
    "publico:directorio": ["graduados.ficha", "Revisar mi ficha"],
    "publico:perfil": ["graduados.ficha", "Revisar mi ficha"],
    "publico:posgrados": ["graduados.ficha", "Actualizar mi formación"],
  },
  admin: {
    "publico:portada": ["admin.banners", "Gestionar portada"],
    "publico:directorio": ["admin.perfiles", "Revisar perfiles en Gestión"],
    "publico:perfil": ["admin.perfiles", "Revisar perfiles en Gestión"],
    "publico:posgrados": ["admin.posgrados", "Gestionar programas"],
    "publico:comunidad": ["admin.comunidad", "Gestionar Comunidad"],
    "publico:verificacion": ["admin.certificados", "Abrir Certificate Studio"],
  },
};

export const pagePattern = /^[a-z0-9:_-]{3,60}$/;

export function portalScreen(page, role, integrated = true) {
  const exact = Object.hasOwn(screens, page);
  const split = page.lastIndexOf(":");
  const parent = page.slice(0, split);
  const part = page.slice(split + 1);
  const section = !exact && Object.hasOwn(sections, parent) && Object.hasOwn(sections[parent], part)
    ? sections[parent][part] : null;
  const key = exact ? page : section ? parent : null;
  if (!key) return null;
  const [scope, module, label, description, ...questions] = screens[key];
  const base = key.split(":").slice(0, 2).join(":");
  const roleDestination = integrated ? roleDestinations[role]?.[base] : undefined;
  const forum = role === "graduate" && (key === "publico:comunidad:ayuda" || (!integrated && key === "publico:comunidad"));
  const [title, summary] = section ?? [label, description];
  const prompts = section ? ["¿Qué muestra esta pantalla?", "¿Qué hago ahora?", ...questions] : questions;
  return {
    scope: forum && !integrated ? "graduados" : scope, module, title, roleDestination,
    summary: forum ? summary + " Con una ficha habilitada puedes publicar una consulta o responder." : summary,
    questions: forum ? ["¿Cómo publico una consulta técnica?", ...prompts] : prompts,
  };
}

// Used only when the corresponding published procedure is unavailable.
const certificateSteps = {
  "adm-cert-historial": "En Certificate Studio, abre Historial y selecciona el lote. Usa la descarga del ZIP del lote si está disponible.",
  "adm-cert-revocar": "En Certificate Studio, abre Historial, selecciona el lote y localiza el certificado. Pulsa Revocar, anota el motivo y confirma la acción en el historial.",
};

export function certificateFallback(scope, intent) {
  const primary = intent.guides?.[0];
  return scope === "admin" && Object.hasOwn(certificateSteps, primary) ? certificateSteps[primary] : null;
}

