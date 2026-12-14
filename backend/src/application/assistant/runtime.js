import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { scopes } from "./policy.js";
import { AssistantCatalogs } from "./registries.js";
import { AssistantService } from "./AssistantService.js";
import { FeedbackService } from "./FeedbackService.js";
import { assistantPool, assertRestrictedRole, corpusRole, labHost } from "../../adapters/persistence/postgres/assistant/roles.js";
import { PgKnowledgeRepository } from "../../adapters/persistence/postgres/assistant/PgKnowledgeRepository.js";
import { PgLlmBudget } from "../../adapters/persistence/postgres/assistant/PgLlmBudget.js";
import { GroqCloudAdapter } from "../../adapters/ai/GroqCloudAdapter.js";
import { LocalChatAdapter } from "../../adapters/ai/LocalChatAdapter.js";
import { managedLocalInference } from "../../adapters/ai/ManagedLocalEngine.js";
import { assistantPersonality, readLlmConfiguration } from "./llm/config.js";
import { HybridProvider, SimulatedAdapter } from "./llm/HybridProvider.js";
import { LlmFailure } from "./llm/providerWire.js";
import { InferenceBudget } from "./llm/InferenceBudget.js";
import { DeterministicProvider } from "./response.js";
import { SkillConsumer } from "./skills/SkillConsumer.js";
import { SkillConversation } from "./skills/SkillConversation.js";
import { loadDocumentFonts, trialBuildFingerprint } from "./skills/trialBuild.js";
import { ArtifactStore, artifactSettings } from "./skills/ArtifactStore.js";
import { configuredLocalTranscription } from "./agents/transcription.js";
import { LocalSynthesisAdapter, PiperEngine } from "./agents/synthesis.js";
import { decisionSettings } from "./decisions.js";
import { alumniConversation } from "./conversationIdentity.js";
import { alumniDomain } from "./alumniDomain.js";

export const defaultCorpusRoot = fileURLToPath(new URL("../../../../docs/asistente/", import.meta.url));

export function assistantLabEnabled(env) {
  return env.NODE_ENV === "test" && env.ASSISTANT_MODE === "laboratorio" && env.ASSISTANT_ENABLED !== "false";
}

export function readAlumniRuntimeSettings(env, { host, root, evaluation, portal }) {
  const lab = assistantLabEnabled(env);
  const trial = portal || (evaluation && host === labHost && lab && env.ASSISTANT_SKILLS_20B2_TRIAL === "true" && root === defaultCorpusRoot);
  const decisionLimits = portal || (lab && env.ASSISTANT_DECISION_ENGINE === "true") ? decisionSettings(env) : undefined;
  const llm = readLlmConfiguration(decisionLimits && env.ASSISTANT_LLM_PROVIDER !== "simulado"
    ? { ASSISTANT_LLM_ENABLED: "false" } : env);
  return { trial, decisionLimits, llm, personality: assistantPersonality(env),
    domain: alumniDomain(alumniConversation(env.ASSISTANT_CONVERSATION_NAME)),
    managedInferenceDirectory: trial && decisionLimits ? env.ASSISTANT_MANAGED_INFERENCE_DIR : undefined,
    synthesisDirectory: trial ? env.ASSISTANT_TTS_DIR : undefined };
}

export async function createAssistantRuntime({
  host, port = 5432, root = defaultCorpusRoot, passwords, evaluation = false, log = () => {},
  llmEnv = {}, simulatedAdapter, feedbackEnabled = true, reviewedSkills, portal = false,
}) {
  const pools = [];
  let artifactTimer;
  let generation;
  const slot = { busy: false };
  const connect = (user, max, readOnly = false) => {
    const pool = assistantPool({ host, port, user, password: passwords[user], max, readOnly, portal });
    pools.push(pool);
    return pool;
  };
  const close = () => {
    clearInterval(artifactTimer);
    return Promise.all([generation?.close(), ...pools.map(pool => pool.end())]);
  };
  try {
    const { trial, decisionLimits, llm, personality, domain, managedInferenceDirectory, synthesisDirectory } =
      readAlumniRuntimeSettings(llmEnv, { host, root, evaluation, portal });
    const trialPins = trial ? new Map(Object.entries(JSON.parse(await readFile(
      new URL("./skills/trialPins.json", import.meta.url), "utf8")))) : undefined;
    const catalogs = new AssistantCatalogs(root, log, { reviewedSkills: evaluation || portal ? reviewedSkills : undefined, trialPins });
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
    let provider = new DeterministicProvider(undefined, { personality });
    if (llm.reason) log({ event: "assistant_llm_disabled", reason: llm.reason });
    if ((evaluation || portal) && llm.settings.enabled && llm.settings.provider !== "local") {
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
    let inferenceProvider;
    if (managedInferenceDirectory && provider.limits?.budget instanceof PgLlmBudget) {
      try {
        const local = await managedLocalInference(managedInferenceDirectory, slot);
        generation = local.engine;
        slot.beforeVoice = async () => {
          if (!await generation.unload()) throw new LlmFailure("voz_ocupada");
        };
        const budget = new InferenceBudget({ backend: new PgLlmBudget(provider.limits.budget.pool, "llama-local") });
        inferenceProvider = new HybridProvider({ settings: local.settings, adapter: new LocalChatAdapter(local), budget, personality, log });
        log({ event: "assistant_local_inference_configured", state: generation.snapshot().state });
      } catch {
        log({ event: "assistant_llm_disabled", reason: "perfil_local_no_disponible" });
      }
    }
    const service = new AssistantService({ catalogs, repositories, feedback, evaluation, integrated: portal,
      provider, decisionLimits, inferenceProvider, domain, log });
    let artifacts;
    if (trial) {
      const documentFonts = await loadDocumentFonts();
      service.skillConsumer = new SkillConsumer({ log, documentFonts });
      service.skillConversation = new SkillConversation();
      service.skillTrialBuild = await trialBuildFingerprint(documentFonts);
      artifacts = new ArtifactStore(artifactSettings(llmEnv));
      artifactTimer = setInterval(() => {
        artifacts.prune();
        service.skillConversation.prune();
      }, 30000).unref();
    }
    const transcription = trial && !portal ? configuredLocalTranscription(llmEnv, slot) : undefined;
    const synthesis = synthesisDirectory
      ? new LocalSynthesisAdapter({ engine: new PiperEngine(synthesisDirectory), slot }) : undefined;
    return { catalogs, versions, feedback, close, evaluation, portal, repositories, service, artifacts, transcription, synthesis, generation };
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
