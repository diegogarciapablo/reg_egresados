---
name: detectar-valores-atipicos
description: "Detección de observaciones atípicas por cercas de Tukey."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-outliers
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: detecta valores atipicos, identifica los valores atipicos, busca observaciones atipicas
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# detectar-valores-atipicos

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

values contiene hasta 120 observaciones numéricas o nulas, incluidas al menos cinco numéricas.

## Salidas

Cercas de 1,5 veces el rango intercuartílico y posiciones de hasta 20 observaciones fuera de las cercas. El resultado señala candidatos a revisión.

## Contrato operativo

```json
{"strategy":"admin.detectar-valores-atipicos","limit":20}
```
