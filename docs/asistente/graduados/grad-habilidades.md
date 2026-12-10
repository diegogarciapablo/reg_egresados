---
{
  "id": "grad-habilidades",
  "titulo": "Guardar habilidades e idiomas en Mi ficha",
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

# Guardar habilidades e idiomas en Mi ficha

La ficha registra habilidades técnicas y personales y permite agregar niveles de idioma.

## Requisitos previos

Sesión activa con ficha.

## Procedimiento

1. En **Habilidades Técnicas y Personales**, selecciona lo que corresponda y pulsa **Guardar habilidades técnicas** o **Guardar habilidades personales** según el grupo.
2. En **Idiomas**, pulsa **+ Agregar idioma** y elige su nivel.
3. Pulsa **Guardar idiomas**.

## Campos obligatorios

Cada idioma agregado requiere elegir idioma y nivel. Las selecciones técnicas y personales pueden quedar vacías.

## Validaciones

La API admite hasta 100 selecciones por catálogo y 10 idiomas. Los niveles definidos son nativo, básico, intermedio y avanzado.

## Resultado esperado

La ficha guarda cada apartado por separado.

## Errores frecuentes y solución

Si un idioma no se guarda, revisa que la fila tenga idioma y nivel. Las entradas disponibles salen de los catálogos.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-participar`
- `grad-cv`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
- [meRoutes.js](../../../backend/src/adapters/http/routes/meRoutes.js)
