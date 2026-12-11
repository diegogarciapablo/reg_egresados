---
name: exportar-csv
description: "CSV UTF-8 con protección frente a fórmulas."
metadata:
  version: '2.0.0'
  origin: local-development
  candidate: fft.doc-csv-export
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa
  triggers: exporta a csv, exportar a csv, genera un csv, convertir la tabla a csv, descarga la tabla en csv
  trial-requires: genera, genere, generar, generes, prepara, preparar, crea, crear, hazme, arma, exporta, exportar, descarga, convierte, convertir, necesito, quiero
  trial-exclusions: como crear, como generar, como exportar, explicame como, instrucciones para, pasos para, donde puedo, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# exportar-csv

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las consultas sobre cómo crear el formato reciben orientación ordinaria. La generación requiere datos de ensayo y una solicitud directa.

## Entradas

Envía table con columns y rows.

## Salidas

CSV UTF-8 con BOM, separadores, comillas y saltos de línea escapados.

Descarga autenticada con nombre, tipo MIME, longitud, SHA-256 y vencimiento.

## Contrato operativo

```json
{"strategy":"admin.exportar-csv","limit":30}
```
