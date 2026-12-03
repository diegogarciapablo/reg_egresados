import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { buildInstitutionalTemplates, INSTITUTIONAL_TEMPLATE_IDS } from "../../frontend/certificate-studio/templates-demo.js";
import { inspectMediaBuffer } from "../src/application/certificate-studio/media.js";
import { documentSchema, parse } from "../src/application/certificate-studio/validation.js";

const logos = [
  { id: "186b633a-4e4d-4801-8a64-10536118a001", file: "escudo-uajms.jpg", name: "Escudo de la UAJMS" },
  { id: "186b633a-4e4d-4801-8a64-10536118a002", file: "logo-informatica.png", name: "Ingeniería Informática UAJMS" },
];

async function seedLogo(client, logo) {
  const content = await readFile(new URL(`../../frontend/assets/${logo.file}`, import.meta.url));
  const { width, height, mime } = inspectMediaBuffer(content);
  const { rows: [existing] } = await client.query(`
    SELECT id FROM certificate_studio_assets
    WHERE kind = 'logo' AND (id = $1 OR content = $2)
    ORDER BY (id = $1) DESC, created_at, id LIMIT 1
  `, [logo.id, content]);
  if (existing) return existing.id;
  await client.query(`
    INSERT INTO certificate_studio_assets(id, name, kind, mime_type, content, width, height, byte_size)
    VALUES ($1, $2, 'logo', $3, $4, $5, $6, $7)
  `, [logo.id, logo.name, mime, content, width, height, content.length]);
  return logo.id;
}

export async function seedCertificateDefaults(client) {
  const ids = [];
  for (const logo of logos) ids.push(await seedLogo(client, logo));
  for (const { key, category, name, document } of buildInstitutionalTemplates()) {
    const id = INSTITUTIONAL_TEMPLATE_IDS[key];
    const added = await client.query(`
      INSERT INTO certificate_studio_templates(id, name, category, is_demo) VALUES ($1, $2, $3, TRUE)
      ON CONFLICT (id) DO NOTHING RETURNING id
    `, [id, name, category]);
    if (!added.rowCount) continue;

    const modern = key === "demo-aprobacion";
    if (modern) {
      document.layers.push({
        id: randomUUID(), name: "Base para el escudo", type: "shape", shape: "rectangle",
        x: 17, y: 12, width: 30, height: 29, borderRadius: 1.5, color: "#ffffff",
        rotation: 0, locked: false,
      });
    }
    for (const [index, logo] of logos.entries()) {
      document.layers.push({
        id: randomUUID(), name: logo.name, type: "image", role: "logo", assetId: ids[index],
        x: index === 0 ? 19 : 251, y: modern ? 15 : key === "demo-reconocimiento" ? 23 : 27,
        width: 27, height: modern ? 23 : 21, preserveAspect: true, rotation: 0, locked: false,
      });
    }
    await client.query(`
      INSERT INTO certificate_studio_revisions(template_id, revision, name, document)
      VALUES ($1, 1, $2, $3)
    `, [id, name, parse(documentSchema, document)]);
    await client.query(`
      INSERT INTO certificate_studio_revision_assets(template_id, revision, asset_id)
      SELECT $1, 1, unnest($2::uuid[])
    `, [id, ids]);
  }
}
