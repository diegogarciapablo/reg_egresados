import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { pool } from "../src/config/database.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const storageRoot = path.resolve(__dirname, "../multimedia/posgrados");

async function downloadAndSaveImage(url, prefix = "posgrado") {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`No se pudo descargar imagen desde ${url}: HTTP ${res.status}`);
      return null;
    }
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType = res.headers.get("content-type") || "image/jpeg";
    let ext = "jpg";
    if (contentType.includes("png")) ext = "png";
    if (contentType.includes("webp")) ext = "webp";

    await mkdir(storageRoot, { recursive: true });
    const filename = `${prefix}-${randomUUID()}.${ext}`;
    await writeFile(path.join(storageRoot, filename), buffer);

    return {
      filename,
      imageUrl: `/api/posgrados/images/${filename}`,
    };
  } catch (err) {
    console.warn(`Error al descargar ${url}:`, err.message);
    return null;
  }
}

export async function seedPosgrados() {
  const client = await pool.connect();
  console.log("Iniciando generación de datos semilla para Posgrados...");

  try {
    await client.query("BEGIN");

    // Limpiar datos anteriores de posgrado para tener un conjunto limpio y ordenado
    await client.query(`DELETE FROM postgraduate_program_images`);
    await client.query(`DELETE FROM postgraduate_program_technologies`);
    await client.query(`DELETE FROM postgraduate_programs`);

    // Obtener mapa de tecnologías por slug
    const { rows: techRows } = await client.query(`SELECT id, slug, name FROM technologies`);
    const techMap = new Map();
    for (const t of techRows) {
      techMap.set(t.slug, t.id);
    }

    const programsData = [
      {
        slug: "diplomado-en-redes-y-ciberseguridad-de-datos-2026",
        title: "Diplomado en Redes y Ciberseguridad de Datos 2026",
        programType: "diploma",
        modality: "100% Virtual (Sincrónico y Asincrónico)",
        description: "El Diplomado en Redes y Ciberseguridad de Datos de la Carrera de Ingeniería Informática (UAJMS - Sede Yacuiba) forma profesionales capacitados para auditar, mitigar y defender infraestructuras de comunicaciones críticas ante ciberamenazas avanzadas, garantizando la continuidad de negocio y la soberanía de datos institucionales.",
        objective: "Capacitar a ingenieros y especialistas en el despliegue de redes corporativas seguras, análisis de vulnerabilidades, auditorías de seguridad perimetral, ethical hacking y gestión de incidentes en entornos empresariales y gubernamentales.",
        durationText: "6 Meses",
        academicHours: 800,
        credits: 20,
        scheduleInfo: "Viernes de 19:00 a 22:00 y Sábados de 08:30 a 12:30 (Hora de Bolivia)",
        startDate: "2026-07-22",
        enrollmentDeadline: "2026-07-15",
        requirements: "• Título en Provisión Nacional en Ingeniería Informática, Sistemas o carreras de tecnología afines.\n• Fotocopia legalizada de Cédula de Identidad.\n• Hoja de Vida resumida (Currículum Vitae).\n• Formulario digital de pre-inscripción y comprobante de matrícula.",
        whatsappNumber: "+59171892345",
        externalRegistrationUrl: "https://docs.google.com/forms/d/e/1FAIpQLSc_uajms_posgrado_ciberseguridad_2026/viewform",
        contactEmail: "posgrado.informatica.yacuiba@uajms.edu.bo",
        brochurePdfUrl: "https://alumniinformaticayacuiba.duckdns.org/multimedia/brochure-redes-ciberseguridad-2026.pdf",
        status: "open",
        techSlugs: ["seguridad-firewall", "enrutamiento-switching-cisco", "linux", "python", "arquitectura-servidores"],
        images: [
          {
            url: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop&q=80",
            imageType: "cover",
            title: "Portada Oficial: Diplomado en Redes y Ciberseguridad de Datos",
            description: "Infraestructura de centro de datos y redes empresariales seguras.",
            order: 0,
          },
          {
            url: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo I: Fundamentos de Ciberdefensa y Hardening de Sistemas",
            description: "Seguridad en servidores Linux/Windows, criptografía aplicada y control de accesos.",
            order: 1,
          },
          {
            url: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo II: Arquitectura de Redes Avanzadas y Enrutamiento Cisco",
            description: "Configuración de switches, routers, VLANs y tunneling IPsec.",
            order: 2,
          },
          {
            url: "https://images.unsplash.com/photo-1563986768609-322da13575f3?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo III: Ethical Hacking y Pentesting de Redes",
            description: "Análisis de vectores de ataque, explotación controlada y reporte técnico de vulnerabilidades.",
            order: 3,
          },
          {
            url: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=500&auto=format&fit=crop&q=80",
            imageType: "teacher",
            title: "Dr. Marcelo Arancibia Ramos",
            description: "Especialista en Seguridad de la Información (CISA, CISSP) y Doctor en Ciencias de la Computación.",
            order: 1,
          },
          {
            url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=500&auto=format&fit=crop&q=80",
            imageType: "teacher",
            title: "MSc. Ing. Claudia Villena Torrez",
            description: "Arquitecta de Redes Certificada Cisco CCNP y consultora internacional en telecomunicaciones.",
            order: 2,
          },
          {
            url: "https://images.unsplash.com/photo-1504639725590-34d0984388bd?w=800&auto=format&fit=crop&q=80",
            imageType: "flyer",
            title: "Afiche Promocional Convocatoria 2026",
            description: "Calendario de admisión, descuentos para titulados alumni UAJMS y cronograma académico.",
            order: 1,
          },
        ],
      },
      {
        slug: "diplomado-en-inteligencia-artificial-y-machine-learning",
        title: "Diplomado en Inteligencia Artificial Aplicada y Machine Learning",
        programType: "diploma",
        modality: "100% Virtual",
        description: "Formación especializada en modelos predictivos, deep learning, procesamiento del lenguaje natural (NLP) y visión por computadora con aplicaciones reales al sector productivo, empresarial y biomédico.",
        objective: "Dotar a los profesionales de herramientas avanzadas para la creación, entrenamiento y despliegue de modelos de inteligencia artificial y redes neuronales utilizando frameworks líderes en la industria.",
        durationText: "5 Meses",
        academicHours: 800,
        credits: 20,
        scheduleInfo: "Martes y Jueves de 19:00 a 22:00 (Virtual sincrónico)",
        startDate: "2026-08-18",
        enrollmentDeadline: "2026-08-08",
        requirements: "• Título profesional o licenciatura en Informática, Sistemas, Telecomunicaciones o afines.\n• Conocimientos básicos de programación en Python y álgebra lineal.\n• Cédula de Identidad y Currículum Vitae.",
        whatsappNumber: "+59172948123",
        externalRegistrationUrl: "https://docs.google.com/forms/d/e/1FAIpQLSd_uajms_posgrado_ia_ml_2026/viewform",
        contactEmail: "posgrado.ia@uajms.edu.bo",
        brochurePdfUrl: "https://alumniinformaticayacuiba.duckdns.org/multimedia/brochure-ia-ml-2026.pdf",
        status: "coming_soon",
        techSlugs: ["python", "sql", "linux"],
        images: [
          {
            url: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=1200&auto=format&fit=crop&q=80",
            imageType: "cover",
            title: "Portada Oficial: Inteligencia Artificial Aplicada y ML",
            description: "Redes neuronales profundas y automatización de datos.",
            order: 0,
          },
          {
            url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo I: Ciencia de Datos y Machine Learning Supervisado",
            description: "Pipelines de datos con Pandas, Scikit-Learn y modelado predictivo.",
            order: 1,
          },
          {
            url: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo II: Deep Learning y Visión Artificial",
            description: "Redes convolucionales (CNN) y modelos generativos con PyTorch y TensorFlow.",
            order: 2,
          },
          {
            url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80",
            imageType: "teacher",
            title: "Dr. Gabriel Santos Morales",
            description: "Investigador en IA Generativa y Doctor en Informática por la Universidad de São Paulo.",
            order: 1,
          },
          {
            url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80",
            imageType: "flyer",
            title: "Folleto Informativo IA y Machine Learning",
            description: "Detalles del laboratorio de GPU y beneficios para egresados de Ingeniería Informática.",
            order: 1,
          },
        ],
      },
      {
        slug: "maestria-en-ingenieria-de-software-y-arquitectura-cloud",
        title: "Maestría en Ingeniería de Software y Arquitectura Cloud",
        programType: "master",
        modality: "Semipresencial (Sede Yacuiba / Tarija)",
        description: "Programa de cuarto nivel académico enfocado en la concepción, diseño e implementación de sistemas de software empresariales de alta disponibilidad, patrones de microservicios, seguridad DevSecOps y computación en la nube (AWS, GCP, Azure).",
        objective: "Formar maestros en ciencias de la ingeniería de software con visión estratégica para liderar equipos ágiles multidisciplinarios y desarrollar plataformas escalables sobre nubes públicas e híbridas.",
        durationText: "2 Años",
        academicHours: 2400,
        credits: 60,
        scheduleInfo: "Sábados quincenales de 08:30 a 17:30 y tutorías virtuales sincrónicas",
        startDate: "2026-09-05",
        enrollmentDeadline: "2026-08-20",
        requirements: "• Diploma Académico y Título en Provisión Nacional a nivel Licenciatura.\n• Certificado de notas y plan de estudios de pregrado.\n• Propuesta preliminar de perfil de tesis o proyecto de grado.\n• Entrevista con el comité académico de posgrado.",
        whatsappNumber: "+59171892345",
        externalRegistrationUrl: "https://docs.google.com/forms/d/e/1FAIpQLSe_uajms_maestria_software_2026/viewform",
        contactEmail: "posgrado.maestrias@uajms.edu.bo",
        brochurePdfUrl: "https://alumniinformaticayacuiba.duckdns.org/multimedia/brochure-maestria-cloud-2026.pdf",
        status: "open",
        techSlugs: ["docker", "aws", "git", "arquitectura-servidores", "sql"],
        images: [
          {
            url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80",
            imageType: "cover",
            title: "Portada Oficial: Maestría en Arquitectura Cloud y Software",
            description: "Infraestructuras distribuidas globales y computación de alto rendimiento.",
            order: 0,
          },
          {
            url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo I: Patrones Arquitectónicos y Microservicios Escalables",
            description: "Diseño orientado a dominios (DDD), event-driven architecture y mensajería.",
            order: 1,
          },
          {
            url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo II: DevSecOps y Orquestación con Kubernetes",
            description: "Pipelines CI/CD, infraestructura como código (Terraform) y contenedores.",
            order: 2,
          },
          {
            url: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=500&auto=format&fit=crop&q=80",
            imageType: "teacher",
            title: "MSc. Javier Montellano Vaca",
            description: "Lead Cloud Architect en multinacionales de software y docente de posgrado.",
            order: 1,
          },
        ],
      },
      {
        slug: "curso-de-actualizacion-desarrollo-web-full-stack",
        title: "Curso Corto: Desarrollo Web Moderno con React, Node.js y PostgreSQL",
        programType: "curso_corto",
        modality: "100% Virtual",
        description: "Curso práctico intensivo de 8 semanas para graduados y estudiantes avanzados que buscan actualizar sus competencias en el stack JavaScript/TypeScript de mayor demanda en el mercado laboral remoto e internacional.",
        objective: "Desarrollar una aplicación web completa y profesional de principio a fin, aplicando buenas prácticas de arquitectura hexagonal, autenticación segura, testing y despliegue en contenedores Docker.",
        durationText: "8 Semanas",
        academicHours: 200,
        credits: 5,
        scheduleInfo: "Lunes, Miércoles y Viernes de 19:30 a 21:30",
        startDate: "2026-06-15",
        enrollmentDeadline: "2026-06-10",
        requirements: "• Egresados o estudiantes de últimos semestres de Ingeniería Informática.\n• Computador portátil con acceso a internet.\n• Ganas de aprender y programar en equipo.",
        whatsappNumber: "+59172948123",
        externalRegistrationUrl: "https://docs.google.com/forms/d/e/1FAIpQLSf_uajms_curso_fullstack_2026/viewform",
        contactEmail: "extension.informatica@uajms.edu.bo",
        brochurePdfUrl: null,
        status: "open",
        techSlugs: ["react", "nodejs", "typescript", "docker", "git"],
        images: [
          {
            url: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&auto=format&fit=crop&q=80",
            imageType: "cover",
            title: "Portada Oficial: Curso Full Stack Moderno",
            description: "Desarrollo frontend interactivo y backend robusto en Node.js.",
            order: 0,
          },
          {
            url: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=700&auto=format&fit=crop&q=80",
            imageType: "module",
            title: "Módulo I: React 19, Hooks Avanzados y State Management",
            description: "Construcción de interfaces modernas, accesibles y de alta velocidad.",
            order: 1,
          },
        ],
      },
    ];

    for (const prog of programsData) {
      console.log(`\nCreando programa: "${prog.title}"...`);
      const progRes = await client.query(
        `INSERT INTO postgraduate_programs (
          slug, title, program_type, modality, description, objective,
          duration_text, academic_hours, credits, schedule_info, start_date,
          enrollment_deadline, requirements, whatsapp_number,
          external_registration_url, contact_email, brochure_pdf_url,
          status, is_active
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, true
        ) RETURNING id`,
        [
          prog.slug,
          prog.title,
          prog.programType,
          prog.modality,
          prog.description,
          prog.objective,
          prog.durationText,
          prog.academicHours,
          prog.credits,
          prog.scheduleInfo,
          prog.startDate,
          prog.enrollmentDeadline,
          prog.requirements,
          prog.whatsappNumber,
          prog.externalRegistrationUrl,
          prog.contactEmail,
          prog.brochurePdfUrl,
          prog.status,
        ]
      );
      const programId = progRes.rows[0].id;

      // Vincular tecnologías
      for (const tSlug of prog.techSlugs) {
        const techId = techMap.get(tSlug);
        if (techId) {
          await client.query(
            `INSERT INTO postgraduate_program_technologies (program_id, technology_id)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [programId, techId]
          );
        }
      }

      // Descargar y guardar imágenes
      for (const imgSpec of prog.images) {
        console.log(`  -> Descargando imagen [${imgSpec.imageType}]: ${imgSpec.title}...`);
        const savedImg = await downloadAndSaveImage(imgSpec.url, `posgrado-${prog.slug.slice(0, 10)}`);
        if (savedImg) {
          await client.query(
            `INSERT INTO postgraduate_program_images (
              program_id, image_url, image_type, title, description, display_order
            ) VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              programId,
              savedImg.imageUrl,
              imgSpec.imageType,
              imgSpec.title,
              imgSpec.description,
              imgSpec.order,
            ]
          );
        }
      }
    }

    await client.query("COMMIT");
    console.log("\n¡Datos semilla de Posgrados generados e insertados exitosamente!");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error durante la generación de semilla de posgrados:", error);
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seedPosgrados()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
