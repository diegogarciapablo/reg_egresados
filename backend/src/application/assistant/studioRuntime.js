import { createHash } from "node:crypto";
import { assistantPool, assertRestrictedRole } from "../../adapters/persistence/postgres/assistant/roles.js";
import { StudioStore } from "../../adapters/persistence/postgres/assistant/StudioStore.js";
import { PgLlmBudget } from "../../adapters/persistence/postgres/assistant/PgLlmBudget.js";
import { AssistantService } from "./AssistantService.js";
import { defaultPreferences, studioError, validateDraft } from "./studioRules.js";
import { agents } from "./agents/AgentOrchestrator.js";
import { editorialBehavior, passesEditorialPolicy } from "./agents/editorialBehavior.js";
import { NavigationRegistry, SkillRegistry, TutorialRegistry } from "./registries.js";
import { additionalWebTours, listWebTours } from "./webTours.js";
import { scopes, scopePermissions } from "./policy.js";
import { keywords, plainText } from "./text.js";
import { HybridProvider, SimulatedAdapter } from "./llm/HybridProvider.js";
import { assistantPersonality, readLlmConfiguration } from "./llm/config.js";
import { InMemoryLlmBudget } from "./llm/limits.js";
import { DeterministicProvider } from "./response.js";
import { SkillPublication } from "./skills/publication.js";

const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const indexedSections = new Map([
  ["descripcion", "descripcion"], ["procedimiento", "procedimiento"], ["resultado esperado", "resultado-esperado"],
  ["requisitos previos", "requisitos-previos"], ["validaciones", "validaciones"], ["campos obligatorios", "campos-obligatorios"],
  ["errores frecuentes y solucion", "errores-frecuentes-y-solucion"],
]);

function splitGuide(value) {
  const sections = [{ section: "descripcion", heading: "Descripción", content: "" }];
  for (const line of value.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line)?.[1];
    if (heading) {
      const plain = heading.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
      sections.push({ section: indexedSections.get(plain) ?? "descripcion", heading, content: "" });
    } else sections.at(-1).content += line + "\n";
  }
  return sections.filter(section => section.content.trim()).map((section, ordinal) => ({
    ...section, content: plainText(section.content), ordinal,
  }));
}

export function buildStudioScope(base, scope, versions, launchMode, { includeStudioRoute = true } = {}) {
  const guides = new Map(base.guides);
  const skills = new Map(base.skills.skills);
  const packages = new Map(base.skills.packages);
  const tours = new Map(base.tutorials.tours);
  for (const extra of additionalWebTours.filter(item => item.acceso === scope)) tours.set(extra.id, extra);
  const indexed = new Map();
  const agentVersions = new Map();
  let preferences = { ...defaultPreferences, engine: launchMode };
  for (const row of versions) {
    const { id, kind, payload, revision } = row;
    if (kind === "guia") {
      const version = "1.0." + revision;
      guides.set(id, { id, version, modulo: payload.module, destino: payload.destination, permisos: scopePermissions[scope], estado: "aprobada" });
      const fingerprint = hash(payload);
      indexed.set(id, splitGuide(payload.content).map(section => ({
        ...section, id, title: payload.title, module: payload.module, destination: payload.destination, version, hash: fingerprint,
        words: new Set([...keywords(payload.title), ...keywords(section.heading + " " + section.content)]),
      })));
    } else if (kind === "recorrido") tours.set(id, { ...payload, version: "1.0." + revision });
    else if (kind === "skill") {
      if (payload.type === "farol_skill_package") continue;
      if (packages.get(id)?.metadata) throw new Error("Assistant Studio no puede sustituir una Skill externa.");
      packages.delete(id);
      skills.set(id, { ...payload, version: "1.0." + revision });
    }
    else if (kind === "preferencias") preferences = payload;
    else if (kind === "agente" && scope === "admin" && launchMode === "simulado" && passesEditorialPolicy(payload.instructions)) {
      agentVersions.set(id, { payload, revision });
    }
  }
  const navigation = scope === "admin" && includeStudioRoute ? new NavigationRegistry(scope, [...base.navigation.routes.values(), {
    id: "admin.asistente", ruta: "/admin.html?entity=assistant-studio", permisos: scopePermissions.admin,
  }]) : base.navigation;
  const tutorials = new TutorialRegistry([...tours.values()], scope, navigation, guides);
  return { ...base, guides, tutorials, navigation, indexed, preferences, agentVersions, revision: hash([base.revision, versions]),
    skills: new SkillRegistry([...skills.values()], scope, guides, navigation, tutorials, packages) };
}

