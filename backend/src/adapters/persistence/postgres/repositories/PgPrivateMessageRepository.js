import { ConflictError, NotFoundError } from "../../../../shared/errors/AppError.js";

const inboxSize = 30;
const messagePageSize = 40;
const activeThreadWindowMs = 15_000;
const activeParticipants = `
  JOIN users a ON a.id = c.participant_a AND a.is_active
  JOIN users b ON b.id = c.participant_b AND b.is_active`;
const peerName = "COALESCE(NULLIF(concat_ws(' ', peer.first_name, peer.last_name), ''), 'Cuenta del portal')";
const peerProfile = (actor) => `
  LEFT JOIN graduates peer ON peer.user_id = CASE
    WHEN c.participant_a = ${actor} THEN c.participant_b ELSE c.participant_a END
    AND peer.is_active AND peer.moderation_status = 'approved' AND peer.visibility IN ('public', 'link_only')`;
const noConversation = () => new NotFoundError("Conversación no encontrada.");

export class PgPrivateMessageRepository {
  constructor(pool, withTransaction, { activeWindowMs = activeThreadWindowMs, now = () => Date.now(), pushService = null } = {}) {
    this.pool = pool;
    this.withTransaction = withTransaction;
    this.activeWindowMs = activeWindowMs;
    this.now = now;
    this.pushService = pushService;
    this.activeThreadViews = new Map();
  }

  touchActiveThread(userId, conversationId) {
    if (!userId || !conversationId) return;
    const current = this.now();
    if (this.activeThreadViews.size > 2000) {
      for (const [key, seenAt] of this.activeThreadViews) {
        if (current - seenAt > this.activeWindowMs) this.activeThreadViews.delete(key);
      }
    }
    this.activeThreadViews.set(`${userId}:${conversationId}`, current);
  }

  isActivelyViewingThread(userId, conversationId) {
    const seenAt = this.activeThreadViews.get(`${userId}:${conversationId}`);
    if (seenAt === undefined) return false;
    if (this.now() - seenAt > this.activeWindowMs) {
      this.activeThreadViews.delete(`${userId}:${conversationId}`);
      return false;
    }
    return true;
  }

  async open(actorId, graduateId) {
    return this.withTransaction(async (client) => {
      const { rows: [recipient] } = await client.query(`
        SELECT recipient.id, concat_ws(' ', g.first_name, g.last_name) AS name
        FROM graduates g
        JOIN users recipient ON recipient.id = g.user_id AND recipient.is_active
        JOIN users actor ON actor.id = $2 AND actor.is_active
        WHERE g.id = $1 AND recipient.id <> actor.id AND g.is_active
          AND g.moderation_status = 'approved' AND g.visibility IN ('public', 'link_only')
        FOR SHARE OF g, recipient, actor`, [graduateId, actorId]);
      if (!recipient) throw new NotFoundError("El perfil no está disponible para recibir mensajes.");

      const pair = [actorId, recipient.id];
      const { rows: [inserted] } = await client.query(`
        INSERT INTO private_conversations (participant_a, participant_b)
        VALUES (LEAST($1::uuid, $2::uuid), GREATEST($1::uuid, $2::uuid))
        ON CONFLICT (participant_a, participant_b) DO NOTHING
        RETURNING id`, pair);
      const conversation = inserted ?? (await client.query(`
        SELECT id FROM private_conversations
        WHERE participant_a = LEAST($1::uuid, $2::uuid) AND participant_b = GREATEST($1::uuid, $2::uuid)`, pair)).rows[0];
      return { id: conversation.id, name: recipient.name };
    });
  }

  async list(actorId, cursor) {
    const { rows } = await this.pool.query(`
      SELECT c.id, c.updated_at AS "updatedAt", left(latest.body, 140) AS preview,
        ${peerName} AS name,
        EXISTS (
          SELECT 1 FROM private_messages m
          WHERE m.conversation_id = c.id AND m.sender_id <> $1
            AND m.sequence > CASE WHEN c.participant_a = $1 THEN c.read_a ELSE c.read_b END
        ) AS unread
      FROM private_conversations c
      ${activeParticipants}
      JOIN private_messages latest ON latest.conversation_id = c.id AND latest.sequence = c.last_sequence
      ${peerProfile("$1")}
      WHERE $1 IN (c.participant_a, c.participant_b) AND c.last_sequence > 0
        AND ($2::timestamptz IS NULL OR (c.updated_at, c.id) < ($2::timestamptz, $3::uuid))
      ORDER BY c.updated_at DESC, c.id DESC LIMIT $4`,
    [actorId, cursor?.updatedAt ?? null, cursor?.id ?? null, inboxSize + 1]);
    const conversations = rows.slice(0, inboxSize);
    const last = conversations.at(-1);
    return { conversations, next: rows.length > inboxSize ? { updatedAt: last.updatedAt, id: last.id } : null };
  }

  async messages(actorId, id, { after, before }) {
    const forward = after !== undefined;
    const { rows } = await this.pool.query(`
      SELECT ${peerName} AS name, m.sequence, m.sender_id = $2 AS mine, m.body, m.created_at AS "createdAt"
      FROM private_conversations c
      ${activeParticipants}
      ${peerProfile("$2")}
      LEFT JOIN LATERAL (
        SELECT sequence, sender_id, body, created_at FROM private_messages
        WHERE conversation_id = c.id ${forward ? "AND sequence > $3" : "AND ($3::int IS NULL OR sequence < $3)"}
        ORDER BY sequence ${forward ? "ASC" : "DESC"} LIMIT $4
      ) m ON TRUE
      WHERE c.id = $1 AND $2 IN (c.participant_a, c.participant_b)
      ORDER BY m.sequence ${forward ? "ASC" : "DESC"}`,
    [id, actorId, (forward ? after : before) ?? null, messagePageSize + 1]);
    if (!rows.length) throw noConversation();
    this.touchActiveThread(actorId, id);
    const messages = rows[0].sequence === null ? [] : rows.slice(0, messagePageSize).map(({ name, ...message }) => message);
    return { name: rows[0].name, messages: forward ? messages : messages.reverse(), hasMore: rows.length > messagePageSize };
  }

