---
{
  "id": "err-grad-ficha",
  "titulo": "Corregir un campo que bloquea el guardado de Mi ficha",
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

# Corregir un campo que bloquea el guardado de Mi ficha

El mensaje de guardado puede señalar el nombre del campo y el número de la fila.

## Requisitos previos

Sesión activa y acceso a la ficha que estás editando.

## Procedimiento

1. Lee el aviso de error y vuelve a la sección indicada.
2. Corrige la fila o retira una entrada incompleta que agregaste por error.
3. Usa el guardado de sección o **Guardar todas las modificaciones de la ficha**.

## Campos obligatorios

Dependen de la sección. Una experiencia requiere puesto y organización y un proyecto o formación requiere título.

## Validaciones

Revisa fechas de experiencia, tipos de archivos y enlaces. La primera validación fallida determina el mensaje visible.

## Resultado esperado

Puedes volver a guardar después de corregir el campo y revisar si queda algún aviso.

## Errores frecuentes y solución

Si el problema aparece al guardar todo, guarda la sección indicada por separado para ubicarlo. Conserva el texto del aviso sin incluir información personal cuando pidas ayuda.

## Guías relacionadas

- `grad-experiencias`
- `grad-proyectos`
- `grad-formacion`
- `grad-publicar-ficha`

## Referencias de código

- [dashboard.html](../../../../frontend/dashboard.html)
- [dashboard.js](../../../../frontend/js/dashboard.js)
- [schemas.js](../../../../backend/src/shared/validation/schemas.js)
