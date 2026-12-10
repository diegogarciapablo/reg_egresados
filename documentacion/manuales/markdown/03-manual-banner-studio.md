# Manual de Banner Studio

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

## 1. Descripción general y entornos

Banner Studio (`/admin.html?entity=banners`) administra los banners responsivos de la portada institucional (`7` banners activos en la base original, incluidos los seis originales y el séptimo banner `certificados-digitales` con sus variantes escritorio, tablet y móvil). Incluye borradores, biblioteca multimedia, editor visual con capas, vista previa responsiva y publicación con control de versión optimista.

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

## 2. Capturas de referencia (entorno de laboratorio Farol)

![Captura de laboratorio (Farol): convivencia de Red Alumni AI con Banner Studio en escritorio 1920 × 1080.](../../documentacion/capturas/red-alumni-ai-fases-4-5/gestion-banner-1920.png)

*Captura de laboratorio (Farol): convivencia de Red Alumni AI con Banner Studio en escritorio 1920 × 1080.*

![Captura de laboratorio (Farol): recorrido interactivo guiado sobre controles reales del iframe de Banner Studio.](../../documentacion/capturas/red-alumni-ai-fases-6-7-8/recorrido-banner-1920.png)

*Captura de laboratorio (Farol): recorrido interactivo guiado sobre controles reales del iframe de Banner Studio.*


## 3. Procedimientos y solución de errores de Banner Studio

### Módulo: Banner Studio

### Crear y publicar un banner (`adm-banner-crear`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

El asistente de Banner Studio guía la creación desde el contenido hasta la publicación.

#### Requisitos previos

Rol administrador, mensaje aprobado y una imagen principal. Si vas a añadir una acción, prepara un destino autorizado.

#### Procedimiento

1. En **Portada (Banner Studio)**, pulsa **Nuevo banner** o **Crear banner**.
2. En **Contenido**, completa el mensaje. En **Fotografía**, carga una imagen o usa **Elegir de la biblioteca multimedia**. Avanza con **Siguiente paso**.
3. Configura el botón principal o elige **Sin botón**. Si habilitas el secundario, completa también su acción. En **Apariencia** elige los ajustes del banner.
4. Usa el **Editor visual** si necesitas ajustes finos. En **Revisión y publicación**, revisa **Escritorio**, **Tablet**, **Móvil** y **Probar animación**.
5. Pulsa **Guardar como inactivo** o **Guardar y publicar** según el estado autorizado.

#### Campos obligatorios

**Categoría o subtítulo**, **Primera línea del título**, **Descripción** y fotografía para un banner nuevo. Si configuras un botón, se requiere texto visible y un destino válido. La segunda línea y ambos botones son opcionales.

#### Validaciones

Se valida cada etapa y el destino de los botones. Un destino personalizado requiere una ruta interna válida o una URL HTTP/HTTPS. **Bolsa de trabajo** es un destino bloqueado y marcado como **Próximamente**. La imagen de biblioteca debe existir. El guardado final valida de nuevo el contenido.

#### Resultado esperado

**Guardar como inactivo** registra el banner sin mostrarlo en el carrusel. **Guardar y publicar** lo deja activo.

#### Errores frecuentes y solución

Si no avanza, completa el campo señalado. Durante la carga de una imagen, espera la confirmación antes de continuar.

#### Guías relacionadas

- `adm-banner-encuadre`
- `adm-banner-capas`
- `adm-banner-listado`

---

### Ajustar la foto para escritorio, tablet y móvil (`adm-banner-encuadre`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

Una misma foto puede requerir encuadres distintos para que el contenido importante siga visible.

#### Requisitos previos

Estar en **Fotografía** con una foto seleccionada.

#### Procedimiento

1. En **Fotografía**, elige la imagen y revisa las vistas **Encuadre de escritorio**, **Encuadre de tablet** y **Encuadre móvil**.
2. Usa **Modo de adaptación** y, si corresponde, el recorte personalizado con los controles de posición y zoom.
3. En **Revisión y publicación**, vuelve a comprobar **Escritorio**, **Tablet** y **Móvil**.

#### Campos obligatorios

Foto principal al crear. Para ajustar, elegir el dispositivo que quieres revisar.

#### Validaciones

