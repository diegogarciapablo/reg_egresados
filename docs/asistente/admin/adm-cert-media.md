---
{
  "id": "adm-cert-media",
  "titulo": "Cargar e insertar recursos institucionales en certificados",
  "modulo": "certificados-studio",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=certificate-studio",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Cargar e insertar recursos institucionales en certificados

La biblioteca clasifica fondos, logos, firmas, sellos, marcos y otros elementos reutilizables.

## Requisitos previos

Tener un recurso autorizado para el uso institucional solicitado. Firmas y sellos son recursos protegidos.

## Procedimiento

1. En **Biblioteca multimedia**, selecciona la categoría y el archivo y pulsa **Subir recursos**.
2. Busca el recurso por nombre o categoría. Usa **Renombrar** si procede.
3. En **Editor**, abre el control de imágenes, logos y marcos, firmas, sellos o fondo, según corresponda, e inserta el recurso autorizado.

## Campos obligatorios

**Categoría de destino** y **Archivos de imagen** en la carga.

## Validaciones

PNG, JPEG o WebP de hasta 8 MB por archivo. Un recurso en uso en una plantilla o revisión no se puede eliminar.

## Resultado esperado

El recurso aparece en su categoría y se puede insertar en el editor desde el grupo correspondiente.

## Errores frecuentes y solución

Si la eliminación está deshabilitada, revisa si el recurso está asociado a una plantilla o revisión. Si no carga, comprueba formato, tamaño y dimensiones.

## Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-capas`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [media-library.js](../../../frontend/certificate-studio/media-library.js)
- [editor.js](../../../frontend/certificate-studio/editor.js)
- [media.js](../../../backend/src/application/certificate-studio/media.js)
