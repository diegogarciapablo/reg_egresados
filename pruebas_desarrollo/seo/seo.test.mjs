import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import request from "supertest";
import { seoRoutes } from "../../backend/src/adapters/http/routes/seoRoutes.js";

const frontendDir = path.resolve("frontend");
const baseUrl = "https://alumniinformaticayacuiba.duckdns.org";

function makeFakePool() {
  return {
    async query(sql, params = []) {
      if (sql.includes("FROM graduates") && sql.includes("LIMIT 5000")) {
        return {
          rows: [
            { public_slug: "mariana-torrico", updated_at: "2026-12-10T12:00:00Z" },
          ],
        };
      }
      if (sql.includes("FROM postgraduate_programs") && sql.includes("LIMIT 1000")) {
        return {
          rows: [
            { slug: "diplomado-ia", updated_at: "2026-12-12T12:00:00Z" },
          ],
        };
      }
      if (sql.includes("FROM graduates") && sql.includes("LIMIT 25")) {
        return {
          rows: [
            {
              first_name: "Mariana",
              last_name: "Torrico",
              current_role: "Ingeniera Backend",
              graduation_year: 2024,
              public_slug: "mariana-torrico",
            },
          ],
        };
      }
      if (sql.includes("FROM graduates g")) {
        const slug = params[0];
        if (slug === "mariana-torrico") {
          return {
            rows: [
              {
                id: "g-1",
                user_id: "u-1",
                first_name: "Mariana",
                last_name: "Torrico",
                current_role: "Ingeniera Backend",
                graduation_year: 2024,
                professional_summary: "Especialista en Node.js y PostgreSQL.",
                photo_url: "/api/graduates/REG-001/photo",
                visibility: "public",
                moderation_status: "approved",
                is_active: true,
                is_faculty: false,
                public_slug: "mariana-torrico",
                tech_names: ["Node.js", "PostgreSQL"],
              },
            ],
          };
        }
        if (slug === "perfil-enlace") {
          return {
            rows: [
              {
                id: "g-2",
                user_id: "u-2",
                first_name: "Carlos",
                last_name: "Mendez",
                current_role: "Analista",
                graduation_year: 2023,
                professional_summary: "Resumen privado por enlace.",
                photo_url: null,
                visibility: "link_only",
                moderation_status: "approved",
                is_active: true,
                is_faculty: false,
                public_slug: "perfil-enlace",
                tech_names: [],
              },
            ],
          };
        }
        if (slug === "perfil-pendiente") {
          return {
            rows: [
              {
                id: "g-3",
                user_id: "u-3",
                first_name: "Luis",
                last_name: "Vega",
                current_role: null,
                graduation_year: 2025,
                professional_summary: null,
                photo_url: null,
                visibility: "private",
                moderation_status: "pending",
                is_active: true,
                is_faculty: false,
                public_slug: "perfil-pendiente",
                tech_names: [],
              },
            ],
          };
        }
        return { rows: [] };
      }
      if (sql.includes("FROM postgraduate_programs p")) {
        if (params[0] === "diplomado-ia") {
          return {
            rows: [
              {
                id: "p-1",
                slug: "diplomado-ia",
                title: "Diplomado en Inteligencia Artificial",
                description: "Formación práctica en machine learning y sistemas inteligentes.",
                modality: "100% Virtual",
                duration_text: "6 meses",
                cover_image: "/multimedia/posgrados/ia.webp",
              },
            ],
          };
        }
        return { rows: [] };
      }
      if (sql.includes("FROM postgraduate_programs") && sql.includes("LIMIT 30")) {
        return {
          rows: [{ slug: "diplomado-ia", title: "Diplomado en Inteligencia Artificial", modality: "100% Virtual" }],
        };
      }
      return { rows: [] };
    },
  };
}

function buildTestApp({ asAdmin = false } = {}) {
  const app = express();
  if (asAdmin) {
    app.use((req, _res, next) => {
      req.user = { id: "admin-1", role: "admin" };
      next();
    });
  }
  app.use(
    seoRoutes({
      pool: makeFakePool(),
      frontendDir,
      config: {
        nodeEnv: "test",
        frontendUrl: baseUrl,
        googleSiteVerification: "gsc-token-demo-123",
        ga4MeasurementId: "G-TEST123456",
      },
    })
  );
  return app;
}

test("robots.txt habilita APIs públicas para Googlebot y bloquea rutas privadas", async () => {
  const res = await request(buildTestApp()).get("/robots.txt");
  assert.equal(res.status, 200);
  assert.match(res.text, /^Allow: \/api\/graduates$/m);
  assert.match(res.text, /^Allow: \/api\/posgrados$/m);
  assert.match(res.text, /^Disallow: \/api\/admin\/$/m);
  assert.match(res.text, /^Disallow: \/api\/mensajes\/$/m);
  assert.doesNotMatch(res.text, /^Disallow: \/api\/$/m);
  assert.match(res.text, /Sitemap: https:\/\/alumniinformaticayacuiba\.duckdns\.org\/sitemap\.xml/);
});

