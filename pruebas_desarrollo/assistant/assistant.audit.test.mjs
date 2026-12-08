import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { openOriginalLocalRuntime } from "../../backend/src/application/assistant/originalLocalRuntime.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const docsRoot = path.join(root, "docs/asistente");
const manualsRoot = path.join(root, "documentacion/manuales");

test("el corpus conserva exactamente 68 guías sin aprobación automática, 22 Skills y 12 recorridos", () => {
  let guideCount = 0;
  let skillCount = 0;
  for (const scope of ["publico", "graduados", "admin"]) {
    const cat = JSON.parse(readFileSync(path.join(docsRoot, "catalogos", `${scope}.json`), "utf8"));
    guideCount += cat.guias.length;
    for (const entry of cat.guias) {
      const abs = path.resolve(path.join(docsRoot, "catalogos"), entry.archivo);
      const raw = readFileSync(abs, "utf8").replace(/\r\n/g, "\n");
      const meta = JSON.parse(raw.match(/^---\n([\s\S]*?)\n---/)[1]);
      assert.equal(meta.estado, "pendiente_aprobacion", `La guía ${meta.id} no debe aprobarse automáticamente`);
    }
    const sk = JSON.parse(readFileSync(path.join(docsRoot, "skills", `${scope}.json`), "utf8"));
    skillCount += sk.skills.length;
    const extraDir = path.join(docsRoot, "skills", scope);
    if (existsSync(extraDir)) {
      for (const d of readdirSync(extraDir, { withFileTypes: true })) {
        if (d.isDirectory() && existsSync(path.join(extraDir, d.name, "manifest.json"))) skillCount++;
      }
    }
  }
  const studioSkillSrc = readFileSync(path.join(root, "backend/src/application/assistant/studioSkills.js"), "utf8");
  assert.match(studioSkillSrc, /graduados\.progreso-verificable/);
  skillCount += 1;

  const tourSrc = readFileSync(path.join(root, "backend/src/application/assistant/webTours.js"), "utf8");
  const extraTours = [...tourSrc.matchAll(/extra\(\s*"([^"]+)"/g)].length;
  assert.equal(guideCount, 68);
  assert.equal(skillCount, 22);
  assert.equal(4 + extraTours, 12);
});

test("los 7 manuales generados (MD, HTML y PDF) incluyen aviso de borrador, separan ámbitos y no filtran secretos", () => {
  const slugs = [
    "01-manual-general-usuarios",
    "02-manual-administrativo",
    "03-manual-banner-studio",
    "04-manual-certificate-studio-pro",
    "05-manual-assistant-studio",
    "06-manual-tecnico",
    "07-guias-rapidas",
  ];
  assert.ok(existsSync(path.join(manualsRoot, "README.md")));
  const forbidden = [/Prueba123!/i, /Farol-Laboratorio-42/i, /gsk_[A-Za-z0-9]{10,}/, /ASSISTANT_LLM_API_KEY\s*=\s*\S+/];

  for (const slug of slugs) {
    const md = readFileSync(path.join(manualsRoot, "markdown", `${slug}.md`), "utf8");
    const html = readFileSync(path.join(manualsRoot, "html", `${slug}.html`), "utf8");
    const pdf = readFileSync(path.join(manualsRoot, "pdf", `${slug}.pdf`));

    assert.match(md, /BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL/);
    assert.match(html, /BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL/);
    assert.match(html, /Escudo de la UAJMS/);
    assert.match(html, /Logo Ingeniería Informática UAJMS/);
    assert.equal(pdf.subarray(0, 5).toString("utf8"), "%PDF-");
    assert.ok(pdf.length > 50_000, `PDF demasiado pequeño: ${slug}`);

    for (const rx of forbidden) {
      assert.doesNotMatch(md, rx, `Fuga en ${slug}.md`);
      assert.doesNotMatch(html, rx, `Fuga en ${slug}.html`);
    }
  }

  // El manual general de usuarios no incluye guías administrativas restringidas
  const userManual = readFileSync(path.join(manualsRoot, "markdown/01-manual-general-usuarios.md"), "utf8");
  assert.doesNotMatch(userManual, /`adm-[a-z-]+`/);
});

test("el runtime original-local rechaza producción y el motor de recorridos suprime señales en 8081", async () => {
  await assert.rejects(
    openOriginalLocalRuntime({ NODE_ENV: "production", ASSISTANT_MODE: "original-local", ASSISTANT_PGHOST: "egresados_ai_lab_db" }),
    /Configuración de integración local inválida/,
  );
  await assert.rejects(
    openOriginalLocalRuntime({ NODE_ENV: "development", ASSISTANT_MODE: "laboratorio", ASSISTANT_PGHOST: "egresados_ai_lab_db" }),
    /Configuración de integración local inválida/,
  );
  const tourEngine = readFileSync(path.join(root, "frontend/js/assistant-tour.js"), "utf8");
  assert.match(tourEngine, /context\?\.entorno === "original-local"/);
});
