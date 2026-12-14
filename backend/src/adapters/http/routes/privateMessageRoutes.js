import express, { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { AppError } from "../../../shared/errors/AppError.js";
import { requireAuth } from "../middleware/auth.js";
import { privatePortalRequest } from "../middleware/privatePortalRequest.js";

const threadId = z.uuid();
const sequence = z.number().int().min(0).max(2147483647);
const cursor = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(sequence);
const messagePage = z.strictObject({ after: cursor.optional(), before: cursor.optional() })
  .refine(({ after, before }) => after === undefined || before === undefined);
const inboxPage = z.strictObject({ updatedAt: z.iso.datetime(), id: threadId }).partial()
  .refine(({ updatedAt, id }) => Boolean(updatedAt) === Boolean(id));
const recipient = z.strictObject({ graduateId: z.uuid() });
const newMessage = z.strictObject({ clientId: z.uuid(), body: z.string().trim().min(1).max(2000)
  .refine((body) => !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(body)) });
const readMarker = z.strictObject({ through: sequence });

function validated(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new AppError("Datos de mensajería no válidos.");
  return parsed.data;
}

function limit(max) {
  return rateLimit({
    windowMs: 60_000, max, standardHeaders: true, legacyHeaders: false,
    keyGenerator: (req) => req.user.id,
    message: { error: "Demasiadas solicitudes de mensajería. Intenta nuevamente en un momento." },
  });
}

export function privateMessageRoutes(repository) {
  const router = Router();
  router.use(privatePortalRequest, requireAuth, limit(90));
  const readJson = express.json({ limit: "12kb" });
  router.use((req, res, next) => {
    if (req.method !== "POST") return next();
    if (req.method === "POST" && !req.is("application/json")) {
      return next(new AppError("La solicitud debe usar JSON.", 415));
    }
    return readJson(req, res, (error) => {
      return next(error ? new AppError("Solicitud de mensajería inválida o demasiado grande.", error.status === 413 ? 413 : 400) : undefined);
    });
  });
  const respond = (action) => async (req, res, next) => {
    try {
      const result = await action(req, req.user.id);
      return result === undefined ? res.sendStatus(204) : res.json(result);
    } catch (error) {
      return next(error);
    }
  };

  router.get("/", respond((req, actor) => repository.list(actor, validated(inboxPage, req.query))));
  router.post("/conversaciones", limit(12), respond((req, actor) =>
    repository.open(actor, validated(recipient, req.body).graduateId)));
  router.get("/conversaciones/:id", respond((req, actor) =>
    repository.messages(actor, validated(threadId, req.params.id), validated(messagePage, req.query))));
  router.post("/conversaciones/:id", limit(24), respond((req, actor) =>
    repository.send(actor, validated(threadId, req.params.id), validated(newMessage, req.body))));
  router.post("/conversaciones/:id/leido", respond((req, actor) =>
    repository.markRead(actor, validated(threadId, req.params.id), validated(readMarker, req.body).through)));
  return router;
}
