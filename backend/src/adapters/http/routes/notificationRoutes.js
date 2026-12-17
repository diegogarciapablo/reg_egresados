import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

export function notificationRoutes(notificationController) {
  const router = Router();

  // Clave pública VAPID accesible para preparar la suscripción PWA antes/después de iniciar sesión
  router.get("/push/public-key", notificationController.getPushPublicKey);

  router.use(requireAuth);

  router.get("/", notificationController.listMine);
  router.patch("/:id/read", notificationController.markRead);
  router.post("/read-all", notificationController.markAllRead);
  router.post("/push/subscribe", notificationController.subscribePush);
  router.post("/push/unsubscribe", notificationController.unsubscribePush);
  router.post("/push/test", notificationController.testPush);

  return router;
}
