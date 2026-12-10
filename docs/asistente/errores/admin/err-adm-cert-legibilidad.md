---
{
  "id": "err-adm-cert-legibilidad",
  "titulo": "Resolver el aviso de QR o código no legible",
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

# Resolver el aviso de QR o código no legible

La pantalla de emisión indica qué capa impide una emisión oficial.

## Requisitos previos

Plantilla abierta en el editor y permiso administrativo.

## Procedimiento

1. Abre **Editor** para la plantilla usada en **Emitir certificados**.
2. Muestra o añade la capa QR y revisa que la capa de código cumpla tamaño, visibilidad y opacidad.
3. Pulsa **Guardar**, vuelve a **Emitir certificados** y revisa los avisos.

## Campos obligatorios

Capa QR visible y capa de código de verificación visible en la plantilla oficial.

## Validaciones

La interfaz indica al menos 8 pt y 80 % de opacidad para el código. El código automático se coloca en el diseño y no se pide en el Excel.

## Resultado esperado

Al guardar y recargar la revisión, la advertencia asociada desaparece si la capa cumple.

## Errores frecuentes y solución

Si el aviso persiste, selecciona la misma plantilla y revisión en **Emitir certificados**, y comprueba que no estabas editando otra copia.

## Guías relacionadas

- `adm-cert-campos`
- `adm-cert-emision-individual`

## Referencias de código

- [studio.js](../../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [editor.js](../../../../frontend/certificate-studio/editor.js)
- [issuance.js](../../../../frontend/certificate-studio/issuance.js)
- [validation.js](../../../../backend/src/application/certificate-studio/validation.js)
