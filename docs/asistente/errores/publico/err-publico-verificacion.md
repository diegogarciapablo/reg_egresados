---
{
  "id": "err-publico-verificacion",
  "titulo": "Distinguir un código inválido de un certificado revocado",
  "modulo": "verificacion",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/verificar-certificado",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Distinguir un código inválido de un certificado revocado

El significado del mensaje del verificador depende de la etapa que logró completar.

## Requisitos previos

Disponer del certificado o de su QR para cotejarlo.

## Procedimiento

1. Abre **Verificación pública de certificados** y pulsa **Verificar código** con el código del documento.
2. Lee la etiqueta de estado antes de cambiar el código o solicitar ayuda.

## Campos obligatorios

Código público UAJ si no usas el QR.

## Validaciones

El folio no se admite como código UAJ. Una demostración carece de validez oficial.

## Resultado esperado

El mensaje distingue formato inválido, no encontrado, revocado, demostración y error temporal.

## Errores frecuentes y solución

Un resultado revocado indica que el certificado registrado perdió vigencia. Si el problema es de formato, toma el código UAJ del documento o escanea su QR.

## Guías relacionadas

- `pub-verificar-certificado`

## Referencias de código

- [verify.js](../../../../frontend/certificate-studio/verify.js)
- [verification-code.js](../../../../frontend/certificate-studio/verification-code.js)
- [certificateStudioRoutes.js](../../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
