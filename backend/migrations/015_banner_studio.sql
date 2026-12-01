-- Candidato de migración 015: Banner Studio.
-- Ejecutar mediante scripts/migrate.js solo tras validar en una BD aislada.
-- No modifica tablas existentes. El ejecutor de migraciones controla la transacción.

CREATE TABLE banner_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL CHECK (length(btrim(name)) > 0),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE banner_media_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  media_id UUID NOT NULL REFERENCES banner_media(id) ON DELETE CASCADE,
  variant VARCHAR(16) NOT NULL CHECK (variant IN ('original','desktop','tablet','mobile','svg')),
  storage_key VARCHAR(255) NOT NULL UNIQUE CHECK (storage_key ~ '^[a-f0-9]{32,64}\.(webp|png|jpg|svg)$'),
  mime_type VARCHAR(32) NOT NULL CHECK (mime_type IN ('image/webp','image/png','image/jpeg','image/svg+xml')),
  byte_size BIGINT NOT NULL CHECK (byte_size > 0),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  publishable BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (media_id, variant),
  CHECK ((storage_key LIKE '%.webp' AND mime_type = 'image/webp') OR
         (storage_key LIKE '%.png' AND mime_type = 'image/png') OR
         (storage_key LIKE '%.jpg' AND mime_type = 'image/jpeg') OR
         (storage_key LIKE '%.svg' AND mime_type = 'image/svg+xml')),
  CHECK (variant <> 'svg' OR mime_type = 'image/svg+xml')
);

-- IDs textuales: preservan alumni, empleos, empresas, perfil, formacion,
-- pertenencia; los nuevos IDs podrán generarse mediante UUID en el servicio.
CREATE TABLE banners (
  id VARCHAR(80) PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
  active BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL CHECK (display_order > 0),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_banners_public_order ON banners(display_order, id) WHERE active;

-- Una revisión de trabajo y una publicada. El servicio publicará en una sola
-- transacción, copiando configuración y relaciones validadas; editar el borrador
-- no cambia la revisión publicada. JSONB no contendrá blobs ni URLs temporales.
CREATE TABLE banner_revisions (
  banner_id VARCHAR(80) NOT NULL REFERENCES banners(id) ON DELETE CASCADE,
  kind VARCHAR(12) NOT NULL CHECK (kind IN ('draft','published')),
  schema_version INTEGER NOT NULL DEFAULT 1 CHECK (schema_version > 0),
  configuration JSONB NOT NULL CHECK (jsonb_typeof(configuration) = 'object'),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (banner_id, kind)
);

-- Referenciar variantes concretas, no rutas arbitrarias ni recursos mutables.
-- slot: main:desktop, main:tablet, main:mobile, graphic:<id>:<variant>, etc.
-- El servicio define/valida el vocabulario completo al derivar el DTO final.
CREATE TABLE banner_media_usage (
  banner_id VARCHAR(80) NOT NULL,
  revision_kind VARCHAR(12) NOT NULL,
  slot VARCHAR(180) NOT NULL CHECK (length(btrim(slot)) > 0),
  variant_id UUID NOT NULL REFERENCES banner_media_variants(id) ON DELETE RESTRICT,
  PRIMARY KEY (banner_id, revision_kind, slot),
  FOREIGN KEY (banner_id, revision_kind) REFERENCES banner_revisions(banner_id, kind) ON DELETE CASCADE
);
CREATE INDEX idx_banner_media_usage_variant ON banner_media_usage(variant_id);

CREATE TABLE banner_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  schema_version INTEGER NOT NULL DEFAULT 1 CHECK (schema_version > 0),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  autoplay BOOLEAN NOT NULL DEFAULT FALSE,
  interval_ms INTEGER NOT NULL DEFAULT 10000 CHECK (interval_ms BETWEEN 1000 AND 120000),
  configuration JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(configuration) = 'object'),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Autoplay queda apagado en este candidato mientras no se acuerde un control
-- accesible. Se preserva la duración aprobada. No se crean banners de demo aquí.
INSERT INTO banner_settings (id) VALUES (1);

