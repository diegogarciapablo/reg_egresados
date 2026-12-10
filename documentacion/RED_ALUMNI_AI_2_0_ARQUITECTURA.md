# Arquitectura de Red Alumni AI 2.0

9 de diciembre de 2026 · Borrador técnico para revisión institucional

```mermaid
flowchart LR
  U[Burbuja o Agent Studio] --> G[Gateway local y sesión Farol]
  G --> O[Orquestador y catálogo MCP]
  O --> W[Flujos declarativos]
  O --> R[Corpus documental por ámbito]
  W --> A[Action Engine y confirmación individual]
  A --> F[Repositorios ficticios de Farol]
  W --> S[PostgreSQL aislado: tareas y auditoría]
  A --> S
  P[Evaluador sintético separado] --> B[Free Budget Engine]
  B -. Autorización independiente .-> E[Proveedores]
```

## Autorización y persistencia

| Entorno | Función | Acceso |
| --- | --- | --- |
| `8080` | Sistema original | Asistente deshabilitado |
| `8081` | Integración original documental | Consulta sobre el corpus por ámbito. Configuración y acciones editoriales de consulta |
| `8091` | Farol híbrido simulado | Datos ficticios. Catálogo MCP, tareas persistentes y escrituras confirmadas |
| `8092` | Farol documental | Regresiones y funciones documentales del laboratorio |

La integración original y Farol usan claves de sesión y datos separados. El gateway valida host y origen. La aplicación deriva identidad y rol del servidor. Action Engine decide con manifiesto, esquema, ámbito, propiedad y confirmación. El número de revisión y el recurso se verifican en la escritura. Las confirmaciones caducan a los cinco minutos. Una confirmación repetida consulta el resultado persistido y los escritores usan operaciones idempotentes. La recuperación posterior a un arranque restaura la sesión ficticia y su vencimiento en la instancia de Farol 8091. El registro guarda una huella, el identificador interno y el vencimiento. El cierre revoca la huella y limpia la memoria asociada. La aplicación original conserva su mecanismo de sesión.

`027_assistant_working_memory` añade instantáneas estructuradas de objetivos y propuestas administrativas. Farol limita la memoria a doce tareas por sesión, veinte minutos y 96 KiB por instantánea. La memoria guarda el objetivo, la pantalla, el estilo y las etapas con sus referencias y previsualizaciones. Los registros de auditoría conservan identificadores y resultados después de expirar la memoria. El historial de conversación y el audio quedan fuera de esa persistencia. `028_assistant_visual_fixture` añade la operación confirmada de fondos a la lista permitida. Ambas migraciones pertenecen a `red_alumni_ai_lab`. Los activos y borradores de los Studios residen en `red_alumni_ai_ui`.

## Colaboración y herramientas

| Agente | Ámbito | Efecto |
| --- | --- | --- |
| Orchestrator | Todos | Resolución o delegación local |
| Knowledge | Todos | Evidencia filtrada por ámbito |
| Graduate | Graduado | Lectura y propuestas para la ficha propia y CV. Escritura curricular confirmada |
| Design | Administración | Banner inactivo, revisiones y fondo local para una biblioteca |
| Certificate | Administración | Plantilla archivada, campos dinámicos y preparación de participantes |
| Institutional | Administración | Agregados y borradores institucionales aislados |
| Review | Todos | Revisión de coherencia y requisitos |

El inventario de [Alumni Agent Studio](http://127.0.0.1:8091/admin?entity=assistant-studio) muestra el esquema MCP efectivo. `visual.preview_fixture` prepara una imagen simulada y `visual.save_fixture` solicita confirmación antes de que el escritor del Studio la incorpore. `GET /api/asistente/acciones/tareas` recupera la memoria de la sesión. `/flujos/:id/revisar` permite pausa, reanudación y renovar una confirmación para un paso vigente. Los cambios conversacionales admitidos pasan por los mismos esquemas de las herramientas. El flujo cancela y audita la confirmación sustituida en la transacción que guarda su reemplazo. `campana-taller`, `comunicado-evento`, `diseno-banner` y `diseno-certificado` comparten catálogo, con un máximo de dos preparaciones independientes en paralelo y cinco pasos por flujo.

El catálogo editorial separa la autoría, la evaluación y la aprobación. La activación explícita puede cambiar el tono y la presentación que reciben el usuario y las tarjetas. Se comparan diferencias de presentación y controles de seguridad con fixtures reproducibles. Los manifiestos, los límites y el acceso a las herramientas siguen controlados por el servidor. Las preferencias de modelos externos quedan registradas como candidatas. El transporte efectivo de la operación sigue siendo local durante la evaluación.

## Multimodalidad y presupuesto

La interfaz usa `getUserMedia` y `MediaRecorder` tras una acción explícita y libera el micrófono al detener, cancelar, salir u ocultar la pestaña. El laboratorio ofrece texto sintético editable. La síntesis opcional se limita a voces locales disponibles en español y consultas públicas documentales. El adaptador de Whisper queda separado de Farol y admite únicamente archivos sintéticos identificados en una futura autorización. El motor local para reconocer voz real queda pendiente.

El fondo fijo se produce y valida como PNG optimizado. Se identifica como simulación y se guarda con procedencia y un identificador estable por persona y Studio. Los adaptadores externos conservan listas permitidas de modelos y reservas separadas de solicitudes, tokens y neuronas. La clasificación de proveedor se limita a JSON pequeño. Las composiciones y los flujos los construye el motor local. El evaluador independiente solo admite casos sintéticos fijos. [Auditoría y registro de proveedores](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md)
