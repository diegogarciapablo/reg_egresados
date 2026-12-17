import * as webpush from "web-push";
import { env } from "../../config/env.js";
import { AppError } from "../errors/AppError.js";

function normalizeSubscription(raw) {
  if (!raw || typeof raw !== "object") {
    throw new AppError("Suscripción push inválida.", 400);
  }
  const endpoint = typeof raw.endpoint === "string" ? raw.endpoint.trim() : "";
  const p256dh = typeof raw.keys?.p256dh === "string" ? raw.keys.p256dh.trim() : "";
  const auth = typeof raw.keys?.auth === "string" ? raw.keys.auth.trim() : "";

  if (!endpoint || endpoint.length > 2048 || !/^https:\/\/.+/.test(endpoint)) {
    throw new AppError("El endpoint de notificación push no es válido.", 400);
  }
  if (!p256dh || p256dh.length > 512 || !auth || auth.length > 256) {
    throw new AppError("Las claves de cifrado de la suscripción push son obligatorias.", 400);
  }
  return { endpoint, p256dh, auth };
}

export function makePushService({ pool, config = env.webPush, transport = webpush } = {}) {
  const publicKey = (config?.publicKey || "").trim();
  const privateKey = (config?.privateKey || "").trim();
  const subject = (config?.subject || "mailto:informatica@uajms.edu.bo").trim();
  let enabled = false;

  if (publicKey && privateKey) {
    try {
      transport.setVapidDetails(subject, publicKey, privateKey);
      enabled = true;
    } catch (err) {
      console.error("[WebPush] Claves VAPID inválidas; el envío push permanecerá desactivado:", err.message);
      enabled = false;
    }
  }

  return {
    isEnabled() {
      return enabled;
    },

    getPublicKey() {
      return enabled ? publicKey : null;
    },

    async saveSubscription(userId, rawSubscription, userAgent = null) {
      if (!enabled) {
        return { saved: false, enabled: false };
      }
      const { endpoint, p256dh, auth } = normalizeSubscription(rawSubscription);
      const ua = typeof userAgent === "string" ? userAgent.slice(0, 300) : null;
      await pool.query(
        `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, last_used_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (endpoint) DO UPDATE
           SET user_id = EXCLUDED.user_id,
               p256dh = EXCLUDED.p256dh,
               auth = EXCLUDED.auth,
               user_agent = EXCLUDED.user_agent,
               last_used_at = NOW()`,
        [userId, endpoint, p256dh, auth, ua]
      );
      return { saved: true, enabled: true };
    },

    async removeSubscription(userId, endpoint) {
      const cleanEndpoint = typeof endpoint === "string" ? endpoint.trim() : "";
      if (!cleanEndpoint) {
        throw new AppError("Endpoint de suscripción requerido.", 400);
      }
      await pool.query(
        `DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
        [userId, cleanEndpoint]
      );
      return { removed: true };
    },

    async sendToUser(userId, { notificationId = null, title, body = "", url = "/", tag = null } = {}) {
      if (!enabled || !userId) return { sent: 0, removed: 0, subscriptionCount: 0 };

      let subscriptions = [];
      try {
        const { rows } = await pool.query(
          `SELECT id, endpoint, p256dh, auth
           FROM push_subscriptions
           WHERE user_id = $1`,
          [userId]
        );
        subscriptions = rows;
      } catch (err) {
        // Si la tabla todavía no existe en un entorno parcial, no bloqueamos el flujo principal.
        if (err?.code !== "42P01") {
          console.error("[WebPush] Error al consultar suscripciones:", err.message);
        }
        return { sent: 0, removed: 0, subscriptionCount: 0 };
      }

      if (!subscriptions.length) return { sent: 0, removed: 0, subscriptionCount: 0 };

      const payload = JSON.stringify({
        notificationId: notificationId || null,
        title: String(title || "Red Alumni · UAJMS").slice(0, 120),
        body: String(body || "").slice(0, 360),
        url: typeof url === "string" && url.startsWith("/") ? url : "/",
        tag: tag || (notificationId ? `notif-${notificationId}` : "alumni-general"),
      });

      let sent = 0;
      let removed = 0;
      let lastError = null;
      await Promise.all(
        subscriptions.map(async (sub) => {
          try {
            await transport.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload,
              { TTL: 86400 }
            );
            sent += 1;
            await pool.query(`UPDATE push_subscriptions SET last_used_at = NOW() WHERE id = $1`, [sub.id]).catch(() => {});
          } catch (err) {
            const status = err?.statusCode || 0;
            const detail = String(err?.body || err?.message || "error").slice(0, 140);
            lastError = status ? `HTTP ${status}: ${detail}` : detail;
            if (status === 404 || status === 410) {
              removed += 1;
              console.warn("[WebPush] Suscripción expirada eliminada:", status, sub.endpoint.slice(0, 65));
              await pool.query(`DELETE FROM push_subscriptions WHERE id = $1`, [sub.id]).catch(() => {});
            } else {
              console.error("[WebPush] Falló el envío a una suscripción:", status || "", detail);
            }
          }
        })
      );

      return { sent, removed, subscriptionCount: subscriptions.length, lastError };
    },
  };
}
