# Modelo de Datos, Entidad-Relación y Referencia de API

**Plataforma Oficial: Red Alumni y Directorio de Graduados**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

## 1. Modelo Entidad-Relación (Base de Datos PostgreSQL)

La base de datos relacional (`egresados_db`) utiliza la extensión criptográfica `pgcrypto` para identificadores primarios `UUID` (`gen_random_uuid()`), garantizando unicidad y seguridad.

### 1.1. Diagrama Entidad-Relación Completo (Mermaid)

```mermaid
erDiagram
  users ||--|| graduates : "1:1 tiene ficha"
  users ||--o{ audit_logs : "1:N genera acciones"
  users ||--o{ notifications : "1:N recibe notificaciones"
  graduates ||--o{ graduate_technologies : "domina"
  technologies ||--o{ graduate_technologies : "asociada a"
  graduates ||--o{ graduate_soft_skills : "posee"
  soft_skills ||--o{ graduate_soft_skills : "asociada a"
  graduates ||--o{ graduate_languages : "habla"
  languages ||--o{ graduate_languages : "asociado a"
  graduates ||--o{ projects : "1:N desarrolla"
  graduates ||--o{ experiences : "1:N registra"
  graduates ||--o{ certificates : "1:N obtiene"
  graduates ||--o{ recommendations : "1:N recibe"
  graduates ||--o{ cover_letters : "1:N redacta"
  cover_letters ||--o{ cover_letter_technologies : "destaca"
  technologies ||--o{ cover_letter_technologies : "incluida en"
  cover_letters ||--o{ cover_letter_soft_skills : "destaca"
  soft_skills ||--o{ cover_letter_soft_skills : "incluida en"

  users {
    uuid id PK
    varchar email UK "LOWER(email)"
    text password_hash
    user_role role "DEFAULT 'graduate' ('graduate' | 'admin')"
    boolean is_active "DEFAULT true"
    boolean is_verified "DEFAULT false"
    varchar verification_token
    varchar reset_token
    timestamptz reset_token_expires_at
    timestamptz terms_accepted_at
    timestamptz last_login_at
    timestamptz created_at
    timestamptz updated_at
  }

  graduates {
    uuid id PK
    uuid user_id FK, UK "ON DELETE CASCADE"
    varchar registration_code UK "Ej: EGR-2026-6703"
    varchar slug UK "ej: diegogarciapablo"
    varchar first_name
    varchar last_name
    varchar current_role
    smallint graduation_year "CHECK 1950..2100"
    varchar professional_summary
    varchar phone
    varchar personal_email
    varchar institutional_email
    text photo_url
    text github_url
    text linkedin_url
    text portfolio_url
    profile_visibility visibility "DEFAULT 'private' ('public' | 'private')"
    moderation_status moderation_status "DEFAULT 'draft' ('draft' | 'pending_review' | 'approved' | 'observed')"
    text moderation_notes
    boolean is_active "DEFAULT true"
    timestamptz created_at
    timestamptz updated_at
  }

  technologies {
    uuid id PK
    varchar name UK
    varchar slug UK
    varchar category "frontend | backend | devops | database | mobile | other"
    boolean is_active "DEFAULT true"
  }

  graduate_technologies {
    uuid graduate_id PK, FK "ON DELETE CASCADE"
    uuid technology_id PK, FK "ON DELETE RESTRICT"
    smallint proficiency "CHECK 1..5"
    smallint display_order "DEFAULT 0"
  }

  soft_skills {
    uuid id PK
    varchar name UK
    varchar slug UK
    boolean is_active "DEFAULT true"
  }

  graduate_soft_skills {
    uuid graduate_id PK, FK "ON DELETE CASCADE"
    uuid soft_skill_id PK, FK "ON DELETE RESTRICT"
    smallint display_order "DEFAULT 0"
  }

  languages {
    uuid id PK
    varchar code UK "es, en, pt, fr..."
    varchar name UK "Español, Inglés..."
    boolean is_active "DEFAULT true"
  }

  graduate_languages {
    uuid graduate_id PK, FK "ON DELETE CASCADE"
    uuid language_id PK, FK "ON DELETE RESTRICT"
    varchar level "basico | intermedio | avanzado | nativo"
  }

  projects {
    uuid id PK
    uuid graduate_id FK "ON DELETE CASCADE"
    varchar title
    text description
    text url
    text repository_url
    smallint display_order "DEFAULT 0"
    boolean is_active "DEFAULT true"
    timestamptz created_at
    timestamptz updated_at
  }

  experiences {
    uuid id PK
    uuid graduate_id FK "ON DELETE CASCADE"
    varchar position
    varchar organization
    varchar category "work | academic | pre_graduate"
    date start_date
    date end_date "CHECK end_date >= start_date"
    boolean is_current "DEFAULT false"
    text description
    smallint display_order "DEFAULT 0"
    boolean is_active "DEFAULT true"
  }

  certificates {
    uuid id PK
    uuid graduate_id FK "ON DELETE CASCADE"
    varchar formation_type "doctorate | master | specialty | diploma | bachelor | courses | other"
    varchar title
    varchar issuer
    date issue_date
    text credential_url
    text file_url
    varchar file_name
    smallint display_order "DEFAULT 0"
    boolean is_active "DEFAULT true"
    timestamptz created_at
    timestamptz updated_at
  }

  recommendations {
    uuid id PK
    uuid graduate_id FK "ON DELETE CASCADE"
    varchar author_name
    varchar author_role
    text message
    varchar status "DEFAULT 'pending' ('pending' | 'published' | 'rejected')"
    boolean is_active "DEFAULT true"
    timestamptz created_at
  }

  cover_letters {
    uuid id PK
    uuid graduate_id FK "ON DELETE CASCADE"
    varchar full_name
    varchar city_country
    varchar phone
    varchar email
    varchar sending_city
    date sending_date
    varchar recruiter_name
    varchar recruiter_role
    varchar company_name
    varchar target_position
    varchar job_source
    varchar career
    varchar university
    varchar specialty
    text relevant_experience
    text motivation
    text value_proposition
    varchar status "DEFAULT 'draft' ('draft' | 'archived')"
    boolean is_active "DEFAULT true"
    timestamptz created_at
    timestamptz updated_at
  }

  audit_logs {
    uuid id PK
    uuid user_id FK "ON DELETE SET NULL"
    varchar action
    varchar entity
    uuid entity_id
    text details
    varchar ip_address
    timestamptz created_at
  }

  notifications {
    uuid id PK
    uuid user_id FK "ON DELETE CASCADE"
    varchar title
    text message
    varchar type "info | success | warning | danger"
    varchar link_url
    boolean is_read "DEFAULT false"
    timestamptz created_at
  }
```

