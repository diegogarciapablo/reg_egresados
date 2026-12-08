---
{
  "id": "adm-comunidad-triaje",
  "titulo": "Revisar una sugerencia del Buzón",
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

# Revisar una sugerencia del Buzón

La bandeja administrativa permite clasificar sugerencias y registrar la respuesta que corresponda.

## Requisitos previos

Sesión administrativa. Tener una sugerencia en la bandeja.

## Procedimiento

1. En **Gestión**, abre **Buzón y Propuestas (Comunidad)**.
2. Abre la sugerencia para ver **Gestionar Sugerencia / Responder**. Revisa el estado y los campos de notas o motivo.
3. Pulsa **Guardar Cambios** y comprueba el estado.

## Campos obligatorios

**Estado de la sugerencia** y el motivo cuando se registra una desestimación que requiera explicación en el flujo.

## Validaciones

Usa los estados que ofrece el formulario. Revisa dónde aparece cada nota antes de tratarla como respuesta pública. La política de respuesta oficial queda PENDIENTE DE CONFIRMACIÓN.

## Resultado esperado

La sugerencia muestra su estado actualizado en la bandeja.

## Errores frecuentes y solución

Si el elemento ya fue revisado por otra persona, recarga la bandeja antes de guardar de nuevo.

## Guías relacionadas

- `adm-comunidad-propuesta`
- `adm-notificaciones`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [voiceRoutes.js](../../../backend/src/adapters/http/routes/voiceRoutes.js)
- [communityVoiceController.js](../../../backend/src/adapters/http/controllers/communityVoiceController.js)
