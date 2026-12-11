---
name: validar-esquema-json
description: "Validación de JSON contra un subconjunto acotado de JSON Schema."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.safe-json-schema
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: valida el esquema json, valida contra un esquema json, valida una instancia json
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# validar-esquema-json

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

schema y json contienen el texto JSON del esquema y de la instancia. Cada texto admite 4.000 bytes. El perfil usa type, properties, required, additionalProperties, items y cotas simples según el tipo.

## Salidas

Validez, total de incidencias y hasta 16 punteros con su palabra clave. Los esquemas con referencias, expresiones regulares o palabras clave ajenas al perfil se rechazan.

## Contrato operativo

```json
{"strategy":"admin.validar-esquema-json","limit":16}
```
