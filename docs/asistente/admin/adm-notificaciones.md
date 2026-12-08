---
{
  "id": "adm-notificaciones",
  "titulo": "Consultar notificaciones registradas desde Gestión",
  "modulo": "notificaciones",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=notifications",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Consultar notificaciones registradas desde Gestión

La tabla administrativa muestra notificaciones registradas. La campana personal sigue operando por cuenta.

## Requisitos previos

Sesión activa con rol administrador.

## Procedimiento

1. Abre **Notificaciones** en **Gestión**.
2. Usa el campo de búsqueda y revisa el estado. Si corresponde, abre **Abrir destino ↗**.

## Campos obligatorios

Ninguno para consultar.

## Validaciones

La entidad Notificaciones está configurada como solo lectura. El enlace de destino conserva sus propios permisos.

## Resultado esperado

Puedes comprobar fecha, destinatario, título, tipo y estado de lectura cuando figuran.

## Errores frecuentes y solución

Si la tabla está vacía, amplía el filtro de gestión. Si la duda es un aviso de posgrado, revisa si el programa registra el envío.

## Guías relacionadas

- `adm-posgrados-avisar`
- `adm-moderar-ficha`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
- [notificationRoutes.js](../../../backend/src/adapters/http/routes/notificationRoutes.js)
