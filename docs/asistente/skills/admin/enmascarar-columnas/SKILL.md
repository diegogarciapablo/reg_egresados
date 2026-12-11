---
name: enmascarar-columnas
description: "Vacía localmente las columnas indicadas de una tabla de ensayo."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.privacy-mask-columns
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: enmascara las columnas, oculta columnas sensibles, anonimiza estas columnas, redacta las columnas
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# enmascarar-columnas

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

table y columns autorizadas para ocultar.

## Salidas

Copia de la tabla con las celdas indicadas sustituidas por nulos.

## Contrato operativo

```json
{"strategy":"admin.enmascarar-columnas","limit":30}
```
