ALTER TABLE assistant_actions.confirmations DROP CONSTRAINT confirmations_tool_check,
  ADD CHECK (tool IN ('banner.create_draft','banner.revise_draft','graduate.apply_confirmed_changes',
    'certificate.create_template_draft','certificate.prepare_template_revision','institutional.create_authorized_draft','visual.save_fixture'));
INSERT INTO assistant_control.migrations (version) VALUES ('028_assistant_visual_fixture');
