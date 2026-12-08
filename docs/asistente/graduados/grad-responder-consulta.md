---
{
  "id": "grad-responder-consulta",
  "titulo": "Responder una consulta y marcar su solución",
  "modulo": "comunidad",
  "acceso": "graduados",
  "permisos": [
    "sesion-activa",
    "titular-cuando-aplica"
  ],
  "ruta": "/comunidad?tab=ayuda",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Responder una consulta y marcar su solución

Las respuestas se muestran en el hilo. Su autor puede marcar una respuesta como solución.

## Requisitos previos

Sesión activa. Para marcar la solución, ser autor de la consulta.

## Procedimiento

1. Abre una consulta y escribe en **Tu respuesta**.
2. Pulsa **Publicar Respuesta**.
3. En tu propia consulta, usa **✓ Marcar como solución útil** junto a la respuesta que corresponda.

## Campos obligatorios

Texto de **Tu respuesta** para publicar.

## Validaciones

La respuesta no puede quedar vacía. El servidor comprueba la propiedad del hilo antes de aceptar una solución.

## Resultado esperado

La respuesta se publica. Si se marca una solución, se muestra destacada y se notifica según el flujo del foro.

## Errores frecuentes y solución

Si no aparece **✓ Marcar como solución útil**, revisa si ese hilo es tuyo o si la respuesta ya está marcada.

## Guías relacionadas

- `grad-publicar-consulta`
- `grad-notificaciones`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [communityHelpController.js](../../../backend/src/adapters/http/controllers/communityHelpController.js)
