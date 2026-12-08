DO $guard$
BEGIN
  IF current_database() <> 'red_alumni_ai_lab' OR session_user <> 'assistant_lab_owner'
    OR current_setting('server_version_num')::int / 10000 <> 16
    OR to_regclass('public.graduates') IS NOT NULL
    OR NOT EXISTS (SELECT 1 FROM assistant_control.migrations WHERE version = '021_assistant_llm_budget') THEN
    RAISE EXCEPTION 'Destino inválido para Assistant Studio';
  END IF;
END;
$guard$;

CREATE SCHEMA assistant_studio;
CREATE ROLE ai_studio LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 4;
GRANT CONNECT ON DATABASE red_alumni_ai_lab TO ai_studio;
GRANT USAGE ON SCHEMA assistant_studio TO ai_studio;

CREATE TABLE assistant_studio.versions (
  scope text NOT NULL CHECK (scope IN ('publico','graduados','admin')),
  kind text NOT NULL CHECK (kind IN ('guia','skill','recorrido','preferencias')),
  object_id text NOT NULL CHECK (object_id ~ '^[a-z0-9][a-z0-9_.-]{1,99}$'),
  revision integer NOT NULL CHECK (revision > 0),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND pg_column_size(payload) <= 48000),
  state text NOT NULL DEFAULT 'borrador' CHECK (state IN ('borrador','revision','aprobado_local','retirado')),
  active boolean NOT NULL DEFAULT false CHECK (NOT active OR state = 'aprobado_local'),
  users_authorized boolean NOT NULL DEFAULT false CHECK (NOT users_authorized),
  external_authorized boolean NOT NULL DEFAULT false CHECK (NOT external_authorized),
  author uuid NOT NULL,
  reviewer uuid CHECK (reviewer IS DISTINCT FROM author),
  created_at timestamptz NOT NULL DEFAULT now(),
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope,kind,object_id,revision)
);
CREATE UNIQUE INDEX studio_one_active ON assistant_studio.versions(scope,kind,object_id) WHERE active;

