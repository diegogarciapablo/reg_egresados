---
name: traducir-con-glosario
description: "Aplica equivalencias terminológicas de un glosario a texto en español, inglés o portugués."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.translation-glossary
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: traduce con el glosario, traduccion con glosario, aplica este glosario, traduce usando el glosario
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# traducir-con-glosario

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

text, from, to y terms con source y target.

## Salidas

Texto con sustituciones verificables y cantidad de coincidencias. Los fragmentos sin equivalencia conservan su texto.

## Contrato operativo

```json
{"strategy":"admin.traducir-con-glosario","limit":30}
```
