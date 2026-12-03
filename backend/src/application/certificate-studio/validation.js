import { z } from "zod";
import { AppError } from "../../shared/errors/AppError.js";
import { systemField } from "../../../../frontend/certificate-studio/system-fields.js";

export const uuid = z.guid();

export const ASSET_KINDS = ["image", "logo", "signature", "seal", "background", "frame", "decorative"];
export const TEMPLATE_CATEGORIES = [
  "general",
  "participacion",
  "aprobacion",
  "reconocimiento",
  "merito",
  "conferencia",
  "taller",
  "formacion",
  "agradecimiento",
];
export const FONT_KEYS = [
  "sans",
  "serif",
  "mono",
  "montserrat",
  "inter",
  "opensans",
  "notosans",
  "playfair",
  "lora",
  "cinzel",
  "baskerville",
  "greatvibes",
];

export const assetMetadata = z.object({
  name: z.string().trim().min(1).max(160),
  kind: z.enum(ASSET_KINDS),
}).strict();

export const assetUpdate = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  kind: z.enum(ASSET_KINDS).optional(),
}).strict().refine((v) => v.name !== undefined || v.kind !== undefined, {
  message: "Indica un nombre o categoría para actualizar.",
});

const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const color = z.string().regex(/^#[\da-f]{6}$/i);
const field = z.object({
  key,
  label: z.string().trim().min(1).max(80),
  required: z.boolean(),
}).strict();

const position = z.object({
  id: uuid,
  name: z.string().trim().max(120).optional(),
  x: z.number().min(-600).max(600),
  y: z.number().min(-600).max(600),
  width: z.number().min(0.4).max(600),
  height: z.number().min(0.4).max(600),
  rotation: z.number().min(-180).max(180),
  locked: z.boolean(),
  visible: z.boolean().optional(),
  opacity: z.number().min(0).max(1).optional(),
  lockAspect: z.boolean().optional(),
  groupId: z.string().max(64).nullable().optional(),
}).strict();

const typography = {
  font: z.enum(FONT_KEYS),
  size: z.number().min(6).max(120),
  color,
  align: z.enum(["left", "center", "right"]),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  lineHeight: z.number().min(0.8).max(3).optional(),
  letterSpacing: z.number().min(-2).max(20).optional(),
  autoFit: z.boolean().optional(),
  cornerResize: z.enum(["scale", "box"]).optional(),
};

const layer = z.discriminatedUnion("type", [
  position.extend({ type: z.literal("text"), text: z.string().max(500), ...typography }),
  position.extend({ type: z.literal("field"), field: key, ...typography }),
  position.extend({
    type: z.literal("image"),
    assetId: uuid,
    preserveAspect: z.boolean().optional(),
    role: z.enum(ASSET_KINDS).optional(),
  }),
  position.extend({
    type: z.literal("shape"),
    shape: z.enum(["rectangle", "ellipse", "line", "diamond", "frame"]),
    color,
    fillEnabled: z.boolean().optional(),
    strokeColor: color.optional(),
    strokeWidth: z.number().min(0).max(20).optional(),
    borderRadius: z.number().min(0).max(100).optional(),
  }),
  position.extend({
    type: z.literal("qr"),
    quietZone: z.number().int().min(2).max(8).optional(),
  }),
]);

export const documentSchema = z.object({
  width: z.number().min(70).max(600),
  height: z.number().min(70).max(600),
  background: color,
  backgroundAssetId: uuid.nullable().optional(),
  backgroundOpacity: z.number().min(0).max(1).optional(),
  bleedMm: z.number().min(0).max(10).optional(),
  fields: z.array(field).min(1).max(20),
  layers: z.array(layer).max(80),
}).strict().superRefine((document, context) => {
  const fail = (message) => context.addIssue({ code: "custom", message });
  const fields = new Set(document.fields.map(({ key: fieldKey }) => fieldKey));
  if (fields.size !== document.fields.length) fail("Los campos deben tener claves únicas.");
  if (document.fields.some((item) => systemField(item.key))) fail("Los campos automáticos se insertan como capas y no se solicitan al participante.");
  if (!document.fields.some((item) => item.key === "nombre" && item.required)) {
    fail("El campo obligatorio «nombre» identifica al participante.");
  }
  const ids = new Set();
  for (const item of document.layers) {
    if (ids.has(item.id)) fail("Las capas deben tener identificadores únicos.");
    ids.add(item.id);
    if (item.type === "field" && !fields.has(item.field) && !systemField(item.field)) fail("Una capa usa un campo inexistente.");
    if (item.type === "qr") {
      if (item.width < 20 || item.width !== item.height) fail("El QR debe ser cuadrado y medir al menos 20 mm por lado.");
      const theta = item.rotation * Math.PI / 180;
      const extra = item.width * (Math.abs(Math.sin(theta)) + Math.abs(Math.cos(theta)) - 1) / 2;
      if (item.x < extra - 0.001 || item.y < extra - 0.001 || item.x + item.width + extra > document.width + 0.001 || item.y + item.height + extra > document.height + 0.001) {
        fail("El QR completo y su margen deben caber dentro del documento.");
      }
    }
  }
});

export const templateInput = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.enum(TEMPLATE_CATEGORIES).optional(),
  isDemo: z.boolean().optional(),
  document: documentSchema,
}).strict();

export const templateUpdate = templateInput.extend({ revision: z.number().int().positive() });

export const templateMetaPatch = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  category: z.enum(TEMPLATE_CATEGORIES).optional(),
  status: z.enum(["active", "archived"]).optional(),
}).strict().refine((v) => v.name !== undefined || v.category !== undefined || v.status !== undefined, {
  message: "Indica al menos un cambio para la plantilla.",
});

export const previewRenderInput = z.object({
  templateId: uuid.optional(),
  revision: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(160).optional(),
  document: documentSchema.optional(),
  participant: z.record(key, z.string().max(500)).default({}),
  dpi: z.number().int().min(72).max(300).optional(),
  watermark: z.boolean().optional(),
}).strict();

export const importDraftInput = z.object({
  templateId: uuid,
  revision: z.number().int().positive(),
  payload: z.object({
    step: z.number().int().min(0).max(3).optional(),
    fileName: z.string().max(200).optional(),
    headers: z.array(z.string().max(200)).max(60).optional(),
    mapping: z.record(key, z.number().int().min(0).max(59)).optional(),
    constants: z.record(key, z.string().max(500)).optional(),
    participants: z.array(z.record(key, z.string().max(500))).max(1000),
  }).strict(),
}).strict();

export function sanitizeFilename(raw, fallback = "certificado") {
  const cleaned = String(raw || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 96);
  return cleaned || fallback;
}

export function buildSafeFilename(pattern, { folio, nombre, eventName }, ext = "pdf") {
  const tpl = (pattern || "{folio}_{nombre}").slice(0, 120);
  const replaced = tpl
    .replace(/\{folio\}/gi, folio || "")
    .replace(/\{nombre\}/gi, nombre || "")
    .replace(/\{evento\}/gi, eventName || "");
  return `${sanitizeFilename(replaced, sanitizeFilename(folio, "certificado"))}.${ext}`;
}

export function csvSafeCell(value) {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(result.error.issues.map(({ path, message }) =>
      path.length ? `${path.join(".")}: ${message}` : message).join(" "));
  }
  return result.data;
}
