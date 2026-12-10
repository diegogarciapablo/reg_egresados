---
{
  "id": "adm-banner-media",
  "titulo": "Subir y reutilizar imágenes de Banner Studio",
  "modulo": "banners",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=banners",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Subir y reutilizar imágenes de Banner Studio

La biblioteca conserva imágenes reutilizables y sus variantes para el carrusel.

## Requisitos previos

Archivo autorizado. Si lo necesitas como fotografía principal, preparar un formato compatible con el carrusel.

## Procedimiento

1. En **Biblioteca multimedia**, usa **Subir nueva imagen**. Si vas a reutilizar una existente, abre el selector del asistente.
2. En el banner, pulsa **Elegir de la biblioteca multimedia** y selecciona una imagen.
3. Si el flujo presenta **Opciones para publicar el SVG**, elige la opción adecuada, como **Crear WebP para el carrusel**, y revisa la vista previa.

## Campos obligatorios

Imagen principal y nombre para el recurso que se guarda en biblioteca.

## Validaciones

La API acepta variantes raster WebP o PNG según validación y hasta 3 MB por archivo. El editor gestiona la preparación de SVG y las restricciones de publicación. Un recurso en uso queda protegido contra la eliminación.

## Resultado esperado

El recurso aparece en **Biblioteca multimedia** y se puede elegir desde el asistente.

## Errores frecuentes y solución

Si la biblioteca muestra **Imagen Protegida**, identifica los banners o referencias que aún usan el recurso. Si la imagen no es válida, revisa formato y tamaño.

## Guías relacionadas

- `adm-banner-encuadre`
- `adm-banner-conversor`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [svg-publication.js](../../../frontend/banner-studio/js/svg-publication.js)
- [rasterValidation.js](../../../backend/src/application/banner/rasterValidation.js)
