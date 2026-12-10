---
{
  "id": "adm-tecnologias",
  "titulo": "Mantener el catálogo de habilidades técnicas",
  "modulo": "catalogos",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=technologies",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Mantener el catálogo de habilidades técnicas

El catálogo aporta opciones a fichas y filtros.

## Requisitos previos

Conocer el nombre autorizado de la tecnología.

## Procedimiento

1. Abre **Habilidades técnicas**. Usa **+ Agregar tecnologia** para una entrada nueva o **Editar** para una existente.
2. Completa el formulario y pulsa **Crear registro** o **Guardar cambios**.
3. Comprueba que queda en el estado previsto.

## Campos obligatorios

**Nombre** e identificador **Slug** en el esquema. El servidor puede derivar el slug a partir del nombre al crear.

## Validaciones

Nombre e identificador de hasta 80 caracteres. Si ya existe un identificador equivalente, revisa antes de crear otro.

## Resultado esperado

La nueva opción o actualización se muestra en la tabla. El control de estado permite retirar o reactivar una opción.

## Errores frecuentes y solución

Si una tecnología parece duplicada, busca la entrada existente. No se comprobó un editor administrativo de idiomas en esta navegación.

## Guías relacionadas

- `adm-habilidades-personales`
- `adm-navegacion`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
