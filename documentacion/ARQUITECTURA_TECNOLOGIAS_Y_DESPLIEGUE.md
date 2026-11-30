# Arquitectura del Sistema, Tecnologías, Estructura y Guía de Despliegue

**Plataforma Oficial: Red Alumni y Directorio de Graduados**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

## 1. Arquitectura y Stack Tecnológico

El proyecto está diseñado bajo una arquitectura limpia y desacoplada (Clean Architecture / Puertos y Adaptadores), priorizando la seguridad, el rendimiento ligero y la mantenibilidad a largo plazo sin dependencias pesadas en el cliente.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          NAVEGADOR / CLIENTE                           │
│  Vanilla JavaScript (ES6+), CSS3 Institucional, HTML5 Semántico, SVG   │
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
* **Framework Web:** Express.js 4.x.
* **Base de Datos Relacional:** PostgreSQL 16 (contenedor Alpine optimizado).
* **Controlador de Base de Datos:** `pg` (node-postgres) con pooling de conexiones y transacciones atómicas (`withTransaction`).
* **Validación de Datos:** Zod (esquemas estrictos en entrada con detección detallada y amigable de errores en español y soporte de URLs HTTP sin SSL).
* **Seguridad y Criptografía:**
  * `bcryptjs`: Hashing unidireccional de contraseñas con salt configurable.
  * `helmet`: Configuración de cabeceras de seguridad HTTP (HSTS, No-Sniff, XSS Protection, Frameguard).
  * `cookie-session`: Manejo de sesiones firmado con cookies HTTP-only, `sameSite: "lax"` y flags seguras.
  * `express-rate-limit`: Protección contra ataques de fuerza bruta en endpoints de login, registro y restablecimiento de contraseña.
* **Carga de Archivos (Multimedia):** Multer con filtros estrictos de tipo MIME (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) y almacenamiento estructurado en disco local persistente.
* **Servicio de Correo (SMTP):** Nodemailer con soporte dinámico para Gmail (contraseñas de aplicación) o servidores de correo institucionales UAJMS.
* **Auditoría:** Módulo interno de registro de auditoría (`audit_logs`) que almacena acciones críticas (cambios de estado, moderación, inicios de sesión, borrado de archivos) con IP y usuario.

### 1.2. Frontend (Cliente Web)
* **Tecnología Base:** Vanilla JavaScript modular (ES6+), sin frameworks pesados (React, Angular o Vue) para garantizar velocidad máxima de carga y cero dependencias de compilación en el cliente.
* **Estilos:** CSS3 nativo con variables personalizadas adaptadas a la paleta institucional de la UAJMS:
  * Carmesí Universitario: `#7A1F2B` / `#C8102E`
  * Azul Marino Institucional: `#14213D` / `#003366`
  * Arena / Gris Claro: `#E7E3DC` / `#D6D0C7` / `#F8F9FA`
  * Tarjetas interactivas con estilo Framer/Glassmorphism y microinteracciones fluidas.
* **Servidor Web:** Nginx Alpine optimizado para servir estáticos con compresión Gzip, cabeceras de no-caché en archivos JS/CSS y manejo de rutas HTML5.
* **Generación de Documentos:** Motor propio de renderizado para exportación de Currículum Vitae ejecutivo moderno de 2 columnas en formato imprimible y PDF (`cv-exporter.js`).

### 1.3. Diagrama de Capas de Clean Architecture (Puertos y Adaptadores)

