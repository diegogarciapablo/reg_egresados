# Manual de Certificate Studio Pro

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

## 1. Descripción general y estado en el sistema original

Certificate Studio Pro (`/admin.html?entity=certificate-studio`) centraliza el diseño visual de plantillas A4/Carta, la gestión de logos institucionales (`Escudo de la UAJMS` e `Ingeniería Informática UAJMS`), la descarga e importación de plantillas Excel/CSV, la emisión individual o por lotes en cola (PDF, PNG y ZIP) y la verificación pública por QR y código `UAJ-XXXX-XXXX-XXXX` en `/verificar-certificado`.

- **Catálogo institucional vigente**: 3 plantillas activas editables (`Participación Académica`, `Aprobación de Curso` y `Reconocimiento Institucional`) y 2 logos auténticos activos.
- **Campos automáticos**: `folio` y `codigo_verificacion` se generan en la emisión y se excluyen del modelo Excel/CSV que completan los organizadores.
- **Escalado tipográfico**: las esquinas escalan proporcionalmente texto y contenedor mediante proyección diagonal; los laterales ajustan solo el contenedor; el QR conserva su proporción cuadrada y zona de silencio.

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

## 2. Capturas de referencia (entorno de laboratorio Farol)

![Captura de laboratorio (Farol): integración del panel de ayuda en Certificate Studio Pro en escritorio 1920 × 1080.](../../documentacion/capturas/red-alumni-ai-fases-4-5/gestion-certificados-1920.png)

*Captura de laboratorio (Farol): integración del panel de ayuda en Certificate Studio Pro en escritorio 1920 × 1080.*

![Captura de laboratorio (Farol): recorrido interactivo de importación Excel en Certificate Studio Pro.](../../documentacion/capturas/red-alumni-ai-fases-6-7-8/recorrido-excel-1920.png)

*Captura de laboratorio (Farol): recorrido interactivo de importación Excel en Certificate Studio Pro.*


## 3. Procedimientos y diagnóstico de Certificate Studio Pro

### Módulo: Certificate Studio Pro

### Localizar y administrar plantillas de Certificate Studio (`adm-cert-galeria`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

El centro de control y la galería dan acceso a plantillas, editor, importación, emisión e historial.

#### Requisitos previos

Sesión administrativa.

#### Procedimiento

1. Abre **Certificados (Certificate Studio)** y revisa **Centro de control**.
2. En **Mis plantillas**, busca por nombre y revisa estado, categoría u orden.
3. Usa **Nueva plantilla** o el menú de la tarjeta para **Vista previa**, duplicación, cambio de nombre, **Archivar** o **Restaurar** cuando corresponda. Si aparece **Eliminar plantilla**, lee la confirmación.

#### Campos obligatorios

Ninguno para explorar. Una plantilla nueva necesita un nombre al guardar.

#### Validaciones

Las acciones disponibles dependen del estado y uso de la plantilla. La demostración tiene un estado y un propósito distintos de una emisión oficial.

#### Resultado esperado

Puedes abrir la plantilla correcta o confirmar su cambio de estado en la galería.

#### Errores frecuentes y solución

Si no aparece una plantilla, ajusta el filtro de estado o categoría y el texto de búsqueda.

#### Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-importar`
- `adm-cert-historial`

---

### Diseñar y guardar una plantilla de certificado (`adm-cert-plantilla`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

El editor compone el documento que se reutiliza en la emisión.

#### Requisitos previos

Conocer el formato autorizado y tener recursos institucionales aprobados para usar cuando corresponda.

#### Procedimiento

1. En **Mis plantillas**, pulsa **Nueva plantilla** y abre el **Editor**.
2. Escribe **Nombre de la plantilla**. Usa **Documento** para configurar formato, márgenes, reglas y sangrado.
3. Añade capas del diseño con los controles del editor. Usa **Vista previa** para revisar con datos ficticios.
4. Pulsa **Guardar** y verifica el mensaje con el número de revisión.

#### Campos obligatorios

**Nombre de la plantilla** y campo dinámico obligatorio `nombre`. Una plantilla oficial lista para emitir necesita capa QR visible y código legible según la pantalla de emisión.

#### Validaciones

Nombre de hasta 160 caracteres y un máximo de 80 capas. Las capas y campos se validan al guardar. El QR y código de verificación son propios del sistema.

#### Resultado esperado

**Guardar** muestra una revisión registrada. La vista con datos ficticios permite inspeccionar la composición.

#### Errores frecuentes y solución

Si el lienzo tiene cambios sin guardar tras reabrir, revisa **Recuperar borrador**. Si una capa se sale del diseño, usa guías y vista previa antes de guardar.

