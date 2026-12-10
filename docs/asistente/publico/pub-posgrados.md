---
{
  "id": "pub-posgrados",
  "titulo": "Buscar un posgrado y abrir su ficha",
  "modulo": "posgrados",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/posgrados",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Buscar un posgrado y abrir su ficha

El catálogo muestra programas publicados y permite abrir su información.

## Requisitos previos

Ninguno para consultar.

## Procedimiento

1. Usa **Buscar programa**, **Tipo de programa**, **Estado** o **Área o Tecnología**.
2. Abre la tarjeta del programa y revisa el detalle, la galería y los enlaces disponibles.
3. Si aparecen, usa **Pre-registro en Línea** o **Descargar Brochure PDF**. El pre-registro puede llevar a otro sitio.

## Campos obligatorios

Ninguno para buscar.

## Validaciones

Los enlaces de contacto y pre-registro solo aparecen cuando el programa los tiene configurados. La disponibilidad se comprueba en el detalle vigente.

## Resultado esperado

El detalle muestra la información y los enlaces publicados para el programa.

## Errores frecuentes y solución

Si no hay coincidencias, amplía los filtros. PENDIENTE DE CONFIRMACIÓN para requisitos o plazos de inscripción que no figuren en la ficha oficial.

## Guías relacionadas

- `pub-portada`
- `pub-directorio`

## Referencias de código

- [posgrados.html](../../../frontend/posgrados.html)
- [posgrado-detalle.html](../../../frontend/posgrado-detalle.html)
- [posgrado-detalle.js](../../../frontend/js/posgrado-detalle.js)
- [postgraduateController.js](../../../backend/src/adapters/http/controllers/postgraduateController.js)
