import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { PermissionGuard, sessionPrincipal } from "../../../application/assistant/policy.js";
import { listWebTours } from "../../../application/assistant/webTours.js";
import { portalScreen } from "../../../application/assistant/portalScreens.js";

const publicPrompts = ["¿Cómo me registro?", "¿Dónde está el Directorio de graduados?",
  "¿Cómo verifico mi certificado?", "¿Qué puedo hacer en Red Alumni?"];

export function createAssistantWeb({ sessionMaxAge = 20 * 60 * 1000,
  key = randomBytes(32), registry, restoredSessions = [], portalPool } = {}) {
  const guard = new PermissionGuard();
  const sessions = new Map(restoredSessions);
  const sessionKey = nonce => nonce && (registry ? createHmac("sha256", key).update("farol-session:" + nonce).digest("hex") : nonce);
  const current = (nonce, userId, expires) => {
    const session = sessions.get(sessionKey(nonce));
    const now = Date.now();
    return session?.userId === userId && session.expires > now && expires > now;
  };
  const identity = req => {
    const principal = sessionPrincipal(req);
    const portal = req.portalSession;
    if (portalPool) {
      return principal && portal?.userId === principal.id && portal.expiresAt > Date.now()
        ? createHmac("sha256", key).update(JSON.stringify([principal.id, principal.role, portal.digest])).digest("hex")
        : null;
    }
    const nonce = req.session?.assistantNonce;
    return principal && nonce && current(nonce, principal.id, req.session.assistantExpiry)
      ? createHmac("sha256", key).update(JSON.stringify([
        principal.id, principal.role, req.session.assistantNonce,
      ])).digest("hex") : null;
  };
  return {
    sessionMaxAge,
    startSession(req, userId) {
      for (const [nonce, session] of sessions) if (session.expires <= Date.now()) sessions.delete(nonce);
      const previous = sessionKey(req.session?.assistantNonce);
      const binding = identity(req);
      sessions.delete(previous);
      const assistantNonce = randomUUID();
      const assistantExpiry = Date.now() + sessionMaxAge;
      const digest = sessionKey(assistantNonce);
      const start = () => {
        sessions.set(digest, { userId, expires: assistantExpiry });
        req.session = { userId, assistantNonce, assistantExpiry };
      };
      return registry ? registry.changeSession(previous, { digest, userId, expires: assistantExpiry }, binding).then(start) : start();
    },
    endSession(req) {
      const nonce = sessionKey(req.session?.assistantNonce);
      const binding = identity(req);
      sessions.delete(nonce);
      req.session = null;
      return registry?.changeSession(nonce, null, binding);
    },
    checkExpiry(req, res, next) {
      if (req.session?.userId && !current(req.session.assistantNonce, req.session.userId, req.session.assistantExpiry)) req.session = null;
      next();
    },
    actionSession(req) {
      const principal = sessionPrincipal(req);
      const nonce = req.session?.assistantNonce;
      const expires = req.session?.assistantExpiry;
      const binding = identity(req);
      if (portalPool) {
        const portal = req.portalSession;
        return { principal: binding ? principal : null, binding, user: binding ? req.user : null,
          sessionDigest: binding ? portal.digest : null,
          portalSessionDigest: binding ? portal.digest : null,
          isCurrent: () => Boolean(binding && identity(req) === binding),
          isAuthorized: async () => Boolean(binding && (await portalPool.query(
            "SELECT 1 FROM portal_sessions WHERE token_hash=$1 AND user_id=$2 AND expires_at>clock_timestamp()",
            [portal.digest, principal.id],
          )).rowCount) };
      }
      return { principal: binding ? principal : null, binding, user: binding ? req.user : null,
        sessionDigest: binding && registry ? sessionKey(nonce) : null,
        isCurrent: () => Boolean(binding && current(nonce, principal.id, expires)) };
    },
    accepts(req, scope) {
      return scope === "publico" || (req.get("x-alumni-context") === identity(req) && Boolean(identity(req)));
    },
    context(req, runtime, page) {
      const principal = sessionPrincipal(req);
      const identityToken = identity(req);
      const role = identityToken ? principal?.role : undefined;
      const found = portalScreen(page, role, runtime.portal);
      if (!found) return null;
      const { scope, module: modulo, title: titulo, summary, questions, roleDestination } = found;
      guard.authorize(scope, principal);
      const catalog = runtime.catalogs.forScope(scope);
      const preference = catalog.preferences;
      const studio = scope === "admin" && runtime.studio?.uiEnabled !== false
        && Boolean(runtime.studio?.capabilities.get(principal?.id)?.has("consultar"));
      if (runtime.portal && (page === "admin:assistant-studio" || page.startsWith("admin:assistant-studio:")) && !studio) return null;
      const roleCatalog = role && { admin: "admin", graduate: "graduados" }[role];
      const destination = roleDestination && roleCatalog
        && runtime.catalogs.forScope(roleCatalog).navigation.get(roleDestination[0]);
      const quickLink = destination && { id: roleDestination[0], ruta: destination.ruta, titulo: roleDestination[1] };
      const routes = [...catalog.navigation.routes.values()].filter(item => item.id !== "admin.asistente" || studio);
      if (quickLink && !routes.some(item => item.id === quickLink.id)) routes.push(quickLink);
      const custom = preference?.suggestions ?? [];
      const prompts = runtime.portal ? [...questions, ...custom] : [...custom, ...questions];
      return {
        ambito: scope, modulo, titulo, identidad: identityToken, expiracion: req.portalSession?.expiresAt ?? req.session?.assistantExpiry ?? null,
        entorno: runtime.portal ? "integrado" : "laboratorio",
        ...(runtime.service?.skillTrialBuild && { farol: runtime.service.conversation.name }),
        evaluacionLocal: Boolean(runtime.evaluation),
        sugerencias: [...new Set([...prompts, ...(scope === "publico" ? publicPrompts : [])])].slice(0, quickLink ? 3 : 4),
        ...(runtime.portal ? { resumenPantalla: summary, ...(quickLink ? { accesoPantalla: quickLink } : {}) } : {}),
        presentacion: preference ? { nombre: preference.name, bienvenida: preference.welcome,
          nivel: preference.level, formato: preference.detail, indisponible: preference.unavailable } : null,
        studio,
        ...(runtime.actions ? { acciones: true } : {}),
        ...(runtime.portal ? { lecturaNavegador: true } : {}),
        ...(scope !== "publico" && identityToken && runtime.transcription?.engine ? { vozLocal: true } : {}),
        destinos: routes.map(({ id, ruta }) => ({ id, ruta })),
        recorridos: catalog.tutorials ? listWebTours(catalog, scope, runtime.evaluation)
          .map(({ id, title, route }) => ({ id, title, route })) : [],
      };
    },
  };
}
