---
{
  "id": "pub-verificar-certificado",
  "titulo": "Verificar un certificado por QR o código",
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

# Verificar un certificado por QR o código

La pantalla pública comprueba certificados emitidos por Certificate Studio con un código de verificación.

## Requisitos previos

Tener el QR del certificado o su código público UAJ.

## Procedimiento

1. Abre el QR con la cámara y confirma que te lleva al sitio institucional. Para la consulta manual, abre **Verificación pública de certificados**.
2. Escribe el código en **Código de verificación UAJ** y pulsa **Verificar código**.
3. Lee el estado de la pantalla y contrástalo con el documento que recibiste.

## Campos obligatorios

**Código de verificación UAJ** si lo ingresas a mano.

## Validaciones

El verificador normaliza el código y comprueba su formato. El folio y el archivo de formación adjunto a una ficha cumplen otras funciones.

## Resultado esperado

La pantalla indica si el código corresponde a un certificado válido, revocado, de demostración o no encontrado. También distingue formato inválido y error técnico.

## Errores frecuentes y solución

Si falta el código UAJ, consulta al emisor. Si hay error técnico vuelve a intentar más tarde. Comparte el código solo con quien deba verificar el certificado.

## Guías relacionadas

- `pub-perfil`
- `err-publico-verificacion`

## Referencias de código

- [verificar-certificado.html](../../../frontend/verificar-certificado.html)
- [verify.js](../../../frontend/certificate-studio/verify.js)
- [verification-code.js](../../../frontend/certificate-studio/verification-code.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
