---
{
  "id": "adm-banner-conversor",
  "titulo": "Convertir una imagen antes de usarla en un banner",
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

# Convertir una imagen antes de usarla en un banner

El conversor prepara imágenes en el navegador y permite comparar el resultado con el original.

## Requisitos previos

Tener una imagen autorizada y un navegador que ejecute el conversor.

## Procedimiento

1. Abre **Conversor de imágenes**, selecciona o arrastra el archivo y elige formato y resolución.
2. Ajusta la calidad o los parámetros de vectorización, y activa la preparación visual si necesitas encuadre o relleno.
3. Pulsa **Convertir**. Usa la comparación y **Zoom sincronizado**.
4. Selecciona **Descargar resultado**, **Descargar ZIP (3 archivos)**, **Guardar en biblioteca** o **Usar en banner** cuando corresponda.

## Campos obligatorios

Archivo de origen y **Formato de salida**. Los ajustes adicionales dependen del formato.

## Validaciones

La opción de paquete responsive produce tres archivos WebP y la vectorización usa VTracer. Comprueba el resultado antes de elegir guardar o usar en un banner.

## Resultado esperado

Obtienes una descarga o puedes pasar el archivo a otro paso del estudio.

## Errores frecuentes y solución

Si la conversión no termina, prueba otra resolución o un archivo compatible y usa **Cancelar** en la operación cuando esté disponible.

## Guías relacionadas

- `adm-banner-media`
- `adm-banner-crear`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [image-converter.js](../../../frontend/banner-studio/js/image-converter.js)
- [image-comparison.js](../../../frontend/banner-studio/js/image-comparison.js)
