---
{
  "id": "grad-formacion",
  "titulo": "Registrar formación y adjuntar un certificado",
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

# Registrar formación y adjuntar un certificado

El apartado registra títulos, grados y cursos en la ficha. El archivo adjunto sirve como respaldo de la formación.

## Requisitos previos

Tener la información de tu formación y, si quieres adjuntarla, una copia permitida.

## Procedimiento

1. Ve a **Formación Académica y Certificaciones** y pulsa **+ Agregar formación**.
2. Completa el título y el tipo de formación. Agrega institución, fecha o respaldo cuando corresponda.
3. Pulsa **Guardar formación académica**.

## Campos obligatorios

**Título, Grado o Certificado** por fila.

## Validaciones

Hasta 30 registros. El título admite hasta 150 caracteres. El adjunto puede ser PDF, JPEG, PNG o WebP de hasta 10 MB. La fecha y los enlaces se validan cuando se informan.

## Resultado esperado

La formación aparece en la ficha con su archivo o enlace cuando corresponde.

## Errores frecuentes y solución

Si la subida es rechazada, revisa formato y tamaño. Para verificar un certificado emitido con QR, usa el enlace del documento o el verificador desde la navegación principal.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-cv`
- `err-grad-ficha`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
- [meRoutes.js](../../../backend/src/adapters/http/routes/meRoutes.js)
- [CertificateFileStore.js](../../../backend/src/adapters/persistence/filesystem/CertificateFileStore.js)
