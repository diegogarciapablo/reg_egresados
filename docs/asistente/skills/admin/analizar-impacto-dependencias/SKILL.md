---
name: analizar-impacto-dependencias
description: "Impacto directo e indirecto de tareas en un grafo."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.work-dependency-impact
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: impacto de dependencias, impacto transitivo, tareas bloqueadas en cadena
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# analizar-impacto-dependencias

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

tasks contiene hasta 30 tareas con id y dependencies. roots identifica hasta seis tareas de origen.

## Salidas

Tareas dependientes directas e indirectas de los orígenes. Ante un ciclo se devuelve una ruta circular.

## Contrato operativo

```json
{"strategy":"admin.analizar-impacto-dependencias","limit":30}
```
