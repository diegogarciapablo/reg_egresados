# Historial de Módulos y Versiones — Desarrollador: Diego García Pablo

**Desarrollador:** Diego García Pablo (`diego.g.pablo@gmail.com` / `diegogarciapablo`)  
**Proyecto:** Registro y Directorio de Graduados — Ingeniería Informática UAJMS  

---

## Resumen de Responsabilidades Principales
Diego García Pablo ha liderado el diseño de la **arquitectura limpia del sistema**, la **lógica del backend (casos de uso, persistencia y seguridad)**, la **integración con base de datos PostgreSQL**, el **servicio de correos SMTP y notificaciones**, la **suite de auditoría de seguridad**, la **gestión de archivos multimedia**, el **módulo de exportación de CV en PDF de 2 columnas** y las **mejoras interactivas avanzadas del Frontend** (tarjetas Framer, validaciones y toasts con detección de campo erróneo).

---

## Registro Cronológico de Versiones y Módulos Desarrollados

### Versión 1.4.0 (En Planificación) — Módulo de Posgrados, Slugs Amigables y Optimización SEO
* **Módulo de Posgrados para Ingeniería Informática (Esquema Depurado):**
  - Modelado relacional simplificado de la tabla `postgraduate_programs` (removiendo campos financieros y redundantes para una administración más ágil): título, slug, tipo, modalidad virtual, descripción, objetivos, duración, carga horaria, créditos, horarios, fechas, requisitos, WhatsApp y enlace a brochure.
  - **Carga de Imágenes por Separado:** Persistencia desacoplada para afiche de portada (`cover`), afiches temáticos de módulos (`module`), docentes (`teacher`) y convocatorias (`flyer`).
  - **Canales de Interés Dual:** Botón principal de WhatsApp para consultas directas y botón secundario a formulario/página externa de pre-registro (`external_registration_url`).
  - **Tags de Tecnologías / Skills:** Vinculación de tecnologías del catálogo institucional al curso (`postgraduate_program_technologies`).
  - **Difusión Masiva con Notificaciones:** Botón exclusivo para que el administrador emita una notificación masiva (interna y por correo) alertando a todos los graduados sobre el nuevo programa.
* **URLs Amigables con Slugs de Perfil (`/perfil/:slug`):**
  - Implementación de la columna `slug` en la tabla `graduates` para generar URLs personalizadas e intuitivas (ej: `https://alumniinformaticayacuiba.duckdns.org/perfil/diegogarciapablo`).
  - Soporte dual en la API (`findByRegistrationCodeOrSlug`) para mantener 100% de compatibilidad hacia atrás con enlaces previos basados en código.
* **Paquete de Posicionamiento Web (SEO) Integral:**
  - Configuración de reglas de reescritura en Nginx (`rewrite ^/perfil/.*$ /perfil.html last`).
  - Generación de meta etiquetas dinámicas para Open Graph y Twitter Cards (previsualización elegante con foto y cargo al compartir en WhatsApp o LinkedIn).
  - Datos estructurados Schema.org en formato JSON-LD (`Person` para graduados y `Course` para posgrados).
  - Configuración de `robots.txt` y endpoint dinámico para `sitemap.xml`.

### Versión 1.3.0 — Noviembre 2026 (Actualizaciones Recientes)
* **Validación Flexible de URLs sin SSL en Proyectos:**
  - Adaptación del esquema Zod en backend (`schemas.js`) para admitir URLs con `http://` (servidores locales, pruebas sin certificado SSL), direcciones IP con puertos (`http://192.168.1.10:8080`) y dominios directos (`github.com/usuario/proyecto`).
  - Actualización de inputs en el frontend a `type="text"` para evitar bloqueos del navegador.
