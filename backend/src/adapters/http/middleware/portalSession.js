import { createHash, randomBytes } from "node:crypto";

export const PORTAL_SESSION_MAX_AGE = 24 * 60 * 60 * 1000;

function tokenHash(token) {
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token)
    ? createHash("sha256").update(token).digest("hex")
    : null;
}

export function createPortalSession(pool) {
  async function endSession(req) {
    const hash = tokenHash(req.session?.token);
    if (hash) await pool.query("DELETE FROM portal_sessions WHERE token_hash = $1", [hash]);
    req.session = null;
  }

  return {
    async startSession(req, userId) {
      await endSession(req);
      const token = randomBytes(32).toString("hex");
      await pool.query("DELETE FROM portal_sessions WHERE expires_at <= clock_timestamp()");
      await pool.query(`INSERT INTO portal_sessions(token_hash, user_id, expires_at)
        VALUES ($1, $2, clock_timestamp() + interval '24 hours')`, [tokenHash(token), userId]);
      req.session = { token };
    },
    endSession,
    async checkExpiry(req, res, next) {
      try {
        if (!req.session?.isPopulated) return next();
        const hash = tokenHash(req.session.token);
        // Automated inbox refreshes and read receipts do not constitute user activity.
        const passiveMessageRequest = (
          ["GET", "HEAD"].includes(req.method) && /^\/api\/mensajes(?:\/|$)/i.test(req.path)
        ) || (req.method === "POST" && /^\/api\/mensajes\/conversaciones\/[^/]+\/leido\/?$/i.test(req.path));
        const result = hash && await pool.query(passiveMessageRequest
          ? `SELECT user_id, expires_at FROM portal_sessions
             WHERE token_hash = $1 AND expires_at > clock_timestamp()`
          : `UPDATE portal_sessions SET expires_at = clock_timestamp() + interval '24 hours'
             WHERE token_hash = $1 AND expires_at > clock_timestamp()
             RETURNING user_id, expires_at`, [hash]);
        const session = result?.rows?.[0];
        if (session) {
          req.session.userId = session.user_id;
          req.session.expiresAt = session.expires_at.getTime();
          req.portalSession = { userId: session.user_id, digest: hash, expiresAt: session.expires_at.getTime() };
        } else {
          req.session = null;
        }
        return next();
      } catch (error) {
        return next(error);
      }
    },
  };
}
