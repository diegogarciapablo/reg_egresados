import { z } from "zod";
import { key } from "../catalogSchemas.js";
import { normalize, plainText } from "../text.js";
import { blocked, detail, missing, ok, short } from "./strategyTypes.js";
import { orderTasks } from "./taskGraph.js";

const deliverable = z.strictObject({ id: key, title: short, dependencies: z.array(key).max(12), acceptance: short.optional() });
const citation = z.strictObject({ id: key, version: short, section: key, quote: short });
const fieldTypes = z.enum(["texto", "entero", "fecha"]);
const fieldNames = z.enum(["titulo", "actividad", "duracion", "cupos", "modalidad", "fecha", "estado", "lugar"]);
const fields = z.array(z.strictObject({ field: fieldNames, type: fieldTypes })).min(1).max(8);
const count = z.number().int().nonnegative().max(1e9);
const seriesItem = z.strictObject({ label: short, count, denominator: count.optional() });
const statistics = z.object({ trajectory: count.nullable(), threshold: count });

function readField(text, field) {
  const value = text.trim();
  if (field.type === "texto") return value || null;
  if (field.type === "entero") return /^\d{1,9}$/.test(value) ? Number(value) : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

export const planning = {
  "admin.plan-estructurado": {
    input: z.strictObject({ deliverables: z.array(deliverable).min(1).max(12) }),
    run({ input, contract }) {
      const tasks = input.deliverables;
      if (tasks.length > contract.limit) return missing("Divide el plan en entregables más pequeños.");
      const byId = new Map(tasks.map(task => [task.id, task]));
      if (byId.size !== tasks.length) return missing("Cada entregable necesita un identificador distinto.");
      const unknown = tasks.flatMap(task => task.dependencies.filter(id => !byId.has(id)));
      if (unknown.length) return missing("Completa las dependencias pendientes.", { dependencies: [...new Set(unknown)] });
      const ordered = orderTasks(tasks);
      if (ordered.size !== tasks.length) return blocked("El plan contiene una dependencia circular.", {
        unresolved: tasks.filter(task => !ordered.has(task.id)).map(task => task.id),
      });
      const steps = [...ordered.values()].map(task => ({ ...task, acceptance: task.acceptance ?? null }));
      const incomplete = steps.filter(step => !step.acceptance).map(step => step.id);
      return incomplete.length ? missing("Define la prueba de aceptación de estos entregables.", { steps, incomplete })
        : ok("Plan ordenado por dependencias y verificaciones.", steps);
    },
  },
  "admin.autorrevision": {
    input: z.strictObject({ expected: z.strictObject({ topic: short, date: short.optional(), required: z.array(short).max(8) }),
      draft: z.strictObject({ topic: short.optional(), date: short.optional(), body: detail }) }),
    run({ input, contract }) {
      const { expected, draft } = input;
      const checks = [];
      for (const field of ["topic", "date"]) {
        if (!expected[field]) continue;
        if (!draft[field]) checks.push({ field, status: "faltante" });
        else if (normalize(expected[field]) !== normalize(draft[field])) {
          checks.push({ field, status: "divergente", expected: expected[field], observed: draft[field] });
        } else checks.push({ field, status: "coincide" });
      }
      for (const requirement of expected.required.slice(0, contract.limit)) {
        const included = (" " + normalize(draft.body) + " ").includes(" " + normalize(requirement) + " ");
        checks.push({ field: requirement, status: included ? "coincide" : "faltante" });
      }
      return checks.every(item => item.status === "coincide") ? ok("El borrador coincide con los requisitos evaluados.", checks)
        : missing("Revisa las divergencias y los campos faltantes del borrador.", checks);
    },
  },
  "admin.auditoria-de-citas": {
    input: z.strictObject({ citations: z.array(citation).min(1).max(12) }),
    async run({ input, contract, evidence }) {
      const guides = await evidence(input.citations.map(item => item.id));
      const observations = input.citations.slice(0, contract.limit).map((item, index) => {
        const guide = guides.find(value => value.id === item.id);
        if (!guide) return { position: index + 1, status: "fuente_no_disponible" };
        if (guide.version !== item.version) return { position: index + 1, status: "version_distinta" };
        const supported = guide.sections.some(section => section.section === item.section
          && plainText(section.content).includes(item.quote));
        return { position: index + 1, status: supported ? "respaldada" : "texto_o_seccion_no_coincide" };
      });
      return observations.every(item => item.status === "respaldada")
        ? ok("Las citas coinciden con la versión y la sección.", observations)
        : missing("Hay citas que necesitan revisión.", observations);
    },
  },
  "admin.extraccion-estructurada": {
    input: z.strictObject({ fields, text: detail }),
    run({ input, contract }) {
      const data = Object.create(null);
      const origins = Object.create(null);
      const errors = [];
      const rows = input.text.split("\n").map((line, index) => {
        const colon = line.indexOf(":");
        return { key: colon >= 0 ? normalize(line.slice(0, colon)) : "",
          value: colon >= 0 ? line.slice(colon + 1) : "", line: index + 1 };
      });
      if (new Set(input.fields.map(field => field.field)).size !== input.fields.length || input.fields.length > contract.limit) {
        return missing("Especifica campos distintos dentro del límite del esquema.");
      }
      for (const field of input.fields) {
        const values = rows.filter(row => row.key === field.field);
        const parsed = values.map(row => readField(row.value, field));
        if (!parsed.length || parsed.includes(null) || new Set(parsed).size !== 1) {
          errors.push({ field: field.field, reason: parsed.length ? "invalido_o_contradictorio" : "ausente" });
        } else {
          data[field.field] = parsed[0];
          origins[field.field] = values.map(item => item.line);
        }
      }
      return errors.length ? missing("Algunos campos carecen de un valor único y válido.", { data, origins, errors })
        : ok("Extracción tipada con procedencia por campo.", { data, origins });
    },
  },
  "admin.especificar-grafico": {
    input: z.strictObject({ kind: z.enum(["conteos", "tasas"]).default("conteos"),
      series: z.array(seriesItem).min(1).max(24).optional() }),
    readers: { "institutional.get_authorized_statistics": "institutional" },
    privateMetrics: true,
    async run({ input, read, contract }) {
      let series = input.series;
      let threshold = 5;
      if (!series) {
        const data = statistics.parse(await read("institutional.get_authorized_statistics", "institutional"));
        threshold = Math.max(threshold, data.threshold);
        series = data.trajectory === null ? [] : [{ label: "Trayectoria documentada", count: data.trajectory }];
      }
      if (input.kind === "tasas" && series.some(item => !item.denominator || item.count > item.denominator)) {
        return missing("Cada tasa requiere un denominador válido.");
      }
      if (series.length > contract.limit || new Set(series.map(item => normalize(item.label))).size !== series.length
          || series.some(item => /\b(?:total|global|general|acumulad\w*|resto|otros)\b/.test(normalize(item.label)))) {
        return missing("Usa categorías disjuntas, distintas y dentro del límite.");
      }
      const points = series.filter(item => item.count >= threshold
        && (input.kind !== "tasas" || item.denominator - item.count >= threshold)).map(item => ({
        label: item.label, value: input.kind === "tasas" ? Number((100 * item.count / item.denominator).toFixed(1)) : item.count,
      }));
      if (!points.length) return blocked("Datos insuficientes para una especificación publicable.");
      const unit = input.kind === "tasas" ? "%" : "registros";
      return ok("Especificación accesible de barras.", {
        type: "bar", x: "Categoría", y: unit, points,
        accessibleText: points.map(point => point.label + " " + point.value + " " + unit).join(". "),
      });
    },
  },
};
