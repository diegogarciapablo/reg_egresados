import { createHmac } from "node:crypto";
import { scopes } from "./policy.js";
import { corpusRole } from "../../adapters/persistence/postgres/assistant/roles.js";

export const assistantMigrations = [
  "020_assistant_lexical", "021_assistant_llm_budget", "022_assistant_studio", "023_assistant_actions",
  "024_assistant_specialists", "025_assistant_workflows", "026_assistant_budget_metrics",
  "027_assistant_working_memory", "028_assistant_visual_fixture",
];

export const assistantRoles = [...scopes.flatMap(scope => ["ingest", "eval", "read"].map(kind => corpusRole(kind, scope))),
  "ai_events", "ai_evaluator", "ai_llm_budget", "ai_studio", "ai_studio_signal", "ai_actions",
  ...scopes.map(scope => "ai_catalog_" + scope)];

export function portalAssistantEnvironment(env) {
  const secret = env.FAROL_SECRET;
  if (!secret || secret.length < 32 || /^(?:cambia|reemplaza)/i.test(secret)) {
    throw new Error("FAROL_SECRET debe ser aleatorio y contener al menos 32 caracteres.");
  }
  const derive = label => createHmac("sha256", secret).update("red-alumni-portal:" + label).digest("base64url");
  const passwords = Object.fromEntries(assistantRoles.map(role => [role, derive(role)]));
  return {
    host: env.DB_HOST ?? "127.0.0.1",
    port: Number(env.DB_PORT ?? 5432),
    key: derive("session-binding"),
    passwords,
    studio: Object.fromEntries(assistantRoles.map(role => ["ASSISTANT_" + role.toUpperCase() + "_PASSWORD", passwords[role]])),
  };
}
