---
name: descomponer-tareas
description: "Descomposición de una jerarquía suministrada en tareas hoja verificables."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.work-breakdown
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: descompone las tareas, descompon las tareas, desglosa las tareas, desglosa el trabajo
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# descomponer-tareas

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

components contiene hasta 24 nodos con id, title y parent (o nulo en la raíz). Las hojas requieren acceptance. La jerarquía admite hasta cinco niveles.

## Salidas

Hasta 12 tareas hoja con su ruta de identificadores, título y condición de aceptación.

## Contrato operativo

```json
{"strategy":"admin.descomponer-tareas","limit":12}
```
