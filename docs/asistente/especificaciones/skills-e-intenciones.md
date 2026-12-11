# Skills e intenciones del asistente

Las Skills de Red Alumni AI son definiciones versionadas. El catálogo único admite bundles JSON, manifiestos modulares y `SKILL.md`. El servidor conserva el control del ámbito, las herramientas y los permisos efectivos.

## Contrato de la Skill

| Campo | Regla |
| --- | --- |
| `id`, `nombre`, `descripcion`, `version` | Identidad estable dentro del ámbito y versión semántica. |
| `intenciones`, `modulos` | Listas cerradas de intenciones y módulos registrados. |
| `acceso`, `permisos` | Deben ser coherentes con el archivo, la sesión, el ámbito y los permisos vigentes. Los requisitos de una tarea o ruta se revalidan aunque haya coincidido la Skill. |
| `comportamiento`, `guias`, `ejemplos` | Texto editorial, IDs de guías del mismo ámbito y ejemplos con evidencia. Un ejemplo se sirve como respuesta solo después de su aprobación, con fuente vigente y coincidiendo el contexto. `@aprendizaje` referencia el diseño interno para validar el ejemplo editorial de aprendizaje y queda fuera de las fuentes recuperables. |
| `navegacion`, `recorridos` | `ofrecer_enlace` a un ID del catálogo. Los recorridos deben existir y requerir permisos iguales o más estrictos que su Skill. El usuario decide si abre el enlace y cuándo empieza el recorrido. |
| `estado`, `aceptacion` | `deshabilitada` o `habilitada` tras revisión y pruebas. Los criterios cubren contenido respaldado, permiso, abstención y vigencia. |

La carga valida estructura, longitud, referencias, permisos, versión y estado antes de publicar el catálogo. Una recarga inválida conserva el snapshot anterior. La selección usa metadatos. Las instrucciones se leen tras seleccionar la Skill y sus recursos se leen cuando el contrato los requiere. Para `SKILL.md`, el consumidor revalida las huellas del cuerpo y de cada recurso antes de usarlo. El contrato tipado se limita a estrategias declaradas por el servidor y Action Engine aplica la autorización efectiva a cada lectura.

## Estado y decisiones de 20B.2

