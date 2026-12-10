---
{
  "id": "adm-comunidad-propuesta",
  "titulo": "Promover una sugerencia a propuesta comunitaria",
  "modulo": "comunidad",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/comunidad?tab=gestion",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Promover una sugerencia a propuesta comunitaria

Las sugerencias que Gestión considera oportunas pueden convertirse en una propuesta para votación.

## Requisitos previos

Sugerencia disponible para promover y autorización para publicar la propuesta.

## Procedimiento

1. Localiza la sugerencia y abre **Promover a Propuesta Comunitaria**.
2. Revisa el texto sugerido, el alcance y la categoría.
3. Pulsa **Publicar Propuesta para Votación** y verifica la publicación prevista.

## Campos obligatorios

**Título de la propuesta** y **Descripción / Justificación de la propuesta**.

## Validaciones

Revisa categoría y alcance. La visibilidad del nuevo contenido depende de su publicación y estado.

## Resultado esperado

La propuesta puede verse en **Propuestas y mejoras** cuando se publica.

## Errores frecuentes y solución

Si no se crea, comprueba que los dos campos obligatorios tienen contenido. El backend permite actualizar propuestas, pero el procedimiento completo de edición desde UI se deja PENDIENTE DE CONFIRMACIÓN.

## Guías relacionadas

- `adm-comunidad-triaje`
- `adm-navegacion`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [voiceRoutes.js](../../../backend/src/adapters/http/routes/voiceRoutes.js)
- [communityVoiceController.js](../../../backend/src/adapters/http/controllers/communityVoiceController.js)