```mermaid
flowchart TB
  subgraph Cliente["Frontend (frontend/) — MPA Modular"]
    HTML["Vistas HTML5 + CSS3 (frontend/css/)\n(index, perfil, dashboard, cartas, admin)"]
    ViewCtrl["Controladores de Vista\n(directory.js, dashboard.js, cartas.js, admin.js)"]
    UIHelper["Capa de Presentación Segura\n(ui.js: el(), showAlert(), renderTopbar())"]
    ApiClient["Adaptador HTTP Único\n(api.js: request() + credenciales)"]
  end

  subgraph Entrada["Backend: Adaptadores Primarios (backend/src/adapters/http)"]
    Routes["Rutas Express + Validación Zod\n(authRoutes, publicRoutes, meRoutes, adminRoutes)"]
    Middleware["Middlewares\n(auth, rateLimit, validateBody/Query, errorHandler)"]
    Controllers["Controladores HTTP\n(auth, directory, profile, coverLetter, recommendation, admin)"]
  end

  subgraph Aplicacion["Backend: Capa de Aplicación (backend/src/application)"]
    AuthUC["Autenticación y Notificaciones\n(registerUser, loginUser, emailVerification, notificationService)"]
    CatalogUC["Catálogos y Habilidades\n(getCatalogs)"]
    GradUC["Graduados, Fotos y Certificados\n(getDirectory, getPublicProfile, updateProfile, updateLists)"]
    LetterUC["Cartas y Recomendaciones\n(manageCoverLetters, manageRecommendations)"]
    AdminUC["Gestión Administrativa y Auditoría\n(adminUseCases, moderationService)"]
  end

  subgraph Dominio["Backend: Capa de Dominio (backend/src/domain)"]
    Entities["Entidades y Reglas de Negocio\n(User, Graduate, CoverLetter, Recommendation, adminEntitySchemas)"]
    Ports["Puertos / Contratos (Interfaces)\n(UserRepository, GraduateRepository, CatalogRepository,\nCoverLetterRepository, RecommendationRepository,\nAdminEntityRepository, PhotoStore, CertificateStore)"]
  end

  subgraph Salida["Backend: Adaptadores Secundarios (backend/src/adapters/persistence)"]
    PgRepos["Repositorios PostgreSQL (pg)\n(PgUser, PgGraduate, PgCatalog, PgCoverLetter, PgRecommendation, PgAdminEntity, PgAuditLog)"]
    FSStore["Almacenamiento en Disco (backend/multimedia/)\n(ProfilePhotoStore, CertificateFileStore)"]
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

## 2. Estructura del Proyecto, Separación de Carpetas y Seguridad de Rutas

### 2.1. Árbol de Directorios del Repositorio
```
registro-egresados2/
├── backend/
│   ├── migrations/            # 12 migraciones SQL secuenciales (001_... a 012_...)
│   ├── multimedia/            # Almacenamiento persistente de fotos y certificados (volumen Docker)
│   ├── scripts/               # Scripts operativos (migrate.js, seed.js, start.js)
│   ├── seeds/                 # Datos semilla JSON
│   ├── src/                   # Código fuente (Arquitectura Limpia / Hexagonal)
│   │   ├── adapters/          # Adaptadores HTTP (controllers, routes) y Persistencia (postgres, filesystem)
│   │   ├── application/       # Casos de uso de negocio (auth, graduate, admin, notification)
│   │   ├── config/            # Base de datos y variables de entorno
│   │   ├── domain/            # Entidades y reglas del dominio
│   │   └── shared/            # Validadores Zod, servicio SMTP, auditoría
│   ├── Dockerfile             # Imagen Docker de Node.js
│   └── package.json           # Dependencias del backend
├── frontend/
│   ├── assets/                # Imágenes institucionales (logos, escudo oficial)
│   ├── css/                   # Hojas de estilo organizadas en carpeta dedicada
│   │   ├── styles.css         # Estilos globales y paleta UAJMS (Framer/Glassmorphism)
│   │   └── cartas.css         # Estilos específicos del editor y visor de cartas de presentación
│   ├── js/                    # Módulos JavaScript Vanilla (api.js, ui.js, dashboard.js, etc.)
│   ├── admin.html             # Panel de administración y moderación
│   ├── cartas.html            # Gestión de cartas de presentación
│   ├── dashboard.html         # Edición de ficha personal del graduado
│   ├── index.html             # Directorio público y catálogo de graduados
│   ├── login.html             # Inicio de sesión
│   ├── perfil.html            # Visualización de ficha individual pública
│   ├── portal-alumni.html     # Landing page de bienvenida
│   ├── recuperar-password.html# Solicitud de restablecimiento de contraseña
│   ├── registro.html          # Registro de nuevos graduados
│   ├── restablecer-password.html # Restablecimiento con token seguro
│   ├── verificar-correo.html  # Confirmación de correo electrónico
│   ├── styles.css             # Archivo de compatibilidad y respaldo en raíz
│   ├── nginx.conf             # Servidor web Nginx y proxy reverso
│   └── Dockerfile             # Imagen Docker de Nginx Alpine
├── documentacion/             # Documentación oficial integral y única del proyecto
├── pruebas_desarrollo/        # Scripts y reportes de auditoría de seguridad SAST
├── docker-compose.yml         # Orquestación para desarrollo local
├── docker-compose.vps.yml     # Orquestación para producción en VPS
├── README.md                  # Portada del repositorio
└── .env.vps.example           # Plantilla de variables de entorno para producción
```

### 2.2. Reglas de Seguridad y No Ruptura de Rutas (¿Qué NO mover?)
Para garantizar que **no se rompa ningún acceso, link, mención ni importación** en producción:
1. **Puntos de Entrada HTML en la Raíz de `frontend/`:**
   - En Nginx (`frontend/nginx.conf`), el servidor web tiene configurado `root /usr/share/nginx/html;` y `try_files $uri $uri/ /index.html;`.
   - Las solicitudes a `/dashboard.html`, `/admin.html` o `/login.html` se resuelven en la raíz.
   - **Enlaces de Correo Electrónico:** El backend genera enlaces absolutos que se envían por correo electrónico a los usuarios:
     - `${FRONTEND_URL}/verificar-correo.html?token=...`
     - `${FRONTEND_URL}/restablecer-password.html?token=...`
     Si se reubican estos archivos en subcarpetas, los enlaces previamente enviados fallarán con error 404.
   - **Redirecciones en JavaScript:** Las llamadas `window.location.href = "/dashboard.html"` o `"/index.html"` dependen de esta estructura.
2. **Importaciones ESM en Backend:**
   - Al usar `"type": "module"`, todas las importaciones entre capas (`application`, `adapters`, `domain`) usan rutas relativas explícitas con extensión `.js`.
3. **Aislamiento de Entorno de Pruebas (`pruebas_desarrollo/`):**
   - Los scripts y reportes de auditoría no forman parte del build de producción ni de la imagen Docker.

---

## 3. Variables de Entorno (`.env`)

El sistema se parametriza de forma dinámica mediante variables de entorno tanto en desarrollo local como en el VPS de producción:

```ini
# ===================================================================
# CONFIGURACIÓN DEL ENTORNO
# ===================================================================
NODE_ENV=production
PORT=3000

