---
{
  "id": "adm-banner-crear",
  "titulo": "Crear y publicar un banner",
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

# Crear y publicar un banner

El asistente de Banner Studio guía la creación desde el contenido hasta la publicación.

## Requisitos previos

Rol administrador, mensaje aprobado y una imagen principal. Si vas a añadir una acción, prepara un destino autorizado.

## Procedimiento

1. En **Portada (Banner Studio)**, pulsa **Nuevo banner** o **Crear banner**.
2. En **Contenido**, completa el mensaje. En **Fotografía**, carga una imagen o usa **Elegir de la biblioteca multimedia**. Avanza con **Siguiente paso**.
3. Configura el botón principal o elige **Sin botón**. Si habilitas el secundario, completa también su acción. En **Apariencia** elige los ajustes del banner.
4. Usa el **Editor visual** si necesitas ajustes finos. En **Revisión y publicación**, revisa **Escritorio**, **Tablet**, **Móvil** y **Probar animación**.
5. Pulsa **Guardar como inactivo** o **Guardar y publicar** según el estado autorizado.

## Campos obligatorios

**Categoría o subtítulo**, **Primera línea del título**, **Descripción** y fotografía para un banner nuevo. Si configuras un botón, se requiere texto visible y un destino válido. La segunda línea y ambos botones son opcionales.

## Validaciones

Se valida cada etapa y el destino de los botones. Un destino personalizado requiere una ruta interna válida o una URL HTTP/HTTPS. **Bolsa de trabajo** es un destino bloqueado y marcado como **Próximamente**. La imagen de biblioteca debe existir. El guardado final valida de nuevo el contenido.

## Resultado esperado

**Guardar como inactivo** registra el banner sin mostrarlo en el carrusel. **Guardar y publicar** lo deja activo.

## Errores frecuentes y solución

Si no avanza, completa el campo señalado. Durante la carga de una imagen, espera la confirmación antes de continuar.

## Guías relacionadas

- `adm-banner-encuadre`
- `adm-banner-capas`
- `adm-banner-listado`

## Referencias de código

- [studio.html](../../../frontend/banner-studio/studio.html)
- [admin.js](../../../frontend/banner-studio/js/admin.js)
- [bannerRoutes.js](../../../backend/src/adapters/http/routes/bannerRoutes.js)
- [action-editor.js](../../../frontend/banner-studio/js/action-editor.js)
- [banners.data.js](../../../frontend/banner-studio/js/banners.data.js)
- [bannerValidation.js](../../../backend/src/application/banner/bannerValidation.js)
