# Manual de Usuario del Sistema

**Plataforma Oficial: Red Alumni y Directorio de Graduados**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

## Introducción

Este documento sirve como guía oficial de operación para interactuar con la plataforma. Describe los flujos de trabajo, procedimientos paso a paso y mejores prácticas según el rol que desempeñe el usuario:
1. **Visitante o Empresa:** Búsqueda de talento, consulta de perfiles y contacto profesional.
2. **Graduado:** Gestión de ficha personal, currículum, cartas de presentación y publicación.
3. **Administrador:** Moderación de perfiles, gestión de usuarios, catálogos y auditoría del sistema.

---

## 1. Guía para el Visitante / Empresa

Cualquier persona, empresa o reclutador puede acceder libremente al portal sin necesidad de iniciar sesión.

```
┌─────────────────────────────────────────────────────────────┐
│                   DIRECTORIO DE GRADUADOS                   │
├─────────────────────────────────────────────────────────────┤
│ [🔍 Buscar texto]  [Tecnologías ▾]  [Desde ▾]  [Hasta ▾]    │
├─────────────────────────────────────────────────────────────┤
│ ┌───────────────────────┐   ┌─────────────────────────────┐ │
│ │  Foto  Nombre         │   │  Foto  Nombre               │ │
│ │  Cargo actual         │   │  Cargo actual               │ │
│ │  Tecnologías (Chips)  │   │  Tecnologías (Chips)        │ │
│ │  [Ver Ficha Completa] │   │  [Ver Ficha Completa]       │ │
│ └───────────────────────┘   └─────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 1.1. Búsqueda y Filtrado de Profesionales
1. **Acceso al Directorio:** Ingresa a la URL principal de la plataforma (`/` o `/index.html`).
2. **Búsqueda por Texto Libre:** En el campo *"Buscar por texto"*, puedes ingresar:
   - Nombre o apellido del profesional.
   - Cargo actual (ej: *Desarrollador Full Stack*, *Administrador de Redes*, *Docente*).
   - Tecnología específica (ej: *Python*, *React*, *PostgreSQL*, *Docker*).
3. **Filtro Multi-Tecnología:** Abre el desplegable *"Habilidades / Tecnologías"* y selecciona hasta 3 tecnologías combinadas para acotar el perfil deseado.
4. **Filtro por Rango de Año de Graduación:** Selecciona *"Año desde"* y *"Año hasta"* para encontrar graduados de promociones específicas.
5. **Ejecutar Búsqueda:** Haz clic en el botón rojo **"Buscar"**. La lista se actualizará mostrando las fichas coincidentes y la cantidad de resultados.

### 1.2. Visualización de la Ficha Pública y Canales de Contacto
1. En cualquier tarjeta del directorio, haz clic en **"Ver Ficha Completa"** o sobre el nombre del graduado.
2. **Contenido de la Ficha:**
   - **Encabezado:** Fotografía oficial encuadrada, nombre completo, código institucional único (ej: `EGR-2026-6703`), año de graduación e insignia verde si su correo fue validado.
   - **Canales de Contacto Directo:** Enlaces validados a WhatsApp directo, correo electrónico, perfil de LinkedIn, GitHub o portafolio web.
   - **Habilidades Clasificadas:** Tecnologías organizadas por áreas de especialidad (Frontend, Backend, DevOps, Datos, etc.) y habilidades blandas (Liderazgo, Trabajo en equipo).
   - **Experiencia Laboral y Académica:** Trayectoria profesional con fechas y descripción de responsabilidades.
   - **Proyectos Destacados:** Lista de proyectos con enlaces a demos web y repositorios de código.
   - **Formación y Certificaciones:** Grados académicos y certificados con opción de ver el documento digital adjunto en PDF o imagen.
3. **Dejar un Comentario / Recomendación:**
   - Al final de la ficha, cualquier colega o empleador puede redactar un comentario de recomendación.
   - Dicho comentario pasará a revisión de moderación antes de hacerse visible públicamente.

---

## 2. Guía para el Graduado

El graduado es el protagonista de la plataforma: puede administrar su identidad digital, postular a oportunidades y generar documentación formal.

### 2.1. Registro y Verificación de Cuenta
1. **Crear Cuenta:** Haz clic en **"Registrarse"** en la barra superior (`/registro.html`).
2. **Completar Formulario:**
   - Nombres y Apellidos completos.
   - Correo electrónico válido (se usará para notificaciones y recuperación).
   - Contraseña segura (mínimo 8 caracteres).
   - Año de egreso / graduación.
   - Aceptación de los Términos y Condiciones del portal Alumni.
3. **Verificación de Correo Electrónico:**
   - El sistema enviará un enlace de verificación a tu casilla de correo.
   - Al hacer clic en el enlace, tu cuenta recibirá la **Insignia Verde de Verificación Institucional**, aumentando tu nivel de confianza ante empresas y colegas.

### 2.2. Gestión de "Mi Ficha" (`/dashboard.html`)

Al ingresar con tu cuenta, accede a **"Mi ficha"** desde el menú superior.

#### A. Foto de Perfil y Encuadre Inteligente:
* Haz clic en **"Subir foto de perfil"** y selecciona una imagen (JPEG, PNG o WebP, máx. 5 MB).
* Se abrirá el modal de encuadre donde puedes centrar tu rostro y ajustar el zoom.
* Guarda los cambios. Tu foto se actualizará inmediatamente.

#### B. Información General y Canales de Contacto:
* Ingresa tu cargo profesional actual y un resumen profesional descriptivo.
* Registra tu número de WhatsApp/Teléfono (opcional) y correo de contacto.
* **Redes Dinámicas:** Haz clic en *"Agregar enlace profesional"* para añadir enlaces a tu LinkedIn, GitHub, Portafolio, GitLab, etc.
* Guarda los cambios haciendo clic en **"Guardar información general"**.

#### C. Habilidades Técnicas, Personales e Idiomas:
* Selecciona las etiquetas de tecnologías que dominas haciendo clic sobre ellas.
* Selecciona tus habilidades personales (soft skills).
* En la sección de Idiomas, añade los idiomas que conoces con su nivel de suficiencia (Básico, Intermedio, Avanzado, Nativo).
* Guarda cada sección con su respectivo botón.

#### D. Experiencias Laborales y Académicas:
* Haz clic en *"Añadir experiencia"* en la categoría que corresponda (Laboral, Académica o Pre-egreso/Pasantías).
* Indica el cargo, la empresa u organización, y el periodo.
* Puedes elegir el formato de fecha (Día/Mes/Año o Mes/Año). Si aún trabajas allí, deja vacía la fecha de fin.
* Guarda con **"Guardar experiencias"**.

#### E. Proyectos Realizados (Admite URLs sin Certificación SSL):
* Haz clic en *"Añadir proyecto"*.
* Escribe el título, descripción y enlaces.
* **Importante:** La plataforma admite enlaces web estándar con `https://`, con `http://` sin certificado SSL (servidores propios o locales), direcciones IP con puertos (`http://192.168.1.10:8080`) o nombres directos (`github.com/miusuario/miproyecto`).
* Si ingresas un dato inválido, el sistema te mostrará un **Toast en rojo** señalando el campo exacto para que lo corrijas al instante.

