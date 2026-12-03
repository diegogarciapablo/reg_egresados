export const CATEGORY_LABELS = {
  general: "General",
  participacion: "Participación académica",
  aprobacion: "Aprobación de curso",
  reconocimiento: "Reconocimiento institucional",
  merito: "Mérito académico",
  conferencia: "Conferencia",
  taller: "Taller práctico",
  formacion: "Formación continua",
  agradecimiento: "Agradecimiento",
};

export const FONT_CATALOG = [
  { key: "montserrat", label: "Montserrat", css: '"Montserrat", sans-serif', group: "Sans serif moderna" },
  { key: "inter", label: "Inter", css: '"Inter", sans-serif', group: "Sans serif limpia" },
  { key: "opensans", label: "Open Sans", css: '"Open Sans", sans-serif', group: "Sans serif legible" },
  { key: "notosans", label: "Noto Sans (Unicode)", css: '"Noto Sans", sans-serif', group: "Sans serif Unicode" },
  { key: "playfair", label: "Playfair Display", css: '"Playfair Display", serif', group: "Serif editorial" },
  { key: "lora", label: "Lora", css: '"Lora", serif', group: "Serif académica" },
  { key: "cinzel", label: "Cinzel", css: '"Cinzel", serif', group: "Serif monumental" },
  { key: "baskerville", label: "Libre Baskerville", css: '"Libre Baskerville", serif', group: "Serif clásica" },
  { key: "greatvibes", label: "Great Vibes", css: '"Great Vibes", cursive', group: "Caligráfica" },
  { key: "sans", label: "Helvetica (Estándar)", css: "Helvetica, Arial, sans-serif", group: "PDF estándar" },
  { key: "serif", label: "Times (Estándar)", css: '"Times New Roman", Times, serif', group: "PDF estándar" },
  { key: "mono", label: "Courier (Estándar)", css: '"Courier New", Courier, monospace', group: "PDF estándar" },
];

export const FONT_CSS_MAP = Object.fromEntries(FONT_CATALOG.map((f) => [f.key, f.css]));

const uid = () => crypto.randomUUID();
const base = (extra) => ({
  id: uid(),
  rotation: 0,
  locked: false,
  visible: true,
  opacity: 1,
  ...extra,
});

export const INSTITUTIONAL_TEMPLATE_IDS = {
  "demo-participacion": "186b633a-4e4d-4801-8a64-10536118c001",
  "demo-aprobacion": "186b633a-4e4d-4801-8a64-10536118c002",
  "demo-reconocimiento": "186b633a-4e4d-4801-8a64-10536118c003",
};

