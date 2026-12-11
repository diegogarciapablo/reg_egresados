import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { alumniActionScope, PermissionGuard, sessionPrincipal } from "../../../application/assistant/policy.js";
import { statisticsDestination } from "../../../application/assistant/integratedCapabilities.js";
import { listWebTours } from "../../../application/assistant/webTours.js";

const publicViews = {
  portada: ["portada", "Red Alumni"],
  directorio: ["directorio", "Directorio", "¿Cómo busco a un graduado?", "¿Cómo abro un perfil público?"],
  perfil: ["directorio", "Perfil público", "¿Cómo consulto un perfil público?"],
  cuenta: ["cuenta", "Acceso y registro", "¿Cómo me registro?", "¿Cómo recupero mi contraseña?"],
  login: ["inicio-sesion", "Iniciar sesión", "¿Cómo inicio sesión?", "¿Cómo recupero mi contraseña?"],
  posgrados: ["posgrados", "Posgrados", "¿Dónde encuentro los programas de posgrado?"],
  comunidad: ["comunidad", "Comunidad Alumni", "¿Dónde encuentro el foro?", "¿Cómo envío una sugerencia?"],
  radiografia: ["radiografia", "Radiografía Laboral", "¿Qué muestra Radiografía Laboral?"],
  verificacion: ["verificacion", "Verificar certificado", "¿Cómo verifico mi certificado?"],
};
const publicPrompts = ["¿Cómo me registro?", "¿Dónde está el Directorio de graduados?",
  "¿Cómo verifico mi certificado?", "¿Qué puedo hacer en Red Alumni?"];
const graduateViews = {
  ficha: ["ficha", "Mi ficha", "¿Cómo completo Mi ficha?", "¿Cómo agrego una experiencia laboral?",
    "¿Cómo registro mi formación académica?", "¿Cómo exporto mi CV en PDF?"],
  cartas: ["cartas", "Cartas de presentación", "¿Cómo preparo una carta de presentación?", "¿Cómo exporto mi CV en PDF?"],
  comunidad: ["comunidad", "Comunidad Alumni", "¿Cómo publico una consulta técnica?",
    "¿Cómo marco una respuesta como solución?", "¿Dónde veo mis notificaciones?"],
};
const adminViews = {
  gestion: ["gestion", "Gestión", "¿Cómo me oriento en Gestión?", "¿Cómo gestiono las fichas pendientes?"],
  users: ["usuarios", "Usuarios", "¿Cómo reviso los roles de usuario?"],
  graduates: ["perfiles", "Graduados", "¿Cómo reviso una ficha pendiente?", "¿Cómo edito un perfil de graduado?"],
  technologies: ["catalogos", "Tecnologías", "¿Cómo agrego una tecnología nueva?"],
  soft_skills: ["catalogos", "Habilidades personales", "¿Cómo gestiono las habilidades personales?"],
  projects: ["registros", "Proyectos", "¿Cómo reviso un proyecto de graduado?"],
  experiences: ["registros", "Experiencias", "¿Cómo reviso una experiencia laboral?"],
  certificates: ["registros", "Adjuntos de formación", "¿Cómo gestiono los adjuntos de formación?"],
  cover_letters: ["registros", "Cartas de presentación", "¿Cómo reviso las cartas de presentación?"],
  recommendations: ["comentarios", "Comentarios", "¿Cómo modero los comentarios?"],
  notifications: ["notificaciones", "Notificaciones", "¿Dónde reviso las notificaciones?"],
  audit_logs: ["auditoria", "Auditoría", "¿Qué se registra en la auditoría?"],
  posgrados: ["posgrados", "Gestión de posgrados", "¿Cómo creo un programa de posgrado?", "¿Cómo aviso de un programa de posgrado?"],
  comunidad: ["comunidad", "Gestión de Comunidad", "¿Cómo clasifico una sugerencia del buzón?", "¿Cómo promuevo una propuesta?"],
  banners: ["banners", "Banner Studio", "¿Cómo creo un banner paso a paso?", "¿Cómo agrego una capa al banner?",
    "¿Cómo ajusto el encuadre para móvil?", "¿Cómo publico un banner?"],
  "certificate-studio": ["certificados-studio", "Certificate Studio Pro", "¿Cómo creo una plantilla paso a paso?",
    "¿Qué son los campos dinámicos?", "¿Cómo importo participantes desde Excel paso a paso?", "¿Cómo consulto la verificación en el historial?"],
  "assistant-studio": ["gestion", "Assistant Studio", "¿Cómo se revisa una propuesta de aprendizaje?"],
};

