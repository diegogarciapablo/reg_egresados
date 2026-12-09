ALTER TABLE assistant_actions.budget
  ADD COLUMN input_tokens bigint CHECK (input_tokens >= 0),
  ADD COLUMN output_tokens bigint CHECK (output_tokens >= 0);

CREATE TABLE assistant_actions.budget_outcomes (
  day date NOT NULL,
  model text NOT NULL,
  task text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('cuota_gratuita_no_verificada','presupuesto_neuronas_no_verificado',
    'limite_local','presupuesto_agotado','proveedor_429','circuito_abierto','proveedor_indisponible','presupuesto_indisponible')),
  total bigint NOT NULL DEFAULT 1 CHECK (total > 0),
  PRIMARY KEY (day,model,task,reason)
);
GRANT SELECT, INSERT, UPDATE ON assistant_actions.budget_outcomes TO ai_actions;
INSERT INTO assistant_control.migrations (version) VALUES ('026_assistant_budget_metrics');
