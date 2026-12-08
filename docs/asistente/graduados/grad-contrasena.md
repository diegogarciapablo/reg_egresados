---
{
  "id": "grad-contrasena",
  "titulo": "Cambiar contraseña y cerrar sesión",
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

# Cambiar contraseña y cerrar sesión

Puedes mantener tu contraseña actualizada y cerrar la sesión en un dispositivo compartido.

## Requisitos previos

Sesión activa y conocimiento de la contraseña actual para cambiarla.

## Procedimiento

1. Abre **Mi ficha** y pulsa **Cambiar contraseña**.
2. Rellena el cuadro y pulsa **Actualizar contraseña**.
3. Al terminar, usa **Cerrar sesión** en la navegación si necesitas salir.

## Campos obligatorios

**Contraseña actual**, **Nueva contraseña (mínimo 8 caracteres)** y **Confirmar nueva contraseña**.

## Validaciones

La nueva contraseña debe coincidir con su confirmación y tener 8 a 72 caracteres.

## Resultado esperado

El sistema confirma el cambio. **Cerrar sesión** finaliza el acceso de ese navegador.

## Errores frecuentes y solución

Si no recuerdas la contraseña actual, usa el flujo de recuperación. Si el cuadro queda abierto, **Cancelar** vuelve a la ficha.

## Guías relacionadas

- `grad-confirmar-correo`
- `grad-notificaciones`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
- [ui.js](../../../frontend/js/ui.js)
- [changePassword.js](../../../backend/src/application/auth/changePassword.js)
