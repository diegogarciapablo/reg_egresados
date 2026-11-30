# Centro Oficial de Documentación del Proyecto

**Plataforma Oficial: Red Alumni y Directorio de Graduados**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

Esta carpeta constituye la **única fuente oficial de documentación técnica, operativa y de diseño** del sistema (toda la información histórica de la antigua carpeta `docs/` ha sido integrada aquí para evitar duplicidades).

### 📚 Documentos Disponibles:

1. **[Arquitectura del Sistema, Tecnologías, Estructura y Guía de Despliegue](file:///c:/Users/USUARIO/Desktop/archivos/proyectos/registro-egresados2/documentacion/ARQUITECTURA_TECNOLOGIAS_Y_DESPLIEGUE.md)**
   * Stack tecnológico completo (Node.js 20+, Express, PostgreSQL 16, Nginx, Docker, Zod, Nodemailer).
   * Arquitectura Limpia (Hexagonal) y diagrama Mermaid de flujo de capas y puertos.
   * Diagnóstico de árbol de carpetas, nueva carpeta dedicada `frontend/css/` y reglas de seguridad para no romper rutas ni enlaces en producción.
   * Configuración de variables de entorno (`.env`).
   * Guía completa de despliegue en servidor VPS con DuckDNS, SSL y comandos de compilación limpia sin caché vieja (`--no-cache`).
   * Estrategia de Posicionamiento Web (SEO) y URLs amigables con Slugs (`/perfil/:slug`).

2. **[Modelo de Datos, Entidad-Relación y Referencia de API](file:///c:/Users/USUARIO/Desktop/archivos/proyectos/registro-egresados2/documentacion/MODELO_DATOS_Y_API.md)**
   * Diagrama Entidad-Relación completo en Mermaid con 9 entidades principales, tablas intermedias y tipos enumerados.
   * Diccionario de datos de tablas PostgreSQL, claves foráneas, restricciones y triggers.
   * Referencia exhaustiva de endpoints de la API REST (autenticación, directorio público, perfil, cartas, notificaciones, administración y auditoría).

3. **[Manual de Usuario del Sistema](file:///c:/Users/USUARIO/Desktop/archivos/proyectos/registro-egresados2/documentacion/MANUAL_DE_USUARIO.md)**
   * **Guía para el Visitante / Empresa:** Búsqueda en el directorio, filtros avanzados, visualización de fichas y canales de contacto directo.
   * **Guía para el Graduado:** Registro, verificación de correo con insignia verde, edición de ficha personal, carga de foto encuadrada y certificados digitales, proyectos con URLs flexibles, solicitud de publicación y exportación de CV en PDF de 2 columnas.
   * **Guía para el Administrador:** Moderación de fichas, gestión de usuarios, catálogos globales de habilidades y registro de auditoría (`audit_logs`).

4. **[Historial de Versiones — Diego García Pablo](file:///c:/Users/USUARIO/Desktop/archivos/proyectos/registro-egresados2/documentacion/HISTORIAL_VERSIONES_DIEGO_GARCIA.md)**
   * Bitácora cronológica de módulos y funcionalidades desarrolladas: Arquitectura limpia, integración PostgreSQL, autenticación, servicio SMTP, suite de auditoría, exportación de CV, moderación circular, notificaciones y validación de URLs flexibles con toasts en rojo.
   * Planificación de arquitectura técnica para la **v1.4.0 (Módulo de Posgrados depurado y Slugs Amigables)**.

5. **[Historial de Versiones — Fernando Cruz](file:///c:/Users/USUARIO/Desktop/archivos/proyectos/registro-egresados2/documentacion/HISTORIAL_VERSIONES_FERNANDO_CRUZ.md)**
   * Bitácora cronológica de módulos y funcionalidades desarrolladas: Rediseño visual con la paleta oficial UAJMS (`#7A1F2B`, `#14213D`), adaptación responsiva completa para móviles y tablets, y actualización de nomenclatura institucional de "Egresados" a "Graduados".
   * Planificación de diseño visual y responsivo para la **v1.4.0 (Módulo de Posgrados y Tarjetas Sociales SEO)**.
