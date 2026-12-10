---
{
  "id": "err-adm-banner-version",
  "titulo": "Resolver un conflicto al guardar un banner",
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

# Resolver un conflicto al guardar un banner

El servidor compara la versión que estás editando con el registro vigente.

## Requisitos previos

Banner existente y permiso para editarlo.

## Procedimiento

1. Vuelve a **Mis banners** y recarga el listado.
2. Abre **Editar banner** sobre el registro correcto y revisa el contenido vigente.
3. Reaplica los cambios autorizados, comprueba **Revisión y publicación** y guarda en el estado adecuado.

## Campos obligatorios

Seleccionar el banner que generó el conflicto.

## Validaciones

El guardado, la activación y el orden usan versiones. Con una versión anterior la aplicación devuelve un conflicto.

## Resultado esperado

El listado se recarga y puedes revisar la última versión antes de aplicar los cambios necesarios.

## Errores frecuentes y solución

Si vuelve a ocurrir, coordina la edición con quien opera el mismo banner. No repitas el guardado sin revisar los últimos cambios.

## Guías relacionadas

- `adm-banner-listado`
- `adm-banner-crear`

## Referencias de código

- [studio.html](../../../../frontend/banner-studio/studio.html)
- [admin.js](../../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [PgBannerRepository.js](../../../../backend/src/adapters/persistence/postgres/repositories/PgBannerRepository.js)
