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

## Contratos de dominio y portabilidad · 25A y 25B

| Componente | Contrato reutilizado | Acoplamiento de Red Alumni |
| --- | --- | --- |
| Servicio y motor de decisiones | El servicio recibe identidad, clasificador, guardia y reglas de selección del dominio. Conserva el flujo de cuatro niveles, los presupuestos y la alternativa documental. | Intenciones, sugerencias y bloqueo editorial se componen con `alumniDomain`. El flujo y las respuestas de Assistant Studio conservan sus reglas institucionales. |
| Catálogo y skills | El selector usa el registro y el consumidor ejecuta estrategias registradas por código de confianza, con esquemas de entrada y salida. | El cargador de archivos, los ámbitos del catálogo, los manifiestos de Red Alumni, la revisión editorial y las lecturas mediante especialistas siguen en el adaptador actual. |
| Evidencia y contexto | El recuperador valida guía, revisión, huella, módulo y destino. La respuesta documental recibe las secciones ya verificadas. | PostgreSQL conserva roles y vistas por ámbito. El índice de Studio añade revisiones locales. La conversación HTTP recibe hasta tres consultas anteriores y los flujos persisten memoria por identidad y sesión. |
| Proveedores y voz | Los adaptadores existentes conservan configuración y cuotas validadas. El supervisor emplea el cupo compartido con Whisper y Piper. | El laboratorio y los perfiles locales deciden disponibilidad. La voz y la descarga usan políticas de sesión de Red Alumni. |
| Orquestación, herramientas y MCP | Action Engine recibe catálogo, almacenamiento y política de ámbito. Valida argumentos, salida, cupo, plazo, sesión y confirmación. La cancelación se propaga a herramientas anidadas. | Los planes de `AgentOrchestrator`, la memoria de flujo, el adaptador HTTP de MCP y los escritores siguen vinculados a los procesos institucionales. El modelo puede sugerir un especialista. El servidor elige el plan y la confirmación llega por una operación separada. |
| Generación, descarga y auditoría | El consumidor valida el formato del artefacto. La descarga comprueba propietario, sesión, vencimiento y autorización editorial vigente. | El almacenamiento actual de archivos queda en memoria de Farol para Gestión. Los repositorios y la auditoría persistente permanecen separados por los roles del laboratorio. |

`readAlumniRuntimeSettings` reutiliza las variables existentes para identidad, decisiones, proveedores, presupuestos, contexto y voz. Los adaptadores y las listas de herramientas se registran en el servidor. El principal autenticado, el ámbito y las capacidades editoriales se resuelven mediante las políticas vigentes. Activar una capacidad en la configuración solo permite que el servidor considere su disponibilidad.

El ensayo de portabilidad construye dos instancias con catálogo, repositorio y registro de herramientas independientes. Comparte los contratos y las clases de producción. Las instancias reutilizan identificadores de actor, sesión, herramienta y guía para comprobar que el origen de la sesión y los datos importan. Quedan pendientes una frontera de dominio en almacenamiento persistente, enrutamiento HTTP, memoria compartida y MCP, además de pruebas de aislamiento con concurrencia entre procesos.

Los agentes de desarrollo, Git, seguridad, investigación, datos, infraestructura, diseño y calidad pueden incorporarse mediante esquemas de herramientas, una lista de permisos específica, planes del servidor y fixtures de evaluación. Las escrituras requieren un escritor autorizado e idempotente y confirmación explícita. La ampliación de `AgentOrchestrator` y los manifiestos de flujo se justifica al incorporar el primer caso real. Los ocho agentes especializados quedan pendientes.

## Comunicación y progreso para Farol 27A.1

La identidad conversacional viene del perfil de dominio. En Red Alumni, Farol se presenta en español y describe las guías y tareas disponibles para el ámbito vigente. El saludo puede acompañar una pregunta de identidad, una consulta sobre capacidades o una aclaración sin consumir una llamada al simulador. La bienvenida editorial de Studio sigue siendo una preferencia de presentación.

