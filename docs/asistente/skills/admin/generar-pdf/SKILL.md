---
name: generar-pdf
description: "PDF paginado con encabezados y texto seleccionable."
metadata:
  version: '2.0.0'
  origin: local-development
  candidate: fft.doc-pdf
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa
  triggers: archivo pdf, documento pdf, exporta a pdf, convierte a pdf, genera un pdf, prepara un pdf
  trial-requires: genera, genere, generar, generes, prepara, preparar, crea, crear, hazme, arma, exporta, exportar, descarga, convierte, convertir, necesito, quiero
  trial-exclusions: como crear, como generar, como exportar, explicame como, instrucciones para, pasos para, donde puedo, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-pdf

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las consultas sobre cómo crear el formato reciben orientación ordinaria. La generación requiere datos de ensayo y una solicitud directa.

## Entradas

Envía title y hasta 28 paragraphs. La cobertura de caracteres depende de las fuentes disponibles.

## Salidas

Archivo PDF con encabezado en las páginas de continuación y numeración.

Descarga autenticada con nombre, tipo MIME, longitud, SHA-256 y vencimiento.

## Contrato operativo

```json
{"strategy":"admin.generar-pdf","limit":30}
```
