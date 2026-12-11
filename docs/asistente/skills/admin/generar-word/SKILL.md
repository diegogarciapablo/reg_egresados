---
name: generar-word
description: "Borrador Word con título, párrafos, encabezados, listas y tablas."
metadata:
  version: '2.0.0'
  origin: local-development
  candidate: fft.doc-word
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa
  triggers: documento word, archivo word, archivo docx, exporta a docx, genera un docx, hazme un word
  trial-requires: genera, genere, generar, generes, prepara, preparar, crea, crear, hazme, arma, exporta, exportar, descarga, convierte, convertir, necesito, quiero
  trial-exclusions: como crear, como generar, como exportar, explicame como, instrucciones para, pasos para, donde puedo, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-word

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las consultas sobre cómo crear el formato reciben orientación ordinaria. La generación requiere datos de ensayo y una solicitud directa.

## Entradas

Envía title y paragraphs, o title y blocks. Los bloques válidos son heading, paragraph, list y table.

## Salidas

Archivo DOCX editable con listas numeradas o con viñetas y tablas estructuradas.

Descarga autenticada con nombre, tipo MIME, longitud, SHA-256 y vencimiento.

## Contrato operativo

```json
{"strategy":"admin.generar-word","limit":30}
```
