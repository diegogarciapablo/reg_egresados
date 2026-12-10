---
{
  "id": "pub-foro",
  "titulo": "Leer una consulta del foro técnico",
  "modulo": "comunidad",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/comunidad?tab=ayuda",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Leer una consulta del foro técnico

El foro permite consultar preguntas, respuestas y soluciones destacadas.

## Requisitos previos

Ninguno para leer.

## Procedimiento

1. Abre **Foro de ayuda técnica** y elige una consulta.
2. Lee las **Respuestas de graduados** y comprueba si existe una solución destacada.
3. Vuelve con **Volver a consultas**.

## Campos obligatorios

Ninguno.

## Validaciones

Se muestran los hilos disponibles en la plataforma. Publicar o responder requiere sesión.

## Resultado esperado

El hilo muestra las respuestas y resalta la solución marcada cuando existe.

## Errores frecuentes y solución

Un hilo ausente puede haberse consultado con un enlace incompleto. Vuelve a la lista e identifica la pregunta por su título.

## Guías relacionadas

- `pub-propuestas`
- `pub-radiografia`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [communityHelpRoutes.js](../../../backend/src/adapters/http/routes/communityHelpRoutes.js)
