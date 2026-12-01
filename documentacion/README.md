# Centro Oficial de Documentación del Proyecto

**Plataforma Oficial: Red Alumni, Directorio de Graduados, Posgrados, Comunidad y Banner Studio**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

Esta carpeta constituye la **única fuente oficial de documentación técnica, operativa y de usuario** del sistema (actualizada a la **v1.6.0 — Diciembre 2026**, cubriendo las migraciones `001` a `015`).

### 📚 Documentos Disponibles

1. **[Arquitectura del Sistema, Tecnologías, Estructura y Guía de Despliegue](./ARQUITECTURA_TECNOLOGIAS_Y_DESPLIEGUE.md)**
   * Stack tecnológico completo (Node.js 20+, Express, PostgreSQL 16, Nginx, Docker, Zod, Nodemailer, WASM `vtracer`).
   * Arquitectura Limpia (Hexagonal) y diagrama Mermaid actualizado con Posgrados, Comunidad Alumni y Banner Studio.
   * Árbol de directorios real, tabla de rutas limpias en Nginx/Express y política CSP aislada para Banner Studio.
   * Configuración de `.env` y guía paso a paso de despliegue en equipo local y servidor VPS (incluyendo verificación de `backend/multimedia/banners` y migración `015_banner_studio.sql`).

2. **[Modelo de Datos, Entidad-Relación y Referencia de API](./MODELO_DATOS_Y_API.md)**
   * Diagramas Entidad-Relación en Mermaid divididos por dominio: Núcleo & Posgrados (`001`–`013`), Comunidad Alumni & Voz del Egresado (`014`) y Banner Studio (`015`).
   * Tipos `ENUM` y restricciones de integridad.
   * Referencia completa de endpoints REST (`/api/auth`, `/api/graduates`, `/api/posgrados`, `/api/me`, `/api/voice`, `/api/community-help`, `/api/banner-studio`, `/api/notifications`, `/api/admin`).

3. **[Manual de Usuario del Sistema](./MANUAL_DE_USUARIO.md)**
   * **Visitante / Empresa:** Portada principal con navbar compartido, Directorio de Graduados y Catálogo de Posgrados (3 columnas centradas), consulta pública de Comunidad y Radiografía Laboral.
   * **Graduado:** Registro y Mi Ficha multipaso, exportación de CV en PDF de 2 columnas, Cartas de Presentación y participación en Comunidad (propuestas votables, foro Q&A y buzón).
   * **Administrador:** Gestión de **Portada (Banner Studio)** desde `Gestión ▾`, triaje de Comunidad, Posgrados con difusión masiva, moderación circular de fichas, catálogos y auditoría (`audit_logs`).

4. **[Historial de Versiones — Diego García Pablo](./HISTORIAL_VERSIONES_DIEGO_GARCIA.md)**
   * Bitácora cronológica de entregas hasta la **v1.6.0** (Arquitectura Hexagonal, CV PDF, Moderación, Auditoría, Posgrados, Comunidad Alumni & Voz del Egresado, integración de navbar en portada y ajuste de grillas de 3 columnas).

5. **[Historial de Versiones — Fernando Cruz](./HISTORIAL_VERSIONES_FERNANDO_CRUZ.md)**
   * Bitácora cronológica de entregas hasta la **v1.5.0** (Identidad UAJMS, Responsive, Nomenclatura de Graduados, Portada Cinematográfica, Banner Studio con migración `015`, Asistentes Multipaso y rediseño de Comunidad).
