---
{
  "id": "adm-banner-capas",
  "titulo": "Ajustar capas en el editor visual de Banner Studio",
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

# Ajustar capas en el editor visual de Banner Studio

El editor permite organizar texto, botones y elementos gráficos sobre el banner.

## Requisitos previos

Tener un borrador en el paso **Editor visual**.

## Procedimiento

1. En **Apariencia**, usa **+ Elegir de biblioteca** o **+ Subir elemento**. Entra con **Posicionar en el Editor Visual (Paso 5)**.
2. En el editor, selecciona la capa y elige **Escritorio**, **Tablet** o **Móvil**. Usa el lienzo o los controles de posición y tamaño.
3. Usa **Subir capa**, **Bajar capa**, **Ocultar**, **Duplicar**, **Restaurar posición** o los centrados según lo que necesites.
4. Revisa **Vista limpia**, **Guías y zonas seguras** o **Pantalla completa**. Sal del editor y revisa el resultado antes del guardado final.

## Campos obligatorios

Seleccionar una capa para modificar sus controles.

## Validaciones

Hasta 20 capas gráficas en el contrato de la API. Copiar la posición desde escritorio requiere elegir el dispositivo de destino. Las referencias fijas del carrusel tienen su propio tratamiento.

## Resultado esperado

La vista previa refleja posición, tamaño, orden u opacidad por dispositivo según el ajuste.

## Errores frecuentes y solución

Si una capa desaparece, revisa su visibilidad, orden y dispositivo. **Deshacer** y **Rehacer** ayudan a corregir un cambio reciente.

## Guías relacionadas

- `adm-banner-crear`
- `adm-banner-encuadre`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [banner-layers.js](../../../frontend/banner-studio/js/banner-layers.js)
- [bannerValidation.js](../../../backend/src/application/banner/bannerValidation.js)
