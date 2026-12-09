import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError, NotFoundError } from "../../../shared/errors/AppError.js";
import { documentSchema, templateInput } from "../../certificate-studio/validation.js";
import { mapParticipants, readParticipantFileDetailed } from "../../certificate-studio/participants.js";
import { normalize, plainText } from "../text.js";
import { certificateQuality, requireQuality } from "./creativeQuality.js";

const byId = z.strictObject({ id: z.guid() });
const text = max => z.string().trim().min(1).max(max);
const request = z.strictObject({ id: z.guid().optional(), name: text(145).optional(), topic: text(100).optional(),
  orientation: z.enum(["horizontal", "vertical"]).default("horizontal"),
  style: z.enum(["cinematic", "institutional", "poster"]).default("institutional") });
const summary = z.object({ id: z.guid(), name: z.string(), category: z.string(), revision: z.number().int() });
const draft = summary.extend({ document: documentSchema, warnings: z.array(z.string()).optional() });
const fields = [
  { key: "nombre", label: "Nombre completo", required: true },
  { key: "fecha", label: "Fecha del curso", required: true },
  { key: "duracion", label: "Duración", required: true },
];
const warnings = ["La fecha y la duración se completan mediante los campos dinámicos.",
  "Las firmas quedan pendientes de adjuntar. La plantilla permanece archivada en Farol."];

const palettes = {
  institutional: { paper: "#FBF8F3", text: "#14213D", accent: "#7A1F2B" },
  cinematic: { paper: "#F1F5FA", text: "#14213D", accent: "#223E72" },
  poster: { paper: "#FFF8E8", text: "#2D2031", accent: "#9D3E24" },
};

function composition(topic, orientation, assets, style) {
  const palette = palettes[style];
  const width = orientation === "vertical" ? 210 : 297;
  const height = orientation === "vertical" ? 297 : 210;
  const sy = y => Math.round(y * height / 210);
  const box = (name, y, h, inset = 20) => ({ id: randomUUID(), name, x: inset, y: sy(y),
    width: width - inset * 2, height: h, rotation: 0, locked: false, visible: true });
  const type = (name, content, y, h, size) => ({
    ...box(name, y, h), type: "text", text: content, size, color: palette.text,
    font: size > 17 ? "playfair" : "montserrat", align: "center", autoFit: true,
  });
  const variable = (key, y, h, size) => {
    const { text: _, ...base } = type(key, "", y, h, size);
    return { ...base, type: "field", field: key };
  };
  const logos = assets.filter(asset => asset.kind === "logo").slice(0, 2);
  const artwork = logos.map((asset, index) => ({ ...box("Logotipo autorizado", 13, 17, 17), type: "image",
    x: index ? width - 37 : 17, width: 20, assetId: asset.id, preserveAspect: true, role: "logo" }));
  return documentSchema.parse({ width, height, background: palette.paper, fields, layers: [
    { ...box("Marco", 7, height - sy(7) - 12, 10), type: "shape", shape: "frame", color: palette.accent, strokeColor: palette.text, strokeWidth: .65 },
    ...artwork,
    type("Identidad institucional", "Ingeniería Informática · UAJMS", 26, 8, 12),
    type("Título", "Certificado de participación", 43, 17, 30),
    type("Introducción", "Se otorga a", 66, 8, 12),
    variable("nombre", 80, 20, 28),
    type("Actividad", "Por su participación en " + (plainText(topic ?? "") || "la actividad institucional"), 108, 16, 14),
    type("Etiqueta de fecha y duración", "Fecha del curso · Duración", 129, 8, 11),
    { ...variable("fecha", 143, 10, 13), x: 20, width: (width - 44) / 2 },
    { ...variable("duracion", 143, 10, 13), x: width / 2 + 2, width: (width - 44) / 2 },
    { ...box("Espacio para firma", 174, 1, 55), type: "shape", shape: "line", color: palette.accent },
    type("Firmas", "Firmas institucionales pendientes", 182, 8, 11),
  ] });
}

