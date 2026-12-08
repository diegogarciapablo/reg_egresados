---
{
  "id": "grad-notificaciones",
  "titulo": "Leer notificaciones de tu cuenta",
  "modulo": "notificaciones",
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

# Leer notificaciones de tu cuenta

La campana reúne avisos de tu cuenta, como cambios de moderación o participación en el foro.

## Requisitos previos

Sesión activa.

## Procedimiento

1. Abre la campana en la barra superior.
2. Selecciona un aviso para consultarlo o ir a su enlace cuando esté disponible.
3. Pulsa **Marcar todas como leídas** si quieres limpiar el contador de pendientes.

## Campos obligatorios

Ninguno.

## Validaciones

Solo se consultan las notificaciones de la sesión. Un destino puede pedir permisos adicionales.

## Resultado esperado

Se muestra el contador de pendientes. El listado permite seguir los enlaces y actualizar el estado de lectura.

## Errores frecuentes y solución

Si no ves la campana, confirma que tienes sesión y que la barra se cargó. Los mensajes de correo y la bandeja tienen flujos distintos.

## Guías relacionadas

- `grad-publicar-ficha`
- `grad-responder-consulta`

## Referencias de código

- [ui.js](../../../frontend/js/ui.js)
- [notificationRoutes.js](../../../backend/src/adapters/http/routes/notificationRoutes.js)
- [notificationService.js](../../../backend/src/application/notification/notificationService.js)
