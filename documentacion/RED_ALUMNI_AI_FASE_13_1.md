# Red Alumni AI · Fase 13.1

Los modelos y cuotas de esta fase describen su línea base histórica. El registro vigente para un eventual ensayo está en la [auditoría final de 2.0](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md).

9 de diciembre de 2026 · Rama `alumni-ai`

Se verificó que `.env` contiene las seis variables solicitadas para Gemini, Groq, Cloudflare, OpenRouter y Cohere. Los valores quedan en el archivo local ignorado por Git. Farol sigue sin recibir esas credenciales. Las pruebas de transporte interceptan las solicitudes y usan credenciales y respuestas ficticias.

## Registro de modelos

| Proveedor | Candidatos | Uso previsto y verificación |
| --- | --- | --- |
| Gemini | `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` | Clasificación con salida estructurada. Las fichas de Hydrogen y Flash documentan una ventana de aproximadamente un millón de tokens. [Hydrogen](https://aistudio.google.com/models/hydrogen) · [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) · [Cuotas](https://aistudio.google.com/docs/rate-limits) |
| Gemini | `gemini-decision-1` | Candidato especializado en Decisions. Queda deshabilitado en el registro de clasificación conversacional. [Foro técnico de Google](https://discuss.ai.google.dev/t/is-gemini-decision-api-available-on-google-agent-platform/202755) |
| GroqCloud | `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-safeguard-20b` | Candidatos para clasificación, planificación o revisión complementaria. La autorización de acciones corresponde al servidor. [Modelos de Groq](https://console.groq.com/docs/models) · [Límites](https://console.groq.com/docs/rate-limits) |
| Cloudflare Workers AI | `@cf/meta/llama-3.1-8b-instruct-fast`, `@cf/black-forest-labs/flux-1-schnell` | Inferencia REST y generación visual separadas. El adaptador verifica tipo y dimensiones de imagen. El presupuesto usa neuronas. [API REST](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) · [FLUX.1 schnell](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/) · [Precios](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| OpenRouter | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | Variante explícita gratuita. El modelo admite herramientas. Su ficha indica que no admite `response_format`, así que el adaptador valida el JSON de respuesta localmente. El enrutamiento exige límite de precio cero y desactiva el fallback del proveedor. [Modelo](https://openrouter.ai/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning) · [Enrutamiento](https://openrouter.ai/blog/insights/model-routing/) · [Modelos gratuitos](https://openrouter.ai/collections/free-models) |
| Cohere | `rerank-v3.5` | Reranking multilingüe de fragmentos. Contexto de 4.096 tokens. El ensayo futuro requiere una clave Trial verificada y se limita a desarrollo. [API de reranking](https://docs.cohere.com/reference/rerank) · [Contexto](https://docs.cohere.com/v2/docs/reranking-best-practices) · [Límites de Trial](https://docs.cohere.com/v2/docs/rate-limits) |

Assistant Studio muestra el registro con sus capacidades, estado y uso. Donde falta confirmación de la ventana, el costo o la disponibilidad de cuenta, el registro deja el dato sin certificar. Los adaptadores REST comparten un contrato de entrada y salida independiente del proveedor. Ollama puede implementar el mismo contrato en una fase posterior.

## Cuotas de referencia

Las observaciones del desarrollador del 8 de diciembre son valores de planificación. El sistema exige una política vigente con nivel gratuito verificado, facturación deshabilitada y topes explícitos antes de reservar consumo.

| Modelo | Solicitudes/min | Solicitudes/día | Tokens/min | Tokens/día |
| --- | ---: | ---: | ---: | ---: |
| GPT-OSS 20B, GPT-OSS 120B, Qwen 3.8 27B | 30 | 1.000 | 8.000 | 200.000 |
| GPT-OSS Safeguard 20B | 3 | 1.000 | 2.000 | 200.000 |
| Gemini 4 Hydrogen y Gemini 3.8 Flash | 5 | 20 | 250.000 | Por verificar |
| Gemini Decision 1 | 200 | 10.000 | 50.000 | Por verificar |

Se excluyen Neon, Carbon y Nano Banana 3 del conjunto de candidatos por la cuota gratuita cero observada. Cloudflare publica una asignación general de 10.000 neuronas diarias y cobro por excedente en Workers Paid. OpenRouter documenta límites de 20 solicitudes por minuto y 50 por día para variantes gratuitas de cuentas sin compra de créditos. Cohere documenta 10 solicitudes por minuto para Rerank Trial. Los valores definitivos requieren verificar cada cuenta, proyecto y modelo. [Cloudflare](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [OpenRouter](https://openrouter.ai/collections/free-models) · [Cohere](https://docs.cohere.com/v2/docs/rate-limits)

## Política y evaluación

La conversación de Farol resuelve localmente las tareas deterministas. El enrutador de candidatos admite prioridades configurables, complejidad, capacidades, latencias y calidad observada. Esos datos se pueden introducir cuando exista una evaluación real. Con la autorización actual devuelve el resultado local. La ruta de evaluación de transporte acepta solo fixtures sintéticos registrados. El contenido público, interno, personal, administrativo o secreto permanece en su ámbito local. Una respuesta del proveedor propone un especialista. Action Engine construye y valida la acción con los permisos y confirmaciones de la sesión.

La migración aislada `024_assistant_specialists` incorpora reservas por minuto y conciliación de neuronas. PostgreSQL aplica topes transaccionales por proveedor, modelo, usuario, ámbito y tarea. Una llamada de prueba reserva consumo antes de enviar, concilia cantidades notificadas y respeta `Retry-After` con un circuito. Si falla una candidata después del egreso, el router degrada a local. Las escrituras del producto permanecen independientes del transporte del modelo.

El motor documental existente sigue resolviendo consultas en PostgreSQL. El ensayo sintético compara coincidencia léxica y reranking simulado después de filtrar ámbitos, estados de guía y duplicados. Las referencias se conservan mediante identificadores del corpus de prueba. Cohere nunca recibe el corpus institucional desde Farol.

## Ensayo futuro sujeto a autorización

Presupuesto monetario propuesto de USD 0. Ejecutar una sola solicitud secuencial por modelo explícitamente autorizado, con los cuatro casos sintéticos de clasificación repartidos entre candidatos, una comparación de reranking y a lo sumo una imagen pequeña de prueba si se confirma el presupuesto de neuronas. Desactivar reintentos durante el primer ensayo y comparar validez de esquema, latencia, consumo observado y concordancia con el resultado local. Cerrar el circuito si el proveedor omite datos necesarios para comprobar la cuota. El ensayo queda pendiente de autorización independiente.

```powershell
node pruebas_desarrollo/assistant/evaluate-agent-synthetic.mjs
node --test pruebas_desarrollo/assistant/assistant.specialists.test.mjs
```
