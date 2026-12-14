# Historial de Módulos y Versiones — Desarrollador: Diego García Pablo

**Desarrollador:** Diego García Pablo (`diego.g.pablo@gmail.com` / `diegogarciapablo`)  
**Proyecto:** Registro y Directorio de Graduados — Ingeniería Informática UAJMS  

---

## Resumen de Responsabilidades Principales
Diego García Pablo ha liderado el diseño de la **arquitectura limpia del sistema**, la **lógica del backend (casos de uso, persistencia PostgreSQL y seguridad)**, el **servicio de correos SMTP y notificaciones**, la **suite de auditoría de seguridad**, la **gestión de archivos multimedia**, los módulos de **Posgrados**, **Comunidad Alumni & Voz del Egresado**, la **exportación de CV en PDF de 2 columnas** y la **integración final del navbar institucional en la portada y balanceo de grillas**.

---

## Registro Cronológico de Versiones y Módulos Desarrollados

### Versión 1.6.0 — 1 Diciembre 2026 (Integración de Portada, Navbar Compartido y Grillas de 3 Columnas)
* **Integración del Navbar Compartido en la Portada Principal (`fa4f096`):**
  - Integración del componente reutilizable `<header class="topbar" id="topbar">` (`ui.js`) en `portada.html` con inicialización segura compatible con la CSP estricta (sin scripts inline).
  - Incorporación del enlace **`Inicio`** (`/`) y ajuste de `normalizeInternalUrl("/")` para que el logotipo institucional apunte a la nueva portada principal mientras `Directorio` dirige a `/directorio`.
  - Ajuste del punto de quiebre responsive del topbar a `1080px` y compactación fluida (`1081px–1260px`) para evitar desbordamientos en cuentas de administrador.
* **Acceso Directo a Banner Studio en `Gestión ▾`:**
  - Inclusión de **`Portada (Banner Studio)`** (`/admin.html?entity=banners`) en el menú desplegable administrativo de `ui.js`, visible exclusivamente para usuarios con rol `admin`.
* **Restauración de Grillas Centradas de 3 Columnas (`/directorio` y `/posgrados`):**
  - Ajuste de `main.container` (`max-width: 1140px`, centrado) y cuadrículas de 3 columnas en escritorio (2 en tablet, 1 en móvil) alineadas con la paginación de 9 elementos por página.
* **Actualización Integral de la Documentación Técnica y de Usuario:**
  - Sincronización de arquitectura, modelo E-R (migraciones 001–015), referencia de API, manual de usuario e historiales de versiones.

### Versión 1.5.0 — 30 Noviembre 2026 (Módulo Comunidad Alumni & Voz del Egresado)
* **Migración `014_community_and_voice.sql` y API Completa (`c40502a`):**
  - **Propuestas y Barómetro de Votación Semanal (`/api/voice/proposals`):** Votación recurrente cada 7 días por propuesta para medir interés estudiantil/alumni, con notificación automática a los participantes cuando la administración marca una propuesta como `implemented`.
  - **Foro de Ayuda Técnica Permanente Q&A (`/api/community-help/*`):** Consultas y respuestas 100% dentro de la plataforma (sin caducidad ni enlaces externos), con insignias de **Correo Verificado** y **Docente** (`is_faculty`), y opción para que el autor marque las respuestas útiles (estilo StackOverflow).
  - **Buzón de Opiniones y Pulso de la Carrera (`/api/voice/suggestions`, `/api/voice/pulse`):** Calificación en 5 dimensiones (1–5 estrellas), opción anónima y rate limiter diario aplicado estrictamente a `POST /suggestions`.
  - **Radiografía Laboral Pasiva (`/api/voice/radiography`):** Métricas agregadas de inserción en TI (`it_relation`, `non_it_reason`), tiempo hasta el primer empleo (usando `graduation_month`), top roles y tecnologías con regla de privacidad **k-anonimato (≥ 5 perfiles)**.
  - **Pestaña de Gestión Admin (`/comunidad?tab=gestion`):** Triaje de sugerencias, respuestas oficiales y modal para promover sugerencias a propuestas votables.
  - **Corrección de Elegibilidad y Repositorio:** Carga completa de `technologies` y `soft_skills` en `PgGraduateRepository` y exención de barrera del 40% para administradores.

### Versión 1.4.0 — 29 Noviembre 2026 (Módulo de Posgrados, Slugs Amigables y Documentación)
* **Migración `013_postgraduate_programs_and_slugs.sql` (`8a404d5`):**
  - Modelado relacional de `postgraduate_programs`, `postgraduate_program_images` (portada, módulos, docentes, flyers) y `postgraduate_program_technologies`.
  - Canales de interés duales (WhatsApp directo + URL externa de pre-registro) y difusión masiva con notificaciones internas/correo desde administración.
  - **URLs Amigables con Slugs (`/perfil/:slug` y `/posgrados/:slug`):** Soporte dual por `slug` y código/UUID manteniendo compatibilidad hacia atrás.
  - **Reorganización CSS y Centro Oficial de Documentación (`documentacion/`):** Separación modular de hojas de estilo en `frontend/css/` y consolidación de manuales técnicos.

### Versión 1.3.0 — Noviembre 2026 (URLs Flexibles y Toasts con Identificación de Campo)
* **Validación Flexible de URLs sin SSL en Proyectos (`c567ee7`):** Soporte de `http://`, IPs locales y dominios directos en Zod (`schemas.js`).
* **Notificaciones Toast en Rojo con Campo Exacto:** Formateador `formatZodError` + `FIELD_LABELS_ES` en backend y `notifySaveError` en frontend.

### Versión 1.2.0 — Noviembre 2026 (Diseño Framer y Sincronización Docker)
* **Rediseño de Tarjetas de Perfil Estilo Framer (`e404eea`)** y vinculación de volúmenes en Docker Compose (`caf0152`).
* **Recuperación de Contraseñas por Correo Electrónico (`55a8936`):** Tokens criptográficos temporales y vistas dedicadas sincronizadas con `FRONTEND_URL`.

### Versión 1.1.0 — Noviembre 2026 (Auditoría, Términos y Moderación Circular)
* **Suite de Auditoría Integral (`audit_logs`):** Migración 011 y scripts de auditoría SAST en `pruebas_desarrollo/`.
* **Moderación Circular, Notificaciones Reactivas, Términos Adaptativos y Verificación de Correo con Insignia Verde.**

### Versión 1.0.0 — Noviembre 2026 (Exportación de CV y Catálogos Avanzados)
* **Generador de Currículum Vitae de 2 Columnas (`cv-exporter.js`)**, catálogo de idiomas, certificados digitales con archivo adjunto y formatos flexibles de fecha en experiencia laboral.

### Versión 0.1.0 a 0.5.0 — Octubre - Noviembre 2026 (Fundación y Arquitectura)
* **Arquitectura Hexagonal**, esquema PostgreSQL inicial, autenticación por cookies firmadas HttpOnly, rate limiting y scripts semilla de desarrollo.
