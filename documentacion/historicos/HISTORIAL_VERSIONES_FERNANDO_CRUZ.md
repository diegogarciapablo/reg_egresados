# Historial de Módulos y Versiones — Desarrollador: Fernando Cruz

**Desarrollador:** Fernando Cruz / Fernandodanie (`Fdcz2310@gmail.com` / `fdcz2310@gmail.com`)  
**Proyecto:** Registro y Directorio de Graduados — Ingeniería Informática UAJMS  

---

## Resumen de Responsabilidades Principales
Fernando Cruz ha liderado el **diseño visual e identidad institucional del Frontend**, la **portada cinematográfica y el módulo integral Banner Studio (Frontend + Backend + PostgreSQL)**, los **asistentes multipaso reutilizables (`wizard-stepper.js`)**, el **rediseño visual de Comunidad Alumni**, la **adaptabilidad responsiva integral** y la **estandarización terminológica de "Egresados" a "Graduados"**.

---

## Registro Cronológico de Versiones y Módulos Desarrollados

### Versión 1.5.0 — 1 Diciembre 2026 (Banner Studio, Portada Cinematográfica y Modernización Integral)
* **Portada Cinematográfica y Módulo Banner Studio (`73ddf13`):**
  - Diseño e implementación de `frontend/portada.html` y el ecosistema `frontend/banner-studio/` con 6 banners institucionales optimizados (18 variantes WebP responsivas para desktop, tablet y móvil).
  - Desarrollo de **Banner Studio** embebido en el panel administrativo (`/admin.html?entity=banners`): editor visual de capas gráficas y estructurales, encuadre por dispositivo, vista previa aislada, biblioteca multimedia y conversor de imágenes asistido con WebAssembly (`vendor/vtracer`).
  - Persistencia en PostgreSQL (**Migración `015_banner_studio.sql`**): tablas `banners`, `banner_revisions` (borrador vs. publicado), `banner_media`, `banner_media_variants`, `banner_media_usage` y `banner_settings`.
  - Backend seguro (`/api/banner-studio/*`): `bannerRoutes.js`, `PgBannerRepository.js`, `bannerValidation.js` y `rasterValidation.js` con validación binaria PNG/WebP, bloqueo optimista por versión, control de concurrencia en cargas, cabecera CSRF `X-Banner-Studio`, CSP aislada en Nginx/Express y auditoría en `audit_logs`.
  - Pruebas unitarias (`pruebas_desarrollo/banner-studio/validation.test.mjs`) y prueba smoke SQL (`schema-smoke.sql`).
* **Asistentes Multipaso Reutilizables (`frontend/js/wizard-stepper.js`):**
  - Implementación del flujo guiado por pasos en **Mi Ficha Profesional** (`dashboard.html`/`dashboard.js`), **Registro** (`registro.html`/`registro.js`), **Cartas de Presentación** (`cartas.html`/`cartas.js`), **Buzón de Comunidad** (`comunidad.html`) y **Modales de Gestión Admin** (`admin.html`/`admin.js`).
* **Rediseño de Comunidad Alumni y Correcciones Funcionales:**
  - Modernización visual y responsive completa de `comunidad.html`, `comunidad.css` y `comunidad.js` (incluyendo iconos SVG consistentes y fix de carga de perfil `api.profile.get()`).
  - Resolución de colisiones de `slug` duplicados y búsqueda por nombre y apellido concatenados (`concat_ws`) en `PgGraduateRepository.js`.
  - Compatibilidad bilingüe de filtros (`open`/`abierto`, etc.) y acceso administrativo a programas inactivos en posgrados.

### Versión 1.4.0 — 25 Noviembre 2026 (Animaciones y Zoom de Tarjetas del Directorio)
* **Restauración de Microinteracciones en Directorio (`6f54955`, `cf804fa`):**
  - Corrección del conflicto entre la animación de entrada y el efecto zoom hover en las tarjetas del directorio público (`Merge PR #2`).

### Versión 1.3.0 — Noviembre 2026 (Nomenclatura Institucional Oficial)
* **Actualización Global de Nomenclatura Institucional (`b9b86c4`):**
  - Migración terminológica formal de *"Egresados"* a *"Graduados"* en vistas públicas, paneles internos, títulos, botones y diálogos del sistema.
  - Ajustes de claridad en mensajes y etiquetas de estados de moderación.

### Versión 1.2.0 — Noviembre 2026 (Mejoras Institucionales, Moderación y CV)
* **Optimización Visual de Moderación y Exportación de CV (`19ec777`, `Merge PR #1`):**
  - Refinamiento del panel de administración para revisión rápida de perfiles y ajustes de márgenes/impresión del Currículum Vitae en formato carta y A4.

### Versión 1.1.0 — Noviembre 2026 (Rediseño Institucional UAJMS y Responsive)
* **Adopción de la Paleta Oficial UAJMS (`626e138`):** Carmesí (`#7A1F2B`), Azul Marino (`#14213D`) y tonos neutros cálidos (`#F5F3EF` / `#E7E3DC`).
* **Reingeniería Responsiva:** Menú hamburguesa colapsable en `topbar`, filtros flexibles del directorio, formularios adaptativos en móvil e integración del Escudo Oficial UAJMS y Logotipo de Ingeniería Informática.
