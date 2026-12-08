---
{
  "id": "<prefijo-de-acceso>-<tarea>",
  "titulo": "<verbo y resultado>",
  "modulo": "<identificador-del-catalogo>",
  "acceso": "<publico|graduados|admin>",
  "permisos": ["<permiso-requerido>"],
  "ruta": "<ruta-real-del-catalogo-del-ambito>",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "<commit-verificado>"
}
---

# Título de la tarea

Explica qué puede lograr la persona y cuándo usar esta pantalla.

## Requisitos previos

Detalla rol, sesión, estado del elemento y preparativos necesarios. Si hace falta un archivo de ejemplo, debe ser sintético.

## Procedimiento

1. Indica por dónde entrar y el nombre exacto de la pantalla.
2. Describe una acción por paso y escribe los controles tal como aparecen. Para un control de icono, usa el texto accesible o el título real.
3. Explica cómo comprobar el resultado y advierte si una acción requiere confirmación o tiene efecto sobre otros usuarios.

## Campos obligatorios

Enumera los campos obligatorios de esa tarea. Si no hay, escribe «Ninguno».

## Validaciones

Incluye límites, formatos, estados, permisos y respuestas de error que estén respaldados por la interfaz o el servidor. Identifica discrepancias y marca **PENDIENTE DE CONFIRMACIÓN** para afirmaciones sin respaldo.

## Resultado esperado

Describe qué cambia y qué podrá observar la persona.

## Errores frecuentes y solución

Indica el síntoma, qué comprobar y la acción segura para continuar.

## Guías relacionadas

- `<id-de-guia-del-mismo-ambito>`

## Referencias de código

Incluye enlaces relativos a archivos de interfaz, validación y autorización que sustenten los pasos. Añade procedencia y referencia institucional verificable cuando corresponda.

## Control editorial

Mantén la versión anterior y el historial en el repositorio. La revisión editorial añade responsable, referencia de aprobación y fecha antes de cambiar el estado a `aprobada`. La plantilla queda fuera de cualquier corpus.
