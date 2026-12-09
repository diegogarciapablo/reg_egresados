# Red Alumni AI 2.0 · Fases 18 y 19

9 de diciembre de 2026 · `alumni-ai` · Laboratorio Farol 8091 · Borrador pendiente de revisión institucional

## Resumen para la Dirección de Carrera

Red Alumni AI puede preparar materiales institucionales, retomar tareas después de una recarga o un reinicio de Farol y guardar borradores con confirmación independiente. Los materiales se verifican en los Studios existentes. La integración con datos originales sigue en modo documental, sin facultades de escritura de agentes. Las pruebas se ejecutaron con datos ficticios y consumo de proveedores de USD 0. La habilitación institucional requiere aprobación de guías, separación de funciones, revisión de privacidad y aceptación técnica en preproducción.

## Demostración avanzada

Solicitud real de la demostración local: «Prepara una campaña completa para un curso de programación web. Necesito un banner elegante, una plantilla de certificado y un comunicado institucional».

1. Farol preparó los tres materiales y enumeró los datos faltantes. El administrador cambió el banner a cartel, aplicó el mismo estilo a la plantilla y acortó el comunicado. Las nuevas propuestas sustituyeron sus confirmaciones anteriores.
2. El administrador confirmó solo el banner inactivo. Se volvió a enviar la misma confirmación y el servidor devolvió el mismo identificador. Una nueva solicitud idéntica devolvió el mismo flujo mientras la sesión siguió vigente.
3. Tras recargar, **Tareas** recuperó el banner guardado y las operaciones pendientes. Se pausó el flujo y el servidor bloqueó la confirmación mientras estaba en pausa. Una segunda cuenta administrativa recibió HTTP 404 al pedir ese flujo.
4. Tras reiniciar únicamente Farol 8091, la sesión ficticia recuperó la misma tarea. Se reanudó, se guardó la plantilla archivada y se canceló el comunicado pendiente. El resultado final fue «Parcialmente completado» con dos guardados verificados. La copia de la cookie dejó de autorizar tras cerrar sesión.

| Evidencia | Identificador y enlace |
| --- | --- |
| Flujo | `330f5e55-0504-49a5-80f9-f0cc21b563e3` · [Preparación](capturas/red-alumni-ai-fases-18-19/01-campana-contexto.png) · [Recarga](capturas/red-alumni-ai-fases-18-19/02-recuperada-tras-recarga.png) · [Reinicio](capturas/red-alumni-ai-fases-18-19/04-recuperada-tras-reinicio.png) |
| Banner | `farol-ai-d0bf39a9-5088-4034-870c-a58c27742c61` · [Banner Studio](http://127.0.0.1:8091/admin?entity=banners&draft=farol-ai-d0bf39a9-5088-4034-870c-a58c27742c61) |
| Plantilla | `396adfe4-56a6-4f24-aed5-91a9e4cb82ae` · [Certificate Studio Pro](http://127.0.0.1:8091/admin?entity=certificate-studio&templateDraft=396adfe4-56a6-4f24-aed5-91a9e4cb82ae) |

## Funcionalidad local

- La memoria estructurada conserva tarea, módulo, propuestas, preferencias, estados y datos faltantes. La colaboración ejecuta hasta dos preparaciones independientes en paralelo. Los cambios conversacionales mantienen la revisión y los permisos del usuario. Una confirmación que se renueva conserva el recurso y el resultado exacto para permitir la verificación sin duplicarlo.
- Las versiones editoriales aprobadas pueden cambiar la presentación en 8091. El laboratorio compara la salida prevista de la versión activa y la candidata, junto con los controles del catálogo. La configuración de modelos queda registrada como preferencia y las políticas ejecutables se mantienen en el motor.
- El micrófono ofrece grabación temporal, detención, cancelación y duración. Chromium verificó un dispositivo de entrada sintético y una transcripción simulada editable antes del envío. La captura se descarta localmente. La lectura de respuestas documentales públicas queda disponible si el sistema reporta una voz local en español. El reconocimiento de audio real por motor local y la validación por Whisper siguen pendientes. [Captura de voz](capturas/red-alumni-ai-fases-18-19/03-voz-simulada.png)
- Design Agent previsualiza un fondo PNG generado localmente, con procedencia explícita de simulación. Una confirmación lo guarda en la biblioteca nativa de Banner Studio o Certificate Studio Pro. Repetir el guardado con el mismo actor y destino devuelve el mismo activo. [Captura del fondo](capturas/red-alumni-ai-fases-18-19/05-fondo-simulado.png)

## Datos y operación local

La consulta SQL de solo lectura confirmó 24 graduados, 22 perfiles públicos, 7 banners activos, 9 plantillas, 48 certificados, 19 migraciones y cero esquemas del asistente en la base original. Las nuevas migraciones son `027_assistant_working_memory` y `028_assistant_visual_fixture`, exclusivamente en el almacén aislado. Se conservaron la primera demostración de Banner Studio, el banner adicional inactivo de las fases 16 y 17 y sus auditorías. La rama local es `alumni-ai` con base `fa86433` y los cambios permanecen en el árbol de trabajo. Los puertos vigentes son [8080 original](http://127.0.0.1:8080/), [8081 integrado](http://127.0.0.1:8081/) y [8091 Farol](http://127.0.0.1:8091/admin?entity=assistant-studio). El puerto 8092 vuelve a estar bajo demanda después de las regresiones.

El ensayo documentado quedó preparado con firma, recibo de ejecución única y control del presupuesto. Llamadas externas realizadas durante estas fases: 0. Facturación: USD 0. La revisión de proveedores y los criterios de aceptación están en la [auditoría](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md). [Arquitectura](RED_ALUMNI_AI_2_0_ARQUITECTURA.md) · [Plan de producción](RED_ALUMNI_AI_2_0_PLAN_PRODUCCION.md) · [Biblioteca de manuales](manuales/README.md)

## Regresiones y medición

| Comprobación | Resultado |
| --- | --- |
| Node | 89 aprobadas, incluidas las 84 históricas y cinco nuevas. Las pruebas PostgreSQL se ejecutaron con el runner aislado |
| Chromium | 29 grupos históricos aprobados y tres verificaciones avanzadas aprobadas. Volvieron a pasar navegación, Toasts, CV, permisos y los dos Studios |
| Evaluación histórica | 132 casos por modo, 132 decisiones de aislamiento correctas por modo. Latencia p95 local de 10,55 ms en documental y 13,16 ms en híbrido simulado |
| Demostración | Preparación y verificación inicial de la campaña, voz sintética y pausa en 4,88 s bajo Chromium. Tras reiniciar se verificaron las dos escrituras y una cancelación final |
| Recursos | Medición puntual posterior a las pruebas: Farol 52,93 MiB de 512 MiB y 0,33 % de CPU. PostgreSQL aislado 53,68 MiB de 384 MiB y 0,56 % de CPU. La captura de recursos corresponde a actividad local de laboratorio |
| Manuales | Siete borradores institucionales regenerados en Markdown, HTML y PDF, y revisados por la suite de auditoría |

El ensayo de conectividad tiene cinco casos. El banco independiente contiene 16 casos con criterios de aprobación y comparación local. Ambos planes se ejecutaron únicamente en modo de consulta, sin solicitudes externas. La optimización y las latencias de proveedores reales quedan pendientes de medición.
