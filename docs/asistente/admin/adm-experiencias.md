---
{
  "id": "adm-experiencias",
  "titulo": "Revisar Experiencias en Gestión",
  "modulo": "registros",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=experiences",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Revisar Experiencias en Gestión

La pantalla muestra los registros existentes vinculados a graduados.

## Requisitos previos

Abrir **Gestión** y elegir **Experiencias**.

## Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

## Campos obligatorios

**Puesto**, **Organización**, **Actual** y **Orden** según el esquema.

## Validaciones

Puesto y organización de hasta 150 caracteres. Usa los formatos y opciones que indica el formulario.

## Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

## Errores frecuentes y solución

Si falta un registro, verifica el graduado y el filtro. El alta se realiza desde Mi ficha.

## Guías relacionadas

- `adm-proyectos`
- `adm-perfiles-editar`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