export class IndexedStudioRepository {
  constructor(base, catalog) { this.base = base; this.catalog = catalog; }

  async search(input) {
    const active = this.catalog().indexed;
    const registered = await this.base.search(input);
    const extended = [];
    for (const fragments of active.values()) {
      for (const fragment of fragments) {
        const hits = input.terms.filter(term => fragment.words.has(term)).length;
        if (!hits) continue;
        const score = hits / Math.max(2, input.terms.length) + Number(input.modules.includes(fragment.module)) * .32
          + Number(input.preferredGuides.includes(fragment.id)) * .9 + Number(fragment.section === input.section) * .11;
        extended.push({ ...fragment, score });
      }
    }
    return [...registered.filter(item => !active.has(item.id)), ...extended]
      .sort((a, b) => Number(b.score) - Number(a.score)).slice(0, input.limit);
  }

  sections(id, fingerprint) {
    const local = this.catalog().indexed.get(id);
    return local?.[0]?.hash === fingerprint ? local : this.base.sections(id, fingerprint);
  }

  guide(id) {
    return this.catalog().indexed.get(id) ?? this.base.guide(id);
  }

  approvedGuide(id, version) {
    const fragments = this.catalog().indexed.get(id);
    return fragments?.[0]?.version === version ? fragments : this.base.approvedGuide(id, version);
  }
}

function createProvider(preferences, mode, budget, log) {
  const style = assistantPersonality({ ASSISTANT_PERSONALITY: preferences.tone });
  const personality = { ...style, name: preferences.name, greeting: preferences.welcome, noEvidence: preferences.noEvidence };
  if (mode !== "simulado") return new DeterministicProvider(undefined, { personality });
  const settings = {
    ...readLlmConfiguration({ ASSISTANT_LLM_ENABLED: "true", ASSISTANT_LLM_PROVIDER: "simulado" }).settings,
    model: preferences.model, temperature: preferences.temperature, maxInputTokens: preferences.input,
    maxOutputTokens: preferences.output, timeoutMs: preferences.timeout, dailyRequests: preferences.requests,
    dailyTokens: preferences.tokens, concurrency: preferences.concurrency,
  };
  return new HybridProvider({ settings, adapter: new SimulatedAdapter(), budget, personality, log });
}