Usar formato admitido. El tamaño y los controles de encuadre están sujetos a los límites del estudio.

#### Resultado esperado

El paso de revisión muestra el encuadre correspondiente a los tres dispositivos.

#### Errores frecuentes y solución

Si una persona u objeto sale cortado, cambia el modo de ajuste o corrige centro y zoom para ese dispositivo antes de publicar.

#### Guías relacionadas

- `adm-banner-crear`
- `adm-banner-media`

---

### Ajustar capas en el editor visual de Banner Studio (`adm-banner-capas`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

El editor permite organizar texto, botones y elementos gráficos sobre el banner.

#### Requisitos previos

Tener un borrador en el paso **Editor visual**.

#### Procedimiento

1. En **Apariencia**, usa **+ Elegir de biblioteca** o **+ Subir elemento**. Entra con **Posicionar en el Editor Visual (Paso 5)**.
2. En el editor, selecciona la capa y elige **Escritorio**, **Tablet** o **Móvil**. Usa el lienzo o los controles de posición y tamaño.
3. Usa **Subir capa**, **Bajar capa**, **Ocultar**, **Duplicar**, **Restaurar posición** o los centrados según lo que necesites.
4. Revisa **Vista limpia**, **Guías y zonas seguras** o **Pantalla completa**. Sal del editor y revisa el resultado antes del guardado final.

#### Campos obligatorios

Seleccionar una capa para modificar sus controles.

#### Validaciones

Hasta 20 capas gráficas en el contrato de la API. Copiar la posición desde escritorio requiere elegir el dispositivo de destino. Las referencias fijas del carrusel tienen su propio tratamiento.

#### Resultado esperado

La vista previa refleja posición, tamaño, orden u opacidad por dispositivo según el ajuste.

#### Errores frecuentes y solución

Si una capa desaparece, revisa su visibilidad, orden y dispositivo. **Deshacer** y **Rehacer** ayudan a corregir un cambio reciente.

#### Guías relacionadas

- `adm-banner-crear`
- `adm-banner-encuadre`

---

### Editar, activar, ordenar o retirar un banner (`adm-banner-listado`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

El listado controla qué banners están activos y su orden de aparición.

#### Requisitos previos

Tener el banner guardado y autorización para cambiar la portada.

#### Procedimiento

1. Entra a **Mis banners** y localiza la tarjeta.
2. Usa **Editar banner** para cambiar el contenido. Usa el control **Activar banner** o **Desactivar banner** según el estado.
3. Usa el control de arrastre del listado para reordenar. Para retirar definitivamente un banner autorizado, usa **Eliminar banner** y lee el cuadro antes de confirmar **Eliminar definitivamente**.
4. Comprueba el orden y los banners activos en la portada.

#### Campos obligatorios

Seleccionar el banner correcto. Una eliminación exige confirmar la operación.

#### Validaciones

El servidor controla revisiones para cambios simultáneos de guardado y orden. Un error de versión requiere recargar antes de volver a editar.

#### Resultado esperado

El listado muestra estado y orden actualizados. Los banners inactivos quedan fuera del carrusel público.

#### Errores frecuentes y solución

Si otro administrador actualizó el banner, recarga la lista y revisa las diferencias. Eliminar definitivamente requiere confirmación.

#### Guías relacionadas

- `adm-banner-crear`
- `adm-banner-carrusel`

---

### Subir y reutilizar imágenes de Banner Studio (`adm-banner-media`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

La biblioteca conserva imágenes reutilizables y sus variantes para el carrusel.

#### Requisitos previos

Archivo autorizado. Si lo necesitas como fotografía principal, preparar un formato compatible con el carrusel.

#### Procedimiento

1. En **Biblioteca multimedia**, usa **Subir nueva imagen**. Si vas a reutilizar una existente, abre el selector del asistente.
2. En el banner, pulsa **Elegir de la biblioteca multimedia** y selecciona una imagen.
3. Si el flujo presenta **Opciones para publicar el SVG**, elige la opción adecuada, como **Crear WebP para el carrusel**, y revisa la vista previa.

#### Campos obligatorios

Imagen principal y nombre para el recurso que se guarda en biblioteca.

#### Validaciones

La API acepta variantes raster WebP o PNG según validación y hasta 3 MB por archivo. El editor gestiona la preparación de SVG y las restricciones de publicación. Un recurso en uso queda protegido contra la eliminación.

