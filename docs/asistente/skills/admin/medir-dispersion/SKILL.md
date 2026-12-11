---
name: medir-dispersion
description: "Cuantiles y dispersión poblacional de observaciones numéricas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-dispersion
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: calcula la dispersion, mide la dispersion, calcula los cuartiles, calcula la varianza
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# medir-dispersion

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

values contiene hasta 120 observaciones numéricas o nulas. Se necesitan al menos dos números.

## Salidas

Primer y tercer cuartil por interpolación lineal, rango intercuartílico, varianza poblacional y desviación estándar.

## Contrato operativo

```json
{"strategy":"admin.medir-dispersion","limit":60}
```
