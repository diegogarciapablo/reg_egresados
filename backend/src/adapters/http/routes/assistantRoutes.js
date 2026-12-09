import express, { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { PermissionGuard, sessionPrincipal } from "../../../application/assistant/policy.js";
import { getWebTour } from "../../../application/assistant/webTours.js";
import { assistantStudioRoutes } from "./assistantStudioRoutes.js";
import { assistantActionRoutes } from "./assistantActionRoutes.js";
import { AppError } from "../../../shared/errors/AppError.js";

const input = z.strictObject({
  consulta: z.string().trim().min(2).max(1500),
  recurso: z.string().regex(/^farol-ai-[a-f0-9-]{36}$/).optional(),
  tarea: z.strictObject({ id: z.guid(), revision: z.number().int().positive() }).optional(),
  modulo: z.string().regex(/^[a-z0-9][a-z0-9-]{0,60}$/).optional(),
  historial: z.array(z.string().trim().min(1).max(450)).max(3).optional(),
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

export function assistantRoutes(runtime, web = null) {
  const router = Router();
  const guard = new PermissionGuard();
  const json = express.json({ limit: "8kb" });
  let running = 0;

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
  router.use(localRequest);
  if (web && runtime.studio) router.use("/studio", limiter(100), assistantStudioRoutes(runtime.studio, web));
  if (web && runtime.actions) router.use("/acciones", limiter(40), assistantActionRoutes(runtime, web));

  if (web) router.get("/contexto", limiter(80), async (req, res) => {
    const page = req.query.pantalla;
    if (typeof page !== "string" || !/^[a-z0-9:_-]{3,60}$/.test(page)) {
      return res.status(400).json({ error: "Pantalla inválida." });
    }
    try {
      await runtime.studio?.refresh();
      const context = web.context(req, runtime, page);
      return context ? res.json(context) : res.status(404).json({ error: "Pantalla no disponible." });
    } catch (error) {
      return res.status(error.statusCode ?? 503).json({ error: "Asistente no disponible en esta pantalla." });
    }
  });

  for (const [segment, scope] of [["publico", "publico"], ["graduado", "graduados"], ["admin", "admin"]]) {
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
        const tour = base.tutorials.get(req.params.id, runtime.evaluation);
        if (!parsed.success || !tour || !getWebTour(base, scope, req.params.id, runtime.evaluation)) return res.sendStatus(400);
        try {
          await runtime.studio.signal(scope, tour.modulo, parsed.data.category);
          return res.sendStatus(204);
        } catch { return res.sendStatus(503); }
      });
    router.post("/" + segment, requireScope(scope), limiter(scope === "publico" ? 30 : 50), json,
      async (req, res) => {
        const parsed = input.safeParse(req.body);
        if (!parsed.success) return res.status(400).json({ error: "Consulta o contexto inválido." });
        if (running >= 4) return res.status(429).json({ error: "El asistente está ocupado. Inténtalo nuevamente." });
        running++;
        try {
          await runtime.studio?.refresh();
          if (web && runtime.actions) {
            const action = await runtime.actions.orchestrator.plan(parsed.data.consulta, { ...web.actionSession(req),
              scope, resourceHint: parsed.data.recurso, module: parsed.data.modulo,
              taskId: parsed.data.tarea?.id, taskRevision: parsed.data.tarea?.revision });
            if (action) return res.json(action);
          }
          const { response } = await runtime.service.ask({
            scope, principal: sessionPrincipal(req), query: parsed.data.consulta,
            screen: parsed.data.modulo, history: parsed.data.historial,
            preferences: parsed.data.preferencias, clientIp: req.socket.remoteAddress,
          });
          return res.json(response);
        } catch (error) {
          if (web && runtime.actions && error instanceof AppError) {
            return res.status(error.statusCode).json({ error: error.message, details: { action: true } });
          }
          return res.status(503).json({ error: "La consulta no está disponible en este momento." });
        } finally {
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
