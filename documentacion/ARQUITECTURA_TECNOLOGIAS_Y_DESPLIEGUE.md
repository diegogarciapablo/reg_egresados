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
│  │   Puerto expuesto: 8084   │      │   Puerto interno: 3004        │  │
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
  * Carrusel público responsivo con 6 banners institucionales (18 variantes WebP para desktop, tablet y móvil).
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

## 2. Estructura del Proyecto, Rutas Limpias y Seguridad

### 2.1. Árbol de Directorios del Repositorio
```
registro-egresados2/
├── backend/
│   ├── migrations/                # 15 migraciones SQL secuenciales (001_... a 015_banner_studio.sql)
│   ├── multimedia/                # Volumen persistente: photos/, certificates/, posgrados/, banners/
│   ├── scripts/                   # migrate.js, start.js y scripts seed opcionales de desarrollo
│   └── src/                       # Arquitectura Hexagonal (adapters, application, config, domain, shared)
├── frontend/
│   ├── assets/                    # Escudo oficial UAJMS y logotipo de Ingeniería Informática
│   ├── banner-studio/             # Módulo de portada cinematográfica, editor visual, assets WebP y vtracer WASM
│   ├── css/
│   │   ├── styles.css             # Sistema de diseño institucional UAJMS, topbar, grillas y wizards
│   │   ├── cartas.css             # Estilos del editor y visor de cartas de presentación
│   │   └── comunidad.css          # Estilos del módulo Comunidad Alumni & Voz del Egresado
│   ├── js/                        # Módulos ES/Vanilla (api, ui, wizard-stepper, directory, dashboard, posgrados, comunidad, admin, etc.)
│   ├── portada.html               # Página principal (/) con navbar compartido y carrusel de banners
│   ├── index.html                 # Directorio público de graduados (/directorio)
│   ├── perfil.html                # Ficha pública individual (/perfil/:slug)
│   ├── dashboard.html             # Mi Ficha Profesional multipaso (/fichapersonal)
│   ├── posgrados.html             # Catálogo de posgrados (/posgrados)
│   ├── posgrado-detalle.html      # Detalle de programa (/posgrados/:slug)
│   ├── comunidad.html             # Comunidad Alumni, propuestas, foro técnico y radiografía (/comunidad)
│   ├── cartas.html                # Cartas de presentación
│   ├── admin.html                 # Panel de Gestión + Banner Studio embebido
│   ├── login.html / registro.html / recuperar-password.html / restablecer-password.html / verificar-correo.html
│   ├── nginx.conf                 # Rutas limpias, proxy /api/ y CSP aislada para Banner Studio
│   └── Dockerfile                 # Imagen Docker Nginx Alpine
├── documentacion/                 # Documentación oficial única del proyecto
├── pruebas_desarrollo/            # Suites de auditoría SAST y pruebas unitarias de Banner Studio
├── Dockerfile                     # Imagen Docker del backend Node.js
├── docker-compose.yml             # Orquestación local (PostgreSQL 16 + pgAdmin + Backend + Frontend)
├── docker-compose.vps.yml         # Orquestación producción VPS (límites de memoria y red aislada)
├── package.json                   # Scripts operativos y dependencias
└── README.md                      # Guía rápida de instalación y despliegue
```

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
3. **Semillas aisladas de producción:** Las migraciones (`001`–`015`) contienen únicamente esquema DDL, catálogos base (`002`, `008`, `012`) y los 6 banners institucionales empaquetados (`015`). Ningún script `seed*.js` de datos de prueba comunitarios se ejecuta automáticamente en `npm run migrate` ni en `npm start`.

---

## 3. Variables de Entorno (`.env`)

```ini
NODE_ENV=production
PORT=3000

# Puertos expuestos en el servidor host
FRONTEND_PORT=8084
BACKEND_PORT=3004

# Base de datos interna (PostgreSQL)
DB_HOST=egresados2-db
DB_PORT=5432
DB_USER=egresados_user
DB_PASSWORD=TuPasswordSeguro_2026!
DB_NAME=egresados_db

# Seguridad y dominios
SESSION_SECRET=genera-un-hash-largo-aleatorio-de-64-caracteres
FRONTEND_URL=https://alumniinformaticayacuiba.duckdns.org
CORS_ORIGIN=https://alumniinformaticayacuiba.duckdns.org
COOKIE_SECURE=false

# Servicio de correo electrónico (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=tucorreo@gmail.com
SMTP_PASS=tuclaveapp16letras
SMTP_FROM="Alumni Informática Yacuiba <tucorreo@gmail.com>"
```

---

## 4. Guía de Despliegue Local y en Servidor VPS

### 4.1. Equipo Local (`docker-compose.yml`)
```bash
docker compose up -d --wait db
docker compose build backend frontend
docker compose run --rm --no-deps backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
docker compose run --rm --no-deps backend npm run migrate
docker compose up -d
```

### 4.2. Servidor VPS (`docker-compose.vps.yml`)
```bash
# 1. Actualizar código desde main
cd /opt/proyecto/reg_egresados
git fetch --all --prune
git pull origin main

# 2. Asegurar BD lista y compilar imágenes
sudo docker compose -f docker-compose.vps.yml up -d --wait egresados2-db
sudo docker compose -f docker-compose.vps.yml build egresados2-backend egresados2-frontend

# 3. Verificar permisos de escritura en multimedia de Banner Studio y aplicar migraciones pendientes (hasta 015)
sudo docker compose -f docker-compose.vps.yml run --rm --no-deps egresados2-backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
sudo docker compose -f docker-compose.vps.yml run --rm --no-deps egresados2-backend npm run migrate

# 4. Recrear/reiniciar servicios
sudo docker compose -f docker-compose.vps.yml up -d --force-recreate egresados2-backend egresados2-frontend
```

### 4.3. Diagnóstico y Pruebas Automatizadas
```bash
# Estado y logs en VPS
sudo docker compose -f docker-compose.vps.yml ps
sudo docker compose -f docker-compose.vps.yml logs -f --tail=100 egresados2-backend
sudo docker compose -f docker-compose.vps.yml logs -f --tail=50 egresados2-frontend

# Pruebas unitarias de contratos y validación raster de Banner Studio
node --test pruebas_desarrollo/banner-studio/validation.test.mjs

# Suite de auditoría SAST y cabeceras
npm run audit:all
```

---

## 5. Estrategia SEO, URLs Amigables y Control de Caché
* **Slugs de Perfil (`/perfil/:slug`) y Posgrados (`/posgrados/:slug`):** URLs semánticas con compatibilidad hacia atrás por `registration_code` o `id` UUID y prevención automática de colisiones de slug al registrar homónimos.
* **Meta etiquetas dinámicas y JSON-LD:** Títulos semánticos por página y metadatos estructurados para perfiles y posgrados.
* **Control de Caché:** Cabeceras `Cache-Control: no-cache, must-revalidate` en Nginx para `.html`, `.js` y `.css`, `no-store` en rutas de API y documentos de Banner Studio, y versionado por query string (`?v=20261201_*`) en las vistas HTML.