#### Resultado esperado

El recurso aparece en **Biblioteca multimedia** y se puede elegir desde el asistente.

#### Errores frecuentes y solución

Si la biblioteca muestra **Imagen Protegida**, identifica los banners o referencias que aún usan el recurso. Si la imagen no es válida, revisa formato y tamaño.

#### Guías relacionadas

- `adm-banner-encuadre`
- `adm-banner-conversor`

---

### Convertir una imagen antes de usarla en un banner (`adm-banner-conversor`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

El conversor prepara imágenes en el navegador y permite comparar el resultado con el original.

#### Requisitos previos

Tener una imagen autorizada y un navegador que ejecute el conversor.

#### Procedimiento

1. Abre **Conversor de imágenes**, selecciona o arrastra el archivo y elige formato y resolución.
2. Ajusta la calidad o los parámetros de vectorización, y activa la preparación visual si necesitas encuadre o relleno.
3. Pulsa **Convertir**. Usa la comparación y **Zoom sincronizado**.
4. Selecciona **Descargar resultado**, **Descargar ZIP (3 archivos)**, **Guardar en biblioteca** o **Usar en banner** cuando corresponda.

#### Campos obligatorios

Archivo de origen y **Formato de salida**. Los ajustes adicionales dependen del formato.

#### Validaciones

La opción de paquete responsive produce tres archivos WebP y la vectorización usa VTracer. Comprueba el resultado antes de elegir guardar o usar en un banner.

#### Resultado esperado

Obtienes una descarga o puedes pasar el archivo a otro paso del estudio.

#### Errores frecuentes y solución

Si la conversión no termina, prueba otra resolución o un archivo compatible y usa **Cancelar** en la operación cuando esté disponible.

#### Guías relacionadas

- `adm-banner-media`
- `adm-banner-crear`

---

### Configurar el comportamiento general del carrusel (`adm-banner-carrusel`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

La configuración general proporciona valores compartidos por la portada.

#### Requisitos previos

Sesión de administrador. Conocer los tiempos y preferencias autorizados.

#### Procedimiento

1. En Banner Studio, selecciona **Configuración**.
2. Revisa **Permitir reproducción automática**, **Duración predeterminada del banner**, **Duración de la transición**, animación y superposición.
3. Pulsa **Guardar configuración global** y comprueba la portada.

#### Campos obligatorios

Elegir los valores de reproducción, duración y apariencia que se van a guardar.

#### Validaciones

El intervalo admitido es de 1 a 120 segundos y la transición de 100 a 5.000 milisegundos. La interfaz señala que la reproducción respeta preferencias de movimiento reducido.

#### Resultado esperado

Los valores quedan guardados y se pueden contrastar en la portada.

#### Errores frecuentes y solución

Si el cambio no parece aplicarse a un banner, revisa si ese banner tiene ajustes propios y abre la portada de nuevo.

#### Guías relacionadas

- `adm-banner-listado`
- `adm-banner-crear`

---

### Resolver un conflicto al guardar un banner (`err-adm-banner-version`)

- **Ámbito**: admin · **Módulo**: `banners` · **Ruta**: `/admin.html?entity=banners` · **Estado editorial**: `pendiente_aprobacion`

El servidor compara la versión que estás editando con el registro vigente.

#### Requisitos previos

Banner existente y permiso para editarlo.

#### Procedimiento

1. Vuelve a **Mis banners** y recarga el listado.
2. Abre **Editar banner** sobre el registro correcto y revisa el contenido vigente.
3. Reaplica los cambios autorizados, comprueba **Revisión y publicación** y guarda en el estado adecuado.

#### Campos obligatorios

Seleccionar el banner que generó el conflicto.

#### Validaciones

El guardado, la activación y el orden usan versiones. Con una versión anterior la aplicación devuelve un conflicto.

#### Resultado esperado

El listado se recarga y puedes revisar la última versión antes de aplicar los cambios necesarios.

#### Errores frecuentes y solución

Si vuelve a ocurrir, coordina la edición con quien opera el mismo banner. No repitas el guardado sin revisar los últimos cambios.

#### Guías relacionadas

- `adm-banner-listado`
- `adm-banner-crear`

---
