---
name: simular-reglas
description: "Evalúa condiciones de igualdad sobre datos de ejemplo y muestra conflictos."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.auto-rule-simulation
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: simula las reglas, simula estas reglas, prueba las reglas de decision, simula la tabla de decision
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# simular-reglas

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

facts tipados y rules con id, when y result.

## Salidas

IDs coincidentes, conflicto y resultado único cuando corresponde.

## Contrato operativo

```json
{"strategy":"admin.simular-reglas","limit":30}
```
