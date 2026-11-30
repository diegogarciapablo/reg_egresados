-- Migración 014: Comunidad Alumni, Voz del Egresado y Ayuda Técnica Permanente

-- 1. Modificaciones a graduates (mes de graduación y distintivo docente)
ALTER TABLE graduates
  ADD COLUMN IF NOT EXISTS graduation_month SMALLINT CHECK (graduation_month BETWEEN 1 AND 12),
  ADD COLUMN IF NOT EXISTS is_faculty BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Modificaciones a experiences (relación con informática y motivo si está fuera)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'experience_it_relation') THEN
    CREATE TYPE experience_it_relation AS ENUM ('software_it', 'related', 'other');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'non_it_reason') THEN
    CREATE TYPE non_it_reason AS ENUM ('few_local_jobs', 'better_salary', 'other_interests', 'migration', 'other');
  END IF;
END $$;

ALTER TABLE experiences
  ADD COLUMN IF NOT EXISTS it_relation experience_it_relation NOT NULL DEFAULT 'software_it',
  ADD COLUMN IF NOT EXISTS non_it_reason non_it_reason;

-- 3. Buzón de opiniones y pulso de la carrera
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'suggestion_status') THEN
    CREATE TYPE suggestion_status AS ENUM ('received', 'in_review', 'scaled_proposal', 'not_viable');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS career_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  category VARCHAR(50) NOT NULL DEFAULT 'general',
  aspect_curriculum SMALLINT CHECK (aspect_curriculum BETWEEN 1 AND 5),
  aspect_faculty SMALLINT CHECK (aspect_faculty BETWEEN 1 AND 5),
  aspect_internships SMALLINT CHECK (aspect_internships BETWEEN 1 AND 5),
  aspect_facilities SMALLINT CHECK (aspect_facilities BETWEEN 1 AND 5),
  aspect_admin_processes SMALLINT CHECK (aspect_admin_processes BETWEEN 1 AND 5),
  what_to_keep TEXT NOT NULL,
  what_to_change TEXT NOT NULL,
  wants_response BOOLEAN NOT NULL DEFAULT FALSE,
  contact_email VARCHAR(254),
  status suggestion_status NOT NULL DEFAULT 'received',
  admin_notes TEXT,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Propuestas de la comunidad y barómetro de votación semanal
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'proposal_status') THEN
    CREATE TYPE proposal_status AS ENUM ('open', 'in_review', 'planned', 'in_progress', 'implemented', 'discarded');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS community_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_suggestion_id UUID REFERENCES career_suggestions(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'academico',
  viability_tag VARCHAR(50) NOT NULL DEFAULT 'carrera',
  status proposal_status NOT NULL DEFAULT 'open',
  votes_count INTEGER NOT NULL DEFAULT 0,
  official_response TEXT,
  official_response_at TIMESTAMPTZ,
  implemented_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proposal_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID NOT NULL REFERENCES community_proposals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_proposal_votes_recent ON proposal_votes (proposal_id, user_id, created_at DESC);

-- 5. Foro de ayuda técnica (Q&A permanente con respuestas en la plataforma y tick de solución)
CREATE TABLE IF NOT EXISTS community_help_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  graduate_id UUID NOT NULL REFERENCES graduates(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'tecnico',
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  accepted_answer_id UUID,
  answers_count INTEGER NOT NULL DEFAULT 0,
  views_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_help_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES community_help_requests(id) ON DELETE CASCADE,
  graduate_id UUID NOT NULL REFERENCES graduates(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_help_technologies (
  request_id UUID NOT NULL REFERENCES community_help_requests(id) ON DELETE CASCADE,
  technology_id UUID NOT NULL REFERENCES technologies(id) ON DELETE RESTRICT,
  PRIMARY KEY (request_id, technology_id)
);
