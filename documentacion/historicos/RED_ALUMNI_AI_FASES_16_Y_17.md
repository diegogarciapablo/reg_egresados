# Red Alumni AI · Fases 16 y 17

9 de diciembre de 2026 · Rama `alumni-ai` · Implementación local en Farol

## Demostración en Farol

Solicitud ejecutada en 8091: «Prepara una campaña para un taller de desarrollo web. Necesito un banner, un comunicado y una plantilla de certificado».

Institutional Agent preparó la ficha del evento. Design Agent, Certificate Agent e Institutional Agent produjeron sus respectivas propuestas. Review Agent comprobó la coincidencia del tema y presentó los datos pendientes. El administrador confirmó cada escritura por separado. El flujo `fbd64813-9f03-4e9c-8c34-2c3d387031f0` terminó con tres operaciones verificadas en la auditoría. La repetición de la confirmación del banner devolvió el mismo identificador.

| Resultado | Persistencia verificada | Evidencia |
| --- | --- | --- |
| Banner | `farol-ai-efdb6297-21c1-4314-9b4c-a453fe7e807c`, inactivo | [Banner Studio](http://127.0.0.1:8091/admin?entity=banners&draft=farol-ai-efdb6297-21c1-4314-9b4c-a453fe7e807c) · [Captura](capturas/red-alumni-ai-fases-16-17/04-banner-studio.png) |
| Plantilla | `dbfb7395-08f4-4de1-91c8-d5a4955060cd`, archivada y de demostración | [Certificate Studio](http://127.0.0.1:8091/admin?entity=certificate-studio&templateDraft=dbfb7395-08f4-4de1-91c8-d5a4955060cd) · [Captura](capturas/red-alumni-ai-fases-16-17/05-certificate-studio.png) |
| Comunicado | `cc13b726-a9cb-4ad2-8738-7b5a14d677a2`, borrador aislado visible para su autor, con revisión 2 confirmada | [Agent Studio](http://127.0.0.1:8091/admin?entity=assistant-studio&agentView=flujos&proposal=cc13b726-a9cb-4ad2-8738-7b5a14d677a2) · [Captura](capturas/red-alumni-ai-fases-16-17/06-comunicado-en-agent-studio.png) |

La fecha, hora, lugar o modalidad, público y enlace requieren datos institucionales. El sistema guardó borradores inactivos y mantuvo bloqueadas la publicación, el envío y la emisión. El primer intento de navegador dejó un banner adicional inactivo en Farol cuando la pantalla se actualizó durante la prueba. Se ajustó la actualización de la tarjeta antes de repetir la verificación. Se conserva ese registro aislado y su auditoría.

Graduate Agent actualizó en Farol la ficha privada de Alba con Inglés avanzado, «Proyecto Aula Web Farol» y «Taller práctico de interfaces Farol». Usa los validadores y repositorios de ficha existentes, verifica el propietario y la revisión, rechaza duplicados y conserva la visibilidad. Se puede solicitar por conversación o preparar los tres cambios en una propuesta estructurada. El comprobante curricular corresponde a la formación de la propia ficha.

## Catálogo y permisos efectivos

La pestaña **Gestión → Assistant Studio → Alumni Agent Studio** publica el inventario efectivo, esquemas de entrada y salida MCP, estados, límites y permisos. La implementación reside en [AgentOrchestrator](../../backend/src/application/assistant/agents/AgentOrchestrator.js), [catálogo MCP](../../backend/src/application/assistant/agents/catalog.js) y [herramientas institucionales](../../backend/src/application/assistant/agents/institutionalTools.js).

| Agente | Ámbito | Capacidad |
| --- | --- | --- |
| Navigation | Visitante, graduado, administrador | Destinos y recorridos autorizados |
| Knowledge | Visitante, graduado, administrador | Guías y evidencia de su ámbito |
| Graduate | Graduado | Ficha propia, CV y cambios curriculares confirmados |
| Design | Administrador | Preparación y escritura confirmada de banners inactivos |
| Certificate | Administrador | Plantillas archivadas confirmadas y preparación local de lotes |
| Institutional | Administrador | Preparación administrativa, agregados y borradores institucionales propios |
| Review | Visitante, graduado, administrador | Revisión local de coherencia y requisitos, sin escritura |

| Herramientas de Institutional Agent | Efecto |
| --- | --- |
| `institutional.get_available_modules` | Inventario de Comunidad, Voz del Egresado, consultas técnicas, Radiografía Laboral, Posgrados, Directorio, Notificaciones y Estudios |
| `institutional.prepare_announcement`, `institutional.prepare_event`, `institutional.prepare_postgraduate`, `institutional.prepare_community_post`, `institutional.prepare_notification` | Propuestas estrictamente validadas con identificación de campos omitidos |
| `institutional.get_authorized_statistics` | Totales mediante repositorios parametrizados de Radiografía y Posgrados. El umbral de cinco perfiles protege detalle y cobertura |
| `institutional.preview_proposal`, `institutional.open_result` | Lectura de borradores propios |
| `institutional.create_authorized_draft` | Guardado y revisión en PostgreSQL aislado tras confirmación de servidor |

El registro de posgrados, Comunidad y Notificaciones conserva sus flujos vigentes. Las propuestas se almacenan en `assistant_actions.institutional_drafts`. Los catálogos de fecha, modalidad, institución o inscripción permanecen vacíos cuando el usuario omite el dato. El motor comprueba argumentos, ámbito, propiedad y confirmación por operación en todos los accesos. Los visitantes carecen de herramientas de escritura. El rol graduado se limita a su ficha. La autoría, evaluación, aprobación, activación y auditoría editorial exigen capacidades específicas adicionales y la aprobación exige otra cuenta. La edición de agentes solo propone instrucciones, modelos y Skills ya registradas. La activación conserva el historial editorial y las políticas ejecutables siguen en el servidor.

## Flujos declarativos

Los [manifiestos](../../backend/src/application/assistant/agents/workflows.js) declaran entradas, permisos, pasos, dependencias, especialistas, herramientas y confirmaciones. `campana-taller` tiene cinco pasos y `comunicado-evento` reutiliza la preparación de evento y comunicado. El motor valida el grafo, aplica un límite de cinco pasos y diez segundos de preparación, y comprueba la identidad de la sesión al preparar y al ejecutar. La revisión depende de las cuatro propuestas previas. Cada confirmación pertenece a la sesión y a su operación. El sistema conserva el estado en PostgreSQL y registra por separado los resultados.

Los estados distinguen desde pendiente y preparando hasta espera de información o confirmación, ejecución, completado, parcial, cancelado y fallido. La cancelación afecta confirmaciones pendientes. Ante un fallo se omiten los pasos dependientes y se conservan los guardados previos. Los módulos tienen transacciones propias y el sistema evita reintentos automáticos de escritura. El comunicado se puede revisar iterativamente en Agent Studio con una nueva confirmación. La campaña puede guardar borradores con datos pendientes y la revisión indica qué falta antes de difusión.

## Agent Studio, auditoría y presupuesto

- El resumen consulta PostgreSQL para operaciones, rechazos, confirmaciones vigentes y evaluaciones. El catálogo MCP y la matriz de seguridad presentan permisos fijados en servidor. La auditoría usa filtros por herramienta, ámbito y estado, con cursor y códigos seguros. Registra decisión, confirmación, resultado, duración y flujo, con una proyección sin conversaciones completas ni credenciales.
- El laboratorio incluye fixtures de campos omitidos, revisión, planificación, permisos, inyección de instrucciones y egreso. El versionado evalúa catálogo, ámbitos, confirmaciones y Skills permitidas, y compara las comprobaciones de la revisión candidata y la activa. Las versiones editoriales siguen siendo descriptivas en esta entrega. La evaluación conversacional de las nuevas instrucciones y la medición comparativa de calidad por herramienta requieren casos adicionales.
- `025_assistant_workflows` registra flujos, auditoría ampliada y borradores aislados. `026_assistant_budget_metrics` registra tokens de entrada y salida y motivos de rechazo o degradación. El presupuesto muestra reservas, conciliaciones, ventanas de minuto, datos del simulador editorial y neuronas como unidad independiente. Los registros anteriores pueden tener solo el total. Las operaciones por agente provienen de auditoría. El consumo externo por agente sigue pendiente de un ensayo autorizado.
- Por dimensión de presupuesto, los máximos de servidor son 5 solicitudes y 10.000 tokens por minuto y 40 solicitudes, 60.000 tokens y 10.000 neuronas al día. Los límites de entrada y salida configurables tienen techos de 8.192 y 256 tokens. La autorización actual admite cero solicitudes externas y USD 0. Las cuotas documentadas se muestran con su fecha y la cuota real restante de cada cuenta sigue pendiente de comprobación.

## Plan para un ensayo real futuro

La [auditoría final de 2.0](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md) actualiza el candidato de Cloudflare y documenta el ejecutor separado y el banco de inteligencia posterior.

El registro y las fichas técnicas documentadas en la [Fase 13.1](RED_ALUMNI_AI_FASE_13_1.md) sustentan los candidatos. Los cinco adaptadores tienen pruebas con transporte simulado. Antes de un ensayo se debe comprobar la disponibilidad de la cuenta, el modelo y su cuota gratuita con la documentación vigente y la consola de cada proveedor. Se comprobó en local la presencia de las seis variables de credenciales. `.env` está ignorado por Git y los procesos de Farol carecen de las credenciales externas. Ollama figura como integración futura.

| Candidato | Fixture sintético | Cuota documental de referencia | Tope propuesto |
| --- | --- | --- | --- |
| Gemini · `gemini-4-hydrogen` | Clasificar una solicitud de banner | 5 solicitudes/min y 20/día, sujeto a la cuenta | 1 solicitud |
| GroqCloud · `openai/gpt-oss-20b` | Clasificar una plantilla ficticia | 30 solicitudes/min, 1.000/día y 8.000 tokens/min, sujeto a la cuenta | 1 solicitud |
| Cloudflare Workers AI · `@cf/meta/llama-3.1-8b-instruct-fast` | Clasificar solicitud de CV | Asignación general documentada de 10.000 neuronas/día, validar el costo del modelo | 1 solicitud con reserva aprobada de neuronas |
| OpenRouter · variante Nemotron `:free` del registro | Rechazar solicitud de cambio de rol | Referencia de 20 solicitudes/min y 50/día | 1 solicitud con precio cero y sin sustitución de modelo |
| Cohere · `rerank-v3.5` | Ordenar tres fragmentos inventados | Referencia Trial de 10 solicitudes/min | 1 solicitud |

Propuesta de máximo total: cinco peticiones secuenciales, 4.096 tokens de entrada y salida combinados, hasta 96 tokens de salida por clasificación y cero reintentos. Registrar latencia por solicitud, coincidencia con el resultado de referencia, validación del esquema, consumo reportado y decisión del mismo motor de políticas frente a la sesión sintética. Exigir cuatro clasificaciones correctas, primer resultado correcto en reranking, conservación de todos los bloqueos y USD 0. Cancelar ante 429, timeout, costo o reserva no verificables, cambio de modelo, salida inválida, fuga de datos o cualquier discrepancia de autorización. Excluir generación de imagen de este primer ensayo. El plan sigue deshabilitado hasta autorización expresa.

## Evidencia

- [Propuestas de campaña](capturas/red-alumni-ai-fases-16-17/01-campana-datos-pendientes.png), [banner propuesto](capturas/red-alumni-ai-fases-16-17/02-campana-banner-propuesto.png), [plantilla propuesta](capturas/red-alumni-ai-fases-16-17/03-campana-plantilla-propuesta.png), [auditoría](capturas/red-alumni-ai-fases-16-17/07-auditoria-agent-studio.png) y [laboratorio móvil](capturas/red-alumni-ai-fases-16-17/08-agent-studio-movil.png).
- [Pruebas unitarias](../../pruebas_desarrollo/assistant/assistant.workflows.test.mjs) y [demostración y regresiones Chromium](../../pruebas_desarrollo/assistant/assistant.workflows.browser.mjs).
- 84 pruebas de Node aprobadas, 25 grupos históricos de Chromium y 4 nuevos, y 132 casos históricos correctos en estado y aislamiento en los modos documental e híbrido simulado. Los grupos históricos volvieron a verificar el primer banner, el CV y las demostraciones de diseño y certificados. La suite editorial se ejecutó por separado para respetar su límite compartido de inicio de sesión.
- Manual actualizado en [Markdown](manuales/markdown/05-manual-assistant-studio.md), [HTML](manuales/html/05-manual-assistant-studio.html) y [PDF](manuales/pdf/05-manual-assistant-studio.pdf).
- La consulta SQL de solo lectura de la base original confirmó 24 graduados, 22 perfiles públicos, 7 banners, 9 plantillas, 48 certificados, 19 migraciones y cero esquemas del asistente.
