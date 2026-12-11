---
name: agrupar-tabla
description: "Calcula sumas y conteos numéricos agrupados por una columna."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-group
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: agrupa la tabla, subtotal por categoria, agrupa las filas, totaliza por grupo, calcula subtotales
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# agrupar-tabla

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

table, groupBy y measure.

## Salidas

Suma y conteo por grupo sin mezclar valores de tipos distintos.

## Contrato operativo

```json
{"strategy":"admin.agrupar-tabla","limit":30}
```