* **Sistema de Notificaciones Toast en Rojo con Detección de Campo Erróneo:**
  - Creación del formateador de errores `formatZodError` y mapeador `FIELD_LABELS_ES` en el backend, traduciendo nombres técnicos de Zod a mensajes legibles en español.
  - Implementación de `notifySaveError` en `dashboard.js`, disparando toasts en rojo carmesí institucional (`#C8102E` / `#fef2f2`) que señalan con exactitud qué campo está fallando (ej: *Campo con error: Proyectos #1 (URL del proyecto)*).

### Versión 1.2.0 — Noviembre 2026 (Diseño Framer y Sincronización)
* **Rediseño de Tarjetas de Perfil con Estilo Framer:**
  - Reestructuración de tarjetas en el directorio público con microinteracciones, distribución limpia de datos, pills de habilidades por especialidad y badges de estado.
* **Volúmenes Vinculados en Docker Compose:**
  - Configuración de volúmenes en `docker-compose.vps.yml` para sincronización directa entre repositorio y contenedores en caliente.
* **Recuperación de Contraseñas por Correo Electrónico:**
  - Generación de tokens seguros y envío de enlaces de restablecimiento con caducidad temporal a través de Nodemailer.
  - Vistas `recuperar-password.html` y `restablecer-password.html` sincronizadas con la URL dinámica del entorno (`FRONTEND_URL`).

### Versión 1.1.0 — Noviembre 2026 (Auditoría, Términos y Moderación Circular)
* **Suite de Auditoría Integral (`audit_logs`):**
  - Creación de tabla y repositorio de logs de auditoría en PostgreSQL para rastreo de operaciones críticas (inicios de sesión, cambios de perfil, moderación de fichas y bajas).
  - Scripts de auditoría de seguridad SAST y análisis de dependencias en `pruebas_desarrollo/`.
* **Flujo de Moderación Circular de Fichas:**
  - Transiciones de estado de ficha: `draft` (borrador) ➔ `pending_review` (pendiente) ➔ `approved` (aprobado y publicado) ➔ `observed` (observado con retroalimentación).
  - Desbloqueo automático de publicación al editar cualquier campo y botón de guardado global unificado.
* **Sistema de Notificaciones Reactivas:**
  - Contador reactivo de notificaciones en la campana del topbar con menú desplegable e integración con correo electrónico.
* **Modal Adaptativo de Términos y Condiciones:**
  - Modal con scroll interno y aceptación obligatoria en registro y primer acceso.
* **Verificación de Correo Electrónico con Insignia Verde:**
  - Generación de token criptográfico de verificación enviado por email.
  - Despliegue de insignia verde de confianza institucional en fichas verificadas.

### Versión 1.0.0 — Noviembre 2026 (Exportación de CV y Catálogos Avanzados)
* **Generador de Currículum Vitae Moderno de 2 Columnas (`cv-exporter.js`):**
  - Maquetación ejecutiva orientada a impresión estándar (formato carta/A4) y exportación limpia a PDF directamente desde el navegador, aislando estilos para no interferir con otras vistas.
* **Gestión y Catálogo de Idiomas:**
  - Incorporación de tabla de idiomas con niveles de dominio (A1 a C2) y vinculación con la ficha profesional.
* **Carga de Certificados Digitales con Respaldo en Archivo:**
  - Almacenamiento de archivos PDF e imágenes de certificados en el servidor mediante Multer, con enlace seguro de descarga y visualización.
* **Formatos de Fecha Flexibles en Experiencia Laboral:**
  - Selector dual (Día/Mes/Año o Mes/Año) con validación estricta para evitar que la fecha fin sea previa a la fecha inicio.

### Versión 0.1.0 a 0.5.0 — Octubre - Noviembre 2026 (Fundación y Arquitectura)
* **Arquitectura Hexagonal:** Implementación de carpetas `adapters/`, `application/`, `domain/`, `config/` y `shared/`.
* **Modelado Entidad-Relación Inicial:** Tablas `users`, `graduates`, `technologies`, `soft_skills`, `projects`, `experiences`, `cover_letters`, `recommendations`.
* **Autenticación Basada en Sesión Segura:** Cookies HttpOnly con firma criptográfica y rate limiting.
* **Semillas de Datos Iniciales y Pruebas:** Generación de scripts `seed.js`, `seed_admin.js` y `seed_more_profiles.js` con datos representativos de graduados de Yacuiba.
