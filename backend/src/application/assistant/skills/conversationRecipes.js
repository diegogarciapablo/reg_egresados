import { z } from "zod";
import { documentAnalysis } from "./documentAnalysis.js";
import { seriesAnalysis } from "./seriesAnalysis.js";
import { productivity } from "./productivity.js";
import { jsonValidation } from "./jsonValidation.js";

const dispersion = z.object({ count: z.number().int().positive(), q1: z.number(), q3: z.number(), populationStdDev: z.number() });
const outliers = z.object({ count: z.number().int().nonnegative(), lower: z.number(), upper: z.number() });
const revision = z.object({ added: z.array(z.object({ id: z.string() })), removed: z.array(z.object({ id: z.string() })),
  changed: z.array(z.object({ id: z.string() })), moved: z.array(z.string()) });
const ranking = z.object({ ranking: z.array(z.object({ id: z.string() })).min(1).max(20) });
const sanitized = z.object({ format: z.literal("plain-text"), text: z.string().max(1200) });
const chartInput = seriesAnalysis["generar-grafico-descargable"].input;
const priorityInput = productivity["priorizar-actividades"].input;
const scheduleTasks = productivity["generar-cronograma"].input.shape.tasks;
const comparisonInput = documentAnalysis["comparar-documentos"].input;
const title = documentAnalysis["generar-informe-estructurado"].input.shape.title;
const step = (name, input, output, options = {}) => ({ id: "admin." + name, input, output, ...options });
const values = data => ({ values: data.series.map(point => point.value) });

function sectionList(items) {
  const text = items.join(", ");
  return text.length > 900 ? `${text.slice(0, 900)}… (${items.length} secciones en el detalle)` : text || "Ninguna.";
}

export const conversationRecipes = new Map([
  ["analisis de datos", {
    input: chartInput.extend({ series: chartInput.shape.series.min(5) }),
    steps: [
      step("medir-dispersion", values, dispersion),
      step("detectar-valores-atipicos", values, outliers),
      step("generar-grafico-descargable", data => data),
      step("generar-informe-estructurado", ({ title }, previous) => {
        const { count, q1, q3, populationStdDev } = previous.get("admin.medir-dispersion");
        const { count: candidates, lower, upper } = previous.get("admin.detectar-valores-atipicos");
        return { title, summary: `${count} observaciones analizadas. ${candidates} candidatas a revisión.`, sections: [
          { heading: "Dispersión", body: `Cuartiles ${q1} y ${q3}. Desviación poblacional ${populationStdDev}.` },
          { heading: "Valores atípicos", body: `Cercas de Tukey entre ${lower} y ${upper}. Señales detectadas: ${candidates}.` },
        ] };
      }),
    ],
  }],
  ["planificacion de tareas", {
    input: z.strictObject({ criteria: priorityInput.shape.criteria,
      tasks: z.array(scheduleTasks.element.extend({ ratings: priorityInput.shape.activities.element.shape.ratings })).min(1).max(20),
      roots: productivity["analizar-impacto-dependencias"].input.shape.roots }),
    steps: [
      step("priorizar-actividades", ({ criteria, tasks }) => ({ criteria, activities: tasks.map(({ id, ratings }) => ({ id, ratings })) }), ranking),
      step("analizar-impacto-dependencias", ({ tasks, roots }) => ({ tasks: tasks.map(({ id, dependencies }) => ({ id, dependencies })), roots })),
      step("generar-cronograma", ({ tasks }, previous) => {
        const byId = new Map(tasks.map(({ id, dependencies, duration }) => [id, { id, dependencies, duration }]));
        return { tasks: previous.get("admin.priorizar-actividades").ranking.map(({ id }) => byId.get(id)) };
      }),
    ],
  }],
  ["revision documental", {
    input: comparisonInput.extend({ title }),
    steps: [
      step("comparar-documentos", ({ before, after }) => ({ before, after }), revision),
      step("generar-informe-estructurado", ({ title }, previous) => {
        const { added, removed, changed, moved } = previous.get("admin.comparar-documentos");
        return { title, summary: `${added.length} altas, ${removed.length} bajas y ${changed.length} cambios de texto.`, sections: [
          { heading: "Altas", body: sectionList(added.map(item => item.id)) },
          { heading: "Bajas", body: sectionList(removed.map(item => item.id)) },
          { heading: "Cambios de texto", body: sectionList(changed.map(item => item.id)) },
          { heading: "Cambios de posición relativa", body: sectionList(moved) },
        ] };
      }),
    ],
  }],
  ["saneamiento y exportacion csv", {
    input: jsonValidation.input.extend({ json: z.string().min(1).max(1200) }),
    steps: [
      step("sanear-contenido", ({ json }) => ({ format: "plain-text", text: json }), sanitized, { hideData: true }),
      step("validar-esquema-json", ({ schema }, previous) => ({ schema, json: previous.get("admin.sanear-contenido").text }),
        z.object({ valid: z.boolean() }), { accepts: ({ valid }) => valid }),
      step("exportar-csv", (_, previous) => ({ table: JSON.parse(previous.get("admin.sanear-contenido").text) })),
    ],
  }],
]);
