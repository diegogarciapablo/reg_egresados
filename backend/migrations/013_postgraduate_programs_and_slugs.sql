-- Migración 013: Módulo de Posgrados de Ingeniería Informática y Slugs de Perfil

-- 1. Tabla principal de programas de posgrado
CREATE TABLE IF NOT EXISTS postgraduate_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(255) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  program_type VARCHAR(50) NOT NULL, -- 'diploma', 'master', 'specialty', 'course'
  modality VARCHAR(50) NOT NULL DEFAULT '100% Virtual',
  description TEXT NOT NULL,
  objective TEXT,
  duration_text VARCHAR(100),
  academic_hours INT DEFAULT 800,
  credits INT DEFAULT 20,
  schedule_info VARCHAR(255),
  start_date DATE,
  enrollment_deadline DATE,
  requirements TEXT,
  whatsapp_number VARCHAR(50),
  external_registration_url TEXT, -- Botón secundario a página externa de pre-registro
  contact_email VARCHAR(120),
  brochure_pdf_url TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'open', -- 'open', 'coming_soon', 'in_progress', 'closed'
  is_active BOOLEAN NOT NULL DEFAULT true,
  notification_sent_at TIMESTAMP WITH TIME ZONE, -- Registro de cuándo se notificó a los egresados
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Tabla para imágenes cargadas por separado (afiches, módulos, docentes)
CREATE TABLE IF NOT EXISTS postgraduate_program_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES postgraduate_programs(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_type VARCHAR(50) NOT NULL DEFAULT 'module', -- 'cover', 'module', 'teacher', 'flyer'
  title VARCHAR(150),
  description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Tabla intermedia para tags / tecnologías del curso (skills)
CREATE TABLE IF NOT EXISTS postgraduate_program_technologies (
  program_id UUID NOT NULL REFERENCES postgraduate_programs(id) ON DELETE CASCADE,
  technology_id UUID NOT NULL REFERENCES technologies(id) ON DELETE CASCADE,
  PRIMARY KEY (program_id, technology_id)
);

-- 4. Soporte de Slugs para las fichas de perfil de graduados
ALTER TABLE graduates ADD COLUMN IF NOT EXISTS slug VARCHAR(150) UNIQUE;

-- Generar slugs iniciales limpios basados en nombre y apellido para registros existentes
UPDATE graduates 
SET slug = LOWER(REGEXP_REPLACE(TRANSLATE(first_name || last_name, 'áéíóúÁÉÍÓÚñÑüÜ ', 'aeiouAEIOUnNuU'), '[^a-zA-Z0-9]', '', 'g'))
WHERE slug IS NULL;

-- Índices para optimización de consultas
CREATE INDEX IF NOT EXISTS idx_postgraduate_slug ON postgraduate_programs(slug);
CREATE INDEX IF NOT EXISTS idx_postgraduate_status ON postgraduate_programs(status);
CREATE INDEX IF NOT EXISTS idx_postgraduate_images_prog ON postgraduate_program_images(program_id, display_order);
CREATE INDEX IF NOT EXISTS idx_graduates_slug ON graduates(slug);
