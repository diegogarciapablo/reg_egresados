# Manual de Usuario del Sistema

**Plataforma Oficial: Red Alumni, Directorio de Graduados, Posgrados, Comunidad y Banner Studio**  
*Carrera de Ingeniería Informática — Universidad Autónoma Juan Misael Saracho (UAJMS, Yacuiba)*

---

## Introducción

Este documento es la guía oficial de operación de la plataforma. Describe los flujos de trabajo y herramientas disponibles según el rol del usuario:
1. **Visitante o Empresa:** Navegación desde la portada institucional, búsqueda de talento en el directorio, consulta de posgrados y transparencia en comunidad.
2. **Graduado:** Gestión multipaso de la ficha personal, CV en PDF, cartas de presentación y participación activa en Comunidad Alumni.
3. **Administrador:** Moderación de fichas, gestión de usuarios y catálogos, posgrados, triaje de comunidad, **Portada (Banner Studio)** y auditoría (`audit_logs`).

---

## 1. Guía para el Visitante / Empresa

Cualquier visitante, institución o empleador puede recorrer los módulos públicos sin iniciar sesión.

### 1.1. Portada Institucional y Barra de Navegación Compartida (`/`)
1. Al ingresar a la raíz del sistema (`/`), se presenta la **Portada Cinematográfica** con los banners institucionales activos de Ingeniería Informática UAJMS.
2. En la parte superior se muestra la **barra de navegación compartida** presente en todo el sitio, con acceso directo a:
   * **Inicio (`/`):** Portada principal (también accesible haciendo clic en el logotipo institucional).
   * **Directorio (`/directorio`):** Catálogo público de graduados.
   * **Posgrados (`/posgrados`):** Oferta de diplomados, maestrías y cursos.
   * **Comunidad (`/comunidad`):** Propuestas, foro de ayuda técnica y radiografía laboral.
   * **Iniciar sesión / Crear cuenta:** Acceso y registro de graduados.
3. En pantallas medianas y móviles (`≤ 1080px`), la barra se colapsa en un menú hamburguesa accesible.

### 1.2. Directorio de Graduados (`/directorio`)
* Los perfiles aprobados se despliegan en una **grilla centrada de 3 columnas** (9 perfiles por página en escritorio, 2 columnas en tablet y 1 en móvil).
* **Búsqueda avanzada:** Permite buscar por nombre y apellido completos, cargo actual, tecnologías o formación; filtrar hasta por 3 tecnologías combinadas y por rango de año de graduación.
* **Ficha Pública (`/perfil/:slug`):** Muestra fotografía encuadrada, código institucional, año de promoción, insignias de **Correo Verificado** y **Docente**, canales de contacto, habilidades clasificadas por especialidad, experiencia, proyectos, certificados descargables y envío de recomendaciones (sujetas a moderación).

### 1.3. Catálogo de Posgrados (`/posgrados` y `/posgrados/:slug`)
* Presenta los programas en una **grilla centrada de 3 columnas** con filtros por búsqueda, tipo (Diplomado, Maestría, Especialidad, Curso), estado (Abierto, Próximo, En curso, Finalizado) y tecnología.
* En la vista de detalle (`/posgrados/:slug`) se consultan objetivos, carga horaria, créditos, horarios, galería de afiches por categoría, enlace de **WhatsApp** y botón de **pre-registro externo**.

### 1.4. Consulta Pública de Comunidad Alumni (`/comunidad`)
* **Propuestas & Mejoras:** Visualización de iniciativas promovidas para la carrera, conteo de apoyos y respuestas oficiales de la Dirección.
* **Foro de Ayuda Técnica:** Lectura permanente de preguntas y respuestas técnicas entre graduados y docentes, con soluciones verificadas marcadas.
* **Radiografía Laboral:** Indicadores agregados de inserción en TI, tiempos hasta el primer empleo, top roles y tecnologías (protegidos por **k-anonimato ≥ 5 perfiles**).

---

## 2. Guía para el Graduado

### 2.1. Registro Multipaso y Verificación de Cuenta (`/registro.html`)
1. Haz clic en **"Crear cuenta"** en la barra superior y completa el asistente paso a paso (datos personales, credenciales, año de graduación y aceptación de Términos y Condiciones).
2. Confirma tu correo desde el enlace enviado por SMTP para activar la **Insignia Verde de Verificación Institucional**.

### 2.2. Gestión Multipaso de "Mi Ficha" (`/fichapersonal`)
La ficha profesional está organizada en un **asistente guiado por etapas** (`wizard-stepper`) con barra de progreso y navegación libre entre pasos:
1. **Información General, Fotografía, Contacto y Redes:** Foto encuadrada (JPEG/PNG/WebP, máx. 5 MB), cargo actual, año y **mes de colación/egreso** (usado para métricas de inserción), resumen profesional, teléfono opcional, correo y enlaces dinámicos (LinkedIn, GitHub, Portafolio, etc.).
2. **Habilidades Técnicas, Personales e Idiomas:** Selección por chips clasificados e idiomas con nivel de dominio.
3. **Experiencias Laborales y Académicas:** Categoría (Laboral, Académica, Pre-egreso), fechas flexibles (Día/Mes o Mes/Año) y clasificación de **relación con el área de TI** (`Informática/Software`, `Relacionado`, `Otro rubro` con motivo opcional para la radiografía laboral).
4. **Proyectos Realizados:** Soporta URLs `https://`, `http://` sin SSL, IPs locales y dominios directos, con validación instantánea en rojo indicando el campo exacto si hay error.
5. **Formación Académica y Certificaciones:** Niveles académicos, etiqueta automática *(En curso)* si no tiene fecha de emisión y adjunto digital en PDF o imagen.
6. **Revisión y Publicación:** Haz clic en **"Guardar toda la ficha"** y luego en **"Guardar y solicitar revisión para publicar"** para enviar tu perfil a moderación.

