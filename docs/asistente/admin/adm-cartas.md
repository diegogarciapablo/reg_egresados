---
{
  "id": "adm-cartas",
  "titulo": "Revisar Cartas de presentación en Gestión",
  "modulo": "registros",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=cover_letters",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Revisar Cartas de presentación en Gestión

La pantalla muestra los registros existentes vinculados a graduados.

## Requisitos previos

Abrir **Gestión** y elegir **Cartas de presentación**.

## Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

## Campos obligatorios

**Nombre completo**, **Empresa** y **Puesto**.

## Validaciones

Nombre de hasta 200 caracteres y empresa y puesto de hasta 150. Respeta el formato de correo, fecha y textos de los campos que edites.

## Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

## Errores frecuentes y solución

Si la carta no aparece, revisa el filtro. La creación de cartas corresponde al área de la cuenta.

## Guías relacionadas

- `adm-navegacion`
- `adm-perfiles-editar`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
