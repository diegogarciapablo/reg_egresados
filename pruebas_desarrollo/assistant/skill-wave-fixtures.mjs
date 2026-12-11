import { readFile } from "node:fs/promises";
import { z } from "zod";
import { AssistantCatalogs } from "../../backend/src/application/assistant/registries.js";
import { AssistantService } from "../../backend/src/application/assistant/AssistantService.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { IndexedStudioRepository, buildStudioScope } from "../../backend/src/application/assistant/studioRuntime.js";
import { SkillConsumer } from "../../backend/src/application/assistant/skills/SkillConsumer.js";
import { ActionEngine } from "../../backend/src/application/assistant/agents/ActionEngine.js";
import { AgentOrchestrator } from "../../backend/src/application/assistant/agents/AgentOrchestrator.js";

export const principal = scope => scope === "publico" ? null
  : { id: "fixture-skill-wave", active: true, role: scope === "admin" ? "admin" : "graduate" };

const guide = (id, module, destination, content) => ({
  id, kind: "guia", revision: 1, payload: { module, destination, title: "Evidencia ficticia " + id, content },
});
export const waveGuides = {
  admin: [
    guide("farol-plazo-a", "gestion", "admin.perfiles", "## Descripción\nPlazo: 8 días.\nDuración medida: 8 días."),
    guide("farol-plazo-b", "gestion", "admin.perfiles", "## Descripción\nPlazo: 8 días."),
    guide("farol-plazo-c", "gestion", "admin.perfiles", "## Descripción\nPlazo: 9 días."),
  ],
  publico: [
    guide("farol-sencillo", "directorio", "publico.directorio", "## Descripción\nRecorrido ficticio.\n## Procedimiento\n1. Seleccione el hipervínculo.\n2. No compartas tus credenciales.\n## Validaciones\nNo entregues códigos privados."),
  ],
  graduados: [],
};

export async function waveHarness({ root = defaultCorpusRoot, enable = true, pins, profiles, statistics, measure, decisionLimits } = {}) {
  const definition = new URL("../../backend/src/application/assistant/skills/trialPins.json", import.meta.url);
  const trialPins = enable ? (pins ?? new Map(Object.entries(JSON.parse(await readFile(definition, "utf8"))))) : new Map();
  const catalogs = new AssistantCatalogs(root, undefined, { trialPins });
  await catalogs.reload();
  const scopes = Object.keys(waveGuides);
  const staged = new Map(scopes.map(scope => [scope,
    buildStudioScope(catalogs.forScope(scope), scope, waveGuides[scope], "documental")]));
  const baseRepository = { approvedGuide: async () => [], search: async () => [], sections: async () => [] };
  const repositories = new Map(scopes.map(scope => [scope, new IndexedStudioRepository(baseRepository, () => staged.get(scope))]));
  const service = new AssistantService({ catalogs: { forScope: scope => staged.get(scope) }, repositories, evaluation: true, decisionLimits });
  const audit = [];
  const calls = [];
  const tool = (id, scope, output, { confirmation = false, runtime } = {}) => ({
    input: z.strictObject({}), output, level: confirmation ? 2 : 0, confirmation, scopes: [scope], timeoutMs: 1000,
    run: async (input, context) => { calls.push(id); return runtime?.(context) ?? {}; },
  });
  const tools = new Map([
    ["banner.list_authorized_templates", tool("banner.list_authorized_templates", "admin", z.object({}))],
    ["banner.create_draft", tool("banner.create_draft", "admin", z.object({}), { confirmation: true })],
    ["graduate.get_own_profile", tool("graduate.get_own_profile", "graduados", z.object({
      sections: z.array(z.object({ title: z.string(), entries: z.array(z.string()) })),
    }), { runtime: profiles ?? (() => ({ sections: [] })) })],
    ["institutional.get_authorized_statistics", tool("institutional.get_authorized_statistics", "admin", z.object({
      totalGraduates: z.number(), trajectory: z.number().nullable(), coverage: z.number().nullable(), threshold: z.number(),
    }), { runtime: statistics ?? (() => ({ totalGraduates: 21, trajectory: 7, coverage: 33, threshold: 5 })) })],
  ]);
  const engine = new ActionEngine({ enabled: true, tools, store: { audit: async event => audit.push(event) },
    saveDraft: () => { throw new Error("El banco de Skills no ejecuta escrituras."); } });
  const orchestrator = new AgentOrchestrator(engine);
  service.skillConsumer = new SkillConsumer({ log: event => audit.push(event), measure });
  const artifacts = new Map();
  return { service, catalogs, audit, calls, staged, orchestrator, artifacts, evaluate(scope, query, options = {}) {
    const actor = options.actor ?? principal(scope);
    return service.evaluateSkills({ scope, principal: actor, query, orchestrator,
      saveArtifact({ buffer }, description) {
        artifacts.set(description.sha256, buffer);
        return description;
      },
      actionContext: { principal: actor, scope, binding: "fixture", isCurrent: () => options.current !== false }, ...options });
  } };
}
