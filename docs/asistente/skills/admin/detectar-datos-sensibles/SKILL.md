---
name: detectar-datos-sensibles
description: "Revisión de señales de identidad, teléfono y tarjetas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.safe-sensitive
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: detecta datos sensibles, busca posibles datos sensibles, revisa señales de datos sensibles
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# detectar-datos-sensibles

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

text admite hasta 4.000 caracteres de muestra. El filtro general del servidor se aplica antes del ensayo.

## Salidas

Categorías y números de línea de hasta 20 señales heurísticas. Los valores detectados se mantienen fuera de la respuesta.

## Contrato operativo

```json
{"strategy":"admin.detectar-datos-sensibles","limit":20}
```
