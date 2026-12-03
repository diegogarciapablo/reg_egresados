-- Añade el acceso a verificación sin reordenar los banners vigentes.
-- El ejecutor registra los logos y las plantillas de certificados en esta transacción.
WITH inserted AS (
  INSERT INTO banners(id, active, display_order)
  SELECT 'certificados-digitales', TRUE, GREATEST(7, COALESCE(MAX(display_order), 0) + 1) FROM banners
  ON CONFLICT (id) DO NOTHING
  RETURNING id
)
INSERT INTO banner_revisions(banner_id, kind, configuration)
SELECT id, kind, '{
  "id":"certificados-digitales",
  "category":"CERTIFICADOS DIGITALES",
  "title":["TU ESFUERZO.","TU RECONOCIMIENTO."],
  "description":"Consulta y verifica la autenticidad de los certificados emitidos por la Carrera de Ingeniería Informática de la UAJMS.",
  "buttonDestination":"custom",
  "buttonText":"Verificar certificado",
  "buttonUrl":"/verificar-certificado",
  "buttonTarget":"_self",
  "mediaType":"placeholder",
  "alignment":"left",
  "contentPosition":"center",
  "overlayOpacity":0.18,
  "overlayDirection":"to right",
  "animation":"rise",
  "photoMotion":"none"
}'::jsonb
FROM inserted CROSS JOIN (VALUES ('draft'), ('published')) AS revision(kind);
