---
{
  "id": "grad-confirmar-correo",
  "titulo": "Verificar el correo de la cuenta",
  "modulo": "cuenta",
  "acceso": "graduados",
  "permisos": [
    "sesion-activa",
    "titular-cuando-aplica"
  ],
  "ruta": "/fichapersonal",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Verificar el correo de la cuenta

La verificación confirma el acceso al correo de tu cuenta.

## Requisitos previos

Sesión activa y acceso a ese buzón.

## Procedimiento

1. En **Mi ficha**, pulsa **Verificar correo**.
2. Abre el enlace del mensaje recibido y comprueba el resultado de la pantalla.
3. Vuelve con **Ir a Mi Ficha** y confirma la insignia.

## Campos obligatorios

Ninguno en Mi ficha. El enlace del mensaje debe estar vigente.

## Validaciones

El servidor verifica el enlace y aplica la confirmación a la cuenta asociada.

## Resultado esperado

Mi ficha muestra **Correo verificado**.

## Errores frecuentes y solución

Si el enlace está caducado, usa **Solicitar nuevo enlace en Mi Ficha**. Tras un primer intento, la acción de la ficha puede mostrarse como **Reenviar verificación**.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-participar`

## Referencias de código

- [dashboard.js](../../../frontend/js/dashboard.js)
- [verificar-correo.html](../../../frontend/verificar-correo.html)
- [emailVerification.js](../../../backend/src/application/auth/emailVerification.js)
