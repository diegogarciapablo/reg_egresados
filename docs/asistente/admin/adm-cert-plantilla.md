---
{
  "id": "adm-cert-plantilla",
  "titulo": "Diseñar y guardar una plantilla de certificado",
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

# Diseñar y guardar una plantilla de certificado

El editor compone el documento que se reutiliza en la emisión.

## Requisitos previos

Conocer el formato autorizado y tener recursos institucionales aprobados para usar cuando corresponda.

## Procedimiento

1. En **Mis plantillas**, pulsa **Nueva plantilla** y abre el **Editor**.
2. Escribe **Nombre de la plantilla**. Usa **Documento** para configurar formato, márgenes, reglas y sangrado.
3. Añade capas del diseño con los controles del editor. Usa **Vista previa** para revisar con datos ficticios.
4. Pulsa **Guardar** y verifica el mensaje con el número de revisión.

## Campos obligatorios

**Nombre de la plantilla** y campo dinámico obligatorio `nombre`. Una plantilla oficial lista para emitir necesita capa QR visible y código legible según la pantalla de emisión.

## Validaciones

Nombre de hasta 160 caracteres y un máximo de 80 capas. Las capas y campos se validan al guardar. El QR y código de verificación son propios del sistema.

## Resultado esperado

**Guardar** muestra una revisión registrada. La vista con datos ficticios permite inspeccionar la composición.

## Errores frecuentes y solución

Si el lienzo tiene cambios sin guardar tras reabrir, revisa **Recuperar borrador**. Si una capa se sale del diseño, usa guías y vista previa antes de guardar.

## Guías relacionadas

- `adm-cert-campos`
- `adm-cert-media`
- `adm-cert-capas`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [editor.js](../../../frontend/certificate-studio/editor.js)
- [validation.js](../../../backend/src/application/certificate-studio/validation.js)