- Responder en una o dos frases cuando la pregunta es sencilla. Para procedimientos y comparaciones, usar los pasos y fuentes que entregue el proveedor documental. Utilizar el nivel y formato solicitados dentro del mismo ámbito.
- Pedir el dato concreto que falta cuando el objetivo es ambiguo. Usar hasta tres consultas precedentes de la misma conversación para resolver una referencia. Si falta un antecedente autorizado, pedir que el usuario identifique el tema.
- Citar la fuente o identificar el resultado de herramienta que respalda una afirmación. Si una fuente ofrece una estimación, presentarla como estimación y conservar su origen. Ante evidencia insuficiente, devolver `sin_evidencia` y evitar completar cifras, fechas o acciones con supuestos.
- Identificar una vista previa como propuesta y una escritura como completada tras la confirmación y verificación de Action Engine. Un asentimiento conversacional se responde como tal. Los permisos se resuelven en el servicio y sus adaptadores.

La futura interfaz puede consumir los siguientes indicadores. El progreso supervisado persiste por tarea y extiende el detalle con `progress.tasks[].reviewOf` cuando el plan declara una revisión. Las filas anteriores pueden carecer de ese campo.

| Estado | Señal disponible o condición para emitirlo |
| --- | --- |
| Disponible | `GET /api/asistente/contexto` válido y cliente sin consulta, captura o reproducción activa. |
| Escuchando | El cliente obtiene el micrófono y empieza la captura. |
| Transcribiendo | El cliente envía el WAV a `POST …/transcribir` y espera la respuesta. |
| Procesando | El cliente mantiene abierta una consulta HTTP. |
| Consultando información | Falta un evento público de inicio de recuperación. Mantener «Procesando» mientras solo se conozca la solicitud. |
| Ejecutando herramientas | Tarea supervisada en `ejecutando` o confirmación despachada y todavía en curso. |
| Coordinando agentes | `progress.tasks` de una tarea supervisada con pasos activos y dependencias declaradas. |
| Revisando resultados | Etapa supervisada en `ejecutando` con `reviewOf`. En campaña institucional, el paso `revision` aparece en el resultado después de ejecutarse. |
| Esperando aprobación | Confirmación real en `pending` o flujo en `esperando_confirmacion`. Aún puede haber preparaciones fallidas en `failed_steps`. |
| Reproduciendo voz | El navegador inicia la reproducción de audio. El recibo `vozId` habilita la solicitud de síntesis. |
| Cancelado | El cliente aborta su operación local o el servidor devuelve `cancelado` o `cancelled` para la operación remota. |
| Error | Falla el transporte, el motor correspondiente o el flujo devuelve `fallido`. |
| Resultado parcial | `parcialmente_completado` en el flujo o pasos válidos junto con pasos fallidos. La aprobación pendiente sigue siendo una condición independiente. |

El detalle supervisado se consulta con un identificador y una sesión vigentes. El listado y el detalle usan la misma proyección de estado. Estos indicadores permiten utilizar los mecanismos actuales de HTTP, audio y cancelación. Para indicar recuperación documental o revisión institucional en vivo haría falta emitir un evento de inicio desde el servidor. La interfaz debe limitar cualquier evento nuevo a estado y referencias autorizadas a la tarea. El contexto interno, los argumentos de herramientas y la memoria del ejecutor quedan fuera de los eventos de interfaz.

### Personalidad e interfaz de Farol 27A.2 y 27B.1

El perfil conversacional declara el nombre, los alias y los temas para cada ámbito. Las fórmulas breves comparten ese perfil y el análisis conversacional reconoce un agradecimiento antes de una negación y una solicitud de reformulación con antecedente autorizado. Una corrección explícita puede precisar el tema para recuperar guías, mientras el control de permisos evalúa la consulta completa. La respuesta conserva la evidencia del recuperador y la clasificación de origen.

