---
{
  "id": "adm-moderar-ficha",
  "titulo": "Revisar y moderar una ficha profesional",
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

# Revisar y moderar una ficha profesional

La revisión editorial puede aprobar una ficha o devolverla con observaciones al graduado.

## Requisitos previos

Tener rol de administrador y una ficha para revisar.

## Procedimiento

1. En **Perfiles**, pulsa **Revisar Ficha** en la fila.
2. Revisa la información y usa **Enviar observación al graduado** si necesita correcciones.
3. Para aprobar, revisa **Publicar en el directorio público** o **Mantener como ficha privada** y pulsa **Guardar y Aprobar Ficha**.

## Campos obligatorios

Texto de observación cuando se devuelve. En la aprobación, decidir el estado de visibilidad que corresponde.

## Validaciones

La devolución exige observaciones. El servidor registra la decisión y aplica la visibilidad seleccionada.

## Resultado esperado

La ficha queda aprobada o con observaciones. El flujo genera un aviso interno y, cuando procede, correo.

## Errores frecuentes y solución

Si la ficha no corresponde, vuelve a **Perfiles**. Si se mantiene privada tras aprobarla, revisa el selector de publicación. PENDIENTE DE CONFIRMACIÓN para criterios editoriales institucionales no codificados.

## Guías relacionadas

- `adm-perfiles-editar`
- `adm-notificaciones`
- `adm-auditoria`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
- [perfil-publico.js](../../../frontend/js/perfil-publico.js)
- [moderationService.js](../../../backend/src/application/moderation/moderationService.js)