### 2.3. Exportación de Currículum Vitae (CV en PDF) y Cartas de Presentación (`/cartas.html`)
* **CV en PDF:** Desde tu ficha o perfil público, pulsa **"Exportar CV / Imprimir"** para generar un currículum ejecutivo de 2 columnas listo para imprimir o guardar como PDF.
* **Cartas de Presentación (`/cartas.html`):** Asistente multipaso para redactar cartas formales vinculando tecnologías y habilidades destacadas de tu perfil, con vista previa e impresión membretada.

### 2.4. Participación en Comunidad Alumni (`/comunidad`)
Para votar propuestas o publicar/responder en el foro técnico se requiere tener sesión iniciada y al menos **40% de perfil completado** (los administradores están exentos):
* **Votar Propuestas:** Puedes registrar 1 apoyo semanal (cada 7 días) por cada propuesta abierta para medir el interés comunitario. Si la Dirección marca una propuesta como **Implementada**, todos los participantes reciben una notificación automática.
* **Foro de Ayuda Técnica (Q&A permanente):** Crea consultas técnicas etiquetadas con tecnologías o responde a otros graduados directamente dentro de la plataforma (sin enlaces externos). El autor de la consulta puede **marcar con un check (✓)** las respuestas que le sirvieron. Todas las publicaciones muestran el nombre del usuario y sus insignias de **Verificado** y **Docente** si corresponde.
* **Buzón & Pulso de la Carrera:** Envía comentarios (identificado o **de forma anónima**) evaluando 5 dimensiones de la carrera de 1 a 5 estrellas (Malla, Docentes, Prácticas, Infraestructura y Trámites), indicando qué mantener y qué mejorar (límite anti-spam de 2 envíos diarios por IP).

---

## 3. Guía para el Administrador

Los usuarios con rol `admin` ven el menú desplegable **`Gestión ▾`** en la barra de navegación superior (incluso desde la portada principal `/`).

### 3.1. Gestión de Portada — Banner Studio (`Gestión ▾ ➔ Portada (Banner Studio)`)
Acceso directo exclusivo para administradores (`/admin.html?entity=banners`):
1. **Listado y Orden de Banners:** Activa/desactiva banners, reordénalos, duplícalos o crea nuevas composiciones (máximo 60).
2. **Editor Visual de Capas y Encuadre:** Edita textos, botones de acción (internos o HTTPS externos), opacidad/extensión de overlay, capas gráficas, punto focal por dispositivo (desktop/tablet/móvil) y previsualización aislada.
3. **Borradores vs. Publicado:** Puedes guardar borradores sin alterar lo que ven los visitantes hasta publicar oficialmente (con protección por bloqueo optimista contra ediciones simultáneas).
4. **Biblioteca Multimedia y Conversor:** Sube imágenes optimizadas (PNG/WebP estáticos, hasta 3 MB por variante) y utiliza el conversor asistido integrado. Las imágenes en uso por algún banner están protegidas contra borrado accidental.
5. **Configuración Global del Carrusel:** Controla autoplay, duración entre diapositivas (`intervalMs`), duración del fundido y animación predeterminada.

### 3.2. Gestión y Triaje de Comunidad (`Gestión ▾ ➔ Buzón y Propuestas (Comunidad)`)
Accesible en `/comunidad?tab=gestion`:
* Revisa todas las opiniones recibidas en el buzón (filtrables por estado).
* Registra respuestas/notas internas o **promueve una sugerencia a Propuesta Votable** con título, categoría y etiqueta de viabilidad.
* Actualiza el estado de propuestas (`open`, `in_review`, `planned`, `in_progress`, `implemented`, `discarded`) y publica respuestas oficiales de la Dirección. Al marcar como `implemented`, el sistema notifica automáticamente a quienes votaron.

### 3.3. Gestión de Posgrados (`Gestión ▾ ➔ Posgrados e Investigación`)
* Alta y edición mediante asistente multipaso (identidad/carga horaria, fechas/contacto, contenido/tecnologías y galería de imágenes separada por portada, módulos, docentes o flyers).
* Botón de **difusión masiva** para notificar a los graduados sobre convocatorias abiertas.

### 3.4. Moderación de Fichas, Usuarios, Catálogos y Auditoría
* **Perfiles (`Gestión ➔ Perfiles`):** Flujo circular `draft` ➔ `pending_review` ➔ `approved` / `observed` con observaciones notificadas al graduado.
* **Usuarios y Roles:** Activación/desactivación de cuentas y visualización de correos verificados.
* **Catálogos Globales:** Administración de habilidades técnicas (con especialidad), habilidades personales, idiomas, proyectos, experiencias, certificados, comentarios y cartas.
* **Registro de Auditoría (`Gestión ➔ Registro de Auditoría`):** Consulta cronológica de todas las operaciones críticas, incluyendo cambios en perfiles, moderación y acciones en Banner Studio.
