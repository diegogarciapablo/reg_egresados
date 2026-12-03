export class PgCommunityVoiceRepository {
  constructor(pool) {
    this.pool = pool;
  }

  // ==========================================
  // 1. BUZÓN DE OPINIONES Y PULSO DE LA CARRERA
  // ==========================================

  async createSuggestion({
    userId = null,
    isAnonymous = false,
    category = "general",
    aspectCurriculum = null,
    aspectFaculty = null,
    aspectInternships = null,
    aspectFacilities = null,
    aspectAdminProcesses = null,
    whatToKeep,
    whatToChange,
    wantsResponse = false,
    contactEmail = null,
  }) {
    const { rows } = await this.pool.query(
      `INSERT INTO career_suggestions (
        user_id, is_anonymous, category,
        aspect_curriculum, aspect_faculty, aspect_internships,
        aspect_facilities, aspect_admin_processes,
        what_to_keep, what_to_change, wants_response, contact_email
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        isAnonymous ? null : userId,
        Boolean(isAnonymous),
        category,
        aspectCurriculum,
        aspectFaculty,
        aspectInternships,
        aspectFacilities,
        aspectAdminProcesses,
        whatToKeep,
        whatToChange,
        Boolean(wantsResponse),
        contactEmail,
      ]
    );
    return rows[0];
  }

  async listSuggestions({ status = null, limit = 50, offset = 0 } = {}) {
    const params = [];
    let whereClause = "";
    if (status) {
      params.push(status);
      whereClause = `WHERE s.status = $${params.length}`;
    }

    const countQuery = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM career_suggestions s ${whereClause}`,
      params
    );
    const total = countQuery.rows[0]?.total || 0;

    params.push(limit, offset);
    const { rows } = await this.pool.query(
      `SELECT s.*, 
              u.email AS user_email,
              g.first_name, g.last_name, g.slug
       FROM career_suggestions s
       LEFT JOIN users u ON u.id = s.user_id AND s.is_anonymous = FALSE
       LEFT JOIN graduates g ON g.user_id = u.id
       ${whereClause}
       ORDER BY s.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return { total, suggestions: rows };
  }

  async getSuggestionById(id) {
    const { rows } = await this.pool.query(
      `SELECT s.*, u.email AS user_email, g.first_name, g.last_name
       FROM career_suggestions s
       LEFT JOIN users u ON u.id = s.user_id AND s.is_anonymous = FALSE
       LEFT JOIN graduates g ON g.user_id = u.id
       WHERE s.id = $1`,
      [id]
    );
    return rows[0] || null;
  }

  async updateSuggestion(id, { status, adminNotes, rejectionReason }) {
    const fields = [];
    const values = [];
    let idx = 1;

    if (status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(status);
    }
    if (adminNotes !== undefined) {
      fields.push(`admin_notes = $${idx++}`);
      values.push(adminNotes);
    }
    if (rejectionReason !== undefined) {
      fields.push(`rejection_reason = $${idx++}`);
      values.push(rejectionReason);
    }

    if (fields.length === 0) return this.getSuggestionById(id);

    values.push(id);
    const { rows } = await this.pool.query(
      `UPDATE career_suggestions
       SET ${fields.join(", ")}
       WHERE id = $${idx}
       RETURNING *`,
      values
    );
    return rows[0] || null;
  }

  async getCareerPulseStats() {
    const { rows } = await this.pool.query(
      `SELECT 
        COUNT(*)::int AS total_responses,
        ROUND(AVG(aspect_curriculum)::numeric, 2) AS avg_curriculum,
        ROUND(AVG(aspect_faculty)::numeric, 2) AS avg_faculty,
        ROUND(AVG(aspect_internships)::numeric, 2) AS avg_internships,
        ROUND(AVG(aspect_facilities)::numeric, 2) AS avg_facilities,
        ROUND(AVG(aspect_admin_processes)::numeric, 2) AS avg_admin_processes
       FROM career_suggestions
       WHERE aspect_curriculum IS NOT NULL`
    );
    return rows[0] || {
      total_responses: 0,
      avg_curriculum: null,
      avg_faculty: null,
      avg_internships: null,
      avg_facilities: null,
      avg_admin_processes: null,
    };
  }

  // ==========================================
  // 2. PROPUESTAS DE LA COMUNIDAD Y VOTACIÓN
  // ==========================================

  async listProposals({ status = null, currentUserId = null, sort = "votes" } = {}) {
    const params = [];
    let whereClause = "";
    if (status) {
      params.push(status);
      whereClause = `WHERE p.status = $${params.length}`;
    }

    let userVoteSelect = "FALSE AS has_voted_this_week";
    if (currentUserId) {
      params.push(currentUserId);
      userVoteSelect = `EXISTS (
        SELECT 1 FROM proposal_votes pv 
        WHERE pv.proposal_id = p.id 
          AND pv.user_id = $${params.length} 
          AND pv.created_at > NOW() - INTERVAL '7 days'
      ) AS has_voted_this_week`;
    }

    let orderBy = "p.votes_count DESC, p.created_at DESC";
    if (sort === "recent") {
      orderBy = "p.created_at DESC";
    }

    const { rows } = await this.pool.query(
      `SELECT p.*,
              ${userVoteSelect}
       FROM community_proposals p
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );
    return rows;
  }

  async getProposalById(id, currentUserId = null) {
    const params = [id];
    let userVoteSelect = "FALSE AS has_voted_this_week";
    if (currentUserId) {
      params.push(currentUserId);
      userVoteSelect = `EXISTS (
        SELECT 1 FROM proposal_votes pv 
        WHERE pv.proposal_id = p.id 
          AND pv.user_id = $2 
          AND pv.created_at > NOW() - INTERVAL '7 days'
      ) AS has_voted_this_week`;
    }

    const { rows } = await this.pool.query(
      `SELECT p.*, ${userVoteSelect}
       FROM community_proposals p
       WHERE p.id = $1`,
      params
    );
    return rows[0] || null;
  }

  async createProposal({
    originSuggestionId = null,
    title,
    description,
    category = "academico",
    viabilityTag = "carrera",
    status = "open",
  }) {
    const { rows } = await this.pool.query(
      `INSERT INTO community_proposals (
        origin_suggestion_id, title, description, category, viability_tag, status
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [originSuggestionId, title, description, category, viabilityTag, status]
    );

    if (originSuggestionId) {
      await this.pool.query(
        `UPDATE career_suggestions SET status = 'scaled_proposal' WHERE id = $1`,
        [originSuggestionId]
      );
    }

    return rows[0];
  }

  async updateProposal(id, {
    title,
    description,
    category,
    viabilityTag,
    status,
    officialResponse,
  }) {
    const current = await this.getProposalById(id);
    if (!current) return null;

    const fields = ["updated_at = NOW()"];
    const values = [];
    let idx = 1;

    if (title !== undefined) {
      fields.push(`title = $${idx++}`);
      values.push(title);
    }
    if (description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(description);
    }
    if (category !== undefined) {
      fields.push(`category = $${idx++}`);
      values.push(category);
    }
    if (viabilityTag !== undefined) {
      fields.push(`viability_tag = $${idx++}`);
      values.push(viabilityTag);
    }
    if (status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(status);
      if (status === "implemented" && !current.implemented_at) {
        fields.push("implemented_at = NOW()");
      }
    }
    if (officialResponse !== undefined) {
      fields.push(`official_response = $${idx++}`);
      values.push(officialResponse);
      fields.push("official_response_at = NOW()");
    }

    values.push(id);
    const { rows } = await this.pool.query(
      `UPDATE community_proposals
       SET ${fields.join(", ")}
       WHERE id = $${idx}
       RETURNING *`,
      values
    );

    return {
      updatedProposal: rows[0],
      wasJustImplemented: status === "implemented" && current.status !== "implemented",
    };
  }

  async hasUserVotedThisWeek(proposalId, userId) {
    const { rows } = await this.pool.query(
      `SELECT created_at 
       FROM proposal_votes 
       WHERE proposal_id = $1 AND user_id = $2 AND created_at > NOW() - INTERVAL '7 days'
       ORDER BY created_at DESC
       LIMIT 1`,
      [proposalId, userId]
    );
    if (rows.length > 0) {
      return { hasVoted: true, lastVoteAt: rows[0].created_at };
    }
    return { hasVoted: false, lastVoteAt: null };
  }

  async voteProposal(proposalId, userId) {
    await this.pool.query(
      `INSERT INTO proposal_votes (proposal_id, user_id) VALUES ($1, $2)`,
      [proposalId, userId]
    );
    const { rows } = await this.pool.query(
      `UPDATE community_proposals
       SET votes_count = votes_count + 1, updated_at = NOW()
       WHERE id = $1
       RETURNING votes_count`,
      [proposalId]
    );
    return rows[0]?.votes_count || 0;
  }

  async getProposalVoterUserIds(proposalId) {
    const { rows } = await this.pool.query(
      `SELECT DISTINCT user_id FROM proposal_votes WHERE proposal_id = $1`,
      [proposalId]
    );
    return rows.map((r) => r.user_id);
  }

  // ==========================================
  // 3. FORO DE AYUDA TÉCNICA (Q&A PERMANENTE)
  // ==========================================

  async listHelpRequests({
    technologyId = null,
    category = null,
    isResolved = null,
    search = null,
    limit = 20,
    offset = 0,
  } = {}) {
    const params = [];
    const whereConditions = [];

    if (technologyId) {
      params.push(technologyId);
      whereConditions.push(
        `EXISTS (SELECT 1 FROM community_help_technologies cht WHERE cht.request_id = r.id AND cht.technology_id = $${params.length})`
      );
    }
    if (category) {
      params.push(category);
      whereConditions.push(`r.category = $${params.length}`);
    }
    if (typeof isResolved === "boolean") {
      params.push(isResolved);
      whereConditions.push(`r.is_resolved = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      whereConditions.push(
        `(LOWER(r.title) LIKE $${params.length} OR LOWER(r.description) LIKE $${params.length})`
      );
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(" AND ")}` : "";

    const countQuery = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM community_help_requests r ${whereClause}`,
      params
    );
    const total = countQuery.rows[0]?.total || 0;

    params.push(limit, offset);
    const { rows } = await this.pool.query(
      `SELECT r.id, r.graduate_id, r.title, r.description, r.category,
              r.is_resolved, r.accepted_answer_id, r.answers_count, r.views_count,
              r.created_at, r.updated_at,
              g.first_name, g.last_name, g.slug, g.photo_url, g.is_faculty,
              u.email_verified,
              COALESCE(
                json_agg(
                  json_build_object('id', t.id, 'name', t.name, 'specialty', t.specialty)
                ) FILTER (WHERE t.id IS NOT NULL), '[]'
              ) AS technologies
       FROM community_help_requests r
       JOIN graduates g ON g.id = r.graduate_id
       JOIN users u ON u.id = g.user_id
       LEFT JOIN community_help_technologies cht ON cht.request_id = r.id
       LEFT JOIN technologies t ON t.id = cht.technology_id
       ${whereClause}
       GROUP BY r.id, g.id, u.id
       ORDER BY r.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return { total, requests: rows };
  }

  async getHelpRequestById(id, incrementViews = false) {
    if (incrementViews) {
      await this.pool.query(
        `UPDATE community_help_requests SET views_count = views_count + 1 WHERE id = $1`,
        [id]
      );
    }

    const { rows } = await this.pool.query(
      `SELECT r.id, r.graduate_id, r.title, r.description, r.category,
              r.is_resolved, r.accepted_answer_id, r.answers_count, r.views_count,
              r.created_at, r.updated_at,
              g.user_id, g.first_name, g.last_name, g.slug, g.photo_url, g.is_faculty,
              u.email_verified,
              COALESCE(
                json_agg(
                  json_build_object('id', t.id, 'name', t.name, 'specialty', t.specialty)
                ) FILTER (WHERE t.id IS NOT NULL), '[]'
              ) AS technologies
       FROM community_help_requests r
       JOIN graduates g ON g.id = r.graduate_id
       JOIN users u ON u.id = g.user_id
       LEFT JOIN community_help_technologies cht ON cht.request_id = r.id
       LEFT JOIN technologies t ON t.id = cht.technology_id
       WHERE r.id = $1
       GROUP BY r.id, g.id, u.id`,
      [id]
    );

    return rows[0] || null;
  }

  async getHelpRequestAnswers(requestId) {
    const { rows } = await this.pool.query(
      `SELECT a.id, a.request_id, a.graduate_id, a.content, a.is_accepted,
              a.created_at, a.updated_at,
              g.user_id, g.first_name, g.last_name, g.slug, g.photo_url, g.is_faculty,
              u.email_verified
       FROM community_help_answers a
       JOIN graduates g ON g.id = a.graduate_id
       JOIN users u ON u.id = g.user_id
       WHERE a.request_id = $1
       ORDER BY a.is_accepted DESC, a.created_at ASC`,
      [requestId]
    );
    return rows;
  }

  async createHelpRequest({ graduateId, title, description, category = "tecnico", technologyIds = [] }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `INSERT INTO community_help_requests (graduate_id, title, description, category)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [graduateId, title, description, category]
      );
      const request = rows[0];

      if (technologyIds && technologyIds.length > 0) {
        for (const techId of technologyIds) {
          await client.query(
            `INSERT INTO community_help_technologies (request_id, technology_id)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [request.id, techId]
          );
        }
      }

      await client.query("COMMIT");
      return request;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async createHelpAnswer({ requestId, graduateId, content }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `INSERT INTO community_help_answers (request_id, graduate_id, content)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [requestId, graduateId, content]
      );
      const answer = rows[0];

      await client.query(
        `UPDATE community_help_requests 
         SET answers_count = answers_count + 1, updated_at = NOW()
         WHERE id = $1`,
        [requestId]
      );

      await client.query("COMMIT");
      return answer;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async acceptHelpAnswer({ requestId, answerId, authorGraduateId }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      // Verificar que el request le pertenezca a authorGraduateId
      const reqRes = await client.query(
        `SELECT id, graduate_id FROM community_help_requests WHERE id = $1 FOR UPDATE`,
        [requestId]
      );
      if (reqRes.rows.length === 0) {
        throw new Error("Consulta no encontrada");
      }
      if (reqRes.rows[0].graduate_id !== authorGraduateId) {
        throw new Error("Solo el autor de la consulta puede marcar la solución aceptada");
      }

      // Marcar todas las demás respuestas como NO aceptadas y la elegida como aceptada
      await client.query(
        `UPDATE community_help_answers SET is_accepted = FALSE WHERE request_id = $1`,
        [requestId]
      );
      const answerRes = await client.query(
        `UPDATE community_help_answers SET is_accepted = TRUE WHERE id = $1 AND request_id = $2 RETURNING graduate_id`,
        [answerId, requestId]
      );
      if (answerRes.rows.length === 0) {
        throw new Error("Respuesta no encontrada para esta consulta");
      }
      const answerAuthorGraduateId = answerRes.rows[0].graduate_id;

      // Actualizar request con accepted_answer_id y is_resolved = true
      await client.query(
        `UPDATE community_help_requests 
         SET accepted_answer_id = $1, is_resolved = TRUE, updated_at = NOW()
         WHERE id = $2`,
        [answerId, requestId]
      );

      await client.query("COMMIT");
      return { success: true, answerAuthorGraduateId };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  // ==========================================
  // 4. RADIOGRAFÍA LABORAL PASIVA (KPIs & K-ANONIMATO)
  // ==========================================

  async getCareerRadiography() {
    // 1. Cobertura (solo perfiles y experiencias activas)
    const totalGraduatesRes = await this.pool.query(
      `SELECT COUNT(*)::int AS count
       FROM graduates g
       JOIN users u ON u.id = g.user_id
       WHERE g.is_active = TRUE AND u.is_active = TRUE`
    );
    const totalGraduates = totalGraduatesRes.rows[0]?.count || 0;

    const withExpRes = await this.pool.query(
      `SELECT COUNT(DISTINCT e.graduate_id)::int AS count
       FROM experiences e
       JOIN graduates g ON g.id = e.graduate_id
       JOIN users u ON u.id = g.user_id
       WHERE e.is_active = TRUE AND g.is_active = TRUE AND u.is_active = TRUE`
    );
    const graduatesWithExperiences = withExpRes.rows[0]?.count || 0;

    // Regla de privacidad K-Anonimato (mínimo 5 egresados con datos declarados)
    if (graduatesWithExperiences < 5) {
      return {
        insufficientData: true,
        totalGraduates,
        graduatesWithExperiences,
        threshold: 5,
        message: "Se requiere un mínimo de 5 perfiles con trayectoria laboral para publicar métricas agregadas.",
      };
    }

    // 2. Distribución en el área de TI sobre todas las experiencias laborales activas (software_it, related, other)
    const itRelationRes = await this.pool.query(
      `SELECT e.it_relation, COUNT(*)::int AS count
       FROM experiences e
       JOIN graduates g ON g.id = e.graduate_id
       JOIN users u ON u.id = g.user_id
       WHERE e.is_active = TRUE AND g.is_active = TRUE AND u.is_active = TRUE
       GROUP BY e.it_relation`
    );
    const itRelation = {
      software_it: 0,
      related: 0,
      other: 0,
    };
    for (const r of itRelationRes.rows) {
      if (itRelation[r.it_relation] !== undefined) {
        itRelation[r.it_relation] = r.count;
      }
    }

    // 3. Motivos para estar fuera del área
    const nonItReasonsRes = await this.pool.query(
      `SELECT e.non_it_reason, COUNT(*)::int AS count
       FROM experiences e
       JOIN graduates g ON g.id = e.graduate_id
       JOIN users u ON u.id = g.user_id
       WHERE e.is_active = TRUE AND g.is_active = TRUE AND u.is_active = TRUE
         AND e.it_relation = 'other' AND e.non_it_reason IS NOT NULL
       GROUP BY e.non_it_reason
       ORDER BY count DESC`
    );
    const nonItReasons = nonItReasonsRes.rows;

    // 4. Mediana / Rangos de tiempo hasta el primer empleo
    // Compara la fecha de graduación (año + mes opcional) con el primer start_date en experiences
    const firstJobTimesRes = await this.pool.query(
      `WITH first_jobs AS (
        SELECT 
          g.id,
          make_date(g.graduation_year, COALESCE(g.graduation_month, 12)::int, 1) AS grad_date,
          MIN(e.start_date) AS first_job_date
        FROM graduates g
        JOIN users u ON u.id = g.user_id
        JOIN experiences e ON e.graduate_id = g.id
        WHERE g.is_active = TRUE AND u.is_active = TRUE AND e.is_active = TRUE
          AND g.graduation_year IS NOT NULL AND e.start_date IS NOT NULL
        GROUP BY g.id, g.graduation_year, g.graduation_month
      )
      SELECT 
        CASE 
          WHEN first_job_date < grad_date THEN 'before_graduation'
          WHEN (EXTRACT(YEAR FROM age(first_job_date, grad_date)) * 12 + EXTRACT(MONTH FROM age(first_job_date, grad_date))) <= 3 THEN 'under_3_months'
          WHEN (EXTRACT(YEAR FROM age(first_job_date, grad_date)) * 12 + EXTRACT(MONTH FROM age(first_job_date, grad_date))) <= 6 THEN '3_to_6_months'
          WHEN (EXTRACT(YEAR FROM age(first_job_date, grad_date)) * 12 + EXTRACT(MONTH FROM age(first_job_date, grad_date))) <= 12 THEN '6_to_12_months'
          ELSE 'over_12_months'
        END AS time_bucket,
        COUNT(*)::int AS count
      FROM first_jobs
      GROUP BY time_bucket`
    );

    const timeToFirstJob = {
      before_graduation: 0,
      under_3_months: 0,
      "3_to_6_months": 0,
      "6_to_12_months": 0,
      over_12_months: 0,
    };
    for (const row of firstJobTimesRes.rows) {
      if (timeToFirstJob[row.time_bucket] !== undefined) {
        timeToFirstJob[row.time_bucket] = row.count;
      }
    }

    // 5. Top 5 roles más frecuentes (campo position en la base de datos)
    const topRolesRes = await this.pool.query(
      `SELECT e.position AS role, COUNT(*)::int AS count
       FROM experiences e
       JOIN graduates g ON g.id = e.graduate_id
       JOIN users u ON u.id = g.user_id
       WHERE e.is_active = TRUE AND g.is_active = TRUE AND u.is_active = TRUE
         AND e.position IS NOT NULL AND TRIM(e.position) != ''
       GROUP BY e.position
       ORDER BY count DESC
       LIMIT 5`
    );

    // 6. Top 5 tecnologías vinculadas a egresados con experiencia
    const topTechRes = await this.pool.query(
      `SELECT t.name, COUNT(*)::int AS count
       FROM graduate_technologies gt
       JOIN technologies t ON t.id = gt.technology_id
       WHERE t.is_active = TRUE
         AND gt.graduate_id IN (
           SELECT DISTINCT e.graduate_id
           FROM experiences e
           JOIN graduates g ON g.id = e.graduate_id
           JOIN users u ON u.id = g.user_id
           WHERE e.is_active = TRUE AND g.is_active = TRUE AND u.is_active = TRUE
         )
       GROUP BY t.name
       ORDER BY count DESC
       LIMIT 5`
    );

    return {
      insufficientData: false,
      totalGraduates,
      graduatesWithExperiences,
      coveragePercentage: totalGraduates > 0 ? Math.round((graduatesWithExperiences / totalGraduates) * 100) : 0,
      itRelation,
      nonItReasons,
      timeToFirstJob,
      topRoles: topRolesRes.rows,
      topTechnologies: topTechRes.rows,
    };
  }
}
