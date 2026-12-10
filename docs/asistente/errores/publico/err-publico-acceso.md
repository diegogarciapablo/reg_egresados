---
{
  "id": "err-publico-acceso",
  "titulo": "Resolver un problema de acceso o recuperación",
  "modulo": "cuenta",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/login.html",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Resolver un problema de acceso o recuperación

Comprueba en qué etapa falla el acceso antes de pedir un enlace nuevo.

## Requisitos previos

Conocer el correo que intentas usar.

## Procedimiento

1. Revisa el correo escrito y vuelve a intentar con **Ingresar al sistema**.
2. Si olvidaste la contraseña, pulsa **¿Olvidaste tu contraseña?** y después **Enviar enlace de recuperación**.
3. Si recibes un aviso de enlace inválido, genera otro desde el formulario de recuperación.

## Campos obligatorios

Correo y contraseña para entrar. Solo correo para solicitar recuperación.

## Validaciones

El formulario valida el correo y el servidor comprueba cuenta y credenciales. La respuesta de recuperación evita confirmar si el correo está registrado.

## Resultado esperado

Se recupera el acceso si el servicio entrega un enlace utilizable o se identifica el campo que falta.

## Errores frecuentes y solución

Si no llega el correo, revisa spam y que el correo escrito sea correcto. PENDIENTE DE CONFIRMACIÓN para un canal institucional de soporte.

## Guías relacionadas

- `pub-iniciar-sesion`
- `pub-recuperar-cuenta`

## Referencias de código

- [login.html](../../../../frontend/login.html)
- [recuperar-password.html](../../../../frontend/recuperar-password.html)
- [loginUser.js](../../../../backend/src/application/auth/loginUser.js)
- [passwordReset.js](../../../../backend/src/application/auth/passwordReset.js)
