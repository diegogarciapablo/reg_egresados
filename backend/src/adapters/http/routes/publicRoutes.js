import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { privatePortalRequest } from "../middleware/privatePortalRequest.js";
import {
  validateBody,
  validateQuery,
  directoryQuerySchema,
  recommendationSchema,
  postgraduateQuerySchema,
} from "../../../shared/validation/schemas.js";

export function publicRoutes({ directoryController, recommendationController, postgraduateController }) {
  const router = Router();

  router.get("/health", directoryController.health);
  router.get("/graduates", validateQuery(directoryQuerySchema), directoryController.list);
  router.get("/graduates/photo/:graduateId", directoryController.getPhoto);
  router.get("/graduates/certificates/:graduateId/:filename", directoryController.getCertificateFile);
  router.get("/graduates/:registrationCode/cv", privatePortalRequest, requireAuth, directoryController.getCvProfile);
  router.get("/graduates/:registrationCode", (req, res, next) => {
    return req.user ? privatePortalRequest(req, res, next) : next();
  }, directoryController.getByCode);
  router.get("/catalogs/technologies", directoryController.listTechnologies);
  router.get("/catalogs/soft-skills", directoryController.listSoftSkills);
  router.get("/catalogs/languages", directoryController.listLanguages);
  router.post(
    "/graduates/:id/recommendations",
    validateBody(recommendationSchema),
    recommendationController.create
  );

  // --- Módulo de Posgrados (Público) ---
  if (postgraduateController) {
    router.get("/posgrados", validateQuery(postgraduateQuerySchema), postgraduateController.list);
    router.get("/posgrados/images/:filename", postgraduateController.serveImage);
    router.get("/posgrados/:slugOrId", postgraduateController.getBySlug);
  }

  return router;
}
