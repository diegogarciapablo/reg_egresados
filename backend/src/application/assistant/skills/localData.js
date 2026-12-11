import { z } from "zod";
import { cellKey, column, columnsFor, table, valueType } from "./localTable.js";
import { missing, ok } from "./strategyTypes.js";

const number = z.number().min(-1e12).max(1e12);
const keyColumns = z.array(column).min(1).max(5);
const round = value => Number(value.toPrecision(13));
const sum = numbers => numbers.reduce((total, value) => total + value, 0);

function indexRows(rows, getKey) {
  const index = new Map();
  const duplicates = [];
  for (const [offset, row] of rows.entries()) {
    const key = getKey(row);
    if (index.has(key)) duplicates.push(offset + 1);
    else index.set(key, row);
  }
  return { index, duplicates };
}

export const localData = {
  "resumir-series": {
    input: z.strictObject({ values: z.array(number.nullable()).min(1).max(120) }),
    run: ({ input: { values } }) => {
      const sorted = values.filter(value => value !== null).toSorted((a, b) => a - b);
      const count = sorted.length;
      if (!count) return missing("Incluye al menos un valor numérico.");
      const middle = Math.floor(count / 2);
      return ok("Resumen de la serie calculado.", { count, missing: values.length - count,
        min: sorted[0], max: sorted.at(-1), sum: round(sum(sorted)), mean: round(sum(sorted) / count),
        median: count % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2 });
    },
  },
  "agrupar-tabla": {
    input: z.strictObject({ table, groupBy: column, measure: column }),
    run: ({ input, contract }) => {
      const [group, measure] = columnsFor(input.table, [input.groupBy, input.measure]);
      if (group < 0 || measure < 0) return missing("Indica columnas de grupo y medida que existan en la tabla.");
      const groups = new Map();
      for (const row of input.table.rows) {
        const key = row[group];
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
      if (groups.size > contract.limit) return missing("Reduce los grupos de la tabla para procesarla completa.");
      const result = [];
      for (const [key, entries] of groups) {
        const numbers = entries.map(row => row[measure]).filter(value => value !== null);
        if (numbers.some(value => typeof value !== "number")) return missing("La medida admite números o celdas nulas.");
        result.push({ key, rows: entries.length, count: numbers.length, sum: numbers.length ? round(sum(numbers)) : null });
      }
      return ok("Agrupación calculada.", result);
    },
  },
  "comparar-tablas": {
    input: z.strictObject({ before: table, after: table, key: column }),
    run: ({ input: { before, after, key } }) => {
      const columnIndex = before.columns.indexOf(key);
      if (columnIndex < 0 || JSON.stringify(before.columns) !== JSON.stringify(after.columns)) {
        return missing("Usa la misma estructura de columnas con una clave presente en ambas tablas.");
      }
      if ([...before.rows, ...after.rows].some(row => row[columnIndex] === null || row[columnIndex] === "")) {
        return missing("Completa todas las claves antes de comparar.");
      }
      const previous = indexRows(before.rows, row => row[columnIndex]);
      const current = indexRows(after.rows, row => row[columnIndex]);
      if (previous.duplicates.length || current.duplicates.length) {
        return missing("Corrige las claves duplicadas antes de comparar.",
          { before: previous.duplicates, after: current.duplicates });
      }
      const added = [...current.index.keys()].filter(key => !previous.index.has(key));
      const removed = [...previous.index.keys()].filter(key => !current.index.has(key));
      const changed = [];
      for (const [key, row] of current.index) {
        const old = previous.index.get(key);
        if (!old) continue;
        const columns = after.columns.filter((_, index) => row[index] !== old[index]);
        if (columns.length) changed.push({ key, columns });
      }
      return ok("Comparación de tablas completada.", { added, removed, changed });
    },
  },
  "deduplicar-tabla": {
    input: z.strictObject({ table, keys: keyColumns }),
    run: ({ input }) => {
      const columns = columnsFor(input.table, input.keys);
      if (columns.includes(-1)) return missing("Indica claves presentes en la tabla.");
      const { index, duplicates } = indexRows(input.table.rows, row => cellKey(columns.map(column => row[column])));
      return ok("Se conservó la primera fila de cada clave.", { columns: input.table.columns,
        rows: [...index.values()], duplicateRows: duplicates });
    },
  },
  "validar-tabla": {
    input: z.strictObject({ table, rules: z.array(z.strictObject({
      column, type: z.enum(["string", "number", "boolean"]), required: z.boolean(),
    })).min(1).max(10) }),
    run: ({ input, contract }) => {
      const rules = input.rules.map(rule => ({ ...rule, index: input.table.columns.indexOf(rule.column) }));
      if (rules.some(rule => rule.index < 0) || new Set(rules.map(rule => rule.index)).size !== rules.length) {
        return missing("Cada regla debe identificar una columna distinta de la tabla.");
      }
      let issueCount = 0;
      const issues = [];
      for (const [offset, row] of input.table.rows.entries()) {
        for (const rule of rules) {
          const value = row[rule.index];
          const reason = value === null || value === "" ? rule.required && "required"
            : valueType(value) !== rule.type && "type";
          if (!reason) continue;
          issueCount++;
          if (issues.length < contract.limit) issues.push({ row: offset + 1, column: rule.column, reason });
        }
      }
      return ok("Validación de tabla completada.", { valid: issueCount === 0, issueCount, issues });
    },
  },
  "enmascarar-columnas": {
    input: z.strictObject({ table, columns: keyColumns }),
    run: ({ input }) => {
      const hidden = new Set(columnsFor(input.table, input.columns));
      if (hidden.has(-1)) return missing("Indica columnas presentes en la tabla.");
      const rows = input.table.rows.map(row => row.map((value, index) => hidden.has(index) ? null : value));
      return ok("Se vaciaron las celdas de las columnas indicadas.", { columns: input.table.columns, rows });
    },
  },
};
