---
{
  "id": "adm-cert-galeria",
  "titulo": "Localizar y administrar plantillas de Certificate Studio",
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

# Localizar y administrar plantillas de Certificate Studio

El centro de control y la galería dan acceso a plantillas, editor, importación, emisión e historial.

## Requisitos previos

Sesión administrativa.

## Procedimiento

1. Abre **Certificados (Certificate Studio)** y revisa **Centro de control**.
2. En **Mis plantillas**, busca por nombre y revisa estado, categoría u orden.
3. Usa **Nueva plantilla** o el menú de la tarjeta para **Vista previa**, duplicación, cambio de nombre, **Archivar** o **Restaurar** cuando corresponda. Si aparece **Eliminar plantilla**, lee la confirmación.

## Campos obligatorios

Ninguno para explorar. Una plantilla nueva necesita un nombre al guardar.

## Validaciones

Las acciones disponibles dependen del estado y uso de la plantilla. La demostración tiene un estado y un propósito distintos de una emisión oficial.

## Resultado esperado

Puedes abrir la plantilla correcta o confirmar su cambio de estado en la galería.

## Errores frecuentes y solución

Si no aparece una plantilla, ajusta el filtro de estado o categoría y el texto de búsqueda.

## Guías relacionadas

- `adm-cert-plantilla`
- `adm-cert-importar`
- `adm-cert-historial`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [dashboard.js](../../../frontend/certificate-studio/dashboard.js)
- [gallery.js](../../../frontend/certificate-studio/gallery.js)