function findView(page, principal) {
  const [area, view, extra] = page.split(":");
  if (extra !== undefined) return null;
  if (area === "admin" && Object.hasOwn(adminViews, view)) return ["admin", adminViews[view]];
  if (area === "graduado" && Object.hasOwn(graduateViews, view)) return ["graduados", graduateViews[view]];
  if (area !== "publico" || !Object.hasOwn(publicViews, view)) return null;
  if (view === "comunidad" && principal?.role === "graduate") return ["graduados", graduateViews.comunidad];
  return ["publico", publicViews[view]];
}

export function createAssistantWeb({ sessionMaxAge = 20 * 60 * 1000, upstreamSession = false, integrated = false,
  key = randomBytes(32), registry, restoredSessions = [] } = {}) {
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
    const nonce = req.session?.assistantNonce;
    return principal && nonce && (upstreamSession || current(nonce, principal.id, req.session.assistantExpiry))
      ? createHmac("sha256", key).update(JSON.stringify([
        principal.id, principal.role, req.session.assistantNonce,
      ])).digest("hex") : null;
  };
  return {
    sessionMaxAge,
    integrated,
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
      if (integrated && !req.session?.assistantNonce) return next();
      if (req.session?.userId && !current(req.session.assistantNonce, req.session.userId, req.session.assistantExpiry)) req.session = null;
      next();
    },
    actionSession(req) {
      const principal = sessionPrincipal(req);
      const nonce = req.session?.assistantNonce;
      const expires = req.session?.assistantExpiry;
      const binding = identity(req);
      return { principal: binding ? principal : null, binding, user: binding ? req.user : null,
        sessionDigest: binding && registry ? sessionKey(nonce) : null,
        isCurrent: () => Boolean(binding && (upstreamSession ? identity(req) === binding : current(nonce, principal.id, expires))) };
    },
    accepts(req, scope) {
      return scope === "publico" || (req.get("x-alumni-context") === identity(req) && Boolean(identity(req)));
    },
    context(req, runtime, page) {
      const principal = sessionPrincipal(req);
      const found = findView(page, principal);
      if (!found) return null;
      const [scope, [viewModule, titulo, ...prompts]] = found;
      const modulo = !integrated && viewModule === "inicio-sesion" ? "cuenta" : viewModule;
      guard.authorize(scope, principal);
      if (integrated && !alumniActionScope(scope, principal)) return null;
      const catalog = runtime.catalogs.forScope(scope);
      const identityToken = identity(req);
      const preference = catalog.preferences;
      const destinations = [...catalog.navigation.routes.values()];
      if (integrated && scope === "admin") {
        const statistics = runtime.catalogs.forScope("publico").navigation.get(statisticsDestination);
        if (statistics) destinations.push(statistics);
      }
      const studio = scope === "admin" && Boolean(runtime.studio?.capabilities.get(principal?.id)?.has("consultar"));
      const studioConsulta = scope === "admin" && !studio && runtime.originalLocal && typeof runtime.studioReadOnlySummary === "function"
        ? runtime.studioReadOnlySummary() : null;
      return {
        ambito: scope, modulo, titulo, identidad: identityToken, expiracion: req.session?.assistantExpiry ?? null,
        entorno: integrated ? "integrado" : runtime.originalLocal ? "original-local" : "laboratorio",
        ...((integrated || runtime.service?.skillTrialBuild) && { farol: runtime.service.conversation.name }),
        evaluacionLocal: Boolean(runtime.evaluation),
        sugerencias: [...new Set([...(preference?.suggestions ?? []), ...prompts, ...(scope === "publico" ? publicPrompts : [])])].slice(0, 4),
        presentacion: preference ? { nombre: preference.name, bienvenida: preference.welcome,
          nivel: preference.level, formato: preference.detail, indisponible: preference.unavailable } : null,
        studio,
        ...(runtime.actions ? { acciones: true } : {}),
        ...(scope !== "publico" && identityToken && runtime.transcription?.engine ? { vozLocal: true } : {}),
        ...(studioConsulta ? { studioConsulta } : {}),
        destinos: destinations.filter(item => item.id !== "admin.asistente" || studio || Boolean(studioConsulta))
          .map(({ id, ruta }) => ({ id, ruta })),
        recorridos: catalog.tutorials ? listWebTours(catalog, scope, runtime.evaluation)
          .map(({ id, title, route }) => ({ id, title, route })) : [],
      };
    },
  };
}
