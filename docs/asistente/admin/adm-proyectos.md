---
{
  "id": "adm-proyectos",
  "titulo": "Revisar Proyectos en Gestión",
  "modulo": "registros",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=projects",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Revisar Proyectos en Gestión

La pantalla muestra los registros existentes vinculados a graduados.

## Requisitos previos

Abrir **Gestión** y elegir **Proyectos**.

## Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

## Campos obligatorios

**Título** y **Orden**.

## Validaciones

Título de hasta 150 caracteres, orden entero y URL web cuando corresponda.

## Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

## Errores frecuentes y solución

Si no encuentras el registro, ajusta el filtro. El alta se realiza desde Mi ficha.

## Guías relacionadas

- `adm-experiencias`
- `adm-perfiles-editar`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
