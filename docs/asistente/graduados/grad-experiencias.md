---
{
  "id": "grad-experiencias",
  "titulo": "Registrar experiencias laborales y académicas",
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

# Registrar experiencias laborales y académicas

Mi ficha organiza experiencias laborales, académicas y de pre-graduación.

## Requisitos previos

Conocer el puesto o actividad y la organización de cada experiencia.

## Procedimiento

1. Abre **Experiencia Laboral, Académica y Pre-graduación**.
2. Según el tipo, pulsa **+ Agregar laboral**, **+ Agregar académica** o **+ Agregar pre-graduación**.
3. Completa los datos de cada fila y pulsa **Guardar experiencias**.

## Campos obligatorios

Puesto y organización en cada experiencia que se guarde.

## Validaciones

Hasta 20 experiencias entre categorías. El fin no puede ser anterior al inicio. Completa la relación con TI y, si aplica, el motivo que pide el formulario.

## Resultado esperado

Las filas quedan guardadas en su pestaña y pueden usarse en el CV.

## Errores frecuentes y solución

Si el aviso señala una fila o una fecha, corrige esa entrada antes de volver a **Guardar experiencias**.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-formacion`
- `grad-cv`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
