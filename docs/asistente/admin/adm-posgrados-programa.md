---
{
  "id": "adm-posgrados-programa",
  "titulo": "Crear o editar un programa de posgrado",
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

# Crear o editar un programa de posgrado

Gestión registra ofertas de posgrado y controla su presencia en el catálogo.

## Requisitos previos

Contar con contenido del programa confirmado por el responsable institucional.

## Procedimiento

1. Abre **Posgrados e Investigación** y pulsa **+ Agregar programa de posgrado** para crear o **Editar** para actualizar.
2. Rellena ficha, estado, modalidad, fechas, contacto y otros datos que correspondan.
3. Pulsa **Crear Programa** o **Guardar Cambios**, y comprueba la fila.

## Campos obligatorios

**Título del programa**, **Tipo de programa** y **Descripción general**. El formulario indica requisitos adicionales según los datos que introduces.

## Validaciones

Título desde 3 caracteres y descripción desde 5 en la API. Carga horaria y créditos deben ser enteros positivos si se informan. Correo y enlaces se validan cuando se completan.

## Resultado esperado

El programa queda guardado. Si está activo, puede mostrarse en el catálogo según sus datos publicados.

## Errores frecuentes y solución

Si el programa no aparece, revisa el interruptor de estado. PENDIENTE DE CONFIRMACIÓN para la autorización institucional de publicación y las fechas sin respaldo documental.

## Guías relacionadas

- `adm-posgrados-imagenes`
- `adm-posgrados-avisar`

## Referencias de código

- [admin.js](../../../frontend/js/admin.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
- [postgraduateController.js](../../../backend/src/adapters/http/controllers/postgraduateController.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
