-- Migración 017: Certificate Studio Pro (Centro de control, galería, biblioteca multimedia,
-- borradores de importación, trazabilidad de verificación y procesamiento masivo persistente).
-- Aditiva y compatible con migración 016 y emisiones existentes.

-- 1. Metadatos de plantillas (categoría, archivo, demostración)
ALTER TABLE certificate_studio_templates
  ADD COLUMN IF NOT EXISTS category VARCHAR(60) NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificate_studio_templates_status_chk') THEN
    ALTER TABLE certificate_studio_templates
      ADD CONSTRAINT certificate_studio_templates_status_chk CHECK (status IN ('active', 'archived'));
  END IF;
END $$;

-- 2. Biblioteca multimedia ampliada (categorías, PNG/JPEG/WebP, dimensiones y peso)
ALTER TABLE certificate_studio_assets
  ADD COLUMN IF NOT EXISTS width INTEGER,
  ADD COLUMN IF NOT EXISTS height INTEGER,
  ADD COLUMN IF NOT EXISTS byte_size INTEGER,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE certificate_studio_assets
SET byte_size = octet_length(content)
WHERE byte_size IS NULL;

DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'certificate_studio_assets'::regclass
      AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%kind%' OR pg_get_constraintdef(oid) LIKE '%mime_type%' OR pg_get_constraintdef(oid) LIKE '%octet_length%')
  LOOP
    EXECUTE format('ALTER TABLE certificate_studio_assets DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE certificate_studio_assets
  ADD CONSTRAINT certificate_studio_assets_kind_chk
    CHECK (kind IN ('image', 'logo', 'signature', 'seal', 'background', 'frame', 'decorative')),
  ADD CONSTRAINT certificate_studio_assets_mime_chk
    CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  ADD CONSTRAINT certificate_studio_assets_size_chk
    CHECK (octet_length(content) BETWEEN 1 AND 8388608);

-- 3. Lotes profesionales y procesamiento masivo hasta 1000 participantes
ALTER TABLE certificate_studio_batches
  ADD COLUMN IF NOT EXISTS event_name VARCHAR(200) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS filename_pattern VARCHAR(120) NOT NULL DEFAULT '{folio}_{nombre}',
  ADD COLUMN IF NOT EXISTS processed_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS success_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS failed_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS error_summary TEXT;

UPDATE certificate_studio_batches
SET processed_count = participant_count,
    success_count = participant_count
WHERE status = 'issued' AND processed_count = 0;

DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'certificate_studio_batches'::regclass
      AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%participant_count%' OR pg_get_constraintdef(oid) LIKE '%status%')
  LOOP
    EXECUTE format('ALTER TABLE certificate_studio_batches DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE certificate_studio_batches
  ADD CONSTRAINT certificate_studio_batches_count_chk
    CHECK (participant_count BETWEEN 1 AND 1000),
  ADD CONSTRAINT certificate_studio_batches_status_chk
    CHECK (status IN ('draft', 'queued', 'processing', 'issued', 'completed', 'partial', 'failed', 'cancelled'));

-- 4. Certificados emitidos: código de verificación no predecible, marca de demostración e integridad SHA-256
ALTER TABLE certificate_studio_issues
  ADD COLUMN IF NOT EXISTS verification_code VARCHAR(24),
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sha256 CHAR(64),
  ADD COLUMN IF NOT EXISTS byte_size INTEGER;

UPDATE certificate_studio_issues
SET byte_size = octet_length(pdf)
WHERE byte_size IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cs_issues_verification_code
  ON certificate_studio_issues (verification_code)
  WHERE verification_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cs_issues_batch_status
  ON certificate_studio_issues (batch_id, status);

-- 5. Cola persistente de trabajos de emisión masiva en PostgreSQL
CREATE TABLE IF NOT EXISTS certificate_studio_batch_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES certificate_studio_batches(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position > 0),
  participant_name VARCHAR(160) NOT NULL,
  participant_data JSONB NOT NULL CHECK (jsonb_typeof(participant_data) = 'object'),
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  issue_id UUID REFERENCES certificate_studio_issues(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, position)
);

CREATE INDEX IF NOT EXISTS idx_cs_batch_jobs_pending
  ON certificate_studio_batch_jobs (status, batch_id, position);

-- 6. Borradores temporales de importación (acceso exclusivo por administrador con expiración)
CREATE TABLE IF NOT EXISTS certificate_studio_import_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id UUID REFERENCES certificate_studio_templates(id) ON DELETE SET NULL,
  revision INTEGER,
  payload JSONB NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE INDEX IF NOT EXISTS idx_cs_import_drafts_user
  ON certificate_studio_import_drafts (user_id, updated_at DESC);

-- 7. Registro agregado de actividad de verificación pública (sin IP ni datos personales)
CREATE TABLE IF NOT EXISTS certificate_studio_verifications (
  id BIGSERIAL PRIMARY KEY,
  issue_id UUID REFERENCES certificate_studio_issues(id) ON DELETE SET NULL,
  result VARCHAR(20) NOT NULL CHECK (result IN ('issued', 'revoked', 'demo', 'not_found')),
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cs_verifications_checked_at
  ON certificate_studio_verifications (checked_at DESC);
