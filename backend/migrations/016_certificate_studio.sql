CREATE TABLE certificate_studio_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL CHECK (length(btrim(name)) > 0),
  current_revision INTEGER NOT NULL DEFAULT 1 CHECK (current_revision > 0),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE certificate_studio_revisions (
  template_id UUID NOT NULL REFERENCES certificate_studio_templates(id),
  revision INTEGER NOT NULL CHECK (revision > 0),
  name VARCHAR(160) NOT NULL,
  document JSONB NOT NULL CHECK (jsonb_typeof(document) = 'object'),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (template_id, revision)
);

ALTER TABLE certificate_studio_templates ADD CONSTRAINT certificate_studio_current_revision
  FOREIGN KEY (id, current_revision) REFERENCES certificate_studio_revisions(template_id, revision)
  DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE certificate_studio_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL CHECK (length(btrim(name)) > 0),
  kind VARCHAR(12) NOT NULL CHECK (kind IN ('image', 'logo', 'signature', 'seal')),
  mime_type VARCHAR(20) NOT NULL CHECK (mime_type = 'image/png'),
  content BYTEA NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 3145728),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE certificate_studio_revision_assets (
  template_id UUID NOT NULL,
  revision INTEGER NOT NULL,
  asset_id UUID NOT NULL REFERENCES certificate_studio_assets(id),
  PRIMARY KEY (template_id, revision, asset_id),
  FOREIGN KEY (template_id, revision) REFERENCES certificate_studio_revisions(template_id, revision)
);

CREATE TABLE certificate_studio_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL,
  revision INTEGER NOT NULL,
  request_hash CHAR(64) NOT NULL UNIQUE,
  status VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued')),
  participant_count INTEGER NOT NULL CHECK (participant_count BETWEEN 1 AND 100),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  issued_at TIMESTAMPTZ,
  CHECK ((status = 'issued') = (issued_at IS NOT NULL)),
  FOREIGN KEY (template_id, revision) REFERENCES certificate_studio_revisions(template_id, revision)
);

CREATE SEQUENCE certificate_studio_folio_seq AS BIGINT;

CREATE TABLE certificate_studio_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES certificate_studio_batches(id),
  position INTEGER NOT NULL CHECK (position > 0),
  folio VARCHAR(40) NOT NULL UNIQUE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  participant_name VARCHAR(160) NOT NULL,
  participant_data JSONB NOT NULL CHECK (jsonb_typeof(participant_data) = 'object'),
  pdf BYTEA NOT NULL CHECK (octet_length(pdf) > 0),
  status VARCHAR(10) NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'revoked')),
  issued_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  revocation_reason VARCHAR(300),
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL AND revocation_reason IS NOT NULL)),
  UNIQUE (batch_id, position)
);

CREATE INDEX certificate_studio_batches_history ON certificate_studio_batches (created_at DESC, id);
