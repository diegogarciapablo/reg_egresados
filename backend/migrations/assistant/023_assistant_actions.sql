CREATE ROLE ai_actions LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT CONNECT ON DATABASE red_alumni_ai_lab TO ai_actions;
CREATE SCHEMA assistant_actions;
REVOKE ALL ON SCHEMA assistant_actions FROM PUBLIC;
GRANT USAGE ON SCHEMA assistant_actions TO ai_actions;

CREATE TABLE assistant_actions.confirmations (
  id uuid PRIMARY KEY,
  actor uuid NOT NULL,
  binding text NOT NULL,
  tool text NOT NULL CHECK (tool = 'banner.create_draft'),
  resource text NOT NULL UNIQUE,
  base_version integer NOT NULL CHECK (base_version = 0),
  args jsonb,
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','executing','completed','cancelled','expired','failed')),
  result jsonb,
  CHECK ((status IN ('pending','executing')) = (args IS NOT NULL))
);
CREATE INDEX assistant_actions_pending_idx ON assistant_actions.confirmations (expires_at) WHERE status IN ('pending','executing');
CREATE TABLE assistant_actions.events (
  date timestamptz NOT NULL DEFAULT now(),
  actor uuid,
  scope text NOT NULL,
  agent text NOT NULL,
  tool text NOT NULL,
  confirmation uuid,
  decision text NOT NULL,
  status text NOT NULL,
  resource text
);
GRANT SELECT, INSERT, UPDATE ON assistant_actions.confirmations TO ai_actions;
GRANT INSERT, SELECT ON assistant_actions.events TO ai_actions;

CREATE TABLE assistant_actions.budget (
  day date NOT NULL,
  model text NOT NULL,
  bucket text NOT NULL,
  requests bigint NOT NULL DEFAULT 0,
  reserved_tokens bigint NOT NULL DEFAULT 0,
  used_tokens bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day,model,bucket)
);
GRANT SELECT, INSERT, UPDATE ON assistant_actions.budget TO ai_actions;
INSERT INTO assistant_control.migrations (version) VALUES ('023_assistant_actions');
