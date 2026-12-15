import { ActionStore } from "../../adapters/persistence/postgres/assistant/ActionStore.js";
import { assistantPool, assertRestrictedRole } from "../../adapters/persistence/postgres/assistant/roles.js";
import { portalAssistantEnvironment } from "./portalConfig.js";
import { createAssistantRuntime } from "./runtime.js";
import { openAssistantStudio } from "./studioRuntime.js";

const editorialCapabilities = ["consultar", "editar", "aprobar", "publicar", "evaluar", "configurar", "auditar"];

export function isPortalStudioEnabled(env) {
  if (env.FAROL_STUDIO_ENABLED === "true") return true;
  if (env.FAROL_STUDIO_ENABLED === "false") return false;
  return env.NODE_ENV !== "production";
}

function studioCapabilities(env, studioEnabled) {
  if (!studioEnabled) return new Map();
  const id = (env.FAROL_STUDIO_ADMIN ?? "").trim().toLowerCase();
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    throw new Error("FAROL_STUDIO_ADMIN debe identificar al administrador responsable de Assistant Studio.");
  }
  return new Map([[id, new Set(editorialCapabilities)]]);
}

export async function openPortalAssistant(env, log = () => {}) {
  const { host, port, passwords, studio, key } = portalAssistantEnvironment(env);
  const studioEnabled = isPortalStudioEnabled(env);
  const capabilities = studioCapabilities(env, studioEnabled);
  const actionsPool = assistantPool({ host, port, user: "ai_actions", password: passwords.ai_actions, max: 4, portal: true });
  let runtime;
  try {
    await assertRestrictedRole(actionsPool, "ai_actions",
      ["confirmations", "events", "budget", "minute_budget", "workflow_runs", "institutional_drafts", "budget_outcomes", "farol_sessions"]
        .map(table => "assistant_actions." + table), ["assistant_actions"], true);
    runtime = await createAssistantRuntime({
      host, port, passwords, portal: true, log,
      llmEnv: { ASSISTANT_LLM_ENABLED: "true", ASSISTANT_LLM_PROVIDER: "simulado" },
    });
    const actionStore = new ActionStore(actionsPool);
    runtime.actionStore = actionStore;
    runtime.key = key;
    runtime.service.portal = true;
    await openAssistantStudio(runtime, { ...studio, ASSISTANT_PGHOST: host, ASSISTANT_PGPORT: port }, capabilities, "simulado",
      { uiEnabled: studioEnabled });
    await actionStore.expire();
    const timer = setInterval(() => actionStore.expire().catch(() => log({ event: "assistant_expiry_unavailable" })), 60_000).unref();
    const close = runtime.close;
    runtime.close = () => {
      clearInterval(timer);
      return Promise.all([close(), actionsPool.end()]);
    };
    return runtime;
  } catch (error) {
    await Promise.allSettled([runtime?.close(), actionsPool.end()]);
    throw error;
  }
}
