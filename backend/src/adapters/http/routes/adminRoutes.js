import { Router } from "express";
import multer from "multer";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { AppError } from "../../../shared/errors/AppError.js";
import {
  validateBody,
  moderateRecommendationSchema,
  visibilitySchema,
  postgraduateProgramSchema,
} from "../../../shared/validation/schemas.js";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const parsePostgraduateImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!allowedImageTypes.has(file.mimetype)) {
      return callback(new AppError("La imagen debe ser JPEG, PNG o WebP."));
    }
    callback(null, true);
  },
});

function uploadPostgraduateImage(req, res, next) {
  parsePostgraduateImage.single("image")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError("La imagen no puede superar los 8 MB."));
    }
    if (error instanceof multer.MulterError) {
      return next(new AppError("Solo se permite subir una imagen por solicitud."));
    }
    next(error);
  });
}

export function adminRoutes(adminController, profileController, postgraduateController = null) {
  const router = Router();

  router.use(requireAuth, requireAdmin);

  router.get("/entities", adminController.listEntityDefinitions);
  router.get("/entities/:entity", adminController.listEntityRows);
  router.post("/entities/:entity", adminController.createEntity);
  router.patch("/entities/:entity/:id/active", adminController.setEntityActive);
  router.patch("/entities/:entity/:id", adminController.updateEntity);
  router.get("/graduates", adminController.listGraduates);
  router.patch("/recommendations/:id", validateBody(moderateRecommendationSchema), adminController.moderateRecommendation);
  router.patch("/graduates/:id/status", validateBody(visibilitySchema), adminController.updateGraduateStatus);
  router.post("/graduates/:id/moderate", profileController.moderateGraduate);

  // --- Módulo de Posgrados (Admin) ---
  if (postgraduateController) {
    router.post("/posgrados", validateBody(postgraduateProgramSchema), postgraduateController.create);
    router.put("/posgrados/:id", validateBody(postgraduateProgramSchema.partial()), postgraduateController.update);
    router.post("/posgrados/:id/images", uploadPostgraduateImage, postgraduateController.uploadImage);
    router.delete("/posgrados/images/:imageId", postgraduateController.deleteImage);
    router.post("/posgrados/:id/notify", postgraduateController.notify);
  }

  return router;
}
