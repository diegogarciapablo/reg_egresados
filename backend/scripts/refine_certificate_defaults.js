import { randomUUID } from "node:crypto";
import { INSTITUTIONAL_TEMPLATE_IDS } from "../../frontend/certificate-studio/templates-demo.js";
import { VERIFICATION_CODE_FIELD } from "../../frontend/certificate-studio/system-fields.js";
import { documentSchema, parse } from "../src/application/certificate-studio/validation.js";
import { banners } from "../../frontend/banner-studio/js/banners.data.js";
import { validateBanner } from "../src/application/banner/bannerValidation.js";

const placements = {
  "demo-participacion": { x: 224, y: 181, width: 58, color: "#14213d", qr: { x: 239, y: 151, width: 28, height: 28 } },
  "demo-aprobacion": { x: 9, y: 179, width: 58, color: "#ffffff", qr: { x: 22, y: 144, width: 32, height: 32 } },
  "demo-reconocimiento": { x: 225, y: 180.5, width: 58, color: "#14213d", qr: { x: 240, y: 151, width: 28, height: 28 } },
};

const institutionalIds = Object.values(INSTITUTIONAL_TEMPLATE_IDS);

export async function refineCertificateDefaults(client) {
  // 1. Añadir código de verificación visible y posicionar QR dentro del marco en las 3 plantillas institucionales (rev. 1 -> rev. 2)
  for (const [key, id] of Object.entries(INSTITUTIONAL_TEMPLATE_IDS)) {
    const { rows: [template] } = await client.query(`
      SELECT t.id, t.name, r.document, t.current_revision
      FROM certificate_studio_templates t
      JOIN certificate_studio_revisions r ON r.template_id = t.id AND r.revision = t.current_revision
      WHERE t.id = $1 AND t.current_revision = 1 AND t.status = 'active'
        AND t.created_by IS NULL AND r.created_by IS NULL
      FOR UPDATE OF t
    `, [id]);
    if (!template) continue;
    const { document } = template;
    if (document.layers.some(({ field }) => field === VERIFICATION_CODE_FIELD)) continue;

    const placement = placements[key];
    const qr = document.layers.find(({ type }) => type === "qr");
    if (qr && placement.qr) Object.assign(qr, placement.qr);

    if (key === "demo-aprobacion") {
      const caption = document.layers.find(({ name }) => name === "Etiqueta QR lateral");
      if (caption) {
        caption.text = "ESCANEA PARA VERIFICAR";
        caption.y = 193;
      }
    }

    const appearance = {
      x: placement.x, y: placement.y, width: placement.width, color: placement.color,
      rotation: 0, locked: false, visible: true, opacity: 1,
      font: "inter", align: "center", lineHeight: 1.05, autoFit: true,
    };
    document.layers.push(
      { ...appearance, id: randomUUID(), name: "Etiqueta de verificación", type: "text", text: "Código de verificación", size: 8, height: 4.1 },
      { ...appearance, id: randomUUID(), name: "Código de verificación", type: "field", field: VERIFICATION_CODE_FIELD, y: placement.y + 4.2, height: 5.5, size: 9.5, bold: true },
    );

    await client.query(`
      INSERT INTO certificate_studio_revisions(template_id, revision, name, document)
      VALUES ($1, 2, $2, $3)
    `, [id, template.name, parse(documentSchema, document)]);
    await client.query(`
      INSERT INTO certificate_studio_revision_assets(template_id, revision, asset_id)
      SELECT template_id, 2, asset_id FROM certificate_studio_revision_assets
      WHERE template_id = $1 AND revision = 1
    `, [id]);
    await client.query(
      "UPDATE certificate_studio_templates SET current_revision = 2, updated_at = now() WHERE id = $1",
      [id],
    );
  }

  // 2. Limpiar plantillas ficticias heredadas: eliminar las que no tienen lotes y archivar las que tienen emisiones históricas
  const { rows: removableTemplates } = await client.query(`
    SELECT t.id FROM certificate_studio_templates t
    WHERE t.id <> ALL($1::uuid[])
      AND (t.name LIKE 'PRUEBA FICTICIA · %' OR t.name LIKE 'DEMO NO OFICIAL · %')
      AND NOT EXISTS (SELECT 1 FROM certificate_studio_batches b WHERE b.template_id = t.id)
  `, [institutionalIds]);
  if (removableTemplates.length) {
    const removableIds = removableTemplates.map(({ id }) => id);
    await client.query("DELETE FROM certificate_studio_import_drafts WHERE template_id = ANY($1::uuid[])", [removableIds]);
    await client.query("DELETE FROM certificate_studio_revision_assets WHERE template_id = ANY($1::uuid[])", [removableIds]);
    await client.query("DELETE FROM certificate_studio_revisions WHERE template_id = ANY($1::uuid[])", [removableIds]);
    await client.query("DELETE FROM certificate_studio_templates WHERE id = ANY($1::uuid[])", [removableIds]);
  }

  await client.query(`
    UPDATE certificate_studio_templates t
    SET status = 'archived',
        archived_at = COALESCE(t.archived_at, now()),
        updated_at = now()
    WHERE t.id <> ALL($1::uuid[])
      AND (t.name LIKE 'PRUEBA FICTICIA · %' OR t.name LIKE 'DEMO NO OFICIAL · %')
      AND t.status = 'active'
  `, [institutionalIds]);

  // 3. Limpiar biblioteca multimedia: retirar "Muestra gráfica ficticia" (eliminar si sin uso, archivar si vinculada a historial)
  await client.query(`
    DELETE FROM certificate_studio_assets a
    WHERE a.name = 'Muestra gráfica ficticia'
      AND NOT EXISTS (SELECT 1 FROM certificate_studio_revision_assets ra WHERE ra.asset_id = a.id)
  `);
  await client.query(`
    UPDATE certificate_studio_assets a
    SET archived_at = COALESCE(a.archived_at, now()),
        updated_at = now()
    WHERE a.name = 'Muestra gráfica ficticia'
      AND a.archived_at IS NULL
  `);

  // Normalizar nombres de los dos logos institucionales si fueron registrados con sufijo temporal
  await client.query(`
    UPDATE certificate_studio_assets
    SET name = 'Escudo de la UAJMS', updated_at = now()
    WHERE kind = 'logo' AND name = 'Escudo UAJMS · portal institucional' AND archived_at IS NULL
  `);
  await client.query(`
    UPDATE certificate_studio_assets
    SET name = 'Ingeniería Informática UAJMS', updated_at = now()
    WHERE kind = 'logo' AND name = 'Ingeniería Informática · portal institucional' AND archived_at IS NULL
  `);

  // 4. Actualizar el séptimo banner (certificados-digitales) con su fotografía institucional versionada y nuevo encuadre
  // Solo aplica si aún conserva la configuración inicial/placeholder o el título anterior sin edición posterior.
  const seventhBanner = banners.find(({ id }) => id === "certificados-digitales");
  if (seventhBanner) {
    const { config } = validateBanner(structuredClone(seventhBanner));
    const updated = await client.query(`
      UPDATE banner_revisions
      SET configuration = $1::jsonb, updated_at = now()
      WHERE banner_id = 'certificados-digitales'
        AND kind IN ('draft', 'published')
        AND (
          configuration->>'mediaType' = 'placeholder'
          OR configuration->'title' = '["TU ESFUERZO.","TU RECONOCIMIENTO."]'::jsonb
        )
      RETURNING kind
    `, [JSON.stringify(config)]);
    if (updated.rowCount > 0) {
      await client.query(
        "DELETE FROM banner_media_usage WHERE banner_id = 'certificados-digitales'",
      );
      await client.query(
        "UPDATE banners SET active = TRUE, version = version + 1, updated_at = now() WHERE id = 'certificados-digitales'",
      );
    }
  }
}
