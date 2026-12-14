import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

export function voiceRoutes(controller, { suggestionLimiter } = {}) {
  const router = Router();

  // Buzón de opiniones y Pulso (El rate limiter anti-spam de 2 envíos diarios se aplica ÚNICAMENTE al POST)
  if (suggestionLimiter) {
    router.post("/suggestions", suggestionLimiter, controller.submitSuggestion);
  } else {
    router.post("/suggestions", controller.submitSuggestion);
  }
  router.get("/suggestions", requireAuth, requireAdmin, controller.listSuggestions);
  router.patch("/suggestions/:id", requireAuth, requireAdmin, controller.updateSuggestion);
  router.post("/suggestions/:id/reply", requireAuth, requireAdmin, controller.replyToSuggestion);
  router.get("/pulse", controller.getCareerPulse);

  // Propuestas de la comunidad
  router.get("/proposals", controller.listProposals);
  router.get("/proposals/:id", controller.getProposal);
  router.post("/proposals", requireAuth, requireAdmin, controller.createProposal);
  router.patch("/proposals/:id", requireAuth, requireAdmin, controller.updateProposal);
  router.post("/proposals/:id/vote", requireAuth, controller.voteProposal);

  // Radiografía laboral pasiva (KPIs agregados con k-anonimato)
  router.get("/radiography", controller.getRadiography);

  // Verificación de elegibilidad para participar (40% completitud y verificado)
  router.get("/my-eligibility", controller.getMyEligibility);

  return router;
}
