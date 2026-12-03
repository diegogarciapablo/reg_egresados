# Red Alumni y Registro de Graduados — Ingeniería Informática UAJMS

Plataforma web oficial de la **Carrera de Ingeniería Informática (UAJMS, Sede Yacuiba)** construida con **Node.js 20+ / Express / PostgreSQL 16 / Nginx / Vanilla JS (ES6+)** bajo arquitectura hexagonal (dominio / aplicación / adaptadores).

## Módulos Principales

- **Portada Institucional y Banner Studio (`/` y `Gestión ▾ ➔ Portada (Banner Studio)`):** Carrusel responsivo de siete banners (los seis originales más el de Certificados digitales con su fotografía institucional en variantes escritorio, tablet y móvil) con enlace a la consulta pública. El editor administra borradores, recursos y publicaciones en PostgreSQL.
- **Certificate Studio Pro (`Gestión ▾ ➔ Certificados`):** Diseño de plantillas, importación CSV y Excel, emisión PDF individual o en cola y verificación pública por QR o código UAJ en `/verificar-certificado`.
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
  migrations/      <- migraciones versionadas (001 a 019)
  multimedia/      <- fotos, certificados, posgrados y banners (volumen persistente)
  scripts/         <- migrate.js, start.js y semillas opcionales de desarrollo
frontend/          <- portada.html, index.html, vistas MPA, css/, js/ y banner-studio/
documentacion/     <- documentación técnica oficial, arquitectura, modelo E-R, manual e historiales
pruebas_desarrollo/<- auditorías SAST y pruebas unitarias de Banner Studio
```

## 5. Despliegue con Docker

Configura el `.env` del destino y confirma la base PostgreSQL y el montaje persistente de multimedia (`./backend/multimedia`). El comando `npm run migrate` aplica las migraciones pendientes, incluidas `013_postgraduate_programs_and_slugs.sql`, `014_community_and_voice.sql` y `015_banner_studio.sql`.

### Certificate Studio Pro

- La migración `016` crea plantillas, revisiones, recursos, emisiones y folios. La `017` agrega demostraciones, importaciones, verificación y trabajos en cola. La `018` registra el banner de Certificados digitales y ejecuta `seed_certificate_defaults.js` en la misma transacción que la migración. Reutiliza los logos empaquetados del portal, registra las tres plantillas editables y conserva las revisiones y los banners ya existentes.
- La migración `019` habilita el archivo de recursos, agrega el código UAJ como capa editable en una nueva revisión de los tres diseños iniciales sin ediciones administrativas, depura plantillas y muestras ficticias heredadas y vincula el séptimo banner (`certificados-digitales`) con su fotografía institucional versionada en `frontend/banner-studio/assets/images/banner-07*.webp` (solo si aún conserva el placeholder inicial). Las modificaciones administrativas y las revisiones históricas se conservan. Los recursos archivados se excluyen de la biblioteca y siguen disponibles para las revisiones que los referencian.
- Los diseños iniciales son de demostración. Para una emisión institucional usa una plantilla aprobada por administración. Las demostraciones usan referencias DEMO y se verifican desde el mismo portal público.
- PostgreSQL guarda los logos de Certificate Studio, las revisiones, los PDF y los trabajos de emisión. El catálogo carga los archivos originales de `frontend/assets`; el Dockerfile los incluye tanto para Compose local como para VPS. Banner Studio guarda sus fotografías en el montaje persistente de multimedia.
- Configura `CERTIFICATE_VERIFICATION_URL` con la URL absoluta de `/verificar-certificado` accesible a quienes escanearán el QR. En producción esta variable es obligatoria para emitir. En desarrollo, el valor por defecto se deriva de `FRONTEND_URL`. Conserva la configuración existente de base de datos, sesión y orígenes autorizados.
- La aplicación utiliza PDFKit y QRCode para los certificados, `fflate` para empaquetar el modelo Open XML y `read-excel-file` para importar los participantes. El contenedor instala Poppler y utilidades WebP para rasterizar PDF y convertir imágenes.
- Los campos automáticos de código UAJ y folio se insertan desde Campos en el editor. Los valores proceden de la emisión y no se incluyen en el modelo de participantes. El PDF imprime el código al pie cuando la plantilla carece de una capa de código utilizable.
- El séptimo banner (`certificados-digitales`) incluye sus encuadres definitivos de escritorio, tablet y móvil empaquetados en `frontend/banner-studio/assets/images/` (`banner-07.webp`, `banner-07-tablet.webp`, `banner-07-mobile.webp`), disponibles automáticamente en instalaciones nuevas y editables en cualquier momento desde Banner Studio sin afectar los seis banners originales.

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
- **Pruebas de certificados:** `npm test` y `node pruebas_desarrollo/certificate-studio/importacion.mjs`. La prueba `revision-final.mjs --bench` utiliza `UAJMS_E2E_URL`, `UAJMS_E2E_EMAIL`, `UAJMS_E2E_PASSWORD` y `UAJMS_E2E_OUTPUT` en la instancia aislada. Descarga y rellena el modelo, importa diez fichas ficticias, emite los tres diseños y mide lotes de 100, 500 y 1.000.
- **Auditoría de seguridad SAST:** `npm run audit:all`
