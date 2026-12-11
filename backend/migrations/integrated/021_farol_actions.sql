-- Confirmaciones, auditoría y sesiones. Conserva los contratos de 023–027 sin roles, semillas ni herramientas de ensayo.

CREATE SCHEMA assistant_actions;
REVOKE ALL ON SCHEMA assistant_actions FROM PUBLIC;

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