CREATE TABLE assistant_studio.audit (
  id uuid PRIMARY KEY,
  actor uuid NOT NULL,
  scope text NOT NULL,
  action text NOT NULL,
  object_id text NOT NULL,
  revision integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_audit_date ON assistant_studio.audit(created_at DESC);

CREATE TABLE assistant_studio.cases (
  id uuid PRIMARY KEY,
  scope text NOT NULL CHECK (scope IN ('publico','graduados','admin')),
  module_id text NOT NULL,
  question text NOT NULL CHECK (length(question) BETWEEN 4 AND 450),
  expectations jsonb NOT NULL CHECK (jsonb_typeof(expectations) = 'object'),
  author uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE assistant_studio.runs (
  id uuid PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES assistant_studio.cases(id),
  requested_mode text NOT NULL CHECK (requested_mode IN ('documental','simulado')),
  actual_mode text NOT NULL,
  checks jsonb NOT NULL CHECK (jsonb_typeof(checks) = 'object'),
  candidate jsonb,
  elapsed_ms integer NOT NULL CHECK (elapsed_ms >= 0),
  estimated_tokens integer CHECK (estimated_tokens >= 0),
  actor uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE assistant_studio.learning (
  scope text NOT NULL CHECK (scope IN ('publico','graduados','admin')),
  module_id text NOT NULL,
  category text NOT NULL,
  state text NOT NULL CHECK (state IN ('detectado','pendiente_revision','en_documentacion','pendiente_aprobacion','aprobado','rechazado','resuelto')),
  candidate jsonb,
  run_id uuid REFERENCES assistant_studio.runs(id),
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(scope,module_id,category)
);
CREATE TABLE assistant_studio.tour_signals (
  scope text NOT NULL CHECK (scope IN ('publico','graduados','admin')),
  module_id text NOT NULL,
  category text NOT NULL CHECK (category IN ('recorrido_incompleto','ancla_faltante')),
  day date NOT NULL DEFAULT CURRENT_DATE,
  total integer NOT NULL DEFAULT 1 CHECK (total > 0),
  PRIMARY KEY (scope,module_id,category,day)
);
CREATE ROLE ai_studio_signal LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 3;
GRANT CONNECT ON DATABASE red_alumni_ai_lab TO ai_studio_signal;
GRANT USAGE ON SCHEMA assistant_studio TO ai_studio_signal;
GRANT SELECT, INSERT ON assistant_studio.tour_signals TO ai_studio_signal;
GRANT UPDATE (total) ON assistant_studio.tour_signals TO ai_studio_signal;

CREATE VIEW assistant_studio.metrics AS
SELECT q.scope, count(*) AS consultas, count(*) FILTER (WHERE q.status='sin_evidencia') AS sin_respuesta,
       count(*) FILTER (WHERE f.rating='positiva') AS positivas, count(*) FILTER (WHERE f.rating='negativa') AS negativas
FROM assistant_events.queries q LEFT JOIN assistant_events.feedback f ON f.event_id=q.id
GROUP BY q.scope;
CREATE VIEW assistant_studio.tokens AS
SELECT bucket, sum(requests) AS peticiones, sum(input_tokens) AS entrada, sum(output_tokens) AS salida
FROM assistant_events.llm_budget GROUP BY bucket;
CREATE VIEW assistant_studio.signals AS
WITH events AS (
  SELECT q.scope, q.module_id, CASE
    WHEN f.rating='negativa' THEN 'baja_valoracion'
    WHEN q.problem_category IN ('guia_incompleta','skill_faltante','recorrido_faltante','ambiguedad','contexto_insuficiente') THEN q.problem_category
    WHEN q.status='sin_evidencia' THEN 'sin_evidencia'
    WHEN q.intent='fuera_alcance' THEN 'intencion_desconocida'
    ELSE 'consulta_frecuente' END AS category, count(*) AS total, max(q.created_at) AS latest
  FROM assistant_events.queries q LEFT JOIN assistant_events.feedback f ON f.event_id=q.id
  WHERE q.created_at >= now() - interval '30 days' AND q.problem_category IS DISTINCT FROM 'entrada_sensible'
  GROUP BY 1,2,3
  UNION ALL
  SELECT scope,module_id,category,sum(total),max(day)::timestamptz FROM assistant_studio.tour_signals
  WHERE day >= current_date - 30 GROUP BY 1,2,3
)
SELECT scope,module_id,category,sum(total) AS total,max(latest) AS latest FROM events
GROUP BY 1,2,3 HAVING category <> 'consulta_frecuente' OR sum(total) >= 3;

GRANT SELECT, INSERT ON assistant_studio.versions, assistant_studio.audit, assistant_studio.cases,
  assistant_studio.runs, assistant_studio.learning TO ai_studio;
GRANT UPDATE (state,active,reviewer,changed_at) ON assistant_studio.versions TO ai_studio;
GRANT UPDATE (state,candidate,run_id,changed_at) ON assistant_studio.learning TO ai_studio;
GRANT SELECT ON assistant_studio.metrics, assistant_studio.tokens, assistant_studio.signals TO ai_studio;

DO $scopes$
DECLARE area text; reader text;
BEGIN
  FOREACH area IN ARRAY ARRAY['publico','graduados','admin'] LOOP
    reader := 'ai_catalog_' || area;
    EXECUTE format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 3', reader);
    EXECUTE format('GRANT CONNECT ON DATABASE red_alumni_ai_lab TO %I',reader);
    EXECUTE format('CREATE VIEW assistant_studio.%I WITH (security_barrier=true) AS
      SELECT kind,object_id,revision,scope,payload FROM assistant_studio.versions
      WHERE scope=%L AND state=''aprobado_local'' AND active', 'active_' || area, area);
    EXECUTE format('GRANT USAGE ON SCHEMA assistant_studio TO %I', reader);
    EXECUTE format('GRANT SELECT ON assistant_studio.%I TO %I','active_' || area,reader);
  END LOOP;
END;
$scopes$;

INSERT INTO assistant_control.migrations(version) VALUES ('022_assistant_studio');
