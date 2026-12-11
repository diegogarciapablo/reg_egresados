---
name: revisar-textos-alternativos
description: "Detecta problemas de presencia y especificidad básica de atributos alternativos."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.a11y-alt-text-review
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: revisa los textos alternativos, comprueba los textos alternativos, audita el texto alternativo, valida atributos alt
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# revisar-textos-alternativos

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

images con id, decorative y alt.

## Salidas

Atributos ausentes, descripciones genéricas y texto en elementos decorativos.

## Contrato operativo

```json
{"strategy":"admin.revisar-textos-alternativos","limit":30}
```
