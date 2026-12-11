# Red Alumni y Registro de Graduados — Ingeniería Informática UAJMS

Plataforma web oficial de la **Carrera de Ingeniería Informática (UAJMS, Sede Yacuiba)** construida con **Node.js 24 LTS / Express / PostgreSQL 16 / Nginx / Vanilla JS (ES6+)** bajo arquitectura hexagonal (dominio / aplicación / adaptadores).

## Módulos Principales

- **Portada Institucional y Banner Studio (`/` y `Gestión ▾ ➔ Portada (Banner Studio)`):** Carrusel responsivo de siete banners (los seis originales más el de Certificados digitales con su fotografía institucional en variantes escritorio, tablet y móvil) con enlace a la consulta pública. El editor administra borradores, recursos y publicaciones en PostgreSQL.
- **Certificate Studio Pro (`Gestión ▾ ➔ Certificados`):** Diseño de plantillas, importación CSV y Excel, emisión PDF individual o en cola y verificación pública por QR o código UAJ en `/verificar-certificado`.
- **Directorio de Graduados (`/directorio` y `/perfil/:slug`):** Grilla centrada de 3 columnas (9 perfiles por página), búsqueda combinada por nombre/apellido, cargo, tecnologías y promoción, ficha pública con insignias de verificación/docente y exportación de CV en PDF de 2 columnas.
- **Catálogo de Posgrados (`/posgrados` y `/posgrados/:slug`):** Diplomados, maestrías y cursos en grilla de 3 columnas con galería por categorías, WhatsApp directo, pre-registro externo y difusión masiva por correo/notificaciones.
- **Comunidad Alumni & Voz del Egresado (`/comunidad`):** Propuestas comunitarias con votación semanal, foro de ayuda técnica permanente (Q&A con respuestas aceptadas), buzón y pulso de la carrera (1–5 estrellas), radiografía laboral agregada con privacidad k-anonimato (≥ 5 perfiles) y bandeja de triaje administrativo.
- **Mi Ficha Profesional (`/fichapersonal`) y Cartas de Presentación (`/cartas.html`):** Formularios guiados por asistente multipaso (`wizard-stepper.js`), carga encuadrada de fotografía, certificados digitales y flujo circular de moderación.
- **Panel de Gestión y Auditoría (`/admin.html`):** Moderación de fichas, usuarios y roles, catálogos globales, posgrados, Banner Studio y bitácora `audit_logs`.

## 1. Requisitos Previos

- Node.js 24 LTS y npm (para ejecución local sin Docker) o Docker + Docker Compose Plugin.
- PostgreSQL 16 (incluido en `docker-compose.yml` y `docker-compose.vps.yml`).

## 2. Configurar Variables de Entorno

```bash
cp .env.example .env
```

Configura contraseñas distintas en DB_PASSWORD (propietario de las migraciones) y DB_APP_PASSWORD (rol limitado del backend, mínimo 16 caracteres) y un SESSION_SECRET aleatorio de al menos 32 caracteres. En Docker, PostgreSQL solo se comunica por la red interna. Ajusta FRONTEND_URL si cambias el puerto o dominio. Activa COOKIE_SECURE para una instalación servida por HTTPS. El correo es opcional para desarrollo local y se requiere para verificar correos reales en una instalación institucional.

## 3. Desarrollo del portal sin Docker

Este método ejecuta el portal sin la configuración integrada de Farol. Usa la sección de Docker para instalar todos los componentes.

```bash
npm ci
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
  migrations/      <- migraciones base, integradas y de laboratorio
  multimedia/      <- fotos, certificados, posgrados y banners (volumen persistente)
  scripts/         <- migrate.js, start.js y semillas opcionales de desarrollo
frontend/          <- portada.html, index.html, vistas MPA, css/, js/ y banner-studio/
documentacion/     <- documentación técnica oficial, arquitectura, modelo E-R, manual e historiales
pruebas_desarrollo/<- auditorías SAST y pruebas unitarias de Banner Studio
```

## 5. Despliegue con Docker

Clona el repositorio autorizado y prepara .env como se indica arriba. Los servicios habituales son Nginx en 8080, Express en 3000 (loopback) y PostgreSQL 16 interno. La imagen del backend contiene el catálogo de Farol. Los volúmenes nombrados conservan la base y multimedia entre recreaciones.

### Certificate Studio Pro

