---
name: validar-tabla
description: "Comprueba tipos y campos obligatorios de una tabla."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-table-validation
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: valida los tipos de la tabla, valida el esquema de la tabla, revisa los tipos de columna, valida los campos obligatorios de la tabla
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# validar-tabla

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

table y rules con column, type y required.

## Salidas

Validez y posición de errores con un límite de detalle.

## Contrato operativo

```json
{"strategy":"admin.validar-tabla","limit":30}
```
