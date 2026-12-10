DO $guard$
BEGIN
  IF current_database() <> 'red_alumni_ai_lab' OR session_user <> 'assistant_lab_owner'
    OR current_setting('server_version_num')::integer / 10000 <> 16
    OR to_regclass('public.graduates') IS NOT NULL
    OR NOT EXISTS (SELECT 1 FROM assistant_control.migrations WHERE version='020_assistant_lexical') THEN
    RAISE EXCEPTION 'Destino inválido para migrar los presupuestos del asistente';
  END IF;
END;
$guard$;

CREATE TABLE assistant_events.llm_budget (
  day date NOT NULL,
  bucket text NOT NULL CHECK (bucket ~ '^[a-z0-9-]{1,72}$'),
  requests integer NOT NULL CHECK (requests > 0),
  reserved_tokens integer NOT NULL CHECK (reserved_tokens > 0),
  input_tokens bigint NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens bigint NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  PRIMARY KEY(day, bucket)
);
CREATE ROLE ai_llm_budget LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 3;
GRANT CONNECT ON DATABASE red_alumni_ai_lab TO ai_llm_budget;
GRANT USAGE ON SCHEMA assistant_events TO ai_llm_budget;
GRANT SELECT, INSERT, UPDATE ON assistant_events.llm_budget TO ai_llm_budget;

INSERT INTO assistant_control.migrations(version) VALUES ('021_assistant_llm_budget');
