# Informe de Fase 1 de Red Alumni AI

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · `main` en `4d17060`

La Fase 1 entrega la base documental y los contratos de capacitación. Continúa el diseño aprobado de Express integrado, PostgreSQL 16, búsqueda textual en español y conocimiento separado para visita, sesión y Gestión. La futura integración de IA será configurable, con preferencia por una modalidad gratuita aprobada y limitada. El funcionamiento base usa navegación, textos y recorridos deterministas. El proveedor externo y la recuperación con `pgvector` quedan condicionados a las pruebas y aprobaciones de fases futuras. [Informe de Fase 0](../../documentacion/historicos/RED_ALUMNI_AI_FASE_0.md)

## Entregables y cobertura

| Artefacto | Cobertura |
| --- | --- |
| [Inventario](INVENTARIO.md) | Pantallas y funcionalidades, rutas, permisos, formularios y fuentes. Cubre 14 secciones de `admin.html`, la gestión de Comunidad en su ruta y Créditos del proyecto. |
| [Guías y catálogos](README.md) | 68 guías, distribuidas en 14 públicas, 16 de graduados y 38 de Gestión, incluidos los errores clasificados. Cada guía trae versión, permisos, destino, procedimiento, validaciones y fuentes. Las revisiones editoriales están pendientes. |
| [Plantilla](plantillas/guia.md) | Formato de una tarea. Los mismos IDs y versiones sirven para manual de usuarios, manual administrativo, manual técnico, guía rápida y futuras exportaciones. |
| [Skills e intenciones](especificaciones/skills-e-intenciones.md) | 18 Skills declarativas deshabilitadas en tres archivos por acceso. Definen intenciones, autoridad del servidor, adaptación de lenguaje, ejemplos, referencias, navegación, recorridos y aceptación. |
| [Recorridos](especificaciones/recorridos.md) | Cuatro pilotos declarativos en [Mi ficha](recorridos/graduados/tour-ficha.json), [Banner](recorridos/admin/tour-banner.json), [Plantilla de certificado](recorridos/admin/tour-cert-plantilla.json) y [Excel](recorridos/admin/tour-cert-excel.json). Incluyen controles propuestos y evidencia de las anclas existentes, condiciones de avance y alternativas si falta una vista. |
| [Assistant Studio](especificaciones/assistant-studio.md) y [aprendizaje](especificaciones/aprendizaje-supervisado.md) | Diseño funcional, revisión, publicación, métricas, pruebas, historial y mejora supervisada sin incorporar conversaciones al corpus. |
| [Seguridad de PostgreSQL](especificaciones/seguridad-postgresql.md) | Cuentas técnicas independientes, roles por ámbito, separación lectura/ingesta, transición gradual y pruebas de permisos. |
| [Banco de evaluación](evaluacion/README.md) | 132 casos con respuestas esperadas, referencias y acceso. Los resultados son oráculos editoriales para fases futuras. |

## Validaciones realizadas

- Revisión del código de las pantallas, navegación, puntos de entrada Express/Nginx, formularios, reglas de validación, almacenamiento y permisos. Revisiones de código y referencias relativas quedan registradas con cada tarea.
- Revisión de 91 archivos Markdown y JSON, más de 490 enlaces locales, destinos permitidos por ámbito, IDs declarativos, correspondencia de guías con Skills y casos, estados editoriales y 31 pasos referenciados a controles del código.
- Prueba HTTP local en Nginx de los 28 destinos únicos de catálogo. Se comprobó un marcador de la pantalla esperada para detectar respuestas de fallback. Cinco APIs protegidas de Gestión, Mi ficha, estudios y notificaciones rechazaron la consulta sin sesión con HTTP 401. Esto verifica las barreras de entrada existentes. Los flujos autenticados y la futura matriz de permisos del corpus se validarán con datos de ensayo.
- **15 de 15 pruebas unitarias existentes** de Banner Studio y Certificate Studio Pro aprobadas usando la imagen del backend local, sin red y con el código y las pruebas montados en solo lectura.
- **Cuatro contenedores locales operativos** para frontend, backend, PostgreSQL y pgAdmin. PostgreSQL informó `healthy` y el health check a través de Nginx devolvió `{"status":"ok"}`.
- El informe de Fase 0 mantiene su hash SHA-256 de inicio. Los archivos nuevos están en `docs/asistente/`. La evaluación del asistente, la navegación interactiva y los controles nuevos corresponden a fases futuras.

## Pendientes para pasar de documentación a piloto

1. **Revisión institucional.** Aprobar las guías por ámbito, responsable y vigencia. Confirmar canal oficial de soporte, URL institucional del portal separado, requisitos de publicación y trámites que la plataforma solo enlaza. Validar con el responsable la clasificación y visibilidad de respuestas de Comunidad.
2. **Interfaces y permisos.** Comprobar en entorno de prueba los flujos que cambian con el estado o permisos y la correspondencia de textos y anclas en navegadores. La interfaz de Auditoría requiere una decisión específica antes de enseñar protección de registros. Su definición no declara `readOnly` y la guía limita el procedimiento a consulta. Confirmar la UI para actualización posterior de propuestas. Validar modalidad inmersiva, lector de pantalla, teclado y fallback de recorridos sin tocar formularios existentes en esta fase.
3. **Operación.** Confirmar TLS, recursos y topes reales del VPS con su operador, la separación en el proceso que exige Gestión y quién autoriza rol operador, revisión y publicación editorial. Mantener el corpus de Gestión fuera de un clúster compartido que todavía dependa de una conexión de ejecución superusuario.
4. **Proveedor y datos.** Seleccionar, si procede, una modalidad gratuita cuyas cuotas y tratamiento sean compatibles con la institución. Aprobar límites, retención, egreso de datos, uso de consultas y manuales internos antes de probar con datos autorizados. Una modalidad gratuita inadecuada conserva la opción local.
5. **Banco de pruebas.** Ejecutar los casos futuros con guías aprobadas. Los casos de permisos y abuso requieren cero filtraciones. Definir responsables para validar respuestas citadas, no solo coincidencias de texto.

## Plan actualizado

| Fase futura | Trabajo sujeto a autorización y condición de salida |
| --- | --- |
| **2. Núcleo determinista en laboratorio** | Aprobar el paquete inicial. Implementar catálogo, validación de Skills, recuperación textual PostgreSQL 16 en español y matriz de cuentas con datos sintéticos. Resolver separación respecto de la identidad operativa del producto. Aprobar enlaces y pruebas negativas antes de exponer el canal público. |
| **3. Piloto público y de sesión** | Activar búsqueda local y navegación autorizada. Integrar los atributos del recorrido de Mi ficha, accesible con teclado, y medir los casos no administrativos, carga y regresiones. Añadir feedback mínimo con retiro por versión. |
| **4. Capacitación de Gestión** | Activar lectura administrativa solo tras aprobar aislamiento. Integrar y probar los tres recorridos administrativos con datos sintéticos. Evaluar Assistant Studio por etapas, empezando con laboratorio y revisión editorial. La guía puede sugerir pasos de usuario, mientras el motor carece de acciones de emisión, publicación o modificación. |
| **5. Proveedor opcional y búsqueda híbrida** | Comparar una modalidad gratuita autorizada con la línea base local. Agregar `pgvector` solo si la mejora acordada en Recall@5 y la carga mixta justifican su uso. Mantener degradación textual y despliegue independiente por ámbito. |

La Fase 2 queda pendiente de aprobación.
