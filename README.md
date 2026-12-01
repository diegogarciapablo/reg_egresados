# Red Alumni y Registro de Graduados — Ingeniería Informática UAJMS

Plataforma web oficial de la **Carrera de Ingeniería Informática (UAJMS, Sede Yacuiba)** construida con **Node.js 20+ / Express / PostgreSQL 16 / Nginx / Vanilla JS (ES6+)** bajo arquitectura hexagonal (dominio / aplicación / adaptadores).

## Módulos Principales

- **Portada Institucional y Banner Studio (`/` y `Gestión ▾ ➔ Portada (Banner Studio)`):** Portada cinematográfica principal con carrusel responsivo de 6 banners institucionales (18 variantes WebP), navbar compartido en todo el sitio y editor visual exclusivo para administradores con persistencia en PostgreSQL (`015_banner_studio.sql`).
- **Directorio de Graduados (`/directorio` y `/perfil/:slug`):** Grilla centrada de 3 columnas (9 perfiles por página), búsqueda combinada por nombre/apellido, cargo, tecnologías y promoción, ficha pública con insignias de verificación/docente y exportación de CV en PDF de 2 columnas.
- **Catálogo de Posgrados (`/posgrados` y `/posgrados/:slug`):** Diplomados, maestrías y cursos en grilla de 3 columnas con galería por categorías, WhatsApp directo, pre-registro externo y difusión masiva por correo/notificaciones.
- **Comunidad Alumni & Voz del Egresado (`/comunidad`):** Propuestas comunitarias con votación semanal, foro de ayuda técnica permanente (Q&A con respuestas aceptadas), buzón y pulso de la carrera (1–5 estrellas), radiografía laboral agregada con privacidad k-anonimato (≥ 5 perfiles) y bandeja de triaje administrativo.
- **Mi Ficha Profesional (`/fichapersonal`) y Cartas de Presentación (`/cartas.html`):** Formularios guiados por asistente multipaso (`wizard-stepper.js`), carga encuadrada de fotografía, certificados digitales y flujo circular de moderación.
- **Panel de Gestión y Auditoría (`/admin.html`):** Moderación de fichas, usuarios y roles, catálogos globales, posgrados, Banner Studio y bitácora `audit_logs`.

## 1. Requisitos Previos

- Node.js 20+ y npm (para ejecución local sin Docker) o Docker + Docker Compose Plugin.
- PostgreSQL 16 (incluido en `docker-compose.yml` y `docker-compose.vps.yml`).

## 2. Configurar Variables de Entorno

```bash
cp .env.example .env
```

Para entorno local con Docker, el `.env` usa por defecto `DB_HOST=db` (o `localhost` si ejecutas Node fuera de Docker), `DB_PORT=5432`, `DB_USER=admin`, `DB_NAME=egresados_db`.

## 3. Instalación y Ejecución Local (sin Docker)

```bash
npm install
npm run migrate
npm run dev
```

Verifica salud de la API:

```bash
curl http://localhost:3000/api/health
# {"status":"ok"}
```

## 4. Estructura del Proyecto

```text
backend/
  src/
    domain/        <- entidades y reglas de negocio puras (sin Express ni pg)
    application/   <- casos de uso (auth, graduate, postgraduate, community, banner, admin)
    adapters/
      http/        <- rutas, controladores, middlewares (Express + Zod + rate-limit)
      persistence/ <- repositorios PostgreSQL (pg) y almacenamiento multimedia
    config/        <- env y conexión a base de datos
    shared/        <- errores, validaciones, SMTP y utilidades
  migrations/      <- 15 migraciones SQL versionadas (001 a 015_banner_studio.sql)
  multimedia/      <- fotos, certificados, posgrados y banners (volumen persistente)
  scripts/         <- migrate.js, start.js y semillas opcionales de desarrollo
frontend/          <- portada.html, index.html, vistas MPA, css/, js/ y banner-studio/
documentacion/     <- documentación técnica oficial, arquitectura, modelo E-R, manual e historiales
pruebas_desarrollo/<- auditorías SAST y pruebas unitarias de Banner Studio
```

## 5. Despliegue con Docker

Configura el `.env` del destino y confirma la base PostgreSQL y el montaje persistente de multimedia (`./backend/multimedia`). El comando `npm run migrate` aplica las migraciones pendientes, incluidas `013_postgraduate_programs_and_slugs.sql`, `014_community_and_voice.sql` y `015_banner_studio.sql`.

**Equipo local (`http://localhost:8080`)**

```bash
docker compose up -d --wait db
docker compose build backend frontend
docker compose run --rm --no-deps backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
docker compose run --rm --no-deps backend npm run migrate
docker compose up -d
```

**Servidor VPS (`docker-compose.vps.yml`)**

```bash
docker compose -f docker-compose.vps.yml up -d --wait egresados2-db
docker compose -f docker-compose.vps.yml build egresados2-backend egresados2-frontend
docker compose -f docker-compose.vps.yml run --rm --no-deps egresados2-backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
docker compose -f docker-compose.vps.yml run --rm --no-deps egresados2-backend npm run migrate
docker compose -f docker-compose.vps.yml up -d
```

Si falla la comprobación de escritura, revisa los permisos del montaje `./backend/multimedia` para el usuario del contenedor antes de continuar. Tras arrancar, verifica la portada institucional en `/` y accede a **`Gestión ▾ ➔ Portada (Banner Studio)`** con una cuenta administradora.

## 6. Documentación y Pruebas

- **Centro Oficial de Documentación:** [`documentacion/README.md`](./documentacion/README.md)
- **Arquitectura y Despliegue:** [`documentacion/ARQUITECTURA_TECNOLOGIAS_Y_DESPLIEGUE.md`](./documentacion/ARQUITECTURA_TECNOLOGIAS_Y_DESPLIEGUE.md)
- **Modelo de Datos y API REST:** [`documentacion/MODELO_DATOS_Y_API.md`](./documentacion/MODELO_DATOS_Y_API.md)
- **Manual de Usuario:** [`documentacion/MANUAL_DE_USUARIO.md`](./documentacion/MANUAL_DE_USUARIO.md)
- **Pruebas unitarias de Banner Studio:** `node --test pruebas_desarrollo/banner-studio/validation.test.mjs`
- **Auditoría de seguridad SAST:** `npm run audit:all`
