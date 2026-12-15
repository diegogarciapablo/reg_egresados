import express, { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { PermissionGuard, sessionPrincipal } from "../../../application/assistant/policy.js";
import { getWebTour } from "../../../application/assistant/webTours.js";
import { assistantStudioRoutes } from "./assistantStudioRoutes.js";
import { assistantActionRoutes } from "./assistantActionRoutes.js";
import { AppError, ForbiddenError } from "../../../shared/errors/AppError.js";
import { audioLimits } from "../../../application/assistant/agents/transcription.js";
import { turnProgressStore } from "../../../application/assistant/progressEvents.js";
import { bannerTurnInput } from "../../../application/assistant/agents/BannerConversation.js";
import { certificateCsvLimit, certificateTurnInput } from "../../../application/assistant/agents/CertificateConversation.js";
import { profileSectionGuides } from "../../../application/assistant/intentRouter.js";
import { pagePattern, portalScreen } from "../../../application/assistant/portalScreens.js";
import { normalize } from "../../../application/assistant/text.js";
import { maxRasterBytes } from "../../../application/banner/rasterValidation.js";

const input = z.strictObject({
  consulta: z.string().trim().min(2).max(1500),
  seguimiento: z.uuid().optional(),
  recurso: z.string().regex(/^farol-ai-[a-f0-9-]{36}$/).optional(),
  tarea: z.strictObject({ id: z.guid(), revision: z.number().int().positive() }).optional(),
  pantalla: z.string().regex(pagePattern).optional(),
  modulo: z.string().regex(/^[a-z0-9][a-z0-9-]{0,60}$/).optional(),
  seccionFicha: z.enum(Object.keys(profileSectionGuides)).optional(),
  historial: z.array(z.string().trim().min(1).max(450)).max(3).optional(),
  habilidad: z.strictObject({ continuacion: z.uuid().optional(), datos: z.unknown().optional() }).optional(),
  banner: bannerTurnInput.optional(),
  certificados: certificateTurnInput.optional(),
  preferencias: z.strictObject({
    nivel: z.enum(["principiante", "directo"]).optional(),
    formato: z.enum(["breve", "detallado"]).optional(),
    dispositivo: z.enum(["movil", "escritorio"]).optional(),
  }).optional(),
});
const feedbackInput = z.strictObject({
  ticket: z.string().regex(/^[a-f0-9-]{36}\.[a-f0-9]{64}$/),
  valoracion: z.enum(["positiva", "negativa"]),
});
const skillTrialInput = z.strictObject({
  consulta: input.shape.consulta,
  modulo: input.shape.modulo,
  historial: input.shape.historial,
  datos: z.record(z.string().regex(/^(?:admin|publico|graduados)\.[a-z0-9-]{1,70}$/), z.json())
    .refine(value => Object.keys(value).length <= 6).optional(),
});
const localAddresses = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;

function localRequest(req, res, next) {
  const host = req.get("host");
  const origin = req.get("origin");
  if (!localAddresses.has(req.socket.remoteAddress) || !localHost.test(host ?? "")
      || req.get("forwarded") || req.get("x-forwarded-for") || req.get("x-forwarded-host") || req.get("x-real-ip")
      || (origin && origin !== "http://" + host && origin !== "https://" + host)) {
    return res.status(404).json({ error: "Ruta no encontrada" });
  }
  next();
}

function sameOriginRequest(req, res, next) {
  const origin = req.get("origin");
  const fetchSite = req.get("sec-fetch-site");
  if ((fetchSite && !["same-origin", "none"].includes(fetchSite)) ||
      (origin && origin !== req.protocol + "://" + req.get("host"))) {
    return res.status(403).json({ error: "El asistente requiere el mismo origen del portal." });
  }
  return next();
}

export function assistantRoutes(runtime, web = null, findUser) {
  const router = Router();
  const guard = new PermissionGuard();
  const json = express.json({ limit: "8kb" });
  let running = 0;
  const progress = turnProgressStore();

  const sessionStillAuthorized = async (owner, req) => {
    if (!findUser || !owner.isCurrent?.() || !owner.principal ||
        (owner.isAuthorized && !await owner.isAuthorized())) return false;
    const user = await findUser(owner.principal.id, req);
    return Boolean(user?.isActive && user.role === owner.principal.role && owner.isCurrent());
  };

  const requireScope = scope => (req, res, next) => {
    try {
      guard.authorize(scope, sessionPrincipal(req));
      if (web && !web.accepts(req, scope)) return res.status(409).json({ error: "La sesión del asistente cambió." });
      next();
    } catch (error) {
      res.status(error.statusCode ?? 403).json({ error: "Acceso al asistente denegado." });
    }
  };

  const limiter = max => rateLimit({
    windowMs: 60000, limit: max, standardHeaders: true, legacyHeaders: false,
    message: { error: "Alcanzaste el límite de solicitudes. Inténtalo más tarde." },
    keyGenerator: req => sessionPrincipal(req)?.id ?? req.socket.remoteAddress,
  });

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.use(runtime.portal ? sameOriginRequest : localRequest);
  if (web && runtime.synthesis) for (const [segment, scope] of [["admin", "admin"], ["graduado", "graduados"]]) {
    router.post("/" + segment + "/escuchar/:id", requireScope(scope), limiter(10), async (req, res) => {
      if (!z.uuid().safeParse(req.params.id).success) return res.sendStatus(404);
      if (req.get("transfer-encoding") || Number(req.get("content-length")) > 0) {
        return res.status(400).json({ error: "La lectura solo requiere el identificador de la respuesta." });
      }
      const owner = { ...web.actionSession(req), scope };
      const controller = new AbortController();
      res.once("close", () => { if (!res.writableEnded) controller.abort(); });
      try {
        if (!await sessionStillAuthorized(owner)) return res.status(403).json({ error: "La sesión del asistente cambió." });
        const wav = await runtime.synthesis.synthesize(req.params.id, owner, controller.signal);
        if (!await sessionStillAuthorized(owner)) return res.status(403).json({ error: "La sesión del asistente cambió." });
        return res.type("audio/wav").send(wav);
      } catch (error) {
        if (controller.signal.aborted) return;
        const messages = {
          respuesta_no_disponible: [404, "La lectura de esta respuesta caducó o no está disponible."],
          voz_ocupada: [429, "El motor local de voz está ocupado. Inténtalo en unos segundos."],
          voz_tiempo_agotado: [504, "La síntesis local tardó demasiado."],
        };
        const [status, message] = Object.hasOwn(messages, error?.code) ? messages[error.code]
          : [503, "El motor local de lectura no está disponible."];
        return res.status(status).json({ error: message });
      }
    });
  }
  if (web && !runtime.portal && runtime.transcription) for (const [segment, scope] of [["admin", "admin"], ["graduado", "graduados"]]) {
    router.post("/" + segment + "/transcribir", requireScope(scope), limiter(6), (req, res, next) => {
      if (!req.is("audio/wav") || ![undefined, "identity"].includes(req.get("content-encoding"))) {
        return res.status(415).json({ error: "Envía audio WAV PCM de 16 bits." });
      }
      next();
    }, express.raw({ type: "audio/wav", limit: audioLimits.maxBytes, inflate: false }), async (req, res) => {
      const owner = web.actionSession(req);
      const controller = new AbortController();
      res.once("close", () => { if (!res.writableEnded) controller.abort(); });
      try {
        if (!await sessionStillAuthorized(owner)) return res.status(403).json({ error: "La sesión del asistente cambió." });
        const transcript = await runtime.transcription.transcribe(req.body, { signal: controller.signal });
        if (!await sessionStillAuthorized(owner)) return res.status(403).json({ error: "La sesión del asistente cambió." });
        return res.json(transcript);
      } catch (error) {
        if (controller.signal.aborted) return;
        const details = {
          audio_invalido: [400, "El archivo WAV está incompleto o es inválido."],
          audio_demasiado_grande: [413, "El audio supera el tamaño permitido."],
          audio_formato_no_soportado: [415, "Envía audio WAV PCM de 16 bits."],
          audio_demasiado_corto: [400, "Graba al menos 0,3 segundos de audio."],
          audio_demasiado_largo: [400, "Graba hasta 20 segundos de audio."],
          audio_silencioso: [422, "No se detectó sonido suficiente. Acércate al micrófono e inténtalo otra vez."],
          voz_ocupada: [429, "El motor local de voz está ocupado. Inténtalo en unos segundos."],
          voz_tiempo_agotado: [504, "La transcripción local tardó demasiado."],
          voz_respuesta_invalida: [422, "El motor local no devolvió texto utilizable."],
        };
        const [status, message] = Object.hasOwn(details, error?.code) ? details[error.code] : [503, "El motor local de voz no está disponible."];
        return res.status(status).json({ error: message });
      }
    });
  }
  if (web && runtime.studio?.uiEnabled !== false && runtime.studio) router.use("/studio", limiter(100), assistantStudioRoutes(runtime.studio, web, sessionStillAuthorized));
  if (web && runtime.actions) router.use("/acciones", limiter(40), assistantActionRoutes(runtime, web, sessionStillAuthorized));
  const banners = web && runtime.actions?.bannerConversation;
  const certificates = web && runtime.actions?.certificateConversation;
  if (banners) {
    let uploads = 0;
    const reserve = (req, res, next) => {
      if (uploads >= 2) return res.status(429).json({ error: "Hay otras imágenes en validación." });
      uploads++;
      res.once("close", () => { uploads--; });
      next();
    };
    const reply = async (req, res, send) => {
      const owner = { ...web.actionSession(req), scope: "admin" };
      try {
        guard.authorize("admin", owner.principal);
        if (!await sessionStillAuthorized(owner, req)) throw new ForbiddenError("La sesión del asistente cambió.");
        return send(owner);
      } catch (error) {
        return res.status(error.statusCode ?? 503).json({ error: error instanceof AppError ? error.message : "Imagen no disponible." });
      }
    };
    router.post("/admin/banner-imagen/:id", requireScope("admin"), limiter(12), reserve,
      express.raw({ type: () => true, limit: maxRasterBytes, inflate: false }), (req, res) =>
        reply(req, res, owner => res.status(201).json(banners.attach(req.params.id, req.body, owner))));
    router.get("/admin/banner-imagen/:id/:image", limiter(60), (req, res) => reply(req, res, owner => {
      const image = banners.image(req.params.id, req.params.image, owner);
      res.set("X-Content-Type-Options", "nosniff");
      return res.type(image.mime).send(image.buffer);
    }));
  }
  if (certificates) {
    const certificateRequest = action => async (req, res, next) => {
      if (!z.uuid().safeParse(req.params.id).success) return res.sendStatus(404);
      const owner = { ...web.actionSession(req), scope: "admin" };
      // Use the same fresh role and session check for every read and before releasing results.
      owner.authorizeActor = async () => !res.destroyed && await sessionStillAuthorized(owner, req) && !res.destroyed;
      try {
        const result = await action(req, owner);
        if (!await owner.authorizeActor()) throw new ForbiddenError("La sesión del asistente cambió.");
        return res.json(result);
      } catch (error) {
        if (error instanceof AppError) return res.status(error.statusCode).json({ error: error.message });
        next(error);
      }
    };
    router.post("/admin/certificados/:id/archivo", requireScope("admin"), limiter(10), (req, res, next) => {
      if (!req.is("text/csv") || ![undefined, "identity"].includes(req.get("content-encoding"))) {
        return res.status(415).json({ error: "Adjunta un CSV en UTF-8." });
      }
      next();
    }, express.raw({ type: "text/csv", limit: certificateCsvLimit, inflate: false }),
    certificateRequest((req, owner) => certificates.attach(req.params.id, req.body, owner)));
    router.post("/admin/certificados/:id/confirmar", requireScope("admin"), limiter(20), json,
      certificateRequest((req, owner) => {
        const input = z.strictObject({ version: z.number().int().positive() }).safeParse(req.body);
        if (!input.success) throw new AppError("Revisa la versión actual del lote.");
        return certificates.confirm(req.params.id, input.data.version, owner);
      }));
    router.post("/admin/certificados/:id/recibir", requireScope("admin"), limiter(20),
      certificateRequest((req, owner) => certificates.claim(req.params.id, owner)));
  }
  if (web && runtime.artifacts) router.get("/admin/archivos/:id", requireScope("admin"), limiter(50), async (req, res) => {
    const token = z.uuid().safeParse(req.params.id);
    if (!token.success) return res.status(404).json({ error: "Archivo no disponible." });
    const owner = { ...web.actionSession(req), scope: "admin" };
    try {
      const entry = await runtime.artifacts.get(token.data, owner, async ({ id, fingerprint, publication, requirements }) => {
        const policy = runtime.studio?.publications;
        if (!policy || !await sessionStillAuthorized(owner)) return false;
        const permitted = requirements
          ? (await Promise.all(requirements.map(({ id, fingerprint }) => policy.allowed(owner.scope, id, fingerprint)))).every(Boolean)
          : await policy.allowed(owner.scope, id, publication) && await policy.fingerprints(owner.scope, id) === fingerprint;
        return permitted && await sessionStillAuthorized(owner);
      });
      if (!entry) return res.status(404).json({ error: "Archivo no disponible." });
      res.set("Content-Disposition", 'attachment; filename="' + entry.description.filename + '"');
      res.set("Content-Type", entry.description.mimeType + (entry.description.filename.endsWith(".csv") ? "; charset=utf-8" : ""));
      res.set("X-Content-Type-Options", "nosniff");
      return res.send(entry.buffer);
    } catch {
      return res.status(503).json({ error: "Descarga no disponible." });
    }
  });

  if (web) router.get("/contexto", limiter(80), async (req, res) => {
    const page = req.query.pantalla;
    if (typeof page !== "string" || !pagePattern.test(page)) {
      return res.status(400).json({ error: "Pantalla inválida." });
    }
    try {
      await runtime.studio?.refresh();
      const context = web.context(req, runtime, page);
      if (context?.vozLocal && !(await runtime.transcription.status()).available) delete context.vozLocal;
      if (context?.identidad && context.ambito !== "publico" && runtime.synthesis) context.lecturaLocal = true;
      if (context?.farol && context.identidad && context.ambito !== "publico" && findUser) context.progresoTurno = true;
      if (context?.ambito === "admin" && context.identidad && banners) context.bannerConversacional = true;
      if (context?.ambito === "admin" && context.identidad && certificates) context.certificadosConversacional = true;
      return context ? res.json(context) : res.status(404).json({ error: "Pantalla no disponible." });
    } catch (error) {
      return res.status(error.statusCode ?? 503).json({ error: "Asistente no disponible en esta pantalla." });
    }
  });

  const skillModes = [["publico", "publico", "evaluar-skills"], ["graduado", "graduados", "evaluar-skills"],
    ["admin", "admin", "evaluar-skills"], ["admin", "admin", "ejecutar-skill"]];
  for (const [segment, scope, endpoint] of skillModes) {
    if (web && runtime.service.skillConsumer) router.post("/" + segment + "/" + endpoint, requireScope(scope), limiter(25),
      scope === "admin" ? express.json({ limit: "65kb" }) : json,
      async (req, res) => {
        const parsed = skillTrialInput.safeParse(req.body);
        if (!parsed.success) return res.status(400).json({ error: "Caso de evaluación inválido." });
        if (running >= 4) return res.status(429).json({ error: "El asistente está ocupado." });
        running++;
        try {
          await runtime.studio?.refresh();
          const { consulta, modulo, historial, datos } = parsed.data;
          const policy = runtime.studio?.publications;
          const actionContext = { ...web.actionSession(req), scope };
          const execute = endpoint === "ejecutar-skill";
          if (execute && !policy) return res.status(404).json({ error: "Publicación local no disponible." });
          const artifactFingerprints = new Map();
          const catalog = runtime.catalogs.forScope(scope);
          const allowed = async (id, publication) => (!execute && scope === "publico" || await sessionStillAuthorized(actionContext))
            && (!policy || await policy.allowed(scope, id, publication));
          res.json(await runtime.service.evaluateSkills({ scope, principal: sessionPrincipal(req), query: consulta,
            screen: modulo, history: historial, data: datos, orchestrator: runtime.actions?.orchestrator,
            actionContext, publications: execute ? await policy.active(scope) : undefined,
            allowed: async (id, publication) => {
              if (!await allowed(id, publication)) return false;
              if (scope === "admin" && runtime.artifacts && catalog.skills.metadata(id)?.manageable && !artifactFingerprints.has(id)) {
                artifactFingerprints.set(id, await policy?.fingerprints(scope, id));
              }
              return true;
            },
            saveArtifact: runtime.artifacts && policy ? async (artifact, description, id, publication) => {
              const fingerprint = await policy.fingerprints(scope, id);
              if (!fingerprint || fingerprint !== artifactFingerprints.get(id) || !await allowed(id, publication)) return null;
              return runtime.artifacts.put(artifact, description, actionContext, { id, fingerprint, publication });
            } : undefined }));
        } catch {
          res.status(503).json({ error: "Evaluación de Skills indisponible." });
        } finally {
          running--;
        }
      });
  }
  for (const [segment, scope] of [["publico", "publico"], ["graduado", "graduados"], ["admin", "admin"]]) {
    if (web && scope !== "publico") router.get("/" + segment + "/progreso/:id", requireScope(scope), limiter(60), async (req, res, next) => {
      try {
        const id = z.uuid().safeParse(req.params.id);
        const owner = { ...web.actionSession(req), scope };
        if (!id.success || !owner.binding || !await sessionStillAuthorized(owner, req)) return res.sendStatus(404);
        const trace = progress.get(owner, id.data);
        return trace ? res.json(trace) : res.sendStatus(404);
      } catch (error) { next(error); }
    });
    if (web) router.get("/" + segment + "/recorridos/:id", requireScope(scope), limiter(40), async (req, res) => {
      try {
        await runtime.studio?.refresh();
        const tour = getWebTour(runtime.catalogs.forScope(scope), scope, req.params.id, runtime.evaluation);
        return tour ? res.json(tour) : res.status(404).json({ error: "Recorrido no disponible." });
      } catch { return res.status(503).json({ error: "No fue posible cargar el recorrido." }); }
    });
    if (web && runtime.studio) router.post("/" + segment + "/recorridos/:id/senal", requireScope(scope), limiter(12), json,
      async (req, res) => {
        const parsed = z.strictObject({ category: z.enum(["recorrido_incompleto", "ancla_faltante"]) }).safeParse(req.body);
        const base = runtime.catalogs.forScope(scope);
        const tour = getWebTour(base, scope, req.params.id, runtime.evaluation);
        if (!parsed.success || !tour) return res.sendStatus(400);
        try {
          await runtime.studio.signal(scope, tour.module, parsed.data.category);
          return res.sendStatus(204);
        } catch { return res.sendStatus(503); }
      });
    router.post("/" + segment, requireScope(scope), limiter(scope === "publico" ? 30 : 50), json,
      async (req, res) => {
        const parsed = input.safeParse(req.body);
        if (!parsed.success) return res.status(400).json({ error: "Consulta o contexto inválido." });
        if (running >= 4) return res.status(429).json({ error: "El asistente está ocupado. Inténtalo nuevamente." });
        running++;
        let trace;
        try {
          const actionContext = web && { ...web.actionSession(req), scope };
          const authorizeActor = actionContext && scope !== "publico"
            ? () => sessionStillAuthorized(actionContext, req) : undefined;
          const requireActor = async tool => {
            if (await authorizeActor()) return;
            await runtime.actions?.engine?.auditDenied(actionContext, "orchestrator", tool);
            throw new ForbiddenError("La sesión del asistente cambió.");
          };
          if (authorizeActor) await requireActor();
          await runtime.studio?.refresh();
          if (scope !== "publico" && parsed.data.seguimiento && actionContext?.binding) {
            trace = progress.begin(actionContext, parsed.data.seguimiento);
            if (!trace) return res.status(409).json({ error: "La consulta ya tiene un seguimiento activo." });
          }
          const policy = runtime.studio?.publications;
          const conversationEnabled = Boolean(actionContext && policy && runtime.service.skillConversation);
          const disconnect = conversationEnabled || runtime.service.metrics || runtime.actions ? new AbortController() : null;
          if (disconnect) res.once("close", () => { if (!res.writableEnded) disconnect.abort(); });
          const skill = parsed.data.habilidad;
          if (skill && (!conversationEnabled || scope === "publico")) return res.status(403).json({ error: "La ejecución no está disponible en este ámbito." });
          if (parsed.data.certificados && (!certificates || scope !== "admin")) throw new ForbiddenError("El lote requiere una sesión administrativa de Farol.");
          const { banner, certificados, consulta, pantalla } = parsed.data;
          const page = runtime.portal && pantalla
            ? portalScreen(pantalla, actionContext?.principal?.role) : null;
          if (runtime.portal && pantalla && (!page || page.scope !== scope
              || (pantalla === "admin:assistant-studio" && !runtime.studio?.capabilities.get(actionContext?.principal?.id)?.has("consultar")))) {
            throw new ForbiddenError("La pantalla no está disponible para esta sesión.");
          }
          const module = page?.module ?? parsed.data.modulo;
          if (scope === "admin" && banner?.id && certificados?.id && !banner.cancel && !certificados.cancel
              && /^(?:mejor )?(?:cancela(?:r)?|descarta(?:r)?)(?: eso)?$/.test(normalize(consulta))) {
            await requireActor();
            return res.json({ estado: "aclaracion", intencion: "aclarar", texto: "¿Quieres cancelar el borrador del banner o el lote de certificados?",
              fuentes: [], enlaces: [] });
          }
          if (certificates && scope === "admin" && !skill) {
            const answer = await certificates.turn(parsed.data.consulta, parsed.data.certificados ?? {},
              { ...actionContext, authorizeActor: async () => !disconnect.signal.aborted && await authorizeActor() && !disconnect.signal.aborted });
            if (answer) {
              await requireActor();
              return res.json(answer);
            }
          }
          if (parsed.data.banner && (!banners || scope !== "admin")) throw new ForbiddenError("El borrador de banner requiere una sesión administrativa de Farol.");
          if (parsed.data.banner && !skill) {
            const answer = await banners.turn(parsed.data.consulta, parsed.data.banner,
              { ...actionContext, authorizeActor, requestSignal: disconnect?.signal });
            if (answer) {
              await requireActor(answer.accion?.tool);
              return res.json(answer);
            }
          }
          const actionTurn = web && runtime.actions && !skill?.continuacion ? decisionBudget =>
            runtime.actions.orchestrator.plan(parsed.data.consulta, { ...actionContext,
              scope, resourceHint: parsed.data.recurso, module, decisionBudget, requestSignal: disconnect?.signal,
              onProgress: trace?.add, authorizeActor,
              taskId: parsed.data.tarea?.id, taskRevision: parsed.data.tarea?.revision }) : undefined;
          const { response } = await runtime.service.ask({
            scope, principal: sessionPrincipal(req), query: parsed.data.consulta,
            screen: module, page, history: parsed.data.historial,
            screenSection: scope === "graduados" && module === "ficha" ? parsed.data.seccionFicha : undefined,
            preferences: parsed.data.preferencias, clientIp: req.socket.remoteAddress,
            actionTurn, voice: Boolean(web && runtime.transcription), sessionBinding: actionContext?.binding,
            features: { banner: Boolean(scope === "admin" && banners && actionContext?.binding),
              certificates: Boolean(scope === "admin" && certificates && actionContext?.binding) },
            requestSignal: disconnect?.signal, onProgress: trace?.add,
            authorizeInference: authorizeActor,
            skillTurn: conversationEnabled ? { continuation: skill?.continuacion, data: skill?.datos, policy, actionContext,
              build: runtime.service.skillTrialBuild, authorizeActor,
              orchestrator: runtime.actions?.orchestrator, requestSignal: disconnect.signal,
              saveArtifact: (artifact, description, requirements) => runtime.artifacts?.put(artifact, description, actionContext,
                { requirements }) } : undefined,
          });
          if (disconnect?.signal.aborted && res.destroyed) return;
          if (authorizeActor) await requireActor(response.accion?.tool);
          const vozId = !response.workflow && !response.accion && actionContext
            ? runtime.synthesis?.remember(response.texto, actionContext) : undefined;
          return res.json(vozId ? { ...response, vozId } : response);
        } catch (error) {
          if (error instanceof ForbiddenError || (web && runtime.actions && error instanceof AppError)) {
            return res.status(error.statusCode).json({ error: error.message, details: { action: true } });
          }
          return res.status(503).json({ error: "La consulta no está disponible en este momento." });
        } finally {
          trace?.finish(res.writableEnded ? (res.statusCode < 400 ? "completada" : "error") : "cancelado");
          running--;
        }
      });
    if (runtime.feedback) router.post("/" + segment + "/valoracion", requireScope(scope), limiter(20), json,
      async (req, res) => {
        const parsed = feedbackInput.safeParse(req.body);
        if (!parsed.success) return res.status(400).json({ error: "Valoración inválida." });
        try {
          const saved = await runtime.feedback.rate(parsed.data.ticket, scope, sessionPrincipal(req), parsed.data.valoracion);
          return res.status(saved ? 201 : 404).json(saved ? { aceptada: true } : { error: "Valoración no disponible." });
        } catch {
          return res.status(503).json({ error: "La valoración no está disponible en este momento." });
        }
      });
  }
  router.use((error, req, res, next) => {
    const status = error.status === 413 ? 413 : 400;
    res.status(status).json({ error: status === 413 ? "La consulta supera el tamaño permitido." : "Cuerpo de consulta inválido." });
  });
  return router;
}
