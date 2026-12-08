---
{
  "id": "pub-iniciar-sesion",
  "titulo": "Entrar a Red Alumni",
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

# Entrar a Red Alumni

El inicio de sesión abre el acceso al área de tu cuenta.

## Requisitos previos

Tener una cuenta activa y el correo con que la registraste.

## Procedimiento

1. Escribe el correo y la contraseña en el formulario.
2. Pulsa **Ingresar al sistema**.
3. Abre **Mi ficha** desde la barra superior.

## Campos obligatorios

**Correo electrónico** y **Contraseña**.

## Validaciones

Usa una dirección válida. El servidor comprueba las credenciales y el estado activo.

## Resultado esperado

La navegación de sesión muestra **Mi ficha**, **Cartas de presentación**, la campana y **Cerrar sesión**. **Gestión** se muestra según el rol.

## Errores frecuentes y solución

Si no recuerdas la contraseña, usa **¿Olvidaste tu contraseña?**. Si ya recuerdas la contraseña pero la cuenta no permite el ingreso, el motivo administrativo concreto está PENDIENTE DE CONFIRMACIÓN.

## Guías relacionadas

- `pub-registro`
- `pub-recuperar-cuenta`

## Referencias de código

- [login.html](../../../frontend/login.html)
- [login.js](../../../frontend/js/login.js)
- [loginUser.js](../../../backend/src/application/auth/loginUser.js)
- [ui.js](../../../frontend/js/ui.js)