- La migración `016` crea plantillas, revisiones, recursos, emisiones y folios. La `017` agrega demostraciones, importaciones, verificación y trabajos en cola. La `018` registra el banner de Certificados digitales y ejecuta `seed_certificate_defaults.js` en la misma transacción que la migración. Reutiliza los logos empaquetados del portal, registra las tres plantillas editables y conserva las revisiones y los banners ya existentes.
- La migración `019` habilita el archivo de recursos, agrega el código UAJ como capa editable en una nueva revisión de los tres diseños iniciales sin ediciones administrativas, depura plantillas y muestras ficticias heredadas y vincula el séptimo banner (`certificados-digitales`) con su fotografía institucional versionada en `frontend/banner-studio/assets/images/banner-07*.webp` (solo si aún conserva el placeholder inicial). Las modificaciones administrativas y las revisiones históricas se conservan. Los recursos archivados se excluyen de la biblioteca y siguen disponibles para las revisiones que los referencian.
- Los diseños iniciales son de demostración. Para una emisión institucional usa una plantilla aprobada por administración. Las demostraciones usan referencias DEMO y se verifican desde el mismo portal público.
- PostgreSQL guarda los logos de Certificate Studio, las revisiones, los PDF y los trabajos de emisión. El catálogo carga los archivos originales de `frontend/assets`; el Dockerfile los incluye tanto para Compose local como para VPS. Banner Studio guarda sus fotografías en el montaje persistente de multimedia.
- Configura `CERTIFICATE_VERIFICATION_URL` con la URL absoluta de `/verificar-certificado` accesible a quienes escanearán el QR. En producción esta variable es obligatoria para emitir. En desarrollo, el valor por defecto se deriva de `FRONTEND_URL`. Conserva la configuración existente de base de datos, sesión y orígenes autorizados.
- La aplicación utiliza PDFKit y QRCode para los certificados, `fflate` para empaquetar el modelo Open XML y `read-excel-file` para importar los participantes. El contenedor instala Poppler y utilidades WebP para rasterizar PDF y convertir imágenes.
- Los campos automáticos de código UAJ y folio se insertan desde Campos en el editor. Los valores proceden de la emisión y no se incluyen en el modelo de participantes. El PDF imprime el código al pie cuando la plantilla carece de una capa de código utilizable.
- El séptimo banner (`certificados-digitales`) incluye sus encuadres definitivos de escritorio, tablet y móvil empaquetados en `frontend/banner-studio/assets/images/` (`banner-07.webp`, `banner-07-tablet.webp`, `banner-07-mobile.webp`), disponibles automáticamente en instalaciones nuevas y editables en cualquier momento desde Banner Studio sin afectar los seis banners originales.

### Instalación desde cero

Con Docker Desktop o Docker Engine en modo de contenedores Linux, verifica `docker compose version`. Clona el repositorio y abre su carpeta. Copia `.env.example` a `.env` con `cp .env.example .env` en Bash o `Copy-Item .env.example .env` en PowerShell. Mantén el mismo nombre de proyecto de Compose durante la instalación y las actualizaciones.

Configura las tres variables obligatorias antes de arrancar:

| Variable | Uso |
|---|---|
| `DB_PASSWORD` | Contraseña del propietario de PostgreSQL. Se usa en la inicialización y el migrador. |
| `DB_APP_PASSWORD` | Contraseña distinta de al menos 16 caracteres para el rol `red_alumni_app`. |
| `SESSION_SECRET` | Secreto aleatorio de al menos 32 caracteres para firmar sesiones. |

`DB_NAME` y `DB_USER` tienen valores iniciales en el ejemplo. `FRONTEND_URL` debe coincidir con el origen que abras en el navegador. Ajusta también `FRONTEND_PORT` si cambias el puerto. `BACKEND_PORT` cambia el puerto de diagnóstico en loopback. Usa `COOKIE_SECURE=true` cuando el portal se sirva por HTTPS. `CERTIFICATE_VERIFICATION_URL` se deriva del origen y debe ser accesible para quienes escaneen los certificados. Las variables `SMTP_*` habilitan correo institucional. Para desarrollo local se pueden dejar vacías. Las variables `PGADMIN_*` se usan con el perfil opcional `tools`. El perfil integrado decide internamente qué activar. Los parámetros experimentales pertenecen a entornos de prueba separados.

```bash
docker compose up -d --wait db
docker compose build backend frontend
docker compose run --rm --no-deps migrate
docker compose up -d --wait
docker compose ps
curl -fsS http://127.0.0.1:3000/api/health
```

