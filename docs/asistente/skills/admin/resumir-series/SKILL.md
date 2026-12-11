---
name: resumir-series
description: "Calcula estadística descriptiva de una serie numérica."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-summary
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: resume la serie numerica, estadistica descriptiva, calcula media y mediana, resumen estadistico
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# resumir-series

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

values con números o nulos.

## Salidas

Cantidad, nulos, mínimo, máximo, suma, media y mediana.

## Contrato operativo

```json
{"strategy":"admin.resumir-series","limit":30}
```
