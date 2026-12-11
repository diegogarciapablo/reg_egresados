---
name: generar-excel
description: "Libro Excel tipado con hasta seis hojas."
metadata:
  version: '2.0.0'
  origin: local-development
  candidate: fft.doc-excel
  agents: orchestrator
  modules: gestion
  intents: administrativa, informativa
  triggers: libro excel, archivo excel, archivo xlsx, hoja de calculo excel, genera un xlsx, exporta a xlsx
  trial-requires: genera, genere, generar, generes, prepara, preparar, crea, crear, hazme, arma, exporta, exportar, descarga, convierte, convertir, necesito, quiero
  trial-exclusions: como crear, como generar, como exportar, explicame como, instrucciones para, pasos para, donde puedo, para que sirve, con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# generar-excel

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las consultas sobre cómo crear el formato reciben orientación ordinaria. La generación requiere datos de ensayo y una solicitud directa.

## Entradas

Envía table con columns y rows, o sheets con name, table y decimals opcional.

## Salidas

Archivo XLSX con encabezados fijos, filtros, texto literal, booleanos y números.

Descarga autenticada con nombre, tipo MIME, longitud, SHA-256 y vencimiento.

## Contrato operativo

```json
{"strategy":"admin.generar-excel","limit":30}
```
