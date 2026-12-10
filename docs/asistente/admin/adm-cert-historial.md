---
{
  "id": "adm-cert-historial",
  "titulo": "Consultar lotes y descargar los resultados de emisión",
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

# Consultar lotes y descargar los resultados de emisión

Historial reúne datos de lotes, sus certificados, resultados y descargas.

## Requisitos previos

Sesión administrativa y lote registrado.

## Procedimiento

1. En **Historial**, busca el lote y abre su detalle.
2. Revisa el estado y los resultados. Usa **Descargar ZIP** o **Informe CSV** si corresponde.
3. En la fila de un certificado, abre **PDF**, **PNG** o **QR** según lo que necesites.

## Campos obligatorios

Ninguno para buscar. Identifica el lote por evento, plantilla o referencia.

## Validaciones

Las descargas y acciones dependen del estado. La vista distingue certificados vigentes, revocados y de demostración. El progreso puede habilitar cancelación o reintento según estado.

## Resultado esperado

Puedes revisar el resultado, descargar el ZIP o informe CSV y usar enlaces PDF, PNG o QR del certificado según disponibilidad.

## Errores frecuentes y solución

Si faltan archivos, comprueba el progreso y el informe. Para repetir un trabajo fallido usa el control del lote cuando esté disponible y evita iniciar un segundo lote sin verificar el primero.

## Guías relacionadas

- `adm-cert-emision-lote`
- `adm-cert-revocar`
- `adm-auditoria`

## Referencias de código

- [studio.js](../../../frontend/certificate-studio/studio.js)
- [certificateStudioRoutes.js](../../../backend/src/adapters/http/routes/certificateStudioRoutes.js)
- [issuance.js](../../../frontend/certificate-studio/issuance.js)
- [PgCertificateStudioRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgCertificateStudioRepository.js)
