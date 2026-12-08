---
{
  "id": "grad-publicar-consulta",
  "titulo": "Hacer una consulta técnica",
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

# Hacer una consulta técnica

El foro publica preguntas técnicas para que otros graduados puedan responder.

## Requisitos previos

Sesión activa. Formula una pregunta que pueda leerse públicamente.

## Procedimiento

1. Abre **Foro de ayuda técnica** y selecciona **Nueva Consulta**.
2. Rellena el título, categoría y detalle. Selecciona tecnologías si ayudan a ubicar el tema.
3. Pulsa **Publicar Consulta**.

## Campos obligatorios

**Título conciso de la consulta** y **Detalle de la consulta**.

## Validaciones

Hasta tres tecnologías vinculadas según la interfaz. Usa una descripción que no revele datos privados ni secretos.

## Resultado esperado

La consulta pasa al listado y puede recibir respuestas.

## Errores frecuentes y solución

Si no se publica, comprueba la sesión y los campos obligatorios. Busca antes un hilo similar.

## Guías relacionadas

- `grad-responder-consulta`
- `grad-participar`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [communityHelpController.js](../../../backend/src/adapters/http/controllers/communityHelpController.js)
