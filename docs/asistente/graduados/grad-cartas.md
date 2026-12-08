---
{
  "id": "grad-cartas",
  "titulo": "Crear, editar e imprimir una carta de presentación",
  "modulo": "cartas",
  "acceso": "graduados",
  "permisos": [
    "sesion-activa",
    "titular-cuando-aplica"
  ],
  "ruta": "/cartas.html",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Crear, editar e imprimir una carta de presentación

La carta sirve para preparar una postulación con los datos y habilidades que elijas.

## Requisitos previos

Sesión activa. Tener los datos de la empresa y del puesto.

## Procedimiento

1. Elige **Nueva carta**, o abre una de **Mis cartas guardadas** para editar.
2. Completa destinatario, remitente y contenido. Usa **Continuar →** o **Ir a guardar** y pulsa **Guardar carta**.
3. Elige **Imprimir / Guardar PDF**, revisa **Antes de imprimir** y pulsa **Continuar e imprimir**.

## Campos obligatorios

**Nombre completo**, **Empresa destino** y **Puesto al que aplicas**.

## Validaciones

Se pueden escoger hasta cinco habilidades destacadas en la interfaz. La API valida nombre, empresa, puesto, correo y fecha cuando corresponden.

## Resultado esperado

La carta queda disponible en **Mis cartas guardadas**. Puedes revisar y guardar una copia en PDF con el diálogo de impresión.

## Errores frecuentes y solución

Si no se guarda, revisa los campos marcados. Antes de imprimir, comprueba que la vista previa corresponde a la carta correcta.

## Guías relacionadas

- `grad-cv`
- `grad-editar-ficha`

## Referencias de código

- [cartas.html](../../../frontend/cartas.html)
- [cartas.js](../../../frontend/js/cartas.js)
- [meRoutes.js](../../../backend/src/adapters/http/routes/meRoutes.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
