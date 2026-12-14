CREATE TABLE portal_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX portal_sessions_user_idx ON portal_sessions(user_id);
CREATE INDEX portal_sessions_expiry_idx ON portal_sessions(expires_at);

CREATE FUNCTION revoke_portal_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM portal_sessions WHERE user_id = NEW.id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER users_revoke_portal_sessions
AFTER UPDATE OF password_hash, is_active ON users
FOR EACH ROW WHEN (OLD.password_hash IS DISTINCT FROM NEW.password_hash
                   OR (OLD.is_active AND NOT NEW.is_active))
EXECUTE FUNCTION revoke_portal_sessions();
