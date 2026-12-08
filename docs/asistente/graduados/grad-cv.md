---
{
  "id": "grad-cv",
  "titulo": "Exportar Mi ficha como CV en PDF",
  "modulo": "cv",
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

# Exportar Mi ficha como CV en PDF

El sistema arma una vista imprimible con los datos de tu ficha.

## Requisitos previos

Guardar primero las secciones que quieres incluir.

## Procedimiento

1. Pulsa **Exportar CV (PDF)** en **Mi ficha**.
2. Revisa la **Vista Previa de Currículum Vitae**.
3. Pulsa **Imprimir / Guardar en PDF** y elige el destino para guardar como PDF.

## Campos obligatorios

Ninguno adicional para exportar.

## Validaciones

La vista se arma con los apartados de la ficha. Guardar el PDF depende del diálogo de impresión del navegador.

## Resultado esperado

Descargas un PDF local si eliges el destino de PDF en el navegador.

## Errores frecuentes y solución

Si el CV muestra datos anteriores, guarda los cambios de la ficha y abre de nuevo la vista previa.

## Guías relacionadas

- `grad-editar-ficha`
- `grad-formacion`
- `grad-cartas`

## Referencias de código

- [dashboard.html](../../../frontend/dashboard.html)
- [dashboard.js](../../../frontend/js/dashboard.js)
- [cv-exporter.js](../../../frontend/js/cv-exporter.js)