test("sitemap.xml dinámico incluye rutas troncales, graduados públicos y posgrados activos", async () => {
  const res = await request(buildTestApp()).get("/sitemap.xml");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /application\/xml/);
  assert.ok(res.text.includes(`<loc>${baseUrl}/</loc>`));
  assert.ok(res.text.includes(`<loc>${baseUrl}/directorio</loc>`));
  assert.ok(res.text.includes(`<loc>${baseUrl}/posgrados</loc>`));
  assert.ok(res.text.includes(`<loc>${baseUrl}/comunidad</loc>`));
  assert.ok(res.text.includes(`<loc>${baseUrl}/perfil/mariana-torrico</loc>`));
  assert.ok(res.text.includes(`<loc>${baseUrl}/posgrados/diplomado-ia</loc>`));
  assert.ok(res.text.includes("<lastmod>2026-12-10</lastmod>"));
});

test("portada (/) y /directorio inyectan canonical, hreflang, OG, verificación GSC, GA4 y JSON-LD", async () => {
  const home = await request(buildTestApp()).get("/");
  assert.equal(home.status, 200);
  assert.ok(home.text.includes(`<link rel="canonical" href="${baseUrl}/" />`));
  assert.ok(home.text.includes(`<link rel="alternate" hreflang="es-BO" href="${baseUrl}/" />`));
  assert.ok(home.text.includes(`<link rel="alternate" hreflang="x-default" href="${baseUrl}/" />`));
  assert.ok(home.text.includes('<meta name="google-site-verification" content="gsc-token-demo-123" />'));
  assert.ok(home.text.includes('https://www.googletagmanager.com/gtag/js?id=G-TEST123456'));
  assert.ok(home.text.includes('src="/js/ga4.js" data-ga4-id="G-TEST123456"'));
  assert.ok(home.text.includes(`"EducationalOrganization"`));
  assert.ok(home.text.includes(`"SearchAction"`));
  assert.ok(home.text.includes(`href="/directorio"`));
  assert.equal((home.text.match(/<h1\b/gi) || []).length, 1, "portada debe tener exactamente un <h1>");

  const dir = await request(buildTestApp()).get("/directorio?technology=nodejs");
  assert.equal(dir.status, 200);
  assert.ok(dir.text.includes(`<link rel="canonical" href="${baseUrl}/directorio" />`));
  assert.ok(dir.text.includes(`"ItemList"`));
  assert.ok(dir.text.includes(`"BreadcrumbList"`));
  assert.ok(dir.text.includes("Mariana Torrico"));
});

test("/llms.txt expone guía institucional estructurada para buscadores con IA (GEO)", async () => {
  const res = await request(buildTestApp()).get("/llms.txt");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /text\/plain/);
  assert.ok(res.text.includes(`${baseUrl}/directorio`));
  assert.ok(res.text.includes(`${baseUrl}/posgrados`));
  assert.ok(res.text.includes(`${baseUrl}/sitemap.xml`));
});

test("/perfil/:slug respeta privacidad (public, link_only, 404 real y vista previa admin)", async () => {
  const pub = await request(buildTestApp()).get("/perfil/mariana-torrico");
  assert.equal(pub.status, 200);
  assert.ok(pub.text.includes("<title>Mariana Torrico — Ingeniera Backend · Ingeniería Informática UAJMS</title>"));
  assert.ok(pub.text.includes('<meta name="robots" content="index, follow" />'));
  assert.ok(pub.text.includes(`"ProfilePage"`));
  assert.ok(pub.text.includes(`"BreadcrumbList"`));
  assert.ok(pub.text.includes(`"Node.js"`));

  const linkOnly = await request(buildTestApp()).get("/perfil/perfil-enlace");
  assert.equal(linkOnly.status, 200);
  assert.ok(linkOnly.text.includes('<meta name="robots" content="noindex, nofollow" />'));
  assert.ok(!linkOnly.text.includes(`"ProfilePage"`));

  const missing = await request(buildTestApp()).get("/perfil/no-existe-slug");
  assert.equal(missing.status, 404);
  assert.ok(missing.text.includes('<meta name="robots" content="noindex, nofollow" />'));

  const privateAnon = await request(buildTestApp()).get("/perfil/perfil-pendiente");
  assert.equal(privateAnon.status, 404);

  const privateAdmin = await request(buildTestApp({ asAdmin: true })).get("/perfil/perfil-pendiente");
  assert.equal(privateAdmin.status, 200);
  assert.ok(privateAdmin.text.includes('<meta name="robots" content="noindex, nofollow" />'));
});

test("/posgrados/:slug inyecta Course JSON-LD y devuelve 404 real para slugs inexistentes", async () => {
  const ok = await request(buildTestApp()).get("/posgrados/diplomado-ia");
  assert.equal(ok.status, 200);
  assert.ok(ok.text.includes("Diplomado en Inteligencia Artificial"));
  assert.ok(ok.text.includes(`"Course"`));
  assert.ok(ok.text.includes(`"BreadcrumbList"`));
  assert.ok(ok.text.includes(`${baseUrl}/multimedia/posgrados/ia.webp`));

  const notFound = await request(buildTestApp()).get("/posgrados/no-existe");
  assert.equal(notFound.status, 404);
});

test("archivos SEO estáticos antiguos fueron eliminados y páginas privadas llevan noindex", () => {
  assert.equal(fs.existsSync(path.join(frontendDir, "robots.txt")), false);
  assert.equal(fs.existsSync(path.join(frontendDir, "sitemap.xml")), false);
  assert.equal(fs.existsSync(path.join(frontendDir, "assets", "og-image.png")), true);

  for (const file of ["admin.html", "dashboard.html", "login.html", "registro.html", "cartas.html"]) {
    const html = fs.readFileSync(path.join(frontendDir, file), "utf8");
    assert.ok(html.includes('content="noindex, nofollow"'), `Falta noindex en ${file}`);
  }
});