# Puertos expuestos en el servidor host
FRONTEND_PORT=8084
BACKEND_PORT=3004

# ===================================================================
# BASE DE DATOS INTERNA (PostgreSQL)
# ===================================================================
DB_HOST=egresados2-db
DB_PORT=5432
DB_USER=egresados_user
DB_PASSWORD=TuPasswordSeguro_2026!
DB_NAME=egresados_db

# ===================================================================
# SEGURIDAD Y DOMINIOS (CORS & SESIONES)
# ===================================================================
SESSION_SECRET=genera-un-hash-largo-aleatorio-de-64-caracteres
FRONTEND_URL=https://alumniinformaticayacuiba.duckdns.org
CORS_ORIGIN=https://alumniinformaticayacuiba.duckdns.org
COOKIE_SECURE=false # O true si el SSL se termina directamente en el backend

# ===================================================================
# SERVICIO DE CORREO ELECTRÓNICO (SMTP)
# ===================================================================
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=tucorreo@gmail.com
SMTP_PASS=tuclaveapp16letras
SMTP_FROM="Alumni Informática Yacuiba <tucorreo@gmail.com>"
```

---

## 4. Guía de Despliegue en Servidor VPS

### 4.1. Prerrequisitos en el VPS
* Sistema Operativo: Ubuntu 22.04 / 24.04 LTS o Debian 12.
* Paquetes indispensables: Docker, Docker Compose Plugin, Git, Curl.
* Dominio apuntado: Dominio propio o DuckDNS configurado hacia la IP pública del servidor.

### 4.2. Estructura de Contenedores (`docker-compose.vps.yml`)
El archivo de orquestación en producción define 3 servicios aislados:
1. `egresados2-db`: PostgreSQL 16 con volumen persistente `egresados2_db_data`. No expone el puerto 5432 a internet para máxima seguridad.
2. `egresados2-backend`: Node.js que ejecuta las migraciones (`migrate.js`) y arranca la API. Mapea el volumen de multimedia `./backend/multimedia:/app/multimedia`.
3. `egresados2-frontend`: Nginx que sirve los estáticos y redirige `/api` y `/multimedia` hacia el backend en la red interna de Docker.

### 4.3. Comandos Operativos de Despliegue y Mantenimiento

#### A. Clonar o Actualizar el Repositorio:
```bash
cd /opt/proyecto/reg_egresados
git fetch --all --prune
git pull origin main
```

#### B. Reconstruir Contenedores sin Caché Antigua:
Cuando se suben cambios en JavaScript, CSS o lógica del backend, se debe forzar la reconstrucción limpia:
```bash
# 1. Compilar imágenes descartando capas en caché vieja
sudo docker compose -f docker-compose.vps.yml build --no-cache egresados2-backend egresados2-frontend