En PowerShell usa `curl.exe`. Abre [http://localhost:8080](http://localhost:8080). Para aprovisionar la primera cuenta de Gestión, carga `ADMIN_EMAIL` y `ADMIN_PASSWORD` en el entorno de la terminal de forma privada. La contraseña debe tener al menos 12 caracteres y hasta 72 bytes.

```bash
docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD backend npm run seed:admin
```

El comando conserva cualquier cuenta con el mismo correo. Si ese correo ya pertenece a un graduado, usa otro correo para la cuenta inicial o aplica el flujo autorizado de Gestión. Para detener los servicios y conservar los volúmenes usa `docker compose stop`. Para volver a arrancar usa `docker compose up -d --wait`. Para abrir pgAdmin, configura sus variables, ejecuta `docker compose --profile tools up -d pgadmin` y conecta a `db:5432`.

- Si el backend no alcanza el estado saludable, revisa `docker compose logs backend`, la salida de `migrate` y que el backend tenga la misma `DB_APP_PASSWORD` que se aplicó al migrar.
- Si PostgreSQL ya tiene un volumen, cambiar `DB_PASSWORD` en `.env` no cambia la contraseña almacenada. Usa la credencial del propietario de esa instalación.
- Si Farol devuelve un error de origen, abre el portal desde el origen de `FRONTEND_URL` y verifica el puerto. PostgreSQL se mantiene en la red de Compose.

### Farol integrado

Farol orienta según la pantalla y el rol, abre destinos del portal y consulta en PostgreSQL guías aprobadas para ese ámbito. Conserva el contexto de un número acotado de turnos. Pide aclaraciones cuando necesita saber qué módulo o paso se está consultando y se abstiene ante fechas, requisitos o decisiones sin respaldo. Las 68 guías pendientes quedan fuera del índice. La valoración de las respuestas del servidor registra metadatos del turno, ámbito y valoración. Los contenidos del formulario de Registro que reciben ayuda local permanecen en el navegador.

El perfil integrado orienta a los graduados sobre Mi ficha, experiencia, proyectos, visibilidad, CV y cartas, y dirige a Gestión a Graduados, catálogos, posgrados, Radiografía, Banner Studio y Certificate Studio. Los formularios y editores del portal realizan las escrituras, publicaciones y emisiones con sus propios permisos. Farol puede preparar resultados dentro del ámbito de la sesión. En Gestión puede revisar un CSV y transferir el lote temporal a Certificate Studio para que un administrador revise y confirme la emisión allí. El endpoint MCP exige sesión vigente y contexto firmado y solo publica las herramientas de consulta y preparación autorizadas para esa cuenta. Los escritores de Farol que requieren confirmación, el inicio de workflows con esos escritores, las muestras visuales de laboratorio y Assistant Studio permanecen fuera del perfil integrado. La lectura es manual con una voz española local disponible en el navegador. Se puede detener desde el widget. El texto funciona también sin voz. El perfil integrado prescinde de dictado y de credenciales de IA. La inferencia externa y el reranking externo permanecen desactivados.

### Actualizar una instalación existente

Trabaja primero sobre una copia restaurada de la base y del volumen de multimedia. Respalda ambos, registra las imágenes vigentes y conserva el nombre de proyecto, la configuración y los montajes de la instalación. Si cambias el nombre de proyecto, identifica y restaura sus datos en los volúmenes correspondientes antes de apuntar el frontend. Comprueba las credenciales del propietario y configura la contraseña del rol de aplicación.

Con las imágenes ya construidas y dentro de la ventana de actualización, ejecuta:

```bash
docker compose build backend frontend
docker compose up -d --wait db
docker compose run --rm --no-deps migrate
docker compose up -d --wait
```

El migrador aplica `020_farol_corpus.sql` y `021_farol_actions.sql` después de `001` a `019`. Usa un bloqueo de PostgreSQL, conserva el registro de migraciones aplicadas y permite reejecución. Las migraciones de laboratorio pertenecen a otro perfil. Verifica la salud, el acceso a cuentas existentes y la disponibilidad de multimedia. Quienes tenían sesión previa pueden volver a iniciar sesión para vincular el contexto protegido de Farol. Si hace falta volver a la versión anterior, conserva los volúmenes y concilia cualquier escritura posterior antes de restaurar un respaldo.

**Servidor VPS (`docker-compose.vps.yml`)**

Este Compose documenta el portal sin el perfil integrado de Farol.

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
