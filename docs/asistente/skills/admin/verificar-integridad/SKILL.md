---
name: verificar-integridad
description: "Compara la huella SHA-256 de bytes UTF-8 con una referencia aportada."
metadata:
  version: '1.0.0'
  origin: local-development
  candidate: fft.security-sha256
  agents: review
  modules: gestion
  intents: administrativa, informativa
  triggers: compara el hash, verifica el sha 256, verifica sha256, comprueba la huella sha256, comprueba la integridad del texto
  trial-exclusions: con datos privados, publica el resultado, cambia los permisos
  permissions: sesion-activa, rol-admin
---

# verificar-integridad

Desarrollo local para el ensayo de Farol. Titularidad, términos y aprobación humana pendientes.

## Activación

Solicitud explícita de la operación en el ensayo de Gestión con sesión de administrador activa.

## No activación

Las peticiones negadas, de otro ámbito o con datos sensibles quedan fuera del ensayo. La operación no accede a recursos externos ni cambia permisos.

## Entradas

text exacto y expected con 64 dígitos hexadecimales.

## Salidas

Coincidencia y hash calculado sobre los bytes UTF-8 exactos. La autenticidad depende de la referencia.

## Contrato operativo

```json
{"strategy":"admin.verificar-integridad","limit":30}
```
