---
name: analizar-tendencias
description: "Ajuste lineal descriptivo de observaciones históricas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-trends
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: analiza la tendencia, analiza las tendencias, calcula la tendencia historica
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# analizar-tendencias

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

points contiene hasta 120 pares x/y. Usa coordenadas x enteras estrictamente crecientes e incluye al menos tres valores y numéricos. Se admiten nulos en y.

## Salidas

Pendiente por unidad de x, dirección y R² dentro de la muestra. Para una serie constante, R² se devuelve como nulo.

## Contrato operativo

```json
{"strategy":"admin.analizar-tendencias","limit":60}
```
