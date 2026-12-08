---
{
  "id": "grad-publicar-ficha",
  "titulo": "Guardar la ficha y solicitar revisión",
  "modulo": "ficha",
  "acceso": "graduados",
  "permisos": [
    "sesion-activa",
    "titular-cuando-aplica"
  ],
  "ruta": "/fichapersonal",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Guardar la ficha y solicitar revisión

Puedes guardar tu ficha como privada o solicitar que Gestión la revise para publicar.

## Requisitos previos

Sesión activa. Conviene terminar las secciones que quieres mostrar y previsualizarlas.

## Procedimiento

1. Pulsa **Ir a revisión** o avanza con **Continuar →** hasta el guardado final.
2. Pulsa **Guardar todas las modificaciones de la ficha**.
3. Elige **Guardar y mantener la ficha como privada** o **Guardar y solicitar revisión para publicar tu ficha**. Revisa la confirmación.

## Campos obligatorios

Los datos obligatorios de las secciones que guardas.

## Validaciones

El sistema valida los cambios de la ficha y registra el estado de moderación. Solicitar revisión deja la ficha pendiente, con visibilidad privada mientras se revisa.

## Resultado esperado

La ficha queda guardada como privada o pasa a revisión. Los avisos de moderación orientan el siguiente paso.

## Errores frecuentes y solución

Si recibes observaciones, abre **Mi ficha**, corrige lo indicado y solicita revisión de nuevo. PENDIENTE DE CONFIRMACIÓN para un plazo institucional de revisión.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-notificaciones`
- `err-grad-ficha`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
- [moderationService.js](../../../backend/src/application/moderation/moderationService.js)
- [meRoutes.js](../../../backend/src/adapters/http/routes/meRoutes.js)
