---
name: sanear-contenido
description: "Preparación de texto no confiable para un destino específico."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.safe-encode-content
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: sanea el contenido, sanea contenido no confiable, sanea texto para html, neutraliza una celda csv
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# sanear-contenido

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

text admite hasta 1.200 caracteres. Usa format html-text, csv-cell o plain-text.

## Salidas

Texto codificado para un nodo de texto HTML, un campo CSV con neutralización de fórmulas o texto plano sin controles seleccionados.

## Contrato operativo

```json
{"strategy":"admin.sanear-contenido","limit":20}
```
