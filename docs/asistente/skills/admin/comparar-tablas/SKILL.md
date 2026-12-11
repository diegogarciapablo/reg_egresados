---
name: comparar-tablas
description: "Encuentra altas, bajas y columnas modificadas entre dos tablas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-table-diff
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: compara las tablas, comparar dos tablas, cambios entre dos tablas, diferencias entre tablas
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# comparar-tablas

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

before, after y key única.

## Salidas

Claves agregadas y retiradas, además de las columnas modificadas.

## Contrato operativo

```json
{"strategy":"admin.comparar-tablas","limit":30}
```
