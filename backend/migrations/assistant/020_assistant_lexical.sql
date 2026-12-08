-- Migración exclusiva del clúster de laboratorio del asistente.
DO $guard$
BEGIN
  IF current_database() <> 'red_alumni_ai_lab' OR session_user <> 'assistant_lab_owner'
     OR current_setting('server_version_num')::integer / 10000 <> 16
     OR to_regclass('public.graduates') IS NOT NULL THEN
    RAISE EXCEPTION 'Destino inválido para migrar el asistente';
  END IF;
END;
$guard$;

REVOKE ALL ON DATABASE red_alumni_ai_lab FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA assistant_control;
CREATE TABLE assistant_control.migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

DO $corpus$
DECLARE
  scope_name text;
  corpus text;
  owner_role text;
  writer_role text;
  reader_role text;
  eval_role text;
  role_name text;
BEGIN
  FOREACH scope_name IN ARRAY ARRAY['publico','graduados','admin'] LOOP
    corpus := 'ai_' || scope_name;
    owner_role := 'ai_owner_' || scope_name;
    writer_role := 'ai_ingest_' || scope_name;
    reader_role := 'ai_read_' || scope_name;
    eval_role := 'ai_eval_' || scope_name;

    EXECUTE format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS', owner_role);
    FOREACH role_name IN ARRAY ARRAY[writer_role, reader_role, eval_role] LOOP
      EXECUTE format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 4', role_name);
      EXECUTE format('GRANT CONNECT ON DATABASE red_alumni_ai_lab TO %I', role_name);
      EXECUTE format('ALTER ROLE %I IN DATABASE red_alumni_ai_lab SET search_path TO pg_catalog', role_name);
      EXECUTE format('ALTER ROLE %I IN DATABASE red_alumni_ai_lab SET statement_timeout TO %L', role_name, '2000ms');
    END LOOP;

    EXECUTE format('CREATE SCHEMA %I AUTHORIZATION %I', corpus, owner_role);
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
    EXECUTE format('CREATE VIEW %1$I.current_fragments AS
      SELECT d.id, d.module_id, d.destination_id, v.title, v.version, v.hash,
             v.editorial_status, f.section_id, f.ordinal, f.heading, f.content, f.search_vector
      FROM %1$I.documents d JOIN %1$I.versions v ON v.document_id=d.id
        JOIN %1$I.fragments f ON f.document_id=v.document_id AND f.hash=v.hash
      WHERE d.retired_at IS NULL AND v.active AND v.editorial_status IN (''aprobada'', ''pendiente_aprobacion'')', corpus);
    EXECUTE format('CREATE VIEW %1$I.published_fragments AS
      SELECT * FROM %1$I.current_fragments WHERE editorial_status = ''aprobada''', corpus);

    EXECUTE format('ALTER TABLE %I.documents OWNER TO %I', corpus, owner_role);
    EXECUTE format('ALTER TABLE %I.versions OWNER TO %I', corpus, owner_role);
    EXECUTE format('ALTER TABLE %I.fragments OWNER TO %I', corpus, owner_role);
    EXECUTE format('ALTER VIEW %I.current_fragments OWNER TO %I', corpus, owner_role);
    EXECUTE format('ALTER VIEW %I.published_fragments OWNER TO %I', corpus, owner_role);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I, %I, %I', corpus, writer_role, reader_role, eval_role);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON %1$I.documents, %1$I.versions TO %2$I', corpus, writer_role);
    EXECUTE format('GRANT SELECT, INSERT ON %I.fragments TO %I', corpus, writer_role);
    EXECUTE format('GRANT SELECT ON %I.published_fragments TO %I', corpus, reader_role);
    EXECUTE format('GRANT SELECT ON %I.current_fragments TO %I', corpus, eval_role);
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
CREATE TABLE assistant_events.evaluations (
  id uuid PRIMARY KEY,
  bank_version text NOT NULL,
  results jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE ROLE ai_events LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 3;
CREATE ROLE ai_evaluator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
GRANT CONNECT ON DATABASE red_alumni_ai_lab TO ai_events, ai_evaluator;
GRANT USAGE ON SCHEMA assistant_events TO ai_events, ai_evaluator;
GRANT INSERT ON assistant_events.queries, assistant_events.feedback TO ai_events;
GRANT SELECT ON assistant_events.feedback TO ai_events;
GRANT SELECT (id, scope, created_at) ON assistant_events.queries TO ai_events;
GRANT INSERT ON assistant_events.evaluations TO ai_evaluator;
INSERT INTO assistant_control.migrations(version) VALUES ('020_assistant_lexical');