#### Guías relacionadas

- `adm-cert-campos`
- `adm-cert-media`
- `adm-cert-capas`

---

### Insertar campos dinámicos, QR y código de verificación (`adm-cert-campos`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

Los campos dinámicos varían por participante. Los campos del sistema se rellenan desde la emisión.

#### Requisitos previos

Tener una plantilla abierta en **Editor**.

#### Procedimiento

1. Usa el control que muestra **Administrar e insertar campos dinámicos** para definir e insertar los datos del participante.
2. Agrega la capa con **Insertar código QR de verificación pública** y selecciona el campo automático de código en el panel de campos.
3. Revisa la ubicación, guarda y abre **Emitir certificados** para comprobar el aviso de QR y código.

#### Campos obligatorios

El campo `nombre` es obligatorio. Define los campos adicionales que requiere el certificado.

#### Validaciones

Evita claves duplicadas. El campo de código de verificación se inserta en el diseño como campo automático, y la capa QR puede verificar el certificado emitido. La pantalla de emisión exige código visible con al menos 8 pt y 80 % de opacidad.

#### Resultado esperado

La revisión guardada contiene los campos y las capas automáticas en el lugar previsto.

#### Errores frecuentes y solución

Si el campo no aparece en el modelo de importación, guarda primero la revisión. Si falta el código o QR, vuelve al editor y revisa que la capa esté visible.

#### Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-importar`
- `err-adm-cert-legibilidad`

---

### Organizar capas y guías en el editor de certificados (`adm-cert-capas`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

El editor permite mover, alinear y agrupar elementos preservando el diseño.

#### Requisitos previos

Abrir una plantilla en **Editor** y tener al menos una capa.

#### Procedimiento

1. Selecciona las capas que quieres acomodar en el lienzo o el **Inspector**.
2. Usa las reglas para añadir guías y **Alineación y distribución** cuando corresponda. Usa **Agrupar capas seleccionadas** o **Desagrupar capas** si está disponible.
3. Comprueba el resultado con **Vista previa**. Usa **Deshacer**, **Rehacer** o **Guardar** según lo que necesites.

#### Campos obligatorios

Seleccionar la capa o grupo de capas del que quieres ajustar las propiedades.

#### Validaciones

Los controles de alineación o agrupación dependen de la selección. Distribuir requiere tres o más capas. Los atajos solo se usan con foco en el editor.

#### Resultado esperado

El lienzo y el **Inspector** reflejan las nuevas posiciones. La revisión solo cambia al guardar.

#### Errores frecuentes y solución

Si no ves una capa, comprueba la selección, el zoom y la visibilidad. Usa **Deshacer** si necesitas recuperar la posición anterior.

#### Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-campos`

---

### Cargar e insertar recursos institucionales en certificados (`adm-cert-media`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La biblioteca clasifica fondos, logos, firmas, sellos, marcos y otros elementos reutilizables.

#### Requisitos previos

Tener un recurso autorizado para el uso institucional solicitado. Firmas y sellos son recursos protegidos.

#### Procedimiento

1. En **Biblioteca multimedia**, selecciona la categoría y el archivo y pulsa **Subir recursos**.
2. Busca el recurso por nombre o categoría. Usa **Renombrar** si procede.
3. En **Editor**, abre el control de imágenes, logos y marcos, firmas, sellos o fondo, según corresponda, e inserta el recurso autorizado.

#### Campos obligatorios

**Categoría de destino** y **Archivos de imagen** en la carga.

#### Validaciones

PNG, JPEG o WebP de hasta 8 MB por archivo. Un recurso en uso en una plantilla o revisión no se puede eliminar.

#### Resultado esperado

El recurso aparece en su categoría y se puede insertar en el editor desde el grupo correspondiente.

#### Errores frecuentes y solución

Si la eliminación está deshabilitada, revisa si el recurso está asociado a una plantilla o revisión. Si no carga, comprueba formato, tamaño y dimensiones.

#### Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-capas`

---

### Validar participantes desde Excel o CSV (`adm-cert-importar`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La importación vincula columnas de un archivo a los campos de una revisión de plantilla.

#### Requisitos previos

Tener una plantilla activa guardada y una lista autorizada para el evento. Para capacitación, usa un archivo sintético.

#### Procedimiento

