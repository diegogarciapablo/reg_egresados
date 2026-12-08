---
{
  "id": "adm-perfiles-editar",
  "titulo": "Editar datos de un perfil desde Gestión",
  "modulo": "perfiles",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=graduates",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Editar datos de un perfil desde Gestión

La tabla permite corregir campos administrativos y gestionar la condición Docente.

## Requisitos previos

Identificar el perfil con el registro autorizado.

## Procedimiento

1. Ve a **Perfiles**, busca el registro y pulsa **Editar**.
2. Corrige los campos autorizados. Usa el control **Docente** de la fila cuando corresponda.
3. Pulsa **Guardar cambios** y revisa la confirmación.

## Campos obligatorios

En el formulario de entidad, código, nombres, apellidos, año de egreso y visibilidad son obligatorios según el esquema.

## Validaciones

Respeta longitudes y opciones del formulario. La visibilidad admite público, solo con enlace o privado. La vista de revisión conduce al flujo de moderación.

## Resultado esperado

El panel refleja los datos guardados y la insignia Docente cuando procede.

## Errores frecuentes y solución

Para aprobar o devolver una ficha, usa el flujo de revisión. Cambia la visibilidad solo con autorización y confirma el estado de la ficha.

## Guías relacionadas

- `adm-moderar-ficha`
- `adm-usuarios`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
