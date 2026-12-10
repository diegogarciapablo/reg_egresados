import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { catalogSchema, skillBundleSchema, skillSchema, tourSchema } from "./catalogSchemas.js";
import { scopes, scopePermissions } from "./policy.js";
import { assistantPhrase } from "./intentRouter.js";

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
  constructor(items, scope, guides, navigation, tutorials) {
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
    this.active = new Map();
    this.index = new Map();
    for (const skill of this.skills.values()) {
      for (const token of [...skill.modulos, ...skill.guias, ...skill.ejemplos.map(x => assistantPhrase(x.pregunta))]) {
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
    return [...new Set([...intent.modules, ...intent.guides, intent.phrase].flatMap(key => [...(this.index.get(key) ?? [])]))]
      .filter(skill => allowed.has(skill));
  }
}

const optionalSkillFiles = {
  "examples.json": "ejemplos", "actions.json": "navegacion", "tests.json": "aceptacion",
};

async function findModularSkills(root, scope) {
  const relative = path.join("skills", scope);
  const children = await fs.readdir(path.join(root, relative), { withFileTypes: true }).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  const skills = [];
  const tours = [];
  for (const dir of children) {
    if (!dir.isDirectory() || !directory.test(dir.name)) throw new Error("Directorio de Skill inválido.");
    const dirPath = path.join(relative, dir.name);
    const names = new Set(await fs.readdir(path.join(root, dirPath)));
    const manifest = await readJson(root, path.join(dirPath, "manifest.json"));
    for (const [file, field] of Object.entries(optionalSkillFiles)) {
      if (!names.has(file)) continue;
      if (Object.hasOwn(manifest, field)) throw new Error("Configuración de Skill repetida.");
      manifest[field] = await readJson(root, path.join(dirPath, file));
    }
    if (names.has("SKILL.md")) {
      if (Object.hasOwn(manifest, "comportamiento")) throw new Error("Comportamiento de Skill repetido.");
      manifest.comportamiento = (await readCorpusFile(root, path.join(dirPath, "SKILL.md")))
        .split(/\r?\n\s*\r?\n/).map(value => value.trim()).filter(Boolean);
    }
    if (names.has("tour.json")) {
      const tour = tourSchema.parse(await readJson(root, path.join(dirPath, "tour.json")));
      tours.push(tour);
      manifest.recorridos = [...(manifest.recorridos ?? []), tour.id];
    }
    skills.push(skillSchema.parse(manifest));
  }
  return { skills, tours };
}

export class AssistantCatalogs {
  constructor(root, log = () => {}) {
    this.root = root;
    this.log = log;
    this.snapshot = new Map();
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
      const modular = await findModularSkills(root, scope);
      const tutorials = new TutorialRegistry([...tours, ...modular.tours], scope, navigation, guides);
      const skills = new SkillRegistry([...bundle.skills, ...modular.skills], scope, guides, navigation, tutorials);
      const revision = createHash("sha256").update(JSON.stringify([catalog, tours, modular])).digest("hex");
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
