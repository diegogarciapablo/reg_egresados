import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { catalogSchema, skillBundleSchema, skillSchema, tourSchema } from "./catalogSchemas.js";
import { scopes, scopePermissions } from "./policy.js";
import { assistantPhrase } from "./intentRouter.js";
import { loadAgentSkill } from "./agentSkillFormat.js";
import { agents } from "./agents/AgentOrchestrator.js";

const directory = /^[a-z0-9][a-z0-9-]{0,79}$/;
const testRoute = /^\/(?:[a-z0-9][a-z0-9/-]*(?:\.html)?)?(?:\?(?:entity|tab)=[a-z0-9_-]+)?$/;
const blockedRoute = /^\/(?:api|assets|js|css|docs|documentacion|backend|node_modules|banner-studio|certificate-studio)(?:[/.?]|$)/;
const categoriesByName = {
  navegacion: "navigation", comunicacion: "core", directorio: "public", comunidad: "public",
  radiografia: "public", posgrados: "public", verificacion: "public",
  errores: "support", tutoriales: "tutorials", ficha: "graduates", cv: "graduates",
  participacion: "graduates", notificaciones: "graduates", gestion: "admin",
  banners: "banner-studio", certificados: "certificate-studio", aprendizaje: "learning",
};

export async function readCorpusFile(root, relative) {
  const requested = path.resolve(root, relative);
  const target = await fs.realpath(requested);
  const contained = path.relative(root, target);
  if (requested !== target || contained === "" || contained.startsWith(".." + path.sep) || path.isAbsolute(contained)) {
    throw new Error("Archivo fuera del directorio autorizado.");
  }
  const stat = await fs.stat(target);
  if (!stat.isFile() || stat.size > 1024 * 1024) throw new Error("Archivo declarativo inválido.");
  return fs.readFile(target, "utf8");
}

async function readJson(root, relative) {
  return JSON.parse(await readCorpusFile(root, relative));
}

function assertScopePermissions(scope, permissions, id) {
  const mandatory = scopePermissions[scope];
  if (mandatory.some(permission => !permissions.includes(permission))
     || (scope !== "admin" && permissions.includes("rol-admin"))
     || (scope !== "publico" && permissions.includes("visitante"))
     || (scope === "publico" && permissions.length !== 1)) {
    throw new Error("Permisos incoherentes en " + id);
  }
}

function uniqueMap(items, type) {
  const result = new Map();
  for (const item of items) {
    if (result.has(item.id)) throw new Error("Identificador duplicado en " + type);
    result.set(item.id, item);
  }
  return result;
}

export class NavigationRegistry {
  constructor(scope, entries) {
    this.routes = uniqueMap(entries, "destinos");
    for (const route of entries) {
      const [pathname, query] = route.ruta.split("?");
      const page = pathname.replace(/\/$/, "").replace(/\.html$/, "") || "/";
      const isAdmin = page === "/admin" || (page === "/comunidad" && query === "tab=gestion");
      if (!route.id.startsWith(scope + ".") || !testRoute.test(route.ruta) || blockedRoute.test(route.ruta)
        || pathname.includes("//") || (query?.startsWith("entity=") && page !== "/admin")
        || (query?.startsWith("tab=") && page !== "/comunidad")
        || isAdmin !== (scope === "admin")
        || (scope === "publico" && ["/fichapersonal", "/dashboard", "/cartas"].includes(page))) {
        throw new Error("Destino incompatible con el ámbito.");
      }
      assertScopePermissions(scope, route.permisos, route.id);
    }
  }

  get(id) { return this.routes.get(id); }
}

export class TutorialRegistry {
  constructor(tours, scope, navigation, guides) {
    this.tours = uniqueMap(tours, "recorridos");
    for (const tour of tours) {
      if (tour.acceso !== scope || navigation.get(tour.inicio)?.ruta !== tour.rutaInicial
          || tour.guias.some(id => !guides.has(id))) {
        throw new Error("Recorrido fuera de su catálogo.");
      }
      assertScopePermissions(scope, tour.permisos, tour.id);
      uniqueMap(tour.pasos, "pasos de recorrido");
    }
  }

