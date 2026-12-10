---
{
  "id": "adm-cert-revocar",
  "titulo": "Revocar un certificado oficial",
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

# Revocar un certificado oficial

La revocación cambia el estado de la verificación pública del certificado seleccionado.

## Requisitos previos

Sesión administrativa, certificado emitido identificado y autorización institucional.

## Procedimiento

1. En **Historial**, abre el lote y localiza el certificado.
2. Pulsa **Revocar**, escribe el motivo y revisa el registro antes de pulsar **Confirmar**.
3. Comprueba la indicación de revocación en el historial.

## Campos obligatorios

**Motivo obligatorio** en el cuadro que se abre.

## Validaciones

Revisa que la fila corresponde al certificado correcto. El motivo debe tener entre 4 y 300 caracteres. Las acciones disponibles dependen del estado y del tipo de emisión.

## Resultado esperado

El historial marca el certificado como revocado y el verificador refleja el bloqueo de vigencia.

## Errores frecuentes y solución

Si el control no aparece, comprueba si ya está revocado, si es una demostración o si falta autorización. PENDIENTE DE CONFIRMACIÓN para la política institucional de revocación.

## Guías relacionadas

- `adm-cert-historial`
- `adm-auditoria`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [issuance.js](../../../frontend/certificate-studio/issuance.js)
- [PgCertificateStudioRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgCertificateStudioRepository.js)
