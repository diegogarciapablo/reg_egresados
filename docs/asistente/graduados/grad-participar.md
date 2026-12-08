---
{
  "id": "grad-participar",
  "titulo": "Habilitar la participación y apoyar una propuesta",
  "modulo": "comunidad",
  "acceso": "graduados",
  "permisos": [
    "sesion-activa",
    "elegibilidad-comunidad"
  ],
  "ruta": "/comunidad?tab=propuestas",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Habilitar la participación y apoyar una propuesta

Las iniciativas permiten registrar apoyo cuando tu perfil cumple los requisitos.

## Requisitos previos

Cuenta de graduado con correo verificado, foto, resumen, año y mes de graduación y una habilidad técnica o personal. Gestión dispone de la excepción que define el sistema.

## Procedimiento

1. Abre **Propuestas y mejoras** y localiza la propuesta.
2. Pulsa **▲ Apoyar** si está disponible.
3. Comprueba la confirmación antes de cerrar la pantalla.

## Campos obligatorios

No se llena otro formulario para apoyar.

## Validaciones

El mismo usuario no puede repetir el apoyo de una propuesta dentro de la ventana semanal que aplica el sistema.

## Resultado esperado

El botón cambia a **✓ Apoyaste** cuando se registra el apoyo.

## Errores frecuentes y solución

Si no cumples la condición, el aviso indica qué falta. Usa **Completar mi perfil** y guarda antes de volver.

## Guías relacionadas

- `grad-confirmar-correo`
- `grad-habilidades`
- `grad-publicar-consulta`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [profileEligibility.js](../../../backend/src/application/communityVoice/profileEligibility.js)
- [communityVoiceController.js](../../../backend/src/adapters/http/controllers/communityVoiceController.js)
