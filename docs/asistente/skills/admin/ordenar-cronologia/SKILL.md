---
name: ordenar-cronologia
description: "Ordena hechos ya fechados y conserva sus referencias."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.research-timeline
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: arma una cronologia, ordena los hechos por fecha, construye la linea de tiempo, ordena estos eventos
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# ordenar-cronologia

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

events con date, title y source opcional.

## Salidas

Cronología ascendente estable con las referencias aportadas.

## Contrato operativo

```json
{"strategy":"admin.ordenar-cronologia","limit":30}
```