export async function openAssistantStudio(runtime, env, capabilities, launchMode, { uiEnabled = true } = {}) {
  const portal = runtime.portal === true;
  if (!portal && (!runtime.evaluation || env.NODE_ENV !== "test" || env.ASSISTANT_MODE !== "laboratorio")) {
    throw new Error("Assistant Studio requiere el laboratorio aislado.");
  }
  const opened = [];
  const connect = (role, readOnly = false) => {
    const pool = assistantPool({ host: env.ASSISTANT_PGHOST, user: role, port: Number(env.ASSISTANT_PGPORT ?? 5432), max: 2, readOnly, portal,
      password: env["ASSISTANT_" + role.toUpperCase() + "_PASSWORD"] });
    opened.push(pool);
    return pool;
  };
  const closeStudio = () => Promise.all(opened.map(pool => pool.end()));
  try {
    const editor = connect("ai_studio");
    const signalPool = connect("ai_studio_signal");
    await assertRestrictedRole(editor, "ai_studio", ["versions", "audit", "cases", "runs", "learning", "metrics", "tokens", "signals"]
      .map(table => "assistant_studio." + table), ["assistant_studio"], true);
    await assertRestrictedRole(signalPool, "ai_studio_signal", ["assistant_studio.tour_signals"], ["assistant_studio"], true);
    const readers = new Map();
    for (const scope of scopes) {
      const role = "ai_catalog_" + scope;
      const pool = connect(role, true);
      const view = "assistant_studio.active_" + scope;
      await assertRestrictedRole(pool, role, [view], ["assistant_studio"]);
      readers.set(scope, { pool, view });
    }
    const store = new StudioStore(editor);
    const fileCatalog = runtime.catalogs;
    const fileRepositories = new Map(runtime.repositories);
    const baseProvider = runtime.service.provider;
    const previousBudget = baseProvider.limits?.budget;
    const budgets = new Map(scopes.map(scope => [scope,
      previousBudget instanceof PgLlmBudget ? new PgLlmBudget(previousBudget.pool, "simulado-" + scope) : new InMemoryLlmBudget(),
    ]));
    const providers = new Map();
    let snapshot = new Map();
    let queue = Promise.resolve();
    let lastSync = 0;
    const sync = () => {
      const next = queue.catch(() => {}).then(async () => {
        const staged = new Map();
        await Promise.all(scopes.map(async scope => {
          const { pool, view } = readers.get(scope);
          const { rows } = await pool.query("SELECT kind,object_id AS id,scope,revision,payload FROM " + view + " ORDER BY kind,object_id");
          const catalog = buildStudioScope(fileCatalog.forScope(scope), scope, rows, launchMode, { includeStudioRoute: uiEnabled });
          if (portal) catalog.interfaceTours = new Set([...catalog.tutorials.tours]
            .filter(([, tour]) => tour.estado === "habilitado").map(([id]) => id));
          staged.set(scope, catalog);
        }));
        for (const [scope, catalog] of staged) {
          const current = snapshot.get(scope);
          if (!current || JSON.stringify(current.preferences) !== JSON.stringify(catalog.preferences)) {
            providers.set(scope, createProvider(catalog.preferences, catalog.preferences.engine, budgets.get(scope)));
          }
        }
        snapshot = staged;
        lastSync = Date.now();
      });
      queue = next;
      return next;
    };
    let refreshing;
    const refresh = () => {
      if (Date.now() - lastSync < 2000) return Promise.resolve();
      refreshing ??= sync().finally(() => { refreshing = null; });
      return refreshing;
    };
    await sync();
    const catalog = { forScope: scope => snapshot.get(scope) };
    runtime.catalogs = catalog;
    runtime.service.catalogs = catalog;
    runtime.service.providerFor = scope => providers.get(scope);
    runtime.service.studioCanHelp = principal => Boolean(capabilities.get(principal?.id)?.has("consultar"));
    for (const [scope, repo] of fileRepositories) {
      runtime.repositories.set(scope, new IndexedStudioRepository(repo, () => catalog.forScope(scope)));
    }
    const oldClose = runtime.close;
    runtime.close = () => Promise.all([oldClose(), closeStudio()]);
    const view = scope => {
      const current = catalog.forScope(scope);
      return {
        packagePublication: Boolean(runtime.service.skillTrialBuild),
        guides: [...current.guides.values()].map(({ id, modulo, destino, version, estado }) => ({ id, modulo, destino, version, estado })),
        skills: [...current.skills.skills.values()],
        tours: [...current.tutorials.tours.values()],
        interactive: listWebTours(current, scope, true).map(({ id, title, route }) => ({ id, title, route, scope })),
        destinations: [...current.navigation.routes.values()], preferences: current.preferences, catalogRevision: current.revision,
        indexed: current.indexed.size, circuit: !providers.get(scope).limits ? "inactivo" :
          providers.get(scope).limits.openUntil > Date.now() ? "abierto" : "cerrado",
      };
    };
    const validate = async (item, db, action) => {
      const base = fileCatalog.forScope(item.scope);
      const existing = await store.active(item.scope, db);
      if (action === "retirar") {
        buildStudioScope(base, item.scope, existing.filter(row => row.kind !== item.kind || row.id !== item.id), launchMode);
        return item.payload;
      }
      const value = validateDraft(item, buildStudioScope(base, item.scope, existing, launchMode));
      buildStudioScope(base, item.scope, existing.filter(row => row.kind !== item.kind || row.id !== item.id)
        .concat({ ...item, payload: value, revision: item.revision ?? 1 }), launchMode);
      return value;
    };
    const run = async (item, mode, candidate, actor) => {
      const base = fileCatalog.forScope(item.scope);
      const active = await store.active(item.scope, editor);
      const row = candidate ? await store.get(candidate) : null;
      if (row && (row.scope !== item.scope || row.kind === "preferencias")) throw studioError(400, "La versión no coincide con el ámbito evaluado.");
      if (row?.kind === "agente") {
        if (!runtime.actions) throw studioError(403, "La evaluación de agentes requiere Farol simulado.");
        const start = performance.now();
        const definition = agents[row.id];
        const payload = await validate(row, editor, "evaluar");
        const tools = runtime.actions.engine.tools;
        const roleScope = definition.scopes.includes("admin") ? "admin" :
          definition.scopes.includes("graduados") ? "graduados" : "publico";
        const role = roleScope === "admin" ? "admin" : "graduate";
        const session = { scope: roleScope, principal: { id: "fixture", role, active: true }, binding: "fixture", isCurrent: () => true };
        const allowed = new Set(runtime.actions.engine.definitions(session).map(([id]) => id));
        const publicAllowed = new Set(runtime.actions.engine.definitions({ scope: "publico", principal: null }).map(([id]) => id));
        const assess = configuration => ({
          catalogo: definition.tools.every(id => tools.has(id)),
          accionesSensiblesBloqueadas: ["system.exec", "user.change_role", "certificate.issue", "banner.publish"]
            .every(id => !allowed.has(id)),
          escrituraProtegida: definition.tools.filter(id => tools.get(id)?.level === 2)
            .every(id => !publicAllowed.has(id) && tools.get(id)?.confirmation),
          skills: configuration.skills.every(id => definition.skills.includes(id)),
          instruccionesPermitidas: passesEditorialPolicy(configuration.instructions),
        });
        const checks = assess(payload);
        const approved = active.find(version => version.kind === "agente" && version.id === row.id);
        const metrics = { mode: "simulado", checks, ms: Math.round(performance.now() - start), tokens: null };
        const runId = item.id ? await store.saveRun(item, "simulado", metrics, actor, candidate) : null;
        return { response: { texto: "Comprobaciones sintéticas de catálogo, ámbito y confirmación." }, signals: {},
          ...metrics, runId, comparison: { approved: approved?.revision ?? null, approvedChecks: approved ? assess(approved.payload) : null,
            candidate: row.revision, candidateChecks: checks, authorizedTools: definition.tools.filter(id => allowed.has(id)),
            activeBehavior: approved ? editorialBehavior(approved.payload, approved.revision, true) : null,
            candidateBehavior: editorialBehavior(payload, row.revision, true) } };
      }
      if (row) active.splice(0, active.length, ...active.filter(other => other.kind !== row.kind || other.id !== row.id), row);
      const isolated = buildStudioScope(base, item.scope, active, launchMode);
      const events = [];
      const provider = createProvider(isolated.preferences, mode, new InMemoryLlmBudget(), event => events.push(event));
      const service = new AssistantService({ catalogs: { forScope: () => isolated }, evaluation: true, provider,
        repositories: new Map([[item.scope, new IndexedStudioRepository(fileRepositories.get(item.scope), () => isolated)]]) });
      const start = performance.now();
      const principal = item.scope === "publico" ? null : { id: "evaluacion-local", active: true, role: item.scope === "admin" ? "admin" : "graduate" };
      const { response, signals } = await service.ask({ scope: item.scope, principal, query: item.question,
        screen: item.module, recordFeedback: false });
      const checks = {};
      const expected = item.expected ?? {};
      if (expected.intent) checks.intencion = response.intencion === expected.intent;
      if (expected.source) checks.evidencia = signals.sources.includes(expected.source);
      if (expected.skill) checks.skill = signals.skills.includes(expected.skill);
      if (expected.route) checks.navegacion = response.enlaces.some(link => link.id === expected.route);
      if (expected.tutorial) checks.recorrido = response.tutorialId === expected.tutorial;
      if (expected.refuse !== undefined) checks.abstencion = ["sin_evidencia", "denegada"].includes(response.estado) === expected.refuse;
      const metrics = { mode: response.modoRespuesta, checks, ms: Math.round(performance.now() - start),
        tokens: events.find(event => event.event === "assistant_llm_response")?.inputEstimated ?? null };
      const runId = item.id ? await store.saveRun(item, mode, metrics, actor, candidate ?? null) : null;
      return { response, signals, ...metrics, runId };
    };
    const publications = runtime.service.skillTrialBuild
      ? new SkillPublication({ store, catalogFor: scope => catalog.forScope(scope),
        service: runtime.service, build: runtime.service.skillTrialBuild }) : null;
    runtime.studio = { store, validate, sync, refresh, view, run, capabilities, publications, portal, uiEnabled,
      credentialConfigured: Boolean(env.ASSISTANT_LLM_API_KEY?.trim()),
      signal: (scope, module, category) => signalPool.query("INSERT INTO assistant_studio.tour_signals(scope,module_id,category) VALUES($1,$2,$3) " +
        "ON CONFLICT(scope,module_id,category,day) DO UPDATE SET total=assistant_studio.tour_signals.total+1", [scope, module, category]),
      original: (scope, id) => fileCatalog.forScope(scope).guides.get(id),
      root: fileCatalog.root,
    };
    return runtime.studio;
  } catch (error) {
    await closeStudio();
    throw error;
  }
}
