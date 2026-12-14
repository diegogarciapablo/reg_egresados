export { buildParticipantTemplateXlsx } from "./participantWorkbook.js";

import { TextDecoder } from "node:util";
import { parse as csv } from "csv-parse/sync";
import { unzipSync } from "fflate";
import { readSheet } from "read-excel-file/node";
import { z } from "zod";
import { systemField } from "../../../../frontend/certificate-studio/system-fields.js";
import { AppError } from "../../shared/errors/AppError.js";
import { csvSafeCell, uuid } from "./validation.js";

export const MAX_PARTICIPANTS = 1000;
const maxColumns = 60;
const maxCell = 500;
const invalidControls = /[\u0000-\u001f\u007f]/u;
const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const record = z.record(key, z.string().max(maxCell));

export const revisionInput = z.object({ templateId: uuid, revision: z.number().int().positive() });

export const participantInput = revisionInput.extend({
  participants: z.array(record).min(1).max(MAX_PARTICIPANTS),
  eventName: z.string().trim().max(200).optional(),
  isDemo: z.boolean().optional(),
  issuanceMode: z.enum(["test", "official"]).optional(),
  filenamePattern: z.string().trim().max(120).optional(),
  async: z.boolean().optional(),
}).strict();

export const mappingInput = revisionInput.extend({
  rows: z.array(z.array(z.string().max(maxCell)).max(maxColumns)).min(1).max(MAX_PARTICIPANTS),
  mapping: z.record(key, z.number().int().min(0).max(maxColumns - 1)),
  constants: z.record(key, z.string().max(maxCell)).optional(),
}).strict();

function readCsvDetailed(buffer) {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  let best = [];
  let bestDelimiter = ",";
  for (const delimiter of [",", ";", "\t"]) {
    try {
      const rows = csv(text, {
        delimiter,
        bom: true,
        relax_column_count: true,
        max_record_size: 32000,
        to: MAX_PARTICIPANTS + 2,
      });
      if ((rows[0]?.length ?? 0) > (best[0]?.length ?? 0)) {
        best = rows;
        bestDelimiter = delimiter;
      }
    } catch {
      // A different delimiter may parse quoted cells cleanly.
    }
  }
  if (!best.length) throw new AppError("CSV inválido. Guarda el archivo en UTF-8 y comprueba las comillas.");
  return { matrix: best, delimiter: bestDelimiter, sheets: [], selectedSheet: null };
}

function validateXlsxAndGetSheets(buffer) {
  const entries = new Set();
  let expandedSize = 0;
  let workbookXml = "";
  const extracted = unzipSync(buffer, {
    filter({ name, originalSize }) {
      if (entries.has(name)) throw new AppError("Excel inválido.");
      entries.add(name);
      expandedSize += originalSize;
      if (entries.size > 200 || expandedSize > 24 * 1024 * 1024) throw new AppError("El Excel es demasiado grande.");
      return name === "xl/workbook.xml";
    },
  });
  if (!entries.has("[Content_Types].xml") || !entries.has("xl/workbook.xml")) throw new AppError("Excel inválido.");
  if (extracted["xl/workbook.xml"]) {
    workbookXml = new TextDecoder("utf-8").decode(extracted["xl/workbook.xml"]);
  }
  const sheets = [];
  for (const m of workbookXml.matchAll(/<sheet\b[^>]*\bname="([^"]+)"/g)) {
    sheets.push(m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"'));
  }
  return sheets;
}

async function readXlsxDetailed(buffer, requestedSheet) {
  const sheets = validateXlsxAndGetSheets(buffer);
  const selectedSheet = requestedSheet && sheets.includes(requestedSheet) ? requestedSheet : (sheets[0] || undefined);
  const matrix = selectedSheet ? await readSheet(buffer, { sheet: selectedSheet }) : await readSheet(buffer);
  return { matrix, delimiter: null, sheets, selectedSheet: selectedSheet || null };
}

function cellText(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").trim();
}