-- Seis composiciones aprobadas; rutas de recursos estáticos empaquetados.
WITH inserted AS (INSERT INTO banners(id,active,display_order) VALUES ('alumni',TRUE,1) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO banner_revisions(banner_id,kind,configuration) SELECT id, kind, '{"mediaType": "image", "desktopImage": "/banner-studio/assets/images/banner-01.webp", "mobileImage": "/banner-studio/assets/images/banner-01-mobile.webp", "tabletImage": "/banner-studio/assets/images/banner-01-tablet.webp", "videoUrl": "", "id": "alumni", "category": "Orgullo universitario", "title": ["Tu historia", "apenas comienza."], "description": "Tu título es el comienzo de nuevas oportunidades. Forma parte de nuestra comunidad de graduados y lleva tu trayectoria profesional al siguiente nivel.", "buttonDestination": "registro", "buttonText": "Registrarme", "buttonUrl": "/registro", "buttonUpcoming": false, "buttonLocked": false, "secondaryButton": null, "alignment": "left", "contentPosition": "low", "focalPosition": "49% 46%", "mobileFocalPosition": "90% 47%", "overlayDirection": "to right", "overlayOpacity": 0.69, "overlaySpread": 0.58, "photoMotion": "zoom-in", "animation": "rise", "order": 1, "active": true, "placeholderTheme": "identity"}'::jsonb FROM inserted CROSS JOIN (VALUES ('draft'),('published')) AS r(kind);
WITH inserted AS (INSERT INTO banners(id,active,display_order) VALUES ('empleos',TRUE,2) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO banner_revisions(banner_id,kind,configuration) SELECT id, kind, '{"mediaType": "image", "desktopImage": "/banner-studio/assets/images/banner-02.webp", "mobileImage": "/banner-studio/assets/images/banner-02-mobile.webp", "tabletImage": "/banner-studio/assets/images/banner-02-tablet.webp", "videoUrl": "", "id": "empleos", "category": "Inserción laboral", "title": ["Tu talento.", "Nuevos horizontes."], "description": "Conecta tus conocimientos y experiencia con nuevas oportunidades laborales. Prepárate para dar el siguiente paso en tu carrera profesional.", "buttonDestination": "empleos", "buttonText": "Bolsa de trabajo", "buttonUrl": "#bolsa-trabajo", "buttonUpcoming": true, "buttonLocked": true, "buttonMessage": "La bolsa de trabajo estará disponible en una próxima fase de la plataforma.", "secondaryButton": null, "alignment": "right", "focalPosition": "22% 42%", "mobileFocalPosition": "14% 43%", "overlayDirection": "to left", "overlayOpacity": 0.73, "overlaySpread": 0.54, "photoMotion": "pan", "animation": "rise", "order": 2, "active": true, "placeholderTheme": "alumni"}'::jsonb FROM inserted CROSS JOIN (VALUES ('draft'),('published')) AS r(kind);
WITH inserted AS (INSERT INTO banners(id,active,display_order) VALUES ('empresas',TRUE,3) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO banner_revisions(banner_id,kind,configuration) SELECT id, kind, '{"mediaType": "image", "desktopImage": "/banner-studio/assets/images/banner-03.webp", "mobileImage": "/banner-studio/assets/images/banner-03-mobile.webp", "tabletImage": "/banner-studio/assets/images/banner-03-tablet.webp", "videoUrl": "", "id": "empresas", "category": "Empresas y comunidad Alumni", "title": ["El talento", "que conecta."], "description": "Encuentra profesionales comprometidos, conoce sus competencias y conecta tu empresa con el talento de Ingeniería Informática UAJMS.", "buttonDestination": "directorio", "buttonText": "Acceder al directorio", "buttonUrl": "/directorio", "buttonUpcoming": false, "buttonLocked": false, "secondaryButton": null, "alignment": "left", "focalPosition": "33% 24%", "mobileFocalPosition": "94% 26%", "overlayDirection": "to right", "overlayOpacity": 0.79, "overlaySpread": 0.55, "photoMotion": "diagonal", "animation": "rise", "order": 3, "active": true, "placeholderTheme": "innovation"}'::jsonb FROM inserted CROSS JOIN (VALUES ('draft'),('published')) AS r(kind);
WITH inserted AS (INSERT INTO banners(id,active,display_order) VALUES ('perfil',TRUE,4) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO banner_revisions(banner_id,kind,configuration) SELECT id, kind, '{"mediaType": "image", "desktopImage": "/banner-studio/assets/images/banner-04.webp", "mobileImage": "/banner-studio/assets/images/banner-04-mobile.webp", "tabletImage": "/banner-studio/assets/images/banner-04-tablet.webp", "videoUrl": "", "id": "perfil", "category": "Identidad profesional e innovación", "title": ["Haz visible", "lo que sabes hacer."], "description": "Comparte tus proyectos, experiencia y certificaciones. Genera tu CV profesional y crea cartas de presentación desde una misma plataforma.", "buttonDestination": "none", "buttonText": "", "buttonUrl": "", "buttonUpcoming": false, "buttonLocked": false, "secondaryButton": null, "alignment": "left", "focalPosition": "44% 12%", "mobileFocalPosition": "82% 20%", "overlayDirection": "to right", "overlayOpacity": 0.79, "overlaySpread": 0.57, "photoMotion": "drift", "animation": "rise", "order": 4, "active": true, "placeholderTheme": "profiles"}'::jsonb FROM inserted CROSS JOIN (VALUES ('draft'),('published')) AS r(kind);
WITH inserted AS (INSERT INTO banners(id,active,display_order) VALUES ('formacion',TRUE,5) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO banner_revisions(banner_id,kind,configuration) SELECT id, kind, '{"mediaType": "image", "desktopImage": "/banner-studio/assets/images/banner-05.webp", "mobileImage": "/banner-studio/assets/images/banner-05-mobile.webp", "tabletImage": "/banner-studio/assets/images/banner-05-tablet.webp", "videoUrl": "", "id": "formacion", "category": "Formación de posgrado", "title": ["Especialízate.", "Llega más lejos."], "description": "Impulsa tu desarrollo profesional con programas de posgrado, diplomados y especializaciones diseñados para liderar el sector tecnológico.", "buttonDestination": "posgrado", "buttonText": "Posgrado", "buttonUrl": "/posgrados", "buttonUpcoming": false, "buttonLocked": false, "secondaryButton": null, "alignment": "left", "contentPosition": "low", "focalPosition": "100% 42%", "mobileFocalPosition": "87% 40%", "photoInset": 0.42, "overlayDirection": "to right", "overlayOpacity": 0.71, "overlaySpread": 0.52, "photoMotion": "approach", "animation": "rise", "order": 5, "active": true, "placeholderTheme": "learning"}'::jsonb FROM inserted CROSS JOIN (VALUES ('draft'),('published')) AS r(kind);
WITH inserted AS (INSERT INTO banners(id,active,display_order) VALUES ('pertenencia',TRUE,6) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO banner_revisions(banner_id,kind,configuration) SELECT id, kind, '{"mediaType": "image", "desktopImage": "/banner-studio/assets/images/banner-06.webp", "mobileImage": "/banner-studio/assets/images/banner-06-mobile.webp", "tabletImage": "/banner-studio/assets/images/banner-06-tablet.webp", "videoUrl": "", "id": "pertenencia", "category": "Identidad y pertenencia", "title": ["Nuestras raíces.", "Nuestro orgullo."], "description": "Desde Yacuiba, compartimos una identidad universitaria y el compromiso de contribuir al desarrollo tecnológico y profesional de nuestra región chaqueña.", "buttonDestination": "none", "buttonText": "", "buttonUrl": "", "buttonUpcoming": false, "buttonLocked": false, "secondaryButton": null, "alignment": "left", "focalPosition": "44% 25%", "mobileFocalPosition": "90% 28%", "overlayDirection": "to right", "overlayOpacity": 0.88, "overlaySpread": 0.65, "photoMotion": "zoom-out", "animation": "rise", "order": 6, "active": true, "placeholderTheme": "community"}'::jsonb FROM inserted CROSS JOIN (VALUES ('draft'),('published')) AS r(kind);
ALTER TABLE banner_media ADD COLUMN metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
UPDATE banner_settings SET autoplay=TRUE, configuration = '{"fadeDurationMs":1080,"defaultAnimation":"rise","defaultOverlayOpacity":0.70}'::jsonb WHERE id=1;
