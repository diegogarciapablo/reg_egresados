---
{
  "id": "err-adm-cert-carga",
  "titulo": "Corregir errores y duplicados al importar participantes",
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

# Corregir errores y duplicados al importar participantes

La validación muestra filas que necesitan corrección antes de preparar el lote.

## Requisitos previos

Importación abierta en una plantilla activa.

## Procedimiento

1. Comprueba **Plantilla de destino para la importación** y su revisión.
2. Revisa **Asignación de columnas a campos del certificado**.
3. En **Con errores** o **Duplicados**, corrige o desmarca los registros y pulsa **Revalidar**.

## Campos obligatorios

Archivo con encabezados y valores para los campos obligatorios, incluido el nombre.

## Validaciones

Archivo CSV UTF-8 o XLSX con un máximo de 5 MB y 1.000 filas de datos. Confirma la hoja correcta en un Excel con varias hojas.

## Resultado esperado

Queda una selección de filas válidas que se puede confirmar.

## Errores frecuentes y solución

Si una columna no aparece, revisa encabezados, hoja y modelo de la revisión. Si la validación marca duplicados, revisa las filas antes de incluirlas.

## Guías relacionadas

- `adm-cert-importar`
- `adm-cert-emision-lote`

## Referencias de código

- [studio.js](../../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [import.js](../../../../frontend/certificate-studio/import.js)
- [participants.js](../../../../backend/src/application/certificate-studio/participants.js)
