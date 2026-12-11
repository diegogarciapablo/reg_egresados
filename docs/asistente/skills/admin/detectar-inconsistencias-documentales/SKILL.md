---
name: detectar-inconsistencias-documentales
description: "Cotejo de valores repetidos en documentos estructurados."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.doc-consistency
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: detecta inconsistencias documentales, comprueba inconsistencias documentales, verifica discrepancias documentales
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# detectar-inconsistencias-documentales

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

facts contiene de 2 a 24 registros con document, section, field y value. Usa la misma clave field para valores comparables.

## Salidas

Campos con valores literales incompatibles y posiciones de los registros de origen. La equivalencia semántica requiere revisión.

## Contrato operativo

```json
{"strategy":"admin.detectar-inconsistencias-documentales","limit":12}
```