const upload = z.strictObject({ fileName: z.string().regex(/^[\w .-]{1,90}\.(csv|xlsx)$/i),
  base64: z.string().min(4).max(60000).regex(/^[A-Za-z0-9+/]+={0,2}$/), sheet: text(50).optional() });
const rows = z.array(z.array(z.string().max(500)).max(40)).max(100);
const importOutput = z.object({
  headers: z.array(z.string()), rows, sheets: z.array(z.string()), warnings: z.array(z.string()),
});
const batchRequest = byId.extend({ file: upload });
const batchOutput = z.object({
  templateId: z.guid(), headers: z.array(z.string()), mapping: z.record(z.string(), z.number()), accepted: z.number().int(),
  total: z.number().int(), warnings: z.array(z.string()), preview: z.array(z.record(z.string(), z.string())),
});

async function inspect({ fileName, base64, sheet }) {
  const buffer = Buffer.from(base64, "base64");
  const file = await readParticipantFileDetailed({ originalname: fileName, buffer, size: buffer.length }, { sheet });
  const data = file.rows.slice(0, 100);
  const header = file.headers;
  if (!header?.length || header.length > 40) throw new AppError("El archivo requiere encabezados y hasta 40 columnas.");
  const headers = header.map(cell => String(cell ?? "").trim().slice(0, 150));
  if (headers.some(value => !value) || new Set(headers.map(normalize)).size !== headers.length) {
    throw new AppError("Las columnas deben tener encabezados únicos.");
  }
  return { headers, rows: rows.parse(data.map(row => row.map(cell => String(cell ?? "").slice(0, 500)))),
    sheets: (file.sheets ?? []).map(item => typeof item === "string" ? item : item.name),
    warnings: file.rows.length > 100 ? ["Vista limitada a 100 filas para el ensayo."] : [] };
}

