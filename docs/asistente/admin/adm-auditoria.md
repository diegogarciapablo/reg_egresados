---
{
  "id": "adm-auditoria",
  "titulo": "Consultar el Registro de Auditoría",
  "modulo": "auditoria",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=audit_logs",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Consultar el Registro de Auditoría

El registro permite reconstruir cambios que la plataforma decidió auditar.

## Requisitos previos

Sesión administrativa y motivo de consulta autorizado.

## Procedimiento

1. Abre **Registro de Auditoría** y localiza la acción mediante el filtro.
2. Contrasta **Fecha y Hora**, **Acción**, **Módulo**, **Estado Anterior** y **Estado Posterior** cuando se muestran.

## Campos obligatorios

Ninguno para consultar.

## Validaciones

Pueden existir datos de operación sensibles. La capacitación se basa en registros sintéticos. PENDIENTE DE CONFIRMACIÓN para declarar el registro inmutable: la entidad no declara `readOnly` en su definición.

## Resultado esperado

Puedes revisar fecha, usuario, rol, acción, módulo y estados cuando están disponibles.

## Errores frecuentes y solución

Una acción ausente puede no estar instrumentada. No deduzcas exhaustividad ni reconstruyas datos personales en el asistente.

## Guías relacionadas

- `adm-usuarios`
- `adm-moderar-ficha`
- `adm-cert-revocar`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
- [PgAuditLogRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgAuditLogRepository.js)
