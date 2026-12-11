---
name: comparar-documentos
description: "Comparación literal de documentos por secciones identificadas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.doc-compare
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: compara los documentos, compara estos documentos, diferencias entre documentos
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# comparar-documentos

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

before y after contienen hasta 16 secciones cada uno, con id único y text de hasta 600 caracteres.

## Salidas

Secciones agregadas, eliminadas, modificadas y con cambio de posición relativa entre las secciones comunes. La comparación normaliza NFC y saltos de línea.

## Contrato operativo

```json
{"strategy":"admin.comparar-documentos","limit":16}
```
