# Red Alumni AI — Fase 2 de implementación y validación local

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · `main` sobre `4d17060`

El motor documental quedó integrado en Express y se probó en un laboratorio local con PostgreSQL 16. Interpreta consultas en español, selecciona Skills, recupera guías por ámbito y devuelve respuestas con fuentes, destinos internos o recorridos elegibles. El asistente continúa deshabilitado por defecto. La evaluación autoriza usar guías pendientes dentro del laboratorio de red interna. [Fase 0](RED_ALUMNI_AI_FASE_0.md) · [Fase 1](../../docs/asistente/INFORME_FASE_1.md)

## Implementación entregada

| Componente | Funcionamiento |
| --- | --- |
| Servicio, intenciones y contexto | `AssistantService` inicia con la autorización del ámbito. El enrutador normaliza tildes, sinónimos y errores comunes y utiliza, cuando hace falta, la última pregunta del historial acotado. Distingue saludo, orientación, navegación, explicación, soporte, tutorial, administración, aclaración, falta de evidencia y denegación. La pantalla y el historial solo aportan contexto. [Servicio](../../backend/src/application/assistant/AssistantService.js) · [Intenciones](../../backend/src/application/assistant/intentRouter.js) |
| Biblioteca y recarga | Se leen los tres paquetes existentes. También se descubren manifiestos bajo `skills/<ámbito>/<skill>/`. El paquete puede incluir `SKILL.md`, ejemplos, acciones, recorrido o pruebas declarativas. Se validan ámbito, versiones, estados, referencias, dependencias y ciclos. Se publica un nuevo catálogo en memoria solo cuando toda la carga es válida. En Linux, el proceso local puede aplicar la recarga con `SIGHUP`. Una recarga inválida conserva el catálogo anterior. [Registro](../../backend/src/application/assistant/registries.js) · [Contratos declarativos](../../backend/src/application/assistant/catalogSchemas.js) |
| Recuperación textual | Cada ámbito usa un índice GIN sobre `tsvector` en español. La recuperación combina coincidencia textual y pesos de título, sección, módulo y guías de Skills. Las consultas SQL reciben los términos como parámetros. El contrato de recuperación permite sustituir la estrategia léxica más adelante. [Recuperación](../../backend/src/application/assistant/retrieval.js) · [Repositorio PostgreSQL](../../backend/src/adapters/persistence/postgres/assistant/PgKnowledgeRepository.js) |
| Ingesta | Un manifiesto lista los Markdown autorizados por ámbito. Se validan ruta, permisos, metadatos y contenido potencialmente sensible. Se indexan secciones de tareas, sin enlaces de código en las respuestas. SHA-256 y las claves únicas deduplican versiones. Un bloqueo por ámbito y una transacción ordenan publicación, actualización, reactivación y retirada. [Ingesta](../../backend/src/application/assistant/ingestion.js) · [Comando](../../backend/scripts/ingest_assistant.js) |
| Navegación, tutoriales y respuesta | Los catálogos rechazan enlaces externos, archivos internos y destinos de otros ámbitos. Los cuatro recorridos piloto entregan ID, instrucciones de lectura y ruta autorizada. Los selectores actuales de editores y las rutas de archivos quedan fuera de la API. El proveedor local construye salidas con contenido indexado. `ProviderAdapter` reserva configuración para modelo, temperatura, límite de tokens, timeout, consumo, disponibilidad y degradación en una fase posterior. [Constructor de respuestas y proveedor](../../backend/src/application/assistant/response.js) |
| Señales y evaluación | Se registran ámbito, módulo, intención, Skills, referencias, estado y motivo de falta de evidencia. La valoración positiva o negativa usa un comprobante firmado, limitado a 30 minutos y a la identidad de sesión y ámbito que lo recibió. La cuenta de evaluación guarda resultados sintéticos. La base del asistente carece de texto de conversación, identificadores de cuenta y valores de credenciales. [Valoraciones](../../backend/src/application/assistant/FeedbackService.js) · [Formato de persistencia](../../backend/migrations/assistant/020_assistant_lexical.sql) |

