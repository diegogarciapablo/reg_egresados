import { z } from "zod";

export const column = z.string().trim().min(1).max(60);
export const cell = z.union([z.string().max(200), z.number().min(-1e12).max(1e12), z.boolean(), z.null()]);
export const table = z.strictObject({
  columns: z.array(column).min(1).max(10),
  rows: z.array(z.array(cell).min(1).max(10)).max(30),
}).superRefine(({ columns, rows }, ctx) => {
  if (new Set(columns).size !== columns.length) {
    ctx.addIssue({ code: "custom", path: ["columns"], message: "Encabezados duplicados." });
  }
  if (rows.some(row => row.length !== columns.length)) {
    ctx.addIssue({ code: "custom", path: ["rows"], message: "La tabla debe ser rectangular." });
  }
});

export const valueType = value => value === null ? "null" : typeof value;
export const cellKey = value => JSON.stringify(value);
export const columnsFor = (table, names) => names.map(name => table.columns.indexOf(name));
