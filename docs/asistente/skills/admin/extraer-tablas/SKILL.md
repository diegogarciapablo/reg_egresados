---
name: extraer-tablas
description: "Extracción de tablas de texto delimitado."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.doc-extract-tables
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: extrae las tablas, extraer tablas de markdown, extrae la tabla tsv
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# extraer-tablas

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

Indica format (markdown o tsv) y text (hasta 4.200 bytes UTF-8). En Markdown usa columnas con barras y separador de guiones. En TSV usa una primera fila de encabezados.

## Salidas

Hasta cuatro tablas Markdown o una TSV. Cada tabla admite 10 columnas y 30 filas de datos. Se conservan las celdas como texto.

## Contrato operativo

```json
{"strategy":"admin.extraer-tablas","limit":4}
```
