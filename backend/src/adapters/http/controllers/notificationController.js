export function makeNotificationController({ notificationService, pushService = null }) {
  return {
    async listMine(req, res, next) {
      try {
        const rawLimit = Number(req.query?.limit);
        const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 50) : 20;
        const result = await notificationService.getMyNotifications(req.session?.userId, limit);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async markRead(req, res, next) {
      try {
        const result = await notificationService.markAsRead(req.session?.userId, req.params.id);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async markAllRead(req, res, next) {
      try {
        const result = await notificationService.markAllAsRead(req.session?.userId);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async getPushPublicKey(req, res) {
      const enabled = Boolean(pushService?.isEnabled?.());
      res.json({
        enabled,
        publicKey: enabled ? pushService.getPublicKey() : null,
      });
    },

    async subscribePush(req, res, next) {
      try {
        const userId = req.session?.userId;
        const subscription = req.body?.subscription || req.body;
        const result = await pushService.saveSubscription(
          userId,
          subscription,
          req.headers["user-agent"] || null
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async unsubscribePush(req, res, next) {
      try {
        const userId = req.session?.userId;
        const result = await pushService.removeSubscription(userId, req.body?.endpoint);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async testPush(req, res, next) {
      try {
        const userId = req.session?.userId;
        const enabled = Boolean(pushService?.isEnabled?.());
        if (!enabled) {
          return res.json({ enabled: false, sent: 0, removed: 0, subscriptionCount: 0 });
        }
        const result = await pushService.sendToUser(userId, {
          title: "Red Alumni · Aviso de prueba",
          body: "Las notificaciones push en este dispositivo están funcionando correctamente.",
          url: "/",
          tag: "push-test",
        });
        res.json({ enabled: true, ...result });
      } catch (err) {
        next(err);
      }
    },
  };
}
