---
{
  "id": "adm-cert-importar",
  "titulo": "Validar participantes desde Excel o CSV",
  "modulo": "certificados-studio",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=certificate-studio",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Validar participantes desde Excel o CSV

La importación vincula columnas de un archivo a los campos de una revisión de plantilla.

## Requisitos previos

Tener una plantilla activa guardada y una lista autorizada para el evento. Para capacitación, usa un archivo sintético.

## Procedimiento

1. Selecciona **Importar participantes** y la plantilla. Descarga **Modelo Excel** o **Modelo CSV** para preparar el archivo.
2. Pulsa **Seleccionar CSV o Excel**. En XLSX, elige la hoja cuando el asistente lo solicite. Pulsa **Continuar**.
3. En **Asignación de columnas a campos del certificado**, enlaza columnas o introduce constantes autorizadas. Usa **Continuar** para validar.
4. Revisa **Con errores** y **Duplicados**. Puedes usar **Limpiar espacios**, **Añadir fila**, **Revalidar** o **Guardar borrador** cuando aparezca.
5. En **Resumen previo a la emisión**, confirma solo las filas correctas con **Confirmar participantes**.

## Campos obligatorios

**Plantilla de destino para la importación**, archivo con encabezados, al menos una fila y todos los campos obligatorios de la plantilla, incluido el nombre.

## Validaciones

Formatos CSV UTF-8 o XLSX hasta 5 MB y 1.000 participantes. El nombre debe incluir letras y tener hasta 160 caracteres. Comprueba filas duplicadas y campos obligatorios.

## Resultado esperado

Con **Confirmar participantes**, la lista seleccionada queda disponible para la emisión. La confirmación del listado no emite certificados.

## Errores frecuentes y solución

Si la asignación no coincide, revisa encabezados y columnas o descarga el modelo de la revisión correcta. Se pueden corregir y revalidar filas.

## Guías relacionadas

- `adm-cert-campos`
- `adm-cert-emision-lote`
- `err-adm-cert-carga`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [import.js](../../../frontend/certificate-studio/import.js)
- [participants.js](../../../backend/src/application/certificate-studio/participants.js)
- [participantWorkbook.js](../../../backend/src/application/certificate-studio/participantWorkbook.js)
