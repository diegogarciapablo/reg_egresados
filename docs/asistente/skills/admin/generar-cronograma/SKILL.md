---
name: generar-cronograma
description: "Cronograma de inicio temprano con holguras por tarea."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.work-schedule
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: cronograma de tareas, cronograma con dependencias, programa las tareas por duracion
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-cronograma

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

tasks contiene hasta 30 tareas con id, dependencies y duration de 1 a 365 días. Cada dependencia debe existir.

## Salidas

Inicio, fin exclusivo y holgura en días desde cero. El cálculo supone paralelismo y una unidad de tiempo común.

## Contrato operativo

```json
{"strategy":"admin.generar-cronograma","limit":30}
```
