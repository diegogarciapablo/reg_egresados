---
{
  "id": "adm-posgrados-avisar",
  "titulo": "Notificar a graduados sobre un posgrado",
  "modulo": "posgrados",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=posgrados",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Notificar a graduados sobre un posgrado

La acción de notificar registra avisos internos sobre un programa.

## Requisitos previos

Programa guardado y autorización institucional del envío.

## Procedimiento

1. Localiza el programa en **Posgrados e Investigación**.
2. Pulsa **Notificar** y lee la confirmación antes de aceptar.
3. Comprueba la fecha de la columna **Notificado** cuando se actualice.

## Campos obligatorios

Identificar el programa correcto y aceptar la confirmación de envío que se muestra.

## Validaciones

El servidor exige permisos de administración. El panel registra cuándo se notificó el programa.

## Resultado esperado

La aplicación informa el número de graduados alcanzados y el panel puede actualizar la fecha de notificación.

## Errores frecuentes y solución

Si el envío falla, revisa el estado del programa y el aviso antes de repetir la operación.

## Guías relacionadas

- `adm-posgrados-programa`
- `adm-notificaciones`

## Referencias de código

- [admin.js](../../../frontend/js/admin.js)
- [posgrado-detalle.js](../../../frontend/js/posgrado-detalle.js)
- [postgraduateController.js](../../../backend/src/adapters/http/controllers/postgraduateController.js)
- [PgPostgraduateRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgPostgraduateRepository.js)
