---
{
  "id": "adm-comentarios",
  "titulo": "Moderar comentarios y recomendaciones",
  "modulo": "comentarios",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=recommendations",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Moderar comentarios y recomendaciones

Las recomendaciones del perfil se revisan desde el listado de Comentarios.

## Requisitos previos

Tener un comentario registrado y autorización para revisarlo.

## Procedimiento

1. Abre **Comentarios** y localiza el registro.
2. Pulsa **Editar**, revisa el contenido y selecciona el estado previsto en el formulario.
3. Pulsa **Guardar cambios** y comprueba el estado resultante.

## Campos obligatorios

Los campos marcados del formulario incluyen **Autor** y **Mensaje** cuando se edita.

## Validaciones

El estado de moderación admite pendiente, publicado y rechazado. El nombre admite 150 caracteres y el mensaje, 1.500.

## Resultado esperado

El estado del registro se actualiza. El comentario publicado puede mostrarse en la ficha que corresponda.

## Errores frecuentes y solución

Si sigue sin mostrarse, comprueba que quedó publicado y que estás consultando la ficha correcta.

## Guías relacionadas

- `adm-moderar-ficha`
- `adm-auditoria`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
