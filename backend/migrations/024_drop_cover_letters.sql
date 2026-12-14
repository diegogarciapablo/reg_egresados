-- Migración 024: Eliminar almacenamiento persistente de cartas de presentación
-- Las cartas de presentación se gestionan únicamente en la sesión activa del navegador
-- y no requieren almacenamiento en la base de datos.

DROP TABLE IF EXISTS cover_letter_soft_skills;
DROP TABLE IF EXISTS cover_letter_technologies;
DROP TABLE IF EXISTS cover_letters;
DROP TYPE IF EXISTS cover_letter_status;
