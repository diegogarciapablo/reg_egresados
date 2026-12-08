---
{
  "id": "adm-banner-listado",
  "titulo": "Editar, activar, ordenar o retirar un banner",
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

# Editar, activar, ordenar o retirar un banner

El listado controla qué banners están activos y su orden de aparición.

## Requisitos previos

Tener el banner guardado y autorización para cambiar la portada.

## Procedimiento

1. Entra a **Mis banners** y localiza la tarjeta.
2. Usa **Editar banner** para cambiar el contenido. Usa el control **Activar banner** o **Desactivar banner** según el estado.
3. Usa el control de arrastre del listado para reordenar. Para retirar definitivamente un banner autorizado, usa **Eliminar banner** y lee el cuadro antes de confirmar **Eliminar definitivamente**.
4. Comprueba el orden y los banners activos en la portada.

## Campos obligatorios

Seleccionar el banner correcto. Una eliminación exige confirmar la operación.

## Validaciones

El servidor controla revisiones para cambios simultáneos de guardado y orden. Un error de versión requiere recargar antes de volver a editar.

## Resultado esperado

El listado muestra estado y orden actualizados. Los banners inactivos quedan fuera del carrusel público.

## Errores frecuentes y solución

Si otro administrador actualizó el banner, recarga la lista y revisa las diferencias. Eliminar definitivamente requiere confirmación.

## Guías relacionadas

- `adm-banner-crear`
- `adm-banner-carrusel`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [PgBannerRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgBannerRepository.js)
