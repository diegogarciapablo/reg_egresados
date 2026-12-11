import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

export async function loadDocumentFonts() {
  const base = new URL("../../../../../frontend/certificate-studio/fonts/", import.meta.url);
  return Object.fromEntries(await Promise.all(Object.entries({ regular: "NotoSans-Regular.ttf", bold: "NotoSans-Bold.ttf" })
    .map(async ([role, filename]) => [role, await readFile(new URL(filename, base))])));
}

export async function trialBuildFingerprint(documentFonts) {
  const paths = [
    "SkillConsumer.js", "strategyTypes.js", "foundations.js", "planning.js", "institutional.js", "trialPins.json",
    "localData.js", "localDocuments.js", "localReview.js", "localTable.js", "ArtifactStore.js", "publication.js", "publicationFixtures.js",
    "publicationFirstWave.js", "publicationThirdWave.js", "documentAnalysis.js", "seriesAnalysis.js", "productivity.js",
    "taskGraph.js", "contentSafety.js", "jsonValidation.js", "SkillConversation.js", "conversationRecipes.js",
    "../AssistantService.js", "../assistantDomain.js", "../alumniDomain.js", "../decisions.js", "../conversationIdentity.js",
    "../intentRouter.js", "../agentSkillFormat.js", "../registries.js", "../retrieval.js", "../runtime.js",
    "../agents/ActionEngine.js", "../agents/AgentOrchestrator.js", "../agents/workflows.js", "../agents/workflowSupervision.js", "../studioRuntime.js",
    "../llm/HybridProvider.js", "../llm/limits.js", "../llm/InferenceBudget.js", "../text.js", "../policy.js", "../studioRules.js",
    "../../../adapters/ai/LocalChatAdapter.js",
    "../../../adapters/ai/ManagedLocalEngine.js",
    "../../../adapters/http/routes/assistantRoutes.js",
    "../../../adapters/http/routes/assistantActionRoutes.js",
    "../../../adapters/http/assistantGateway.js",
    "../../../adapters/http/routes/assistantStudioRoutes.js",
    "../../../adapters/persistence/postgres/assistant/StudioStore.js",
    "../../../adapters/persistence/postgres/assistant/PgKnowledgeRepository.js",
    "../../../app.js", "../../../../scripts/assistantWebLab.js", "../../../../scripts/assistantLab.js",
  ];
  const hash = createHash("sha256");
  for (const file of paths) {
    hash.update(file + "\0");
    hash.update((await readFile(new URL(file, import.meta.url), "utf8")).replaceAll("\r\n", "\n"));
    hash.update("\0");
  }
  for (const [role, font] of Object.entries(documentFonts ?? await loadDocumentFonts())) {
    hash.update(role + "\0");
    hash.update(font);
    hash.update("\0");
  }
  return hash.digest("hex");
}