1. Selecciona **Importar participantes** y la plantilla. Descarga **Modelo Excel** o **Modelo CSV** para preparar el archivo.
2. Pulsa **Seleccionar CSV o Excel**. En XLSX, elige la hoja cuando el asistente lo solicite. Pulsa **Continuar**.
3. En **Asignación de columnas a campos del certificado**, enlaza columnas o introduce constantes autorizadas. Usa **Continuar** para validar.
4. Revisa **Con errores** y **Duplicados**. Puedes usar **Limpiar espacios**, **Añadir fila**, **Revalidar** o **Guardar borrador** cuando aparezca.
5. En **Resumen previo a la emisión**, confirma solo las filas correctas con **Confirmar participantes**.

#### Campos obligatorios

**Plantilla de destino para la importación**, archivo con encabezados, al menos una fila y todos los campos obligatorios de la plantilla, incluido el nombre.

#### Validaciones

Formatos CSV UTF-8 o XLSX hasta 5 MB y 1.000 participantes. El nombre debe incluir letras y tener hasta 160 caracteres. Comprueba filas duplicadas y campos obligatorios.

#### Resultado esperado

Con **Confirmar participantes**, la lista seleccionada queda disponible para la emisión. La confirmación del listado no emite certificados.

#### Errores frecuentes y solución

Si la asignación no coincide, revisa encabezados y columnas o descarga el modelo de la revisión correcta. Se pueden corregir y revalidar filas.

#### Guías relacionadas

- `adm-cert-campos`
- `adm-cert-emision-lote`
- `err-adm-cert-carga`

---

### Emitir un certificado individual (`adm-cert-emision-individual`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La emisión registra un certificado con folio y código verificable cuando corresponde a una plantilla oficial.

#### Requisitos previos

Tener autorización para emitir y una plantilla activa guardada.

#### Procedimiento

1. Abre **Emitir certificados** y elige la plantilla.
2. Selecciona **Individual (1 certificado)**. Completa los datos solicitados y revisa la vista previa.
3. Si necesitas comprobar la composición, usa **PDF de prueba** o **PNG 300 DPI**.
4. Cuando tengas autorización, pulsa **Emitir certificado** y verifica **Emisión registrada**.

#### Campos obligatorios

**Modalidad de emisión**, nombre del participante y campos obligatorios de la plantilla. Completa **Nombre del evento o cohorte** según la emisión.

#### Validaciones

La pantalla comprueba la capa QR visible y la legibilidad del código. Una plantilla de demostración presenta **Registrar demostración** y sus resultados carecen de validez oficial.

#### Resultado esperado

La emisión oficial se registra en el historial. Las pruebas PDF/PNG no consumen folios.

#### Errores frecuentes y solución

Si el botón está desactivado, revisa los avisos de QR/código o los campos obligatorios. El aviso exacto suele indicar qué regresar a corregir.

#### Guías relacionadas

- `adm-cert-campos`
- `adm-cert-historial`
- `err-adm-cert-legibilidad`

---

### Emitir un lote desde la lista de participantes (`adm-cert-emision-lote`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La lista confirmada en importación alimenta la emisión masiva.

#### Requisitos previos

Plantilla activa, lista confirmada y autorización institucional. Para capacitación, usa una plantilla demo y un archivo sintético.

#### Procedimiento

1. Tras **Confirmar participantes**, abre **Emitir certificados** con la misma plantilla.
2. En **Modalidad de emisión**, elige **Lote importado**. Revisa participantes con **Anterior** y **Siguiente** y el patrón de archivos.
3. Identifica el botón **Emitir … certificados** o **Registrar … demostraciones** según el tipo. Ejecuta la operación únicamente si está autorizada.
4. Comprueba el progreso o la entrada del lote en **Historial**.

#### Campos obligatorios

La plantilla y sus campos obligatorios, la lista confirmada y **Modalidad de emisión**. Usa **Nombre del evento o cohorte** para identificarla cuando corresponda.

#### Validaciones

La vista comprueba el QR y el código. Los lotes oficiales de más de 25 se procesan en segundo plano según la interfaz. El nombre del botón cambia con la cantidad o tipo de emisión.

#### Resultado esperado

La plataforma registra el lote, muestra el progreso cuando procede y permite consultarlo en **Historial**.

#### Errores frecuentes y solución

Si no aparece **Lote importado**, vuelve a seleccionar la misma plantilla y confirma el listado. Antes de repetir una emisión, comprueba si ya se registró el lote.

#### Guías relacionadas

- `adm-cert-importar`
- `adm-cert-historial`
- `adm-cert-emision-individual`

---

### Consultar lotes y descargar los resultados de emisión (`adm-cert-historial`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

Historial reúne datos de lotes, sus certificados, resultados y descargas.

#### Requisitos previos

Sesión administrativa y lote registrado.

#### Procedimiento

