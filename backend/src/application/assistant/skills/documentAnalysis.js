import { parse } from "csv-parse/sync";
import { z } from "zod";
import { key } from "../catalogSchemas.js";
import { localDocuments } from "./localDocuments.js";
import { table } from "./localTable.js";
import { missing, ok, short } from "./strategyTypes.js";

const section = z.strictObject({ id: key, text: z.string().min(1).max(600) });
const sections = z.array(section).max(16);
const fact = z.strictObject({ document: key, section: key, field: key, value: short });
const reportText = z.string().trim().min(1).max(1000);
const reportSection = z.strictObject({ heading: z.string().trim().min(1).max(90).refine(value => !/\p{Cc}/u.test(value)),
  body: reportText });
const canonical = value => value.normalize("NFC").replace(/\r\n?/g, "\n");

function sectionIndex(document) {
  return new Map(document.map(({ id, text }, index) => [id, { text: canonical(text), position: index + 1 }]));
}

// Perfil de tabla Markdown de texto: delimitadores de barra vertical y barras escapadas.
function markdownCells(line) {
  const source = line.trim();
  const cells = [""];
  let leadingPipe = false;
  let trailingPipe = false;
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (char === "\\" && ["|", "\\"].includes(source[index + 1])) cells[cells.length - 1] += source[++index];
    else if (char === "|") {
      leadingPipe ||= index === 0;
      trailingPipe = index === source.length - 1;
      cells.push("");
    } else cells[cells.length - 1] += char;
  }
  if (cells.length === 1) return null;
  if (leadingPipe) cells.shift();
  if (trailingPipe) cells.pop();
  return cells.map(cell => cell.trim());
}

function markdownTables(source, limit) {
  const lines = canonical(source).split("\n");
  const tables = [];
  let fence;
  for (let index = 0; index < lines.length; index++) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(lines[index]);
    if (fence) {
      if (marker?.[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      continue;
    }
    if (marker) { fence = marker[1]; continue; }
    const columns = markdownCells(lines[index]);
    const divider = markdownCells(lines[index + 1] ?? "");
    if (!columns?.length || !divider?.length || !divider.every(cell => /^:?-{3,}:?$/.test(cell))) continue;
    if (columns.length !== divider.length || tables.length === limit) return null;
    const rows = [];
    index++;
    while (index + 1 < lines.length && !/^ {0,3}(?:`{3,}|~{3,})/.test(lines[index + 1])) {
      const row = markdownCells(lines[index + 1]);
      if (!row) break;
      if (row.length !== columns.length || rows.length === 30) return null;
      rows.push(row);
      index++;
    }
    tables.push({ columns, rows });
  }
  return tables;
}

export const documentAnalysis = {
  "comparar-documentos": {
    input: z.strictObject({ before: sections, after: sections }),
    run({ input }) {
      const { before, after } = input;
      const previous = sectionIndex(before);
      const current = sectionIndex(after);
      if (previous.size !== before.length || current.size !== after.length) return missing("Cada documento necesita IDs de sección únicos.");
      if (!previous.size && !current.size) return missing("Incluye al menos una sección en alguno de los documentos.");
      const added = [];
      const removed = [];
      const changed = [];
      const moved = [];
      const commonBefore = before.filter(({ id }) => current.has(id)).map(({ id }) => id);
      const commonAfter = after.filter(({ id }) => previous.has(id)).map(({ id }) => id);
      const unchangedOrder = new Map(commonBefore.map((id, index) => [id, index]));
      for (const [id, item] of previous) if (!current.has(id)) removed.push({ id, position: item.position });
      for (const [id, item] of current) {
        const old = previous.get(id);
        if (!old) added.push({ id, position: item.position });
        else if (old.text !== item.text) changed.push({ id, before: old.position, after: item.position });
      }
      for (const [index, id] of commonAfter.entries()) {
        if (unchangedOrder.get(id) !== index) moved.push(id);
      }
      return ok("Comparación textual por sección completada.", { added, removed, changed, moved });
    },
  },
  "extraer-tablas": {
    input: z.strictObject({ format: z.enum(["markdown", "tsv"]),
      text: z.string().min(1).max(4200).refine(value => Buffer.byteLength(value) <= 4200 && !value.includes("\0")) }),
    run({ input, contract }) {
      let tables;
      if (input.format === "markdown") tables = markdownTables(input.text, contract.limit);
      else {
        try {
          const [columns, ...rows] = parse(input.text, { delimiter: "\t", bom: true, skip_empty_lines: true });
          tables = columns ? [{ columns, rows }] : [];
        } catch { return missing("Comprueba los delimitadores, comillas y anchura de las filas TSV."); }
      }
      if (!tables?.length) return missing("Incluye tablas compatibles y comprueba el límite y los delimitadores de las filas.");
      const validated = z.array(table).safeParse(tables);
      return validated.success ? ok("Tablas de texto extraídas.", { tables: validated.data })
        : missing("Comprueba los encabezados, las dimensiones y la longitud de las celdas.");
    },
  },
  "detectar-inconsistencias-documentales": {
    input: z.strictObject({ facts: z.array(fact).min(2).max(24) }),
    run({ input, contract }) {
      const byField = new Map();
      for (const [index, { field, value }] of input.facts.entries()) {
        if (!byField.has(field)) byField.set(field, new Map());
        const byValue = byField.get(field);
        const comparable = canonical(value);
        if (!byValue.has(comparable)) byValue.set(comparable, []);
        byValue.get(comparable).push(index + 1);
      }
      const all = [...byField].filter(([, values]) => values.size > 1);
      const conflicts = all.slice(0, contract.limit).map(([field, values]) => ({ field,
        occurrences: [...values.values()].flat().toSorted((a, b) => a - b).map(position => {
          const { document, section } = input.facts[position - 1];
          return { document, section, position };
        }) }));
      return ok("Comprobación de igualdad de valores completada.", { count: all.length, conflicts });
    },
  },
  "generar-informe-estructurado": {
    input: z.strictObject({ title: z.string().trim().min(1).max(90), summary: reportText,
      sections: z.array(reportSection).min(1).max(8) }),
    async run({ input, contract, documentFonts }) {
      if (input.sections.length > contract.limit) return missing("Reduce la cantidad de secciones del informe.");
      const { title, summary, sections } = input;
      const generator = localDocuments["generar-pdf"];
      const report = generator.input.safeParse({ title, paragraphs: ["Resumen\n" + summary,
        ...sections.map(({ heading, body }, index) => `${index + 1}. ${heading}\n${body}`)] });
      if (!report.success) return missing("Acorta los apartados o elimina caracteres de control para generar el informe.");
      return generator.run({ input: report.data, documentFonts });
    },
  },
};
