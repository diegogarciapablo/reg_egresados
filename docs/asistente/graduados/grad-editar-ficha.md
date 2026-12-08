---
{
  "id": "grad-editar-ficha",
  "titulo": "Completar los datos generales de Mi ficha",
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

# Completar los datos generales de Mi ficha

La primera sección reúne identidad, presentación y formas de contacto.

## Requisitos previos

Sesión activa con una ficha de graduado.

## Procedimiento

1. En **Mi ficha**, abre **Información General, Fotografía, Contacto y Redes**.
2. Rellena los campos y, si corresponde, usa **+ Agregar red profesional** para incluir enlaces.
3. Pulsa **Guardar información general**. Si quieres seguir por las demás secciones, usa **Continuar →**.

## Campos obligatorios

En la interfaz se marcan **Nombres**, **Apellidos**, **Año de graduación** y **Correo personal / profesional**. El mes tiene efectos en Comunidad y Radiografía.

## Validaciones

El año debe ser entero de 1950 a 2100. Usa correos válidos y enlaces web. El resumen admite 1.000 caracteres y se pueden guardar hasta 15 enlaces profesionales.

## Resultado esperado

La ficha conserva los datos guardados y se puede consultar con **Previsualizar ficha**.

## Errores frecuentes y solución

Corrige el campo señalado por el aviso. Completa el mes y el resumen si la instalación te indica que faltan para participar.

## Guías relacionadas

- `grad-foto`
- `grad-habilidades`
- `grad-publicar-ficha`
- `grad-cv`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
