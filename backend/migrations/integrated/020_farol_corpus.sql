-- Esquema institucional. Solo se publican guías aprobadas mediante el migrador.
DO $corpus$
DECLARE
  scope_name text;
  corpus text;
BEGIN
  FOREACH scope_name IN ARRAY ARRAY['publico','graduados','admin'] LOOP
    corpus := 'ai_' || scope_name;
    EXECUTE format('CREATE SCHEMA %I', corpus);
    EXECUTE format('CREATE TABLE %I.documents (
      id text PRIMARY KEY,
      module_id text NOT NULL,
      destination_id text NOT NULL,
      retired_at timestamptz
    )', corpus);
    EXECUTE format('CREATE TABLE %1$I.versions (
      document_id text NOT NULL REFERENCES %1$I.documents(id),
      hash text NOT NULL CHECK (hash ~ ''^[a-f0-9]{64}$''),
      version text NOT NULL,
      title text NOT NULL,
      editorial_status text NOT NULL CHECK (editorial_status IN (''aprobada'', ''pendiente_aprobacion'', ''borrador'', ''retirada'')),
      source_ref text NOT NULL,
      code_revision text NOT NULL,
      active boolean NOT NULL,
      imported_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (document_id, hash)
    )', corpus);
    EXECUTE format('CREATE UNIQUE INDEX assistant_one_active_version ON %I.versions(document_id) WHERE active', corpus);
    EXECUTE format('CREATE TABLE %1$I.fragments (
      document_id text NOT NULL,
      hash text NOT NULL,
      section_id text NOT NULL,
      ordinal integer NOT NULL CHECK (ordinal > 0),
      heading text NOT NULL,
      content text NOT NULL,
      search_title text NOT NULL,
      search_heading text NOT NULL,
      search_body text NOT NULL,
      search_vector tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector(''pg_catalog.spanish'', search_title), ''A'') ||
        setweight(to_tsvector(''pg_catalog.spanish'', search_heading), ''B'') ||
        setweight(to_tsvector(''pg_catalog.spanish'', search_body), ''D'')
      ) STORED,
      PRIMARY KEY (document_id, hash, section_id, ordinal),
      FOREIGN KEY (document_id, hash) REFERENCES %1$I.versions(document_id, hash)
    )', corpus);
    EXECUTE format('CREATE INDEX assistant_fragments_fts ON %I.fragments USING GIN (search_vector)', corpus);

    EXECUTE format('CREATE VIEW %1$I.published_fragments AS
      SELECT d.id, d.module_id, d.destination_id, v.title, v.version, v.hash,
             v.editorial_status, f.section_id, f.ordinal, f.heading, f.content, f.search_vector
      FROM %1$I.documents d JOIN %1$I.versions v ON v.document_id=d.id
        JOIN %1$I.fragments f ON f.document_id=v.document_id AND f.hash=v.hash
      WHERE d.retired_at IS NULL AND v.active AND v.editorial_status = ''aprobada''', corpus);
  END LOOP;
END;
$corpus$;

CREATE SCHEMA assistant_events;
CREATE TABLE assistant_events.queries (
  id uuid PRIMARY KEY,
  scope text NOT NULL CHECK (scope IN ('publico','graduados','admin')),
  module_id text NOT NULL,
  intent text NOT NULL,
  status text NOT NULL,
  skill_ids text[] NOT NULL,
  source_ids text[] NOT NULL,
  problem_category text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE assistant_events.feedback (
  event_id uuid PRIMARY KEY REFERENCES assistant_events.queries(id) ON DELETE CASCADE,
  rating text NOT NULL CHECK (rating IN ('positiva','negativa')),
  created_at timestamptz NOT NULL DEFAULT now()
);
