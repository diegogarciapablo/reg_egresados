---
{
  "id": "adm-banner-carrusel",
  "titulo": "Configurar el comportamiento general del carrusel",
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

# Configurar el comportamiento general del carrusel

La configuración general proporciona valores compartidos por la portada.

## Requisitos previos

Sesión de administrador. Conocer los tiempos y preferencias autorizados.

## Procedimiento

1. En Banner Studio, selecciona **Configuración**.
2. Revisa **Permitir reproducción automática**, **Duración predeterminada del banner**, **Duración de la transición**, animación y superposición.
3. Pulsa **Guardar configuración global** y comprueba la portada.

## Campos obligatorios

Elegir los valores de reproducción, duración y apariencia que se van a guardar.

## Validaciones

El intervalo admitido es de 1 a 120 segundos y la transición de 100 a 5.000 milisegundos. La interfaz señala que la reproducción respeta preferencias de movimiento reducido.

## Resultado esperado

Los valores quedan guardados y se pueden contrastar en la portada.

## Errores frecuentes y solución

Si el cambio no parece aplicarse a un banner, revisa si ese banner tiene ajustes propios y abre la portada de nuevo.

## Guías relacionadas

- `adm-banner-listado`
- `adm-banner-crear`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [bannerValidation.js](../../../backend/src/application/banner/bannerValidation.js)
- [carousel.js](../../../frontend/banner-studio/js/carousel.js)