`GET /api/asistente/contexto` identifica la presentación de Farol en el laboratorio de skills. El panel reutiliza sugerencias, enlaces, tarjetas, descargas y confirmaciones. Distingue las respuestas de guías y reglas locales, la composición simulada y la inferencia de modelo mediante el modo de respuesta que devuelve el servicio. La composición simulada organiza evidencia con el transporte de ensayo. La inferencia de modelo corresponde al contrato de generación real, que requiere su habilitación independiente.

El indicador del panel usa el ciclo de vida de la petición, del micrófono y del reproductor. La consulta pendiente se muestra como «Procesando». La captura inicia «Escuchando» tras conectar el micrófono, la transcripción empieza al procesar el WAV y «Reproduciendo» aparece cuando el navegador inicia el audio. Las animaciones tienen un máximo de tres ciclos y respetan la preferencia de movimiento reducido. La cancelación, el error y la espera de aprobación tienen texto accesible y señales estáticas.

El detalle de un plan supervisado presenta tareas con su agente funcional, estado, dependencias y bloqueos declarados. La coordinación se indica cuando hay varios agentes con pasos en ejecución. La revisión se deduce del campo `reviewOf` en una tarea activa. Los planes institucionales actuales conservan su tarjeta y sus confirmaciones. El cliente representa sus resultados parciales a partir de las etapas fallidas. La recuperación documental y la revisión institucional siguen usando la respuesta HTTP final. Su visualización durante la ejecución queda pendiente de los correspondientes eventos del servidor.

## Planificación supervisada 26B y 26C

Los manifiestos optativos de `WorkflowEngine` declaran los objetivos admisibles, profundidad, presupuesto y tareas. El orquestador coteja las capacidades del agente y el ámbito. El ejecutor procesa un máximo de dos tareas independientes por lote y prepara operaciones sujetas a confirmación sin compartir ese lote. `ActionEngine` valida los contratos de toda herramienta. El flujo inspecciona los resultados antes de proyectar los datos que reciben las tareas siguientes. Una alternativa solo puede utilizar herramientas de lectura, incluidas sus delegaciones.

La revisión usa otra tarea con un agente distinto y un resultado tipado. Se pueden mostrar los estados verificado, parcial, requiere corrección, requiere aprobación humana, bloqueado y no verificable. Una revisión insatisfactoria bloquea las tareas que dependen de ella. Un paso sujeto a aprobación permanece separado del razonamiento y de las dependencias restantes. El estado verificado de una operación confirmada proviene del registro de `ActionEngine`, tras confirmación humana.

Cada lote reserva llamadas y contexto antes de ejecutar. Los límites del flujo permiten hasta cinco tareas, dos alternativas y doce llamadas reservadas. Un proceso admite hasta dos flujos supervisados activos y comparte con las demás acciones el cupo existente de cuatro operaciones. El presupuesto de ejecución descuenta el tiempo de cada tramo y pasa la señal de cancelación al ejecutor. Whisper, Piper y llama.cpp conservan su propio cupo compartido. Los flujos supervisados verificados usan herramientas deterministas y carecen de invocaciones de modelos locales o de proveedores externos.

