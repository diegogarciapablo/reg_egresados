---
{
  "id": "adm-cert-campos",
  "titulo": "Insertar campos dinámicos, QR y código de verificación",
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

# Insertar campos dinámicos, QR y código de verificación

Los campos dinámicos varían por participante. Los campos del sistema se rellenan desde la emisión.

## Requisitos previos

Tener una plantilla abierta en **Editor**.

## Procedimiento

1. Usa el control que muestra **Administrar e insertar campos dinámicos** para definir e insertar los datos del participante.
2. Agrega la capa con **Insertar código QR de verificación pública** y selecciona el campo automático de código en el panel de campos.
3. Revisa la ubicación, guarda y abre **Emitir certificados** para comprobar el aviso de QR y código.

## Campos obligatorios

El campo `nombre` es obligatorio. Define los campos adicionales que requiere el certificado.

## Validaciones

Evita claves duplicadas. El campo de código de verificación se inserta en el diseño como campo automático, y la capa QR puede verificar el certificado emitido. La pantalla de emisión exige código visible con al menos 8 pt y 80 % de opacidad.

## Resultado esperado

La revisión guardada contiene los campos y las capas automáticas en el lugar previsto.

## Errores frecuentes y solución

Si el campo no aparece en el modelo de importación, guarda primero la revisión. Si falta el código o QR, vuelve al editor y revisa que la capa esté visible.

## Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-importar`
- `err-adm-cert-legibilidad`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [editor.js](../../../frontend/certificate-studio/editor.js)
- [system-fields.js](../../../frontend/certificate-studio/system-fields.js)
- [issuance.js](../../../frontend/certificate-studio/issuance.js)
- [validation.js](../../../backend/src/application/certificate-studio/validation.js)
