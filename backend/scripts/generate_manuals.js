import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const docsRoot = path.join(rootDir, "docs/asistente");
const outRoot = path.join(rootDir, "documentacion/manuales");
const mdDir = path.join(outRoot, "markdown");
const htmlDir = path.join(outRoot, "html");
const pdfDir = path.join(outRoot, "pdf");

const DRAFT_NOTICE = "BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.";
const DATE_LABEL = "8 de diciembre de 2026";
const SCOPES = ["publico", "graduados", "admin"];

const ENV_MATRIX_MD = [
  "| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |",
  "| --- | --- | --- | --- | --- |",
  "| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |",
  "| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |",
  "| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |",
  "| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |",
  "| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |",
].join("\n");

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function parseGuideFile(absPath) {
  const raw = readFileSync(absPath, "utf8").replace(/\r\n/g, "\n");
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`Guía sin cabecera JSON válida: ${absPath}`);
  const meta = JSON.parse(match[1]);
  const body = match[2].trim();
  const sections = [];
  let current = { heading: "_intro", lines: [] };
  for (const line of body.split("\n")) {
    if (line.startsWith("# ") && current.heading === "_intro" && !current.lines.length) {
      meta.h1 = line.slice(2).trim();
      continue;
    }
    if (line.startsWith("## ")) {
      sections.push({ heading: current.heading, text: current.lines.join("\n").trim() });
      current = { heading: line.slice(3).trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  sections.push({ heading: current.heading, text: current.lines.join("\n").trim() });
  return { meta, sections };
}

function readAdditionalToursStatic() {
  const src = readFileSync(path.join(rootDir, "backend/src/application/assistant/webTours.js"), "utf8");
  const matches = [...src.matchAll(/extra\(\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*\[([\s\S]*?)\]\)/g)];
  return matches.map(m => {
    const stepMatches = [...m[9].matchAll(/\[\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)"\s*\]/g)];
    return {
      id: m[1], acceso: m[2], modulo: m[3], inicio: m[4], rutaInicial: m[5],
      guias: [m[6]], titulo: m[7], resultado: m[8], categoria: "adicional",
      pasos: stepMatches.map(s => ({ elemento: "data-tour-id:" + s[1], titulo: s[2], instrucciones: s[3] })),
    };
  });
}

function readStudioSkillsStatic() {
  const src = readFileSync(path.join(rootDir, "backend/src/application/assistant/studioSkills.js"), "utf8");
  const m = src.match(/id:\s*"([^"]+)",\s*nombre:\s*"([^"]+)"[\s\S]*?acceso:\s*"([^"]+)"[\s\S]*?intenciones:\s*\[([^\]]+)\]/);
  if (!m) return [];
  return [{
    id: m[1],
    nombre: m[2],
    acceso: m[3],
    intenciones: [...m[4].matchAll(/"([^"]+)"/g)].map(x => x[1]),
    origen: "laboratorio",
  }];
}

function loadCorpus() {
  const guides = [];
  const skills = [];
  const routesByScope = {};
  for (const scope of SCOPES) {
    const cat = readJson(path.join(docsRoot, "catalogos", `${scope}.json`));
    routesByScope[scope] = cat.destinos;
    for (const entry of cat.guias) {
      const absPath = path.resolve(path.join(docsRoot, "catalogos"), entry.archivo);
      const parsed = parseGuideFile(absPath);
      guides.push({
        ...entry,
        ...parsed.meta,
        sections: parsed.sections,
        relSource: path.relative(rootDir, absPath).replace(/\\/g, "/"),
      });
    }
    const sk = readJson(path.join(docsRoot, "skills", `${scope}.json`));
    for (const item of sk.skills) skills.push({ ...item, origen: "catalogo" });
    const scopeSkillDir = path.join(docsRoot, "skills", scope);
    if (existsSync(scopeSkillDir)) {
      for (const entry of readdirSync(scopeSkillDir, { withFileTypes: true })) {
        const manifest = path.join(scopeSkillDir, entry.name, "manifest.json");
        if (entry.isDirectory() && existsSync(manifest)) {
          skills.push({ ...readJson(manifest), origen: "manifest" });
        }
      }
    }
  }
  for (const item of readStudioSkillsStatic()) skills.push(item);

  const pilotFiles = [
    "recorridos/graduados/tour-ficha.json",
    "recorridos/admin/tour-banner.json",
    "recorridos/admin/tour-cert-plantilla.json",
    "recorridos/admin/tour-cert-excel.json",
  ];
  const tours = [
    ...pilotFiles.map(rel => ({ ...readJson(path.join(docsRoot, rel)), categoria: "piloto" })),
    ...readAdditionalToursStatic(),
  ];
  return { guides, skills, tours, routesByScope };
}

function renderGuideMarkdown(guide, { includeCodeRefs = false } = {}) {
  const lines = [
    `### ${guide.titulo} (\`${guide.id}\`)`,
    "",
    `- **Ámbito**: ${guide.acceso} · **Módulo**: \`${guide.modulo}\` · **Ruta**: \`${guide.ruta}\` · **Estado editorial**: \`${guide.estado}\``,
    "",
  ];
  for (const sec of guide.sections) {
    if (!sec.text) continue;
    if (sec.heading === "Referencias de código" && !includeCodeRefs) continue;
    if (sec.heading === "_intro") {
      lines.push(sec.text, "");
    } else {
      lines.push(`#### ${sec.heading}`, "", sec.text, "");
    }
  }
  return lines.join("\n").trim();
}

function groupByModule(guides) {
  const map = new Map();
  for (const g of guides) {
    if (!map.has(g.modulo)) map.set(g.modulo, []);
    map.get(g.modulo).push(g);
  }
  return map;
}

function sectionFromGuides(title, guides, moduleLabels, options = {}) {
  const out = [`## ${title}`, ""];
  for (const [mod, list] of groupByModule(guides)) {
    out.push(`### Módulo: ${moduleLabels[mod] ?? mod}`, "");
    for (const g of list) {
      out.push(renderGuideMarkdown(g, options), "", "---", "");
    }
  }
  return out.join("\n");
}

function makeFigure(relImgPath, caption) {
  return `![${caption}](../../${relImgPath})\n\n*${caption}*\n`;
}

function buildManuals(corpus) {
  const { guides, skills, tours } = corpus;
  const pubGuides = guides.filter(g => g.acceso === "publico");
  const gradGuides = guides.filter(g => g.acceso === "graduados");
  const adminCoreGuides = guides.filter(g => g.acceso === "admin" && !["banners", "certificados-studio"].includes(g.modulo));
  const bannerGuides = guides.filter(g => g.acceso === "admin" && g.modulo === "banners");
  const certGuides = guides.filter(g => g.acceso === "admin" && g.modulo === "certificados-studio");

  const moduleLabels = {
    portada: "Portada institucional",
    cuenta: "Acceso, registro y seguridad de cuenta",
    directorio: "Directorio de graduados y perfiles públicos",
    comunidad: "Comunidad Alumni (Propuestas, Foro y Buzón)",
    radiografia: "Radiografía Laboral",
    posgrados: "Programas de Posgrado",
    verificacion: "Verificación pública de certificados",
    ficha: "Mi Ficha Profesional",
    cv: "Exportación de CV en PDF",
    cartas: "Cartas de presentación",
    notificaciones: "Notificaciones",
    gestion: "Navegación en Panel de Gestión",
    usuarios: "Gestión de usuarios y roles",
    perfiles: "Moderación y edición de perfiles",
    catalogos: "Catálogos institucionales (Tecnologías y Habilidades)",
    registros: "Registros profesionales y adjuntos",
    comentarios: "Moderación de comentarios",
    auditoria: "Bitácora de auditoría",
    banners: "Banner Studio",
    "certificados-studio": "Certificate Studio Pro",
  };

  const docs = [];

  // 1. Manual general de usuarios (30 guías: 14 público + 16 graduados)
  docs.push({
    slug: "01-manual-general-usuarios",
    title: "Manual General de Usuarios (Visitantes y Graduados)",
    subtitle: "Red Alumni Informática Yacuiba — UAJMS · Borrador de revisión institucional",
    audience: "Visitantes públicos y graduados autenticados",
    guideCount: pubGuides.length + gradGuides.length,
    markdown: [
      "# Manual General de Usuarios — Red Alumni UAJMS",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "## 1. Propósito y disponibilidad por entorno",
      "",
      "Este manual consolida los **30 procedimientos** orientados a visitantes públicos (`14` guías) y graduados registrados (`16` guías) de la plataforma Red Alumni de la Carrera de Ingeniería Informática (UAJMS, Sede Yacuiba). No incluye procedimientos administrativos ni información restringida.",
      "",
      ENV_MATRIX_MD,
      "",
      "### Recorridos interactivos disponibles para usuarios",
      "",
      "| Recorrido | Ámbito | Ruta | Integración original (`8081`) | Laboratorio Farol (`8091`/`8092`) |",
      "| --- | --- | --- | --- | --- |",
      "| Buscar graduados en el Directorio (`tour-directorio`) | Público | `/directorio` | Habilitado | Habilitado |",
      "| Verificar un certificado (`tour-verificacion`) | Público | `/verificar-certificado` | Habilitado | Habilitado |",
      "| Exportar el CV en PDF (`tour-cv`) | Graduados | `/fichapersonal` | Habilitado (requiere sesión) | Habilitado |",
      "| Conocer el formulario de registro (`tour-registro`) | Público | `/registro.html` | Pendiente de aprobación | Habilitado |",
      "| Completar Mi ficha (`tour-ficha`) | Graduados | `/fichapersonal` | Pendiente de aprobación | Habilitado |",
      "| Añadir experiencia laboral (`tour-experiencia`) | Graduados | `/fichapersonal` | Pendiente de aprobación | Habilitado |",
      "| Añadir formación académica (`tour-formacion`) | Graduados | `/fichapersonal` | Pendiente de aprobación | Habilitado |",
      "",
      "## 2. Capturas de referencia (entorno de laboratorio Farol)",
      "",
      makeFigure("documentacion/capturas/red-alumni-ai-fases-4-5/publico-1366.png", "Captura de laboratorio (Farol): burbuja de orientación pública en escritorio 1366 × 768 con fuentes y valoración."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-6-7-8/recorrido-directorio-320.png", "Captura de laboratorio (Farol): recorrido interactivo del Directorio en móvil 320 × 568."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-4-5/graduado-390.png", "Captura de laboratorio (Farol): asistencia en Mi Ficha Profesional en móvil 390 × 844 con cuenta ficticia."),
      "",
      sectionFromGuides("3. Guías para visitantes públicos", pubGuides, moduleLabels),
      sectionFromGuides("4. Guías para graduados autenticados", gradGuides, moduleLabels),
    ].join("\n"),
  });

  // 2. Manual administrativo (18 guías administrativas generales)
  docs.push({
    slug: "02-manual-administrativo",
    title: "Manual Administrativo — Panel de Gestión",
    subtitle: "Red Alumni Informática Yacuiba — UAJMS · Borrador de revisión institucional",
    audience: "Personal administrativo autorizado",
    guideCount: adminCoreGuides.length,
    markdown: [
      "# Manual Administrativo — Panel de Gestión",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "## 1. Alcance administrativo y disponibilidad",
      "",
      "Compila los **18 procedimientos** de administración general del Panel de Gestión (`/admin.html`): usuarios y roles, moderación y edición de perfiles, catálogos de tecnologías y habilidades personales, registros profesionales, comentarios, notificaciones, bitácora de auditoría, gestión de posgrados y moderación de Comunidad Alumni. Los módulos especializados cuentan con sus propios manuales: **Banner Studio**, **Certificate Studio Pro** y **Assistant Studio**.",
      "",
      ENV_MATRIX_MD,
      "",
      "### Notas de seguridad administrativa",
      "",
      "- En la integración original (`http://127.0.0.1:8081/admin.html`), la sesión y el rol se validan contra `/api/auth/me` del sistema original. Las cuentas ficticias de Farol no tienen acceso.",
      "- El asistente documental local nunca ejecuta acciones destructivas, no modifica contraseñas ni sustituye confirmaciones humanas.",
      "- Evitar introducir nombres reales, correos institucionales, folios o contraseñas dentro del chat del asistente.",
      "",
      sectionFromGuides("2. Procedimientos de Gestión", adminCoreGuides, moduleLabels),
    ].join("\n"),
  });

  // 3. Manual de Banner Studio (8 guías)
  docs.push({
    slug: "03-manual-banner-studio",
    title: "Manual de Banner Studio",
    subtitle: "Gestión editorial de la portada institucional · Borrador de revisión institucional",
    audience: "Administradores de portada institucional",
    guideCount: bannerGuides.length,
    markdown: [
      "# Manual de Banner Studio",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "## 1. Descripción general y entornos",
      "",
      "Banner Studio (`/admin.html?entity=banners`) administra los banners responsivos de la portada institucional (`7` banners activos en la base original, incluidos los seis originales y el séptimo banner `certificados-digitales` con sus variantes escritorio, tablet y móvil). Incluye borradores, biblioteca multimedia, editor visual con capas, vista previa responsiva y publicación con control de versión optimista.",
      "",
      ENV_MATRIX_MD,
      "",
      "## 2. Capturas de referencia (entorno de laboratorio Farol)",
      "",
      makeFigure("documentacion/capturas/red-alumni-ai-fases-4-5/gestion-banner-1920.png", "Captura de laboratorio (Farol): convivencia de Red Alumni AI con Banner Studio en escritorio 1920 × 1080."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-6-7-8/recorrido-banner-1920.png", "Captura de laboratorio (Farol): recorrido interactivo guiado sobre controles reales del iframe de Banner Studio."),
      "",
      sectionFromGuides("3. Procedimientos y solución de errores de Banner Studio", bannerGuides, moduleLabels),
    ].join("\n"),
  });

  // 4. Manual de Certificate Studio Pro (12 guías)
  docs.push({
    slug: "04-manual-certificate-studio-pro",
    title: "Manual de Certificate Studio Pro",
    subtitle: "Diseño, emisión y verificación de certificados digitales · Borrador de revisión institucional",
    audience: "Administradores de certificación académica",
    guideCount: certGuides.length,
    markdown: [
      "# Manual de Certificate Studio Pro",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "## 1. Descripción general y estado en el sistema original",
      "",
      "Certificate Studio Pro (`/admin.html?entity=certificate-studio`) centraliza el diseño visual de plantillas A4/Carta, la gestión de logos institucionales (`Escudo de la UAJMS` e `Ingeniería Informática UAJMS`), la descarga e importación de plantillas Excel/CSV, la emisión individual o por lotes en cola (PDF, PNG y ZIP) y la verificación pública por QR y código `UAJ-XXXX-XXXX-XXXX` en `/verificar-certificado`.",
      "",
      "- **Catálogo institucional vigente**: 3 plantillas activas editables (`Participación Académica`, `Aprobación de Curso` y `Reconocimiento Institucional`) y 2 logos auténticos activos.",
      "- **Campos automáticos**: `folio` y `codigo_verificacion` se generan en la emisión y se excluyen del modelo Excel/CSV que completan los organizadores.",
      "- **Escalado tipográfico**: las esquinas escalan proporcionalmente texto y contenedor mediante proyección diagonal; los laterales ajustan solo el contenedor; el QR conserva su proporción cuadrada y zona de silencio.",
      "",
      ENV_MATRIX_MD,
      "",
      "## 2. Capturas de referencia (entorno de laboratorio Farol)",
      "",
      makeFigure("documentacion/capturas/red-alumni-ai-fases-4-5/gestion-certificados-1920.png", "Captura de laboratorio (Farol): integración del panel de ayuda en Certificate Studio Pro en escritorio 1920 × 1080."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-6-7-8/recorrido-excel-1920.png", "Captura de laboratorio (Farol): recorrido interactivo de importación Excel en Certificate Studio Pro."),
      "",
      sectionFromGuides("3. Procedimientos y diagnóstico de Certificate Studio Pro", certGuides, moduleLabels),
    ].join("\n"),
  });

  // 5. Manual de Assistant Studio (exclusivo Farol + propuesta de roles reales)
  docs.push({
    slug: "05-manual-assistant-studio",
    title: "Manual de Assistant Studio y Aprendizaje Supervisado",
    subtitle: "Gobierno editorial de Red Alumni AI · Restringido al laboratorio Farol",
    audience: "Equipo editorial, revisores y responsables técnicos",
    guideCount: 0,
    markdown: [
      "# Manual de Assistant Studio y Aprendizaje Supervisado",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "> **Disponibilidad** · La edición funciona en Farol. La integración original `8081` ofrece la vista de consulta y el sistema original `8080` mantiene el asistente deshabilitado.",
      "",
      "## 1. Disponibilidad por entorno",
      "",
      ENV_MATRIX_MD,
      "",
      "## 2. Separación de responsabilidades editoriales",
      "",
      "Assistant Studio aplica segregación obligatoria de funciones para evitar que una sola persona redacte, apruebe y active conocimiento sin revisión independiente:",
      "",
      "| Rol editorial | Facultades permitidas | Restricciones obligatorias |",
      "| --- | --- | --- |",
      "| **Autor de conocimiento** | Consultar catálogo, redactar borradores de guías/Skills/recorridos, crear versiones, proponer ajustes de configuración no secretos y enviar a revisión | No puede aprobar ni activar sus propias versiones |",
      "| **Evaluador** | Crear y ejecutar casos sintéticos en el Laboratorio de evaluación (motores documental e híbrido simulado) y revisar señales agregadas | No puede activar sin aprobación dual |",
      "| **Aprobador** | Aprobar o rechazar revisiones que superaron evaluación sintética satisfactoria | Debe ser una cuenta distinta de la autora de la revisión |",
      "| **Responsable de activación** | Activar o retirar versiones aprobadas en la proyección de búsqueda, reindexar y cerrar señales de aprendizaje tras reevaluación post-activación | Requiere aprobación previa y evaluación vigente; nunca habilita egreso externo sin autorización explícita |",
      "",
      "### Propuesta de habilitación con cuentas reales (considerando 1 administrador original actual)",
      "",
      "Actualmente la base original (`egresados_db`) registra **un único administrador activo** (`admin@example.test`). Otorgarle automáticamente las cuatro facultades editoriales eliminaría la segregación de funciones. Se propone el siguiente esquema para habilitar Assistant Studio en un futuro entorno institucional:",
      "",
      "1. **Mantener tablas de permisos editoriales en `assistant_studio`** (no inferir permisos solo por `users.role = 'admin'`), asignando facultades por `user_id` UUID y facultad explícita (`autor`, `evaluador`, `aprobador`, `activador`).",
      "2. **Designar al menos dos cuentas administrativas reales verificadas** (por ejemplo, Responsable Técnico/Docente como `autor`/`evaluador` y Dirección de Carrera o Segundo Administrador como `aprobador`/`activador`).",
      "3. **Conservar el bloqueo en servidor (`StudioStore.js`)** que impide aprobar la propia revisión (`author_id !== approver_id`) y exige evaluación sintética previa.",
      "4. **Mantener las 68 guías en `pendiente_aprobacion`** hasta su revisión institucional gradual por módulo.",
      "5. **Registrar toda transición editorial en la auditoría de `assistant_studio`** sin almacenar conversaciones reales ni datos personales de usuarios.",
      "",
      "## 3. Flujo operativo en el laboratorio Farol",
      "",
      "1. **Catálogo y edición versionada**: abrir `Gestión → Assistant Studio` en `127.0.0.1:8091`. Editar una guía, Skill o recorrido genera una nueva revisión en borrador y permite comparar versiones en paralelo con previsualización estructurada (sin HTML arbitrario).",
      "2. **Evaluación sintética**: antes de enviar a aprobación, registrar y ejecutar al menos un caso sintético que valide intención, evidencia, Skills, destinos y abstención en modo documental y/o híbrido simulado.",
      "3. **Aprobación dual y activación**: una segunda cuenta autorizada revisa la evaluación, aprueba la revisión y la activa transaccionalmente en la proyección del ámbito. Reindexar reconstruye el índice y audita destinos estáticos del catálogo.",
      "4. **Bandeja de aprendizaje supervisado**: agrupa señales técnicas de los últimos 30 días (sin texto libre ni datos personales): insuficiencia de evidencia, guía/Skill incompleta, intención desconocida, valoraciones negativas y recorridos incompletos o con anclas faltantes. El cierre requiere vincular una versión activa y una reevaluación aprobada ejecutada después de la activación.",
      "5. **Configuración de modelo y personalidad**: admite seleccionar `openai/gpt-oss-120b` (predeterminado) u `openai/gpt-oss-20b` (alternativa) y parámetros no secretos sujetos a aprobación. Los motores ejecutables desde Studio se limitan a **documental** e **híbrido simulado**; ninguna acción en Studio dispara llamadas a Groq.",
      "",
      "## 4. Alumni Agent Studio en Farol 8091",
      "",
      "Abre Gestión → Assistant Studio → Alumni Agent Studio. Consulta los agentes, los esquemas MCP, los proveedores y las cuotas de referencia, los flujos, los permisos efectivos y la auditoría filtrada. El Laboratorio de agentes usa casos sintéticos fijos y registra la evaluación editorial de cada revisión.",
      "",
      "Para versionar un agente, selecciona Agentes, abre el agente y elige Revisar versiones editoriales. Guarda la propuesta, evalúa el borrador y envíalo a revisión. La cuenta aprobadora es distinta de la autora. La revisión activa puede ajustar el tono o pedir una verificación previa en Farol. Los permisos y las herramientas ejecutables siguen definidos en el servidor.",
      "",
      "Una campaña muestra los datos faltantes y pide confirmar cada borrador. Abre el comunicado guardado desde el resultado de la conversación. Completa los campos, prepara la revisión y confirma el nuevo guardado. Los borradores institucionales permanecen aislados. Los proveedores externos están deshabilitados.",
      "",
      "La burbuja ofrece Tareas para consultar, pausar y reanudar borradores en la sesión vigente. El micrófono dura como máximo veinte segundos y el laboratorio proporciona una transcripción sintética editable. En Gestión se puede solicitar un fondo simulado y confirmar su incorporación a la biblioteca del Studio elegido.",
      "",
      "## 5. Capturas de referencia (entorno de laboratorio Farol)",
      "",
      makeFigure("documentacion/capturas/red-alumni-ai-fases-16-17/06-comunicado-en-agent-studio.png", "Borrador de comunicado de la campaña de desarrollo web en Agent Studio."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-16-17/08-agent-studio-movil.png", "Laboratorio de agentes en la vista móvil."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-18-19/04-recuperada-tras-reinicio.png", "Campaña recuperada desde su sesión de Farol tras reiniciar el servicio."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-6-7-8/assistant-studio-1920.png", "Captura de laboratorio (Farol): vista principal de Assistant Studio en escritorio 1920 × 1080."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-6-7-8/laboratorio-1366.png", "Captura de laboratorio (Farol): evaluador sintético de revisiones en 1366 × 768."),
      makeFigure("documentacion/capturas/red-alumni-ai-fases-6-7-8/aprendizaje-1366.png", "Captura de laboratorio (Farol): bandeja de señales técnicas y aprendizaje supervisado en 1366 × 768."),
    ].join("\n"),
  });

  // 6. Manual técnico (arquitectura, seguridad, bases, inventario y producción)
  const guideRows = guides.map(g => `| \`${g.id}\` | ${g.acceso} | \`${g.modulo}\` | \`${g.ruta}\` | \`${g.estado}\` |`).join("\n");
  const skillRows = skills.map(s => `| \`${s.id}\` | ${s.acceso} | ${s.nombre} | ${s.intenciones.join(", ")} | ${s.origen} |`).join("\n");
  const tourRows = tours.map(t => {
    const inOriginal = ["tour-directorio", "tour-verificacion", "tour-cv"].includes(t.id) ? "Sí" : "No (solo Farol)";
    return `| \`${t.id}\` | ${t.acceso} | ${t.categoria} | \`${t.rutaInicial}\` | ${t.pasos.length} | ${inOriginal} |`;
  }).join("\n");

  docs.push({
    slug: "06-manual-tecnico",
    title: "Manual Técnico — Arquitectura, Seguridad y Preparación para Producción",
    subtitle: "Red Alumni AI (Fases 0 a 10) · Documento técnico de referencia",
    audience: "Desarrolladores, administradores de sistemas y responsables de seguridad",
    guideCount: guides.length,
    markdown: [
      "# Manual Técnico — Red Alumni AI",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "## 1. Arquitectura de entornos y aislamiento",
      "",
      ENV_MATRIX_MD,
      "",
      "### Topología Docker y separación de datos",
      "",
      "- **Base principal (`egresados_db`)**: PostgreSQL 16 sobre volumen `reg_egresados_colores_egresados_pg_data` con **19 migraciones** (`001` a `019`). Contiene **0 tablas ni esquemas del asistente**.",
      "- **Base aislada del asistente (`egresados_ai_lab_db`)** · PostgreSQL 16 en la red interna `egresados_ai_lab_net`, sin puerto publicado al host. Aloja `red_alumni_ai_lab` y `red_alumni_ai_ui`. Las migraciones aisladas `020`–`028` abarcan corpus, presupuesto, edición, acciones, flujos, memoria de trabajo y confirmación de fondos.",
      "- **Puerta de enlace original (`egresados_ai_original_local`, `127.0.0.1:8081`)**: proxy de loopback implementado en `originalAssistantGateway.js`, `originalLocalRuntime.js` y `assistantOriginalLocal.js`. Reenvía tráfico de la aplicación a `http://egresados_frontend` y atiende `/api/asistente/*` localmente con pools de solo lectura (`ai_read_publico`, `ai_read_graduados`, `ai_read_admin`).",
      "- **Control de red**: la red de borde `egresados_ai_lab_ui_net` opera con `enable_ip_masquerade=false` (sin NAT saliente) y el gateway rechaza cabeceras de proxy (`forwarded`, `x-real-ip`, `x-forwarded-*`), orígenes externos y rutas con `//` o `\\`.",
      "",
      "## 2. Seguridad, autenticación y roles PostgreSQL",
      "",
      "- **Autenticación real en `8081`**: `readOriginalPrincipal` extrae exclusivamente el par firmado `session` + `session.sig` (descarta `alumni_lab_session`, cookies duplicadas o sin firma) y revalida contra `GET /api/auth/me` con `redirect: 'error'`. Verifica `user.isActive === true`, UUID válido y rol real en servidor.",
      "- **Vinculación de sesión**: `createAssistantWeb` genera un token HMAC-SHA256 (`x-alumni-context`) ligado a `(user.id, user.role, sha256(cookie))` con clave aleatoria por proceso. El cambio de cuenta, expiración o cierre invalida inmediatamente el historial privado.",
      "- **Principio de mínimo privilegio en PostgreSQL**: los lectores `ai_read_*` solo tienen `SELECT` sobre las vistas aprobadas de su ámbito; `ai_eval_*` solo se usan en laboratorio; `ai_events`, `ai_llm_budget`, `ai_studio` y `ai_studio_signal` tienen permisos acotados por tabla. El rol propietario `assistant_lab_owner` nunca atiende consultas de usuarios.",
      "- **Protección de credenciales y datos**: `.env` y `.assistant-lab/` están excluidos de Git y del contexto Docker. `containsSensitiveValue` bloquea correos, códigos personales y credenciales antes de enrutar consultas. `original-local` desactiva escritura de feedback (`feedbackEnabled: false`) y señales de recorridos (`context?.entorno === 'original-local'`).",
      "",
      "## 3. Motores de respuesta y control de GroqCloud",
      "",
      "- **Motor documental (`DeterministicProvider`)**: opera 100 % local sin red ni proveedor externo mediante recuperación léxica FTS en PostgreSQL, selección de Skills y ensamblado determinista con citas.",
      "- **Motor híbrido simulado (`HybridProvider` + `SimulatedAdapter`)**: ejerce el contrato JSON estricto, límites de presupuesto por ámbito (`PgLlmBudget`), deduplicación de caché, circuito de fallos y degradación automática a documental sin tráfico externo.",
      "- **Proveedor externo GroqCloud (`GroqCloudAdapter`)**: configurado con `openai/gpt-oss-120b` (predeterminado) y `openai/gpt-oss-20b` (alternativa). Permanece bloqueado salvo confirmación explícita de plan gratuito, huella de suite autorizada y cuota disponible. Registro histórico en `.assistant-lab/groq-phase31.ndjson` (40 solicitudes y 15.773 tokens de Fase 3.1; **0 solicitudes adicionales en Fases 4–10**).",
      "",
      "## 4. Comandos operativos locales",
      "",
      "```powershell",
      "# Iniciar o detener solo la integración original con Alumni AI (127.0.0.1:8081)",
      ".\\pruebas_desarrollo\\assistant\\run-original-local.ps1",
      "# Modalidad explícita de evaluación documental local (deshabilitada por defecto; 68 guías en evaluación y 12 recorridos)",
      ".\\pruebas_desarrollo\\assistant\\run-original-local.ps1 -EvaluacionLocal",
      ".\\pruebas_desarrollo\\assistant\\run-original-local.ps1 -Detener",
      "",
      "# Iniciar o detener el laboratorio Farol híbrido simulado (8091) o documental (8092)",
      ".\\pruebas_desarrollo\\assistant\\run-web-lab.ps1",
      ".\\pruebas_desarrollo\\assistant\\run-web-lab.ps1 -Modo documental",
      "",
      "# Ejecutar suite completa de Node (59 pruebas) + banco de 132 casos (con 8081/8091/8092 detenidos)",
      ".\\pruebas_desarrollo\\assistant\\run-local.ps1",
      "",
      "# Regenerar manuales (Markdown, HTML y PDF)",
      "node backend/scripts/generate_manuals.js",
      "```",
      "",
      "## 5. Preparación para producción (plan documental — NO ejecutado)",
      "",
      "> **Estado**: **NO APTO TODAVÍA PARA PRODUCCIÓN** mientras existan bloqueos abiertos (ver sección 5.2).",
      "",
      "### 5.1 Arquitectura y requisitos del VPS",
      "",
      "- **Arquitectura recomendada**: mantener el servicio principal de Red Alumni (`egresados2-frontend`, `egresados2-backend`, `egresados2-db`) separado de la base del corpus del asistente (`red_alumni_ai_lab`) en red interna Docker sin exposición pública del puerto 5432.",
      "- **Requisitos mínimos adicionales del VPS**: +512 MB RAM dedicados para el servicio del asistente y PostgreSQL de corpus (adicionales a los límites actuales de `docker-compose.vps.yml`), 1 vCPU compartida, volumen persistente dedicado para el corpus y cifrado TLS en el proxy inverso.",
      "- **Configuración segura**: definir `CERTIFICATE_VERIFICATION_URL` con dominio HTTPS institucional, mantener `COOKIE_SECURE=true` detrás de HTTPS, restringir `ASSISTANT_ENABLED` mediante interruptor explícito, aplicar `rate-limit`, `helmet`, `Cache-Control: no-store` y prohibir cabeceras de suplantación no confiables.",
      "- **Migraciones aisladas** · Aplicar `001`–`019` en la base de la aplicación y `020`–`028` exclusivamente en la base separada del asistente con roles PostgreSQL de mínimo privilegio (`ai_read_*`, `ai_events`, `ai_llm_budget`, `ai_studio`, `ai_actions`).",
      "- **Gestión de credenciales y presupuesto Groq**: almacenar `ASSISTANT_LLM_API_KEY` en variables de entorno protegidas del host (fuera del repositorio y sin exposición en logs), mantener límites estrictos de RPM/TPM y cuota diaria por ámbito en `assistant_events.llm_budget`, con degradación automática a motor documental al agotarse el saldo.",
      "- **Permisos editoriales y aprobación de conocimiento**: crear al menos dos cuentas administrativas reales verificadas con roles editoriales disjuntos (autor/evaluador vs. aprobador/activador) antes de habilitar Assistant Studio, y aprobar institucionalmente las guías por módulo antes de pasarlas de `pendiente_aprobacion` a `aprobada`.",
      "- **Actualización y recuperación**: copias de seguridad separadas por volumen (`pg_dump` de `egresados2-db` y del corpus), reindexación idempotente tras despliegues y plan de reversión inmediata deshabilitando la ruta `/api/asistente` sin afectar la plataforma principal.",
      "",
      "### 5.2 Bloqueos y requisitos pendientes antes de producción",
      "",
      "1. **Revisión y aprobación humana de las 68 guías** actualmente en `pendiente_aprobacion` (`0` guías publicadas).",
      "2. **Asignación de permisos editoriales reales con separación de funciones** (actualmente existe un único administrador `admin@example.test`, insuficiente para aprobación dual).",
      "3. **Validación manual autenticada** en `127.0.0.1:8081` con la cuenta administrativa original y una cuenta real de graduado.",
      "4. **Validación real de GroqCloud a través del endpoint operativo** (actualmente solo validado mediante el evaluador sintético de Fase 3.1 con Taller Farol) y revisión institucional de la política de privacidad / Zero Data Retention de Groq.",
      "5. **Aprovisionamiento de infraestructura y variables de producción** (TLS, `CERTIFICATE_VERIFICATION_URL`, cuotas, monitoreo y alertas en VPS).",
      "",
      "## 6. Inventario completo del corpus (68 guías, 22 Skills y 12 recorridos)",
      "",
      `### 6.1 Guías de referencia (${guides.length})`,
      "",
      "| ID | Ámbito | Módulo | Ruta | Estado |",
      "| --- | --- | --- | --- | --- |",
      guideRows,
      "",
      `### 6.2 Skills registradas (${skills.length})`,
      "",
      "| ID | Ámbito | Nombre | Intenciones | Origen |",
      "| --- | --- | --- | --- | --- |",
      skillRows,
      "",
      `### 6.3 Recorridos interactivos (${tours.length})`,
      "",
      "| ID | Ámbito | Tipo | Ruta inicial | Pasos | Habilitado en `8081` |",
      "| --- | --- | --- | --- | ---: | --- |",
      tourRows,
    ].join("\n"),
  });

  // 7. Guías rápidas de procedimientos principales
  const quickPick = [
    ["pub-directorio", "8080 · 8081 · Farol", "tour-directorio (8081 y Farol)"],
    ["pub-registro", "8080 · 8081 · Farol", "tour-registro (solo Farol)"],
    ["pub-verificar-certificado", "8080 · 8081 · Farol", "tour-verificacion (8081 y Farol)"],
    ["grad-editar-ficha", "8080 · 8081 · Farol", "tour-ficha (solo Farol)"],
    ["grad-cv", "8080 · 8081 · Farol", "tour-cv (8081 y Farol)"],
    ["grad-cartas", "8080 · 8081 · Farol", "Guía documental"],
    ["grad-publicar-consulta", "8080 · 8081 · Farol", "Guía documental"],
    ["adm-moderar-ficha", "8080 · 8081 · Farol", "Guía documental"],
    ["adm-banner-crear", "8080 · 8081 · Farol", "tour-banner (solo Farol)"],
    ["adm-cert-plantilla", "8080 · 8081 · Farol", "tour-cert-plantilla (solo Farol)"],
    ["adm-cert-importar", "8080 · 8081 · Farol", "tour-cert-excel (solo Farol)"],
    ["adm-cert-emision-lote", "8080 · 8081 · Farol", "Guía documental"],
  ];
  const byId = new Map(guides.map(g => [g.id, g]));
  const quickCards = quickPick.map(([id, availability, tourNote], idx) => {
    const g = byId.get(id);
    const proc = g.sections.find(s => s.heading === "Procedimiento")?.text ?? "";
    const res = g.sections.find(s => s.heading === "Resultado esperado")?.text ?? "";
    return [
      `## ${idx + 1}. ${g.titulo}`,
      "",
      `- **Ruta**: \`${g.ruta}\` · **Ámbito**: ${g.acceso} · **Disponibilidad**: ${availability} · **Recorrido**: ${tourNote}`,
      "",
      proc,
      "",
      `**Resultado esperado**: ${res}`,
      "",
      "---",
      "",
    ].join("\n");
  });

  docs.push({
    slug: "07-guias-rapidas",
    title: "Guías Rápidas de Procedimientos Principales",
    subtitle: "Referencia operativa concisa · Red Alumni UAJMS · Borrador institucional",
    audience: "Visitantes, graduados y administradores",
    guideCount: quickPick.length,
    markdown: [
      "# Guías Rápidas de Procedimientos Principales",
      "",
      `> **${DRAFT_NOTICE}**`,
      "",
      "Resumen operativo en pasos breves de los **12 procedimientos más frecuentes** de Red Alumni UAJMS.",
      "",
      ENV_MATRIX_MD,
      "",
      ...quickCards,
    ].join("\n"),
  });

  return docs;
}

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function imageDataUri(absPath) {
  const ext = path.extname(absPath).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return `data:${mime};base64,${readFileSync(absPath).toString("base64")}`;
}

function inlineMd(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const safe = /^(?:https?:\/\/|\.\.?\/|\/|#)/i.test(href) ? href : "#";
    return `<a href="${escapeHtml(safe)}">${label}</a>`;
  });
  return out;
}

function markdownToHtml(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    // Fenced code block
    if (line.startsWith("```")) {
      const code = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { code.push(lines[i]); i++; }
      i++;
      out.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) { out.push("<hr>"); i++; continue; }

    // Headings
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      out.push(`<h${level}>${inlineMd(h[2])}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const q = [];
      while (i < lines.length && lines[i].startsWith("> ")) { q.push(lines[i].slice(2)); i++; }
      out.push(`<blockquote>${inlineMd(q.join(" "))}</blockquote>`);
      continue;
    }

    // Image figure
    const img = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (img) {
      const alt = img[1];
      const rel = img[2].replace(/^\.\.\/\.\.\//, "");
      const abs = path.join(rootDir, rel);
      let caption = alt;
      if (i + 2 < lines.length && /^\*.*\*$/.test(lines[i + 2].trim())) {
        caption = lines[i + 2].trim().slice(1, -1);
        i += 2;
      }
      if (existsSync(abs)) {
        out.push(`<figure><img src="${imageDataUri(abs)}" alt="${escapeHtml(alt)}"><figcaption>${inlineMd(caption)}</figcaption></figure>`);
      }
      i++;
      continue;
    }

    // Table
    if (line.startsWith("|") && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1])) {
      const splitRow = row => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
      const headers = splitRow(line);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].startsWith("|")) { bodyRows.push(splitRow(lines[i])); i++; }
      out.push(
        "<table><thead><tr>" + headers.map(c => `<th>${inlineMd(c)}</th>`).join("") + "</tr></thead><tbody>" +
        bodyRows.map(r => "<tr>" + r.map(c => `<td>${inlineMd(c)}</td>`).join("") + "</tr>").join("") +
        "</tbody></table>",
      );
      continue;
    }

    // Unordered list
    if (/^- /.test(line)) {
      const items = [];
      while (i < lines.length && /^- /.test(lines[i])) { items.push(lines[i].slice(2)); i++; }
      out.push("<ul>" + items.map(it => `<li>${inlineMd(it)}</li>`).join("") + "</ul>");
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\d+\.\s+/, "")); i++; }
      out.push("<ol>" + items.map(it => `<li>${inlineMd(it)}</li>`).join("") + "</ol>");
      continue;
    }

    // Paragraph
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|> |```|\||- |\d+\.\s|---+$|!\[)/.test(lines[i])) {
      para.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${inlineMd(para.join(" "))}</p>`);
  }
  return out.join("\n");
}

function wrapHtml(doc, bodyHtml, logos) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(doc.title)} — Red Alumni UAJMS</title>
<style>
  @page { size: A4; margin: 18mm 16mm 18mm 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 24px 32px; color: #111111; background: #ffffff;
    font-family: "Segoe UI", Arial, Helvetica, sans-serif; font-size: 10.5pt; line-height: 1.5;
  }
  .doc-shell { max-width: 900px; margin: 0 auto; }
  .inst-header {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding-bottom: 12px; border-bottom: 3px solid #7A1F2B; margin-bottom: 14px;
  }
  .inst-header img { height: 58px; width: auto; object-fit: contain; }
  .inst-center { text-align: center; flex: 1; }
  .inst-center .uni { font-size: 9.5pt; font-weight: 700; color: #14213D; letter-spacing: .04em; text-transform: uppercase; }
  .inst-center .career { font-size: 8.5pt; font-weight: 600; color: #7A1F2B; margin-top: 2px; }
  .inst-center .doc-title { font-size: 14pt; font-weight: 700; color: #111111; margin-top: 6px; }
  .inst-center .doc-meta { font-size: 8.5pt; color: #333333; margin-top: 2px; }
  .draft-ribbon {
    background: #FFF6E5; border: 1px solid #C98A1A; border-left: 4px solid #7A1F2B;
    color: #111111; padding: 8px 12px; font-size: 8.8pt; margin-bottom: 16px; border-radius: 3px;
  }
  h1 { font-size: 16pt; color: #14213D; border-bottom: 1px solid #D5DCE6; padding-bottom: 5px; margin: 18px 0 10px; }
  h2 { font-size: 13pt; color: #7A1F2B; margin: 18px 0 8px; page-break-after: avoid; }
  h3 { font-size: 11.2pt; color: #14213D; margin: 14px 0 6px; page-break-after: avoid; }
  h4 { font-size: 10pt; color: #222222; margin: 10px 0 4px; page-break-after: avoid; }
  p, li { color: #111111; margin: 5px 0; }
  ul, ol { padding-left: 20px; margin: 6px 0 10px; }
  blockquote {
    margin: 10px 0; padding: 8px 12px; background: #F5F7FA; border-left: 4px solid #14213D; color: #111111;
  }
  code {
    font-family: Consolas, "Courier New", monospace; font-size: 9pt;
    background: #F1F4F8; padding: 1px 4px; border-radius: 3px; color: #111111;
  }
  pre {
    background: #F5F7FA; border: 1px solid #D5DCE6; padding: 10px 12px; overflow-x: auto;
    border-radius: 4px; page-break-inside: avoid;
  }
  pre code { background: transparent; padding: 0; font-size: 8.5pt; }
  table {
    width: 100%; border-collapse: collapse; margin: 10px 0 14px; font-size: 8.8pt;
    table-layout: auto; word-wrap: break-word;
  }
  th, td { border: 1px solid #C8D1DC; padding: 6px 8px; text-align: left; vertical-align: top; color: #111111; }
  th { background: #14213D; color: #ffffff; font-weight: 600; }
  tbody tr:nth-child(even) { background: #F8FAFC; }
  tr { page-break-inside: avoid; }
  figure {
    margin: 12px 0 16px; padding: 8px; border: 1px solid #D5DCE6; background: #FAFBFD;
    text-align: center; page-break-inside: avoid;
  }
  figure img { max-width: 100%; max-height: 430px; height: auto; border: 1px solid #E2E8F0; }
  figcaption { font-size: 8.5pt; color: #222222; margin-top: 6px; font-style: italic; }
  hr { border: 0; border-top: 1px solid #DCE3EC; margin: 14px 0; }
  a { color: #14213D; text-decoration: underline; }
  .inst-footer {
    margin-top: 24px; padding-top: 10px; border-top: 1px solid #C8D1DC;
    font-size: 8pt; color: #333333; display: flex; justify-content: space-between;
  }
  @media print {
    body { padding: 0; }
    .doc-shell { max-width: none; }
  }
</style>
</head>
<body>
<div class="doc-shell">
  <header class="inst-header">
    <img src="${logos.uajms}" alt="Escudo de la UAJMS">
    <div class="inst-center">
      <div class="uni">Universidad Autónoma Juan Misael Saracho</div>
      <div class="career">Carrera de Ingeniería Informática · Sede Yacuiba</div>
      <div class="doc-title">${escapeHtml(doc.title)}</div>
      <div class="doc-meta">${escapeHtml(doc.audience)} · ${DATE_LABEL} · Borrador para revisión institucional</div>
    </div>
    <img src="${logos.informatica}" alt="Logo Ingeniería Informática UAJMS">
  </header>
  <div class="draft-ribbon"><strong>Estado documental:</strong> ${escapeHtml(DRAFT_NOTICE)}</div>
  <main>${bodyHtml}</main>
  <footer class="inst-footer">
    <span>Red Alumni Informática Yacuiba — UAJMS</span>
    <span>Borrador generado automáticamente desde docs/asistente/ · ${DATE_LABEL}</span>
  </footer>
</div>
</body>
</html>`;
}

async function renderPdfs(htmlFiles) {
  if (process.argv.includes("--no-pdf")) return { generated: 0, skipped: true };
  const require = createRequire(import.meta.url);
  const pwPath = process.env.ASSISTANT_PLAYWRIGHT ?? path.join(rootDir, ".assistant-lab/browser/node_modules/playwright");
  if (!existsSync(pwPath)) return { generated: 0, skipped: true, reason: "playwright_no_disponible" };
  const { chromium } = require(pwPath);
  const binary = [
    process.env.ASSISTANT_BROWSER_EXECUTABLE,
    chromium.executablePath(),
    path.join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe"),
  ].find(file => file && existsSync(file));
  if (!binary) return { generated: 0, skipped: true, reason: "navegador_no_disponible" };

  const browser = await chromium.launch({ executablePath: binary, headless: true });
  let count = 0;
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    for (const { slug, htmlPath, pdfPath } of htmlFiles) {
      await page.setContent(readFileSync(htmlPath, "utf8"), { waitUntil: "load" });
      await page.pdf({
        path: pdfPath,
        format: "A4",
        printBackground: true,
        margin: { top: "14mm", right: "14mm", bottom: "16mm", left: "14mm" },
        displayHeaderFooter: true,
        headerTemplate: "<div></div>",
        footerTemplate: `<div style="width:100%;font-size:8px;color:#333;padding:0 14mm;display:flex;justify-content:space-between;"><span>Red Alumni UAJMS · Borrador institucional (${slug})</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
      });
      const buf = readFileSync(pdfPath);
      if (buf.subarray(0, 5).toString("utf8") !== "%PDF-") throw new Error(`PDF inválido: ${pdfPath}`);
      count++;
    }
    await context.close();
  } finally {
    await browser.close();
  }
  return { generated: count, skipped: false };
}

function assertNoSensitiveLeaks(content, label) {
  const forbidden = [/Prueba123!/i, /Farol-Laboratorio-42/i, /gsk_[A-Za-z0-9]{10,}/, /ASSISTANT_LLM_API_KEY\s*=\s*\S+/, /DB_PASSWORD\s*=\s*\S+/];
  for (const rx of forbidden) {
    if (rx.test(content)) throw new Error(`Contenido sensible detectado en ${label}: ${rx}`);
  }
}

export async function generateAllManuals(only) {
  mkdirSync(mdDir, { recursive: true });
  mkdirSync(htmlDir, { recursive: true });
  mkdirSync(pdfDir, { recursive: true });

  const corpus = loadCorpus();
  const manuals = buildManuals(corpus).filter(doc => !only || doc.slug === only);
  if (!manuals.length) throw new Error("Manual desconocido.");
  const logos = {
    uajms: imageDataUri(path.join(rootDir, "frontend/assets/escudo-uajms.jpg")),
    informatica: imageDataUri(path.join(rootDir, "frontend/assets/logo-informatica.png")),
  };

  const htmlTargets = [];
  for (const doc of manuals) {
    assertNoSensitiveLeaks(doc.markdown, `${doc.slug}.md`);
    const mdPath = path.join(mdDir, `${doc.slug}.md`);
    const htmlPath = path.join(htmlDir, `${doc.slug}.html`);
    const pdfPath = path.join(pdfDir, `${doc.slug}.pdf`);
    writeFileSync(mdPath, doc.markdown.trimEnd() + "\n", "utf8");
    const html = wrapHtml(doc, markdownToHtml(doc.markdown), logos);
    assertNoSensitiveLeaks(html, `${doc.slug}.html`);
    writeFileSync(htmlPath, html, "utf8");
    htmlTargets.push({ slug: doc.slug, htmlPath, pdfPath });
  }

  const pdfResult = await renderPdfs(htmlTargets);

  const indexMd = [
    "# Biblioteca de Manuales — Red Alumni Informática Yacuiba (UAJMS)",
    "",
    `> **${DRAFT_NOTICE}**`,
    "",
    `Generado de forma reproducible desde las **${corpus.guides.length} guías**, **${corpus.skills.length} Skills** y **${corpus.tours.length} recorridos interactivos** mediante \`node backend/scripts/generate_manuals.js\`.`,
    "",
    "| Documento | Audiencia | Markdown | HTML | PDF |",
    "| --- | --- | --- | --- | --- |",
    ...manuals.map(m =>
      `| **${m.title}** | ${m.audience} | [MD](markdown/${m.slug}.md) | [HTML](html/${m.slug}.html) | ${pdfResult.skipped ? "Omitido" : `[PDF](pdf/${m.slug}.pdf)`} |`),
    "",
    "## Disponibilidad por entorno",
    "",
    ENV_MATRIX_MD,
    "",
  ].join("\n");
  if (!only) writeFileSync(path.join(outRoot, "README.md"), indexMd, "utf8");

  return {
    guides: corpus.guides.length,
    skills: corpus.skills.length,
    tours: corpus.tours.length,
    manuals: manuals.length,
    pdf: pdfResult,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = await generateAllManuals(process.argv[2]);
  console.log(JSON.stringify(summary, null, 2));
}
