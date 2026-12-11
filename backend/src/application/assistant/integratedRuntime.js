import { AssistantCatalogs } from "./registries.js";
import { AssistantService } from "./AssistantService.js";
import { FeedbackService } from "./FeedbackService.js";
import { decisionSettings } from "./decisions.js";
import { scopes } from "./policy.js";
import { defaultCorpusRoot } from "./runtime.js";
import { ActionStore } from "../../adapters/persistence/postgres/assistant/ActionStore.js";
import { PgKnowledgeRepository } from "../../adapters/persistence/postgres/assistant/PgKnowledgeRepository.js";

export async function openIntegratedAssistant(pool, frontendUrl, log = () => {}) {
  const { rows: [role] } = await pool.query(`SELECT rolname, rolsuper OR rolcreatedb OR rolcreaterole OR
    rolreplication OR rolbypassrls OR rolinherit AS elevated FROM pg_roles WHERE rolname=current_user`);
  if (role?.rolname !== "red_alumni_app" || role.elevated) {
    throw new Error("Farol integrado requiere el rol restringido provisionado por npm run migrate.");
  }
  const origin = new URL(frontendUrl).origin;
  const catalogs = new AssistantCatalogs(defaultCorpusRoot, log);
  await catalogs.reload();
  const repositories = new Map(scopes.map(scope => [scope, new PgKnowledgeRepository(pool, scope)]));
  await Promise.all([...repositories.values()].map(({ view }) => pool.query("SELECT id FROM " + view + " LIMIT 0")));
  await pool.query("SELECT id FROM assistant_actions.events LIMIT 0");
  const feedback = new FeedbackService(pool);
  const actionStore = new ActionStore(pool);
  const service = new AssistantService({ catalogs, repositories, feedback, decisionLimits: decisionSettings(), integrated: true, log });
  const timer = setInterval(() => actionStore.expire().catch(() => log({ event: "assistant_expiry_unavailable" })), 60_000).unref();
  return { catalogs, service, feedback, actionStore, evaluation: false, integrated: true, origin,
    close: () => clearInterval(timer) };
}
