import { ForbiddenError } from "../../../shared/errors/AppError.js";

export async function assertFarolActor(client, actorId, role, isCurrent) {
  const { rowCount } = await client.query(`
    SELECT id FROM users WHERE current_database()='red_alumni_ai_ui'
      AND id=$1 AND role=$2 AND is_active FOR SHARE`, [actorId, role]);
  if (!rowCount || !isCurrent()) throw new ForbiddenError("La sesión o el permiso cambiaron.");
}
