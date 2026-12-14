# Guías Rápidas de Procedimientos Principales

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

Resumen operativo en pasos breves de los **12 procedimientos más frecuentes** de Red Alumni UAJMS.

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

## 1. Buscar un perfil en el directorio

- **Ruta**: `/directorio` · **Ámbito**: publico · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-directorio (8081 y Farol)

1. Abre **Directorio**.
2. Usa **Buscar por texto**, **Habilidades / Tecnologías (0/3)** o los campos **Año desde** y **Año hasta**.
3. Pulsa **Buscar** cuando corresponda y selecciona una ficha de los resultados.

**Resultado esperado**: Aparece un listado paginado de coincidencias que permite abrir una ficha.

---

## 2. Crear una cuenta de graduado

- **Ruta**: `/registro.html` · **Ámbito**: publico · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-registro (solo Farol)

1. Entra por **Crear cuenta** o abre la ruta de registro.
2. Completa los datos por etapas con **Continuar →**. Usa **← Anterior** para corregir.
3. Marca la aceptación de **Términos y Condiciones de la Red Alumni** y elige **Crear mi cuenta**.

**Resultado esperado**: Se crea la cuenta y la ficha privada. La verificación de correo se gestiona desde Mi ficha si está pendiente.

---

## 3. Verificar un certificado por QR o código

- **Ruta**: `/verificar-certificado` · **Ámbito**: publico · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-verificacion (8081 y Farol)

1. Abre el QR con la cámara y confirma que te lleva al sitio institucional. Para la consulta manual, abre **Verificación pública de certificados**.
2. Escribe el código en **Código de verificación UAJ** y pulsa **Verificar código**.
3. Lee el estado de la pantalla y contrástalo con el documento que recibiste.

**Resultado esperado**: La pantalla indica si el código corresponde a un certificado válido, revocado, de demostración o no encontrado. También distingue formato inválido y error técnico.

---

## 4. Completar los datos generales de Mi ficha

- **Ruta**: `/fichapersonal` · **Ámbito**: graduados · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-ficha (solo Farol)

1. En **Mi ficha**, abre **Información General, Fotografía, Contacto y Redes**.
2. Rellena los campos y, si corresponde, usa **+ Agregar red profesional** para incluir enlaces.
3. Pulsa **Guardar información general**. Si quieres seguir por las demás secciones, usa **Continuar →**.

**Resultado esperado**: La ficha conserva los datos guardados y se puede consultar con **Previsualizar ficha**.

---

## 5. Exportar Mi ficha como CV en PDF

- **Ruta**: `/fichapersonal` · **Ámbito**: graduados · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-cv (8081 y Farol)

1. Pulsa **Exportar CV (PDF)** en **Mi ficha**.
2. Revisa la **Vista Previa de Currículum Vitae**.
3. Pulsa **Imprimir / Guardar en PDF** y elige el destino para guardar como PDF.

**Resultado esperado**: Descargas un PDF local si eliges el destino de PDF en el navegador.

---

## 6. Crear, editar e imprimir una carta de presentación

- **Ruta**: `/cartas.html` · **Ámbito**: graduados · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: Guía documental

1. Elige **Nueva carta**, o abre una de **Mis cartas guardadas** para editar.
2. Completa destinatario, remitente y contenido. Usa **Continuar →** o **Ir a guardar** y pulsa **Guardar carta**.
3. Elige **Imprimir / Guardar PDF**, revisa **Antes de imprimir** y pulsa **Continuar e imprimir**.

**Resultado esperado**: La carta queda disponible en **Mis cartas guardadas**. Puedes revisar y guardar una copia en PDF con el diálogo de impresión.

---

## 7. Hacer una consulta técnica

- **Ruta**: `/comunidad?tab=ayuda` · **Ámbito**: graduados · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: Guía documental

1. Abre **Foro de ayuda técnica** y selecciona **Nueva Consulta**.
2. Rellena el título, categoría y detalle. Selecciona tecnologías si ayudan a ubicar el tema.
3. Pulsa **Publicar Consulta**.

**Resultado esperado**: La consulta pasa al listado y puede recibir respuestas.

---

## 8. Revisar y moderar una ficha profesional

