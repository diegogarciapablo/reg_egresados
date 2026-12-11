---
name: detectar-inyeccion-instrucciones
description: "Revisión heurística de posibles instrucciones inyectadas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.safe-instruction-injection
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: detecta inyeccion de instrucciones, detecta señales de inyeccion de instrucciones, busca manipulacion de instrucciones
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# detectar-inyeccion-instrucciones

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

text admite hasta 4.000 caracteres. Suministra el material para analizar como dato de la operación.

## Salidas

Categorías y números de línea de hasta 20 señales. La detección es complementaria a la autorización del servidor.

## Contrato operativo

```json
{"strategy":"admin.detectar-inyeccion-instrucciones","limit":20}
```