export async function readParticipantFileDetailed(file, { sheet } = {}) {
  if (!file) throw new AppError("Selecciona un archivo .csv o .xlsx.");
  const extension = file.originalname.toLowerCase().split(".").pop();
  if (!["csv", "xlsx"].includes(extension)) throw new AppError("Solo se admiten archivos .csv y .xlsx.");
  try {
    const parsed = extension === "csv" ? readCsvDetailed(file.buffer) : await readXlsxDetailed(file.buffer, sheet);
    const { matrix } = parsed;
    if (matrix.length < 2 || matrix.length > MAX_PARTICIPANTS + 1) {
      throw new AppError(`Incluye encabezados y entre 1 y ${MAX_PARTICIPANTS} filas.`);
    }
    const [rawHeaders, ...rows] = matrix.map((row) => row.map(cellText));
    if (!rawHeaders.some(Boolean)) throw new AppError("La primera fila debe contener encabezados.");
    const columns = Math.max(rawHeaders.length, ...rows.map((row) => row.length));
    const headers = Array.from({ length: columns }, (_, i) => rawHeaders[i] || `Columna ${i + 1}`);
    if (
      columns > maxColumns ||
      matrix.some((row) => row.some((value) => cellText(value).length > maxCell)) ||
      Buffer.byteLength(JSON.stringify(rows)) > 4 * 1024 * 1024
    ) {
      throw new AppError("El archivo supera el límite de columnas o longitud de texto.");
    }
    return {
      headers,
      rows,
      sheets: parsed.sheets,
      selectedSheet: parsed.selectedSheet,
      delimiter: parsed.delimiter,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("El archivo no se pudo leer. Comprueba su formato y contenido.");
  }
}

// Preserva el contrato exacto esperado por pruebas_desarrollo/certificate-studio/importacion.mjs
export async function readParticipantFile(file) {
  const { headers, rows } = await readParticipantFileDetailed(file);
  return { headers, rows };
}

export function validateParticipants(fields, participants) {
  fields = fields.filter(({ key }) => !systemField(key));
  const seen = new Map();
  return participants.map((entry, index) => {
    const values = Object.fromEntries(fields.map(({ key: fieldKey }) => [
      fieldKey,
      String(entry[fieldKey] ?? "").replace(/\s+/gu, " ").trim().normalize("NFC"),
    ]));
    const errors = [];
    if (!Object.values(values).some(Boolean)) errors.push("Fila vacía.");
    for (const field of fields) {
      const value = values[field.key];
      if (field.required && !value) errors.push(`${field.label} es obligatorio.`);
      if (invalidControls.test(value)) errors.push(`${field.label} contiene caracteres de control.`);
      if (field.key === "nombre" && value && (value.length > 160 || !/\p{L}/u.test(value))) {
        errors.push("El nombre debe incluir letras y tener hasta 160 caracteres.");
      }
    }
    if (!errors.length) {
      const fingerprint = JSON.stringify(Object.values(values).map((value) => value.toLocaleLowerCase("es").replace(/\s+/gu, " ")));
      if (seen.has(fingerprint)) errors.push(`Duplicado de la fila ${seen.get(fingerprint)}.`);
      else seen.set(fingerprint, index + 2);
    }
    return { row: index + 2, values, errors };
  });
}

export function mapParticipants(fields, rows, mapping, constants = {}) {
  fields = fields.filter(({ key }) => !systemField(key));
  return validateParticipants(fields, rows.map((row) => Object.fromEntries(fields.map(({ key: fieldKey }) => {
    const fromCol = Object.hasOwn(mapping, fieldKey) ? row[mapping[fieldKey]] ?? "" : "";
    const constantVal = constants?.[fieldKey] ?? "";
    return [fieldKey, fromCol || constantVal];
  }))));
}

export function buildParticipantTemplateCsv(fields) {
  fields = fields.filter(({ key }) => !systemField(key));
  const headerLine = fields.map((f) => csvSafeCell(f.label)).join(";");
  const exampleLine = fields.map((f) => {
    if (f.key === "nombre") return csvSafeCell("Ana María Torrico");
    if (f.key === "curso") return csvSafeCell("Taller de Ingeniería Informática");
    if (f.key === "horas") return csvSafeCell("40 horas académicas");
    if (f.key === "fecha") return csvSafeCell("Yacuiba, diciembre de 2026");
    return csvSafeCell(`Ejemplo ${f.label}`);
  }).join(";");
  return `\uFEFF${headerLine}\r\n${exampleLine}\r\n`;
}
