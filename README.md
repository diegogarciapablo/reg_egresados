# Registro de Egresados - Backend

Backend en Node.js + Express + PostgreSQL, con arquitectura hexagonal
(dominio / aplicacion / adaptadores), siguiendo el documento guia `base.md`.

## 1. Requisitos previos

- Node.js instalado (ya lo tienes).
- Un contenedor de PostgreSQL accesible (por ejemplo, el que ya armaste en
  `docker-infra/postgres`, reutilizable entre proyectos).

## 2. Configurar variables de entorno

Copia `.env.example` a `.env` y ajusta los valores segun tu Postgres:

```bash
cp .env.example .env
```

Como ya tienes un Postgres corriendo en Docker con la base `egresados_db`
creada, usa:

```
DB_HOST=localhost
DB_PORT=5432
DB_USER=admin
DB_PASSWORD=postgres123
DB_NAME=egresados_db
```

## 3. Instalar dependencias

```bash
npm install
```

## 4. Correr las migraciones

Esto crea todas las tablas (usuarios, egresados, tecnologias, proyectos,
experiencias, recomendaciones, cartas de presentacion) y carga el catalogo
inicial de tecnologias/habilidades:

```bash
npm run migrate
```

## 5. Levantar el servidor

```bash
npm run dev
```

Deberia mostrar: `Servidor escuchando en http://localhost:3000`

## 6. Probar que funciona

```bash
curl http://localhost:3000/api/health
```

Deberia responder: `{"status":"ok"}`

## 7. Estructura del proyecto

```
backend/
  src/
    domain/        <- entidades y reglas de negocio puras (sin Express ni pg)
    application/   <- casos de uso (orquestan domain + repositorios)
    adapters/
      http/        <- rutas, controladores, middleware (Express)
      persistence/ <- repositorios concretos con PostgreSQL y archivos
    config/        <- env y conexion a base de datos
    shared/        <- errores y validaciones (zod) compartidas
  migrations/      <- SQL versionado, se aplica con npm run migrate
  scripts/         <- start.js, migrate.js y seed.js
frontend/          <- vistas HTML, estilos en css/ y modulos JS del cliente
documentacion/     <- documentacion tecnica oficial, arquitectura, modelo E-R, manual y despliegue
```

## 8. Despliegue con Docker

Configura el `.env` del destino y confirma la base PostgreSQL y el montaje persistente de multimedia que usará el despliegue.
Para una actualización, realiza los pasos durante la ventana de despliegue antes de habilitar el nuevo backend.
La imagen arranca la API directamente. El paso `npm run migrate` aplica las migraciones pendientes, incluida `015_banner_studio.sql`.
La comprobación con `mkdir` y `test -w` usa el mismo usuario del backend y su montaje persistente.

**Equipo local**

```bash
docker compose up -d --wait db
docker compose build backend frontend
docker compose run --rm --no-deps backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
docker compose run --rm --no-deps backend npm run migrate
docker compose up -d
```

**Servidor VPS**

```bash
docker compose -f docker-compose.vps.yml up -d --wait egresados2-db
docker compose -f docker-compose.vps.yml build egresados2-backend egresados2-frontend
docker compose -f docker-compose.vps.yml run --rm --no-deps egresados2-backend sh -ec 'mkdir -p backend/multimedia/banners && test -w backend/multimedia/banners'
docker compose -f docker-compose.vps.yml run --rm --no-deps egresados2-backend npm run migrate
docker compose -f docker-compose.vps.yml up -d
```

Si falla la comprobación de escritura, revisa los permisos del montaje `./backend/multimedia` para el usuario del contenedor antes de continuar.
Tras arrancar, verifica los seis banners institucionales en la portada de una instalación nueva y abre Banner Studio con una cuenta administradora.

Para ver la guía detallada de despliegue con solución de problemas y comandos de mantenimiento, consulta [**`documentacion/ARQUITECTURA_TECNOLOGIAS_Y_DESPLIEGUE.md`**](./documentacion/ARQUITECTURA_TECNOLOGIAS_Y_DESPLIEGUE.md).

## Notas

- Este backend usa **SQL parametrizado con el driver `pg`**, sin ORM, tal
  como se acordo.
- Para ejecutar las pruebas unitarias de Banner Studio, usa
  `node --test pruebas_desarrollo/banner-studio/validation.test.mjs`.
