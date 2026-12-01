# Modelo de Datos, Entidad-Relación y Referencia de API

**Plataforma Oficial: Red Alumni, Directorio de Graduados, Posgrados, Comunidad y Banner Studio**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

## 1. Modelo Entidad-Relación (Base de Datos PostgreSQL 16)

La base de datos relacional (`egresados_db`) se construye mediante **15 migraciones SQL versionadas** (`001_initial_schema.sql` hasta `015_banner_studio.sql`), usando la extensión `pgcrypto` (`gen_random_uuid()`) y restricciones estrictas de integridad referencial.

### 1.1. Núcleo de Usuarios, Graduados, Posgrados y Auditoría (Migraciones 001–013)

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
  cover_letters ||--o{ cover_letter_soft_skills : "destaca"
  postgraduate_programs ||--o{ postgraduate_program_images : "1:N galería"
  postgraduate_programs ||--o{ postgraduate_program_technologies : "etiqueta"
  technologies ||--o{ postgraduate_program_technologies : "vinculada a"

  users {
    uuid id PK
    varchar email UK
    text password_hash
    user_role role "graduate | admin"
    boolean is_active
    boolean email_verified
    varchar verification_token
    varchar reset_token
    timestamptz reset_token_expires_at
    timestamptz terms_accepted_at
    timestamptz created_at
  }

  graduates {
    uuid id PK
    uuid user_id FK, UK
    varchar registration_code UK
    varchar slug UK
    varchar first_name
    varchar last_name
    varchar current_role
    smallint graduation_year "1950..2100"
    smallint graduation_month "1..12 (Mig 014)"
    boolean is_faculty "Distintivo docente (Mig 014)"
    text professional_summary
    varchar phone
    varchar personal_email
    varchar institutional_email
    jsonb professional_links
    text photo_url
    profile_visibility visibility "public | link_only | private"
    moderation_status moderation_status "draft | pending_review | approved | observed"
    text moderation_observations
    boolean is_active
  }

  experiences {
    uuid id PK
    uuid graduate_id FK
    varchar position
    varchar organization
    varchar category "work | academic | pre_graduate"
    experience_it_relation it_relation "software_it | related | other (Mig 014)"
    non_it_reason non_it_reason "Motivo fuera de TI (Mig 014)"
    date start_date
    date end_date
    varchar date_format "day | month"
    boolean is_current
    text description
  }

  postgraduate_programs {
    uuid id PK
    varchar title
    varchar slug UK
    varchar program_type "diploma | master | specialty | course | short_course"
    varchar modality
    text description
    text objective
    varchar duration_text
    integer academic_hours
    integer credits
    varchar schedule_info
    date start_date
    date enrollment_deadline
    text requirements
    varchar whatsapp_number
    text external_registration_url
    varchar contact_email
    text brochure_pdf_url
    varchar status "open | coming_soon | in_progress | closed"
    boolean is_active
  }

  postgraduate_program_images {
    uuid id PK
    uuid program_id FK
    varchar image_category "cover | module | teacher | flyer | gallery"
    text file_url
    varchar file_name
    varchar caption
    smallint display_order
  }
```

### 1.2. Comunidad Alumni, Voz del Egresado y Ayuda Técnica (Migración 014)

```mermaid
erDiagram
  users ||--o{ career_suggestions : "envía (opcional si anónimo)"
  career_suggestions ||--o{ community_proposals : "escala a propuesta"
  community_proposals ||--o{ proposal_votes : "1:N votos semanales"
  users ||--o{ proposal_votes : "emite apoyo"
  graduates ||--o{ community_help_requests : "publica consulta"
  community_help_requests ||--o{ community_help_answers : "1:N respuestas"
  graduates ||--o{ community_help_answers : "responde"
  community_help_requests ||--o{ community_help_technologies : "etiqueta"
  technologies ||--o{ community_help_technologies : "asociada"

  career_suggestions {
    uuid id PK
    uuid user_id FK "NULL si anónimo"
    boolean is_anonymous
    varchar category
    smallint aspect_curriculum "1..5"
    smallint aspect_faculty "1..5"
    smallint aspect_internships "1..5"
    smallint aspect_facilities "1..5"
    smallint aspect_admin_processes "1..5"
    text what_to_keep
    text what_to_change
    boolean wants_response
    varchar contact_email
    suggestion_status status "received | in_review | scaled_proposal | not_viable"
    text admin_notes
    text rejection_reason
    timestamptz created_at
  }

  community_proposals {
    uuid id PK
    uuid origin_suggestion_id FK
    varchar title
    text description
    varchar category
    varchar viability_tag
    proposal_status status "open | in_review | planned | in_progress | implemented | discarded"
    integer votes_count
    text official_response
    timestamptz official_response_at
    timestamptz implemented_at
  }

  proposal_votes {
    uuid id PK
    uuid proposal_id FK
    uuid user_id FK
    timestamptz created_at "1 voto por usuario cada 7 días"
  }

  community_help_requests {
    uuid id PK
    uuid graduate_id FK
    varchar title
    text description
    varchar category
    boolean is_resolved
    uuid accepted_answer_id
    integer answers_count
    integer views_count
    timestamptz created_at
  }

  community_help_answers {
    uuid id PK
    uuid request_id FK
    uuid graduate_id FK
    text content
    boolean is_accepted
    timestamptz created_at
  }
```

### 1.3. Portada Cinematográfica y Banner Studio (Migración 015)

```mermaid
erDiagram
  banners ||--o{ banner_revisions : "draft / published"
  banner_revisions ||--o{ banner_media_usage : "referencia variantes"
  banner_media ||--o{ banner_media_variants : "desktop / tablet / mobile"
  banner_media_variants ||--o{ banner_media_usage : "usada en slot"
  users ||--o{ banners : "crea / actualiza"
  users ||--o{ banner_media : "sube recursos"

  banners {
    varchar id PK "Ej: alumni, empleos, empresas..."
    boolean active
    integer display_order
    integer version "Bloqueo optimista"
    uuid created_by FK
    uuid updated_by FK
    timestamptz updated_at
  }

  banner_revisions {
    varchar banner_id PK, FK
    varchar kind PK "draft | published"
    integer schema_version
    jsonb configuration "Capas, texto, encuadre y CTAs"
    uuid updated_by FK
    timestamptz updated_at
  }

  banner_media {
    uuid id PK
    varchar name
    jsonb metadata
    uuid created_by FK
    timestamptz created_at
  }

  banner_media_variants {
    uuid id PK
    uuid media_id FK
    varchar variant "original | desktop | tablet | mobile | svg"
    varchar storage_key UK "hash.(webp|png|jpg|svg)"
    varchar mime_type
    bigint byte_size
    integer width
    integer height
    boolean publishable
  }

  banner_media_usage {
    varchar banner_id PK, FK
    varchar revision_kind PK, FK
    varchar slot PK "main:desktop, graphic:..."
    uuid variant_id FK "ON DELETE RESTRICT"
  }

  banner_settings {
    smallint id PK "CHECK id = 1"
    integer version "Bloqueo optimista"
    boolean autoplay
    integer interval_ms "1000..120000"
    jsonb configuration
    uuid updated_by FK
  }
```

---

## 2. Tipos Enumerados (`ENUM`) Principales
1. **`user_role`**: `'graduate'`, `'admin'`.
2. **`profile_visibility`**: `'public'`, `'link_only'`, `'private'`.
3. **`moderation_status`**: `'draft'`, `'pending_review'`, `'approved'`, `'observed'`.
4. **`experience_it_relation`** *(Mig. 014)*: `'software_it'`, `'related'`, `'other'`.
5. **`non_it_reason`** *(Mig. 014)*: `'few_local_jobs'`, `'better_salary'`, `'other_interests'`, `'migration'`, `'other'`.
6. **`suggestion_status`** *(Mig. 014)*: `'received'`, `'in_review'`, `'scaled_proposal'`, `'not_viable'`.
7. **`proposal_status`** *(Mig. 014)*: `'open'`, `'in_review'`, `'planned'`, `'in_progress'`, `'implemented'`, `'discarded'`.

---

## 3. Referencia Completa de Endpoints de la API REST

Todas las respuestas de error siguen el formato `{ "error": "Mensaje legible", "details": ... }`. Las sesiones autenticadas utilizan cookies HTTP-only firmadas.

### 3.1. Autenticación y Cuentas (`/api/auth`)
* `POST /api/auth/register`: Registro de nuevo graduado (validación Zod + aceptación de términos).
* `POST /api/auth/login`: Inicio de sesión (rate limit: 20/15min).
* `GET /api/auth/me`: Retorna la sesión activa (`user`) y su rol.
* `POST /api/auth/logout`: Cierre de sesión.
* `POST /api/auth/change-password`: Cambio de contraseña autenticado.
* `POST /api/auth/request-verification` / `GET /api/auth/verify-email?token=...`: Verificación de correo e insignia verde.
* `POST /api/auth/forgot-password` / `POST /api/auth/reset-password`: Restablecimiento seguro de contraseña con token temporal.

### 3.2. Directorio Público y Posgrados (`/api`)
* `GET /api/health`: Estado de salud de la API.
* `GET /api/graduates?q=&technology=&yearFrom=&yearTo=&page=1&limit=9`: Directorio paginado de graduados públicos (soporta búsqueda por nombre completo concatenado con `concat_ws`).
* `GET /api/graduates/:registrationCodeOrSlug`: Ficha pública por `slug` o `registrationCode`.
* `GET /api/graduates/photo/:graduateId` y `GET /api/graduates/certificates/:graduateId/:filename`: Descarga segura con cabeceras `nosniff` y CSP sandbox.
* `GET /api/catalogs/technologies`, `/api/catalogs/soft-skills`, `/api/catalogs/languages`: Catálogos activos.
* `POST /api/graduates/:id/recommendations`: Envío de recomendación (rate limit + moderación).
* `GET /api/posgrados?type=&status=&technology=&search=&page=1&limit=9`: Catálogo público de posgrados (compatible con filtros en español e inglés).
* `GET /api/posgrados/:slugOrId`: Detalle de programa de posgrado (los administradores pueden consultar programas inactivos).
* `GET /api/posgrados/images/:filename`: Entrega segura de imágenes de posgrados.

### 3.3. Mi Ficha Profesional y Cartas (`/api/me`)
* `GET /api/me/profile` / `PATCH /api/me/profile`: Consulta y actualización de información general (`graduationMonth`, redes dinámicas, contacto, etc.).
* `PATCH /api/me/profile/visibility` y `POST /api/me/profile/request-publish`: Visibilidad y solicitud de revisión.
* `PUT /api/me/profile/photo` / `DELETE /api/me/profile/photo`: Carga encuadrada y eliminación de foto (máx. 5 MB).
* `PUT /api/me/profile/technologies`, `soft-skills`, `languages`, `projects`, `experiences`, `certificates` y `POST /api/me/profile/certificates/file`.
* `GET|POST /api/me/cover-letters`, `GET|PUT|DELETE /api/me/cover-letters/:id`, `PUT /api/me/cover-letters/:id/selections`.

### 3.4. Voz del Egresado, Propuestas y Radiografía Laboral (`/api/voice`)
* `POST /api/voice/suggestions`: Envío de opinión y calificación de 5 dimensiones de la carrera (puede ser anónimo; rate limit estricto de **2 envíos/día por IP** aplicado solo a `POST`).
* `GET /api/voice/pulse`: Promedios agregados del Pulso de la Carrera.
* `GET /api/voice/proposals` / `GET /api/voice/proposals/:id`: Listado y detalle de propuestas comunitarias.
* `POST /api/voice/proposals/:id/vote`: Registro de apoyo semanal (1 voto por propuesta cada 7 días; requiere elegibilidad ≥40% de perfil completado o rol `admin`).
* `GET /api/voice/radiography`: Radiografía laboral pasiva (cobertura, inserción en TI, motivos fuera de TI, tiempos hasta primer empleo, top roles y tecnologías; protegida por **k-anonimato ≥ 5 perfiles**).
* `GET /api/voice/my-eligibility`: Verifica elegibilidad del usuario autenticado para participar.
* **Solo Admin (`requireAuth, requireAdmin`):**
  * `GET /api/voice/suggestions` y `PATCH /api/voice/suggestions/:id`: Bandeja de triaje, notas administrativas y cambio de estado.
  * `POST /api/voice/proposals` y `PATCH /api/voice/proposals/:id`: Creación/escalado de sugerencias a propuestas votables, respuesta oficial y cambio de estado (al pasar a `implemented`, notifica a los participantes).

### 3.5. Foro de Ayuda Técnica Permanente (`/api/community-help`)
* `GET /api/community-help/requests` y `GET /api/community-help/requests/:id`: Listado y detalle de consultas técnicas (sin fecha de caducidad, mostrando nombre del autor e insignias de verificado/docente).
* `POST /api/community-help/requests`: Publicación de consulta técnica con etiquetas de tecnologías (requiere autenticación y elegibilidad).
* `POST /api/community-help/requests/:id/answers`: Publicación de respuesta dentro de la plataforma.
* `PATCH /api/community-help/requests/:id/answers/:answerId/accept`: Permite al autor de la consulta marcar la respuesta útil/solución aceptada.

### 3.6. Banner Studio (`/api/banner-studio`)
* **Públicos:**
  * `GET /api/banner-studio/public`: Devuelve banners publicados activos ordenados y configuración global del carrusel.
  * `GET /api/banner-studio/media/:id`: Entrega controlada de variantes raster publicadas (o cualquier variante para administradores).
* **Solo Admin (`requireAuth, requireAdmin, guardWrite` con cabecera `X-Banner-Studio: 1`):**
  * `GET /api/banner-studio/admin/banners`, `POST /api/banner-studio/admin/banners`, `PUT /api/banner-studio/admin/banners/:id`, `PATCH /api/banner-studio/admin/banners/:id/active`, `DELETE /api/banner-studio/admin/banners/:id`, `PUT /api/banner-studio/admin/order`.
  * `GET /api/banner-studio/admin/settings` y `PUT /api/banner-studio/admin/settings`.
  * `GET /api/banner-studio/admin/media`, `POST /api/banner-studio/admin/media` (multipart con variantes `desktop`/`tablet`/`mobile`, validación binaria PNG/WebP ≤ 3 MB y concurrencia acotada), `GET /api/banner-studio/admin/media/:id/usage`, `DELETE /api/banner-studio/admin/media/:id`.

### 3.7. Notificaciones (`/api/notifications`) y Administración (`/api/admin`)
* `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`.
* `GET /api/admin/entities`, `GET|POST /api/admin/entities/:entity`, `PATCH /api/admin/entities/:entity/:id`, `PATCH /api/admin/entities/:entity/:id/active`.
* `GET /api/admin/graduates`, `PATCH /api/admin/graduates/:id/status`, `POST /api/admin/graduates/:id/moderate`, `PATCH /api/admin/recommendations/:id`.
* `POST /api/admin/posgrados`, `PUT /api/admin/posgrados/:id`, `POST /api/admin/posgrados/:id/images`, `DELETE /api/admin/posgrados/images/:imageId`, `POST /api/admin/posgrados/:id/notify`.
