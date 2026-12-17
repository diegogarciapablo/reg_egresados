import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { env } from "../../../config/env.js";

const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000;
const INSTITUTION_NAME = "Carrera de Ingeniería Informática · UAJMS Sede Yacuiba";
const UNIVERSITY_NAME = "Universidad Autónoma Juan Misael Saracho (UAJMS)";

function escapeHtmlAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e");
}

function truncateText(text, max = 160) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function resolveAbsoluteUrl(baseUrl, maybeRelative) {
  if (!maybeRelative) return `${baseUrl}/assets/og-image.png`;
  const str = String(maybeRelative).trim();
  if (/^https?:\/\//i.test(str)) return str;
  if (str.startsWith("/")) return `${baseUrl}${str}`;
  return `${baseUrl}/${str}`;
}

function formatLastMod(value) {
  const date = value ? new Date(value) : new Date();
  if (!Number.isFinite(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function buildBreadcrumbSchema(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function buildHeadTags({
  title,
  description,
  canonical,
  ogType = "website",
  ogImage,
  robots = null,
  googleVerification = "",
  ga4MeasurementId = "",
  jsonLd = [],
}) {
  const tags = [];
  if (robots) {
    tags.push(`<meta name="robots" content="${escapeHtmlAttr(robots)}" />`);
  }
  if (googleVerification) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtmlAttr(googleVerification)}" />`);
  }
  if (canonical) {
    tags.push(`<link rel="canonical" href="${escapeHtmlAttr(canonical)}" />`);
    tags.push(`<link rel="alternate" hreflang="es-BO" href="${escapeHtmlAttr(canonical)}" />`);
    tags.push(`<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(canonical)}" />`);
    tags.push(`<meta property="og:url" content="${escapeHtmlAttr(canonical)}" />`);
  }
  tags.push(`<meta property="og:locale" content="es_BO" />`);
  tags.push(`<meta property="og:site_name" content="${escapeHtmlAttr(INSTITUTION_NAME)}" />`);
  tags.push(`<meta property="og:type" content="${escapeHtmlAttr(ogType)}" />`);
  tags.push(`<meta property="og:title" content="${escapeHtmlAttr(title)}" />`);
  tags.push(`<meta property="og:description" content="${escapeHtmlAttr(description)}" />`);
  if (ogImage) {
    tags.push(`<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`);
    tags.push(`<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`);
  }
  tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
  tags.push(`<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`);
  tags.push(`<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`);

  const schemas = Array.isArray(jsonLd) ? jsonLd.filter(Boolean) : [jsonLd].filter(Boolean);
  for (const schema of schemas) {
    tags.push(`<script type="application/ld+json">${safeJsonLd(schema)}</script>`);
  }
  if (ga4MeasurementId) {
    const safeId = escapeHtmlAttr(ga4MeasurementId);
    tags.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${safeId}"></script>`);
    tags.push(`<script defer src="/js/ga4.js" data-ga4-id="${safeId}"></script>`);
  }
  return tags.join("\n  ");
}

function injectSeoIntoHtml(rawHtml, seo) {
  let html = rawHtml;
  const escapedTitle = escapeHtmlAttr(seo.title);
  const escapedDesc = escapeHtmlAttr(seo.description);

  // Reemplaza title y description existentes para evitar duplicados
  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);
  } else {
    html = html.replace(/<\/head>/i, `  <title>${escapedTitle}</title>\n</head>`);
  }

  if (/<meta\s+name=["']description["'][^>]*>/i.test(html)) {
    html = html.replace(
      /<meta\s+name=["']description["'][^>]*>/i,
      `<meta name="description" content="${escapedDesc}" />`
    );
  } else {
    html = html.replace(/<\/head>/i, `  <meta name="description" content="${escapedDesc}" />\n</head>`);
  }

  // Limpia tags OG/Twitter/canonical/robots previos para inyectar un bloque único y consistente
  html = html
    .replace(/\s*<meta\s+property=["']og:[^"']+["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+name=["']twitter:[^"']+["'][^>]*>/gi, "")
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+name=["']robots["'][^>]*>/gi, "");

  const headBlock = buildHeadTags(seo);
  html = html.replace(/<\/head>/i, `  ${headBlock}\n</head>`);

  if (seo.noscriptHtml) {
    html = html.replace(/<\/body>/i, `  <noscript>${seo.noscriptHtml}</noscript>\n</body>`);
  }
  return html;
}

export function seoRoutes({ pool, frontendDir, config = env } = {}) {
  const router = Router();
  const baseUrl = String(config?.frontendUrl || "http://localhost:8084").replace(/\/+$/, "");
  const googleVerification = String(config?.googleSiteVerification || "").trim();
  const ga4MeasurementId = /^G-[A-Z0-9]{4,20}$/i.test(String(config?.ga4MeasurementId || "").trim())
    ? String(config.ga4MeasurementId).trim().toUpperCase()
    : "";
  const defaultOgImage = `${baseUrl}/assets/og-image.png`;
  const templateCache = new Map();
  let sitemapCache = { xml: null, expiresAt: 0 };

  function loadTemplate(filename) {
    if (config?.nodeEnv === "production" && templateCache.has(filename)) {
      return templateCache.get(filename);
    }
    const content = fs.readFileSync(path.join(frontendDir, filename), "utf8");
    templateCache.set(filename, content);
    return content;
  }

  function sendHtml(res, filename, seo, statusCode = 200) {
    const raw = loadTemplate(filename);
    const rendered = injectSeoIntoHtml(raw, { ...seo, ga4MeasurementId });
    res.status(statusCode);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, must-revalidate");
    res.send(rendered);
  }

  // 0. llms.txt (GEO/AEO: guía estructurada para buscadores generativos e IA)
  router.get("/llms.txt", (req, res) => {
    const content = [
      `# Red Alumni · ${INSTITUTION_NAME}`,
      "",
      `> Portal oficial de graduados, inserción laboral, posgrados y comunidad profesional de la ${INSTITUTION_NAME}, ${UNIVERSITY_NAME} (Yacuiba, Tarija, Bolivia).`,
      "",
      "## Secciones públicas principales",
      `- [Portada institucional](${baseUrl}/): presentación, avisos destacados y accesos rápidos.`,
      `- [Directorio de Graduados](${baseUrl}/directorio): búsqueda de profesionales de Ingeniería Informática UAJMS por nombre, tecnologías, especialidad y año de graduación.`,
      `- [Programas de Posgrado](${baseUrl}/posgrados): diplomados, especialidades, maestrías y cursos de actualización tecnológica.`,
      `- [Comunidad Alumni](${baseUrl}/comunidad): radiografía laboral de la carrera, propuestas de mejora y consultas técnicas entre egresados y docentes.`,
      `- [Mapa del sitio XML](${baseUrl}/sitemap.xml): listado actualizado de fichas públicas aprobadas y programas vigentes.`,
      "",
      "## Privacidad y alcance",
      "- Los perfiles públicos muestran trayectoria académica, proyectos y tecnologías aprobadas; los datos de contacto personales y la mensajería privada permanecen protegidos tras autenticación.",
      "- Ubicación institucional: Sede Yacuiba, Departamento de Tarija, Bolivia.",
    ].join("\n");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(content);
  });

  // 1. robots.txt dinámico: permite recursos y endpoints públicos de lectura para Googlebot
  router.get("/robots.txt", (req, res) => {
    const lines = [
      "User-agent: *",
      "Allow: /",
      "Allow: /directorio",
      "Allow: /posgrados",
      "Allow: /posgrados/",
      "Allow: /perfil/",
      "Allow: /comunidad",
      "Allow: /css/",
      "Allow: /js/",
      "Allow: /assets/",
      "Allow: /multimedia/",
      "Allow: /api/graduates",
      "Allow: /api/posgrados",
      "Allow: /api/catalogs/",
      "Allow: /api/banner-studio/public",
      "Allow: /api/voice/radiography",
      "Allow: /api/voice/pulse",
      "",
      "# Rutas privadas, de sesión y administración",
      "Disallow: /fichapersonal",
      "Disallow: /dashboard",
      "Disallow: /admin",
      "Disallow: /login",
      "Disallow: /registro",
      "Disallow: /recuperar-password",
      "Disallow: /restablecer-password",
      "Disallow: /verificar-correo",
      "Disallow: /verificar-certificado",
      "Disallow: /cartas",
      "Disallow: /api/admin/",
      "Disallow: /api/auth/",
      "Disallow: /api/me/",
      "Disallow: /api/mensajes/",
      "Disallow: /api/notifications/",
      "Disallow: /api/asistente/",
      "Disallow: /api/certificate-studio/",
      "",
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ];
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(lines.join("\n"));
  });

  // 2. sitemap.xml dinámico desde PostgreSQL (solo graduados public+approved y posgrados activos)
  router.get("/sitemap.xml", async (req, res) => {
    try {
      const now = Date.now();
      if (sitemapCache.xml && now < sitemapCache.expiresAt) {
        res.setHeader("Content-Type", "application/xml; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=300");
        return res.send(sitemapCache.xml);
      }

      const today = formatLastMod(new Date());
      const entries = [
        { loc: `${baseUrl}/`, lastmod: today, changefreq: "daily", priority: "1.0" },
        { loc: `${baseUrl}/directorio`, lastmod: today, changefreq: "daily", priority: "0.95" },
        { loc: `${baseUrl}/posgrados`, lastmod: today, changefreq: "weekly", priority: "0.9" },
        { loc: `${baseUrl}/comunidad`, lastmod: today, changefreq: "weekly", priority: "0.8" },
      ];

      const [graduatesRes, programsRes] = await Promise.all([
        pool.query(
          `SELECT COALESCE(NULLIF(slug, ''), registration_code) AS public_slug, updated_at
           FROM graduates
           WHERE is_active = TRUE AND moderation_status = 'approved' AND visibility = 'public'
           ORDER BY updated_at DESC
           LIMIT 5000`
        ).catch(() => ({ rows: [] })),
        pool.query(
          `SELECT slug, updated_at
           FROM postgraduate_programs
           WHERE is_active = TRUE AND slug IS NOT NULL AND slug <> ''
           ORDER BY updated_at DESC
           LIMIT 1000`
        ).catch(() => ({ rows: [] })),
      ]);

      for (const row of graduatesRes.rows) {
        if (!row.public_slug) continue;
        entries.push({
          loc: `${baseUrl}/perfil/${encodeURIComponent(row.public_slug)}`,
          lastmod: formatLastMod(row.updated_at),
          changefreq: "weekly",
          priority: "0.8",
        });
      }

      for (const row of programsRes.rows) {
        entries.push({
          loc: `${baseUrl}/posgrados/${encodeURIComponent(row.slug)}`,
          lastmod: formatLastMod(row.updated_at),
          changefreq: "weekly",
          priority: "0.85",
        });
      }

      const body = entries
        .map(
          (item) =>
            `  <url>\n` +
            `    <loc>${escapeXml(item.loc)}</loc>\n` +
            `    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n` +
            `    <changefreq>${item.changefreq}</changefreq>\n` +
            `    <priority>${item.priority}</priority>\n` +
            `  </url>`
        )
        .join("\n");

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
      sitemapCache = { xml, expiresAt: now + SITEMAP_CACHE_TTL_MS };

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(xml);
    } catch {
      res.status(500).type("text/plain").send("Error generando sitemap.xml");
    }
  });

  // 3. Portada principal (/)
  router.get("/", (req, res) => {
    const title = "Red Alumni y Directorio de Graduados · Ingeniería Informática UAJMS Yacuiba";
    const description =
      "Portal oficial y directorio de graduados y egresados de la Carrera de Ingeniería Informática de la UAJMS (Sede Yacuiba, Tarija, Bolivia). Explora perfiles TI verificados, programas de posgrado y comunidad alumni.";

    const orgSchema = {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: INSTITUTION_NAME,
      alternateName: "Red Alumni Ingeniería Informática UAJMS",
      url: `${baseUrl}/`,
      logo: `${baseUrl}/assets/logo-informatica.png`,
      image: defaultOgImage,
      parentOrganization: {
        "@type": "CollegeOrUniversity",
        name: UNIVERSITY_NAME,
      },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Yacuiba",
        addressRegion: "Tarija",
        addressCountry: "BO",
      },
    };

    const websiteSchema = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Red Alumni · Ingeniería Informática UAJMS",
      url: `${baseUrl}/`,
      inLanguage: "es-BO",
      potentialAction: {
        "@type": "SearchAction",
        target: `${baseUrl}/directorio?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    };

    const noscriptHtml = `<nav aria-label="Secciones públicas">
      <a href="/directorio">Directorio de Graduados de Ingeniería Informática UAJMS</a> |
      <a href="/posgrados">Programas de Posgrado y Diplomados</a> |
      <a href="/comunidad">Comunidad Alumni y Radiografía Laboral</a>
    </nav>`;

    sendHtml(res, "portada.html", {
      title,
      description,
      canonical: `${baseUrl}/`,
      ogType: "website",
      ogImage: defaultOgImage,
      googleVerification,
      jsonLd: [orgSchema, websiteSchema],
      noscriptHtml,
    });
  });

  // 4. Directorio público (/directorio)
  router.get("/directorio", async (req, res) => {
    const title = "Directorio de Graduados y Egresados · Ingeniería Informática UAJMS";
    const description =
      "Consulta el directorio oficial de graduados, titulados y profesionales TI de Ingeniería Informática UAJMS (Yacuiba, Bolivia). Filtra por tecnologías, especialidad y año de graduación.";

    let listItems = [];
    let noscriptLinks = "";
    try {
      const { rows } = await pool.query(
        `SELECT first_name, last_name, current_role, graduation_year,
                COALESCE(NULLIF(slug, ''), registration_code) AS public_slug
         FROM graduates
         WHERE is_active = TRUE AND moderation_status = 'approved' AND visibility = 'public'
         ORDER BY updated_at DESC
         LIMIT 25`
      );
      listItems = rows.map((row, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `${row.first_name} ${row.last_name}`.trim(),
        url: `${baseUrl}/perfil/${encodeURIComponent(row.public_slug)}`,
      }));
      if (rows.length > 0) {
        noscriptLinks = `<section><h2>Graduados destacados de Ingeniería Informática UAJMS</h2><ul>${rows
          .map((row) => {
            const fullName = escapeHtmlAttr(`${row.first_name} ${row.last_name}`.trim());
            const role = row.current_role ? ` — ${escapeHtmlAttr(row.current_role)}` : "";
            return `<li><a href="/perfil/${encodeURIComponent(row.public_slug)}">${fullName}</a>${role}</li>`;
          })
          .join("")}</ul></section>`;
      }
    } catch {
      // Continuar con metadatos base si la BD no responde
    }

    const collectionSchema = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url: `${baseUrl}/directorio`,
      inLanguage: "es-BO",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: listItems,
      },
    };

    const breadcrumbSchema = buildBreadcrumbSchema([
      { name: "Inicio", url: `${baseUrl}/` },
      { name: "Directorio de Graduados", url: `${baseUrl}/directorio` },
    ]);

    sendHtml(res, "index.html", {
      title,
      description,
      canonical: `${baseUrl}/directorio`,
      ogType: "website",
      ogImage: defaultOgImage,
      jsonLd: [collectionSchema, breadcrumbSchema],
      noscriptHtml: noscriptLinks,
    });
  });

  // 5. Ficha individual de graduado (/perfil/:slug)
  router.get("/perfil/:slug", async (req, res) => {
    const rawSlug = String(req.params.slug || "").trim();
    if (!rawSlug) {
      return sendHtml(
        res,
        "perfil.html",
        {
          title: "Perfil no encontrado · Ingeniería Informática UAJMS",
          description: "La ficha solicitada no existe o no se encuentra disponible públicamente.",
          robots: "noindex, nofollow",
          ogImage: defaultOgImage,
        },
        404
      );
    }

    try {
      const { rows } = await pool.query(
        `SELECT g.id, g.user_id, g.first_name, g.last_name, g.current_role, g.graduation_year,
                g.professional_summary, g.photo_url, g.visibility, g.moderation_status, g.is_active, g.is_faculty,
                COALESCE(NULLIF(g.slug, ''), g.registration_code) AS public_slug,
                COALESCE(
                  (SELECT array_agg(t.name ORDER BY gt.display_order, t.name)
                   FROM graduate_technologies gt
                   JOIN technologies t ON t.id = gt.technology_id
                   WHERE gt.graduate_id = g.id),
                  ARRAY[]::text[]
                ) AS tech_names
         FROM graduates g
         WHERE g.slug = $1 OR g.registration_code = $1
         LIMIT 1`,
        [rawSlug]
      );

      const grad = rows[0];
      const isPublished = Boolean(
        grad && grad.is_active && grad.moderation_status === "approved" && (grad.visibility === "public" || grad.visibility === "link_only")
      );
      const canPreviewPrivate = Boolean(
        grad && req.user && (req.user.role === "admin" || req.user.id === grad.user_id)
      );

      if (!grad || (!isPublished && !canPreviewPrivate)) {
        return sendHtml(
          res,
          "perfil.html",
          {
            title: "Perfil no encontrado · Ingeniería Informática UAJMS",
            description: "La ficha solicitada no existe o no se encuentra publicada en el directorio.",
            robots: "noindex, nofollow",
            ogImage: defaultOgImage,
          },
          404
        );
      }

      const fullName = `${grad.first_name} ${grad.last_name}`.trim();
      const canonical = `${baseUrl}/perfil/${encodeURIComponent(grad.public_slug)}`;
      const isPublic = isPublished && grad.visibility === "public";
      const techs = Array.isArray(grad.tech_names) ? grad.tech_names.filter(Boolean).slice(0, 10) : [];

      const rolePart = grad.current_role ? `${grad.current_role} · ` : "";
      const title = `${fullName} — ${rolePart}Ingeniería Informática UAJMS`;
      const summaryFallback = `${fullName}, ${grad.is_faculty ? "docente y " : ""}profesional de Ingeniería Informática UAJMS${grad.graduation_year ? ` (promoción ${grad.graduation_year})` : ""}${techs.length ? `. Tecnologías: ${techs.slice(0, 6).join(", ")}` : ""}.`;
      const description = truncateText(grad.professional_summary || summaryFallback, 160);
      const ogImage = grad.photo_url ? resolveAbsoluteUrl(baseUrl, grad.photo_url) : defaultOgImage;

      const profileSchema = isPublic
        ? {
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            url: canonical,
            mainEntity: {
              "@type": "Person",
              name: fullName,
              ...(grad.current_role ? { jobTitle: grad.current_role } : {}),
              description,
              image: ogImage,
              url: canonical,
              alumniOf: {
                "@type": "CollegeOrUniversity",
                name: UNIVERSITY_NAME,
              },
              ...(techs.length ? { knowsAbout: techs } : {}),
            },
          }
        : null;

      const noscriptHtml = isPublic
        ? `<article><h1>${escapeHtmlAttr(fullName)}</h1><p>${escapeHtmlAttr(description)}</p></article>`
        : "";

      const breadcrumbSchema = isPublic
        ? buildBreadcrumbSchema([
            { name: "Inicio", url: `${baseUrl}/` },
            { name: "Directorio de Graduados", url: `${baseUrl}/directorio` },
            { name: fullName, url: canonical },
          ])
        : null;

      return sendHtml(res, "perfil.html", {
        title,
        description,
        canonical: isPublic ? canonical : null,
        robots: isPublic ? "index, follow" : "noindex, nofollow",
        ogType: "profile",
        ogImage,
        jsonLd: [profileSchema, breadcrumbSchema].filter(Boolean),
        noscriptHtml,
      });
    } catch {
      return sendHtml(res, "perfil.html", {
        title: "Ficha del Graduado · Ingeniería Informática UAJMS",
        description: "Perfil profesional de graduado de Ingeniería Informática UAJMS.",
        ogType: "profile",
        ogImage: defaultOgImage,
      });
    }
  });

  // 6. Catálogo de Posgrados (/posgrados)
  router.get("/posgrados", async (req, res) => {
    const title = "Posgrados, Diplomados y Cursos · Ingeniería Informática UAJMS";
    const description =
      "Oferta oficial de programas de posgrado, diplomados, especialidades y cursos tecnológicos de Ingeniería Informática UAJMS Sede Yacuiba.";

    let listItems = [];
    let noscriptLinks = "";
    try {
      const { rows } = await pool.query(
        `SELECT slug, title, modality
         FROM postgraduate_programs
         WHERE is_active = TRUE AND slug IS NOT NULL AND slug <> ''
         ORDER BY updated_at DESC
         LIMIT 30`
      );
      listItems = rows.map((row, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: row.title,
        url: `${baseUrl}/posgrados/${encodeURIComponent(row.slug)}`,
      }));
      if (rows.length > 0) {
        noscriptLinks = `<section><h2>Programas de Posgrado disponibles</h2><ul>${rows
          .map(
            (row) =>
              `<li><a href="/posgrados/${encodeURIComponent(row.slug)}">${escapeHtmlAttr(row.title)}</a> (${escapeHtmlAttr(row.modality || "Virtual")})</li>`
          )
          .join("")}</ul></section>`;
      }
    } catch {
      // Continuar con metadatos base
    }

    const schema = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url: `${baseUrl}/posgrados`,
      inLanguage: "es-BO",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: listItems,
      },
    };

    const breadcrumbSchema = buildBreadcrumbSchema([
      { name: "Inicio", url: `${baseUrl}/` },
      { name: "Posgrados", url: `${baseUrl}/posgrados` },
    ]);

    sendHtml(res, "posgrados.html", {
      title,
      description,
      canonical: `${baseUrl}/posgrados`,
      ogType: "website",
      ogImage: defaultOgImage,
      jsonLd: [schema, breadcrumbSchema],
      noscriptHtml: noscriptLinks,
    });
  });

  // 7. Detalle de Posgrado (/posgrados/:slug)
  router.get("/posgrados/:slug", async (req, res) => {
    const rawSlug = String(req.params.slug || "").trim();
    if (!rawSlug) {
      return sendHtml(
        res,
        "posgrado-detalle.html",
        {
          title: "Programa no encontrado · Posgrados Informática UAJMS",
          description: "El programa de posgrado solicitado no existe o ya no está vigente.",
          robots: "noindex, nofollow",
          ogImage: defaultOgImage,
        },
        404
      );
    }

    try {
      const { rows } = await pool.query(
        `SELECT p.id, p.slug, p.title, p.description, p.modality, p.duration_text,
                (SELECT image_url FROM postgraduate_program_images i
                 WHERE i.program_id = p.id
                 ORDER BY CASE WHEN i.image_type = 'cover' THEN 0 ELSE 1 END, i.display_order ASC
                 LIMIT 1) AS cover_image
         FROM postgraduate_programs p
         WHERE p.is_active = TRUE AND (p.slug = $1 OR p.id::text = $1)
         LIMIT 1`,
        [rawSlug]
      );

      const prog = rows[0];
      if (!prog) {
        return sendHtml(
          res,
          "posgrado-detalle.html",
          {
            title: "Programa no encontrado · Posgrados Informática UAJMS",
            description: "El programa de posgrado solicitado no existe o ya no está vigente.",
            robots: "noindex, nofollow",
            ogImage: defaultOgImage,
          },
          404
        );
      }

      const canonical = `${baseUrl}/posgrados/${encodeURIComponent(prog.slug)}`;
      const title = `${prog.title} · Posgrados Ingeniería Informática UAJMS`;
      const description = truncateText(
        prog.description || `Programa ${prog.title} (${prog.modality || "Virtual"}) de Ingeniería Informática UAJMS.`,
        160
      );
      const ogImage = prog.cover_image ? resolveAbsoluteUrl(baseUrl, prog.cover_image) : defaultOgImage;

      const courseSchema = {
        "@context": "https://schema.org",
        "@type": "Course",
        name: prog.title,
        description,
        url: canonical,
        inLanguage: "es-BO",
        provider: {
          "@type": "EducationalOrganization",
          name: INSTITUTION_NAME,
          sameAs: `${baseUrl}/`,
        },
        ...(prog.modality ? { courseMode: prog.modality } : {}),
      };

      const noscriptHtml = `<article><h1>${escapeHtmlAttr(prog.title)}</h1><p>${escapeHtmlAttr(description)}</p></article>`;

      const breadcrumbSchema = buildBreadcrumbSchema([
        { name: "Inicio", url: `${baseUrl}/` },
        { name: "Posgrados", url: `${baseUrl}/posgrados` },
        { name: prog.title, url: canonical },
      ]);

      return sendHtml(res, "posgrado-detalle.html", {
        title,
        description,
        canonical,
        ogType: "article",
        ogImage,
        jsonLd: [courseSchema, breadcrumbSchema],
        noscriptHtml,
      });
    } catch {
      return sendHtml(res, "posgrado-detalle.html", {
        title: "Programa de Posgrado · Ingeniería Informática UAJMS",
        description: "Oferta de posgrados de Ingeniería Informática UAJMS.",
        ogType: "article",
        ogImage: defaultOgImage,
      });
    }
  });

  // 8. Comunidad Alumni (/comunidad y /comunidad/:id)
  router.get(["/comunidad", "/comunidad/:id"], (req, res) => {
    const title = "Comunidad Alumni, Radiografía Laboral y Consultas · Informática UAJMS";
    const description =
      "Comunidad de graduados de Ingeniería Informática UAJMS Yacuiba: radiografía laboral, buzón de propuestas y consultas técnicas entre egresados y docentes.";
    const schema = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: `${baseUrl}/comunidad`,
      inLanguage: "es-BO",
    };

    const breadcrumbSchema = buildBreadcrumbSchema([
      { name: "Inicio", url: `${baseUrl}/` },
      { name: "Comunidad Alumni", url: `${baseUrl}/comunidad` },
    ]);

    sendHtml(res, "comunidad.html", {
      title,
      description,
      canonical: `${baseUrl}/comunidad`,
      ogType: "website",
      ogImage: defaultOgImage,
      jsonLd: [schema, breadcrumbSchema],
    });
  });

  return router;
}
