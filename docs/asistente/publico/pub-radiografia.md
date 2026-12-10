---
{
  "id": "pub-radiografia",
  "titulo": "Consultar la Radiografía Laboral",
  "modulo": "radiografia",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/comunidad?tab=radiografia",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Consultar la Radiografía Laboral

La Radiografía muestra indicadores agregados de inserción profesional.

## Requisitos previos

Ninguno.

## Procedimiento

1. Abre **Comunidad** y selecciona **Radiografía laboral**.
2. Consulta el resumen disponible, con áreas, primer empleo y otros indicadores que aparezcan según la muestra.

## Campos obligatorios

Ninguno.

## Validaciones

La pantalla puede reservar resultados por falta de muestra suficiente. El repositorio usa un mínimo de cinco perfiles para habilitar el resultado agregado.

## Resultado esperado

Se muestran los indicadores disponibles y su mensaje de estado actual.

## Errores frecuentes y solución

Si la muestra es insuficiente, utiliza el estado que indica la pantalla. Las cifras cambian y no se usan como hechos permanentes del manual.

## Guías relacionadas

- `pub-propuestas`
- `pub-portada`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [voiceRoutes.js](../../../backend/src/adapters/http/routes/voiceRoutes.js)
- [PgCommunityVoiceRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgCommunityVoiceRepository.js)
