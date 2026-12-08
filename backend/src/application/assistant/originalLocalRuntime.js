import { createAssistantRuntime } from "./runtime.js";
import { scopes } from "./policy.js";
import { SkillRegistry } from "./registries.js";
import { studioSkills } from "./studioSkills.js";
import { getWebTour, listWebTours } from "./webTours.js";
import { corpusRole, labHost } from "../../adapters/persistence/postgres/assistant/roles.js";
import { defaultGroqModel, groqModels } from "./llm/providerWire.js";

// Orientaciones de interfaz comprobadas contra los controles de la aplicación.
// No implican la publicación de las guías editoriales que tienen el mismo tema.
const interfaceNavigation = {
  directorio: ["tour-directorio", "Directorio"],
  verificacion: ["tour-verificacion", "Verificar certificado"],
  cv: ["tour-cv", "Mi ficha"],
};

export async function openOriginalLocalRuntime(env) {
  if (env.NODE_ENV !== "development" || env.ASSISTANT_MODE !== "original-local" || env.ASSISTANT_PGHOST !== labHost) {
    throw new Error("Configuración de integración local inválida.");
  }
  // Modalidad explícita de evaluación documental local: deshabilitada por defecto.
  // Usa exclusivamente vistas de solo lectura (ai_eval_*), nunca modifica estados ni llama a proveedores externos.
  const evaluation = env.ASSISTANT_LOCAL_EVALUATION === "true";
  const roleKind = evaluation ? "eval" : "read";
  const names = scopes.map(scope => corpusRole(roleKind, scope));
  const passwords = Object.fromEntries(names.map(role => [role, env["ASSISTANT_" + role.toUpperCase() + "_PASSWORD"]]));
  const runtime = await createAssistantRuntime({ host: labHost, passwords, evaluation, feedbackEnabled: false });
  const registered = new Map(scopes.map(scope => {
    const base = runtime.catalogs.forScope(scope);
    const skills = [...base.skills.skills.values(), ...studioSkills.filter(skill => skill.acceso === scope)];
    const interfaceTours = new Set(scope === "publico" ? ["tour-directorio", "tour-verificacion"]
      : scope === "graduados" ? ["tour-cv"] : []);
    return [scope, { ...base, interfaceTours,
      skills: new SkillRegistry(skills, scope, base.guides, base.navigation, base.tutorials) }];
  }));
  runtime.originalLocal = true;
  runtime.catalogs = { forScope: scope => registered.get(scope) };
  runtime.service.catalogs = runtime.catalogs;
  runtime.service.originalLocal = true;
  runtime.studioReadOnlySummary = () => {
    let guias = 0;
    let pendientes = 0;
    let aprobadas = 0;
    let skills = 0;
    let recorridos = 0;
    for (const scope of scopes) {
      const cat = registered.get(scope);
      for (const g of cat.guides.values()) {
        guias += 1;
        if (g.estado === "aprobada") aprobadas += 1;
        else pendientes += 1;
      }
      skills += cat.skills.skills.size;
      recorridos += listWebTours(cat, scope, true).length;
    }
    return {
      guias, pendientes, aprobadas, skills, recorridos,
      recorridosActivos: evaluation ? recorridos : 3,
      evaluacionLocal: evaluation,
      motor: "documental",
      candidatoPredeterminado: defaultGroqModel,
      candidatos: [...groqModels.filter(m => m.startsWith("openai/gpt-oss"))],
      laboratorioUrl: "http://127.0.0.1:8091/admin.html?entity=assistant-studio",
    };
  };
  runtime.service.interfaceHelp = (scope, intent, catalog) => {
    // Evita responder con navegación genérica a preguntas sobre plazos, datos o errores.
    if (!["navegacion", "orientacion", "tutorial"].includes(intent.intent)) return null;
    const module = intent.modules.find(item => Object.hasOwn(interfaceNavigation, item));
    if (!module) return null;
    const [id, title] = interfaceNavigation[module];
    if (!evaluation && !catalog.interfaceTours.has(id)) return null;
    const tour = getWebTour(catalog, scope, id, evaluation);
    if (!tour) return null;
    const destination = [...catalog.navigation.routes.values()].find(route => route.ruta === tour.route);
    return destination ? { tour, destination, title } : null;
  };
  return runtime;
}
