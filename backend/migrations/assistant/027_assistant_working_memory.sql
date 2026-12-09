ALTER TABLE assistant_actions.workflow_runs ADD COLUMN memory jsonb
  CHECK (memory IS NULL OR (jsonb_typeof(memory)='object' AND pg_column_size(memory)<=98304)),
  ADD COLUMN objective_key text CHECK (objective_key ~ '^[a-f0-9]{64}$'),
  ADD COLUMN session_digest text CHECK (session_digest ~ '^[a-f0-9]{64}$'),
  ADD COLUMN memory_until timestamptz,
  ADD COLUMN paused boolean NOT NULL DEFAULT false,
  ADD COLUMN closed boolean NOT NULL DEFAULT false;
CREATE INDEX assistant_work_by_session ON assistant_actions.workflow_runs(actor,binding,memory_until DESC)
  WHERE memory_until IS NOT NULL;
ALTER TABLE assistant_actions.confirmations ADD COLUMN superseded boolean NOT NULL DEFAULT false;
CREATE TABLE assistant_actions.farol_sessions (
  digest text PRIMARY KEY CHECK (digest ~ '^[a-f0-9]{64}$'),
  actor uuid NOT NULL,
  expires timestamptz NOT NULL
);
GRANT SELECT, INSERT, DELETE ON assistant_actions.farol_sessions TO ai_actions;
INSERT INTO assistant_control.migrations (version) VALUES ('027_assistant_working_memory');
