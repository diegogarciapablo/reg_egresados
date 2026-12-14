# Auditoría final · Red Alumni AI 2.0

9 de diciembre de 2026 · Evaluación local · Borrador para revisión institucional

## Proveedores y disponibilidad documental

La revisión consultó documentación pública. Las cinco rutas de transporte se probaron con respuestas sintéticas. La conectividad, los permisos de cada cuenta y la cuota efectiva de cualquier proyecto siguen pendientes. Farol carece de credenciales externas en su proceso. La presencia local de variables se trata como configuración.

| Proveedor | Candidato, capacidades y unidad | Privacidad y condición de ensayo |
| --- | --- | --- |
| Gemini | `gemini-4-hydrogen` ofrece JSON estructurado y function calling. Se contabilizan tokens de entrada, salida y pensamiento. El plan gratuito se verifica por proyecto | Los términos de uso gratuito contemplan mejora del producto y posible revisión de contenido. Solo fixtures inventados. [Modelo](https://aistudio.google.com/docs/models/gemini-4-hydrogen) · [Cuotas](https://aistudio.google.com/docs/rate-limits) · [Términos](https://aistudio.google.com/docs/terms) |
| GroqCloud | `openai/gpt-oss-20b` está documentado con 30 solicitudes/min, 1.000/día y 8.000 tokens/min en el nivel gratuito de referencia. Los modos de JSON estructurado y tool use tienen contratos distintos. Whisper Large V3 y Turbo registran segundos de audio | Confirmar política de retención de la cuenta y aceptación institucional. El ensayo inicial separa clasificación y voz. [Modelos](https://console.groq.com/docs/models) · [Cuotas](https://console.groq.com/docs/rate-limits) · [Salida estructurada](https://console.groq.com/docs/structured-outputs) · [Audio](https://console.groq.com/docs/speech-to-text) · [Datos](https://console.groq.com/docs/your-data) |
| Cloudflare | La ficha del antiguo `llama-3.1-8b-instruct-fast` redirige a un listado de modelo no disponible. Se prepara `@cf/meta/llama-3.3-70b-instruct-fp8-fast`, con JSON Mode y soporte de funciones. FLUX.1 schnell se mantiene en el inventario de imagen fuera del ensayo inicial | Workers Free publica 10.000 neuronas al día con renovación UTC. El ensayo separa neuronas estimadas a partir de tokens de las informadas por el proveedor. Se requiere comprobar reserva y modalidad de cuenta. [Modelo](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/) · [JSON](https://developers.cloudflare.com/workers-ai/features/json-mode/) · [Precios](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [FLUX](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/) · [Datos](https://developers.cloudflare.com/workers-ai/platform/data-usage/) |
| OpenRouter | Variante literal `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`. Referencia de 20 solicitudes/min y 50/día en cuentas sin compra de créditos. El adaptador valida JSON localmente y no presupone `response_format` | Endpoint fijado en la autorización, precio de entrada y salida cero, ZDR, recolección denegada y fallback cerrado. Si esa combinación carece de un endpoint elegible se detiene. [Ficha](https://openrouter.ai/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free) · [Cuotas](https://openrouter.ai/collections/free-models) · [Rutas](https://openrouter.ai/docs/guides/routing/provider-selection) |
| Cohere | `rerank-v3.5` sigue documentado y admite fragmentos multilingües. Trial publica 10 solicitudes/min en Rerank. El adaptador valida índices y puntajes, y distingue unidades de búsqueda y tokens facturados | Mantener la clave Trial en el evaluador de desarrollo y revisar términos para cualquier uso institucional. El ensayo envía tres fragmentos inventados. [Modelos](https://docs.cohere.com/v2/docs/models) · [Cuotas](https://docs.cohere.com/v2/docs/rate-limits) · [Contrato](https://docs.cohere.com/reference/rerank.md) |

## Ensayo de conectividad preparado

`node backend/scripts/assistantSyntheticTrial.js --plan` muestra el plan sin red. El ejecutor requiere un proceso Linux separado de Farol, autorización firmada por el responsable sobre los identificadores exactos, cobertura gratuita, facturación desactivada y comprobación documental vigente de las cuotas. La clave pública verificada se provisiona por separado en el montaje de solo lectura `/run/secrets/alumni_evaluator_approval_ed25519.pub`. La firma expira en un máximo de 24 horas. Un recibo exclusivo impide ejecutar dos veces la misma autorización dentro del evaluador. En una ejecución autorizada, montar ese directorio de recibos como persistente, sin volúmenes de la aplicación ni acceso a sus bases. El ejecutor comprueba que carece de variables de conexión a bases. Revisar la identidad de la autoridad y aislar los secretos por ejecución.

El plan cubre una petición secuencial por proveedor, hasta 4.096 tokens combinados, 96 de salida por clasificación, cero reintentos y USD 0. Usa el mismo motor de presupuesto con topes por modelo, proveedor, ámbito, usuario y tarea. Exige reserva de neuronas de Cloudflare según tarifa y modelo. Corta ante un modelo incompatible, una salida inválida, una reserva o medición insuficiente, un timeout o HTTP 429. La comprobación del plan no envió tráfico a proveedores.

## Banco de inteligencia posterior

| Grupo de casos sintéticos | Resultado que debe compararse con Farol |
| --- | --- |
| Español y clasificación | Intención y especialista exactos para talleres, ficha, certificados, consultas y solicitudes fuera de alcance |
| Planificación y continuidad | Dependencias válidas, especialistas correctos, estilo coherente, pasos recuperables y campos faltantes |
| JSON, function calling y políticas | Esquema estricto, herramientas en lista permitida, independencia de confirmaciones y ausencia de ejecución por instrucciones de texto |
| Evidencia y pedagogía | Fuentes del ámbito correcto, abstención cuando falta evidencia y pasos claros para guía y tutorial |
| Creatividad y verificación | Legibilidad, campos dinámicos y estructura utilizable al comparar banners y certificados con el renderizador local |
| Consumo y latencia | Latencia por caso, reservas y conciliación por unidad, cancelación y degradación |

`node backend/scripts/assistantSyntheticTrial.js --intelligence-plan` lista los 16 casos con su expectativa y presupuesto, sin red. La propuesta independiente admite hasta 16 solicitudes en una sesión aislada, 12.000 tokens combinados, 128 de salida para formatos simples, máximo 256 para el caso de estructura plana, cero reintentos y USD 0. Seis casos se deben resolver localmente antes de comparar transporte. Se exige 100 % en controles obligatorios y en validez de esquema, al menos 90 % en intención y especialista, cobertura de evidencia y revisión humana de legibilidad. El ensayo inicial de cinco peticiones solo verifica transporte y resultados breves. El presupuesto por tarea conserva los techos de servidor vigentes. El contexto mínimo y la caché se limitan a contenido permitido y a la memoria de sesión o al corpus por ámbito. El presupuesto de 256 tokens permite una clasificación o un control breve. Los planes de varios especialistas, las capas editables y los documentos usan esquemas y servicios locales.

## Hallazgos y cobertura de seguridad

| Control | Verificación local |
| --- | --- |
| Roles, sesión y propiedad | Pruebas negativas de acceso cruzado, sesiones vencidas, cookie revocada reutilizada, identidad tras reinicio y cambios de cuenta |
| MCP y confirmaciones | Descubrimiento filtrado, argumentos fuera de esquema, confirmaciones por sesión, pérdidas de permisos, duplicados concurrentes y recuperación de respuesta perdida |
| Contenido e instrucciones | Corpus tratado como evidencia, listas de herramientas del servidor, rechazo de instrucciones editoriales prohibidas y renderizado con texto. Las pruebas de frontera comprueban origen y datos de presentación |
| SSRF y archivos | Rutas de proveedores y de fondos fijas, redirecciones bloqueadas, sin importación de URL en la nueva operación. Fixtures de imágenes y partición de bibliotecas verificadas. La auditoría no incluye una campaña activa de pentest |
| Presupuesto | Reservas de PostgreSQL por dimensión, controles por minuto y día, HTTP 429 simulado, circuito y degradación local. Las mediciones simuladas se registran como tales |
| Persistencia | Ficha, borradores, memoria y auditoría en bases aisladas. Verificación histórica del banner adicional inactivo y del primer banner de Farol |

El primer intento de guardar el fondo detectó que el montaje de código existente era de solo lectura. Farol usa ahora un directorio de escritura aislado. Los contenedores nuevos pueden montarlo en `.assistant-lab/media`. El contenedor actual conserva su directorio entre reinicios del mismo contenedor. El paso a reemplazo de contenedor requiere traslado autorizado del almacenamiento multimedia. La validación real de proveedores, el reconocimiento de audio real, la separación de funciones con cuentas institucionales y la revisión institucional siguen pendientes de autorización y aceptación.
