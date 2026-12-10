ALTER TABLE assistant_actions.confirmations
  DROP CONSTRAINT confirmations_tool_check,
  DROP CONSTRAINT confirmations_base_version_check,
  DROP CONSTRAINT confirmations_resource_key,
  ADD CHECK (tool IN ('banner.create_draft','banner.revise_draft','graduate.apply_confirmed_changes',
    'certificate.create_template_draft','certificate.prepare_template_revision')),
  ADD CHECK (base_version >= 0),
  ADD COLUMN scope text NOT NULL DEFAULT 'admin' CHECK (scope IN ('graduados','admin')),
  ADD COLUMN agent text NOT NULL DEFAULT 'design';

CREATE INDEX assistant_actions_recent_result ON assistant_actions.confirmations(actor,binding,tool,expires_at DESC)
  WHERE status='completed';

ALTER TABLE assistant_actions.budget
  ADD COLUMN reserved_neurons bigint NOT NULL DEFAULT 0,
  ADD COLUMN used_neurons bigint NOT NULL DEFAULT 0;

CREATE TABLE assistant_actions.minute_budget (
  minute timestamptz NOT NULL,
  model text NOT NULL,
  bucket text NOT NULL,
  requests bigint NOT NULL,
  tokens bigint NOT NULL,
  PRIMARY KEY (minute,model,bucket)
);
GRANT SELECT, INSERT, UPDATE ON assistant_actions.minute_budget TO ai_actions;
INSERT INTO assistant_control.migrations (version) VALUES ('024_assistant_specialists');
