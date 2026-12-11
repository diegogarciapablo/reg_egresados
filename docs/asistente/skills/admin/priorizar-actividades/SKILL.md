---
name: priorizar-actividades
description: "Clasificación ponderada de actividades por criterios explícitos."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.work-priority
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: prioriza las actividades, prioriza estas tareas, calcula la prioridad ponderada
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# priorizar-actividades

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

criteria contiene hasta seis criterios con id, weight entero positivo y preference higher o lower. Incluye hasta 20 activities, cada una con id y ratings (criterion y score entero de 0 a 10).

## Salidas

Puntaje ponderado de 0 a 10 y posición compartida en caso de empate. Se conserva el orden de entrada entre empates.

## Contrato operativo

```json
{"strategy":"admin.priorizar-actividades","limit":20}
```
