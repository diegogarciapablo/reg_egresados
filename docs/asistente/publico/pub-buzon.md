---
{
  "id": "pub-buzon",
  "titulo": "Enviar una sugerencia desde el Buzón",
  "modulo": "comunidad",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/comunidad?tab=buzon",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Enviar una sugerencia desde el Buzón

El buzón recibe aportes sobre la carrera y muestra el Pulso de la Carrera.

## Requisitos previos

Iniciar sesión si quieres pedir una respuesta oficial vinculada a tu cuenta.

## Procedimiento

1. Abre **Buzón de sugerencias y pulso de la carrera**. Lee el **Pulso de la Carrera**.
2. Completa las calificaciones si quieres y elige **Continuar a opinión**.
3. Selecciona la categoría, escribe los dos aportes y define la modalidad de contacto. Pulsa **Enviar al Buzón**.

## Campos obligatorios

**¿Qué mantendrías de la carrera?** y **¿Qué propones cambiar o mejorar?**. La calificación por aspecto es opcional.

## Validaciones

La modalidad anónima no vincula la identidad o correo al mensaje. La respuesta oficial requiere sesión. El límite actual es dos envíos por IP en 24 horas.

## Resultado esperado

El sistema confirma la recepción. Cualquier publicación posterior sigue el proceso de Gestión.

## Errores frecuentes y solución

Si se alcanzó el límite, espera a que pase la ventana. Evita incluir datos de terceros en los campos de opinión.

## Guías relacionadas

- `pub-propuestas`
- `pub-iniciar-sesion`

## Referencias de código

- [comunidad.html](../../../frontend/comunidad.html)
- [comunidad.js](../../../frontend/js/comunidad.js)
- [communityVoiceController.js](../../../backend/src/adapters/http/controllers/communityVoiceController.js)
- [app.js](../../../backend/src/app.js)
