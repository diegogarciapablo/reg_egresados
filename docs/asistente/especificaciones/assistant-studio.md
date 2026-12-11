# Diseño funcional de Assistant Studio

Assistant Studio será un apartado futuro de Gestión para revisar guías, recorridos y configuración del asistente. El diseño supone entrada administrativa independiente, comprobación de rol en el servidor y capacidades adicionales por operación. El destino definitivo y su nombre de menú se validarán antes de incorporarlos al catálogo de rutas. Su persistencia y sus operaciones no forman parte de Fase 1.

| Área | Información y operaciones previstas | Condición |
| --- | --- | --- |
| Resumen | Estado por ámbito, revisión desplegada, índice activo, evaluaciones y alertas de capacidad. | Mostrar solo ámbitos que el operador pueda administrar. |
| Base de conocimiento | Localizar versiones por módulo, acceso y estado. Abrir un borrador y revisar enlaces y procedencia. | Visibilidad editorial según ámbito. |
| Skills | Ver parámetros, ejemplos, entradas y resultados. Habilitar o retirar una versión tras aprobación. | El servidor acepta el contrato declarativo y comprueba referencias. |
| Personalidad y estilo | Editar variantes de longitud, nivel y terminología institucional. | Las reglas de permisos, fuentes y abstención son fijas. |
| Tutoriales interactivos | Revisar pasos, anclas, resultados y conflictos. Previsualizar como una persona de prueba. | Vista previa con datos sintéticos y sin ejecutar acciones. |
| Preguntas sin respuesta | Señales mínimas agrupadas por ámbito, módulo y causa. Convertir el patrón en una propuesta editorial. | La pregunta cruda no se muestra ni se convierte en instrucción. |
| Pendientes de aprobación | Diferencias de versión, procedencia, comprobación de formularios y registro del revisor. Aprobar, devolver o retirar. | Capacidad de revisión en el ámbito. |
| Proveedor de IA | Mostrar modo local, identificadores de modelo, ambiente, región autorizada, estado de conectividad y políticas de datos. | El proveedor arranca desactivado. Un administrador de configuración autorizado puede elegir entre integraciones aprobadas. La interfaz no muestra claves. |
| Límites y consumo | Cuotas por ámbito, advertencias, corte de generación y tendencias agregadas. | Posibilidad de escoger modalidad gratuita aprobada con límites internos. La búsqueda local permanece disponible. |
| Laboratorio | Ejecutar casos sintéticos contra una revisión con vista de respuesta, intención, citas y posible abstención. | No se usan cuentas o documentos reales para simular roles. La ejecución usa el ámbito de la prueba y su capacidad autorizada. |
| Evaluación de respuestas | Regresión por tema, resultados humanos y técnicos, alertas de filtración y enlaces fuera de catálogo. | Comparar versiones con criterios predefinidos y sin guardar conversaciones. |
| Versionado e historial | Autor, fecha, cambios, versión del catálogo, pruebas y reversión a versión aprobada. | Aprobar, publicar, retirar y revertir son capacidades explícitas y auditadas. |

## Ciclo de publicación

Borrador → en revisión → aprobado → manifestado e indexado → publicado. Un rechazo devuelve el borrador con motivos. Retirar o revertir requiere autorización, justificación, evidencia y nueva prueba de aislamiento. El publicador no puede mover un documento de ámbito por edición rápida. El responsable crea una versión nueva con procedencia comprobada y aprobación del destino.

En Farol 8093, la pestaña **Skills** muestra las revisiones de paquetes locales. El editor verifica con el caso sintético del servidor y envía una revisión con referencias de procedencia, derechos de uso y licencia o términos internos. Un revisor distinto aprueba la versión exacta. La capacidad de publicar permite habilitarla, deshabilitarla o revocarla. El servidor registra el actor, la transición y la revisión en el historial editorial existente. Una huella revocada requiere un paquete nuevo. Los permisos de revisión y publicación siguen limitados a Assistant Studio.

## Organización y accesibilidad

Mantener la paleta de Gestión y la barra habitual. Usar un listado con filtros por módulo, estado y versión, un panel de detalle para evidencia y una revisión claramente diferenciada de la publicación. En escritorio puede verse el historial junto al borrador. En móvil, conservar una sola secuencia de lectura. Estados, errores y confirmaciones figuran en texto, con foco visible y soporte de teclado.

La puesta en marcha requiere verificar si los manuales de Gestión pueden salir a un proveedor y qué cuotas, datos, ambientes y responsables están aprobados. Si el proveedor no es elegible, la modalidad local seguirá ofreciendo navegación, guías aprobadas y recorridos.
