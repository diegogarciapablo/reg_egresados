-- Ejecutar solo en BD de prueba que ya tenga la migración aplicada.
-- Las inserciones se revierten al final. Cualquier error inesperado debe fallar.
BEGIN;
DO $$
DECLARE
  m UUID;
  v UUID;
  b TEXT := 'test-' || replace(gen_random_uuid()::text, '-', '');
BEGIN
  INSERT INTO banner_media(name) VALUES ('Prueba aislada') RETURNING id INTO m;
  INSERT INTO banner_media_variants(media_id,variant,storage_key,mime_type,byte_size,width,height)
  VALUES(m,'desktop',replace(gen_random_uuid()::text,'-','') || '.webp','image/webp',100,100,100)
  RETURNING id INTO v;
  INSERT INTO banners(id,display_order) VALUES(b,1);
  INSERT INTO banner_revisions(banner_id,kind,configuration)
  VALUES(b,'published','{"title":["Publicado","Original"]}'),(b,'draft','{"title":["Borrador","Nuevo"]}');
  INSERT INTO banner_media_usage(banner_id,revision_kind,slot,variant_id)
  VALUES(b,'published','main:desktop',v);
  BEGIN
    DELETE FROM banner_media WHERE id=m;
    RAISE EXCEPTION 'Se permitió borrar un medio referenciado';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    UPDATE banner_revisions SET configuration='[]'::jsonb WHERE banner_id=b AND kind='draft';
    RAISE EXCEPTION 'Se permitió configuración que no es objeto';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  UPDATE banner_revisions SET configuration='{"title":["Borrador","Editado"]}' WHERE banner_id=b AND kind='draft';
  IF NOT EXISTS (SELECT 1 FROM banner_revisions WHERE banner_id=b AND kind='published' AND configuration->'title'->>0='Publicado') THEN
    RAISE EXCEPTION 'La edición alteró la revisión publicada';
  END IF;
  BEGIN
    UPDATE banner_media_variants SET storage_key='../escape.webp' WHERE id=v;
    RAISE EXCEPTION 'Se permitió una clave de almacenamiento inválida';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  DELETE FROM banners WHERE id=b;
  DELETE FROM banner_media WHERE id=m;
  RAISE NOTICE 'Comprobaciones de esquema correctas';
END $$;
ROLLBACK;
