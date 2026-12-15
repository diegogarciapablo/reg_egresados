# Arquitectura del Sistema, Tecnologías, Estructura y Guía de Despliegue

**Plataforma Oficial: Red Alumni, Directorio de Graduados, Posgrados, Comunidad y Banner Studio**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

## 1. Arquitectura y Stack Tecnológico

El proyecto está diseñado bajo una arquitectura limpia y desacoplada (Clean Architecture / Puertos y Adaptadores), priorizando la seguridad, el rendimiento ligero y la mantenibilidad a largo plazo sin frameworks pesados en el cliente.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          NAVEGADOR / CLIENTE                           │
│  Vanilla JS (ES6+), CSS3 Institucional, HTML5 Semántico, SVG, WASM     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS (DuckDNS / Certbot Let's Encrypt)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   SERVIDOR VPS (Ubuntu 24.04 / Debian)                 │
│                                                                        │
│  ┌───────────────────────────┐      ┌───────────────────────────────┐  │
│  │     egresados2-frontend   │      │      egresados2-backend       │  │
│  │   Nginx Alpine (Webserver)│◄────►│   Node.js 20+ Express (API)   │  │
│  │   Loopback: 8084          │      │   Puerto interno: 3000        │  │
│  └───────────────────────────┘      └──────────────┬────────────────┘  │
│                                                    │                   │
│                                                    ▼                   │
│                                     ┌───────────────────────────────┐  │
│                                     │         egresados2-db         │  │
│                                     │     PostgreSQL 16 Alpine      │  │
│                                     │     (Sin puerto expuesto)     │  │
│                                     └───────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### 1.1. Backend (API REST)
* **Entorno de Ejecución:** Node.js v20+ con soporte nativo de ECMAScript Modules (`"type": "module"`).
* **Framework Web:** Express.js 4.x con límites de cuerpo diferenciados (`50kb` general y `256kb` para composiciones de Banner Studio).
* **Base de Datos Relacional:** PostgreSQL 16 (contenedor Alpine optimizado).
* **Controlador de Base de Datos:** `pg` (node-postgres) con pooling de conexiones, SQL parametrizado, transacciones atómicas (`withTransaction`) y bloqueos consultivos (`pg_advisory_xact_lock`) para operaciones concurrentes en Banner Studio.
* **Validación de Datos:**
  * `zod` para esquemas estrictos en entrada con mensajes de error en español (`formatZodError` / `FIELD_LABELS_ES`) y soporte de URLs HTTP sin SSL.
  * Validadores dedicados de Banner Studio (`bannerValidation.js` y `rasterValidation.js`) que inspeccionan magic-bytes binarios de PNG y WebP estáticos (rechazando animaciones y SVGs ejecutables en servidor).
* **Seguridad y Criptografía:**
  * `bcrypt`: Hashing unidireccional de contraseñas con salt configurable.
  * `helmet`: Cabeceras de seguridad HTTP + políticas CSP aisladas en Nginx y Express para los documentos internos de Banner Studio (`/banner-studio/studio.html`, `/banner-studio/preview.html`, `/portada.html`).
  * `cookie-session`: Manejo de sesiones firmado con cookies HTTP-only, `sameSite: "lax"` y flags seguras.
  * `express-rate-limit`: Protección anti fuerza bruta y anti-spam en login, registro, recuperación, recomendaciones, envío de sugerencias (`POST /api/voice/suggestions`, máx. 2/día por IP) y gestión de Banner Studio.
  * Protección CSRF/Origin + cabecera obligatoria `X-Banner-Studio: 1` en escrituras administrativas de Banner Studio.
* **Carga de Archivos (Multimedia):** Multer en memoria con filtros estrictos de MIME/tamaño y almacenamiento estructurado en volumen persistente `backend/multimedia/` (`photos/`, `certificates/`, `posgrados/`, `banners/`).
* **Servicio de Correo (SMTP):** Nodemailer para verificación de cuentas, restablecimiento de contraseña, moderación y difusión de posgrados/comunidad.
* **Auditoría:** Módulo `audit_logs` con estado previo/posterior (`JSONB`), usuario, rol, IP y entidad, integrado también en operaciones de Banner Studio.

### 1.2. Frontend (Cliente Web)
* **Tecnología Base:** Vanilla JavaScript modular (ES6+), sin frameworks pesados ni build toolchain obligatorio.
* **Componente de Navegación Compartido (`ui.js`):** Barra superior institucional (`<header class="topbar" id="topbar"></header>`) heredada por **todas las páginas**, incluida la portada principal (`/` → `portada.html`). Incluye enlaces `Inicio`, `Directorio`, `Posgrados`, `Comunidad`, `Mi ficha`, `Cartas de presentación`, campana de notificaciones reactiva y el menú desplegable **`Gestión ▾`** visible exclusivamente para administradores (incluyendo acceso directo a **`Portada (Banner Studio)`**). Se adapta con menú hamburguesa a partir de `1080px`.
* **Estilos Institucionales (`frontend/css/`):**
  * Carmesí Universitario: `#7A1F2B` / `#C8102E`
  * Azul Marino Institucional: `#14213D` / `#003366`
  * Arena / Neutros: `#F5F3EF` / `#E7E3DC` / `#D6D0C7`
  * Grillas centradas de **3 columnas** (`max-width: 1140px`, 9 tarjetas por página) en `/directorio` y `/posgrados`, adaptables a 2 columnas en tablet (`≤940px`) y 1 columna en móvil (`≤600px`).
* **Asistentes Multipaso (`frontend/js/wizard-stepper.js`):** Componente reutilizable para formularios guiados por etapas en Registro, Mi Ficha Profesional, Cartas de Presentación, Buzón de Comunidad y modales administrativos.
* **Portada Cinematográfica y Banner Studio (`frontend/banner-studio/`):**
  * Carrusel público responsivo con los banners institucionales activos, incluido el acceso a Certificados digitales.
  * Editor visual embebido en Gestión Admin (`/admin.html?entity=banners`) con capas gráficas/estructurales, encuadre por dispositivo, vista previa aislada, biblioteca multimedia y conversor de imágenes asistido por WebAssembly (`vendor/vtracer/`).
* **Generación de Documentos:** Motor de exportación de Currículum Vitae ejecutivo de 2 columnas a PDF/impresión (`cv-exporter.js`).

### 1.3. Diagrama de Capas de Clean Architecture (Puertos y Adaptadores)

```mermaid
flowchart TB
  subgraph Cliente["Frontend (frontend/) — MPA Modular"]
    HTML["Vistas HTML5 + CSS3 (frontend/css/)\n(portada, index, perfil, dashboard, cartas,\nposgrados, comunidad, admin, banner-studio)"]
    ViewCtrl["Controladores de Vista\n(directory, dashboard, cartas, posgrados,\ncomunidad, admin, wizard-stepper, banner-studio)"]
    UIHelper["Capa de Presentación Compartida\n(ui.js: renderTopbar(), el(), showAlert(), toasts)"]
    ApiClient["Adaptador HTTP\n(api.js + banners.repository.js)"]
  end

  subgraph Entrada["Backend: Adaptadores Primarios (backend/src/adapters/http)"]
    Routes["Rutas Express + Validación\n(auth, public, me, notifications, admin,\nvoice, communityHelp, bannerRoutes)"]
    Middleware["Middlewares\n(auth, requireAdmin, rateLimit, guardWrite, errorHandler)"]
    Controllers["Controladores HTTP\n(auth, directory, profile, coverLetter, recommendation,\npostgraduate, communityVoice, communityHelp, admin)"]
  end

  subgraph Aplicacion["Backend: Capa de Aplicación (backend/src/application)"]
    AuthUC["Autenticación, Verificación y Notificaciones"]
    GradUC["Directorio, Perfiles, Fotos, Certificados y Cartas"]
    PosgUC["Catálogo de Posgrados y Difusión Masiva"]
    CommUC["Voz del Egresado, Votación, Q&A y Radiografía"]
    BannerUC["Banner Studio (bannerValidation, rasterValidation)"]
    AdminUC["Gestión Administrativa, Moderación y Auditoría"]
  end

  subgraph Dominio["Backend: Capa de Dominio (backend/src/domain)"]
    Entities["Entidades y Esquemas\n(User, Graduate, CoverLetter, Recommendation,\nPostgraduateProgram, adminEntitySchemas)"]
    Ports["Puertos / Contratos (Repositorios y Stores)"]
  end

  subgraph Salida["Backend: Adaptadores Secundarios (backend/src/adapters/persistence)"]
    PgRepos["Repositorios PostgreSQL (pg)\n(PgUser, PgGraduate, PgCatalog, PgCoverLetter,\nPgRecommendation, PgPostgraduate, PgCommunityVoice,\nPgCommunityHelp, PgBanner, PgAdminEntity, PgAuditLog)"]
    FSStore["Almacenamiento en Disco (backend/multimedia/)\n(photos, certificates, posgrados, banners)"]
  end

  HTML --> ViewCtrl
  ViewCtrl --> UIHelper
  ViewCtrl --> ApiClient
  ApiClient == "JSON / Multipart sobre HTTP (/api/*)" ==> Routes
  Routes --> Middleware --> Controllers
  Controllers --> Aplicacion
  Aplicacion --> Entities
  Aplicacion --> Ports
  PgRepos -. "Implementa" .-> Ports
  FSStore -. "Implementa" .-> Ports
```

---

## 2. Estructura del proyecto, rutas y seguridad

### 2.1. Directorios

```text
backend/               Dominio, casos de uso, adaptadores, scripts y migraciones SQL
backend/multimedia/    Archivos persistentes fuera de Git
frontend/              Páginas, CSS, JS, recursos, Banner Studio y Certificate Studio
docker/                Dockerfile del backend, frontend y Farol, Compose local y del VPS
docs/asistente/        Corpus que carga Farol y contratos editoriales
documentacion/         Documentación vigente e índice de históricos
pruebas_desarrollo/    Pruebas de módulos, laboratorio y herramientas de auditoría
```

El backend usa módulos, fuentes y logos de Certificate Studio que se empaquetan desde `frontend/`. El manifiesto de Farol incluye el corpus y registra la huella de sus archivos.

### 2.2. Rutas Limpias Configuradas en Nginx (`frontend/nginx.conf`) y Express (`backend/src/app.js`)
| Ruta Pública | Vista Servida | Descripción |
| :--- | :--- | :--- |
| `/` | `portada.html` | Portada institucional principal con carrusel de banners y navbar compartido |
| `/directorio` | `index.html` | Directorio público de graduados (3 columnas centradas, 9 por página) |
| `/perfil/:slug` | `perfil.html` | Ficha pública amigable por slug o código de registro |
| `/posgrados` | `posgrados.html` | Catálogo público de programas de posgrado y diplomados (3 columnas centradas) |
| `/posgrados/:slug` | `posgrado-detalle.html` | Ficha detallada de programa de posgrado |
| `/comunidad` y `/comunidad/:id` | `comunidad.html` | Propuestas votables, Foro Q&A técnico, Buzón/Pulso, Radiografía y Gestión Admin |
| `/fichapersonal` | `dashboard.html` | Panel de edición multipaso de la ficha del graduado autenticado |
| `/admin.html?entity=banners` | `admin.html` | Panel de administración con Banner Studio embebido (solo rol `admin`) |

### 2.3. Reglas de No Ruptura y Aislamiento
1. **Puntos de entrada HTML en raíz de `frontend/`:** Los correos enviados por el backend enlazan a `/verificar-correo.html?token=...` y `/restablecer-password.html?token=...`; no deben moverse de carpeta.
2. **CSP aislada para Banner Studio:** Únicamente `/banner-studio/studio.html`, `/banner-studio/preview.html` y `/portada.html` habilitan `worker-src 'self' blob:` y `'wasm-unsafe-eval'` para el conversor `vtracer`, sin relajar la CSP global.
3. **Migraciones y datos de prueba.** Las migraciones `001`–`022` crean el esquema, los catálogos y los diseños iniciales de Banner Studio y Certificate Studio. `npm run migrate` no ejecuta los scripts de datos ficticios.
4. **Sesiones y publicación.** El portal valida la sesión en PostgreSQL y renueva el vencimiento tras cada solicitud autenticada. Solo la acción de moderación administrativa hace público un perfil. La participación de Comunidad sigue el estado de aprobación de la ficha.

## 3. Configuración y despliegue

Ejecuta los comandos desde la raíz del repositorio. Compose conserva el nombre del proyecto y los montajes existentes. El backend accede a PostgreSQL por la red interna. El navegador usa `/api` desde el mismo origen.

### Equipo local

Copia [el entorno de ejemplo](../.env.example) a `.env` al crear una instalación. Conserva las variables locales existentes. Los puertos predeterminados son `8084` para el portal, `3004` para la API directa, `5435` para PostgreSQL y `5054` para pgAdmin. Los tres últimos se enlazan a loopback de forma predeterminada. Si cambias el puerto del portal, alinea `FRONTEND_PORT`, `FRONTEND_URL` y `CORS_ORIGIN` en `.env`.

```bash
docker compose --env-file .env -f docker/docker-compose.yml up -d --wait db
docker compose --env-file .env -f docker/docker-compose.yml build backend frontend
docker compose --env-file .env -f docker/docker-compose.yml run --rm --no-deps backend npm run migrate
docker compose --env-file .env -f docker/docker-compose.yml up -d
```

El backend puede ejecutarse directamente con `npm ci`, `npm run migrate` y `npm run dev` si los datos de conexión apuntan a una instancia accesible de PostgreSQL. Node usa `PORT` como puerto HTTP y la URL de la página debe coincidir con `FRONTEND_URL`.

### Servidor VPS

Parte de [el ejemplo del VPS](../.env.vps.example). Configura `DB_PASSWORD`, un `SESSION_SECRET` aleatorio, `FRONTEND_URL` con el dominio HTTPS y `CERTIFICATE_VERIFICATION_URL` con la URL pública de verificación. El proxy HTTPS del host reenvía el tráfico al Nginx de Compose en loopback y establece `X-Forwarded-Proto: https`. Las cookies del VPS usan `Secure`.

Antes de actualizar un entorno existente, guarda una copia de la base y `backend/multimedia`. Prepara el directorio `backend/multimedia/banners` con permisos de escritura para el usuario del backend. El Compose de VPS conserva el volumen de PostgreSQL y el montaje de multimedia.

```bash
docker compose --env-file .env -f docker/docker-compose.vps.yml up -d --wait egresados2-db
docker compose --env-file .env -f docker/docker-compose.vps.yml build egresados2-backend egresados2-frontend
docker compose --env-file .env -f docker/docker-compose.vps.yml run --rm --no-deps egresados2-backend npm run migrate
docker compose --env-file .env -f docker/docker-compose.vps.yml up -d egresados2-backend egresados2-frontend
```

La difusión de posgrados sigue creando avisos internos cuando SMTP no está configurado. Para enviar correos, configura las variables `SMTP_*` y verifica que la salida esté disponible. Certificate Studio requiere `CERTIFICATE_VERIFICATION_URL` en producción al encolar una emisión.

### Farol en el portal principal

Con `FAROL_ENABLED=true`, el portal sirve el widget, Assistant Studio y MCP desde su mismo origen. Comparte la cookie y el registro `portal_sessions`. PostgreSQL conserva la base del portal y una base lógica separada `red_alumni_ai_lab` para corpus, Studio y acciones. Los roles de Farol acceden solo a sus propios esquemas y vistas. El dictado queda fuera del portal y la lectura en voz alta usa una voz local en español del navegador. El chat habitual del portal utiliza orientación documental local. La simulación se usa en la evaluación de Assistant Studio. El widget envía un identificador de pantalla o de paso al endpoint relativo `/api/asistente/contexto`. El backend cruza ese identificador con el rol de la sesión vigente, valida los destinos y mantiene el ámbito del corpus separado de los accesos que puede sugerir. Los formularios envían a Farol el identificador de la sección, sin sus valores. El historial visible no se reutiliza como tarea al cambiar de pantalla.

Configura `FAROL_SECRET` con un valor aleatorio de al menos 32 caracteres y mantenlo estable. Define `FAROL_STUDIO_ADMIN` con el UUID de la cuenta administradora responsable. Al guardar una revisión válida, Assistant Studio la publica en su ámbito y registra el responsable.

Cuando `FAROL_ENABLED=true`, **`npm run migrate` ejecuta automáticamente la preparación de Farol** al finalizar las migraciones base (no hace falta levantar procesos de laboratorio ni comandos extra). Si deseas resincronizar solo Farol de forma independiente, puedes ejecutar `npm run farol:setup`:

```bash
docker compose --env-file .env -f docker/docker-compose.yml run --rm --no-deps backend npm run farol:setup
```

En el VPS, despliega la misma revisión integrada del frontend, backend y corpus, y conserva el origen HTTPS del portal. El servicio `egresados2-backend` lee las variables Farol de `.env` mediante Compose y fija `FAROL_STUDIO_ENABLED=false`: en producción **Assistant Studio permanece oculto y sus rutas `/api/asistente/studio/*` no se montan**, sirviendo únicamente el conocimiento, skills y recorridos ya publicados desde desarrollo (o importados con `farol:import`). Nginx del portal ya reenvía `/api/asistente/` al backend y las páginas conservan sus rutas limpias.

Para crear la cuenta inicial de Gestión en una instalación nueva, define explícitamente `ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 12 caracteres, máximo 72 bytes) y ejecuta `node backend/scripts/seed_admin.js` (usa `bcrypt` costo 12, conserva cuentas existentes sin sobrescribirlas y no imprime claves en consola).

La preparación conserva las ediciones de Studio. La búsqueda del portal utiliza las guías publicadas. Las guías base pendientes requieren revisión editorial antes de aparecer como fuentes. Si actualizas una instalación de Farol existente, conserva el volumen de PostgreSQL y el valor de `FAROL_SECRET`.

Para trasladar la biblioteca revisa los respaldos y prepara un manifiesto JSON con `version: 1` y `records`. Cada entrada tiene `scope`, `kind`, `id`, `revision`, `payload`, `state` y `active`. Incluye solo las revisiones editoriales útiles y sus recursos requeridos. El corpus y recursos versionados se instalan con el código. En el contenedor monta el manifiesto revisado en solo lectura y ejecuta `npm run farol:import -- --manifest /ruta/manifest.json --author UUID_ADMIN --dry-run`. Si el manifiesto tiene un revisor histórico verificable en el portal, registra su UUID distinto con `--reviewer`. Repite sin `--dry-run` tras verificar el informe. La importación es transaccional, mantiene los estados y rechaza revisiones incompatibles. Los paquetes de Skill se verifican en el destino antes de publicar.

Antes de retirar un entorno anterior, verifica en la instancia integrada los flujos de roles, sesiones y archivos, y conserva respaldo de los datos y configuración. Retira los contenedores antiguos con sus nombres exactos después de comprobar que el portal funciona sin ellos. Las pruebas sintéticas conservan sus fixtures y dependencias en entornos de prueba.

### Actualización segura y recuperación (rollback)

Antes de actualizar una instalación existente, respalda el volumen de PostgreSQL y `backend/multimedia`, registra las imágenes vigentes y conserva el nombre del proyecto, `.env` (incluido `FAROL_SECRET`) y los montajes. Antes de reiniciar el backend en el VPS, comprueba permisos de escritura en multimedia:

```bash
docker compose --env-file .env -f docker/docker-compose.vps.yml run --rm --no-deps egresados2-backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
```

Tras migrar (`npm run migrate`) y recrear `backend` y `frontend`, verifica `GET /api/health`, el inicio de sesión de cuentas existentes, la disponibilidad de archivos multimedia y `GET /api/asistente/contexto?pantalla=publico%3Aportada`. Si necesitas volver a la versión anterior, conserva los volúmenes intactos y concilia cualquier escritura posterior antes de restaurar el respaldo.

### Comprobación y mantenimiento

- Usa `docker compose --env-file .env -f docker/docker-compose.yml config --quiet` para validar Compose local. Usa el archivo del VPS desde su entorno para validar la segunda configuración.
- Abre el portal y comprueba `GET /api/health`. El estado `200` comprueba que la API alcanza PostgreSQL y encuentra las migraciones requeridas. `503` indica que la instancia todavía no está lista.
- Ejecuta `npm test` para Banner Studio y Certificate Studio, y `node --test pruebas_desarrollo/assistant/assistant.integrated.test.mjs` para la orientación integrada y voz local de Farol. Consulta [las herramientas de auditoría](../pruebas_desarrollo/README.md) y [el procedimiento del laboratorio Farol](../docs/asistente/evaluacion/README.md) para comprobaciones específicas.
- Comprueba la portada y `GET /api/asistente/contexto?pantalla=publico%3Aportada` en el origen del portal. Verifica que cambiar de Directorio a un programa de Posgrados cambie la orientación, que los pasos de un formulario tengan su resumen y que Gestión y Assistant Studio respeten los permisos de la sesión. La [cronología de continuidad](historicos/RED_ALUMNI_AI_CONTINUIDAD.md) documenta versiones y ensayos anteriores.
- Los borradores del manual generado se crean con `node backend/scripts/generate_manuals.js` y se guardan por defecto en `.assistant-lab/manuales-generados/`. Las copias de referencia anteriores están en el [índice histórico](historicos/README.md).

## 5. Estrategia SEO, URLs Amigables y Control de Caché
* **Slugs de Perfil (`/perfil/:slug`) y Posgrados (`/posgrados/:slug`):** URLs semánticas con compatibilidad hacia atrás por `registration_code` o `id` UUID y prevención automática de colisiones de slug al registrar homónimos.
* **Meta etiquetas dinámicas y JSON-LD:** Títulos semánticos por página y metadatos estructurados para perfiles y posgrados.
* **Control de Caché:** Cabeceras `Cache-Control: no-cache, must-revalidate` en Nginx para `.html`, `.js` y `.css`, `no-store` en rutas de API y documentos de Banner Studio, y versionado por query string (`?v=20261201_*`) en las vistas HTML.
