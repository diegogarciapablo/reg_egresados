import { ForbiddenError } from "../../../shared/errors/AppError.js";

export const portalSessionDigest = Symbol("portal session digest");

export async function assertFarolActor(client, actorId, role, isCurrent) {
  const digest = isCurrent[portalSessionDigest];
  const { rowCount } = digest
    ? await client.query(`
      SELECT u.id FROM users u JOIN portal_sessions s ON s.user_id=u.id
      WHERE u.id=$1 AND u.role=$2 AND u.is_active AND s.token_hash=$3
        AND s.expires_at>clock_timestamp()
      FOR SHARE OF u,s`, [actorId, role, digest])
    : await client.query(`
      SELECT id FROM users WHERE current_database()='red_alumni_ai_ui'
        AND id=$1 AND role=$2 AND is_active FOR SHARE`, [actorId, role]);
  if (!rowCount || !isCurrent()) throw new ForbiddenError("La sesión o el permiso cambiaron.");
}
