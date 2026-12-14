ALTER TABLE community_help_requests
  ALTER COLUMN graduate_id DROP NOT NULL,
  ADD COLUMN admin_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT community_request_author CHECK (num_nonnulls(graduate_id, admin_user_id) = 1);

ALTER TABLE community_help_answers
  ALTER COLUMN graduate_id DROP NOT NULL,
  ADD COLUMN admin_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  ADD CONSTRAINT community_answer_author CHECK (num_nonnulls(graduate_id, admin_user_id) = 1);