---

## 2. Tipos Enumerados (`ENUM`) y Restricciones
1. **`user_role`**: `'graduate'` (usuario graduado), `'admin'` (administrador).
2. **`profile_visibility`**: `'public'` (visible en directorio), `'private'` (restringido al graduado y administración).
3. **`moderation_status`**:
   - `'draft'`: Ficha en edición por el graduado.
   - `'pending_review'`: Enviada a revisión tras clic en *"Guardar y solicitar revisión para publicar"*.
   - `'approved'`: Aprobada por el administrador y publicada en el directorio.
   - `'observed'`: Observada por el administrador con notas correctivas para el graduado.

---

## 3. Referencia Completa de Endpoints de la API REST

Todas las respuestas de error siguen el formato estandarizado `{ "error": "Mensaje legible", "details": ... }`. Las peticiones autenticadas viajan mediante cookies de sesión firmadas HTTP-only.

### 3.1. Autenticación y Cuentas (`/api/auth`)
* `POST /api/auth/register`: Registro de nuevo graduado (nombres, apellidos, correo, contraseña, año de titulación, aceptación de términos).
* `POST /api/auth/login`: Inicio de sesión (con rate limit anti fuerza bruta).
* `GET /api/auth/me`: Retorna la sesión del usuario actual y su rol (`graduate` / `admin`).
* `POST /api/auth/logout`: Destrucción segura de cookie de sesión.
* `POST /api/auth/change-password`: Cambio de contraseña autenticado (requiere contraseña actual).
* `POST /api/auth/request-verification`: Envío de enlace de verificación de correo vía SMTP.
* `GET /api/auth/verify-email?token=...`: Validación del token de correo e insignia verde.
* `POST /api/auth/request-password-reset`: Solicitud de restablecimiento de contraseña por email.
* `POST /api/auth/reset-password`: Restablecimiento de contraseña con token criptográfico.

