import { createHash, randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { assertFarolActor } from "../../../../application/assistant/agents/actionPolicy.js";
import { ConflictError, AppError, NotFoundError } from "../../../../shared/errors/AppError.js";
import { validateParticipants } from "../../../../application/certificate-studio/participants.js";
import { VERIFICATION_CODE_FIELD } from "../../../../../../frontend/certificate-studio/system-fields.js";

function assertIssuableVerification(document) {
  const hasQr = document.layers.some((layer) => layer.type === "qr" && layer.visible !== false && layer.width >= 20 && layer.width === layer.height);
  if (!hasQr) {
    throw new AppError("Añade una capa QR visible y cuadrada (mínimo 20 mm) a la plantilla antes de emitir.");
  }
  const codeLayers = document.layers.filter((layer) => layer.type === "field" && layer.field === VERIFICATION_CODE_FIELD);
  if (codeLayers.length > 0) {
    const legible = codeLayers.some((layer) => layer.visible !== false && (layer.opacity ?? 1) >= 0.8 && (layer.size ?? 0) >= 8);
    if (!legible) {
      throw new AppError("La capa de código de verificación debe estar visible, con al menos 8 pt y 80 % de opacidad antes de emitir.");
    }
  }
}

const digest = (value) => createHash("sha256").update(value).digest("hex");
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const folioYear = new Intl.DateTimeFormat("es-BO", { year: "numeric", timeZone: "America/La_Paz" });

function generateVerificationCode() {
  const bytes = randomBytes(12);
  let raw = "";
  for (let i = 0; i < 12; i += 1) raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return `UAJ-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

async function batchRequestHash(client, template, participants, isDemo) {
  const entries = participants.map((entry) => JSON.stringify(entry)).sort();
  const legacyHash = digest(JSON.stringify([template.id, template.revision, entries]));
  const { rows: [prior] } = await client.query(
    "SELECT is_demo FROM certificate_studio_batches WHERE request_hash = $1",
    [legacyHash],
  );
  if (prior?.is_demo === isDemo || (!prior && !isDemo)) return legacyHash;
  return digest(`${isDemo ? "demo" : "official"}:${legacyHash}`);
}

export class PgCertificateStudioRepository {
  constructor(pool, transaction, audit) {
    this.pool = pool;
    this.transaction = transaction;
    this.audit = audit;
  }

  async getDashboardStats() {
    const [tplRes, issueRes, batchRes, assetRes, verRes, recentRes] = await Promise.all([
      this.pool.query(`
        SELECT
          count(*) FILTER (WHERE status = 'active')::int AS active,
          count(*) FILTER (WHERE status = 'archived')::int AS archived
        FROM certificate_studio_templates
      `),
      this.pool.query(`
        SELECT
          count(*)::int AS total,
          count(*) FILTER (WHERE i.status = 'issued')::int AS valid,
          count(*) FILTER (WHERE i.status = 'revoked')::int AS revoked
        FROM certificate_studio_issues i JOIN certificate_studio_batches b ON b.id = i.batch_id
        WHERE NOT (i.is_demo OR b.is_demo)
      `),
      this.pool.query(`
        SELECT
          count(*) FILTER (WHERE status IN ('issued', 'completed', 'partial'))::int AS processed,
          count(*) FILTER (WHERE status IN ('queued', 'processing'))::int AS in_progress
        FROM certificate_studio_batches
      `),
      this.pool.query("SELECT count(*)::int AS total FROM certificate_studio_assets WHERE archived_at IS NULL"),
      this.pool.query(`
        SELECT
          count(*)::int AS total,
          count(*) FILTER (WHERE checked_at >= now() - interval '7 days')::int AS last_7d
        FROM certificate_studio_verifications
      `),
      this.pool.query(`
        SELECT b.id, b.event_name AS "eventName", b.revision, b.status, b.is_demo AS "isDemo",
               b.participant_count AS count, b.success_count AS "successCount", b.failed_count AS "failedCount",
               COALESCE(b.issued_at, b.created_at) AS "issuedAt", r.name AS "templateName",
               COALESCE(u.email, 'sistema') AS "createdByEmail"
        FROM certificate_studio_batches b
        JOIN certificate_studio_revisions r ON r.template_id = b.template_id AND r.revision = b.revision
        LEFT JOIN users u ON u.id = b.created_by
        WHERE b.status <> 'draft'
        ORDER BY COALESCE(b.issued_at, b.created_at) DESC, b.id DESC
        LIMIT 5
      `),
    ]);

    return {
      templatesActive: tplRes.rows[0].active,
      templatesArchived: tplRes.rows[0].archived,
      certificatesTotal: issueRes.rows[0].total,
      certificatesValid: issueRes.rows[0].valid,
      certificatesRevoked: issueRes.rows[0].revoked,
      batchesProcessed: batchRes.rows[0].processed,
      batchesInProgress: batchRes.rows[0].in_progress,
      assetsTotal: assetRes.rows[0].total,
      verificationsTotal: verRes.rows[0].total,
      verificationsLast7d: verRes.rows[0].last_7d,
      recentBatches: recentRes.rows,
    };
  }

  async listTemplates({ status = "all", category = "", search = "" } = {}) {
    const params = [];
    const where = [];
    if (status === "active" || status === "archived") {
      params.push(status);
      where.push(`t.status = $${params.length}`);
    }
    if (category) {
      params.push(category);
      where.push(`t.category = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where.push(`t.name ILIKE $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const { rows } = await this.pool.query(
      `SELECT t.id, t.name, t.category, t.status, t.is_demo AS "isDemo",
              t.current_revision AS revision, t.updated_at AS "updatedAt",
              t.archived_at AS "archivedAt", r.document,
              (SELECT count(*)::int FROM certificate_studio_batches b WHERE b.template_id = t.id) AS "batchCount"
       FROM certificate_studio_templates t
       JOIN certificate_studio_revisions r ON r.template_id = t.id AND r.revision = t.current_revision
       ${whereSql}
       ORDER BY t.updated_at DESC, t.id`,
      params,
    );
    return rows;
  }

  async getTemplate(id, revision = null, client = this.pool) {
    const { rows } = await client.query(
      `SELECT t.id, r.name, t.category, t.status, t.is_demo AS "isDemo", r.revision, r.document, t.updated_at AS "updatedAt"
       FROM certificate_studio_templates t JOIN certificate_studio_revisions r
       ON r.template_id = t.id AND r.revision = COALESCE($2, t.current_revision)
       WHERE t.id = $1`,
      [id, revision],
    );
    if (!rows.length) throw new NotFoundError("Plantilla no encontrada.");
    return rows[0];
  }

  async ownsAssistantDraft(id, actorId) {
    const { rowCount } = await this.pool.query(`
      SELECT 1 FROM certificate_studio_templates t WHERE id=$1 AND created_by=$2 AND t.status='archived'
        AND is_demo AND EXISTS (SELECT 1 FROM audit_logs a WHERE a.entity_id=t.id::text AND a.user_id=$2
          AND a.action='alumni_ai_template_verified')`, [id, actorId]);
    return Boolean(rowCount);
  }

  async saveTemplate(id, input, actor, confirmed = null) {
    return this.transaction(async (client) => {
      let revision = 1;
      if (confirmed) {
        await assertFarolActor(client, actor.id, "admin", confirmed.isCurrent);
        const { rows: [current] } = await client.query(`
          SELECT created_by,status,is_demo,current_revision FROM certificate_studio_templates WHERE id=$1 FOR UPDATE`, [confirmed.id]);
        if (current) {
          if (current.created_by !== actor.id || current.status !== "archived" || !current.is_demo) {
            throw new ConflictError("El borrador de plantilla ya no está autorizado.");
          }
          const { rows: [receipt] } = await client.query(`
            SELECT 1 FROM audit_logs WHERE user_id=$1 AND entity_id=$2
              AND action='alumni_ai_template_verified' AND details=$3`, [actor.id, confirmed.id, confirmed.operationId]);
          if (receipt) {
            const saved = await this.getTemplate(confirmed.id, null, client);
            if (saved.revision === input.revision + 1 && saved.name === input.name && isDeepStrictEqual(saved.document, input.document)) return saved;
            throw new ConflictError("La plantilla cambió después de la operación confirmada.");
          }
          const owned = await client.query(`
            SELECT 1 FROM audit_logs WHERE user_id=$1 AND entity_id=$2 AND action='alumni_ai_template_verified'`,
          [actor.id, confirmed.id]);
          if (!id || !owned.rowCount || current.current_revision !== input.revision) throw new ConflictError("La plantilla cambió.");
          revision = input.revision + 1;
        } else {
          if (id) throw new NotFoundError("Plantilla no encontrada.");
          await client.query(`
            INSERT INTO certificate_studio_templates (id,name,category,is_demo,created_by,status,archived_at)
            VALUES ($1,$2,$3,true,$4,'archived',now())`, [confirmed.id, input.name, input.category, actor.id]);
          id = confirmed.id;
        }
      } else if (id) {
        const { rows } = await client.query(
          "SELECT current_revision FROM certificate_studio_templates WHERE id = $1 FOR UPDATE",
          [id],
        );
        if (!rows.length) throw new NotFoundError("Plantilla no encontrada.");
        if (rows[0].current_revision !== input.revision) {
          throw new ConflictError("La plantilla cambió. Vuelve a cargar su última revisión.");
        }
        revision = input.revision + 1;
      } else {
        const { rows } = await client.query(
          `INSERT INTO certificate_studio_templates (name, category, is_demo, created_by)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [input.name, input.category || "general", Boolean(input.isDemo), actor.id],
        );
        id = rows[0].id;
      }

      const assets = [...new Set([
        ...input.document.layers.filter(({ type }) => type === "image").map(({ assetId }) => assetId),
        ...(input.document.backgroundAssetId ? [input.document.backgroundAssetId] : []),
      ])];
      const matching = await client.query(
        `SELECT count(*)::int AS count, coalesce(sum(octet_length(content)), 0)::int AS bytes
         FROM certificate_studio_assets WHERE id = ANY($1::uuid[]) AND (NOT $2::boolean OR archived_at IS NULL)`,
        [assets, Boolean(confirmed)],
      );
      if (matching.rows[0].count !== assets.length) throw new AppError("La plantilla usa recursos inexistentes.");
      if (matching.rows[0].bytes > 16 * 1024 * 1024) throw new AppError("Los recursos de una plantilla no pueden sumar más de 16 MB.");

      await client.query(
        `INSERT INTO certificate_studio_revisions (template_id, revision, name, document, created_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, revision, input.name, input.document, actor.id],
      );
      if (assets.length) {
        await client.query(
          `INSERT INTO certificate_studio_revision_assets (template_id, revision, asset_id)
           SELECT $1, $2, id FROM unnest($3::uuid[]) AS asset(id)`,
          [id, revision, assets],
        );
      }
      await client.query(
        `UPDATE certificate_studio_templates
         SET name = $2,
             category = COALESCE($3, category),
             is_demo = COALESCE($4, is_demo),
             current_revision = $5,
             updated_at = now()
         WHERE id = $1`,
        [id, input.name, input.category ?? null, input.isDemo ?? null, revision],
      );
      await this.record(client, actor, "certificate_template", id, revision === 1 ? "create" : "update", { revision });
      const saved = await this.getTemplate(id, revision, client);
      if (confirmed) {
        if (!confirmed.isCurrent() || saved.status !== "archived" || !saved.isDemo || saved.name !== input.name
            || !isDeepStrictEqual(saved.document, input.document)) throw new ConflictError("No se pudo verificar el borrador de plantilla.");
        await this.audit.create({ userId: actor.id, userEmail: actor.email, userRole: "admin", entityType: "certificate_template",
          entityId: id, action: "alumni_ai_template_verified", details: confirmed.operationId }, client);
      }
      return saved;
    });
  }

  async updateTemplateMeta(id, patch, actor) {
    return this.transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id, current_revision, name, category, status FROM certificate_studio_templates WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!rows.length) throw new NotFoundError("Plantilla no encontrada.");
      const nextName = patch.name ?? rows[0].name;
      const nextCategory = patch.category ?? rows[0].category;
      const nextStatus = patch.status ?? rows[0].status;
      const archivedAt = nextStatus === "archived" ? new Date() : null;
      await client.query(
        `UPDATE certificate_studio_templates
         SET name = $2, category = $3, status = $4, archived_at = $5, updated_at = now()
         WHERE id = $1`,
        [id, nextName, nextCategory, nextStatus, archivedAt],
      );
      if (patch.name) {
        await client.query(
          `UPDATE certificate_studio_revisions SET name = $2 WHERE template_id = $1 AND revision = $3`,
          [id, nextName, rows[0].current_revision],
        );
      }
      await this.record(client, actor, "certificate_template", id, "update_meta", patch);
      return this.getTemplate(id, null, client);
    });
  }

  async duplicateTemplate(id, actor) {
    const original = await this.getTemplate(id);
    const copyName = `${original.name} (copia)`.slice(0, 160);
    return this.saveTemplate(null, {
      name: copyName,
      category: original.category || "general",
      isDemo: Boolean(original.isDemo),
      document: original.document,
    }, actor);
  }

  async deleteTemplate(id, actor) {
    return this.transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id, name FROM certificate_studio_templates WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!rows.length) throw new NotFoundError("Plantilla no encontrada.");
      const used = await client.query(
        "SELECT count(*)::int AS count FROM certificate_studio_batches WHERE template_id = $1",
        [id],
      );
      if (used.rows[0].count > 0) {
        throw new ConflictError("Esta plantilla tiene emisiones asociadas. Archívala para conservar la trazabilidad.");
      }
      await client.query("DELETE FROM certificate_studio_revision_assets WHERE template_id = $1", [id]);
      await client.query("UPDATE certificate_studio_templates SET current_revision = 1 WHERE id = $1", [id]);
      await client.query("DELETE FROM certificate_studio_templates WHERE id = $1", [id]);
      await client.query("DELETE FROM certificate_studio_revisions WHERE template_id = $1", [id]);
      await this.record(client, actor, "certificate_template", id, "delete", { name: rows[0].name });
      return { id, deleted: true };
    });
  }

  async listAssets({ kind = "", search = "" } = {}) {
    const params = [];
    const where = ["a.archived_at IS NULL"];
    if (kind) {
      params.push(kind);
      where.push(`a.kind = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where.push(`a.name ILIKE $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const { rows } = await this.pool.query(
      `SELECT a.id, a.name, a.kind, a.mime_type AS "mimeType",
              a.width, a.height, COALESCE(a.byte_size, octet_length(a.content))::int AS "byteSize",
              a.created_at AS "createdAt",
              (SELECT count(DISTINCT template_id)::int FROM certificate_studio_revision_assets r WHERE r.asset_id = a.id) AS "usageCount"
       FROM certificate_studio_assets a
       ${whereSql}
       ORDER BY a.created_at DESC, a.id`,
      params,
    );
    return rows;
  }

  async saveAsset(input, content, meta, actor, confirmed) {
    return this.transaction(async (client) => {
      if (confirmed) await assertFarolActor(client, actor.id, "admin", confirmed.isCurrent);
      const { rows: [asset] } = await client.query(
        `INSERT INTO certificate_studio_assets (name, kind, mime_type, content, width, height, byte_size, created_by, id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, coalesce($9::uuid, gen_random_uuid())) ON CONFLICT (id) DO NOTHING
         RETURNING id, name, kind, mime_type AS "mimeType", width, height, byte_size AS "byteSize", created_at AS "createdAt"`,
        [input.name, input.kind, meta.mime, content, meta.width, meta.height, content.length, actor.id, confirmed?.id ?? null],
      );
      if (!asset) {
        const { rows: [existing] } = await client.query(`SELECT id,name,kind,mime_type AS "mimeType",width,height,
          byte_size AS "byteSize",created_at AS "createdAt" FROM certificate_studio_assets
          WHERE id=$1 AND created_by=$2 AND kind=$3 AND content=$4`, [confirmed?.id, actor.id, input.kind, content]);
        if (!existing) throw new ConflictError("El fondo existente no coincide con la propuesta.");
        return { ...existing, usageCount: 0 };
      }
      await this.record(client, actor, "certificate_asset", asset.id, "create", { kind: asset.kind, mime: meta.mime,
        ...(confirmed ? { provenance: confirmed.provenance } : {}) });
      return { ...asset, usageCount: 0 };
    });
  }

  async updateAsset(id, patch, actor) {
    return this.transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id, name, kind FROM certificate_studio_assets WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!rows.length) throw new NotFoundError("Recurso no encontrado.");
      const { rows: [updated] } = await client.query(
        `UPDATE certificate_studio_assets
         SET name = COALESCE($2, name), kind = COALESCE($3, kind), updated_at = now()
         WHERE id = $1
         RETURNING id, name, kind, mime_type AS "mimeType", width, height, byte_size AS "byteSize", created_at AS "createdAt"`,
        [id, patch.name ?? null, patch.kind ?? null],
      );
      await this.record(client, actor, "certificate_asset", id, "update", patch);
      return updated;
    });
  }

  async deleteAsset(id, actor) {
    return this.transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id, name, kind FROM certificate_studio_assets WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!rows.length) throw new NotFoundError("Recurso no encontrado.");
      const used = await client.query(
        "SELECT count(*)::int AS count FROM certificate_studio_revision_assets WHERE asset_id = $1",
        [id],
      );
      if (used.rows[0].count > 0) {
        throw new ConflictError("Este recurso se usa en una o más plantillas o revisiones y no puede eliminarse.");
      }
      await client.query("DELETE FROM certificate_studio_assets WHERE id = $1", [id]);
      await this.record(client, actor, "certificate_asset", id, "delete", { name: rows[0].name, kind: rows[0].kind });
      return { id, deleted: true };
    });
  }

  async findAsset(id) {
    const { rows } = await this.pool.query(
      'SELECT mime_type AS "mimeType", content, name, kind FROM certificate_studio_assets WHERE id = $1',
      [id],
    );
    if (!rows.length) throw new NotFoundError("Recurso no encontrado.");
    return rows[0];
  }

  async loadAssetsMap(assetIds, client = this.pool) {
    const unique = [...new Set(assetIds.filter(Boolean))];
    if (!unique.length) return new Map();
    const { rows } = await client.query(
      'SELECT id, mime_type AS "mimeType", content FROM certificate_studio_assets WHERE id = ANY($1::uuid[])',
      [unique],
    );
    return new Map(rows.map((row) => [row.id, { mimeType: row.mimeType, content: row.content }]));
  }

  async saveImportDraft(userId, input) {
    await this.pool.query("DELETE FROM certificate_studio_import_drafts WHERE expires_at < now()");
    const existing = await this.pool.query(
      `SELECT id FROM certificate_studio_import_drafts
       WHERE user_id = $1 AND template_id = $2 AND revision = $3
       ORDER BY updated_at DESC LIMIT 1`,
      [userId, input.templateId, input.revision],
    );
    if (existing.rowCount) {
      const { rows: [row] } = await this.pool.query(
        `UPDATE certificate_studio_import_drafts
         SET payload = $2, updated_at = now(), expires_at = now() + interval '7 days'
         WHERE id = $1
         RETURNING id, template_id AS "templateId", revision, payload, updated_at AS "updatedAt", expires_at AS "expiresAt"`,
        [existing.rows[0].id, input.payload],
      );
      return row;
    }
    const { rows: [row] } = await this.pool.query(
      `INSERT INTO certificate_studio_import_drafts (user_id, template_id, revision, payload)
       VALUES ($1, $2, $3, $4)
       RETURNING id, template_id AS "templateId", revision, payload, updated_at AS "updatedAt", expires_at AS "expiresAt"`,
      [userId, input.templateId, input.revision, input.payload],
    );
    return row;
  }

  async getImportDraft(userId, templateId) {
    await this.pool.query("DELETE FROM certificate_studio_import_drafts WHERE expires_at < now()");
    const { rows } = await this.pool.query(
      `SELECT id, template_id AS "templateId", revision, payload, updated_at AS "updatedAt", expires_at AS "expiresAt"
       FROM certificate_studio_import_drafts
       WHERE user_id = $1 AND ($2::uuid IS NULL OR template_id = $2::uuid)
       ORDER BY updated_at DESC LIMIT 1`,
      [userId, templateId || null],
    );
    return rows[0] || null;
  }

  async deleteImportDraft(userId, id) {
    await this.pool.query(
      "DELETE FROM certificate_studio_import_drafts WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    return { deleted: true };
  }

  async issueBatch(input, actor, render) {
    return this.transaction(async (client) => {
      const template = await this.getTemplate(input.templateId, input.revision, client);
      if (template.status === "archived") throw new ConflictError("Restaura la plantilla archivada antes de emitir.");
      assertIssuableVerification(template.document);
      const checked = validateParticipants(template.document.fields, input.participants);
      const invalid = checked.find(({ errors }) => errors.length);
      if (invalid) throw new AppError(`Fila ${invalid.row}: ${invalid.errors.join(" ")}`);
      const participants = checked.map(({ values }) => values);
      const isDemo = input.issuanceMode == null ? Boolean(template.isDemo || input.isDemo) : input.issuanceMode === "test";
      const eventName = input.eventName || "";
      const filenamePattern = input.filenamePattern || "{folio}_{nombre}";
      const requestHash = await batchRequestHash(client, template, participants, isDemo);
      const claim = await client.query(
        `INSERT INTO certificate_studio_batches
         (template_id, revision, request_hash, participant_count, event_name, is_demo, filename_pattern, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (request_hash) DO NOTHING
         RETURNING id, created_at`,
        [template.id, template.revision, requestHash, participants.length, eventName, isDemo, filenamePattern, actor.id],
      );
      if (!claim.rowCount) {
        const { rows: [prior] } = await client.query(
          "SELECT id FROM certificate_studio_batches WHERE request_hash = $1",
          [requestHash],
        );
        return { ...await this.getBatch(prior.id, client), reused: true };
      }

      const { id, created_at: issuedAt } = claim.rows[0];
      const { rows: assetRows } = await client.query(
        `SELECT a.id, a.mime_type AS "mimeType", a.content FROM certificate_studio_revision_assets r
         JOIN certificate_studio_assets a ON a.id = r.asset_id
         WHERE r.template_id = $1 AND r.revision = $2`,
        [template.id, template.revision],
      );
      const assets = new Map(assetRows.map(({ id: assetId, mimeType, content }) => [assetId, { mimeType, content }]));
      let totalBytes = 0;
      for (const [index, participant] of participants.entries()) {
        const folio = await this.allocateFolio(issuedAt, { isDemo, client });
        const token = randomBytes(32).toString("base64url");
        const verificationCode = generateVerificationCode();
        const pdf = await render({ template, participant, assets, token, folio, verificationCode, watermark: isDemo, official: !isDemo });
        totalBytes += pdf.length;
        if (totalBytes > 64 * 1024 * 1024) throw new AppError("El lote supera 64 MB en emisión síncrona. Usa emisión por cola.");
        await client.query(
          `INSERT INTO certificate_studio_issues
           (batch_id, position, folio, token_hash, verification_code, is_demo, sha256, byte_size, participant_name, participant_data, pdf, issued_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [id, index + 1, folio, digest(token), verificationCode, isDemo, digest(pdf), pdf.length, participant.nombre, participant, pdf, issuedAt],
        );
      }
      await client.query(
        `UPDATE certificate_studio_batches
         SET status = 'issued', issued_at = $2, processed_count = $3, success_count = $3, failed_count = 0
         WHERE id = $1`,
        [id, issuedAt, participants.length],
      );
      await this.record(client, actor, "certificate_batch", id, "issue", { count: participants.length, revision: template.revision, isDemo });
      return { ...await this.getBatch(id, client), reused: false };
    });
  }

  async enqueueBatch(input, actor) {
    return this.transaction(async (client) => {
      const template = await this.getTemplate(input.templateId, input.revision, client);
      if (template.status === "archived") throw new ConflictError("Restaura la plantilla archivada antes de emitir.");
      assertIssuableVerification(template.document);
      const checked = validateParticipants(template.document.fields, input.participants);
      const invalid = checked.find(({ errors }) => errors.length);
      if (invalid) throw new AppError(`Fila ${invalid.row}: ${invalid.errors.join(" ")}`);
      const participants = checked.map(({ values }) => values);
      const isDemo = input.issuanceMode == null ? Boolean(template.isDemo || input.isDemo) : input.issuanceMode === "test";
      const eventName = input.eventName || "";
      const filenamePattern = input.filenamePattern || "{folio}_{nombre}";
      const requestHash = await batchRequestHash(client, template, participants, isDemo);
      const claim = await client.query(
        `INSERT INTO certificate_studio_batches
         (template_id, revision, request_hash, status, participant_count, event_name, is_demo, filename_pattern, created_by)
         VALUES ($1, $2, $3, 'queued', $4, $5, $6, $7, $8)
         ON CONFLICT (request_hash) DO NOTHING
         RETURNING id, created_at`,
        [template.id, template.revision, requestHash, participants.length, eventName, isDemo, filenamePattern, actor.id],
      );
      if (!claim.rowCount) {
        const { rows: [prior] } = await client.query(
          "SELECT id FROM certificate_studio_batches WHERE request_hash = $1",
          [requestHash],
        );
        return { ...await this.getBatchProgress(prior.id, client), reused: true };
      }

      const { id } = claim.rows[0];
      const positions = participants.map((_, i) => i + 1);
      const names = participants.map((p) => p.nombre);
      const payloads = participants.map((p) => JSON.stringify(p));
      await client.query(
        `INSERT INTO certificate_studio_batch_jobs (batch_id, position, participant_name, participant_data)
         SELECT $1, pos, pname, pdata::jsonb
         FROM unnest($2::int[], $3::text[], $4::text[]) AS t(pos, pname, pdata)`,
        [id, positions, names, payloads],
      );
      await this.record(client, actor, "certificate_batch", id, "enqueue", { count: participants.length, revision: template.revision, isDemo });
      return { ...await this.getBatchProgress(id, client), reused: false };
    });
  }

  async recoverStaleJobs() {
    return this.transaction(async client => {
      const { rows: batches } = await client.query(`
        SELECT b.id, b.cancelled_at FROM certificate_studio_batches b
        WHERE EXISTS (
          SELECT 1 FROM certificate_studio_batch_jobs j WHERE j.batch_id = b.id
            AND j.status = 'processing' AND (j.lease_expires_at IS NULL OR j.lease_expires_at <= clock_timestamp())
        ) ORDER BY b.id FOR UPDATE OF b SKIP LOCKED`);
      for (const batch of batches) {
        await client.query(
          `UPDATE certificate_studio_batch_jobs
           SET status = CASE WHEN $2::boolean THEN 'cancelled' ELSE 'pending' END,
               lease_token = NULL, lease_expires_at = NULL, updated_at = now()
           WHERE batch_id = $1 AND status = 'processing'
             AND (lease_expires_at IS NULL OR lease_expires_at <= clock_timestamp())`,
          [batch.id, Boolean(batch.cancelled_at)],
        );
        await this.syncBatchStatus(batch.id, client);
      }
    });
  }

  async claimNextJobs(limit = 5) {
    return this.transaction(async client => {
      const { rows: [batch] } = await client.query(`
        SELECT b.id FROM certificate_studio_batches b
        WHERE b.status IN ('queued', 'processing') AND b.cancelled_at IS NULL
          AND EXISTS (SELECT 1 FROM certificate_studio_batch_jobs j WHERE j.batch_id = b.id AND j.status = 'pending')
        ORDER BY b.created_at, b.id LIMIT 1 FOR UPDATE OF b SKIP LOCKED`);
      if (!batch) return [];
      const { rows } = await client.query(
        `WITH next_jobs AS (
           SELECT id FROM certificate_studio_batch_jobs WHERE batch_id = $1 AND status = 'pending'
           ORDER BY position LIMIT $2 FOR UPDATE SKIP LOCKED
         )
         UPDATE certificate_studio_batch_jobs j
         SET status = 'processing', attempts = j.attempts + 1, updated_at = now(),
             lease_token = gen_random_uuid(), lease_expires_at = clock_timestamp() + interval '2 minutes'
         FROM next_jobs WHERE j.id = next_jobs.id
         RETURNING j.id, j.batch_id AS "batchId", j.position, j.participant_name AS "participantName",
                   j.participant_data AS "participantData", j.lease_token AS "leaseToken"`,
        [batch.id, limit],
      );
      await client.query(
        "UPDATE certificate_studio_batches SET status = 'processing' WHERE id = $1 AND status = 'queued'", [batch.id],
      );
      return rows;
    });
  }

  async renewBatchJobLease(job) {
    const { rowCount } = await this.pool.query(
      `UPDATE certificate_studio_batch_jobs SET lease_expires_at = clock_timestamp() + interval '2 minutes'
       WHERE id = $1 AND status = 'processing' AND lease_token = $2 AND lease_expires_at > clock_timestamp()`,
      [job.id, job.leaseToken],
    );
    return rowCount === 1;
  }

  async _lockBatchJob(client, job) {
    await client.query("SELECT id FROM certificate_studio_batches WHERE id = $1 FOR UPDATE", [job.batchId]);
    const { rowCount } = await client.query(
      `SELECT id FROM certificate_studio_batch_jobs WHERE id = $1 AND batch_id = $2 AND status = 'processing'
        AND lease_token = $3 AND lease_expires_at > clock_timestamp() FOR UPDATE`, [job.id, job.batchId, job.leaseToken],
    );
    return rowCount === 1;
  }

  async getBatchJobContext(batchId) {
    const { rows: [batch] } = await this.pool.query(
      `SELECT b.id, b.template_id AS "templateId", b.revision, b.is_demo AS "isDemo", b.created_at AS "createdAt"
       FROM certificate_studio_batches b WHERE b.id = $1`,
      [batchId],
    );
    if (!batch) return null;
    const template = await this.getTemplate(batch.templateId, batch.revision);
    const { rows: assetRows } = await this.pool.query(
      `SELECT a.id, a.mime_type AS "mimeType", a.content FROM certificate_studio_revision_assets r
       JOIN certificate_studio_assets a ON a.id = r.asset_id
       WHERE r.template_id = $1 AND r.revision = $2`,
      [batch.templateId, batch.revision],
    );
    const assets = new Map(assetRows.map(({ id, mimeType, content }) => [id, { mimeType, content }]));
    return { batch, template, assets };
  }

  async completeBatchJob(job, { pdf, token, folio, verificationCode, isDemo }) {
    return this.transaction(async (client) => {
      if (!await this._lockBatchJob(client, job)) return false;
      const issuedAt = new Date();
      const { rows: [issue] } = await client.query(
        `INSERT INTO certificate_studio_issues
         (batch_id, position, folio, token_hash, verification_code, is_demo, sha256, byte_size, participant_name, participant_data, pdf, issued_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (batch_id, position) DO NOTHING
         RETURNING id`,
        [
          job.batchId, job.position, folio, digest(token), verificationCode, Boolean(isDemo),
          digest(pdf), pdf.length, job.participantName, job.participantData, pdf, issuedAt,
        ],
      );
      await client.query(
        `UPDATE certificate_studio_batch_jobs
         SET status = 'completed', issue_id = COALESCE($2, issue_id), error_message = NULL, lease_token = NULL, lease_expires_at = NULL, updated_at = now()
         WHERE id = $1`,
        [job.id, issue?.id ?? null],
      );
      await this.syncBatchStatus(job.batchId, client);
    });
  }

  async failBatchJob(job, errorMessage) {
    return this.transaction(async (client) => {
      if (!await this._lockBatchJob(client, job)) return false;
      await client.query(
        `UPDATE certificate_studio_batch_jobs
         SET status = 'failed', error_message = $2, lease_token = NULL, lease_expires_at = NULL, updated_at = now()
         WHERE id = $1`,
        [job.id, String(errorMessage || "Error al generar PDF").slice(0, 500)],
      );
      await this.syncBatchStatus(job.batchId, client);
    });
  }

  async syncBatchStatus(batchId, client = this.pool) {
    const { rows: [counts] } = await client.query(
      `SELECT
         count(*) FILTER (WHERE status = 'pending')::int AS pending,
         count(*) FILTER (WHERE status = 'processing')::int AS processing,
         count(*) FILTER (WHERE status = 'completed')::int AS completed,
         count(*) FILTER (WHERE status = 'failed')::int AS failed,
         count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
       FROM certificate_studio_batch_jobs WHERE batch_id = $1`,
      [batchId],
    );
    const processed = counts.completed + counts.failed;
    let nextStatus = "processing";
    let setIssuedAt = false;
    if (counts.pending === 0 && counts.processing === 0) {
      if (counts.cancelled > 0) nextStatus = "cancelled";
      else if (counts.failed === 0 && counts.completed > 0) { nextStatus = "issued"; setIssuedAt = true; }
      else if (counts.completed > 0 && counts.failed > 0) { nextStatus = "partial"; setIssuedAt = true; }
      else nextStatus = "failed";
    }
    await client.query(
      `UPDATE certificate_studio_batches
       SET processed_count = $2,
           success_count = $3,
           failed_count = $4,
           status = $5,
           issued_at = CASE WHEN $6 AND issued_at IS NULL THEN now() ELSE issued_at END
       WHERE id = $1`,
      [batchId, processed, counts.completed, counts.failed, nextStatus, setIssuedAt],
    );
  }

  async allocateFolio(issuedAt, { isDemo, client = this.pool } = {}) {
    if (isDemo) return `DEMO-${randomBytes(12).toString("hex").toUpperCase()}`;
    const { rows: [{ value }] } = await client.query("SELECT nextval('certificate_studio_folio_seq') AS value");
    return `UAJMS-${folioYear.format(issuedAt)}-${String(value).padStart(7, "0")}`;
  }

  async getBatchProgress(id, client = this.pool) {
    const { rows: [batch] } = await client.query(
      `SELECT b.id, b.event_name AS "eventName", b.revision, b.status, b.is_demo AS "isDemo",
              b.participant_count AS count, b.processed_count AS "processedCount",
              b.success_count AS "successCount", b.failed_count AS "failedCount",
              b.created_at AS "createdAt", b.issued_at AS "issuedAt", b.cancelled_at AS "cancelledAt",
              r.name
       FROM certificate_studio_batches b
       JOIN certificate_studio_revisions r ON r.template_id = b.template_id AND r.revision = b.revision
       WHERE b.id = $1`,
      [id],
    );
    if (!batch) throw new NotFoundError("Emisión no encontrada.");
    const pending = Math.max(0, batch.count - batch.processedCount);
    const { rows: failedJobs } = await client.query(
      `SELECT position, participant_name AS "participantName", error_message AS "errorMessage"
       FROM certificate_studio_batch_jobs WHERE batch_id = $1 AND status = 'failed' ORDER BY position LIMIT 50`,
      [id],
    );
    return {
      ...batch,
      pendingCount: batch.status === "cancelled" ? 0 : pending,
      percent: batch.count ? Math.round((batch.processedCount / batch.count) * 100) : 100,
      elapsedMs: Date.now() - new Date(batch.createdAt).getTime(),
      failedJobs,
    };
  }

  async cancelBatch(id, actor) {
    return this.transaction(async (client) => {
      const { rows: [batch] } = await client.query(
        "SELECT id, status FROM certificate_studio_batches WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!batch) throw new NotFoundError("Emisión no encontrada.");
      await client.query(
        `UPDATE certificate_studio_batch_jobs
         SET status = 'cancelled', updated_at = now()
         WHERE batch_id = $1 AND status = 'pending'`,
        [id],
      );
      await client.query("UPDATE certificate_studio_batches SET cancelled_at = now() WHERE id = $1", [id]);
      await this.syncBatchStatus(id, client);
      await this.record(client, actor, "certificate_batch", id, "cancel", {});
      return this.getBatchProgress(id, client);
    });
  }

  async retryFailedBatchJobs(id, actor) {
    return this.transaction(async (client) => {
      const { rows: [batch] } = await client.query(
        "SELECT id FROM certificate_studio_batches WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!batch) throw new NotFoundError("Emisión no encontrada.");
      const updated = await client.query(
        `UPDATE certificate_studio_batch_jobs
         SET status = 'pending', error_message = NULL, updated_at = now()
         WHERE batch_id = $1 AND status = 'failed'`,
        [id],
      );
      if (updated.rowCount > 0) {
        await client.query(
          "UPDATE certificate_studio_batches SET status = 'queued', cancelled_at = NULL WHERE id = $1",
          [id],
        );
        await this.record(client, actor, "certificate_batch", id, "retry_failed", { count: updated.rowCount });
      }
      return this.getBatchProgress(id, client);
    });
  }

  async listBatches({ status = "", templateId = "", search = "", from = "", to = "", actorEmail = "", kind, limit = 100, offset = 0 } = {}) {
    const params = [];
    const where = ["b.status <> 'draft'"];
    if (status) { params.push(status); where.push(`b.status = $${params.length}`); }
    if (templateId) { params.push(templateId); where.push(`b.template_id = $${params.length}::uuid`); }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where.push(`(b.event_name ILIKE $${params.length} OR r.name ILIKE $${params.length} OR b.id::text ILIKE $${params.length})`);
    }
    if (from) { params.push(from); where.push(`b.created_at >= $${params.length}::timestamptz`); }
    if (to) { params.push(to); where.push(`b.created_at <= $${params.length}::timestamptz`); }
    if (actorEmail && actorEmail.trim()) {
      params.push(`%${actorEmail.trim()}%`);
      where.push(`u.email ILIKE $${params.length}`);
    }
    if (kind) { params.push(kind === "demo"); where.push(`b.is_demo = $${params.length}`); }
    params.push(limit, offset);
    const { rows } = await this.pool.query(
      `SELECT b.id, b.template_id AS "templateId", b.event_name AS "eventName", b.revision, b.status,
              b.is_demo AS "isDemo", b.filename_pattern AS "filenamePattern",
              b.participant_count AS count, b.processed_count AS "processedCount",
              b.success_count AS "successCount", b.failed_count AS "failedCount",
              COALESCE(b.issued_at, b.created_at) AS "issuedAt", b.created_at AS "createdAt",
              r.name, COALESCE(u.email, 'sistema') AS "createdByEmail",
              (SELECT count(*)::int FROM certificate_studio_issues i WHERE i.batch_id = b.id AND i.status = 'issued') AS "validCount",
              (SELECT count(*)::int FROM certificate_studio_issues i WHERE i.batch_id = b.id AND i.status = 'revoked') AS "revokedCount"
       FROM certificate_studio_batches b
       JOIN certificate_studio_revisions r ON r.template_id = b.template_id AND r.revision = b.revision
       LEFT JOIN users u ON u.id = b.created_by
       WHERE ${where.join(" AND ")}
       ORDER BY b.created_at DESC, b.id DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return rows;
  }

  async getBatch(id, client = this.pool) {
    const { rows: [batch] } = await client.query(
      `SELECT b.id, b.template_id AS "templateId", b.event_name AS "eventName", b.revision, b.status,
              b.is_demo AS "isDemo", b.filename_pattern AS "filenamePattern",
              b.participant_count AS count, b.processed_count AS "processedCount",
              b.success_count AS "successCount", b.failed_count AS "failedCount",
              COALESCE(b.issued_at, b.created_at) AS "issuedAt", b.created_at AS "createdAt",
              r.name, COALESCE(u.email, 'sistema') AS "createdByEmail"
       FROM certificate_studio_batches b
       JOIN certificate_studio_revisions r ON r.template_id = b.template_id AND r.revision = b.revision
       LEFT JOIN users u ON u.id = b.created_by
       WHERE b.id = $1 AND b.status <> 'draft'`,
      [id],
    );
    if (!batch) throw new NotFoundError("Emisión no encontrada.");
    const { rows: certificates } = await client.query(
      `SELECT id, position, folio, verification_code AS "verificationCode", status, is_demo AS "isDemo",
              participant_name AS "participantName", issued_at AS "issuedAt",
              revoked_at AS "revokedAt", revocation_reason AS "revocationReason",
              COALESCE(byte_size, octet_length(pdf))::int AS "byteSize"
       FROM certificate_studio_issues WHERE batch_id = $1 ORDER BY position`,
      [id],
    );
    return { ...batch, certificates };
  }

  async getBatchHeaderForZip(id) {
    const { rows: [batch] } = await this.pool.query(
      `SELECT id, event_name AS "eventName", filename_pattern AS "filenamePattern"
       FROM certificate_studio_batches WHERE id = $1`,
      [id],
    );
    if (!batch) throw new NotFoundError("Emisión no encontrada.");
    return batch;
  }

  async getNextBatchPdf(batchId, afterPosition) {
    const { rows } = await this.pool.query(
      `SELECT position, folio, participant_name AS "participantName", pdf
       FROM certificate_studio_issues
       WHERE batch_id = $1 AND position > $2
       ORDER BY position ASC
       LIMIT 1`,
      [batchId, afterPosition],
    );
    return rows[0] || null;
  }

  async getPdf(id) {
    const { rows: [issue] } = await this.pool.query(
      `SELECT i.id, i.folio, i.participant_name AS "participantName", i.verification_code AS "verificationCode",
              i.pdf, b.event_name AS "eventName", b.filename_pattern AS "filenamePattern"
       FROM certificate_studio_issues i
       JOIN certificate_studio_batches b ON b.id = i.batch_id
       WHERE i.id = $1`,
      [id],
    );
    if (!issue) throw new NotFoundError("Certificado no encontrado.");
    return issue;
  }

  async getBatchPdfs(id) {
    const { rows } = await this.pool.query(
      "SELECT folio, pdf FROM certificate_studio_issues WHERE batch_id = $1 ORDER BY position",
      [id],
    );
    if (!rows.length) throw new NotFoundError("Emisión no encontrada.");
    return rows;
  }

  async verify({ token, code }) {
    let rows;
    if (token) {
      ({ rows } = await this.pool.query(
        `SELECT i.id, i.folio, i.status, (i.is_demo OR b.is_demo) AS "isDemo", i.participant_name AS "participantName",
                i.issued_at AS "issuedAt", r.name
         FROM certificate_studio_issues i JOIN certificate_studio_batches b ON b.id = i.batch_id
         JOIN certificate_studio_revisions r ON r.template_id = b.template_id AND r.revision = b.revision
         WHERE i.token_hash = $1`,
        [digest(token)],
      ));
    } else {
      ({ rows } = await this.pool.query(
        `SELECT i.id, i.folio, i.status, (i.is_demo OR b.is_demo) AS "isDemo", i.participant_name AS "participantName",
                i.issued_at AS "issuedAt", r.name
         FROM certificate_studio_issues i JOIN certificate_studio_batches b ON b.id = i.batch_id
         JOIN certificate_studio_revisions r ON r.template_id = b.template_id AND r.revision = b.revision
         WHERE i.verification_code = $1`,
        [code.toUpperCase()],
      ));
    }
    const issue = rows[0];
    if (!issue) {
      await this.pool.query(
        "INSERT INTO certificate_studio_verifications (issue_id, result) VALUES (NULL, 'not_found')",
      ).catch(() => {});
      throw new NotFoundError("No se encontró un certificado para este código.");
    }
    const checkResult = issue.status === "revoked" ? "revoked" : (issue.isDemo ? "demo" : "issued");
    await this.pool.query(
      "INSERT INTO certificate_studio_verifications (issue_id, result) VALUES ($1, $2)",
      [issue.id, checkResult],
    ).catch(() => {});

    // Preserva el contrato exacto de 5 campos para certificados regulares (leer-qr.py),
    // incluyendo isDemo únicamente cuando es una emisión explícitamente de demostración.
    const response = {
      folio: issue.folio,
      status: issue.status,
      participantName: issue.participantName,
      issuedAt: issue.issuedAt,
      name: issue.name,
    };
    if (issue.isDemo) response.isDemo = true;
    return response;
  }

  async revoke(id, reason, actor) {
    return this.transaction(async (client) => {
      const { rows: [issue] } = await client.query(
        "SELECT id, folio, status FROM certificate_studio_issues WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!issue) throw new NotFoundError("Certificado no encontrado.");
      if (issue.status === "revoked") return issue;
      const { rows: [revoked] } = await client.query(
        `UPDATE certificate_studio_issues SET status = 'revoked', revoked_at = now(),
         revoked_by = $2, revocation_reason = $3 WHERE id = $1 RETURNING id, folio, status`,
        [id, actor.id, reason],
      );
      await this.record(client, actor, "certificate_issue", id, "revoke", { folio: issue.folio, reason });
      return revoked;
    });
  }

  async record(client, actor, entityType, entityId, action, afterState) {
    await this.audit.create({
      userId: actor.id,
      userEmail: actor.email,
      userRole: actor.role,
      entityType,
      entityId,
      action,
      afterState,
    }, client);
  }
}
