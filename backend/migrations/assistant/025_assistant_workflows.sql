ALTER TABLE assistant_actions.confirmations DROP CONSTRAINT confirmations_tool_check,
  ADD CHECK (tool IN ('banner.create_draft','banner.revise_draft','graduate.apply_confirmed_changes',
    'certificate.create_template_draft','certificate.prepare_template_revision','institutional.create_authorized_draft'));

CREATE TABLE assistant_actions.workflow_runs (
  id uuid PRIMARY KEY,
  actor uuid NOT NULL,
  binding text NOT NULL,
  manifest text NOT NULL,
  phase text NOT NULL DEFAULT 'preparando' CHECK (phase IN ('preparando','preparado','fallido')),
  missing integer NOT NULL DEFAULT 0 CHECK(missing >= 0),
  failed_steps text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE assistant_actions.confirmations ADD COLUMN workflow_id uuid REFERENCES assistant_actions.workflow_runs(id);
CREATE INDEX assistant_workflow_confirmations ON assistant_actions.confirmations(workflow_id) WHERE workflow_id IS NOT NULL;

CREATE TABLE assistant_actions.institutional_drafts (
  id uuid PRIMARY KEY,
  actor uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('announcement','event','postgraduate','community','notification')),
  revision integer NOT NULL CHECK (revision > 0),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object' AND pg_column_size(payload)<=8192),
  changed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE assistant_actions.events ADD COLUMN workflow_id uuid REFERENCES assistant_actions.workflow_runs(id),
  ADD COLUMN elapsed_ms integer CHECK (elapsed_ms >= 0),
  ADD COLUMN error_code text CHECK (error_code ~ '^[A-Z0-9_]{1,40}$'),
  ADD COLUMN id bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX assistant_event_cursor ON assistant_actions.events(id);

GRANT SELECT, INSERT, UPDATE ON assistant_actions.workflow_runs, assistant_actions.institutional_drafts TO ai_actions;
ALTER TABLE assistant_studio.versions DROP CONSTRAINT versions_kind_check,
  ADD CHECK (kind IN ('guia','skill','recorrido','preferencias','agente')),
  ADD CHECK (kind <> 'agente' OR scope='admin');
INSERT INTO assistant_control.migrations (version) VALUES ('025_assistant_workflows');
