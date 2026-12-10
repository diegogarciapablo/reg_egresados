---
{
  "id": "pub-propuestas",
  "titulo": "Consultar propuestas de Comunidad",
  "modulo": "comunidad",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/comunidad?tab=propuestas",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Consultar propuestas de Comunidad

La pestaña permite leer iniciativas comunitarias, su estado y el apoyo visible.

## Requisitos previos

Ninguno para leer.

## Procedimiento

1. En **Comunidad**, abre **Propuestas y mejoras**.
2. Lee las tarjetas de **Iniciativas Comunitarias** y comprueba el estado que acompaña a cada una.

## Campos obligatorios

Ninguno.

## Validaciones

La votación exige iniciar sesión y cumplir las condiciones de participación. El estado y la posibilidad de apoyo pueden variar.

## Resultado esperado

Se muestra la información publicada de las iniciativas.

## Errores frecuentes y solución

Si el módulo no carga, vuelve a abrir **Propuestas y mejoras**. Si la duda es sobre una iniciativa concreta, consulta su tarjeta vigente.

## Guías relacionadas

- `pub-foro`
- `pub-buzon`
- `pub-radiografia`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [voiceRoutes.js](../../../backend/src/adapters/http/routes/voiceRoutes.js)
