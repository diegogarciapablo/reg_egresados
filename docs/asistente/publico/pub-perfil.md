---
{
  "id": "pub-perfil",
  "titulo": "Consultar una ficha y dejar una recomendación",
  "modulo": "directorio",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/directorio",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Consultar una ficha y dejar una recomendación

Una ficha disponible muestra los apartados que la persona ha incorporado y puede recibir comentarios.

## Requisitos previos

Localizar una ficha en el Directorio o contar con un enlace válido.

## Procedimiento

1. Abre la ficha para consultar experiencia, formación, habilidades y enlaces disponibles.
2. Si quieres un CV, elige **Descargar CV en PDF** y usa **Imprimir / Guardar en PDF** en la vista previa.
3. Para recomendar, abre **Dejar un Comentario**, completa el formulario y elige **Enviar comentario**.

## Campos obligatorios

Para un comentario se requieren nombre del autor y mensaje. El cargo es opcional.

## Validaciones

El nombre admite hasta 150 caracteres y el mensaje hasta 1.500. Una ficha privada solo está disponible a su titular o a un administrador. Las recomendaciones pasan por moderación.

## Resultado esperado

Puedes leer la ficha, usar **Descargar CV en PDF** o enviar un comentario que queda pendiente de revisión.

## Errores frecuentes y solución

Si la ficha no aparece, verifica el enlace o vuelve al Directorio. Que un comentario no se vea de inmediato puede indicar que está pendiente.

## Guías relacionadas

- `pub-directorio`
- `pub-verificar-certificado`

## Referencias de código

- [perfil.html](../../../frontend/perfil.html)
- [perfil-publico.js](../../../frontend/js/perfil-publico.js)
- [getPublicProfile.js](../../../backend/src/application/graduate/getPublicProfile.js)
- [manageRecommendations.js](../../../backend/src/application/recommendation/manageRecommendations.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
