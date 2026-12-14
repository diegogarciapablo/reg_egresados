# Red Alumni AI 2.0 · Fases 12 y 13

9 de diciembre de 2026 · Rama `alumni-ai` · Base `fa86433`

La burbuja de Farol convirtió una solicitud para un taller de redes y ciberseguridad en un borrador editable de Banner Studio. El administrador ficticio confirmó la operación, el servidor comprobó la revisión guardada y la burbuja abrió el borrador en el editor. El visitante y el graduado ficticio recibieron HTTP 403 al enviar la misma solicitud.

## Demostración

El borrador `farol-ai-90b45edb-6792-4f9b-ae49-c8e4a1a6ade1` está inactivo en Farol. Banner Studio registró el guardado y la auditoría de acciones registró el resultado verificado. La lista pública de Farol conservó los siete banners activos. [Abrir en Banner Studio](http://127.0.0.1:8091/admin?entity=banners&draft=farol-ai-90b45edb-6792-4f9b-ae49-c8e4a1a6ade1)

1. Iniciar sesión en [Farol](http://127.0.0.1:8091/login) con `admin@farol.invalid` y la contraseña de los fixtures de laboratorio, `Farol-Laboratorio-42`.
2. Abrir [Gestión → Banner Studio](http://127.0.0.1:8091/admin?entity=banners) y la burbuja **Red Alumni AI**.
3. Escribir «Créame un banner cinematográfico para un taller de redes y ciberseguridad utilizando los colores institucionales».
4. Revisar la composición y elegir **Confirmar borrador**. Seleccionar **Abrir borrador en el editor** cuando aparezca el resultado. Elegir **Cancelar** si solo se quiere revisar la propuesta.
5. Abrir [Assistant Studio → Agentes y acciones](http://127.0.0.1:8091/admin?entity=assistant-studio) para consultar herramientas, nivel de autonomía y auditoría.

[Vista previa en escritorio](capturas/red-alumni-ai-fases-12-13/01-vista-previa-escritorio.png) · [Confirmación verificada](capturas/red-alumni-ai-fases-12-13/02-borrador-verificado.png) · [Editor abierto](capturas/red-alumni-ai-fases-12-13/03-editor-banner-studio.png) · [Vista móvil](capturas/red-alumni-ai-fases-12-13/04-vista-previa-movil.png)

## Agent Core y Action Engine

La ruta de conversación de Farol establece el ámbito desde la sesión, intenta resolver la solicitud con el orquestador local y devuelve las consultas documentales al asistente existente. Una tarea selecciona como máximo un especialista. Cada plan admite hasta cinco pasos y dos niveles de profundidad, con un límite de cuatro segundos para la planificación. El servidor acota a cuatro las operaciones en curso. La validación de entrada y salida, el acceso a repositorios y la verificación suceden en Node.js. Los manifiestos contienen objetivos, instrucciones, herramientas, Skills, ámbitos, límites y casos de evaluación. [Orquestador y manifiestos](../../backend/src/application/assistant/agents/AgentOrchestrator.js) · [Registro de herramientas](../../backend/src/application/assistant/agents/catalog.js)

| Agente | Operación en el laboratorio |
| --- | --- |
| Orchestrator Agent | Selecciona un especialista o resuelve navegación y recorridos del catálogo. |
| Graduate Agent | Abre Mi ficha, identifica secciones pendientes y presenta un resumen del CV a partir del perfil propio. La exportación sigue en Mi ficha. |
| Design Agent | Consulta plantillas y biblioteca de Banner Studio, compone capas editables con variantes adaptables y guarda un borrador inactivo si hay confirmación. |
| Certificate Agent | Prepara y previsualiza composiciones usando plantillas activas y campos de Certificate Studio. |
| Institutional Agent | Prepara un texto editable con campos pendientes y enlaza a Gestión de Comunidad. |
| Knowledge Agent | Proyecta el corpus, las guías y los destinos correspondientes al ámbito. |
| Review Agent | Su manifiesto describe la revisión. La validación del esquema y de la revisión persistida se ejecuta en el motor y el repositorio. |

La composición del banner usa el renderizador de Banner Studio, una imagen institucional existente, variantes de imagen, capas editables, tipografía del portal, encuadres y animación. El sistema siempre guarda el banner de esta operación como inactivo y lo añade al final del orden de Farol.

## Permisos, confirmaciones y auditoría

Los niveles 0 y 1 permiten consulta y preparación automática. La escritura de nivel 2 exige confirmar desde el portal. La única herramienta registrada con escritura es `banner.create_draft`. La publicación, la emisión de certificados, las notificaciones, las operaciones masivas y las facultades administrativas sensibles quedan excluidas del catálogo.

La confirmación conserva en PostgreSQL la herramienta, el usuario, la huella de sesión, los argumentos validados, el identificador y el recurso. La versión base es cero porque la operación crea un recurso nuevo. La confirmación vence a los cinco minutos. La interfaz muestra el recurso, los estados anterior y nuevo y el número de registros afectados. Un cliente solo envía el identificador y su decisión.

El repositorio de Banner Studio comprueba la sesión y el rol vigente antes del guardado. Bloquea la fila del usuario y el flujo de escritura del banner dentro de su transacción. Verifica la configuración persistida, el propietario y la ausencia de revisión publicada. Si la auditoría del asistente falla después del commit del banner, el mismo identificador permite reconciliar la operación mientras siga vigente. Una cancelación después de comenzar la ejecución devuelve conflicto.

La migración `023_assistant_actions` crea tablas de confirmaciones, eventos y presupuesto en `red_alumni_ai_lab` con el rol restringido `ai_actions`. Las confirmaciones terminales borran los argumentos y la limpieza periódica elimina los argumentos vencidos. Los eventos registran solo identidad interna, fecha, ámbito, agente, herramienta, decisión, estado e identificadores operativos. El borrador reside en la base ficticia `red_alumni_ai_ui` porque allí opera Banner Studio. [Migración aislada](../../backend/migrations/assistant/023_assistant_actions.sql)

La comprobación de PostgreSQL en una transacción de solo lectura devolvió los valores originales. 24 graduados, 22 perfiles públicos, 7 banners, 9 plantillas, 48 certificados y 19 migraciones. La base original carece del esquema `assistant_actions`.

## MCP interno

`POST http://127.0.0.1:8091/api/asistente/acciones/mcp` usa Streamable HTTP sin sesión MCP propia y el SDK oficial `@modelcontextprotocol/sdk` 1.32.2. Cada mensaje exige la cookie firmada vigente de Farol y `X-Alumni-Context`, obtenido desde `GET /api/asistente/contexto?pantalla=admin:banners` o la pantalla correspondiente. Los clientes deben anunciar `Accept: application/json, text/event-stream` y usar JSON-RPC 2.0. Se validan host, origen, autenticación, ámbito, esquema, límites y permisos en cada llamada. `tools/list` filtra por identidad y `tools/call` comparte el motor de la burbuja.

`banner.create_draft` por MCP prepara la composición y devuelve una propuesta pendiente. La acción persistente requiere la confirmación HTTP de la misma sesión del portal. El laboratorio publica el puerto solo en loopback. La integración original y el Farol en modo documental conservan sus rutas documentales. [Especificación de transporte](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) · [SDK oficial](https://ts.sdk.modelcontextprotocol.io/server)

## Proveedores y Free Budget Mode

| Motor | Identificadores y estado |
| --- | --- |
| Documental | Motor existente preservado. Resuelve localmente las consultas de conocimiento. |
| Simulado | Conservar el híbrido de Farol y ejecutar el banco sintético de Gemini sin red. |
| Gemini | Adaptador REST oficial `generateContent`, con candidatas `gemini-3.5-flash-lite` y `gemini-3.1-flash-lite`. La salida tiene un esquema de clasificación. |
| GroqCloud | Adaptador existente con `openai/gpt-oss-120b` y `openai/gpt-oss-20b`. |

Gemini y Groq permanecen deshabilitados en esta fase. La disponibilidad pública de modelos y tarifas se contrastó con la documentación. La disponibilidad y la cuota de cada cuenta deben comprobarse en sus consolas antes de autorizar un ensayo. Free Budget Mode exige verificación vigente del nivel gratuito y facturación deshabilitada, aplica reservas atómicas por modelo, usuario, ámbito y tarea y controla solicitudes, tokens, concurrencia, HTTP 429 y circuitos. Los reintentos se limitan a errores transitorios y cada intento reserva su propio presupuesto. El adaptador Gemini solo acepta casos sintéticos predefinidos y un permiso emitido por esa política. El proceso de Farol carece de una ruta para activar el ensayo mediante variables, el frontend o Assistant Studio. [Modelos de Gemini](https://ai.google.dev/gemini-api/docs/models) · [Precios de Gemini](https://ai.google.dev/gemini-api/docs/pricing) · [Cuotas de Gemini](https://ai.google.dev/gemini-api/docs/rate-limits) · [API generateContent](https://ai.google.dev/api/generate-content) · [Llamadas a funciones en Gemini](https://ai.google.dev/gemini-api/docs/function-calling) · [Modelos y límites de Groq](https://console.groq.com/docs/rate-limits)

Se adoptaron manifiestos y delegación acotada dentro del proceso de Node.js. ADK y A2A se evaluaron como patrones de composición y colaboración remota. Ollama queda como futura implementación del contrato de proveedor. [ADK y A2A](https://developers.googleblog.com/build-cross-language-multi-agent-team-with-google-agent-development-kit-and-a2a/)

## Pruebas reproducibles

```powershell
# Pruebas nuevas y banco sintético sin acceso a proveedores
node --test pruebas_desarrollo/assistant/assistant.actions.test.mjs
node pruebas_desarrollo/assistant/evaluate-agent-synthetic.mjs

# Demostración Chromium. La ejecución normal guarda un nuevo borrador inactivo.
node pruebas_desarrollo/assistant/assistant.actions.browser.mjs

# Verificar y recapturar el borrador existente sin confirmar otro
$env:ALUMNI_ACTION_EXISTING_DRAFT = 'farol-ai-90b45edb-6792-4f9b-ae49-c8e4a1a6ade1'
node pruebas_desarrollo/assistant/assistant.actions.browser.mjs
Remove-Item Env:ALUMNI_ACTION_EXISTING_DRAFT

# Regresiones de Node y los 132 casos con PostgreSQL aislado
.\pruebas_desarrollo\assistant\run-local.ps1
node --test pruebas_desarrollo/assistant/assistant.audit.test.mjs
```

Para Chromium se usa el Playwright instalado en `.assistant-lab/browser`. Se puede indicar otra instalación con `ASSISTANT_PLAYWRIGHT` y un binario de Chromium con `ASSISTANT_BROWSER_EXECUTABLE`. Para reproducir MCP con una imagen anterior al cambio, instalar el SDK en la capa de dependencias de Farol según la [guía de continuidad](RED_ALUMNI_AI_CONTINUIDAD.md). La copia local de Farol ya incluye el SDK.

La demostración comprobó autenticación y descubrimiento MCP, intentos de suplantación, manipulación de argumentos, cancelación, rechazo al cambiar de sesión, diez solicitudes prohibidas, borrador persistido y vista móvil. Las pruebas automatizadas cubren expiración, confirmaciones concurrentes, pérdida de permisos, recuperación de un fallo posterior al guardado, instrucciones incrustadas en documentos y agotamiento de cuota.

| Verificación | Resultado |
| --- | --- |
| Node y PostgreSQL aislado | 72 pruebas aprobadas. Las 9 nuevas incluyen reservas de cuota concurrentes en PostgreSQL. |
| Chromium de regresión | 17 de 17 grupos aprobados en el original integrado, Farol, Assistant Studio y los dos Studios. |
| Chromium para acciones | 4 de 4 grupos aprobados. |
| Banco documental y aislamiento | 132 de 132 casos por modo, 111 de 111 comprobaciones de evidencia y 106 de 106 de Skills. |
| Banco sintético para Gemini | 4 de 4 con el simulador, 0 solicitudes y 0 tokens externos. |
| Dependencias de producción | `npm audit --omit=dev` devolvió 0 vulnerabilidades después de actualizar el SDK de MCP y su transporte transitivo. |

## Alcance pendiente

La próxima evaluación real de Gemini requiere una autorización específica para los cuatro casos sintéticos, verificar la cuota de la cuenta y mantener los datos institucionales fuera del ensayo. La interfaz ofrece preparación de perfiles, CV, certificados y comunicaciones. Solo el borrador de banner tiene escritura confirmable. El inventario de Assistant Studio es de consulta y el editor de agentes queda para una fase posterior.