# 2. Levantar los contenedores recreándolos limpiamente
sudo docker compose -f docker-compose.vps.yml up -d --force-recreate egresados2-backend egresados2-frontend
```

#### C. Verificar Estado y Diagnóstico de Logs:
```bash
# Ver estado de los contenedores
sudo docker compose -f docker-compose.vps.yml ps

# Monitorear logs del backend en tiempo real
sudo docker compose -f docker-compose.vps.yml logs -f --tail=100 egresados2-backend

# Monitorear logs del frontend
sudo docker compose -f docker-compose.vps.yml logs -f --tail=50 egresados2-frontend
```

#### D. Ejecutar Migraciones Manualmente (si fuera necesario):
```bash
sudo docker compose -f docker-compose.vps.yml exec egresados2-backend node scripts/migrate.js
```

---

## 5. Estrategia de Posicionamiento Web (SEO) y URLs Amigables (Slugs)

Para maximizar la visibilidad de los graduados y de los programas de posgrado en los motores de búsqueda (Google, Bing) y en redes profesionales (LinkedIn, WhatsApp, X):

### 5.1. URLs Amigables con Slugs de Perfil (`/perfil/:slug`)
* **Problema anterior:** Las URLs utilizaban parámetros de consulta (`/perfil.html?codigo=EGR-2026-6703`), difíciles de memorizar y menos eficientes para indexación en Google.
* **Solución Implementada:**
  - Cada graduado cuenta con un `slug` único generado a partir de su nombre (ej: `https://alumniinformaticayacuiba.duckdns.org/perfil/diegogarciapablo`).
  - **Regla en Nginx (`nginx.conf`):**
    ```nginx
    # Soporte para vanity URLs limpias de perfiles de graduados
    location ~* ^/perfil/[a-zA-Z0-9_\-]+/?$ {
        add_header Cache-Control "no-cache, must-revalidate";
        rewrite ^/perfil/.*$ /perfil.html last;
    }
    ```
  - **Compatibilidad hacia atrás:** El frontend y backend soportan tanto el `slug` como el `registrationCode`, garantizando que ningún enlace antiguo se rompa.

### 5.2. Meta Etiquetas Dinámicas y Open Graph (Social Sharing)
* **Títulos Semánticos Enriquecidos:**
  - Perfil: `${Nombre} ${Apellido} — ${Cargo} | Red Alumni UAJMS Yacuiba`.
  - Directorio: `Directorio de Graduados en Informática | Alumni UAJMS Yacuiba`.
  - Posgrados: `Posgrados y Diplomados en Informática | UAJMS Yacuiba`.
* **Open Graph y Twitter Cards:**
  - Etiquetas `og:title`, `og:description`, `og:image` (foto oficial del graduado o banner del posgrado) y `og:url` para que al compartir el enlace por WhatsApp o LinkedIn aparezca una tarjeta interactiva elegante con foto y resumen profesional.

### 5.3. Datos Estructurados Schema.org (JSON-LD)
* **Fichas de Graduados (`Person` Schema):** Inclusión de metadatos JSON-LD con nombre, profesión, alma máter (`Universidad Autónoma Juan Misael Saracho`), habilidades (`knowsAbout`), redes (`sameAs`) e imagen.
* **Cursos de Posgrado (`Course` Schema):** Metadatos con nombre del diplomado, modalidad virtual, institución proveedora y certificación otorgada.

### 5.4. Indexación Controlada: `sitemap.xml` y `robots.txt`
* **`robots.txt`:** Habilita el rastreo de `/`, `/perfil/` y `/posgrados/`, mientras bloquea áreas privadas (`/admin.html`, `/dashboard.html`, `/cartas.html`, `/api/`).
* **`sitemap.xml`:** Generación dinámica de la lista de todos los perfiles de graduados con visibilidad pública y diplomados activos con su fecha de última modificación para indexación inmediata por parte de Googlebot.

---

## 6. Prácticas de Limpieza de Caché del Cliente
Debido a que los navegadores web modernos conservan copias en caché de archivos `.js` y `.css`:
1. Los enlaces a recursos en los archivos `.html` incorporan versionamiento por query string (`?v=20261124_colores`).
2. El servidor Nginx incluye cabeceras `Cache-Control: no-cache, no-store, must-revalidate` para los recursos del directorio `/js/`.
3. En el navegador del usuario se recomienda utilizar **`Ctrl + F5`** o **`Ctrl + Shift + R`** tras cada actualización mayor.