export function buildInstitutionalTemplates() {
  return [
    // 1. Participación académica — Clásico institucional UAJMS (A4 horizontal)
    {
      key: "demo-participacion",
      styleTag: "Clásico institucional",
      category: "participacion",
      name: "Participación Académica",
      isDemo: true,
      document: {
        width: 297, height: 210, background: "#fdfcf8", backgroundAssetId: null, backgroundOpacity: 1, bleedMm: 0,
        fields: [
          { key: "nombre", label: "Nombre completo", required: true },
          { key: "curso", label: "Actividad académica", required: true },
          { key: "horas", label: "Carga horaria", required: false },
          { key: "fecha", label: "Lugar y fecha", required: false },
        ],
        layers: [
          base({ name: "Banda superior azul marino", type: "shape", shape: "rectangle", x: 0, y: 0, width: 297, height: 11, color: "#14213D", fillEnabled: true, strokeWidth: 0, borderRadius: 0 }),
          base({ name: "Franja borgoña", type: "shape", shape: "rectangle", x: 0, y: 11, width: 297, height: 2.5, color: "#7A1F2B", fillEnabled: true, strokeWidth: 0, borderRadius: 0 }),
          base({ name: "Marco doble institucional", type: "shape", shape: "frame", x: 10, y: 18, width: 277, height: 182, color: "#7A1F2B", strokeColor: "#14213D", strokeWidth: 1.5, fillEnabled: false }),
          base({ name: "Etiqueta no oficial", type: "shape", shape: "rectangle", x: 92, y: 24.5, width: 113, height: 7.2, color: "#7A1F2B", fillEnabled: true, strokeWidth: 0, borderRadius: 3.6 }),
          base({ name: "Aviso demostración", type: "text", text: "DEMOSTRACIÓN — SIN VALIDEZ OFICIAL", x: 94, y: 26, width: 109, height: 4.5, font: "montserrat", size: 8, bold: true, italic: false, color: "#ffffff", align: "center", lineHeight: 1.1, letterSpacing: 0.5, autoFit: true }),
          base({ name: "Universidad", type: "text", text: "UNIVERSIDAD AUTÓNOMA JUAN MISAEL SARACHO", x: 24, y: 36, width: 249, height: 8, font: "cinzel", size: 13.5, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.15, letterSpacing: 0.6, autoFit: true }),
          base({ name: "Carrera", type: "text", text: "CARRERA DE INGENIERÍA INFORMÁTICA · SEDE YACUIBA", x: 24, y: 44.5, width: 249, height: 6, font: "montserrat", size: 9, bold: true, italic: false, color: "#7A1F2B", align: "center", lineHeight: 1.2, letterSpacing: 1, autoFit: true }),
          base({ name: "Título principal", type: "text", text: "CERTIFICADO DE PARTICIPACIÓN", x: 22, y: 55, width: 253, height: 15, font: "cinzel", size: 25, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.1, autoFit: true }),
          base({ name: "Otorgamiento", type: "text", text: "Se confiere el presente reconocimiento académico a:", x: 36, y: 73, width: 225, height: 7.5, font: "lora", size: 12.5, bold: false, italic: true, color: "#475569", align: "center", lineHeight: 1.2, autoFit: true }),
          base({ name: "Nombre del participante", type: "field", field: "nombre", x: 24, y: 83.5, width: 249, height: 21, font: "playfair", size: 31, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.15, autoFit: true }),
          base({ name: "Línea borgoña", type: "shape", shape: "line", x: 78, y: 106, width: 141, height: 1, color: "#7A1F2B", strokeColor: "#7A1F2B", strokeWidth: 0.8, fillEnabled: false }),
          base({ name: "Conector", type: "text", text: "Por su activa participación en la actividad académica:", x: 35, y: 111, width: 227, height: 7, font: "opensans", size: 11, bold: false, italic: false, color: "#334155", align: "center", lineHeight: 1.2, autoFit: true }),
          base({ name: "Actividad o curso", type: "field", field: "curso", x: 28, y: 119.5, width: 241, height: 15, font: "montserrat", size: 15, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.25, autoFit: true }),
          base({ name: "Carga horaria", type: "field", field: "horas", x: 45, y: 136, width: 207, height: 7.5, font: "opensans", size: 11, bold: false, italic: false, color: "#475569", align: "center", lineHeight: 1.2, autoFit: true }),
          base({ name: "Fecha", type: "field", field: "fecha", x: 45, y: 144.5, width: 207, height: 7.5, font: "lora", size: 10.5, bold: false, italic: true, color: "#64748b", align: "center", lineHeight: 1.2, autoFit: true }),
          base({ name: "Línea firma 1", type: "shape", shape: "line", x: 36, y: 173, width: 66, height: 0.8, color: "#14213D", strokeColor: "#14213D", strokeWidth: 0.6, fillEnabled: false }),
          base({ name: "Cargo firma 1", type: "text", text: "Dirección de Carrera\n(Firma de muestra no oficial)", x: 30, y: 175, width: 78, height: 13, font: "opensans", size: 8.5, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.25, autoFit: true }),
          base({ name: "Línea firma 2", type: "shape", shape: "line", x: 122, y: 173, width: 66, height: 0.8, color: "#14213D", strokeColor: "#14213D", strokeWidth: 0.6, fillEnabled: false }),
          base({ name: "Cargo firma 2", type: "text", text: "Coordinación Académica\n(Firma de muestra no oficial)", x: 116, y: 175, width: 78, height: 13, font: "opensans", size: 8.5, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.25, autoFit: true }),
          base({ name: "Código QR", type: "qr", x: 244, y: 158, width: 30, height: 30, quietZone: 4 }),
        ],
      },
    },

    // 2. Aprobación de curso — Moderno asimétrico con barra lateral izquierda (A4 horizontal)
    {
      key: "demo-aprobacion",
      styleTag: "Moderno asimétrico",
      category: "aprobacion",
      name: "Aprobación de Curso",
      isDemo: true,
      document: {
        width: 297, height: 210, background: "#ffffff", backgroundAssetId: null, backgroundOpacity: 1, bleedMm: 0,
        fields: [
          { key: "nombre", label: "Nombre del estudiante", required: true },
          { key: "curso", label: "Nombre del curso", required: true },
          { key: "horas", label: "Carga horaria", required: false },
          { key: "calificacion", label: "Nota o mención", required: false },
          { key: "fecha", label: "Fecha de emisión", required: false },
        ],
        layers: [
          base({ name: "Columna azul marino", type: "shape", shape: "rectangle", x: 0, y: 0, width: 76, height: 210, color: "#14213D", fillEnabled: true, strokeWidth: 0, borderRadius: 0 }),
          base({ name: "Acento vertical borgoña", type: "shape", shape: "rectangle", x: 76, y: 0, width: 4.5, height: 210, color: "#7A1F2B", fillEnabled: true, strokeWidth: 0, borderRadius: 0 }),
          base({ name: "Sigla lateral", type: "text", text: "UAJMS\nINGENIERÍA\nINFORMÁTICA", x: 10, y: 49, width: 56, height: 28, font: "montserrat", size: 12, bold: true, italic: false, color: "#ffffff", align: "left", lineHeight: 1.35, letterSpacing: 1, autoFit: true }),
          base({ name: "Etiqueta lateral", type: "text", text: "SIN VALIDEZ OFICIAL\nPLANTILLA DEMO", x: 10, y: 83, width: 56, height: 14, font: "inter", size: 7.5, bold: true, italic: false, color: "#fca5a5", align: "left", lineHeight: 1.3, autoFit: true }),
          base({ name: "QR en barra lateral", type: "qr", x: 22, y: 158, width: 32, height: 32, quietZone: 4 }),
          base({ name: "Etiqueta QR lateral", type: "text", text: "VERIFICACIÓN DIGITAL", x: 10, y: 192, width: 56, height: 7, font: "inter", size: 7, bold: true, italic: false, color: "#cbd5e1", align: "center", lineHeight: 1.2, autoFit: true }),
          base({ name: "Kicker superior", type: "text", text: "UNIVERSIDAD AUTÓNOMA JUAN MISAEL SARACHO", x: 96, y: 22, width: 148, height: 7, font: "montserrat", size: 9.5, bold: true, italic: false, color: "#7A1F2B", align: "left", lineHeight: 1.2, letterSpacing: 1.2, autoFit: true }),
          base({ name: "Título aprobación", type: "text", text: "CERTIFICADO DE APROBACIÓN", x: 96, y: 35.5, width: 184, height: 15, font: "montserrat", size: 22, bold: true, italic: false, color: "#14213D", align: "left", lineHeight: 1.15, autoFit: true }),
          base({ name: "Línea acento corta", type: "shape", shape: "rectangle", x: 96, y: 52, width: 42, height: 2, color: "#7A1F2B", fillEnabled: true, strokeWidth: 0, borderRadius: 1 }),
          base({ name: "Intro nombre", type: "text", text: "Otorgado a:", x: 96, y: 64, width: 184, height: 7, font: "inter", size: 11, bold: false, italic: false, color: "#64748b", align: "left", lineHeight: 1.2, autoFit: true }),
          base({ name: "Nombre participante", type: "field", field: "nombre", x: 96, y: 73, width: 184, height: 22, font: "montserrat", size: 27, bold: true, italic: false, color: "#14213D", align: "left", lineHeight: 1.15, autoFit: true }),
          base({ name: "Texto aprobación", type: "text", text: "Por haber cursado y aprobado satisfactoriamente el programa:", x: 96, y: 100, width: 184, height: 8, font: "opensans", size: 11, bold: false, italic: false, color: "#334155", align: "left", lineHeight: 1.25, autoFit: true }),
          base({ name: "Curso aprobado", type: "field", field: "curso", x: 96, y: 110, width: 184, height: 16, font: "montserrat", size: 15.5, bold: true, italic: false, color: "#7A1F2B", align: "left", lineHeight: 1.25, autoFit: true }),
          base({ name: "Caja métricas", type: "shape", shape: "rectangle", x: 96, y: 132, width: 182, height: 22, color: "#f4f6fa", strokeColor: "#d8e2ee", strokeWidth: 0.4, fillEnabled: true, borderRadius: 3 }),
          base({ name: "Horas", type: "field", field: "horas", x: 102, y: 137, width: 82, height: 12, font: "inter", size: 10.5, bold: true, italic: false, color: "#14213D", align: "left", lineHeight: 1.2, autoFit: true }),
          base({ name: "Calificación", type: "field", field: "calificacion", x: 190, y: 137, width: 82, height: 12, font: "inter", size: 10.5, bold: true, italic: false, color: "#7A1F2B", align: "right", lineHeight: 1.2, autoFit: true }),
          base({ name: "Fecha", type: "field", field: "fecha", x: 96, y: 160, width: 180, height: 7, font: "opensans", size: 9.5, bold: false, italic: true, color: "#64748b", align: "left", lineHeight: 1.2, autoFit: true }),
          base({ name: "Firma responsable", type: "shape", shape: "line", x: 96, y: 182, width: 72, height: 0.8, color: "#14213D", strokeColor: "#14213D", strokeWidth: 0.6, fillEnabled: false }),
          base({ name: "Etiqueta firma", type: "text", text: "Docente / Coordinación de Curso (Muestra)", x: 96, y: 184, width: 88, height: 10, font: "inter", size: 8, bold: true, italic: false, color: "#475569", align: "left", lineHeight: 1.2, autoFit: true }),
        ],
      },
    },

    // 3. Reconocimiento institucional — Elegante diplomático con caligrafía Great Vibes (A4 horizontal)
    {
      key: "demo-reconocimiento",
      styleTag: "Elegante diplomático",
      category: "reconocimiento",
      name: "Reconocimiento Institucional",
      isDemo: true,
      document: {
        width: 297, height: 210, background: "#fbf8f1", backgroundAssetId: null, backgroundOpacity: 1, bleedMm: 0,
        fields: [
          { key: "nombre", label: "Persona o entidad reconocida", required: true },
          { key: "motivo", label: "Motivo del reconocimiento", required: true },
          { key: "fecha", label: "Lugar y fecha", required: false },
        ],
        layers: [
          base({ name: "Marco diplomático dorado", type: "shape", shape: "frame", x: 11, y: 11, width: 275, height: 188, color: "#b58e46", strokeColor: "#14213D", strokeWidth: 1.4, fillEnabled: false }),
          base({ name: "Rombo superior", type: "shape", shape: "diamond", x: 144.5, y: 18, width: 8, height: 8, color: "#7A1F2B", fillEnabled: true, strokeWidth: 0 }),
          base({ name: "Sello textual no oficial", type: "text", text: "DISEÑO DE DEMOSTRACIÓN · SIN VALIDEZ OFICIAL", x: 40, y: 28, width: 217, height: 5.5, font: "montserrat", size: 7.5, bold: true, italic: false, color: "#7A1F2B", align: "center", lineHeight: 1.1, letterSpacing: 1.2, autoFit: true }),
          base({ name: "Institución", type: "text", text: "UNIVERSIDAD AUTÓNOMA JUAN MISAEL SARACHO", x: 28, y: 36.5, width: 241, height: 8, font: "baskerville", size: 12.5, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.2, letterSpacing: 0.8, autoFit: true }),
          base({ name: "Carrera", type: "text", text: "INGENIERÍA INFORMÁTICA · SEDE YACUIBA", x: 40, y: 44.5, width: 217, height: 5, font: "montserrat", size: 8, bold: true, color: "#7A1F2B", align: "center", autoFit: true }),
          base({ name: "Título Reconocimiento", type: "text", text: "RECONOCIMIENTO INSTITUCIONAL", x: 24, y: 51, width: 249, height: 14, font: "playfair", size: 24, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.15, autoFit: true }),
          base({ name: "Subtítulo honor", type: "text", text: "En mérito a su valioso aporte y compromiso con la comunidad universitaria, se distingue a:", x: 42, y: 66, width: 213, height: 10, font: "baskerville", size: 11, bold: false, italic: true, color: "#52525b", align: "center", lineHeight: 1.3, autoFit: true }),
          base({ name: "Nombre caligráfico", type: "field", field: "nombre", x: 26, y: 80, width: 245, height: 28, font: "greatvibes", size: 44, bold: false, italic: false, color: "#7A1F2B", align: "center", lineHeight: 1.15, autoFit: true }),
          base({ name: "Regla dorada", type: "shape", shape: "line", x: 86, y: 110, width: 125, height: 1, color: "#b58e46", strokeColor: "#b58e46", strokeWidth: 0.9, fillEnabled: false }),
          base({ name: "Motivo reconocimiento", type: "field", field: "motivo", x: 38, y: 116, width: 221, height: 22, font: "baskerville", size: 12.5, bold: false, italic: false, color: "#1f2937", align: "center", lineHeight: 1.4, autoFit: true }),
          base({ name: "Fecha", type: "field", field: "fecha", x: 60, y: 143, width: 177, height: 7.5, font: "lora", size: 10, bold: false, italic: true, color: "#64748b", align: "center", lineHeight: 1.2, autoFit: true }),
          base({ name: "Línea firma autoridad", type: "shape", shape: "line", x: 104, y: 173, width: 88, height: 0.8, color: "#14213D", strokeColor: "#14213D", strokeWidth: 0.6, fillEnabled: false }),
          base({ name: "Autoridad", type: "text", text: "Autoridad Universitaria · UAJMS\n(Sin firma oficial)", x: 96, y: 175.5, width: 104, height: 12, font: "baskerville", size: 8.5, bold: true, italic: false, color: "#14213D", align: "center", lineHeight: 1.3, autoFit: true }),
          base({ name: "QR", type: "qr", x: 246, y: 160, width: 28, height: 28, quietZone: 4 }),
        ],
      },
    },
  ];
}
