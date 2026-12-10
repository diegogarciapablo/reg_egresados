---
{
  "id": "adm-posgrados-imagenes",
  "titulo": "Administrar las imágenes de un posgrado",
  "modulo": "posgrados",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=posgrados",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Administrar las imágenes de un posgrado

La galería acompaña el detalle público del programa y diferencia categorías.

## Requisitos previos

Tener un programa guardado y material autorizado.

## Procedimiento

1. En **Posgrados e Investigación**, pulsa **Imágenes** en la fila. El botón puede mostrar un contador.
2. Selecciona la categoría y el archivo. Pulsa **Subir Imagen** en el cuadro de la fila o **⬆️ Subir Imagen al Programa** si estás en el formulario del programa.
3. Comprueba la miniatura. Usa **Eliminar** solo sobre la imagen autorizada para retirar.

## Campos obligatorios

**Categoría de imagen** y archivo JPEG, PNG o WebP.

## Validaciones

Tamaño de hasta 8 MB por archivo en esta subida. Usar una categoría habilitada para ese recurso.

## Resultado esperado

La galería del programa muestra la imagen cargada y ofrece los controles disponibles para los recursos del programa.

## Errores frecuentes y solución

Si no puedes subir, guarda primero el programa. Si el archivo no se valida, corrige tipo o tamaño.

## Guías relacionadas

- `adm-posgrados-programa`
- `adm-posgrados-avisar`

## Referencias de código

- [admin.js](../../../frontend/js/admin.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
- [PostgraduateImageStore.js](../../../backend/src/adapters/persistence/filesystem/PostgraduateImageStore.js)
