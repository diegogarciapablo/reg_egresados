---
{
  "id": "pub-portada",
  "titulo": "Orientarse desde la portada",
  "modulo": "portada",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Orientarse desde la portada

La portada reúne los banners vigentes y los accesos principales de Red Alumni.

## Requisitos previos

Abrir la página principal.

## Procedimiento

1. Abre la portada y usa el menú superior.
2. Selecciona **Directorio**, **Posgrados**, **Comunidad** o **Certificados** según tu objetivo.
3. Para volver, usa el logotipo institucional que enlaza a la portada.

## Campos obligatorios

Ninguno.

## Validaciones

Los banners y sus botones dependen de la configuración publicada. El destino **Bolsa de trabajo** figura como **Próximamente** en Banner Studio. Usa el menú principal para abrir un apartado disponible.

## Resultado esperado

Se abre el apartado elegido desde la navegación.

## Errores frecuentes y solución

Si el menú no está desplegado en móvil, abre la navegación principal. PENDIENTE DE CONFIRMACIÓN para el destino institucional actual del acceso separado `portal-alumni.html`.

## Guías relacionadas

- `pub-directorio`
- `pub-posgrados`
- `pub-verificar-certificado`

## Referencias de código

- [portada.html](../../../frontend/portada.html)
- [ui.js](../../../frontend/js/ui.js)
- [portal-alumni.html](../../../frontend/portal-alumni.html)
- [nginx.conf](../../../frontend/nginx.conf)
- [banners.data.js](../../../frontend/banner-studio/js/banners.data.js)
