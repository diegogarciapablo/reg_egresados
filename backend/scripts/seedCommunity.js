import { pool } from "../src/config/database.js";

async function seedCommunity() {
  console.log("Comprobando datos semilla para Comunidad...");

  // 1. Propuestas
  const pCount = await pool.query("SELECT COUNT(*)::int AS c FROM community_proposals");
  if (pCount.rows[0].c === 0) {
    await pool.query(`
      INSERT INTO community_proposals (title, description, category, viability_tag, status, votes_count, official_response)
      VALUES 
      ('Ampliación de licencias y acceso a entornos GPU para materias de IA y Big Data', 
       'Se propone habilitar créditos cloud o servidores con GPUs dedicadas para que los estudiantes de los últimos semestres puedan entrenar modelos de Deep Learning sin limitaciones de hardware local.', 
       'academico', 'carrera', 'open', 14, NULL),
      ('Ciclo permanente de preparación para entrevistas técnicas y algoritmos en empresas remotas', 
       'Organizar simulaciones de entrevistas en vivo (LeetCode, arquitectura de sistemas y live coding en inglés) coordinadas por egresados con experiencia internacional.', 
       'laboral', 'facultad', 'planned', 28, 'La dirección ha aprobado este ciclo para el próximo semestre en conjunto con la sociedad científica alumni.');
    `);
    console.log("Propuestas comunitarias insertadas.");
  }

  // 2. Foro de Ayuda Técnica
  const qCount = await pool.query("SELECT COUNT(*)::int AS c FROM community_help_requests");
  if (qCount.rows[0].c === 0) {
    const grads = await pool.query("SELECT id FROM graduates LIMIT 2");
    if (grads.rows.length >= 2) {
      const g1 = grads.rows[0].id;
      const g2 = grads.rows[1].id;

      const q1Res = await pool.query(`
        INSERT INTO community_help_requests (graduate_id, title, description, category, is_resolved, answers_count, views_count)
        VALUES ($1, 'Recomendaciones para configurar CI/CD con GitHub Actions y Docker hacia VPS', 
                'Estoy montando el despliegue automático de un backend Node.js y Postgres en un VPS con Ubuntu. ¿Qué buenas prácticas recomiendan para no exponer variables de entorno y reiniciar los contenedores sin tiempo de inactividad?', 
                'tecnico', TRUE, 1, 42)
        RETURNING id
      `, [g1]);
      const q1Id = q1Res.rows[0].id;

      const a1Res = await pool.query(`
        INSERT INTO community_help_answers (request_id, graduate_id, content, is_accepted)
        VALUES ($1, $2, 'La mejor alternativa es usar GitHub Secrets para las variables sensibles y un workflow con appleboy/ssh-action. En el servidor ejecutas: docker compose pull && docker compose up -d --remove-orphans. Además, puedes configurar Nginx como reverse proxy para evitar caídas durante la recarga.', TRUE)
        RETURNING id
      `, [q1Id, g2]);
      await pool.query("UPDATE community_help_requests SET accepted_answer_id = $1 WHERE id = $2", [a1Res.rows[0].id, q1Id]);

      // Asociar tecnología si existe Docker
      const dockerTech = await pool.query("SELECT id FROM technologies WHERE LOWER(name) LIKE '%docker%' LIMIT 1");
      if (dockerTech.rows.length > 0) {
        await pool.query("INSERT INTO community_help_technologies (request_id, technology_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [q1Id, dockerTech.rows[0].id]);
      }

      const q2Res = await pool.query(`
        INSERT INTO community_help_requests (graduate_id, title, description, category, is_resolved, answers_count, views_count)
        VALUES ($1, '¿Qué ruta de certificación Cloud recomiendan para perfiles Backend (AWS vs GCP)?', 
                'Quiero enfocarme en trabajo remoto para empresas del exterior. ¿Conviene empezar por AWS Solutions Architect Associate o por el Associate Cloud Engineer de GCP?', 
                'laboral', FALSE, 1, 27)
        RETURNING id
      `, [g2]);

      await pool.query(`
        INSERT INTO community_help_answers (request_id, graduate_id, content, is_accepted)
        VALUES ($1, $2, 'Para desarrollo de software y startups, AWS Solutions Architect Associate sigue teniendo la mayor cantidad de ofertas laborales en LinkedIn. GCP es excelente especialmente si apuntas al área de Data Engineering o Machine Learning.', FALSE)
      `, [q2Res.rows[0].id, g1]);

      console.log("Consultas y respuestas del foro insertadas.");
    }
  }

  // 3. Buzón y Pulso
  const sCount = await pool.query("SELECT COUNT(*)::int AS c FROM career_suggestions");
  if (sCount.rows[0].c === 0) {
    await pool.query(`
      INSERT INTO career_suggestions 
      (aspect_curriculum, aspect_faculty, aspect_internships, aspect_facilities, aspect_admin_processes, what_to_keep, what_to_change, category)
      VALUES 
      (4, 5, 4, 3, 4, 'La base sólida en algoritmos, estructuras de datos y bases de datos.', 'Actualizar materias electivas hacia desarrollo Cloud y DevOps moderno.', 'academico'),
      (5, 4, 3, 4, 3, 'La dedicación y apertura de los docentes del área de desarrollo.', 'Fomentar convenios formales de pasantías con empresas internacionales remotas.', 'practicas'),
      (4, 4, 4, 4, 4, 'La exigencia en proyectos finales y metodología de ingeniería.', 'Renovar los equipos de laboratorios de redes y telecomunicaciones.', 'infraestructura');
    `);
    console.log("Sugerencias y pulso insertados.");
  }

  console.log("Semilla de Comunidad finalizada con éxito.");
  await pool.end();
}

seedCommunity().catch((err) => {
  console.error("Error en semilla:", err);
  process.exit(1);
});
