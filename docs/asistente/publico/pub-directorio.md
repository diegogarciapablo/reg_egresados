---
{
  "id": "pub-directorio",
  "titulo": "Buscar un perfil en el directorio",
  "modulo": "directorio",
  "acceso": "publico",
  "permisos": [
    "visitante"
  ],
  "ruta": "/directorio",
  "version": "1.0.0",
  "estado": "pendiente_aprobacion",
  "revision_codigo": "4d17060"
}
---

# Buscar un perfil en el directorio

El directorio permite encontrar fichas que se muestran públicamente.

## Requisitos previos

Ninguno.

## Procedimiento

1. Abre **Directorio**.
2. Usa **Buscar por texto**, **Habilidades / Tecnologías (0/3)** o los campos **Año desde** y **Año hasta**.
3. Pulsa **Buscar** cuando corresponda y selecciona una ficha de los resultados.

## Campos obligatorios

Ninguno para buscar. Puedes combinar texto, habilidades y años.

## Validaciones

La interfaz admite hasta tres tecnologías. El año inicial debe ser menor o igual al final. Solo se listan fichas públicas según la consulta del directorio.

## Resultado esperado

Aparece un listado paginado de coincidencias que permite abrir una ficha.

## Errores frecuentes y solución

Si no hay resultados, quita un filtro o amplía el rango. Si alguien usa una ficha privada o visible solo por enlace, su ausencia del listado es esperable.

## Guías relacionadas

- `pub-perfil`
- `pub-portada`

## Referencias de código

- [index.html](../../../frontend/index.html)
- [directory.js](../../../frontend/js/directory.js)
- [publicRoutes.js](../../../backend/src/adapters/http/routes/publicRoutes.js)
- [schemas.js](../../../backend/src/shared/validation/schemas.js)
- [PgGraduateRepository.js](../../../backend/src/adapters/persistence/postgres/repositories/PgGraduateRepository.js)