### 3.2. Directorio Público (`/api/public`)
* `GET /api/health`: Estado de salud de la API y verificación de conexión a PostgreSQL.
* `GET /api/graduates?q=...&technology=...&yearFrom=...&yearTo=...&page=...&limit=9`: Directorio paginado de graduados aprobados.
* `GET /api/graduates/:registrationCodeOrSlug`: Ficha pública completa del graduado (resuelve por código `EGR-2026-6703` o por slug `diegogarciapablo`).
* `GET /api/graduates/photo/:graduateId`: Descarga/visualización de fotografía oficial encuadrada con cabeceras no-sniff y CSP sandbox.
* `GET /api/graduates/certificates/:graduateId/:filename`: Visualización segura de archivo de certificado digital (PDF o imagen).
* `GET /api/catalogs/technologies`: Catálogo de habilidades técnicas activas clasificadas por especialidad.
* `GET /api/catalogs/soft-skills`: Catálogo de habilidades personales activas.
* `GET /api/catalogs/languages`: Catálogo de idiomas activos.
* `POST /api/graduates/:id/recommendations`: Envío de comentario/recomendación por parte de un visitante o colega (entra a moderación).

### 3.3. Gestión de Ficha Personal del Graduado (`/api/me`)
* `GET /api/me/profile`: Obtiene la ficha completa del graduado autenticado con todas sus colecciones.
* `PATCH /api/me/profile`: Actualización de información general, cargo, resumen, correo personal y redes dinámicas.
* `PATCH /api/me/visibility`: Cambio de visibilidad privada/pública.
* `POST /api/me/request-publish`: Solicitud formal de revisión y publicación de ficha hacia la administración.
* `POST /api/me/photo`: Subida y encuadre de fotografía de perfil (Multer, JPEG/PNG/WebP, máx 5 MB).
* `DELETE /api/me/photo`: Eliminación de foto de perfil.
* `PUT /api/me/technologies`: Actualización atómica de tecnologías seleccionadas.
* `PUT /api/me/soft-skills`: Actualización atómica de habilidades personales.
* `PUT /api/me/languages`: Actualización atómica de idiomas con nivel.
* `PUT /api/me/experiences`: Actualización de trayectoria laboral y académica.
* `PUT /api/me/projects`: Actualización de proyectos realizados (soporta URLs HTTP sin SSL, IPs locales y dominios directos).
* `PUT /api/me/certificates`: Actualización de formación académica y certificados digitales.
* `POST /api/me/certificates/upload`: Subida de archivo digital de certificado (PDF o imagen).

### 3.4. Cartas de Presentación (`/api/me/cover-letters`)
* `GET /api/me/cover-letters`: Listado de cartas redactadas por el egresado.
* `POST /api/me/cover-letters`: Creación de una nueva carta de presentación.
* `GET /api/me/cover-letters/:id`: Detalle de una carta con sus tecnologías y proyectos asociados.
* `PUT /api/me/cover-letters/:id`: Edición de contenido y datos de la postulación.
* `PUT /api/me/cover-letters/:id/selections`: Selección de proyectos y habilidades a destacar.

### 3.5. Notificaciones (`/api/notifications`)
* `GET /api/notifications`: Listado de notificaciones del usuario autenticado y conteo reactivo de no leídas.
* `PATCH /api/notifications/:id/read`: Marca una notificación como leída.
* `POST /api/notifications/read-all`: Marca todas las notificaciones como leídas.

### 3.6. Administración y Moderación (`/api/admin`)
* `GET /api/admin/graduates`: Listado completo de perfiles para moderación con filtros por estado (`draft`, `pending_review`, `approved`, `observed`).
* `PATCH /api/admin/graduates/:id/status`: Aprobación, observación o rechazo de una ficha con notas de retroalimentación.
* `GET /api/admin/users`: Listado de usuarios del sistema y estado de verificación.
* `PATCH /api/admin/users/:id/active`: Activación o desactivación de cuentas (protección contra bloqueo de admin).
* `GET /api/admin/entities/:entity`: Consulta genérica de catálogos configurados en administración (`technologies`, `soft_skills`, `languages`, `recommendations`, `cover_letters`, `audit_logs`).
* `POST /api/admin/entities/:entity`: Alta de nuevo registro en el catálogo.
* `PUT /api/admin/entities/:entity/:id`: Edición de registro.
* `PATCH /api/admin/entities/:entity/:id/active`: Toggle de estado activo/inactivo.
* `GET /api/admin/audit-logs`: Consulta de la bitácora de auditoría con filtros por acción y usuario.