1. En **Historial**, busca el lote y abre su detalle.
2. Revisa el estado y los resultados. Usa **Descargar ZIP** o **Informe CSV** si corresponde.
3. En la fila de un certificado, abre **PDF**, **PNG** o **QR** según lo que necesites.

#### Campos obligatorios

Ninguno para buscar. Identifica el lote por evento, plantilla o referencia.

#### Validaciones

Las descargas y acciones dependen del estado. La vista distingue certificados vigentes, revocados y de demostración. El progreso puede habilitar cancelación o reintento según estado.

#### Resultado esperado

Puedes revisar el resultado, descargar el ZIP o informe CSV y usar enlaces PDF, PNG o QR del certificado según disponibilidad.

#### Errores frecuentes y solución

Si faltan archivos, comprueba el progreso y el informe. Para repetir un trabajo fallido usa el control del lote cuando esté disponible y evita iniciar un segundo lote sin verificar el primero.

#### Guías relacionadas

- `adm-cert-emision-lote`
- `adm-cert-revocar`
- `adm-auditoria`

---

### Revocar un certificado oficial (`adm-cert-revocar`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La revocación cambia el estado de la verificación pública del certificado seleccionado.

#### Requisitos previos

Sesión administrativa, certificado emitido identificado y autorización institucional.

#### Procedimiento

1. En **Historial**, abre el lote y localiza el certificado.
2. Pulsa **Revocar**, escribe el motivo y revisa el registro antes de pulsar **Confirmar**.
3. Comprueba la indicación de revocación en el historial.

#### Campos obligatorios

**Motivo obligatorio** en el cuadro que se abre.

#### Validaciones

Revisa que la fila corresponde al certificado correcto. El motivo debe tener entre 4 y 300 caracteres. Las acciones disponibles dependen del estado y del tipo de emisión.

#### Resultado esperado

El historial marca el certificado como revocado y el verificador refleja el bloqueo de vigencia.

#### Errores frecuentes y solución

Si el control no aparece, comprueba si ya está revocado, si es una demostración o si falta autorización. PENDIENTE DE CONFIRMACIÓN para la política institucional de revocación.

#### Guías relacionadas

- `adm-cert-historial`
- `adm-auditoria`

---

### Corregir errores y duplicados al importar participantes (`err-adm-cert-carga`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La validación muestra filas que necesitan corrección antes de preparar el lote.

#### Requisitos previos

Importación abierta en una plantilla activa.

#### Procedimiento

1. Comprueba **Plantilla de destino para la importación** y su revisión.
2. Revisa **Asignación de columnas a campos del certificado**.
3. En **Con errores** o **Duplicados**, corrige o desmarca los registros y pulsa **Revalidar**.

#### Campos obligatorios

Archivo con encabezados y valores para los campos obligatorios, incluido el nombre.

#### Validaciones

Archivo CSV UTF-8 o XLSX con un máximo de 5 MB y 1.000 filas de datos. Confirma la hoja correcta en un Excel con varias hojas.

#### Resultado esperado

Queda una selección de filas válidas que se puede confirmar.

#### Errores frecuentes y solución

Si una columna no aparece, revisa encabezados, hoja y modelo de la revisión. Si la validación marca duplicados, revisa las filas antes de incluirlas.

#### Guías relacionadas

- `adm-cert-importar`
- `adm-cert-emision-lote`

---

### Resolver el aviso de QR o código no legible (`err-adm-cert-legibilidad`)

- **Ámbito**: admin · **Módulo**: `certificados-studio` · **Ruta**: `/admin.html?entity=certificate-studio` · **Estado editorial**: `pendiente_aprobacion`

La pantalla de emisión indica qué capa impide una emisión oficial.

#### Requisitos previos

Plantilla abierta en el editor y permiso administrativo.

#### Procedimiento

1. Abre **Editor** para la plantilla usada en **Emitir certificados**.
2. Muestra o añade la capa QR y revisa que la capa de código cumpla tamaño, visibilidad y opacidad.
3. Pulsa **Guardar**, vuelve a **Emitir certificados** y revisa los avisos.

#### Campos obligatorios

Capa QR visible y capa de código de verificación visible en la plantilla oficial.

#### Validaciones

La interfaz indica al menos 8 pt y 80 % de opacidad para el código. El código automático se coloca en el diseño y no se pide en el Excel.

#### Resultado esperado

Al guardar y recargar la revisión, la advertencia asociada desaparece si la capa cumple.

#### Errores frecuentes y solución

Si el aviso persiste, selecciona la misma plantilla y revisión en **Emitir certificados**, y comprueba que no estabas editando otra copia.

#### Guías relacionadas

- `adm-cert-campos`
- `adm-cert-emision-individual`

---
