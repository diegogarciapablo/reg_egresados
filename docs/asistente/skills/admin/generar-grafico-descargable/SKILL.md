---
name: generar-grafico-descargable
description: "Gráfico vectorial de barras con eje cero y etiquetas."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.data-render-chart
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa, explicacion
  triggers: grafico descargable, grafico de barras en pdf, grafico en pdf, diagrama de barras descargable
  trial-requires: genera, generame, genere, generar, generes, prepara, preparar, crea, crear, haz, hazme, arma, descarga, descargar, necesito, quiero
  trial-exclusions: como crear, como generar, explicame como, instrucciones para, pasos para, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-grafico-descargable

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita en el ensayo de Gestión con sesión activa de administrador. Usa datos sintéticos.

## Entradas

Envía title y hasta 12 elementos en series con label distinto y value numérico. Las etiquetas y el título usan caracteres latinos del perfil Helvetica.

## Salidas

PDF de una página con barras para valores positivos y negativos, marcas para cero y etiquetas numéricas. Descarga autenticada.

## Contrato operativo

```json
{"strategy":"admin.generar-grafico-descargable","limit":12}
```
