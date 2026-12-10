---
{
  "id": "grad-proyectos",
  "titulo": "Añadir proyectos a Mi ficha",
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

# Añadir proyectos a Mi ficha

La ficha permite registrar proyectos realizados y sus enlaces.

## Requisitos previos

Tener el título de cada proyecto que vas a describir.

## Procedimiento

1. Abre **Proyectos Realizados** y pulsa **+ Agregar proyecto**.
2. Escribe **Título** y opcionalmente completa descripción y enlaces.
3. Pulsa **Guardar proyectos**.

## Campos obligatorios

**Título** por cada proyecto.

## Validaciones

Título de hasta 150 caracteres y descripción de hasta 2.000. El enlace del proyecto o repositorio debe ser web válido si se completa. Máximo de 20 proyectos.

## Resultado esperado

Los proyectos se guardan en tu ficha.

## Errores frecuentes y solución

Si falla una fila, revisa el título y el URL que indique el aviso. Quita una fila agregada por error antes de guardar.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-cv`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
