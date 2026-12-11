---
name: revisar-encabezados
description: "Detecta encabezados vacíos o saltos de nivel en una estructura declarada."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.a11y-heading-review
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: revisa la jerarquia de encabezados, comprueba los niveles de encabezado, accesibilidad de encabezados, revisa la estructura de titulos
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# revisar-encabezados

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

headings con level y text.

## Salidas

índices de encabezados vacíos, salto de nivel o H1 inicial ausente.

## Contrato operativo

```json
{"strategy":"admin.revisar-encabezados","limit":30}
```
