---
{
  "id": "pub-recuperar-cuenta",
  "titulo": "Recuperar una contraseña olvidada",
  "modulo": "cuenta",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/recuperar-password.html",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Recuperar una contraseña olvidada

El formulario solicita un enlace para elegir otra contraseña.

## Requisitos previos

Poder revisar el buzón del correo asociado a tu cuenta.

## Procedimiento

1. En **¿Olvidaste tu contraseña?**, introduce el correo y pulsa **Enviar enlace de recuperación**.
2. Abre el enlace recibido, escribe la nueva contraseña dos veces y pulsa **Guardar nueva contraseña**.
3. Usa **← Ir al inicio de sesión**.

## Campos obligatorios

Correo electrónico. En la pantalla del enlace, **Nueva contraseña** y **Confirmar nueva contraseña**.

## Validaciones

El correo debe tener formato válido. Las contraseñas deben coincidir y tener de 8 a 72 caracteres. El enlace debe estar vigente.

## Resultado esperado

Si corresponde, llega un mensaje de recuperación. Después de guardar la nueva contraseña, puedes iniciar sesión con ella.

## Errores frecuentes y solución

Si el enlace está vencido o fue utilizado, solicita uno nuevo. La confirmación genérica de envío no permite deducir si existe una cuenta.

## Guías relacionadas

- `pub-iniciar-sesion`
- `err-publico-acceso`

## Referencias de código

- [recuperar-password.html](../../../frontend/recuperar-password.html)
- [restablecer-password.html](../../../frontend/restablecer-password.html)
- [passwordReset.js](../../../backend/src/application/auth/passwordReset.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