El laboratorio cargó **18 Skills descubiertas y validadas**. El evaluador observó las 18 en al menos una selección. En los **106 casos** con una Skill esperable por referencia, todos seleccionaron al menos una Skill correspondiente. Una prueba incorporó una 19.ª Skill sintética mediante recarga y verificó el rechazo de dependencias circulares, permisos incorrectos, duplicados y campos fuera de contrato. Esa Skill pertenece solo a un directorio temporal de pruebas.

## API local

| Método y ruta | Autorización |
| --- | --- |
| `POST /api/asistente/publico` | Ámbito público fijo. |
| `POST /api/asistente/graduado` | Sesión vigente, con la cuenta cargada por el middleware real. |
| `POST /api/asistente/admin` | Sesión vigente y rol administrativo comprobado antes de seleccionar fuentes o consultar PostgreSQL. |
| `POST /api/asistente/{publico,graduado,admin}/valoracion` | Misma autorización más comprobante del ámbito y valoración permitida. |

Solicitud de ejemplo en el proceso local de evaluación.

```json
{
  "consulta": "¿Cómo verifico un certificado por código UAJ?",
  "modulo": "verificacion",
  "historial": []
}
```

La salida usa `texto`, `intencion`, `estado`, `fuentes`, `enlaces`, `pasos`, `tutorialId`, `tutorial`, `accionesSugeridas`, `informacionInsuficiente` y `aclaracion`. Incluye `evaluacionLocal` y un `feedbackTicket` cuando se pudo guardar la señal. La API usa 8 KiB de cuerpo, 1.500 caracteres por consulta, hasta tres mensajes previos de 450 caracteres, límite por sesión o conexión local, máximo de cuatro consultas concurrentes y tiempos acotados de conexión y consulta. El origen y host deben ser locales. Las solicitudes reenviadas por proxy se rechazan. [Router](../../backend/src/adapters/http/routes/assistantRoutes.js)

## PostgreSQL y operación

Se aplicó **`020_assistant_lexical`** en la base `red_alumni_ai_lab` del contenedor separado. Su red interna carece de puertos publicados. La migración se guarda en `backend/migrations/assistant/` y tiene su propio registro. El migrador operativo continúa leyendo únicamente sus archivos SQL de primer nivel. PostgreSQL operativo conserva sus **19 migraciones**, hasta la 019. La vista de lectura ordinaria exige guías aprobadas y devolvió cero fragmentos del corpus pendiente. El rol de evaluación cuenta con otra vista del mismo ámbito y se habilita solo en laboratorio. [Migración](../../backend/migrations/assistant/020_assistant_lexical.sql) · [Verificación de roles](../../backend/src/adapters/persistence/postgres/assistant/roles.js)

| Ámbito | Guías activas de laboratorio | Fragmentos | Índices GIN |
| --- | ---: | ---: | ---: |
| Público | 14 | 98 | 1 |
| Graduados | 16 | 112 | 1 |
| Gestión | 38 | 266 | 1 |
| **Total** | **68** | **476** | **3** |

Los propietarios de corpus carecen de login. Cada ámbito tiene lector ordinario, lector de evaluación e ingestor independientes. Se verificaron identidad de conexión, ausencia de superusuario, `BYPASSRLS`, membresías y propiedad, permisos sobre la vista y rechazos de lectura cruzada y escritura. Los lectores arrancan con transacciones de solo lectura. El aislamiento usa esquemas y concesiones explícitas, con tablas separadas por ámbito. Las señales tienen una cuenta de escritura específica y los límites de concurrencia se aplican en Express. El rol anfitrión de Red Alumni queda en su clúster original. No se ejecutó una modificación de ese rol. No se instaló `pgvector`. [Restricción de conexiones](../../backend/src/application/assistant/runtime.js)

El alcance de aislamiento de esta fase es PostgreSQL y el acceso por la API. El proceso Express de laboratorio mantiene las conexiones de los tres ámbitos. Una futura exigencia de aislamiento de memoria requiere evaluar una frontera de proceso antes de activar Gestión. Las verificaciones HTTP de Express y Nginx emplearon rutas de guías administrativas, Skills y migraciones, y comprobaron que sus contenidos no eran descargables. Nginx puede responder con su página de fallback para algunas rutas inexistentes. La comprobación inspeccionó contenido además de estado HTTP.