export function certificateTools(tool, admin, adminPrepare, certificateRepo) {
  const listAssets = () => certificateRepo.listAssets();
  const selected = async (id, context) => {
    const value = await certificateRepo.getTemplate(id);
    if (value.status !== "active" && !(value.isDemo && await certificateRepo.ownsAssistantDraft(id, context.principal.id))) {
      throw new NotFoundError("Plantilla no disponible en este ámbito.");
    }
    return value;
  };
  const prepare = async (data, context) => {
    if (data.id && !data.topic) {
      const template = await selected(data.id, context);
      return { ...template, name: data.name ?? template.name };
    }
    const templates = await certificateRepo.listTemplates({ status: "active", category: "participacion" });
    const assets = await listAssets();
    const document = composition(data.topic, data.orientation, assets, data.style);
    requireQuality(certificateQuality(document));
    const baseName = data.name ?? (data.topic ? "Certificado · " + plainText(data.topic) : "Certificado de participación");
    return { id: context.resource.replace(/^farol-ai-/, ""), name: baseName, revision: 0,
      category: templates[0]?.category ?? "participacion", document, warnings };
  };
  const verifyBatch = async ({ id, file }, context, preview = false) => {
    const template = await selected(id, context);
    const imported = await inspect(file);
    const mapping = {};
    for (const field of template.document.fields) {
      const index = imported.headers.findIndex(header => [normalize(field.key), normalize(field.label)].includes(normalize(header)));
      if (index !== -1) mapping[field.key] = index;
    }
    const checked = mapParticipants(template.document.fields, imported.rows, mapping);
    for (const item of checked) {
      if (item.values.fecha && !z.iso.date().safeParse(item.values.fecha).success) {
        item.errors.push("Fecha inválida. Usa AAAA-MM-DD.");
      }
      if (item.values.duracion && !/^\d{1,4}(?:[.,]\d{1,2})?\s*(?:h|horas?|min|minutos?)?$/iu.test(item.values.duracion)) {
        item.errors.push("Duración inválida. Indica una cantidad de horas o minutos.");
      }
    }
    const valid = checked.filter(item => !item.errors.length);
    return { templateId: id, headers: imported.headers, mapping, total: checked.length, accepted: valid.length,
      warnings: [...imported.warnings, ...checked.flatMap(item => item.errors.map(error => `Fila ${item.row}. ${error}`))],
      preview: preview ? valid.slice(0, 3).map(item => item.values) : [] };
  };
  const confirmed = { ...admin, confirmation: true, level: 2, risk: "escritura_controlada",
    idempotency: "identificador_y_revision", verification: "plantilla_archivada_y_revision_verificada",
    prepareConfirmation: result => ({ resource: result.id, version: result.revision, args: result,
      before: result.revision ? "Revisión " + result.revision : "Sin registro", after: "Borrador archivado",
      warning: "Revisa los campos dinámicos. La plantilla queda fuera de emisión." }) };
  return {
    "certificate.list_authorized_templates": tool("Consultar las plantillas activas de Certificate Studio", z.strictObject({}),
      z.array(summary), () => certificateRepo.listTemplates({ status: "active" }), admin),
    "certificate.list_authorized_assets": tool("Consultar recursos vigentes de la biblioteca", z.strictObject({}),
      z.array(z.object({ id: z.guid(), kind: z.string(), name: z.string() })), listAssets, admin),
    "certificate.prepare_template": tool("Preparar composición y campos dinámicos", request, draft, prepare, adminPrepare),
    "certificate.preview_template": tool("Consultar la composición de una plantilla autorizada", byId,
      draft, ({ id }, context) => selected(id, context), adminPrepare),
    "certificate.create_template_draft": tool("Preparar el guardado confirmado de una plantilla archivada",
      request.omit({ id: true }), draft, prepare, confirmed),
    "certificate.prepare_template_revision": tool("Preparar otra revisión de un borrador propio",
      byId.extend({ name: text(145), document: documentSchema.optional() }), draft, async ({ id, name, document }, context) => {
        if (!await certificateRepo.ownsAssistantDraft(id, context.principal.id)) throw new NotFoundError("Borrador no disponible.");
        const template = await selected(id, context);
        if (document) requireQuality(certificateQuality(document));
        return { ...template, name, document: document ?? template.document };
      }, confirmed),
    "certificate.validate_dynamic_fields": tool("Comprobar el esquema de campos y la geometría",
      z.strictObject({ document: documentSchema }), z.object({ fields: z.array(z.string()), warnings: z.array(z.string()) }),
      ({ document }) => ({ fields: document.fields.map(field => field.key), warnings: certificateQuality(document) }), adminPrepare),
    "certificate.inspect_import_structure": tool("Inspeccionar columnas de CSV o XLSX localmente", upload, importOutput,
      inspect, adminPrepare),
    "certificate.prepare_batch": tool("Mapear y validar participantes localmente", batchRequest, batchOutput,
      verifyBatch, adminPrepare),
    "certificate.preview_batch": tool("Revisar hasta tres registros válidos del lote", batchRequest, batchOutput,
      (input, context) => verifyBatch(input, context, true), adminPrepare),
  };
}

export function confirmedCertificateWriter(repository, revise) {
  return {
    matches: row => row.resource === row.args?.id && row.args?.revision === row.base_version
      && Boolean(row.base_version) === revise && draft.safeParse(row.args).success,
    async save(row, execution) {
      const input = templateInput.parse({ name: row.args.name, category: row.args.category,
        isDemo: true, document: row.args.document });
      requireQuality(certificateQuality(input.document));
      const saved = await repository.saveTemplate(revise ? row.resource : null,
        { ...input, revision: row.base_version }, execution.user,
        { id: row.resource, isCurrent: execution.isCurrent, operationId: execution.operationId });
      return { id: saved.id, version: saved.revision, kind: "certificate",
        route: "/admin?entity=certificate-studio&templateDraft=" + encodeURIComponent(saved.id) };
    },
  };
}
