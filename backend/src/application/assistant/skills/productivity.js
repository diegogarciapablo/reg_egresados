import { z } from "zod";
import { key } from "../catalogSchemas.js";
import { findCycle, orderTasks } from "./taskGraph.js";
import { blocked, missing, ok, short } from "./strategyTypes.js";

const taskId = key.refine(id => id.length <= 40);
const dependencies = z.array(taskId).max(12).refine(ids => new Set(ids).size === ids.length);
const task = z.strictObject({ id: taskId, dependencies });
const duration = z.number().int().min(1).max(365);
const score = z.number().int().min(0).max(10);
const criterion = z.strictObject({ id: taskId, weight: z.number().int().min(1).max(100), preference: z.enum(["higher", "lower"]) });
const rating = z.strictObject({ criterion: taskId, score });
const activity = z.strictObject({ id: taskId, ratings: z.array(rating).min(1).max(6) });
const component = z.strictObject({ id: taskId, parent: taskId.nullable(), title: short, acceptance: short.optional() });

function inspectGraph(tasks) {
  const ids = new Set(tasks.map(task => task.id));
  if (ids.size !== tasks.length) return { issue: missing("Cada tarea necesita un identificador distinto.") };
  const unknown = [...new Set(tasks.flatMap(task => task.dependencies.filter(id => !ids.has(id))))];
  if (unknown.length) return { issue: missing("Completa las referencias a tareas pendientes.", { dependencies: unknown }) };
  const ordered = orderTasks(tasks);
  if (ordered.size !== tasks.length) return { issue: blocked("Se detectó una dependencia circular.", { cycle: findCycle(tasks) }) };
  return { ordered };
}

function transitivelyDepends(ordered, roots) {
  const affected = new Set(roots);
  for (const [id, task] of ordered) {
    if (task.dependencies.some(dependency => affected.has(dependency))) affected.add(id);
  }
  return affected;
}

export const productivity = {
  "descomponer-tareas": {
    input: z.strictObject({ components: z.array(component).min(1).max(24) }),
    run({ input, contract }) {
      const tasks = input.components.map(item => ({ ...item, dependencies: item.parent === null ? [] : [item.parent] }));
      const { ordered, issue } = inspectGraph(tasks);
      if (issue) return issue;
      const branches = new Set(tasks.flatMap(({ dependencies }) => dependencies));
      const paths = new Map();
      for (const [id, { parent }] of ordered) {
        const path = parent === null ? [id] : [...paths.get(parent), id];
        if (path.length > 5) return missing("La jerarquía admite hasta cinco niveles.");
        paths.set(id, path);
      }
      const work = tasks.filter(({ id }) => !branches.has(id));
      if (work.length > contract.limit) return missing("Reduce la cantidad de tareas hoja.");
      const incomplete = work.filter(item => !item.acceptance).map(item => item.id);
      if (incomplete.length) return missing("Completa la condición de aceptación de cada tarea hoja.", { incomplete });
      return ok("Tareas hoja y jerarquía identificadas.", { tasks: work.map(({ id, title, acceptance }) =>
        ({ id, path: paths.get(id), title, acceptance })) });
    },
  },
  "priorizar-actividades": {
    input: z.strictObject({ criteria: z.array(criterion).min(1).max(6), activities: z.array(activity).min(1).max(20) }),
    run({ input }) {
      const { criteria, activities } = input;
      if (new Set(criteria.map(item => item.id)).size !== criteria.length
          || new Set(activities.map(item => item.id)).size !== activities.length) {
        return missing("Usa identificadores distintos para los criterios y para las actividades.");
      }
      const weight = criteria.reduce((total, criterion) => total + criterion.weight, 0);
      const scored = [];
      for (const { id, ratings } of activities) {
        const byCriterion = new Map(ratings.map(item => [item.criterion, item.score]));
        if (ratings.length !== criteria.length || criteria.some(item => !byCriterion.has(item.id))) {
          return missing("Cada actividad necesita una calificación por criterio.", { activity: id });
        }
        const total = criteria.reduce((sum, { id, weight, preference }) => {
          const value = byCriterion.get(id);
          return sum + weight * (preference === "higher" ? value : 10 - value);
        }, 0);
        scored.push({ id, total });
      }
      scored.sort((a, b) => b.total - a.total);
      let rank;
      const ranking = scored.map(({ id, total }, index) => {
        if (total !== scored[index - 1]?.total) rank = index + 1;
        return { id, rank, score: total / weight };
      });
      return ok("Prioridades calculadas con los criterios y pesos indicados.", { ranking });
    },
  },
  "analizar-impacto-dependencias": {
    input: z.strictObject({ tasks: z.array(task).min(1).max(30), roots: z.array(taskId).min(1).max(6)
      .refine(ids => new Set(ids).size === ids.length) }),
    run({ input }) {
      const { ordered, issue } = inspectGraph(input.tasks);
      if (issue) return issue;
      const roots = new Set(input.roots);
      if (input.roots.some(id => !ordered.has(id))) return missing("Indica tareas de origen presentes en el grafo.");
      const reached = transitivelyDepends(ordered, roots);
      const direct = [];
      const indirect = [];
      for (const [id, task] of ordered) {
        if (roots.has(id) || !reached.has(id)) continue;
        if (task.dependencies.some(dependency => roots.has(dependency))) direct.push(id);
        else indirect.push(id);
      }
      return ok("Impacto de las tareas de origen calculado.", { direct, indirect });
    },
  },
  "generar-cronograma": {
    input: z.strictObject({ tasks: z.array(task.extend({ duration })).min(1).max(30) }),
    run({ input }) {
      const { ordered, issue } = inspectGraph(input.tasks);
      if (issue) return issue;
      const slots = new Map();
      for (const [id, { dependencies, duration }] of ordered) {
        const start = Math.max(0, ...dependencies.map(dependency => slots.get(dependency).finish));
        slots.set(id, { id, start, finish: start + duration, slack: 0 });
      }
      const totalDuration = Math.max(...[...slots.values()].map(slot => slot.finish));
      const deadlines = new Map();
      for (const [id, { duration, dependencies }] of [...ordered].reverse()) {
        const latestStart = (deadlines.get(id) ?? totalDuration) - duration;
        slots.get(id).slack = latestStart - slots.get(id).start;
        for (const dependency of dependencies) {
          deadlines.set(dependency, Math.min(deadlines.get(dependency) ?? totalDuration, latestStart));
        }
      }
      return ok("Cronograma de inicio temprano con holguras, en días desde el inicio.",
        { totalDuration, tasks: [...slots.values()] });
    },
  },
};
