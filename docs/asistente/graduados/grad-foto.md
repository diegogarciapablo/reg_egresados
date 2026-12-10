---
{
  "id": "grad-foto",
  "titulo": "Subir y encuadrar la foto de perfil",
  "modulo": "ficha",
  "acceso": "graduados",
  "permisos": [
    "sesion-activa",
    "titular-cuando-aplica"
  ],
  "ruta": "/fichapersonal",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Subir y encuadrar la foto de perfil

La foto guardada se usa en la ficha y puede ser un requisito de participación comunitaria.

## Requisitos previos

Tener una imagen propia y permiso para usarla.

## Procedimiento

1. En **Mi ficha**, pulsa **Subir foto**. Usa **Encuadrar foto** si ya tienes una.
2. Ajusta el encuadre y el **Zoom**. Pulsa **Guardar foto**.
3. Comprueba la miniatura antes de seguir a otra sección.

## Campos obligatorios

Archivo de imagen al subir una foto.

## Validaciones

JPEG, PNG o WebP de hasta 5 MB y con contenido de imagen válido según la subida de ficha.

## Resultado esperado

La ficha muestra la foto recortada. **Quitar foto** permite retirarla.

## Errores frecuentes y solución

Si no se carga, verifica el tipo y tamaño. Si queda descentrada, vuelve a **Encuadrar foto** y usa **Centrar**.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-participar`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
- [meRoutes.js](../../../backend/src/adapters/http/routes/meRoutes.js)
- [ProfilePhotoStore.js](../../../backend/src/adapters/persistence/filesystem/ProfilePhotoStore.js)
