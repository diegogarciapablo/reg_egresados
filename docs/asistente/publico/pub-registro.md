---
{
  "id": "pub-registro",
  "titulo": "Crear una cuenta de graduado",
  "modulo": "cuenta",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/registro.html",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Crear una cuenta de graduado

El registro crea una cuenta de graduado y una ficha inicialmente privada.

## Requisitos previos

Tener acceso al correo que se usará para la cuenta y leer los términos.

## Procedimiento

1. Entra por **Crear cuenta** o abre la ruta de registro.
2. Completa los datos por etapas con **Continuar →**. Usa **← Anterior** para corregir.
3. Marca la aceptación de **Términos y Condiciones de la Red Alumni** y elige **Crear mi cuenta**.

## Campos obligatorios

**Nombres**, **Apellidos**, **Año de graduación**, **Correo electrónico**, **Contraseña** y aceptación de los términos en el formulario.

## Validaciones

Año entero entre 1950 y 2100 en la API. Correo válido. Contraseña de 8 a 72 caracteres en la validación del servidor. Un correo registrado no puede duplicarse.

## Resultado esperado

Se crea la cuenta y la ficha privada. La verificación de correo se gestiona desde Mi ficha si está pendiente.

## Errores frecuentes y solución

Si el correo ya existe, recupera la contraseña desde el inicio de sesión. Corrige el campo señalado si el formulario no avanza.

## Guías relacionadas

- `pub-iniciar-sesion`
- `pub-recuperar-cuenta`

## Referencias de código

- [registro.html](../../../frontend/registro.html)
- [registro.js](../../../frontend/js/registro.js)
- [registerUser.js](../../../backend/src/application/auth/registerUser.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