  get(id, evaluation) {
    const tour = this.tours.get(id);
    if (!tour || !(tour.estado === "habilitado" || (evaluation && tour.estado === "deshabilitado"))) return null;
    return tour;
  }
}

function verifyDependencies(skills) {
  const visited = new Set();
  function visit(id, chain) {
    if (visited.has(id)) return;
    if (chain.has(id)) throw new Error("Dependencia circular de Skills.");
    const skill = skills.get(id);
    if (!skill) throw new Error("Dependencia de Skill fuera del ámbito o inexistente.");
    chain.add(id);
    for (const dependency of skill.dependeDe) visit(dependency, chain);
    chain.delete(id);
    visited.add(id);
  }
  for (const id of skills.keys()) visit(id, new Set());
}

export class SkillRegistry {
  constructor(items, scope, guides, navigation, tutorials, packages = new Map()) {
    this.skills = uniqueMap(items.map(skill => ({
      ...skill,
      categoria: skill.categoria ?? categoriesByName[skill.id.split(".").at(-1)] ?? "core",
    })), "Skills");
    for (const skill of this.skills.values()) {
      if (skill.acceso !== scope || !skill.id.startsWith(scope + ".")
          || skill.guias.some(id => !guides.has(id))
          || skill.navegacion.some(action => !navigation.get(action.destino))
          || skill.recorridos.some(id => !tutorials.tours.has(id))
          || skill.ejemplos.some(example => example.referencias.some(id =>
            !skill.guias.includes(id) && !(id === "@aprendizaje" && skill.categoria === "learning" && scope === "admin")
          ))) {
        throw new Error("Referencias incompatibles en una Skill.");
      }
      assertScopePermissions(scope, skill.permisos, skill.id);
    }
    verifyDependencies(this.skills);
    this.packages = new Map(packages);
    this.active = new Map();
    this.index = new Map();
    this.selection = new Map();
    this.trials = new Map();
    for (const skill of this.skills.values()) {
      const { id, version, acceso, estrategias, modulos, guias, recorridos, intenciones } = skill;
      const examples = skill.ejemplos.map(example => assistantPhrase(example.pregunta));
      const format = packages.get(id)?.metadata?.format ?? "legacy";
      if (packages.get(id)?.metadata?.trial) this.trials.set(id, packages.get(id).metadata);
      this.selection.set(id, Object.freeze({ id, version, acceso, format, estrategias, modulos, guias, recorridos, intenciones, examples }));
      for (const token of [...modulos, ...guias, ...examples]) {
        if (!this.index.has(token)) this.index.set(token, new Set());
        this.index.get(token).add(skill);
      }
    }
  }

  available(evaluation) {
    if (this.active.has(evaluation)) return this.active.get(evaluation);
    const active = skill => skill.estado === "habilitada" || (evaluation && skill.estado === "deshabilitada");
    const allowed = (skill, seen = new Map()) => {
      if (!seen.has(skill.id)) seen.set(skill.id, active(skill) &&
        skill.dependeDe.every(id => allowed(this.skills.get(id), seen)));
      return seen.get(skill.id);
    };
    const seen = new Map();
    const result = [...this.skills.values()].filter(skill => allowed(skill, seen));
    this.active.set(evaluation, result);
    return result;
  }

  candidates(intent, evaluation) {
    const allowed = new Set(this.available(evaluation));
    const phrase = " " + intent.phrase + " ";
    return [...new Set([...intent.modules, ...intent.guides, intent.phrase].flatMap(key => [...(this.index.get(key) ?? [])]))]
      .filter(skill => {
        if (!allowed.has(skill)) return false;
        const external = this.packages.get(skill.id)?.metadata;
        return !external || (skill.intenciones.includes(intent.intent)
          && external.triggers.some(trigger => phrase.includes(" " + trigger + " ")));
      })
      .map(skill => this.selection.get(skill.id));
  }