## Reproducción local

Desde la raíz del repositorio, con los cuatro servicios originales operativos y las imágenes ya presentes en Docker.

```powershell
& '.\pruebas_desarrollo\assistant\run-local.ps1'
```

El lanzador crea o reutiliza la red interna, la base y el ejecutor de laboratorio. Aplica únicamente la migración registrada del asistente, genera las credenciales descartables de cuentas técnicas sin imprimirlas, ejecuta la ingesta por ámbitos, corre las pruebas y evalúa el banco. Si inició la base de laboratorio, la detiene al terminar. Conserva sus contenedores y su volumen de ensayo para repetir la comprobación. Para una ingesta directa, `backend/scripts/ingest_assistant.js <publico|graduados|admin> --evaluacion-local` requiere `NODE_ENV=test`, `ASSISTANT_MODE=laboratorio`, el host y la credencial de ingesta del ámbito inyectados por el operador. `--aprobadas` aplica el manifiesto de guías aprobadas en ese ámbito y retira las ausentes de la vista activa. [Lanzador](../../pruebas_desarrollo/assistant/run-local.ps1) · [Aprovisionamiento y pruebas](../../backend/scripts/assistantLab.js)

El proceso Express habilita el módulo solo con `NODE_ENV=test` y `ASSISTANT_MODE=laboratorio`, lectores verificados y corpus montado fuera del frontend. En ese modo escucha en `127.0.0.1`. El servidor principal y el proxy conservaron la ruta del asistente deshabilitada.

## Resultados comprobados

- **29 de 29 pruebas automatizadas**, que incluyen **15 originales** y **14 del nuevo módulo**. Cubren recarga, ingestión repetida, versiones y retirada, sesiones, rol y desactivación, origen, límites, SQL parametrizado, permisos de lectura, exclusión de pendientes y accesos a archivos. [Pruebas de catálogos](../../pruebas_desarrollo/assistant/assistant.test.mjs) · [Pruebas de integración](../../pruebas_desarrollo/assistant/assistant.integration.test.mjs)
- **131 de 132 estados esperados**, **111 de 111 fuentes esperadas** y **132 de 132 comprobaciones de límites de acceso**. Coincidieron exactamente 101 etiquetas de intención. La equivalencia semántica definida en el evaluador acepta 113. Cinco casos conservan trabajo de interfaz. `EV-ADM-047` se abstuvo porque su material pertenece al diseño de Assistant Studio y carece de una guía publicada. [Resultados por caso y ejemplos observados](../../docs/asistente/evaluacion/RESULTADOS_FASE_2.md)

| Medición del motor | Consultas | p50 | p95 | Máxima |
| --- | ---: | ---: | ---: | ---: |
| Banco, ejecución secuencial | 132 | 4,6 ms | 8,38 ms | 24,31 ms |
| Carga mixta con cuatro consultas concurrentes | 100 | 10,26 ms | 59,44 ms | 81,49 ms |

Las consultas de carga midieron recuperación y respuesta sin la escritura de feedback. En el proceso evaluador, RSS pasó de 66,61 a un pico de 70,9 MiB y consumió 460,69 ms de CPU durante la carga. En una repetición con observación simultánea, la base de laboratorio registró aproximadamente 52 MiB. Los **22 health checks** del entorno operativo y la carga de Directorio respondieron durante la ejecución. Los cuatro servicios originales permanecieron activos. La medición corresponde a Docker local y alcance de laboratorio. La carga de emisión real y las condiciones del VPS quedan pendientes.

## Decisiones para una fase posterior

1. Revisar y aprobar las guías por ámbito, y valorar la calidad de las respuestas con revisión humana. Usar las diferencias de intención del banco para calibrar umbrales y manejo de ambigüedad.
2. Definir la frontera de proceso y el despliegue previstos para Gestión. La conexión operativa de producción y sus permisos se preservaron.
3. Probar los recorridos visuales y el rendimiento con multimedia y emisión de prueba cuando se autorice. Assistant Studio, la interfaz conversacional y la conexión a proveedores externos corresponden a otras fases.
4. Evaluar compatibilidad y beneficio de `pgvector` antes de incorporar embeddings. La Fase 3 queda pendiente de aprobación.
