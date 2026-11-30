import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

export function communityHelpRoutes(controller) {
  const router = Router();

  // Consultas comunitarias (Q&A permanente)
  router.get("/requests", controller.listRequests);
  router.get("/requests/:id", controller.getRequest);
  router.post("/requests", requireAuth, controller.createRequest);

  // Respuestas e interacción interna en la plataforma
  router.post("/requests/:id/answers", requireAuth, controller.createAnswer);
  router.patch("/requests/:id/answers/:answerId/accept", requireAuth, controller.acceptAnswer);

  return router;
}
