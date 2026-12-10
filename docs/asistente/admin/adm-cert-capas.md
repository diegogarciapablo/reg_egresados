---
{
  "id": "adm-cert-capas",
  "titulo": "Organizar capas y guías en el editor de certificados",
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

# Organizar capas y guías en el editor de certificados

El editor permite mover, alinear y agrupar elementos preservando el diseño.

## Requisitos previos

Abrir una plantilla en **Editor** y tener al menos una capa.

## Procedimiento

1. Selecciona las capas que quieres acomodar en el lienzo o el **Inspector**.
2. Usa las reglas para añadir guías y **Alineación y distribución** cuando corresponda. Usa **Agrupar capas seleccionadas** o **Desagrupar capas** si está disponible.
3. Comprueba el resultado con **Vista previa**. Usa **Deshacer**, **Rehacer** o **Guardar** según lo que necesites.

## Campos obligatorios

Seleccionar la capa o grupo de capas del que quieres ajustar las propiedades.

## Validaciones

Los controles de alineación o agrupación dependen de la selección. Distribuir requiere tres o más capas. Los atajos solo se usan con foco en el editor.

## Resultado esperado

El lienzo y el **Inspector** reflejan las nuevas posiciones. La revisión solo cambia al guardar.

## Errores frecuentes y solución

Si no ves una capa, comprueba la selección, el zoom y la visibilidad. Usa **Deshacer** si necesitas recuperar la posición anterior.

## Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-campos`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [editor.js](../../../frontend/certificate-studio/editor.js)
- [layer-geometry.js](../../../frontend/certificate-studio/layer-geometry.js)
