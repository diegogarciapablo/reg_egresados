---
{
  "id": "adm-adjuntos",
  "titulo": "Revisar Certificados en Gestión",
  "modulo": "registros",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=certificates",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Revisar Certificados en Gestión

La pantalla muestra los registros existentes vinculados a graduados.

## Requisitos previos

Abrir **Gestión** y elegir **Certificados**.

## Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

## Campos obligatorios

**Título o Programa** y **Orden**.

## Validaciones

Título de hasta 150 caracteres, orden entero y fecha o enlace cuando corresponda. El archivo acompaña una formación existente.

## Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

## Errores frecuentes y solución

Si estás buscando lotes, emisión, QR o revocación, abre **Certificados (Certificate Studio)**.

## Guías relacionadas

- `adm-cert-historial`
- `adm-perfiles-editar`

## Referencias de código

- [admin.html](../../../frontend/admin.html)
- [admin.js](../../../frontend/js/admin.js)
- [adminEntitySchemas.js](../../../backend/src/domain/admin/adminEntitySchemas.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
