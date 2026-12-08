---
{
  "id": "adm-banner-encuadre",
  "titulo": "Ajustar la foto para escritorio, tablet y móvil",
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

# Ajustar la foto para escritorio, tablet y móvil

Una misma foto puede requerir encuadres distintos para que el contenido importante siga visible.

## Requisitos previos

Estar en **Fotografía** con una foto seleccionada.

## Procedimiento

1. En **Fotografía**, elige la imagen y revisa las vistas **Encuadre de escritorio**, **Encuadre de tablet** y **Encuadre móvil**.
2. Usa **Modo de adaptación** y, si corresponde, el recorte personalizado con los controles de posición y zoom.
3. En **Revisión y publicación**, vuelve a comprobar **Escritorio**, **Tablet** y **Móvil**.

## Campos obligatorios

Foto principal al crear. Para ajustar, elegir el dispositivo que quieres revisar.

## Validaciones

Usar formato admitido. El tamaño y los controles de encuadre están sujetos a los límites del estudio.

## Resultado esperado

El paso de revisión muestra el encuadre correspondiente a los tres dispositivos.

## Errores frecuentes y solución

Si una persona u objeto sale cortado, cambia el modo de ajuste o corrige centro y zoom para ese dispositivo antes de publicar.

## Guías relacionadas

- `adm-banner-crear`
- `adm-banner-media`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [photo-framing.js](../../../frontend/banner-studio/js/photo-framing.js)
- [framing-editor.js](../../../frontend/banner-studio/js/framing-editor.js)