#### F. Formación Académica y Certificaciones Digitales:
* Selecciona el nivel (Licenciatura, Maestría, Diplomado, Cursos/Certificaciones).
* Ingresa el título y la institución emisora.
* **Fecha opcional:** Si no indicas fecha de emisión, el sistema colocará automáticamente la etiqueta **(En curso)** en tu perfil público.
* **Adjuntar Archivo Digital:** Puedes subir tu certificado o título en PDF o imagen para que las empresas puedan verificar su autenticidad.

### 2.3. Publicación de la Ficha en el Directorio
Para que tu ficha aparezca en el directorio público:
1. Asegúrate de haber completado tus datos esenciales.
2. En la parte superior de tu ficha o en el botón flotante inferior, haz clic en **"Guardar toda la ficha"**.
3. Selecciona la opción **"Guardar y solicitar revisión para publicar"**.
4. El administrador de la carrera recibirá una notificación interna y por correo electrónico para validar tu ficha. En cuanto la apruebe, se publicará de inmediato en el directorio oficial.

### 2.4. Generación y Exportación de Currículum Vitae (CV en PDF)
1. En tu ficha o perfil público, haz clic en el botón **"Exportar CV / Imprimir"**.
2. Se abrirá una previsualización estructurada en formato moderno de 2 columnas estilo ejecutivo:
   - Columna izquierda: Datos de contacto, habilidades clave, idiomas y formación.
   - Columna derecha: Resumen ejecutivo, experiencia profesional cronológica y proyectos relevantes.
