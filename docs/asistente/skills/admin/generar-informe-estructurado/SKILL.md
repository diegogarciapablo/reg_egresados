---
name: generar-informe-estructurado
description: "Informe PDF con resumen y secciones suministradas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.doc-report
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: informe estructurado, informe seccionado, informe con resumen
  trial-requires: genera, generame, genere, generar, generes, prepara, preparar, crea, crear, haz, hazme, arma, descarga, descargar, necesito, quiero
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-informe-estructurado

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

Especifica title, summary y hasta ocho elementos en sections, con heading y body. Cada cuerpo y el resumen admiten hasta 1.000 caracteres.

## Salidas

PDF con resumen, apartados numerados y descarga autenticada. Usa la cobertura de fuentes del generador PDF.

## Contrato operativo

```json
{"strategy":"admin.generar-informe-estructurado","limit":8}
```