- **Ruta**: `/admin.html?entity=graduates` · **Ámbito**: admin · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: Guía documental

1. En **Perfiles**, pulsa **Revisar Ficha** en la fila.
2. Revisa la información y usa **Enviar observación al graduado** si necesita correcciones.
3. Para aprobar, revisa **Publicar en el directorio público** o **Mantener como ficha privada** y pulsa **Guardar y Aprobar Ficha**.

**Resultado esperado**: La ficha queda aprobada o con observaciones. El flujo genera un aviso interno y, cuando procede, correo.

---

## 9. Crear y publicar un banner

- **Ruta**: `/admin.html?entity=banners` · **Ámbito**: admin · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-banner (solo Farol)

1. En **Portada (Banner Studio)**, pulsa **Nuevo banner** o **Crear banner**.
2. En **Contenido**, completa el mensaje. En **Fotografía**, carga una imagen o usa **Elegir de la biblioteca multimedia**. Avanza con **Siguiente paso**.
3. Configura el botón principal o elige **Sin botón**. Si habilitas el secundario, completa también su acción. En **Apariencia** elige los ajustes del banner.
4. Usa el **Editor visual** si necesitas ajustes finos. En **Revisión y publicación**, revisa **Escritorio**, **Tablet**, **Móvil** y **Probar animación**.
5. Pulsa **Guardar como inactivo** o **Guardar y publicar** según el estado autorizado.

**Resultado esperado**: **Guardar como inactivo** registra el banner sin mostrarlo en el carrusel. **Guardar y publicar** lo deja activo.

---

## 10. Diseñar y guardar una plantilla de certificado

- **Ruta**: `/admin.html?entity=certificate-studio` · **Ámbito**: admin · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-cert-plantilla (solo Farol)

1. En **Mis plantillas**, pulsa **Nueva plantilla** y abre el **Editor**.
2. Escribe **Nombre de la plantilla**. Usa **Documento** para configurar formato, márgenes, reglas y sangrado.
3. Añade capas del diseño con los controles del editor. Usa **Vista previa** para revisar con datos ficticios.
4. Pulsa **Guardar** y verifica el mensaje con el número de revisión.

**Resultado esperado**: **Guardar** muestra una revisión registrada. La vista con datos ficticios permite inspeccionar la composición.

---

## 11. Validar participantes desde Excel o CSV

- **Ruta**: `/admin.html?entity=certificate-studio` · **Ámbito**: admin · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: tour-cert-excel (solo Farol)

1. Selecciona **Importar participantes** y la plantilla. Descarga **Modelo Excel** o **Modelo CSV** para preparar el archivo.
2. Pulsa **Seleccionar CSV o Excel**. En XLSX, elige la hoja cuando el asistente lo solicite. Pulsa **Continuar**.
3. En **Asignación de columnas a campos del certificado**, enlaza columnas o introduce constantes autorizadas. Usa **Continuar** para validar.
4. Revisa **Con errores** y **Duplicados**. Puedes usar **Limpiar espacios**, **Añadir fila**, **Revalidar** o **Guardar borrador** cuando aparezca.
5. En **Resumen previo a la emisión**, confirma solo las filas correctas con **Confirmar participantes**.

**Resultado esperado**: Con **Confirmar participantes**, la lista seleccionada queda disponible para la emisión. La confirmación del listado no emite certificados.

---

## 12. Emitir un lote desde la lista de participantes

- **Ruta**: `/admin.html?entity=certificate-studio` · **Ámbito**: admin · **Disponibilidad**: 8080 · 8081 · Farol · **Recorrido**: Guía documental

1. Tras **Confirmar participantes**, abre **Emitir certificados** con la misma plantilla.
2. En **Modalidad de emisión**, elige **Lote importado**. Revisa participantes con **Anterior** y **Siguiente** y el patrón de archivos.
3. Identifica el botón **Emitir … certificados** o **Registrar … demostraciones** según el tipo. Ejecuta la operación únicamente si está autorizada.
4. Comprueba el progreso o la entrada del lote en **Historial**.

**Resultado esperado**: La plataforma registra el lote, muestra el progreso cuando procede y permite consultarlo en **Historial**.

---
