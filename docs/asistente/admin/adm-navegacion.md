---
{
  "id": "adm-navegacion",
  "titulo": "Entrar a Gestión y localizar un módulo",
  "modulo": "gestion",
  "acceso": "admin",
  "permisos": [
    "sesion-activa",
    "rol-admin"
  ],
  "ruta": "/admin.html?entity=graduates",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Entrar a Gestión y localizar un módulo

Gestión reúne tablas de administración, estudios y el acceso a Comunidad.

## Requisitos previos

Sesión activa y rol de administrador.

## Procedimiento

1. Abre **Gestión** en la barra superior. En móvil, despliega primero la navegación.
2. Elige una entrada, por ejemplo **Perfiles**. Usa el nombre completo para distinguir **Certificados (Certificate Studio)** de **Certificados**.
3. Para el buzón y las propuestas, usa **Buzón y Propuestas (Comunidad)**.

## Campos obligatorios

Ninguno.

## Validaciones

El servidor valida el rol en las rutas protegidas. Cargar una página estática no concede permisos.

## Resultado esperado

Se abre el módulo seleccionado. **Créditos del proyecto** abre un cuadro desde el mismo menú.

## Errores frecuentes y solución

Si no aparece **Gestión**, comprueba la sesión y el rol por el procedimiento institucional. PENDIENTE DE CONFIRMACIÓN para el canal de escalamiento.

## Guías relacionadas

- `adm-usuarios`
- `adm-moderar-ficha`
- `adm-comunidad-triaje`

## Referencias de código

- [ui.js](../../../frontend/js/ui.js)
- [admin.js](../../../frontend/js/admin.js)
- [auth.js](../../../backend/src/adapters/http/middleware/auth.js)
- [adminRoutes.js](../../../backend/src/adapters/http/routes/adminRoutes.js)
