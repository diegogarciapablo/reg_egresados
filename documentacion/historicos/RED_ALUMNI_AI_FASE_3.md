# Red Alumni AI — Fase 3 de motor híbrido y personalidad

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · `main` sobre `4d17060`

Alumni AI conserva el motor documental y añade una modalidad híbrida para explicaciones complejas con evidencia autorizada. La Fase 3 verificó el proveedor simulado, el adaptador de Groq mediante transporte de prueba y el modo degradado. La API sigue limitada al laboratorio local. La integración real con Groq queda pendiente de una clave y de la autorización explícita del caso sintético. [Fase 0](RED_ALUMNI_AI_FASE_0.md) · [Fase 1](../../docs/asistente/INFORME_FASE_1.md) · [Fase 2](RED_ALUMNI_AI_FASE_2.md)

## Proveedor evaluado

La documentación oficial consultada el 8 de diciembre de 2026 muestra estos identificadores y límites resumidos para el plan Free. Los límites efectivos pertenecen a la organización y pueden cambiar. La tabla documenta disponibilidad anunciada, sin una verificación autenticada de cuenta. Los tres modelos figuran entre los que admiten salidas estructuradas estrictas. [Modelos Groq](https://console.groq.com/docs/models) · [Límites publicados](https://console.groq.com/docs/rate-limits) · [Salidas estructuradas](https://console.groq.com/docs/structured-outputs)

| Modelo | Identificador configurado | Límites Free publicados | Criterio para una prueba real |
| --- | --- | --- | --- |
| GPT-OSS 20B | `openai/gpt-oss-20b` | 30 RPM, 1.000 RPD, 8.000 TPM y 200.000 TPD | Predeterminado para probar la integración y la respuesta breve. |
| GPT-OSS 120B | `openai/gpt-oss-120b` | 30 RPM, 1.000 RPD, 8.000 TPM y 200.000 TPD | Comparar fidelidad, explicación y costo de tokens con la misma entrada sintética. |
| Qwen 3.8 27B | `qwen/qwen3.8-27b` | 30 RPM, 1.000 RPD, 8.000 TPM y 200.000 TPD | Modelo de vista previa para comparar español y adherencia. Su disponibilidad puede cambiar. |

El identificador anterior `qwen/qwen3-32b` quedó retirado y el validador lo rechaza. Los nombres de Gemini y Ollama quedan como futuros adaptadores del contrato de generación. Se usa el nivel estándar `on_demand` con confirmación manual del plan gratuito antes de permitir egreso. El adaptador usa un destino HTTPS fijo, deshabilita redirecciones y envía solicitudes de texto estructurado sin herramientas. [Retirada de modelos](https://console.groq.com/docs/deprecations) · [Niveles de servicio](https://console.groq.com/docs/service-tiers) · [Adaptador](../../backend/src/adapters/ai/GroqCloudAdapter.js)

## Motor, personalidad y Skills

- **Documental.** Saludos, destinos conocidos, tutoriales, aclaraciones conocidas y preguntas directas conservan una respuesta local. La configuración permite un tono cercano o directo. La API acepta preferencias de nivel, detalle y dispositivo sin cambiar los permisos. La respuesta ofrece destinos y sugerencias de la pantalla solo si están autorizados. [Servicio](../../backend/src/application/assistant/AssistantService.js) · [Constructor de respuesta](../../backend/src/application/assistant/response.js)
- **Híbrido.** La autorización y la recuperación ocurren antes de preparar el contexto. El modelo recibe una pregunta, hasta dos mensajes anteriores admitidos, hasta dos Skills relevantes y un máximo de seis extractos. Su salida selecciona el enfoque y referencias de esos extractos. El servidor compone la explicación con texto respaldado y un inicio del estilo elegido. Las paráfrasis libres quedan fuera de este contrato porque el validador local no puede garantizar su equivalencia factual. Los pasos, permisos, enlaces y tutoriales siguen derivándose de fuentes y catálogos, con límites de tamaño y validación estricta. [Proveedor híbrido](../../backend/src/application/assistant/llm/HybridProvider.js) · [Contrato](../../backend/src/application/assistant/llm/contract.js)
- **Degradado.** Los fallos de red, tiempo, disponibilidad, cuota y respuestas inválidas devuelven el contenido documental. La preferencia de fallback controla si se indica la degradación, con el motor local siempre disponible. Los intentos con 429 respetan `Retry-After` acotado y abren un circuito. Un fallo transitorio elegible admite un solo reintento dentro del plazo. [Límites y reintentos](../../backend/src/application/assistant/llm/limits.js)
- **Aprendizaje supervisado.** La API conserva las valoraciones y las señales de Fase 2. La ambigüedad, ausencia de evidencia, necesidad de completar una guía o falta de una Skill o recorrido producen propuestas de revisión tipadas. La valoración negativa tiene su propia categoría de revisión. El registro guarda metadatos y el conocimiento requiere aprobación humana. Assistant Studio permanece como diseño. [Retroalimentación](../../backend/src/application/assistant/FeedbackService.js)

Al comienzo había **18 Skills**. Se agregaron **3**, se modificaron **0** de sus definiciones anteriores y se cargaron **21**. Las tres nuevas superaron sus verificaciones de selección, ámbito y referencias en la prueba específica. Las 18 anteriores conservaron sus identificadores y versiones. Los **106 de 106** casos con una Skill aplicable por referencia seleccionaron una compatible. El registro indexa por módulo, guía y ejemplo en la recarga y consulta candidatos del ámbito vigente. El proveedor recibe un subconjunto. Las reglas de seguridad se aplican fuera de las Skills. [Registro](../../backend/src/application/assistant/registries.js) · [Pruebas](../../pruebas_desarrollo/assistant/assistant.llm.test.mjs)

| Skill nueva | Uso |
| --- | --- |
| `publico.seguimiento-contextual` | Continuidad corta de tareas públicas, como retomar una pregunta sobre verificación. |
| `graduados.aprendizaje-inicial` | Acompañamiento progresivo para Mi ficha, CV y formación, con contexto de dispositivo. |
| `admin.explicacion-progresiva` | Explicación gradual de prerrequisitos y tareas de los estudios para personal que comienza. |

## Seguridad, consumo y datos

El laboratorio usa el mismo aislamiento de Fase 2. La migración aditiva **`021_assistant_llm_budget`** se aplicó en la base separada y agrega una cuenta de cuota que carece de acceso al corpus. El sistema reserva solicitudes y tokens de forma atómica por día de La Paz, incluso si un intento falla y su cobro queda incierto. El presupuesto del contexto usa una estimación conservadora por bytes UTF-8 más un margen para la estructura. Esa estimación no es el tokenizador del proveedor. Las cifras de uso que devuelve el proveedor se almacenan aparte de la reserva. [Migración](../../backend/migrations/assistant/021_assistant_llm_budget.sql) · [Cuota PostgreSQL](../../backend/src/adapters/persistence/postgres/assistant/PgLlmBudget.js)

Los valores iniciales limitan el modelo a 40 solicitudes y 100.000 tokens reservados por día, cinco solicitudes por usuario y 12 por IP por minuto, dos solicitudes concurrentes, un timeout de tres segundos y 300 tokens de salida. En caché se guarda solo el plan validado durante 30 segundos. Su clave considera ámbito, identidad, rol, versión del catálogo, Skill, evidencia y contexto. Si llegan solicitudes equivalentes en curso, comparten la misma llamada. Las métricas registran modalidad, conteos, latencia y motivos, con contenido de consulta y credenciales fuera del registro. [Configuración](../../backend/src/application/assistant/llm/config.js) · [Caché y validación](../../backend/src/application/assistant/llm/HybridProvider.js)

Para Groq, el producto solo puede enviar **el caso fijo y ficticio con contenido y huella aprobados**, desde el canal público de laboratorio y con historial vacío. El adaptador impide egreso de todos los fragmentos institucionales y las consultas de sesión. La simulación local puede trabajar con guías pendientes del laboratorio. Autorizar su lectura local no habilita su envío externo. [Política de egreso](../../backend/src/application/assistant/llm/egress.js) · [Egreso probado](../../pruebas_desarrollo/assistant/assistant.llm.test.mjs)

Groq indica que retiene metadatos de uso sin el contenido de la conversación. La inferencia normal carece de retención por defecto, aunque el proveedor contempla registros temporales por fiabilidad y abuso, normalmente hasta 30 días con posibles obligaciones legales. El estado de funciones como procesamiento por lotes y ajuste fino tiene reglas separadas. Los datos retenidos se alojan en EE. UU. y el operador puede revisar Zero Data Retention en los controles de su organización. Esta fase usa únicamente solicitudes síncronas y deja pendiente la verificación de la configuración real de cuenta. [Política de datos Groq](https://console.groq.com/docs/your-data)

## Pruebas y resultados

| Modalidad local | Casos | Estado esperado | Intención exacta | Evidencia | Skill | Aislamiento | p50 | p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Documental Fase 3 | 132 | 132 | 111 | 111/111 | 106/106 | 132 | 4,82 ms | 11,56 ms |
| Híbrida con simulador | 132 | 132 | 111 | 111/111 | 106/106 | 132 | 4,79 ms | 10,47 ms |

El banco de 132 casos se mantuvo. **La clasificación exacta pasó de 101 a 111** y el estado esperado pasó de 131 a 132. La respuesta a Assistant Studio explica que el módulo sigue pendiente y describe el flujo futuro de revisión. Los dos modos conservaron la evidencia y el aislamiento. En la prueba híbrida, **2 consultas del banco** llamaron al simulador y **130** se resolvieron localmente. Cuatro escenarios adicionales ejercieron seguimiento de turnos, principiantes y comparación entre módulos. Se midieron **6 llamadas simuladas** en conjunto, con 11.033 tokens estimados de entrada y 3.680 de entrada y 132 de salida reportados por el simulador. Los p95 corresponden a ejecución secuencial y carecen de latencia de red externa. [Auditoría de las 31 diferencias, resultados y ejemplos](../../docs/asistente/evaluacion/RESULTADOS_FASE_3.md)

Aprobaron **41 de 41 pruebas**. Incluyen las 29 de la fase anterior, entre ellas las 15 originales, y 12 adicionales para límites, 429, timeout, recuperación, salida inválida, privacidad, transporte Groq simulado, revisión humana, cuota atómica y API del laboratorio. PostgreSQL principal conserva sus **19 migraciones** y el health check devolvió `ok`. Los cuatro servicios originales siguieron operativos. La calidad del español y la fidelidad de una salida real de GPT-OSS o Qwen permanecen sin medir. Los ejemplos locales permiten revisar la composición de texto respaldado, sin una evaluación lingüística completa de todos los casos. [Suite nueva](../../pruebas_desarrollo/assistant/assistant.llm.test.mjs) · [Evaluador](../../pruebas_desarrollo/assistant/evaluate-phase3.mjs)

## Reproducción y prueba real pendiente

Ejecutar la suite desde la raíz sin clave ni conexión a Groq.

```powershell
& '.\pruebas_desarrollo\assistant\run-local.ps1'
```

Para una futura prueba real, obtener la clave en **API Keys** de GroqCloud después de comprobar el plan Free y los límites de la organización. Introducirla solo en el `.env` local del backend bajo `ASSISTANT_LLM_API_KEY`. Mantener el launcher de pruebas sin egreso. Para el proceso local de validación con salida autorizada a Groq, configurar el presupuesto PostgreSQL separado, `NODE_ENV=test`, `ASSISTANT_MODE=laboratorio`, `ASSISTANT_ENABLED=true`, `ASSISTANT_LLM_ENABLED=true`, `ASSISTANT_LLM_PROVIDER=groq` y un modelo permitido. Tras revisar el caso mostrado a continuación, registrar su identificador con huella en `ASSISTANT_LLM_APPROVED_FIXTURE` y confirmar el plan Free con `ASSISTANT_LLM_FREE_PLAN_CONFIRMED=true`. La única solicitud con egreso es el texto exacto de `question` a `POST /api/asistente/publico`, con historial vacío. [Guía de clave Groq](https://console.groq.com/docs/quickstart) · [Variables de ejemplo](../../.env.example) · [Lanzador aislado](../../pruebas_desarrollo/assistant/run-local.ps1)

```powershell
node --input-type=module -e "import { syntheticApproval, syntheticSample } from './backend/src/application/assistant/llm/egress.js'; console.log(JSON.stringify({ approval: syntheticApproval, ...syntheticSample }, null, 2));"
```

El nombre y contenido del caso son ficticios. La clave real y el permiso de envío siguen pendientes. Las interfaces conversacionales, Assistant Studio y la Fase 4 quedan fuera de esta entrega.
