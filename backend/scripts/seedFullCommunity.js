import { pool } from "../src/config/database.js";

export async function runFullCommunitySeed() {
  console.log("=== INICIANDO SEMILLA COMPLETA DE COMUNIDAD, VOZ Y TRAYECTORIA ===");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. OBTENER GRADUADOS Y USUARIOS
    const gradsRes = await client.query(`
      SELECT g.id AS graduate_id, g.user_id, g.first_name, g.last_name, u.email
      FROM graduates g
      JOIN users u ON u.id = g.user_id
      ORDER BY g.created_at ASC
    `);
    const graduates = gradsRes.rows;
    console.log(`Graduados encontrados en el sistema: ${graduates.length}`);

    if (graduates.length < 2) {
      throw new Error("Se necesitan al menos 2 perfiles de graduados en el sistema.");
    }

    // 2. ACTUALIZAR DOCENTES Y MESES DE GRADUACIÓN
    // Marcaremos a 3 graduados como Docentes de la carrera
    const facultyCount = Math.min(3, graduates.length);
    for (let i = 0; i < facultyCount; i++) {
      await client.query(`
        UPDATE graduates 
        SET is_faculty = TRUE, 
            graduation_month = $1
        WHERE id = $2
      `, [((i * 4 + 6) % 12) + 1, graduates[i].graduate_id]);
    }
    console.log(`${facultyCount} perfiles actualizados con distintivo oficial de Docente (is_faculty = true).`);

    // Actualizar mes de graduación en los demás
    for (let i = facultyCount; i < graduates.length; i++) {
      const month = (i % 2 === 0) ? 6 : 12; // Julio o Diciembre
      await client.query(`
        UPDATE graduates 
        SET graduation_month = COALESCE(graduation_month, $1)
        WHERE id = $2
      `, [month, graduates[i].graduate_id]);
    }

    // Asegurar que varios usuarios tengan email_verified = true para poder votar y participar
    await client.query(`UPDATE users SET email_verified = TRUE WHERE email_verified = FALSE`);
    console.log("Correos electrónicos verificados para pruebas completas de votación.");

    // Asegurar que el perfil del administrador tenga tecnologías y resumen profesional completo
    const adminGradRes = await client.query(`
      SELECT g.id FROM graduates g JOIN users u ON u.id = g.user_id WHERE u.role = 'admin' LIMIT 1
    `);
    if (adminGradRes.rows.length > 0) {
      const adminGradId = adminGradRes.rows[0].id;
      const techList = await client.query(`SELECT id FROM technologies LIMIT 5`);
      for (let i = 0; i < techList.rows.length; i++) {
        await client.query(`
          INSERT INTO graduate_technologies (graduate_id, technology_id, proficiency, display_order)
          VALUES ($1, $2, 5, $3)
          ON CONFLICT (graduate_id, technology_id) DO NOTHING
        `, [adminGradId, techList.rows[i].id, i]);
      }
      await client.query(`
        UPDATE graduates 
        SET professional_summary = COALESCE(professional_summary, 'Ingeniero de Sistemas y Administrador del Portal de Egresados.'),
            photo_url = COALESCE(photo_url, '/assets/default-avatar.png'),
            graduation_year = COALESCE(graduation_year, 2020),
            graduation_month = COALESCE(graduation_month, 12)
        WHERE id = $1
      `, [adminGradId]);
      console.log("Perfil del administrador completado con tecnologías y datos de carrera.");
    }

    // 3. ENRIQUECER EXPERIENCIAS LABORALES PARA RADIOGRAFÍA LABORAL
    // Distribuir entre software_it, related y other para mostrar gráficos realistas
    const expsRes = await client.query(`SELECT id, position FROM experiences ORDER BY id ASC`);
    const experiences = expsRes.rows;
    console.log(`Experiencias encontradas: ${experiences.length}`);

    for (let i = 0; i < experiences.length; i++) {
      const expId = experiences[i].id;
      if (i % 6 === 0) {
        // Rol relacionado
        await client.query(`
          UPDATE experiences 
          SET it_relation = 'related', non_it_reason = NULL 
          WHERE id = $1
        `, [expId]);
      } else if (i % 9 === 0) {
        // Otra área fuera de informática
        const reason = (i % 2 === 0) ? 'better_salary' : 'few_local_jobs';
        await client.query(`
          UPDATE experiences 
          SET it_relation = 'other', non_it_reason = $1 
          WHERE id = $2
        `, [reason, expId]);
      } else {
        // Área TI / Software pura
        await client.query(`
          UPDATE experiences 
          SET it_relation = 'software_it', non_it_reason = NULL 
          WHERE id = $1
        `, [expId]);
      }
    }
    console.log("Experiencias laborales enriquecidas con categorías TI, Relacionado y Otro área.");

    // 4. SEMILLA DE PROPUESTAS COMUNITARIAS Y VOTOS
    await client.query(`DELETE FROM proposal_votes`);
    await client.query(`DELETE FROM community_proposals`);

    const proposalsData = [
      {
        title: "Ampliación de entornos cloud y GPUs dedicadas para materias de IA y Big Data",
        description: "Se propone habilitar créditos cloud en AWS/GCP o servidores con GPUs dedicadas en el campus para que los estudiantes de semestres avanzados puedan entrenar arquitecturas de Deep Learning sin verse limitados por hardware local.",
        category: "academico",
        viabilityTag: "carrera",
        status: "open",
        votesCount: 26,
        officialResponse: null,
        implementedAt: null,
      },
      {
        title: "Ciclo permanente de preparación para entrevistas técnicas y algoritmos en empresas remotas",
        description: "Organizar talleres prácticos bimensuales de algoritmos, estructuras de datos avanzadas (estilo LeetCode) y arquitectura de sistemas en inglés, liderados por egresados que ya trabajan en empresas internacionales de software.",
        category: "laboral",
        viabilityTag: "facultad",
        status: "planned",
        votesCount: 42,
        officialResponse: "La Dirección de Carrera ha aprobado la iniciativa para iniciarse en el primer semestre 2027 en conjunto con la Sociedad Científica Alumni.",
        implementedAt: null,
      },
      {
        title: "Actualización de laboratorios con switches gestionables y fibra óptica para Redes",
        description: "Modernización de los bancos de prueba de redes y telecomunicaciones con switches administrables capa 2/3 y módulos SFP para prácticas reales de enrutamiento y seguridad.",
        category: "infraestructura",
        viabilityTag: "universidad",
        status: "implemented",
        votesCount: 58,
        officialResponse: "Equipamiento adquirido e instalado exitosamente en el Laboratorio 3 de Informática. Ya se encuentra operativo para las materias de Redes de Computadoras.",
        implementedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // hace 15 días
      },
      {
        title: "Creación de un repositorio institucional de proyectos de grado de código abierto",
        description: "Publicar en un portal abierto con licencias libres (MIT/GPL) el código fuente y artefactos de las mejores tesis y proyectos de grado para servir de base a nuevas investigaciones.",
        category: "academico",
        viabilityTag: "carrera",
        status: "in_review",
        votesCount: 19,
        officialResponse: "En análisis por la comisión académica para resguardar la autoría intelectual de los egresados.",
        implementedAt: null,
      },
      {
        title: "Alianza con incubadoras y aceleradoras de base tecnológica para proyectos finales",
        description: "Vincular los proyectos de fin de carrera con fondos de capital semilla y programas de incubación tecnológica para convertir tesis destacadas en startups reales.",
        category: "laboral",
        viabilityTag: "externo",
        status: "open",
        votesCount: 31,
        officialResponse: null,
        implementedAt: null,
      },
      {
        title: "Financiamiento del 100% para viajes a congresos internacionales de estudiantes",
        description: "Bolsa de fondos para cubrir pasajes y estadías completas a conferencias en el extranjero a cualquier estudiante que presente un póster.",
        category: "academico",
        viabilityTag: "universidad",
        status: "discarded",
        votesCount: 9,
        officialResponse: "La normativa presupuestaria de la universidad no permite financiamiento total por limitaciones de recursos corrientes; no obstante, se mantiene el apoyo del 50% en viáticos para ponencias aprobadas.",
        implementedAt: null,
      },
    ];

    for (const p of proposalsData) {
      const insRes = await client.query(`
        INSERT INTO community_proposals 
        (title, description, category, viability_tag, status, votes_count, official_response, official_response_at, implemented_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id
      `, [
        p.title,
        p.description,
        p.category,
        p.viabilityTag,
        p.status,
        p.votesCount,
        p.officialResponse,
        p.officialResponse ? new Date() : null,
        p.implementedAt,
      ]);
      const proposalId = insRes.rows[0].id;

      // Registrar votos históricos para los usuarios existentes
      const voterUsers = graduates.slice(0, Math.min(graduates.length, 5));
      for (const vUser of voterUsers) {
        await client.query(`
          INSERT INTO proposal_votes (proposal_id, user_id, created_at)
          VALUES ($1, $2, NOW() - INTERVAL '3 days')
        `, [proposalId, vUser.user_id]);
      }
    }
    console.log("6 propuestas comunitarias y votos históricos insertados.");

    // 5. SEMILLA DE CONSULTAS Y RESPUESTAS DEL FORO (Q&A PERMANENTE)
    await client.query(`DELETE FROM community_help_technologies`);
    await client.query(`DELETE FROM community_help_answers`);
    await client.query(`DELETE FROM community_help_requests`);

    // Tecnologías disponibles
    const techMap = {};
    const techRows = (await client.query(`SELECT id, LOWER(name) AS name FROM technologies`)).rows;
    for (const t of techRows) {
      techMap[t.name] = t.id;
    }

    const qaData = [
      {
        authorIdx: 0, // Docente
        title: "Recomendaciones para configurar CI/CD con GitHub Actions y Docker hacia VPS Debian",
        description: "Estoy montando el flujo de despliegue continuo para una aplicación cliente-servidor en un VPS con Ubuntu/Debian. ¿Qué buenas prácticas sugieren para manejar las credenciales y reiniciar contenedores sin cortes de servicio?",
        category: "tecnico",
        isResolved: true,
        viewsCount: 68,
        techs: ["docker", "git", "linux"],
        answers: [
          {
            authorIdx: 1, // Docente / Egresado
            content: "Te recomiendo utilizar GitHub Secrets para almacenar la clave SSH y las variables sensibles (.env). En el pipeline utilizas la acción 'appleboy/ssh-action' para conectarte al servidor y ejecutar:\n\n```bash\ndocker compose pull\ndocker compose up -d --remove-orphans\n```\n\nSi además pones un proxy inverso con Nginx delante, el corte es de menos de un segundo.",
            isAccepted: true,
          },
          {
            authorIdx: 2,
            content: "Un detalle fundamental: asegúrate de no usar 'latest' en producción; etiqueta tus imágenes con el commit SHA (${{ github.sha }}) para poder hacer rollback inmediato si algo falla.",
            isAccepted: false,
          },
        ],
      },
      {
        authorIdx: 1,
        title: "¿Qué ruta de certificación Cloud recomiendan para perfiles Backend (AWS vs GCP)?",
        description: "Quiero proyectarme hacia trabajo remoto para empresas del exterior. ¿Conviene empezar por AWS Solutions Architect Associate o por el Associate Cloud Engineer de Google Cloud?",
        category: "posgrado",
        isResolved: true,
        viewsCount: 94,
        techs: ["aws", "python"],
        answers: [
          {
            authorIdx: 3,
            content: "Para empleabilidad global inmediata, AWS sigue acumulando más del 65% de las búsquedas en LinkedIn y ofertas de startups. El examen Solutions Architect Associate (SAA-C03) te da una visión completísima de redes, almacenamiento y computación resiliente. GCP es excelente si tu foco futuro es Data Engineering o Machine Learning.",
            isAccepted: true,
          },
        ],
      },
      {
        authorIdx: 2,
        title: "Consejos para abordar entrevistas de Live Coding y Algoritmos en inglés para puestos remotos",
        description: "Tengo mi primera entrevista técnica en vivo la próxima semana para una empresa de software de Canadá. ¿Qué metodología sugieren para comunicar el razonamiento en voz alta mientras resuelvo el problema?",
        category: "laboral",
        isResolved: false,
        viewsCount: 112,
        techs: ["javascript", "react"],
        answers: [
          {
            authorIdx: 0, // Docente
            content: "Aplica la metodología REACTO:\n1. Repeat: Repite el problema con tus palabras para confirmar entendimiento.\n2. Examples: Pide o escribe 2 ejemplos con casos borde (arrays vacíos, nulos).\n3. Approach: Explica tu estrategia y su complejidad Big-O ANTES de escribir código.\n4. Code: Escribe código limpio y nombra variables descriptivas.\n5. Test: Simula la ejecución paso a paso con los ejemplos.\n6. Optimize: Analiza cómo mejorarías memoria o tiempo.",
            isAccepted: false,
          },
          {
            authorIdx: 4,
            content: "Practica en plataformas como Pramp o entrevistate con compañeros en inglés. El entrevistador valora mucho más ver cómo respondes ante la duda que llegar a la solución óptima en silencio.",
            isAccepted: false,
          },
        ],
      },
      {
        authorIdx: 3,
        title: "Migraciones de esquemas en PostgreSQL en producción sin bloqueo de tablas grandes",
        description: "Tenemos una tabla con más de 2 millones de filas y necesitamos añadir un nuevo índice y una columna con valor por defecto. ¿Cómo evitar bloquear escrituras durante el deploy?",
        category: "tecnico",
        isResolved: true,
        viewsCount: 53,
        techs: ["sql", "nodejs"],
        answers: [
          {
            authorIdx: 1,
            content: "Para el índice, utiliza siempre `CREATE INDEX CONCURRENTLY idx_nombre ON tabla(columna)`. Para la columna con default en Postgres 11+, un `ALTER TABLE ADD COLUMN ... DEFAULT valor` no reescribe la tabla (es instantáneo). Evita hacer operaciones con locks exclusivos dentro de transacciones largas.",
            isAccepted: true,
          },
        ],
      },
      {
        authorIdx: 4,
        title: "¿Qué posgrados o maestrías en Inteligencia Artificial y Ciencia de Datos recomiendan en la región?",
        description: "Quiero especializarme en Machine Learning aplicado. ¿Recomiendan cursar la maestría local o programas virtuales internacionales con doble titulación?",
        category: "posgrado",
        isResolved: false,
        viewsCount: 76,
        techs: ["python"],
        answers: [
          {
            authorIdx: 0, // Docente
            content: "Revisa la oferta de la UAJMS en conjunto con la Universidad de Buenos Aires (UBA) y convenios con universidades europeas. Si tu meta es investigación, busca programas acreditados por CONEAU/MERCOSUR que tengan laboratorios activos.",
            isAccepted: false,
          },
        ],
      },
    ];

    for (const q of qaData) {
      const authorId = graduates[q.authorIdx % graduates.length].graduate_id;
      const reqRes = await client.query(`
        INSERT INTO community_help_requests 
        (graduate_id, title, description, category, is_resolved, answers_count, views_count)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
      `, [authorId, q.title, q.description, q.category, q.isResolved, q.answers.length, q.viewsCount]);
      const reqId = reqRes.rows[0].id;

      // Vincular tecnologías
      for (const tName of q.techs) {
        const tId = techMap[tName];
        if (tId) {
          await client.query(`
            INSERT INTO community_help_technologies (request_id, technology_id)
            VALUES ($1, $2) ON CONFLICT DO NOTHING
          `, [reqId, tId]);
        }
      }

      // Respuestas
      for (const ans of q.answers) {
        const ansAuthorId = graduates[ans.authorIdx % graduates.length].graduate_id;
        const ansRes = await client.query(`
          INSERT INTO community_help_answers (request_id, graduate_id, content, is_accepted)
          VALUES ($1, $2, $3, $4)
          RETURNING id
        `, [reqId, ansAuthorId, ans.content, ans.isAccepted]);

        if (ans.isAccepted) {
          await client.query(`
            UPDATE community_help_requests SET accepted_answer_id = $1 WHERE id = $2
          `, [ansRes.rows[0].id, reqId]);
        }
      }
    }
    console.log("5 consultas técnicas completas con respuestas e insignias creadas.");

    // 6. SEMILLA DEL BUZÓN Y PULSO DE LA CARRERA
    await client.query(`DELETE FROM career_suggestions`);

    const suggestionsData = [
      {
        curriculum: 4, faculty: 5, internships: 4, facilities: 4, admin: 4,
        category: "academico",
        keep: "La sólida formación en pensamiento algorítmico, matemática discreta y bases de datos relacionales.",
        change: "Incorporar frameworks modernos de la industria (FastAPI, React, Docker) desde semestres intermedios.",
        wantsResponse: true,
        isAnon: false,
      },
      {
        curriculum: 5, faculty: 4, internships: 3, facilities: 3, admin: 3,
        category: "practicas",
        keep: "La calidad humana y compromiso de los docentes titulares de la especialidad.",
        change: "Establecer convenios formales de pasantías con empresas nacionales e internacionales de trabajo remoto.",
        wantsResponse: false,
        isAnon: true,
      },
      {
        curriculum: 4, faculty: 5, internships: 4, facilities: 4, admin: 3,
        category: "infraestructura",
        keep: "Los laboratorios de computación y el acceso a la red de fibra óptica.",
        change: "Aumentar los horarios de apertura de laboratorios fuera de horas de clase para grupos de estudio.",
        wantsResponse: false,
        isAnon: false,
      },
      {
        curriculum: 4, faculty: 4, internships: 4, facilities: 3, admin: 4,
        category: "docencia",
        keep: "La exigencia en los proyectos de materia y defensas frente a tribunal.",
        change: "Fomentar que más docentes incentiven la publicación de papers científicos en congresos internacionales.",
        wantsResponse: true,
        isAnon: false,
      },
      {
        curriculum: 5, faculty: 5, internships: 4, facilities: 4, admin: 4,
        category: "general",
        keep: "El prestigio de los egresados de Informática de la UAJMS en el mercado laboral.",
        change: "Organizar hackathones anuales interuniversitarias con patrocinio de empresas de software.",
        wantsResponse: false,
        isAnon: true,
      },
      {
        curriculum: 4, faculty: 4, internships: 3, facilities: 4, admin: 3,
        category: "tramites",
        keep: "El apoyo de los directores de tesis en la fase final.",
        change: "Digitalizar completamente el seguimiento de trámites de titulación y evitar presentación de carpetas físicas duplicadas.",
        wantsResponse: true,
        isAnon: false,
      },
    ];

    for (let i = 0; i < suggestionsData.length; i++) {
      const s = suggestionsData[i];
      const user = graduates[i % graduates.length];
      await client.query(`
        INSERT INTO career_suggestions 
        (user_id, is_anonymous, category, aspect_curriculum, aspect_faculty, aspect_internships, aspect_facilities, aspect_admin_processes, what_to_keep, what_to_change, wants_response, contact_email, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'received')
      `, [
        s.isAnon ? null : user.user_id,
        s.isAnon,
        s.category,
        s.curriculum,
        s.faculty,
        s.internships,
        s.facilities,
        s.admin,
        s.keep,
        s.change,
        s.wantsResponse,
        s.wantsResponse ? user.email : null,
      ]);
    }
    console.log("6 opiniones del buzón con calificaciones 1 a 5 insertadas.");

    await client.query("COMMIT");
    console.log("=== SEMILLA COMPLETA DE COMUNIDAD EJECUTADA CON ÉXITO ===");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("ERROR en la semilla:", err);
    throw err;
  } finally {
    client.release();
  }
}

runFullCommunitySeed()
  .then(() => {
    console.log("Seed completado.");
    pool.end();
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    pool.end();
    process.exit(1);
  });
