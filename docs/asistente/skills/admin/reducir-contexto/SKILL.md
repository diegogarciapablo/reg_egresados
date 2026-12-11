---
name: reducir-contexto
description: "Prioriza y deduplica fragmentos para un límite real en bytes UTF-8."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.context-byte-budget
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: reduce el contexto, compacta el contexto, ajusta el contexto al presupuesto, depura estos fragmentos
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# reducir-contexto

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

maxBytes y fragments con id, text y priority.

## Salidas

Fragmentos seleccionados y descartes por duplicado o presupuesto.

## Contrato operativo

```json
{"strategy":"admin.reducir-contexto","limit":30}
```
