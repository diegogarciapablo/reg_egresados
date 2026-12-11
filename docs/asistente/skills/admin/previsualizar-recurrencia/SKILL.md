---
name: previsualizar-recurrencia
description: "Calcula fechas futuras de una recurrencia semanal UTC para revisión."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.auto-recurrence-preview
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: previsualiza la recurrencia, calcula fechas recurrentes, simula el calendario semanal, proximas fechas de la recurrencia
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# previsualizar-recurrencia

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

after en UTC, weekdays, time y count.

## Salidas

Ocurrencias posteriores al instante de referencia en UTC. Solo cálculo local.

## Contrato operativo

```json
{"strategy":"admin.previsualizar-recurrencia","limit":30}
```
