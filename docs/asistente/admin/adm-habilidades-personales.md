---
{
  "id": "adm-habilidades-personales",
  "titulo": "Mantener el catálogo de habilidades personales",
  "modulo": "catalogos",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=soft_skills",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Mantener el catálogo de habilidades personales

El catálogo de habilidades personales alimenta las opciones de Mi ficha.

## Requisitos previos

Conocer el nombre autorizado de la habilidad.

## Procedimiento

1. Abre **Habilidades Personales** y pulsa **+ Agregar habilidad personal** o **Editar**.
2. Completa los campos y pulsa **Crear registro** o **Guardar cambios**.
3. Revisa el estado de la fila.

## Campos obligatorios

**Nombre** e identificador **Slug** en el esquema. El servidor puede derivar el slug a partir del nombre al crear.

## Validaciones

Nombre e identificador de hasta 100 caracteres. Comprueba posibles duplicados antes de crearlos.

## Resultado esperado

La habilidad aparece en la tabla. El estado determina si permanece habilitada como opción.

## Errores frecuentes y solución

Si el nombre ya existe, usa **Editar** sobre la entrada correcta o revisa su estado.

## Guías relacionadas

- `adm-tecnologias`
- `adm-navegacion`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