3. Haz clic en **"Imprimir / Guardar como PDF"**. En el diálogo de impresión de tu navegador selecciona *"Guardar como PDF"*.

### 2.5. Redacción de Cartas de Presentación (`/cartas.html`)
1. Accede a **"Cartas de presentación"** en el menú superior.
2. Haz clic en **"Nueva carta"**.
3. Ingresa la empresa destinataria, el puesto al que postulas y el contenido de tu carta formal.
4. El sistema te permite seleccionar qué proyectos y experiencias de tu perfil respaldan esta postulación específica.
5. Puedes previsualizar e imprimir la carta con formato membretado formal.

---

## 3. Guía para el Administrador

Los usuarios con rol `admin` tienen acceso al menú exclusivo **"Gestión"** en la barra superior.

### 3.1. Moderación de Fichas de Graduados
1. Ingresa a **Gestión ➔ Perfiles** (`/admin.html?entity=graduates`).
2. Podrás visualizar todos los perfiles registrados con sus estados:
   - **Draft:** En edición por el egresado (aún no enviada a revisión).
   - **Pending Review:** Solicitud pendiente de aprobación.
   - **Approved:** Ficha aprobada y visible públicamente.
   - **Observed:** Ficha observada con correcciones solicitadas.
3. Haz clic en el perfil para inspeccionarlo en detalle.
4. Puedes **Aprobar** la publicación o **Rechazar/Observar** enviando una retroalimentación al graduado.

### 3.2. Gestión de Usuarios y Roles
1. Ingresa a **Gestión ➔ Usuarios y roles**.
2. Puedes consultar el listado de cuentas, filtrar por rol (`graduate`, `admin`), activar o desactivar usuarios y verificar si su correo ha sido validado.

### 3.3. Administración de Catálogos Globales
Para mantener la consistencia en los filtros del directorio:
* **Habilidades Técnicas:** Alta y edición de tecnologías (ej: Docker, React, Go, Kotlin) asignándoles su categoría o especialidad.
* **Habilidades Personales:** Gestión de aptitudes interpersonales (ej: Comunicación efectiva, Metodologías Ágiles).
* **Idiomas:** Gestión de la lista de lenguajes disponibles.

### 3.4. Registro de Auditoría (`audit_logs`)
1. Ingresa a **Gestión ➔ Registro de Auditoría**.
2. Consulta la bitácora cronológica con cada evento relevante:
   - Fecha y hora exacta.
   - Usuario que realizó la acción.
   - Dirección IP de origen.
   - Acción ejecutada y datos modificados.

### 3.5. Moderación de Comentarios y Recomendaciones
1. Ingresa a **Gestión ➔ Comentarios**.
2. Revisa los comentarios redactados por visitantes en las fichas de los graduados.
3. Aprueba los comentarios legítimos para que aparezcan en el perfil o descártalos en caso de spam o lenguaje inapropiado.
