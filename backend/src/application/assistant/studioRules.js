import { z } from "zod";
import { passesEditorialPolicy } from "./agents/editorialBehavior.js";
import { key, intentions, scopeSchema, skillSchema, tourSchema } from "./catalogSchemas.js";
import { scopePermissions } from "./policy.js";
import { SkillRegistry, TutorialRegistry } from "./registries.js";
import { projectTour } from "./webTours.js";
import { containsSensitiveValue } from "./text.js";
import { agents } from "./agents/AgentOrchestrator.js";
import { modelRegistry } from "./agents/modelRegistry.js";

export const kinds = ["guia", "skill", "recorrido", "preferencias", "agente"];
const safeText = limit => z.string().trim().min(1).max(limit);
const modelNames = modelRegistry.map(item => item.provider + "/" + item.id);
const modelId = z.enum(modelNames);
const agentEditorial = z.strictObject({ instructions: safeText(1500), preferredModel: modelId.optional(),
  alternatives: z.array(modelId).max(4), skills: z.array(key).max(12) });

export const preferencesSchema = z.strictObject({
  name: safeText(45), welcome: safeText(220),
  tone: z.enum(["cercana", "directa"]), detail: z.enum(["breve", "detallado"]),
  level: z.enum(["principiante", "directo"]), suggestions: z.array(safeText(100)).max(4),
  noEvidence: safeText(220), unavailable: safeText(220),
  engine: z.enum(["documental", "simulado"]),
  model: z.enum(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]),
  temperature: z.number().min(0).max(1), input: z.number().int().min(1200).max(12000),
  output: z.number().int().min(100).max(900), timeout: z.number().int().min(150).max(8000),
  requests: z.number().int().min(1).max(60), tokens: z.number().int().min(600).max(60000),
  concurrency: z.number().int().min(1).max(4),
});
export const defaultPreferences = Object.freeze({
  name: "Red Alumni AI", welcome: "¿En qué puedo ayudarte?", tone: "cercana", detail: "detallado",
  level: "principiante", suggestions: [], noEvidence: "No encontré una guía autorizada que responda a esta pregunta.",
  unavailable: "La consulta no está disponible en este momento.", engine: "simulado",
  model: "openai/gpt-oss-120b", temperature: .2, input: 4500, output: 300, timeout: 3000,
  requests: 40, tokens: 60000, concurrency: 2,
});

const guide = z.strictObject({
  title: safeText(160), module: key, destination: key, content: safeText(9000),
});
export const draftSchema = z.strictObject({
  scope: scopeSchema, kind: z.enum(kinds), id: key.min(2), base: z.number().int().min(0),
  payload: z.record(z.string(), z.unknown()),
});
export const refSchema = z.strictObject({
  scope: scopeSchema, kind: z.enum(kinds), id: key.min(2), revision: z.number().int().positive(),
});
export const evaluationCase = z.strictObject({
  scope: scopeSchema, module: key, question: safeText(450).min(4), synthetic: z.literal(true),
  expected: z.strictObject({
    intent: z.enum(intentions).optional(), source: key.optional(), skill: key.optional(),
    route: key.optional(), tutorial: key.optional(), refuse: z.boolean().optional(),
  }),
});

export function studioError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function cleanEditorial(value) {
  const text = JSON.stringify(value);
  if (containsSensitiveValue(text) || /(?:\b[A-Z0-9-]+@[^\s.]+\.[a-z]{2,}\b|\b(?:javascript|vbscript|data)\s*:|<\s*\/?[a-z][^>]*>|https?:\/\/)/i.test(text)) {
    throw studioError(400, "El contenido incluye datos sensibles, HTML o enlaces externos.");
  }
}

export function studioModules(catalog) {
  return new Set([...catalog.guides.values()].map(item => item.modulo));
}

export function validateDraft({ scope, kind, id, payload }, catalog) {
  cleanEditorial(payload);
  const modules = studioModules(catalog);
  const permission = scopePermissions[scope];
  if (payload.acceso !== undefined && payload.acceso !== scope ||
      payload.id !== undefined && payload.id !== id ||
      payload.permisos !== undefined && (!Array.isArray(payload.permisos) ||
        payload.permisos.length !== permission.length || payload.permisos.some(item => !permission.includes(item)))) {
    throw studioError(400, "El identificador, ámbito y permisos pertenecen al servidor.");
  }
  switch (kind) {
    case "guia": {
      const value = guide.parse(payload);
      if (!modules.has(value.module) || value.destination === "admin.asistente" || !catalog.navigation.get(value.destination)) {
        throw studioError(400, "Módulo o destino fuera del ámbito editorial.");
      }
      return value;
    }
    case "skill": {
      if (catalog.skills.metadata(id)?.format === "agent-skills") {
        throw studioError(400, "El identificador pertenece a una Skill revisada fuera de Studio.");
      }
      const skill = skillSchema.parse({ ...payload, id, acceso: scope, permisos: permission, estado: "habilitada" });
      if (skill.modulos.some(module => !modules.has(module)) || skill.navegacion.some(item => item.destino === "admin.asistente")) {
        throw studioError(400, "Módulo o destino de Skill fuera del catálogo editorial.");
      }
      try {
        new SkillRegistry([...catalog.skills.skills.values()].filter(item => item.id !== id).concat(skill),
          scope, catalog.guides, catalog.navigation, catalog.tutorials);
      } catch {
        throw studioError(400, "Los permisos, referencias o dependencias de la Skill son incompatibles.");
      }
      return skill;
    }
    case "recorrido": {
      const pasos = Array.isArray(payload.pasos) ? payload.pasos.map(step => ({
        ...step, anclaActual: "Registro de anclas", codigo: "frontend",
      })) : payload.pasos;
      const tour = tourSchema.parse({ ...payload, pasos, id, acceso: scope, permisos: permission, estado: "habilitado" });
      if (!modules.has(tour.modulo) || !projectTour(tour, catalog, scope)) throw studioError(400, "Recorrido fuera del catálogo de anclas y destinos.");
      try { new TutorialRegistry([tour], scope, catalog.navigation, catalog.guides); }
      catch { throw studioError(400, "Las guías o los pasos del recorrido son incompatibles."); }
      return tour;
    }
    case "preferencias":
      if (id !== "preferencias") throw studioError(400, "La configuración tiene un identificador fijo.");
      return preferencesSchema.parse(payload);
    case "agente": {
      if (scope !== "admin" || !Object.hasOwn(agents, id)) throw studioError(400, "Agente fuera del registro.");
      const value = agentEditorial.parse(payload);
      if (!passesEditorialPolicy(value.instructions) || new Set(value.alternatives).size !== value.alternatives.length || value.alternatives.includes(value.preferredModel)
          || value.skills.some(skill => !agents[id].skills.includes(skill))) {
        throw studioError(400, "Las Skills y modelos deben pertenecer al catálogo del agente.");
      }
      return value;
    }
    default: throw studioError(400, "Tipo sin soporte.");
  }
}

const learningTransitions = {
  detectado: ["pendiente_revision", "rechazado"],
  pendiente_revision: ["en_documentacion", "rechazado"],
  en_documentacion: ["pendiente_aprobacion", "rechazado"],
  pendiente_aprobacion: ["aprobado", "en_documentacion", "rechazado"],
  aprobado: ["resuelto", "en_documentacion"],
  rechazado: ["pendiente_revision"],
  resuelto: ["pendiente_revision"],
};
export const learningStates = Object.keys(learningTransitions);
export function validLearningTransition(from, to) {
  return learningTransitions[from]?.includes(to) ?? false;
}
