---
name: deduplicar-tabla
description: "Conserva una fila por clave simple o compuesta."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-deduplicate
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: deduplica la tabla, deduplicar filas, quita filas repetidas, elimina filas duplicadas
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# deduplicar-tabla

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

table y keys.

## Salidas

Primera fila por clave tipada e índices de duplicados. Opera sobre la copia recibida.

## Contrato operativo

```json
{"strategy":"admin.deduplicar-tabla","limit":30}
```
