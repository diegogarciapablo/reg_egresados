import { env } from "../../../../config/env.js";
import { PostgraduateProgram } from "../../../../domain/postgraduate/PostgraduateProgram.js";

const PROGRAM_TYPES = [
  ["diploma", "diplomado"],
  ["master", "maestria"],
  ["specialty", "especialidad"],
  ["course", "curso"],
  ["short_course", "curso_corto", "cursos_cortos"],
];

const PROGRAM_STATUSES = [
  ["open", "abierto"],
  ["coming_soon", "proximo"],
  ["in_progress", "en_curso"],
  ["closed", "finalizado"],
];

function slugify(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toProgram(row, images = [], technologies = []) {
  if (!row) return null;
  return new PostgraduateProgram({
    id: row.id,
    slug: row.slug,
    title: row.title,
    programType: row.program_type,
    modality: row.modality,
    description: row.description,
    objective: row.objective,
    durationText: row.duration_text,
    academicHours: row.academic_hours,
    credits: row.credits,
    scheduleInfo: row.schedule_info,
    startDate: row.start_date,
    enrollmentDeadline: row.enrollment_deadline,
    requirements: row.requirements,
    whatsappNumber: row.whatsapp_number,
    externalRegistrationUrl: row.external_registration_url,
    contactEmail: row.contact_email,
    brochurePdfUrl: row.brochure_pdf_url,
    status: row.status,
    isActive: row.is_active,
    notificationSentAt: row.notification_sent_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    images,
    technologies,
  });
}

export class PgPostgraduateRepository {
  constructor(pool, emailService = null, { pushService = null } = {}) {
    this.pool = pool;
    this.emailService = emailService;
    this.pushService = pushService;
  }

  async list({ type, status, technology, search, page = 1, limit = 12, includeInactive = false }) {
    const conditions = [];
    const values = [];
    let index = 1;

    if (!includeInactive) {
      conditions.push(`p.is_active = TRUE`);
    }

    if (type) {
      conditions.push(`p.program_type = ANY($${index}::text[])`);
      values.push(PROGRAM_TYPES.find((types) => types.includes(type)) ?? [type]);
      index += 1;
    }

    if (status) {
      conditions.push(`p.status = ANY($${index}::text[])`);
      values.push(PROGRAM_STATUSES.find((statuses) => statuses.includes(status)) ?? [status]);
      index += 1;
    }

    if (technology) {
      conditions.push(`EXISTS (
        SELECT 1 FROM postgraduate_program_technologies ppt
        JOIN technologies t ON t.id = ppt.technology_id
        WHERE ppt.program_id = p.id AND (t.slug = $${index} OR t.name ILIKE $${index})
      )`);
      values.push(technology);
      index += 1;
    }

    if (search) {
      const term = `%${search.trim()}%`;
      conditions.push(`(p.title ILIKE $${index} OR p.description ILIKE $${index} OR p.objective ILIKE $${index})`);
      values.push(term);
      index += 1;
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await this.pool.query(
      `SELECT COUNT(*) FROM postgraduate_programs p ${whereClause}`,
      values
    );
    const total = Number(countRes.rows[0]?.count || 0);

    const offset = (page - 1) * limit;
    const dataValues = [...values, limit, offset];

    const { rows } = await this.pool.query(
      `SELECT p.*,
        (
          SELECT json_agg(json_build_object(
            'id', ppi.id,
            'imageUrl', ppi.image_url,
            'imageType', ppi.image_type,
            'title', ppi.title,
            'description', ppi.description,
            'displayOrder', ppi.display_order
          ) ORDER BY ppi.display_order ASC, ppi.created_at ASC)
          FROM postgraduate_program_images ppi
          WHERE ppi.program_id = p.id
        ) AS images_json,
        (
          SELECT json_agg(json_build_object(
            'id', t.id,
            'name', t.name,
            'slug', t.slug,
            'specialty', t.specialty
          ))
          FROM postgraduate_program_technologies ppt
          JOIN technologies t ON t.id = ppt.technology_id
          WHERE ppt.program_id = p.id AND t.is_active = TRUE
        ) AS technologies_json
       FROM postgraduate_programs p
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${index} OFFSET $${index + 1}`,
      dataValues
    );

    const items = rows.map((r) => {
      const imgs = Array.isArray(r.images_json) ? r.images_json : [];
      const techs = Array.isArray(r.technologies_json) ? r.technologies_json : [];
      return toProgram(r, imgs, techs);
    });

    return {
      items,
      total,
      page,
      limit,
    };
  }

  async findBySlugOrId(slugOrId, includeInactive = false) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    let condition = "p.slug = $1";
    if (isUuid) {
      condition = "(p.slug = $1 OR p.id = $1::uuid)";
    }

    const activeClause = includeInactive ? "" : "AND p.is_active = TRUE";

    const { rows } = await this.pool.query(
      `SELECT p.* FROM postgraduate_programs p WHERE ${condition} ${activeClause}`,
      [slugOrId]
    );

    if (!rows.length) return null;
    const row = rows[0];

    const [imagesRes, techsRes] = await Promise.all([
      this.pool.query(
        `SELECT id, image_url AS "imageUrl", image_type AS "imageType", title, description, display_order AS "displayOrder"
         FROM postgraduate_program_images
         WHERE program_id = $1
         ORDER BY display_order ASC, created_at ASC`,
        [row.id]
      ),
      this.pool.query(
        `SELECT t.id, t.name, t.slug, t.specialty
         FROM postgraduate_program_technologies ppt
         JOIN technologies t ON t.id = ppt.technology_id
         WHERE ppt.program_id = $1 AND t.is_active = TRUE`,
        [row.id]
      ),
    ]);

    return toProgram(row, imagesRes.rows, techsRes.rows);
  }

  async create(data, creatorUserId = null) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      let finalSlug = data.slug ? slugify(data.slug) : slugify(data.title);
      if (!finalSlug) finalSlug = `posgrado-${Date.now()}`;

      // Verificar unicidad de slug
      const checkRes = await client.query(`SELECT 1 FROM postgraduate_programs WHERE slug = $1`, [finalSlug]);
      if (checkRes.rows.length) {
        finalSlug = `${finalSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const insertRes = await client.query(
        `INSERT INTO postgraduate_programs (
          slug, title, program_type, modality, description, objective,
          duration_text, academic_hours, credits, schedule_info, start_date,
          enrollment_deadline, requirements, whatsapp_number,
          external_registration_url, contact_email, brochure_pdf_url,
          status, is_active, created_by
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
        ) RETURNING *`,
        [
          finalSlug,
          data.title,
          data.programType || "diploma",
          data.modality || "100% Virtual",
          data.description,
          data.objective || null,
          data.durationText || null,
          data.academicHours || 800,
          data.credits || 20,
          data.scheduleInfo || null,
          data.startDate || null,
          data.enrollmentDeadline || null,
          data.requirements || null,
          data.whatsappNumber || null,
          data.externalRegistrationUrl || null,
          data.contactEmail || null,
          data.brochurePdfUrl || null,
          data.status || "open",
          data.isActive !== undefined ? Boolean(data.isActive) : true,
          creatorUserId || null,
        ]
      );

      const created = insertRes.rows[0];

      // Insertar tags de tecnologías
      if (Array.isArray(data.technologyIds) && data.technologyIds.length) {
        for (const techId of data.technologyIds) {
          await client.query(
            `INSERT INTO postgraduate_program_technologies (program_id, technology_id)
             SELECT $1, id FROM technologies WHERE id = $2
             ON CONFLICT DO NOTHING`,
            [created.id, techId]
          );
        }
      }

      await client.query("COMMIT");
      return this.findBySlugOrId(created.id, true);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async update(id, data) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const fields = [];
      const values = [];
      let index = 1;

      const map = {
        title: "title",
        programType: "program_type",
        modality: "modality",
        description: "description",
        objective: "objective",
        durationText: "duration_text",
        academicHours: "academic_hours",
        credits: "credits",
        scheduleInfo: "schedule_info",
        startDate: "start_date",
        enrollmentDeadline: "enrollment_deadline",
        requirements: "requirements",
        whatsappNumber: "whatsapp_number",
        externalRegistrationUrl: "external_registration_url",
        contactEmail: "contact_email",
        brochurePdfUrl: "brochure_pdf_url",
        status: "status",
        isActive: "is_active",
      };

      if (data.slug) {
        const nextSlug = slugify(data.slug);
        fields.push(`slug = $${index}`);
        values.push(nextSlug);
        index += 1;
      }

      for (const [key, col] of Object.entries(map)) {
        if (data[key] !== undefined) {
          fields.push(`${col} = $${index}`);
          values.push(data[key]);
          index += 1;
        }
      }

      if (fields.length) {
        fields.push(`updated_at = NOW()`);
        values.push(id);
        await client.query(
          `UPDATE postgraduate_programs SET ${fields.join(", ")} WHERE id = $${index}`,
          values
        );
      }

      if (Array.isArray(data.technologyIds)) {
        await client.query(`DELETE FROM postgraduate_program_technologies WHERE program_id = $1`, [id]);
        for (const techId of data.technologyIds) {
          await client.query(
            `INSERT INTO postgraduate_program_technologies (program_id, technology_id)
             SELECT $1, id FROM technologies WHERE id = $2
             ON CONFLICT DO NOTHING`,
            [id, techId]
          );
        }
      }

      await client.query("COMMIT");
      return this.findBySlugOrId(id, true);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async addImage(programId, { imageUrl, imageType = "module", title = null, description = null, displayOrder = 0 }) {
    const { rows } = await this.pool.query(
      `INSERT INTO postgraduate_program_images (
        program_id, image_url, image_type, title, description, display_order
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, image_url AS "imageUrl", image_type AS "imageType", title, description, display_order AS "displayOrder"`,
      [programId, imageUrl, imageType, title, description, displayOrder]
    );
    return rows[0];
  }

  async deleteImage(imageId) {
    const { rows } = await this.pool.query(
      `DELETE FROM postgraduate_program_images WHERE id = $1 RETURNING *`,
      [imageId]
    );
    return rows[0] || null;
  }

  async notifyGraduates(programId, { customTitle = null, customMessage = null } = {}) {
    const program = await this.findBySlugOrId(programId, true);
    if (!program) {
      throw new Error("Programa de posgrado no encontrado");
    }

    const { rows: graduates } = await this.pool.query(
      `SELECT u.id AS user_id, u.email, g.first_name, g.last_name
       FROM users u
       JOIN graduates g ON g.user_id = u.id
       WHERE u.is_active = TRUE AND u.role = 'graduate'`
    );

    const title = customTitle || `Nuevo Posgrado en Informática: ${program.title}`;
    const message = customMessage ||
      `Se ha publicado la convocatoria oficial para "${program.title}" (${program.durationText || '6 meses'}, modalidad ${program.modality}). ¡Revisa los módulos y solicita informes!`;
    const linkUrl = `/posgrados/${program.slug}`;

    let insertedNotifications = [];
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const inserted = await client.query(
        `INSERT INTO notifications (user_id, title, message, type, link)
         SELECT user_id, $2, $3, 'info', $4 FROM unnest($1::uuid[]) AS recipients(user_id)
         RETURNING id, user_id`,
        [graduates.map(graduate => graduate.user_id), title, message, linkUrl],
      );
      insertedNotifications = inserted.rows || [];

      await client.query(
        `UPDATE postgraduate_programs SET notification_sent_at = NOW() WHERE id = $1`,
        [programId]
      );

      await client.query("COMMIT");

    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    if (this.pushService?.isEnabled?.() && insertedNotifications.length > 0) {
      void Promise.all(
        insertedNotifications.map((row) =>
          this.pushService.sendToUser(row.user_id, {
            notificationId: row.id,
            title,
            body: message,
            url: linkUrl,
            tag: `posgrado-${program.id}`,
          }).catch(() => {})
        )
      );
    }

    let emailsSent = 0;
    let emailsFailed = 0;
    if (this.emailService?.hasSmtp) {
      for (const graduate of graduates) {
        try {
          await this.emailService.sendNotificationEmail({
            to: graduate.email,
            name: `${graduate.first_name} ${graduate.last_name}`,
            title,
            message,
            link: new URL(linkUrl, env.frontendUrl).href,
          });
          emailsSent += 1;
        } catch {
          emailsFailed += 1;
        }
      }
    }
    return {
      totalNotified: graduates.length,
      notificationSentAt: new Date(),
      emailsSent,
      emailsFailed,
      emailEnabled: Boolean(this.emailService?.hasSmtp),
    };
  }
}
