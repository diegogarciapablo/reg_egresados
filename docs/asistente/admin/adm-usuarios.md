---
{
  "id": "adm-usuarios",
  "titulo": "Cambiar el rol o el estado de un usuario",
  "modulo": "usuarios",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=users",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Cambiar el rol o el estado de un usuario

La pestaña Usuarios y roles permite administrar una cuenta que ya existe.

## Requisitos previos

Identificar la cuenta y tener autorización institucional para cambiar su acceso.

## Procedimiento

1. En **Usuarios y roles**, localiza la cuenta con el filtro del panel.
2. Usa **Hacer admin** o **Pasar a estándar** según el caso. Para otros campos editables, pulsa **Editar** y **Guardar cambios**.
3. Para habilitar o deshabilitar, usa el control de estado de la fila y verifica el aviso.

## Campos obligatorios

Al editar, **Correo** y **Rol** son los campos obligatorios que define la entidad.

## Validaciones

Los roles admitidos son usuario estándar y administrador. El panel de Usuarios no ofrece alta de cuentas. El servidor impide quitarse el rol de administrador o deshabilitar la propia cuenta y mantiene al menos un administrador activo.

## Resultado esperado

La tabla muestra el nuevo rol o estado. Una cuenta inactiva pierde acceso cuando el servidor vuelve a comprobarla.

## Errores frecuentes y solución

Si el cambio se rechaza, revisa la sesión y el mensaje del panel. PENDIENTE DE CONFIRMACIÓN para la política institucional que autoriza asignar o retirar roles.

## Guías relacionadas

- `adm-navegacion`
- `adm-auditoria`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminUseCases.js](../../../backend/src/application/admin/adminUseCases.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
- [auth.js](../../../backend/src/adapters/http/middleware/auth.js)