El punto de control usa el UUID, el propietario, la sesión y el vencimiento de veinte minutos de `ActionStore`. Los bloqueos de fila protegen la reserva del lote y sus resultados. Desde otra instancia se puede retomar una pausa que dejó tareas pendientes. Un punto de control con una operación iniciada y resultado incierto conserva los resultados anteriores y exige revisión antes de intentar la operación de nuevo. La vista de progreso incluye agentes, dependencias, estados, presupuesto, aprobaciones y resultados proyectados. Los datos internos del control de ejecución quedan en la memoria temporal del flujo. [Pruebas y alcance operativo](../../docs/asistente/evaluacion/README.md#colaboracion-avanzada-y-autonomia-supervisada-26b-y-26c)

## Composición especializada y persistencia 25D y 26A

`AgentOrchestrator` recibe el registro de especialistas y los manifiestos de flujo de una composición de confianza. El especialista solo puede proponer herramientas de su lista dentro de su ámbito. `SkillConsumer` valida la lectura contra el manifiesto del paquete y delega la comprobación del especialista y nivel de herramienta al orquestador. Las herramientas MCP siguen pasando por `ActionEngine`. El proceso de 8093 carga el registro institucional vigente. Los especialistas nuevos se ejercitan en el banco sintético.

| Plan sintético | Aporte verificable |
| --- | --- |
| Desarrollo, revisión, seguridad e informe | Inventario de cambio, comprobación de contrato, revisión de los controles de sesión y un informe estructurado. El comentario del resultado de desarrollo queda fuera de los argumentos de revisión. |
| Investigación, contraste y documentación | Dos fuentes tipadas, contraste de sus cifras y referencias en el informe. |
| Infraestructura, diagnóstico y propuesta | Prioridad derivada de un indicador ficticio. El escritor guarda una fila sintética solo tras confirmación humana y registra una única verificación. |
| Git, análisis y propuesta | Metadatos de cambios ficticios y un mensaje de commit propuesto. El ensayo se ejecuta sobre datos de entrada estáticos. |

Los manifiestos fijan una secuencia acíclica con lista de herramientas, máximo de cinco pasos y plazos. Los planes de ensayo declaran un límite de 3.500 bytes para entradas y resultados del flujo. La acción cancelada conserva resultados ya aceptados y bloquea pasos dependientes. El almacenamiento deduplica el objetivo por actor y sesión. La conversación ordinaria conserva sus presupuestos y contrato de respuesta.

La prueba persistente usó dos bases y dos roles del PostgreSQL descartable. Ambos dominios compartieron identificadores de actor, sesión, guía, cuota, tarea y confirmación. Después del reinicio del PostgreSQL, cada conexión volvió a leer su propia evidencia, memoria, cuota y auditoría. Los roles del ensayo recibieron una denegación al conectar a la base del otro dominio. El alcance de esta prueba es una separación por base de datos en infraestructura de ensayo. [Pruebas y límites](../../docs/asistente/evaluacion/README.md#consolidacion-mcp-y-colaboracion-25d-y-26a)

## Fronteras verificadas en 25C

| Frontera | Comprobación sintética | Alcance |
| --- | --- | --- |
| Memoria del proceso | Sesiones firmadas con claves separadas, contexto de sesión, archivos temporales y caché del proveedor. Un dominio rechazó la cookie o el contexto del otro. | Restaurar una sesión desde PostgreSQL no restaura archivos ni continuaciones en memoria. |
| PostgreSQL | Dos conexiones privadas al laboratorio ejecutaron `PgKnowledgeRepository`, `PgLlmBudget` y `ActionStore` sobre tablas temporales. Ambos dominios reutilizaron identificadores de actor, guía, tarea y confirmación. | Se comprobaron consultas, reservas, memoria, confirmación y auditoría SQL con filas independientes. Las tablas duran lo que dura su conexión. Los roles y esquemas de Red Alumni conservan los permisos previos. |
| Gateway | Dos oyentes del mismo `createAssistantGateway` se enlazaron a servicios distintos y rechazaron un `Host` u origen del otro. El servicio comprobó el ámbito y la sesión antes de responder. | La ruta a un dominio queda determinada al construir cada oyente. |
| MCP | El SDK instalado en 8091 ejercitó descubrimiento, entrada y salida tipadas, delegación autorizada, cancelación, revocación y propuestas. | La confirmación pasó por su ruta HTTP separada. La nota devuelta por una herramienta permaneció como dato. El SDK falta en el contenedor 8093. |

La descarga verifica nuevamente la cuenta tras consultar huellas y permisos editoriales. MCP transmite la señal del SDK y la desconexión HTTP al ejecutor. Las herramientas MCP consultan la vigencia de la cuenta antes y después de ejecutar, incluidas las delegaciones. Los plazos y el límite de operaciones existentes se mantienen.

Para futuros agentes de desarrollo, Git, investigación, seguridad e infraestructura, el registro de herramientas y la lista de permisos siguen siendo el punto de entrada. `WorkflowEngine` rechazó dependencias indebidas y conservó un resultado parcial ante un fallo tipado. `ActionEngine` produjo una propuesta que solo se guardó tras la confirmación HTTP y dejó constancia en auditoría. Cada futuro agente requiere definir sus herramientas, datos autorizados y efectos antes de implementar su plan.

## Autorización y persistencia

| Entorno | Función | Acceso |
| --- | --- | --- |
| `8080` | Sistema original | Asistente deshabilitado |
| `8081` | Integración original documental | Consulta sobre el corpus por ámbito. Configuración y acciones editoriales de consulta |
| `8091` | Farol híbrido simulado | Datos ficticios. Catálogo MCP, tareas persistentes y escrituras confirmadas |
| `8092` | Farol documental | Regresiones y funciones documentales del laboratorio |
| `8093` | Ensayo explícito de Agent Skills | Datos ficticios, código montado en solo lectura y medios separados de 8091 |

La integración original y Farol usan claves de sesión y datos separados. El gateway valida host y origen. La aplicación deriva identidad y rol del servidor. Action Engine decide con manifiesto, esquema, ámbito, propiedad y confirmación. El número de revisión y el recurso se verifican en la escritura. Las confirmaciones caducan a los cinco minutos. Una confirmación repetida consulta el resultado persistido y los escritores usan operaciones idempotentes. La recuperación posterior a un arranque restaura la sesión ficticia y su vencimiento en la instancia de Farol 8091. El registro guarda una huella, el identificador interno y el vencimiento. El cierre revoca la huella y limpia la memoria asociada. La aplicación original conserva su mecanismo de sesión.

`027_assistant_working_memory` añade instantáneas estructuradas de objetivos y propuestas administrativas. Farol limita la memoria a doce tareas por sesión, veinte minutos y 96 KiB por instantánea. La memoria guarda el objetivo, la pantalla, el estilo y las etapas con sus referencias y previsualizaciones. Los registros de auditoría conservan identificadores y resultados después de expirar la memoria. El historial de conversación y el audio quedan fuera de esa persistencia. `028_assistant_visual_fixture` añade la operación confirmada de fondos a la lista permitida. Ambas migraciones pertenecen a `red_alumni_ai_lab`. Los activos y borradores de los Studios residen en `red_alumni_ai_ui`.

## Colaboración y herramientas

Farol 8093 habilita `/api/asistente/{publico,graduado,admin}/evaluar-skills` en modo laboratorio. El catálogo compartido selecciona por ámbito e intención. El consumidor carga el contrato y los recursos declarados bajo demanda. La ruta registra resultados del ensayo y mantiene separada la activación ordinaria. El gateway 8081 conserva la consulta documental. [Especificación de Skills](../../docs/asistente/especificaciones/skills-e-intenciones.md)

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

La interfaz de Farol 8093 captura audio PCM16 tras una acción explícita y libera el micrófono al detener, cancelar, salir u ocultar la pestaña. Whisper local devuelve texto editable y Piper reproduce respuestas vinculadas a la sesión de Graduados o Gestión. Ambos comparten un cupo con el supervisor de generación bajo demanda. [Regresiones de voz](../../docs/asistente/evaluacion/README.md#voz-local-en-farol-8093)

El fondo fijo se produce y valida como PNG optimizado. Se identifica como simulación y se guarda con procedencia y un identificador estable por persona y Studio. Los adaptadores externos conservan listas permitidas de modelos y reservas separadas de solicitudes, tokens y neuronas. La clasificación de proveedor se limita a JSON pequeño. Las composiciones y los flujos los construye el motor local. El evaluador independiente solo admite casos sintéticos fijos. [Auditoría y registro de proveedores](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md)
