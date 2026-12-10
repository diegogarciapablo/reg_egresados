---
{
  "id": "adm-cert-emision-lote",
  "titulo": "Emitir un lote desde la lista de participantes",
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

# Emitir un lote desde la lista de participantes

La lista confirmada en importación alimenta la emisión masiva.

## Requisitos previos

Plantilla activa, lista confirmada y autorización institucional. Para capacitación, usa una plantilla demo y un archivo sintético.

## Procedimiento

1. Tras **Confirmar participantes**, abre **Emitir certificados** con la misma plantilla.
2. En **Modalidad de emisión**, elige **Lote importado**. Revisa participantes con **Anterior** y **Siguiente** y el patrón de archivos.
3. Identifica el botón **Emitir … certificados** o **Registrar … demostraciones** según el tipo. Ejecuta la operación únicamente si está autorizada.
4. Comprueba el progreso o la entrada del lote en **Historial**.

## Campos obligatorios

La plantilla y sus campos obligatorios, la lista confirmada y **Modalidad de emisión**. Usa **Nombre del evento o cohorte** para identificarla cuando corresponda.

## Validaciones

La vista comprueba el QR y el código. Los lotes oficiales de más de 25 se procesan en segundo plano según la interfaz. El nombre del botón cambia con la cantidad o tipo de emisión.

## Resultado esperado

La plataforma registra el lote, muestra el progreso cuando procede y permite consultarlo en **Historial**.

## Errores frecuentes y solución

Si no aparece **Lote importado**, vuelve a seleccionar la misma plantilla y confirma el listado. Antes de repetir una emisión, comprueba si ya se registró el lote.

## Guías relacionadas

- `adm-cert-importar`
- `adm-cert-historial`
- `adm-cert-emision-individual`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [import.js](../../../frontend/certificate-studio/import.js)
- [issuance.js](../../../frontend/certificate-studio/issuance.js)
- [batchWorker.js](../../../backend/src/application/certificate-studio/batchWorker.js)