  metadata(id) {
    const skill = this.skills.get(id);
    if (!skill) return null;
    return structuredClone(this.packages.get(id)?.metadata ?? {
      id, format: "legacy", name: skill.nombre, description: skill.descripcion, version: skill.version,
      provenance: { path: this.packages.get(id)?.path ?? "Assistant Studio" }, license: null,
      agents: Object.keys(agents).filter(agent => agents[agent].skills.includes(id)),
      declaredPermissions: skill.permisos, requiredTools: [], modules: skill.modulos, intents: skill.intenciones,
      evaluation: "legacy", active: skill.estado === "habilitada",
    });
  }

  trialCandidates(intent, module, permitted) {
    if (["saludo", "fuera_alcance", "acceso_no_autorizado", "accion_no_autorizada"].includes(intent.intent)) return [];
    const phrase = " " + intent.phrase.replace(/\b(?:grafcos?|grfaicos?)\b/g,
      word => word.endsWith("s") ? "graficos" : "grafico") + " ";
    const candidates = permitted ? [...permitted.keys()].map(id => [id, this.packages.get(id)?.metadata])
      .filter(([, metadata]) => metadata?.manageable) : this.trials;
    return [...candidates].flatMap(([id, metadata]) => {
      if ((module && !metadata.modules.includes(module)) || !metadata.intents.includes(intent.intent)) return [];
      if (metadata.trialExclusions?.some(exclusion => phrase.includes(" " + exclusion + " "))) return [];
      if (metadata.trialRequirements && !metadata.trialRequirements.some(requirement => phrase.includes(" " + requirement + " "))) return [];
      const matches = metadata.triggers.flatMap(trigger => {
        const occurrences = [];
        const needle = " " + trigger + " ";
        for (let at = phrase.indexOf(needle); at >= 0; at = phrase.indexOf(needle, at + 1)) {
          const clause = phrase.slice(0, at).split(/\b(?:pero|sino|en cambio)\b/).at(-1);
          const before = clause.trim().split(" ").slice(metadata.trialRequirements ? -7 : -4).join(" ");
          if (!/\b(?:no|sin|evita|omite)\b/.test(before)) occurrences.push({ start: at, end: at + trigger.length });
        }
        return occurrences;
      });
      return matches.length ? [{ candidate: this.selection.get(id), matches }] : [];
    });
  }

  async packageFingerprint(id) {
    return this.packages.get(id)?.fingerprint?.();
  }

  async instructionsFor(candidate, trial = false, publication) {
    if (!candidate || this.selection.get(candidate.id) !== candidate) throw new Error("Skill fuera de la selección.");
    const content = this.packages.get(candidate.id)?.instructions;
    return content ? content(trial, publication) : [...this.skills.get(candidate.id).comportamiento];
  }

  async resourceFor(candidate, name, trial = false, publication) {
    const resource = this.packages.get(candidate?.id)?.resource;
    if (!resource || this.selection.get(candidate.id) !== candidate) throw new Error("Skill sin recursos seleccionados.");
    return resource(name, trial, publication);
  }
}

const optionalSkillFiles = {
  "examples.json": "ejemplos", "actions.json": "navegacion", "tests.json": "aceptacion",
};

async function findModularSkills(root, scope, guides, reviews, trialPins) {
  const relative = path.join("skills", scope);
  const folder = path.join(root, relative);
  const children = await fs.realpath(folder).then(real => {
    if (real !== folder) throw new Error("Directorio de catálogo fuera del ámbito.");
    return fs.readdir(folder, { withFileTypes: true });
  }).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  const skills = [];
  const tours = [];
  const packages = new Map();
  for (const dir of children.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!dir.isDirectory() || !directory.test(dir.name)) throw new Error("Directorio de Skill inválido.");
    const dirPath = path.join(relative, dir.name);
    const names = new Set(await fs.readdir(path.join(root, dirPath)));
    if (!names.has("manifest.json") && names.has("SKILL.md")) {
      const standard = await loadAgentSkill({ root, relative: dirPath, directory: dir.name, scope, agents, guides,
        review: reviews.get(scope + "." + dir.name), trialPin: trialPins.get(scope + "." + dir.name) });
      skills.push(standard.skill);
      packages.set(standard.skill.id, standard);
      continue;
    }
    const manifest = await readJson(root, path.join(dirPath, "manifest.json"));
    for (const [file, field] of Object.entries(optionalSkillFiles)) {
      if (!names.has(file)) continue;
      if (Object.hasOwn(manifest, field)) throw new Error("Configuración de Skill repetida.");
      manifest[field] = await readJson(root, path.join(dirPath, file));
    }
    if (names.has("SKILL.md")) {
      if (Object.hasOwn(manifest, "comportamiento")) throw new Error("Comportamiento de Skill repetido.");
      const raw = await readCorpusFile(root, path.join(dirPath, "SKILL.md"));
      if (/^(?:\uFEFF)?---\r?\n/.test(raw)) {
        throw new Error("Formatos de Skill superpuestos.");
      }
      manifest.comportamiento = raw.split(/\r?\n\s*\r?\n/).map(value => value.trim()).filter(Boolean);
    }
    if (names.has("tour.json")) {
      const tour = tourSchema.parse(await readJson(root, path.join(dirPath, "tour.json")));
      tours.push(tour);
      manifest.recorridos = [...(manifest.recorridos ?? []), tour.id];
    }
    skills.push(skillSchema.parse(manifest));
    packages.set(manifest.id, { path: path.join(dirPath, "manifest.json").split(path.sep).join("/") });
  }
  return { skills, tours, packages };
}

