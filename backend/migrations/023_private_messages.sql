CREATE TABLE private_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_a UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  participant_b UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_sequence INTEGER NOT NULL DEFAULT 0,
  read_a INTEGER NOT NULL DEFAULT 0,
  read_b INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (participant_a, participant_b),
  CHECK (participant_a < participant_b),
  CHECK (read_a BETWEEN 0 AND last_sequence AND read_b BETWEEN 0 AND last_sequence)
);

CREATE INDEX private_conversations_inbox_a
  ON private_conversations (participant_a, updated_at DESC, id DESC)
  WHERE last_sequence > 0;
CREATE INDEX private_conversations_inbox_b
  ON private_conversations (participant_b, updated_at DESC, id DESC)
  WHERE last_sequence > 0;

CREATE TABLE private_messages (
  conversation_id UUID NOT NULL REFERENCES private_conversations(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL CHECK (sequence > 0),
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id UUID NOT NULL,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (conversation_id, sequence),
  UNIQUE (conversation_id, sender_id, client_id)
);
