---
name: generar-presentacion
description: "Presentación editable de hasta doce diapositivas."
metadata:
  version: '2.0.0'
  origin: local-development
  candidate: fft.doc-presentation
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa
  triggers: archivo powerpoint, archivo pptx, genera un pptx, arma una presentacion, crea una presentacion, prepara las diapositivas
  trial-requires: genera, genere, generar, generes, prepara, preparar, crea, crear, hazme, arma, exporta, exportar, descarga, convierte, convertir, necesito, quiero
  trial-exclusions: como crear, como generar, como exportar, explicame como, instrucciones para, pasos para, donde puedo, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-presentacion

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las consultas sobre cómo crear el formato reciben orientación ordinaria. La generación requiere datos de ensayo y una solicitud directa.

## Entradas

Envía slides con title y points, o title y blocks de tipo paragraph o bullets.

## Salidas

Archivo PPTX con títulos y contenido editable.

Descarga autenticada con nombre, tipo MIME, longitud, SHA-256 y vencimiento.

## Contrato operativo

```json
{"strategy":"admin.generar-presentacion","limit":30}
```