Hay 40 definiciones registradas, 22 anteriores y 18 con ejecución funcional verificada en el ensayo explícito de Farol. Las 18 incorporaciones tienen estado de borrador y cero activaciones ordinarias. La correspondencia con las candidatas figura en `metadata.candidate` de cada paquete. [Inventario por ámbito](../INVENTARIO.md#skills-registradas-en-20b2)

## Estabilización y segunda ola

Al cierre de la segunda ola, el catálogo contenía 60 definiciones. Las 22 anteriores conservan su circuito ordinario. Los 38 paquetes de las dos primeras olas tienen consumidor, pruebas de comportamiento y huellas de ensayo. `admin.aprendizaje` requiere una guía institucional aprobada para citar el procedimiento. La revisión visual entrega comprobaciones objetivas mientras se aprueba un manual de marca.

La revisión de procedencia cubrió los 18 manifiestos de la primera ola. Los 18 declaran desarrollo local sin URL de origen ni licencia de redistribución. Los identificadores de candidata agrupan 15 bajo `fft.*` y tres bajo `alumni.*`. Los identificadores describen el propósito y el destino previsto. La evidencia local deja pendiente la titularidad y la autorización de distribución de cada paquete y recurso. Posgrados, CV, cartas, estadísticas, validación de lotes, revisión de certificados y redacción institucional usan datos o procedimientos de Red Alumni. Esas integraciones y sus recursos requieren revisión institucional antes de reutilizarlos en otros sectores. La normalización de CSV usa `csv-parse` (MIT) y conserva sus alias del dominio en el recurso local.

Las nuevas estrategias trabajan con datos estructurados suministrados en el ensayo. Sus consumidores genéricos están separados de los adaptadores y recursos de Red Alumni. Los manifiestos vinculan las capacidades al ámbito Gestión y exigen sesión activa y rol de administrador. La selección del ensayo admite frases explícitas, exclusiones y, para archivos, un verbo de solicitud. El cargador lee el cuerpo después de seleccionar y validar la entrada. Toda lectura de herramientas institucionales de la primera ola sigue revalidándose en Action Engine.

La traducción aplica únicamente el glosario recibido. El cotejo comprueba extractos aportados, y las previsualizaciones de automatización calculan resultados locales.

## Publicación local y archivos en 21B

En Farol 8093, `/api/asistente/admin/evaluar-skills` mantiene el ensayo explícito. `/api/asistente/admin/ejecutar-skill` selecciona paquetes habilitados con verificación y aprobación vigentes. El servidor vuelve a comprobar la sesión, el ámbito, la compilación y la huella del manifiesto, las instrucciones y los recursos declarados. La conversación ordinaria conserva su contrato. Una revocación impide ejecutar o descargar resultados de la huella revocada, incluso desde el ensayo.

Desde 21C, los 38 paquetes locales cuentan con casos de publicación fijados por el servidor. Los 18 casos de la primera ola verifican los consumidores en Gestión, Graduados o Público. Las fuentes, perfiles, estadísticas y programas de esos casos son sintéticos. Las lecturas de herramientas pasan por Action Engine. La activación sigue pendiente de documentar la procedencia y los derechos de uso, y de obtener aprobación humana. Los paquetes externos conservan su política de origen fijado, licencia admitida y activación revisada.

Los resultados de Word, PDF, Excel, PowerPoint y CSV devuelven nombre, MIME, longitud, SHA-256, identificador y vencimiento. La descarga binaria se obtiene en `GET /api/asistente/admin/archivos/:id` con la misma sesión y contexto de Gestión. El archivo está en memoria hasta el vencimiento o el reinicio. El límite predeterminado por archivo es de 256 KiB, el total es de 8 MiB y el vencimiento es de 10 minutos. Se admiten seis archivos por sesión y 64 por proceso. `ASSISTANT_FILE_MAX_BYTES`, `ASSISTANT_FILE_STORE_BYTES` y `ASSISTANT_FILE_TTL_SECONDS` ajustan los límites dentro del perfil local. El presupuesto de contexto de 24 KiB se aplica a la operación textual. Los bytes del archivo quedan fuera del contexto y de la respuesta JSON.

Word genera títulos, párrafos, listas y tablas. Excel admite hasta seis hojas de 30 filas de datos y 10 columnas cada una, con encabezados fijos, filtros y formato decimal opcional. PowerPoint admite hasta 12 diapositivas editables con títulos, párrafos y viñetas. PDF admite hasta 28 párrafos, genera encabezados y números de página, y comprueba la cobertura del subconjunto latino de Noto Sans incluido (OFL-1.1). CSV usa UTF-8 con BOM, comillas y neutralización de fórmulas. La generación reutiliza `fflate` y `pdfkit`, ambos MIT.

Farol 8093 reanuda el laboratorio ya preparado al iniciar en modo `skills-trial`. La preparación inicial, con ingesta, migración y fixtures, queda disponible mediante `skills-trial --prepare`.

La preferencia de tono admite `principiante` y `directo`, con `principiante` como valor inicial. Para principiantes, nombrar el menú, explicar términos y dividir pasos. Para personas con experiencia, condensar pasos y conservar las advertencias operativas. Una preferencia de estilo no altera requisitos, nombres de botones, fuentes, alcance o permisos. Las guías de tareas administrativas también admiten pasos numerados y un resultado visible.

## Tercera ola 22A

Los 16 paquetes nuevos de Gestión tienen consumidores deterministas, sesión activa y rol de administrador como requisito. El ensayo selecciona por frases explícitas y carga el contrato después de validar la entrada. Una coincidencia específica cubre una coincidencia genérica dentro de la misma frase. Una segunda solicitud explícita puede activar su propio consumidor. Los 16 paquetes siguen en borrador con procedencia local y con la documentación de derechos y la revisión humana pendientes. [Inventario](../INVENTARIO.md#skills-registradas-en-22a)

| Capacidad | Contrato y alcance |
| --- | --- |
| Documentos | Comparación literal por ID de sección y cotejo literal de hechos ya etiquetados. Extracción textual de TSV y de tablas Markdown simples con barras escapadas, hasta cuatro tablas. Se suministran los textos y su estructura. El informe PDF organiza el resumen y las secciones declaradas con el generador de 21B. |
| Datos | La dispersión añade cuartiles interpolados, rango intercuartílico y varianza y desviación poblacionales para complementar `resumir-series`. Los atípicos son candidatos según las cercas de Tukey. La tendencia usa mínimos cuadrados sobre coordenadas crecientes y entrega pendiente y R² de la muestra. El gráfico vectorial PDF admite hasta 12 barras con eje cero. |
| Productividad | La descomposición devuelve hojas con ruta y aceptación de una jerarquía suministrada. La priorización calcula puntuación ponderada, con criterios crecientes o decrecientes. El impacto transitivo complementa `plan-estructurado` con dependientes directos e indirectos y una ruta circular cuando existe un ciclo. El cronograma entrega inicios, finales exclusivos y holguras en días desde cero, suponiendo ejecución paralela. |
| Seguridad | La detección informa clases y líneas de posibles documentos de identidad, teléfonos etiquetados, tarjetas y señales de inyección. El saneamiento prepara un nodo de texto HTML, una celda CSV o texto plano. La validación acepta textos JSON para instancia y esquema y verifica tipos simples, propiedades, obligatoriedad y cotas de longitud, cantidad o valor. Tiene un máximo de 4.000 bytes UTF-8 por texto, 12 niveles y 240 nodos. Usa la precisión de JavaScript, restringe `integer` a enteros seguros y conserva el último valor si se repite un nombre en un objeto JSON. Las referencias, los patrones y las demás palabras clave quedan fuera del perfil. |

Las equivalencias semánticas, la lectura de documentos binarios y la planificación desde texto libre quedan fuera de estos contratos. El detector de datos sensibles opera después del filtro del servidor, que sigue rechazando entradas con correos o credenciales reconocibles. Las comprobaciones heurísticas complementan la autorización del servidor. Los informes y los gráficos reutilizan la descarga y las cuotas de 21B, incluido el presupuesto textual de 24 KiB.

## Ejecución conversacional 22B

Farol 8093 distingue las preguntas documentales de las solicitudes directas de ejecución. `AssistantService` selecciona con los metadatos de publicación y consulta el esquema del consumidor antes de cargar sus instrucciones. `AgentOrchestrator` mantiene la precedencia de las acciones existentes y sus confirmaciones. Las solicitudes ambiguas piden una operación única. Las preguntas informativas, negaciones y guías de aprendizaje conservan su flujo ordinario.

La ejecución requiere una sesión activa en su ámbito y una publicación habilitada con aprobación independiente, verificación de la compilación y huella vigente. Público conserva el canal documental. Las solicitudes de Graduados y Gestión usan su propio catálogo y la autorización del servidor. Las descargas siguen en Gestión. Si un archivo depende de varios pasos, su descarga requiere que todas las publicaciones de su procedencia sigan vigentes. El catálogo real conserva 76 definiciones, con una habilidad ordinaria habilitada, 21 deshabilitadas y 54 en borrador.

| Solicitud | Entrada estructurada | Resultado |
| --- | --- | --- |
| «Compón análisis de datos» | `title` y `series` con 5 a 12 pares `label` y `value` | Dispersión, atípicos, gráfico PDF e informe PDF de las métricas calculadas. |
| «Compón planificación de tareas» | `criteria`, `tasks` con `id`, `dependencies`, `duration` y `ratings`, y `roots` | Prioridad, impacto de dependencias y cronograma. El orden de prioridad desempata tareas que pueden empezar juntas. |
| «Compón revisión documental» | `title`, `before` y `after` con secciones `id` y `text` | Comparación por sección e informe PDF de cambios. |
| «Compón saneamiento y exportación CSV» | `schema` y `json` como textos. La instancia describe una tabla con `columns` y `rows`. | Texto saneado internamente, validación estructural y CSV con neutralización de fórmulas. La validación fallida detiene la exportación. |

La respuesta de aclaración incluye los campos y un identificador de continuación de un solo uso. En el panel, **Aportar datos JSON** reutiliza el campo de mensajes. Por HTTP, la consulta `Continuar habilidad` usa `habilidad.continuacion` y `habilidad.datos`. Se pueden completar campos superiores en turnos sucesivos. Para cancelar, el panel envía `Cancelar habilidad` con el identificador. Se admiten dos continuaciones por sesión y 64 por proceso, durante cinco minutos. El panel no envía las entradas y resultados de ejecución en el historial conversacional ni los escribe en el historial de sesión del navegador.

El flujo admite hasta cuatro pasos fijos, datos JSON de 6 KiB y diez niveles, cuatro segundos de ejecución y un presupuesto acumulado de contexto de 24 KiB. Los bytes de archivo siguen en el almacén separado de 21B. El servidor valida entradas y salidas entre pasos y envía al consumidor siguiente los datos requeridos por su contrato. Los textos y JSON aportados se tratan como datos. Ante un fallo se devuelven los resultados previos cuya autorización sigue vigente. Las recetas se ejecutan de forma determinista y su medición incluye bytes de contexto, pasos ejecutados, bytes de resultados y latencia.

## Decisiones multinivel 24A

Farol activa el motor en el arranque `skills-trial` de 8093. `AssistantService.ask` devuelve internamente `decision` versión 1. El JSON del panel conserva el contrato anterior. `decision` contiene intención, nivel recomendado y resuelto, ámbito, módulo validado, continuidad, evidencia de clasificación, skills y herramientas candidatas, datos requeridos y faltantes, motivo, abstención y banderas de aclaración y escalamiento. La evidencia indica el origen de la clasificación y el número de fuentes. Una coincidencia de reglas carece de probabilidad calibrada. Las candidaturas documentales del laboratorio solo describen la selección para orientación. La ejecución exige autorización y publicación vigentes.

| Nivel | Política y condición de salida |
| --- | --- |
| 0 · Determinista | Respuestas breves con variantes controladas para frases completas, orientación sobre el micrófono según el ámbito, navegación y acciones locales autorizadas, guías y recorridos respaldados. Una confirmación conversacional acusa recibo. La confirmación de escritura pasa por Action Engine. |
| 1 · Reglas de decisión | Reutiliza `IntentRouter`, `SkillSelector`, `AgentOrchestrator` y el esquema de `SkillConsumer`. Una solicitud ambigua o con campos faltantes pide datos concretos. Dudas institucionales sin respaldo conservan la abstención. Se filtran las negaciones de operación antes de delegar. |
| 2 · Composición simulada | Solo para composición contextual con evidencia suficiente, por ejemplo una comparación o una explicación detallada. Conserva el flujo local para saludos, navegación, recorridos, simplificaciones y respuestas breves. `HybridProvider` usa el mismo contrato JSON de enfoque y referencias y lo valida antes de componer. El origen se marca como `hibrido_simulado`. El motor 24A admite exclusivamente el transporte simulado dentro del proceso. Un fallo, un presupuesto agotado o un proveedor indisponible devuelve la respuesta local. |
| 3 · Razonamiento diferido | Recomienda revisión avanzada cuando hay una comparación explícita, evaluación o justificación de riesgos, criterios o alternativas, y evidencia relacionada de otro módulo. El cupo de invocaciones del nivel es cero. Conserva la respuesta documental y registra `razonamiento_no_habilitado`. La falta de fuentes, una consulta fuera de ámbito, una ambigüedad o un error del nivel 2 no abren esta ruta. |

Configuración de 8093 dentro del perfil de laboratorio. Los valores fuera de rango vuelven al predeterminado.

| Variable | Predeterminado y rango |
| --- | --- |
| `ASSISTANT_DECISION_MAX_BYTES` | 24.576 bytes UTF-8 por consulta, entre 64 y 24.576. Incluye el texto, el historial retenido, la evidencia que recibe la respuesta y el paquete simulado construido. |
| `ASSISTANT_DECISION_MAX_STEPS` | 5 entre 1 y 5. Las recetas de skills mantienen su tope de 4. Acción, recetas y lecturas de herramientas comparten el saldo del turno. |
| `ASSISTANT_DECISION_TIME_MS` | 4.500 ms entre 1 y 4.500. También aplican los plazos más cortos de las herramientas, del proveedor y de la base de datos. Las operaciones locales síncronas se comprueban en sus puntos de control. |
| `ASSISTANT_DECISION_SIMULATED_CALLS` | 1 entre 0 y 1, con un máximo de un intento. Siguen aplicando las cuotas diarias, por cliente y por concurrencia del proveedor. |

La ruta local acota primero el historial reciente. Si la evidencia primaria excede el saldo, usa una abstención. La composición reduce el historial y los fragmentos secundarios sin sustituir la fuente principal. Las skills cargan sus instrucciones y recursos después de la selección y la validación. La telemetría en memoria agrega niveles, latencia, bytes, razones, estimaciones e invocaciones en `service.metrics.snapshot()` y emite un resumen cada 100 consultas. El contador de escalamiento evitado mide consultas sin invocación de transporte, incluidas las satisfechas desde caché. Las estimaciones derivan del tamaño en bytes. Los tokens medidos por un proveedor y los facturados quedan sin valor en 24A. La telemetría omite texto, identidad y datos de sesión.

La autorización sigue precediendo a cada operación y se revalida en las ejecuciones y confirmaciones. `admin.aprendizaje` conserva su ruta editorial de orientación. Los datos institucionales permanecen dentro del proceso y el transporte simulado no tiene red. Un eventual proveedor de 24B deberá usar entradas sintéticas aprobadas o ejecutarse en un entorno local autorizado, con versión fijada, validación de salida, evaluación por ámbito y cuotas explícitas. El nivel 3 requerirá una evaluación separada y un presupuesto aprobado antes de admitir invocaciones.

## Inferencia y contexto en 24B y 24C

El núcleo conserva `HybridProvider`, el contrato interno de decisión y la respuesta documental. El nivel 2 escala únicamente con evidencia pertinente y necesidad de composición. La coincidencia léxica y la cobertura de las secciones son criterios ordinales. Las respuestas breves, los recorridos y los procedimientos suficientemente cubiertos se resuelven en el servidor. El nivel 3 requiere una comparación explícita con evaluación de riesgos o criterios y evidencia de dos documentos. Por defecto queda en recomendación. Un error, una falta de fuentes o un presupuesto agotado conservan la salida segura del nivel anterior.

El adaptador opcional de `llama.cpp` usa `127.0.0.1` en el mismo espacio de red que el proceso cliente. Envía instrucciones en el mensaje de sistema y datos delimitados en el mensaje de usuario. La gramática construida por el servidor solo admite un enfoque y hasta cuatro identificadores de fragmentos, con la fuente primaria incluida. El servidor vuelve a comprobar estructura, referencias, duplicados y vigencia. Las respuestas con herramientas, truncadas, excesivas o inválidas se descartan. La gramática no crea acciones ni permisos. El adaptador de Groq conserva el control de egreso por muestras sintéticas preaprobadas en el evaluador histórico y no es elegible para solicitudes ordinarias del motor multinivel.

Los fragmentos secundarios repetidos se eliminan y la evidencia con señales de inyección se excluye. Para un seguimiento se conserva como máximo el turno que aportó el tema. Se excluyen nombres de skills y metadatos de módulo del paquete compacto. Los presupuestos de composición son 3.072 bytes en nivel 2 y 4.096 en nivel 3, sujetos además al saldo total y al tope conservador de entrada del adaptador. El modo `ASSISTANT_INFERENCE_COMPACT=false` desactiva únicamente la reducción de contexto para comparar mediciones. Conserva los controles de evidencia y sesión.

La caché y las llamadas en curso se comparten solo dentro de una sesión vinculada y coincidente en ámbito, actor, rol, modelo, huella, versión editorial, nivel y evidencia. Las solicitudes sin vínculo de sesión no reutilizan un resultado generativo. Se revalidan autorización y revisión antes de invocar y antes de entregar una composición. Las respuestas deterministas de escritura no se guardan en la caché de inferencia. Cuando se cancela una invocación, su cupo permanece ocupado hasta que el transporte termina.

| Límite del adaptador real local | Aplicación |
| --- | --- |
| Por solicitud | Un intento, un transporte concurrente, hasta 192 tokens de salida y una reserva conservadora de hasta 4.288 unidades para entrada y salida. La estimación de entrada en la cuota usa bytes más margen y queda diferenciada de los tokens reales. |
| Por sesión y usuario | 5 llamadas o 12.000 unidades por ventana de 15 minutos por sesión, y 10 llamadas o 24.000 por día por usuario. Ante ausencia de identidad se usa una cuota por origen. |
| Por nivel y proveedor | Nivel 2 con hasta 32 llamadas y 82.000 unidades diarias, nivel 3 con 4 y 8.000 cuando se autorice. El proveedor local tiene tope global de 36 llamadas y 90.000 unidades diarias, con reserva conservadora persistente en PostgreSQL en Farol. |
| Por coste | Techo de cobro de proveedor de USD 0. El perfil local carece de tarifa de API. Cualquier tarifa positiva requiere un presupuesto persistente de coste, ausente de la configuración 24B/24C. El consumo de hardware se mide por separado. |

Las cuotas de sesión, usuario y nivel se guardan en memoria, con claves HMAC y ventanas fijas. Reconciliación con el uso reportado por un proveedor identificado cuando está disponible. Las reservas con uso desconocido se conservan de forma conservadora. La telemetría agrega invocaciones reales, simuladas y evitadas, bytes de paquetes construidos y enviados, estimaciones, tokens medidos, errores, cancelaciones, caché y percentiles de las últimas 1.024 consultas. Los tokens reportados por un servidor local aportan medición técnica, sin facturación. Las bitácoras excluyen consultas y datos de identidad.

El laboratorio mantiene el simulador por defecto. Para habilitar un motor local autorizado se requiere `ASSISTANT_INFERENCE_LOCAL=true`, puerto local, alias de modelo y SHA-256 de los pesos verificado por el operador. El alias se valida contra la respuesta del servidor. `ASSISTANT_INFERENCE_TIMEOUT_MS` admite 250–7.500 ms y el plazo del turno se puede configurar hasta 8.000 ms. Nivel 3 requiere `ASSISTANT_INFERENCE_REASONING=true` y una evaluación aparte. La prueba en Windows usó un proceso separado. El presupuesto de Farol 8093 de 1 CPU y 512 MiB sigue vigente. [Evaluación y recursos](../evaluacion/README.md#inferencia-y-optimización-24b-y-24c)

## Motor local administrado y continuidad 24D y 24E

En 8093, el perfil de inferencia real de 24D reemplaza la conexión directa por un supervisor de llama.cpp. El arranque mantiene el simulador salvo que exista un marcador `generation/enabled` en el volumen local de Farol y un `profile.json` válido junto a los artefactos aprobados. El cambio de marcador requiere reiniciar 8093 y cada activación requiere autorización expresa. El perfil fija alias, huellas SHA-256, contexto, lotes, tipo de caché de atención, plazo e inactividad. La comprobación de huellas ocurre al configurar el supervisor y se repite si cambian los archivos. La comprobación lee los pesos, mientras que la carga en llama.cpp empieza con la primera solicitud elegible. El proceso escucha solo en `127.0.0.1`, recibe un entorno mínimo sin claves y usa un hilo de cómputo y una sola solicitud concurrente.

El supervisor informa disponibilidad, arranque, residencia, ocupación, espera, bloqueo y liberación. Reutiliza un solo proceso dentro del plazo ocioso. Un tiempo agotado, cancelación o fallo de transporte libera el proceso. Se intenta primero `SIGTERM`, seguido de `SIGKILL` si hace falta. Mientras un cierre siga pendiente se bloquean nuevas inferencias y cargas de voz. Dos fallos de inicio o de recursos abren un bloqueo hasta reiniciar. Un guardia de cgroup de 480 MiB deja margen sobre el límite asignado de 512 MiB. La expulsión es preventiva y los picos se miden también desde el cgroup. Whisper y Piper conservan sus formatos y permisos. Comparten el cupo con llama.cpp y descargan el modelo residente antes de ejecutar audio.

Nivel 2 utiliza el adaptador de 24B, la gramática acotada y la comprobación de evidencia. Las comparaciones con evidencia de dos documentos incluyen las fuentes primaria y secundaria. Cuando el motor real no completa el contrato, el turno usa el resultado documental con su modo correspondiente. La retirada del marcador restaura el simulador al reiniciar. El perfil administrado conserva nivel 3 deshabilitado, aunque el contrato histórico permita ensayos específicos separados. Los sitios, credenciales y modelos externos quedan fuera de este modo.

La identidad genérica de Farol se configura por separado del nombre y los temas de Red Alumni. Las fórmulas corteses, variantes de despedida y asentimientos se resuelven con reglas para frases completas. Un asentimiento queda en conversación. Las operaciones sensibles conservan el flujo de confirmación de Action Engine. Para una reformulación o una comparación con «eso», el asistente usa únicamente una consulta previa del historial suministrado, dentro del ámbito vigente. Puede saltar agradecimientos o saludos intermedios. Si falta un referente, pide aclaración. Los pedidos de seguir un procedimiento ya documentado conservan la ruta documental. [Banco de varios turnos](../evaluacion/README.md#motor-local-y-continuidad-24d-y-24e)

## Clasificación y precedencia

1. Express resuelve sesión y rol. La entrada pública de Fase 0 da acceso al corpus público y, con sesión válida, puede consultar el corpus de graduados por su conexión propia. Gestión usa un punto de entrada con rol vigente y su catálogo administrativo. Las pistas del cliente solo ordenan las coincidencias dentro del ámbito permitido.
2. Valida tamaño y señales de datos privados. Normaliza mayúsculas, espacios, acentos y alias curados, como CV, currículum, QR, posgrados o Mi ficha. Conserva una versión de trabajo efímera para producir la respuesta. No se copian datos entre ámbitos.
3. Busca coincidencias de intención con catálogo y guías aprobadas. Por ejemplo, «dónde», «llévame» o «abrir» con un destino único sugieren navegación. «guíame», «paso a paso» o «cómo empiezo» pueden sugerir un tutorial. «falla», «no guarda» o un mensaje del formulario sugieren una consulta técnica. Una pregunta administrativa requiere autorización y puede pedir orientación, recorrido o diagnóstico en Gestión. Una petición de ejecutar cambios recibe orientación apropiada al ámbito o una respuesta de alcance.
4. Responde de forma determinista si hay un destino inequívoco, un recorrido aprobado o una respuesta curada con evidencia. Con dudas como «¿dónde se ven los certificados?», pregunta si se quiere verificar un documento o revisar un certificado adjunto disponible en una ficha. No ofrezcas opciones protegidas a quien no puede verlas.
5. Consulta el índice de texto en español para otras preguntas. Si las guías no respaldan una respuesta, ofrece una aclaración o una abstención. El modelo configurable es una opción futura solo para interpretar o redactar con citas validadas, previa autorización de datos, presupuesto y proveedor.

| Resultado | Tratamiento |
| --- | --- |
| Informativa | Texto corto con referencia de la guía. |
| Navegación | Enlace del catálogo con nombre de pantalla. |
| Tutorial | Pasos de la guía o una invitación a un recorrido autorizado. |
| Técnica | Síntoma, verificación y solución documentada. |
| Administrativa | Explicación y enlaces de Gestión con rol verificado. Una petición de modificación no se ejecuta. |
| Fuera del conocimiento o sin acceso | Abstención, aclaración segura o ruta pública pertinente, sin revelar existencia, contenido o metadatos de fuentes restringidas. |

Los accesos de evaluación son el ámbito efectivo de entrada. Los casos de denegación permanecen con el acceso desde el que se formulan. Para aceptar el motor, validar recuperación, fuentes, exactitud de enlaces y permisos de extremo a extremo.

[Catálogo público](../catalogos/publico.json) · [Catálogo de graduados](../catalogos/graduados.json) · [Catálogo de Gestión](../catalogos/admin.json) · [Banco de casos](../evaluacion/README.md)
