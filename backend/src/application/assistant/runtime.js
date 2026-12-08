import { fileURLToPath } from "node:url";
import { scopes } from "./policy.js";
import { AssistantCatalogs } from "./registries.js";
import { AssistantService } from "./AssistantService.js";
import { FeedbackService } from "./FeedbackService.js";
import { assistantPool, assertRestrictedRole, corpusRole } from "../../adapters/persistence/postgres/assistant/roles.js";
import { PgKnowledgeRepository } from "../../adapters/persistence/postgres/assistant/PgKnowledgeRepository.js";
import { PgLlmBudget } from "../../adapters/persistence/postgres/assistant/PgLlmBudget.js";
import { GroqCloudAdapter } from "../../adapters/ai/GroqCloudAdapter.js";
import { assistantPersonality, readLlmConfiguration } from "./llm/config.js";
import { HybridProvider, SimulatedAdapter } from "./llm/HybridProvider.js";
import { DeterministicProvider } from "./response.js";

export const defaultCorpusRoot = fileURLToPath(new URL("../../../../docs/asistente/", import.meta.url));

export function assistantLabEnabled(env) {
  return env.NODE_ENV === "test" && env.ASSISTANT_MODE === "laboratorio" && env.ASSISTANT_ENABLED !== "false";
}

export async function createAssistantRuntime({
  host, port = 5432, root = defaultCorpusRoot, passwords, evaluation = false, log = () => {},
  llmEnv = {}, simulatedAdapter, feedbackEnabled = true,
}) {
  const pools = [];
  const connect = (user, max, readOnly = false) => {
    const pool = assistantPool({ host, port, user, password: passwords[user], max, readOnly });
    pools.push(pool);
    return pool;
  };
  const close = () => Promise.all(pools.map(pool => pool.end()));
  try {
    const catalogs = new AssistantCatalogs(root, log);
    const versions = await catalogs.reload();
    const repositories = new Map();
    await Promise.all(scopes.map(async scope => {
      const pool = connect(corpusRole(evaluation ? "eval" : "read", scope), 2, true);
      const repository = new PgKnowledgeRepository(pool, scope, { evaluation });
      repositories.set(scope, repository);
      await repository.assertReady();
    }));
    let feedback;
    if (feedbackEnabled) {
      const eventPool = connect("ai_events", 2);
      await assertRestrictedRole(eventPool, "ai_events",
        ["assistant_events.queries", "assistant_events.feedback"], ["assistant_events"], true);
      feedback = new FeedbackService(eventPool);
    }
    const llm = readLlmConfiguration(llmEnv);
    const personality = assistantPersonality(llmEnv);
    let provider = new DeterministicProvider(undefined, { personality });
    if (llm.reason) log({ event: "assistant_llm_disabled", reason: llm.reason });
    if (evaluation && llm.settings.enabled && llm.settings.provider !== "local") {
      let modelPool;
      try {
        const adapter = llm.settings.provider === "simulado" ? (simulatedAdapter ?? new SimulatedAdapter())
          : llm.apiKey && llm.freePlanConfirmed && llm.approvedFixture
            ? new GroqCloudAdapter({ apiKey: llm.apiKey, settings: llm.settings }) : null;
        if (adapter) {
          modelPool = connect("ai_llm_budget", 2);
          await assertRestrictedRole(modelPool, "ai_llm_budget", ["assistant_events.llm_budget"], ["assistant_events"], true);
          await modelPool.query("SELECT requests FROM assistant_events.llm_budget LIMIT 0");
          provider = new HybridProvider({ settings: llm.settings, adapter, budget: new PgLlmBudget(modelPool, llm.settings.provider),
            personality, approval: llm.approvedFixture, freePlanConfirmed: llm.freePlanConfirmed, log });
        } else log({ event: "assistant_llm_disabled", reason: "credencial_o_egreso_pendiente" });
      } catch {
        if (modelPool) {
          pools.splice(pools.indexOf(modelPool), 1);
          await modelPool.end();
        }
        log({ event: "assistant_llm_disabled", reason: "presupuesto_indisponible" });
      }
    }
    return {
      catalogs, versions, feedback, close, evaluation, repositories,
      service: new AssistantService({ catalogs, repositories, feedback, evaluation, provider }),
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export function openConfiguredAssistant(env) {
  if (!assistantLabEnabled(env)) return null;
  const roleNames = [...scopes.map(scope => corpusRole("eval", scope)), "ai_events", "ai_llm_budget"];
  const passwords = Object.fromEntries(roleNames.map(role => [role, env["ASSISTANT_" + role.toUpperCase() + "_PASSWORD"]]));
  return createAssistantRuntime({
    host: env.ASSISTANT_PGHOST, port: Number(env.ASSISTANT_PGPORT ?? 5432), passwords,
    evaluation: true, llmEnv: env, log: event => console.info(JSON.stringify(event)),
  });
}