export class AssistantCatalogs {
  constructor(root, log = () => {}, { reviewedSkills = new Map(), trialPins = new Map() } = {}) {
    this.root = root;
    this.log = log;
    this.snapshot = new Map();
    this.reviews = new Map([...reviewedSkills].map(([id, review]) => [id, Object.freeze({ ...review })]));
    this.trialPins = new Map([...trialPins].map(([id, pin]) => [id, Object.freeze({ ...pin })]));
  }

  async reload() {
    const root = await fs.realpath(this.root);
    const next = new Map();
    for (const scope of scopes) {
      const catalog = catalogSchema.parse(await readJson(root, path.join("catalogos", scope + ".json")));
      if (catalog.acceso !== scope) throw new Error("Ámbito inesperado en catálogo.");
      const navigation = new NavigationRegistry(scope, catalog.destinos);
      const guides = uniqueMap(catalog.guias, "guías");
      for (const guide of guides.values()) {
        if (!navigation.get(guide.destino)) throw new Error("Guía sin destino autorizado.");
        assertScopePermissions(scope, guide.permisos, guide.id);
      }
      const tourDir = path.join("recorridos", scope);
      const tourFiles = await fs.readdir(path.join(root, tourDir)).catch(error => {
        if (error.code !== "ENOENT") throw error;
        return [];
      });
      const tours = [];
      for (const file of tourFiles.filter(name => name.endsWith(".json")).sort()) {
        tours.push(tourSchema.parse(await readJson(root, path.join(tourDir, file))));
      }
      const bundle = skillBundleSchema.parse(await readJson(root, path.join("skills", scope + ".json")));
      if (bundle.acceso !== scope) throw new Error("Ámbito inesperado en Skills.");
      const modular = await findModularSkills(root, scope, guides, this.reviews, this.trialPins);
      const tutorials = new TutorialRegistry([...tours, ...modular.tours], scope, navigation, guides);
      const packages = new Map(bundle.skills.map(skill => [skill.id, { path: "skills/" + scope + ".json" }]));
      for (const [id, definition] of modular.packages) packages.set(id, definition);
      const skills = new SkillRegistry([...bundle.skills, ...modular.skills], scope, guides, navigation, tutorials, packages);
      const revision = createHash("sha256").update(JSON.stringify([
        catalog, tours, bundle, modular.skills, modular.tours,
        [...modular.packages.values()].flatMap(item => item.metadata ? [item.metadata] : []),
      ])).digest("hex");
      next.set(scope, { navigation, tutorials, skills, guides, version: catalog.version, revision });
    }
    this.snapshot = next;
    const versions = [...next.values()].flatMap(scope => [...scope.skills.skills.values()]
      .map(({ id, version, estado }) => ({ id, version, estado })));
    this.log({ event: "assistant_catalogs_loaded", versions });
    return versions;
  }

  forScope(scope) {
    const catalog = this.snapshot.get(scope);
    if (!catalog) throw new Error("Catálogo del asistente indisponible.");
    return catalog;
  }
}
