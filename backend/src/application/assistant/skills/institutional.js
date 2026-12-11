import { randomUUID } from "node:crypto";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { validateParticipants } from "../../certificate-studio/participants.js";
import { csvSafeCell } from "../../certificate-studio/validation.js";
import { prepareInstitutional } from "../agents/institutionalTools.js";
import { normalize, plainText } from "../text.js";
import { blocked, detail, missing, ok, short } from "./strategyTypes.js";

const positive = z.number().finite().positive().max(5000);
const coordinate = z.number().finite().min(-5000).max(5000);
const rect = z.strictObject({ x: coordinate, y: coordinate, width: positive, height: positive });
const designLayer = rect.extend({ kind: z.enum(["qr", "codigo", "firma", "texto"]), visible: z.boolean() });
const certificateRules = z.strictObject({ margin: positive, minQr: positive, minCodeWidth: positive });
const aliases = z.record(z.enum(["codigo", "nombre", "actividad", "fecha", "duracion"]), z.array(short).min(1).max(10));
const date = z.iso.date();
const csRows = z.array(z.strictObject({ code: short, name: short, date, duration: z.number().int() })).min(1).max(48);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const programmeFields = z.enum(["modality", "duration", "deadline", "requirements", "price"]);
const profileItems = z.object({ sections: z.array(z.object({ title: short, entries: z.array(detail) })) });
const rgb = z.string().regex(/^#[0-9a-f]{6}$/i);
const contrastRules = z.strictObject({ normal: z.number().min(4.5).max(21), large: z.number().min(3).max(21) });
const draftType = z.enum(["announcement", "notification"]);

const fits = (box, width, height, margin = 0) => box.x >= margin && box.y >= margin
  && box.x + box.width <= width - margin && box.y + box.height <= height - margin;

function luminance(color) {
  const values = color.slice(1).match(/../g).map(part => Number.parseInt(part, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}

function matchesTerm(value, term) {
  return (" " + normalize(value) + " ").includes(" " + normalize(term) + " ");
}

async function ownItems(read) {
  const profile = profileItems.parse(await read("graduate.get_own_profile", "graduate"));
  return profile.sections.flatMap(section => section.entries.map(text => ({ section: section.title, text: plainText(text) })))
    .filter(item => item.text);
}

export function knownPublicProgram(program, slug, now = new Date()) {
  if (program?.isActive !== true || program.slug !== slug || !["open", "abierto", "coming_soon", "proximo", "in_progress", "en_curso"].includes(program.status)) return null;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/La_Paz",
    year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const parsedDeadline = program.enrollmentDeadline instanceof Date
    ? program.enrollmentDeadline.toISOString().slice(0, 10) : program.enrollmentDeadline;
  const deadline = date.safeParse(parsedDeadline);
  if (deadline.success && deadline.data < today) return null;
  const safe = value => typeof value === "string" && value.trim() ? plainText(value).slice(0, 800) || null : null;
  const title = safe(program.title);
  return title ? { slug, title, modality: safe(program.modality), duration: safe(program.durationText),
    deadline: deadline.success ? deadline.data : null, requirements: safe(program.requirements), price: null } : null;
}

export const institutional = {
  "admin.preflight-certificado": {
    input: z.strictObject({ width: positive, height: positive, layers: z.array(designLayer).min(1).max(30) }),
    resource: certificateRules,
    run({ input, resource, contract }) {
      if (input.layers.length > contract.limit) return missing("Reduce las capas de la muestra.");
      const errors = [];
      for (const kind of ["qr", "codigo", "firma"]) {
        if (!input.layers.some(layer => layer.kind === kind && layer.visible)) errors.push(kind + ": falta una capa visible");
      }
      for (const [index, layer] of input.layers.entries()) {
        if (!layer.visible) continue;
        if (!fits(layer, input.width, input.height, resource.margin)) errors.push("Capa " + (index + 1) + ": fuera del margen");
        if (layer.kind === "qr" && (Math.min(layer.width, layer.height) < resource.minQr
          || Math.max(layer.width, layer.height) / Math.min(layer.width, layer.height) > 1.1)) errors.push("QR: geometría ilegible");
        if (layer.kind === "codigo" && layer.width < resource.minCodeWidth) errors.push("Código: ancho insuficiente");
      }
      const summary = { previewReady: !errors.length, errors };
      return errors.length ? missing("Corrige las capas antes de la vista previa.", summary)
        : ok("La geometría de la muestra es apta para revisión en vista previa.", summary);
    },
  },
  "admin.normalizar-csv": {
    input: z.strictObject({ csv: detail, delimiter: z.enum([",", ";"]).default(",") }),
    resource: aliases,
    run({ input, resource, contract }) {
      let parsed;
      try {
        parsed = parse(input.csv, { delimiter: input.delimiter, bom: true, trim: true, skip_empty_lines: true,
          info: true, max_record_size: 768 });
      } catch { return missing("El CSV tiene una estructura inválida."); }
      if (parsed.length < 2 || parsed.length > contract.limit + 1) return missing("El CSV necesita encabezados y filas dentro del límite.");
      const groups = Object.entries(resource);
      const headings = parsed[0].record.map(label => groups.find(([, terms]) =>
        terms.some(term => normalize(term) === normalize(label)))?.[0] ?? null);
      if (headings.some(item => item === null)) return missing("Hay encabezados fuera del esquema.");
      const duplicates = [...new Set(headings.filter((item, index) => headings.indexOf(item) !== index))];
      if (duplicates.length) return missing("Dos encabezados apuntan al mismo campo.", { duplicates });
      let neutralized = 0;
      const rows = parsed.slice(1).map(item => {
        const cells = item.record.map(cell => {
          if (/^[=+\-@\t\r]/.test(cell)) neutralized++;
          return csvSafeCell(cell);
        });
        return { sourceLine: item.info.lines, cells };
      });
      const csv = [headings.map(csvSafeCell), ...rows.map(row => row.cells)].map(cells => cells.join(input.delimiter)).join("\n");
      return ok("CSV canónico con trazabilidad de filas.", {
        headings, csv, physicalEndLines: rows.map(row => row.sourceLine), neutralized,
      });
    },
  },
  "admin.revision-visual": {
    input: z.strictObject({ width: positive, height: positive, foreground: rgb, background: rgb, large: z.boolean().default(false),
      textWidth: positive.optional(), boxes: z.array(rect).min(1).max(24) }),
    resource: contrastRules,
    run({ input, resource, contract }) {
      if (input.boxes.length > contract.limit) return missing("Reduce las cajas de la muestra.");
      const colors = [luminance(input.foreground), luminance(input.background)].sort((a, b) => b - a);
      const ratio = (colors[0] + 0.05) / (colors[1] + 0.05);
      const contrast = { ratio: Number(ratio.toFixed(3)), minimum: input.large ? resource.large : resource.normal };
      const outside = input.boxes.flatMap((box, index) => fits(box, input.width, input.height) ? [] : [index + 1]);
      const overflow = typeof input.textWidth === "number" && input.textWidth > input.boxes[0].width;
      const data = { contrast, outside, overflow, institutionalConformity: "sin_manual_aprobado" };
      if (ratio < contrast.minimum || outside.length || overflow) return missing("La muestra tiene comprobaciones visuales pendientes.", data);
      return ok("La muestra supera las comprobaciones visuales objetivas.", data);
    },
  },
  "graduados.borrador-carta": {
    input: z.strictObject({ opportunity: short, requirements: z.array(short).min(1).max(8) }),
    readers: { "graduate.get_own_profile": "graduate" },
    async run({ input, read, contract }) {
      const own = await ownItems(read);
      const supported = [];
      const pending = [];
      for (const requirement of input.requirements.slice(0, contract.limit)) {
        const match = own.find(item => matchesTerm(item.text, requirement));
        if (match) supported.push({ requirement, evidence: match.text, section: match.section });
        else pending.push(requirement);
      }
      if (!supported.length) return missing("Faltan antecedentes de tu ficha que respalden la carta.", { pending });
      const salutation = "Me interesa la oportunidad «" + plainText(input.opportunity) + "».";
      const draft = [salutation, ...supported.map(item => "En mi ficha consta lo siguiente: " + item.evidence),
        "Quedo a disposición para ampliar esta información."].join("\n\n");
      return ok("Borrador de carta con antecedentes de tu ficha.", { draft, supported, pending });
    },
  },
  "graduados.asesoria-cv": {
    input: z.strictObject({ entry: z.number().int().min(1).max(24).optional(), requestedMetric: short.optional() }),
    readers: { "graduate.get_own_profile": "graduate" },
    async run({ input, read, contract }) {
      const experience = (await ownItems(read)).filter(item => item.section === "Experiencia").slice(0, contract.limit);
      const fact = experience[(input.entry ?? 1) - 1]?.text;
      if (!fact) return missing("Indica una experiencia de tu ficha con un resultado verificable.");
      const includeMetric = input.requestedMetric && matchesTerm(fact, input.requestedMetric);
      return ok("Usa tu experiencia como base para describir acción, contexto y resultado.", {
        fact, draft: fact + ". [Añade tu contribución y un resultado verificable.]",
        metric: includeMetric ? input.requestedMetric : null,
        pending: input.requestedMetric && !includeMetric ? "Aporta evidencia de la métrica antes de incluirla." : null,
      });
    },
  },
  "admin.redaccion-institucional": {
    input: z.strictObject({ category: draftType, topic: short.max(150), purpose: short.optional(), date: date.optional(),
      time: z.iso.time({ precision: -1 }).optional(), venue: short.max(150).optional(), audience: short.max(150).optional(),
      registration: z.httpUrl().max(220).optional(), message: detail.optional() }),
    run({ input, contract }) {
      const { category, ...fields } = input;
      const draft = prepareInstitutional(fields, category, randomUUID());
      if (draft.missing.length > contract.limit) return missing("El encargo carece de demasiados datos obligatorios.");
      return ok("Borrador para revisión humana.", { title: draft.title, body: draft.body, pending: draft.missing,
        state: "borrador" });
    },
  },
  "admin.validar-lote": {
    input: z.strictObject({ rows: csRows, from: date, to: date }),
    run({ input, contract }) {
      if (input.from > input.to || input.rows.length > contract.limit) return missing("Revisa el rango o el tamaño de la muestra.");
      const codes = new Map();
      for (const [index, row] of input.rows.entries()) {
        const code = normalize(row.code);
        if (!codes.has(code)) codes.set(code, []);
        codes.get(code).push(index + 2);
      }
      const fields = [{ key: "nombre", label: "Nombre", required: true }];
      const reviewed = validateParticipants(fields, input.rows.map(row => ({ nombre: row.name })));
      const rows = input.rows.map((row, index) => {
        const issues = reviewed[index].errors.filter(error => !error.startsWith("Duplicado de la fila"));
        const code = normalize(row.code);
        if (!code) issues.push("Identificador inválido.");
        if (codes.get(code).length > 1) issues.push("Identificador duplicado en filas " + codes.get(code).join(", ") + ".");
        if (row.date < input.from || row.date > input.to) issues.push("Fecha fuera del rango.");
        if (row.duration < 1 || row.duration > 4800) issues.push("Duración fuera de rango.");
        return { row: index + 2, issues };
      });
      const valid = rows.filter(row => !row.issues.length).length;
      const report = { total: rows.length, valid, rows, state: valid === rows.length ? "validado_para_revision" : "requiere_revision" };
      return valid === rows.length ? ok("Lote validado para revisión.", report) : missing("Corrige las filas señaladas.", report);
    },
  },
  "publico.comparar-posgrados": {
    input: z.strictObject({ slugs: z.array(slug).min(1).max(6), fields: z.array(programmeFields).min(1).max(5) }),
    async run({ input, programs, contract }) {
      const list = await programs([...new Set(input.slugs)].slice(0, contract.limit));
      const allowed = list.filter(item => input.slugs.includes(item.slug));
      if (!allowed.length) return blocked("No hay programas vigentes y publicados para comparar.");
      const data = allowed.map(item => ({
        title: item.title, source: "/posgrados/" + item.slug,
        facts: Object.fromEntries(input.fields.map(field => [field, item[field] ?? null])),
        missing: [...new Set(input.fields.filter(field => !item[field]))],
      }));
      return ok("Comparación basada en el catálogo público vigente.", data);
    },
  },
};