  async send(actorId, id, { body, clientId }) {
    let pendingPush = null;
    const result = await this.withTransaction(async (client) => {
      const { rows: [conversation] } = await client.query(`
        SELECT c.id,
          CASE WHEN c.participant_a = $2 THEN c.participant_b ELSE c.participant_a END AS recipient_id,
          COALESCE(NULLIF(concat_ws(' ', sender_grad.first_name, sender_grad.last_name), ''), 'Un graduado') AS sender_name
        FROM private_conversations c
        ${activeParticipants}
        LEFT JOIN graduates sender_grad ON sender_grad.user_id = $2
        WHERE c.id = $1 AND $2 IN (c.participant_a, c.participant_b)
        FOR UPDATE OF c FOR SHARE OF a, b`, [id, actorId]);
      if (!conversation) throw noConversation();

      const { rows: [previous] } = await client.query(`
        SELECT sequence, TRUE AS mine, body, created_at AS "createdAt" FROM private_messages
        WHERE conversation_id = $1 AND sender_id = $2 AND client_id = $3`, [id, actorId, clientId]);
      if (previous) {
        if (previous.body !== body) throw new ConflictError("Ese envío corresponde a otro texto.");
        this.touchActiveThread(actorId, id);
        return previous;
      }

      const { rows: [thread] } = await client.query(`
        UPDATE private_conversations
        SET last_sequence = last_sequence + 1, updated_at = clock_timestamp()
        WHERE id = $1 RETURNING last_sequence`, [id]);
      const { rows: [created] } = await client.query(`
        INSERT INTO private_messages (conversation_id, sequence, sender_id, client_id, body)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING sequence, TRUE AS mine, body, created_at AS "createdAt"`, [id, thread.last_sequence, actorId, clientId, body]);

      this.touchActiveThread(actorId, id);
      if (!this.isActivelyViewingThread(conversation.recipient_id, id)) {
        const link = `/?conversacion=${encodeURIComponent(id)}`;
        const legacyLink = `/mensajes?conversacion=${encodeURIComponent(id)}`;
        const existing = await client.query(`
          SELECT id FROM notifications
          WHERE user_id = $1 AND type = 'private_message' AND link IN ($2, $3) AND is_read = FALSE
          ORDER BY created_at DESC LIMIT 1`, [conversation.recipient_id, link, legacyLink]);
        let notificationId = null;
        if (existing.rowCount > 0) {
          notificationId = existing.rows[0].id;
          await client.query(`
            UPDATE notifications
            SET title = $2, message = $3, link = $4, created_at = NOW()
            WHERE id = $1`,
          [
            notificationId,
            `Mensajes nuevos de ${conversation.sender_name}`,
            `Tienes mensajes nuevos sin leer de ${conversation.sender_name}.`,
            link,
          ]);
        } else {
          const insertedNotif = await client.query(`
            INSERT INTO notifications (user_id, title, message, link, type)
            VALUES ($1, $2, $3, $4, 'private_message')
            RETURNING id`,
          [
            conversation.recipient_id,
            `Nuevo mensaje de ${conversation.sender_name}`,
            `${conversation.sender_name} te envió un mensaje privado.`,
            link,
          ]);
          notificationId = insertedNotif.rows?.[0]?.id || null;
        }
        pendingPush = {
          recipientId: conversation.recipient_id,
          notificationId,
          title: `Nuevo mensaje de ${conversation.sender_name}`,
          body: "Toca para abrir la conversación.",
          url: link,
          tag: `msg-${id}`,
        };
      }
      return created;
    });

    if (pendingPush && this.pushService?.isEnabled?.()) {
      void this.pushService.sendToUser(pendingPush.recipientId, {
        notificationId: pendingPush.notificationId,
        title: pendingPush.title,
        body: pendingPush.body,
        url: pendingPush.url,
        tag: pendingPush.tag,
      }).catch(() => {});
    }

    return result;
  }

  async markRead(actorId, id, through) {
    const { rowCount } = await this.pool.query(`
      UPDATE private_conversations c SET
        read_a = CASE WHEN c.participant_a = $2 THEN GREATEST(c.read_a, LEAST(c.last_sequence, $3)) ELSE c.read_a END,
        read_b = CASE WHEN c.participant_b = $2 THEN GREATEST(c.read_b, LEAST(c.last_sequence, $3)) ELSE c.read_b END
      FROM users a, users b
      WHERE c.id = $1 AND $2 IN (c.participant_a, c.participant_b)
        AND a.id = c.participant_a AND a.is_active AND b.id = c.participant_b AND b.is_active`, [id, actorId, through]);
    if (!rowCount) throw noConversation();
    this.touchActiveThread(actorId, id);
    await this.pool.query(`
      UPDATE notifications
      SET is_read = TRUE
      WHERE user_id = $1 AND type = 'private_message' AND link IN ($2, $3) AND is_read = FALSE`,
    [actorId, `/?conversacion=${encodeURIComponent(id)}`, `/mensajes?conversacion=${encodeURIComponent(id)}`]);
  }
}
