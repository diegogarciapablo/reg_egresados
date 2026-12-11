---
name: contrastar-afirmaciones
description: "Coteja si los extractos etiquetados aparecen en las fuentes aportadas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.research-claim-comparison
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: contrasta las afirmaciones, coteja los extractos, compara versiones de una afirmacion, verifica extractos aportados
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# contrastar-afirmaciones

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

claim, sources y assertions etiquetadas por el usuario.

## Salidas

Coincidencias literales por fuente y evidencias ausentes o mixtas. La clasificación semántica proviene de la entrada.

## Contrato operativo

```json
{"strategy":"admin.contrastar-afirmaciones","limit":30}
```
