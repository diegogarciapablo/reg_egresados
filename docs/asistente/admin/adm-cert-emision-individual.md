---
{
  "id": "adm-cert-emision-individual",
  "titulo": "Emitir un certificado individual",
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

# Emitir un certificado individual

La emisión registra un certificado con folio y código verificable cuando corresponde a una plantilla oficial.

## Requisitos previos

Tener autorización para emitir y una plantilla activa guardada.

## Procedimiento

1. Abre **Emitir certificados** y elige la plantilla.
2. Selecciona **Individual (1 certificado)**. Completa los datos solicitados y revisa la vista previa.
3. Si necesitas comprobar la composición, usa **PDF de prueba** o **PNG 300 DPI**.
4. Cuando tengas autorización, pulsa **Emitir certificado** y verifica **Emisión registrada**.

## Campos obligatorios

**Modalidad de emisión**, nombre del participante y campos obligatorios de la plantilla. Completa **Nombre del evento o cohorte** según la emisión.

## Validaciones

La pantalla comprueba la capa QR visible y la legibilidad del código. Una plantilla de demostración presenta **Registrar demostración** y sus resultados carecen de validez oficial.

## Resultado esperado

La emisión oficial se registra en el historial. Las pruebas PDF/PNG no consumen folios.

## Errores frecuentes y solución

Si el botón está desactivado, revisa los avisos de QR/código o los campos obligatorios. El aviso exacto suele indicar qué regresar a corregir.

## Guías relacionadas

- `adm-cert-campos`
- `adm-cert-historial`
- `err-adm-cert-legibilidad`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [issuance.js](../../../frontend/certificate-studio/issuance.js)
- [validation.js](../../../backend/src/application/certificate-studio/validation.js)
