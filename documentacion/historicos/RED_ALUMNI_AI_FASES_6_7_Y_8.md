# Red Alumni AI · Fases 6, 7 y 8

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · laboratorio local

El asistente guía sobre controles reales de Red Alumni. Assistant Studio integra el catálogo, la edición versionada y la bandeja de aprendizaje en el Panel de Gestión. La aprobación y la activación local son decisiones humanas separadas. [Fases 4 y 5](RED_ALUMNI_AI_FASES_4_Y_5.md)

## Abrir Assistant Studio

Desde PowerShell en `D:\reg_egresados`, con Docker Desktop abierto:

```powershell
.\pruebas_desarrollo\assistant\run-web-lab.ps1
```

Abrir el [inicio de sesión del laboratorio](http://127.0.0.1:8091/login) y seleccionar **Gestión → Assistant Studio**, o abrir [Assistant Studio](http://127.0.0.1:8091/admin?entity=assistant-studio) tras iniciar sesión. Las dos cuentas ficticias usan la contraseña `Farol-Laboratorio-42`.

| Cuenta | Facultades en el laboratorio |
| --- | --- |
| `admin@farol.invalid` | Consultar, redactar, enviar a revisión, evaluar, proponer configuración y revisar señales. |
| `revision@farol.invalid` | Consultar, evaluar, aprobar, activar, retirar y cerrar decisiones de aprendizaje. |

Express comprueba el rol vigente, el identificador de la cuenta ficticia, el permiso de la operación y la vinculación de la sesión. Los endpoints siguen limitados a loopback y comprueban el origen. El segundo proceso, usado para las regresiones documentales, se puede abrir con `run-web-lab.ps1 -Modo documental`.

## Recorridos interactivos

El motor nativo usa anclas `data-tour-id` vinculadas a un ámbito, una superficie y una ruta permitida. Esta opción permite observar los cambios de panel dentro del iframe de Banner Studio y suspender la ayuda en modo inmersivo con un solo registro de anclas y sin incorporar una dependencia visual. El oscurecimiento deja pasar el puntero. El avance verificable se basa en un estado visible de la interfaz. El motor permite pausar, reanudar, retroceder, reintentar y cancelar. El historial de chat se conserva al iniciar una guía. [Motor](../../frontend/js/assistant-tour.js) · [Catálogo de anclas](../../frontend/js/tour-targets.js)

| Biblioteca del laboratorio | Cantidad |
| --- | ---: |
| Guías de referencia conservadas | 68 |
| Skills originales | 21 |
| Skills en la biblioteca de laboratorio | 22 |
| Pilotos interactivos | 4 |
| Recorridos interactivos adicionales | 8 |
| Recorridos registrados que ofrecen solo instrucciones documentales | 0 |

Los pilotos cubren Mi ficha, creación de un banner, plantilla de certificado y flujo de Excel. Los adicionales cubren Directorio, registro, verificación de certificados, CV, experiencia laboral, formación académica, capas de Banner y campos dinámicos. La Skill adicional **Siguiente paso verificable** se selecciona con un paso declarado y un procedimiento previo identificable. Los recorridos de práctica dejan guardado, emisión y publicación a la persona autorizada.

## Revisión, evaluación y aprendizaje

El catálogo de archivos conserva las 68 guías de referencia y sus estados. Assistant Studio guarda borradores, versiones, casos sintéticos y decisiones en `assistant_studio`. Editar crea una revisión nueva y comparar abre ambas revisiones en paralelo. El Markdown se previsualiza como texto estructurado. La validación comprueba el esquema, las referencias, la pertenencia al ámbito y las dependencias. Las Skills y recorridos usan formularios declarativos. Solo las versiones aprobadas con activación local llegan a las proyecciones de consulta.

El flujo editorial requiere un caso sintético guardado que apruebe la revisión de una guía, Skill o recorrido antes de la aprobación. La aprobación corresponde a una cuenta distinta de la autora. Restaurar vuelve a crear un borrador y permite repetir la revisión. La configuración del modelo y la personalidad siguen la aprobación humana y se restringen a parámetros no secretos. GPT-OSS 120B y 20B son candidatos configurables. Los únicos motores ejecutables desde Studio son documental y simulado.

La bandeja agrupa señales técnicas de los últimos 30 días por ámbito y módulo. Muestra insuficiencia de evidencia, problemas de guía o Skill, intenciones desconocidas, valoraciones negativas, consultas recurrentes y recorridos incompletos o con anclas faltantes. Al reindexar, se detectan también destinos estáticos del catálogo que han perdido su archivo asociado. El cierre exige vincular una versión activa y una evaluación satisfactoria ejecutada para esa versión después de activarla. El laboratorio conserva preguntas de evaluación declaradas sintéticas. Las señales de conversaciones se registran como categorías y recuentos.

La migración **022** añade versiones, auditoría, casos, evaluaciones, decisiones, señales agregadas y proyecciones de lectura por ámbito a `red_alumni_ai_lab`. El rol editorial, el de señales y los lectores del índice tienen permisos separados. La activación es transaccional y solo admite una versión activa por registro. Reindexar vuelve a construir la proyección de búsqueda sin duplicar documentos. Los presupuestos del simulador se aplican por ámbito y conservan el historial anterior. [Migración](../../backend/migrations/assistant/022_assistant_studio.sql) · [Flujo editorial](../../backend/src/adapters/persistence/postgres/assistant/StudioStore.js)

## Comprobaciones y capturas

Las pruebas de Chromium incluyen 1920 × 1080, 1366 × 768, 768 × 1024, 390 × 844 y 320 × 568. Los grupos nuevos verifican pausa y reanudación, anclas ausentes, cambio de ruta y de sesión, controles reales de ambos estudios, consulta y preview de guías, permisos editoriales, reindexación y reevaluación. El banco histórico conserva sus 132 casos.

| Comprobación final | Resultado |
| --- | --- |
| Pruebas automatizadas anteriores | 51 de 51, incluidas las 15 originales |
| Pruebas de Node nuevas | 5 de 5 |
| Chromium | 7 de 7 grupos nuevos y 6 de 6 grupos de regresión |
| Banco documental y simulado, por modo | 132 de 132 estados esperados y 132 de 132 verificaciones de aislamiento |
| Evidencia y selección de Skills, por modo | 111 de 111 verificaciones de evidencia y 106 de 106 verificaciones de Skills |
| Fallos en las corridas finales | 0 |
| Base principal y servicios | 19 migraciones, Assistant Studio ausente del esquema principal, PostgreSQL saludable y los cuatro servicios originales operativos |
| Egreso real de Groq | 0 solicitudes y 0 tokens adicionales. Registro histórico intacto |

La regresión del simulador detectó que un ámbito podía consumir el saldo de otro. La ejecución final confirmó que el simulador responde y entra en modo documental cuando se agota el presupuesto de su ámbito.

Para reproducir, iniciar la instancia simulada y ejecutar `node pruebas_desarrollo/assistant/assistant-studio.browser.mjs` desde la raíz. La regresión visual anterior usa también el modo documental en 8092. Con las interfaces de laboratorio detenidas, `.\pruebas_desarrollo\assistant\run-local.ps1` repite las pruebas de Node y el banco sin competir por conexiones de PostgreSQL.

| Captura | Archivo |
| --- | --- |
| Assistant Studio de escritorio y móvil | [1920 × 1080](capturas/red-alumni-ai-fases-6-7-8/assistant-studio-1920.png) · [390 × 844](capturas/red-alumni-ai-fases-6-7-8/assistant-studio-390.png) |
| Recorrido del Directorio | [320 × 568](capturas/red-alumni-ai-fases-6-7-8/recorrido-directorio-320.png) |
| Pilotos en editores | [Banner Studio](capturas/red-alumni-ai-fases-6-7-8/recorrido-banner-1920.png) · [Excel de Certificate Studio](capturas/red-alumni-ai-fases-6-7-8/recorrido-excel-1920.png) |
| Laboratorio y señales | [Laboratorio](capturas/red-alumni-ai-fases-6-7-8/laboratorio-1366.png) · [Aprendizaje](capturas/red-alumni-ai-fases-6-7-8/aprendizaje-1366.png) |

## Archivos principales

- **Backend.** Se añadieron `webTours.js`, `studioRules.js`, `studioSkills.js`, `studioRuntime.js`, `studioRoutesAudit.js`, `StudioStore.js`, `assistantStudioRoutes.js` y la migración `022_assistant_studio.sql`. Se modificaron `assistantRoutes.js`, `assistantWebContext.js`, `AssistantService.js`, `response.js`, `catalogSchemas.js`, `retrieval.js`, `assistantLab.js` y `assistantWebLab.js`.
- **Frontend.** Se añadieron `assistant-tour.js`, `tour-targets.js`, `assistant-studio.js`, `studio-editor.js`, `studio-learning.js`, `assistant-tour.css` y `assistant-studio.css`. Se modificaron `admin.html`, `admin.js`, `ui.js`, `api.js`, `assistant.js`, `assistant-render.js` y `assistant.css`. Las anclas se añadieron a `dashboard.html`, `index.html`, `registro.html`, `verificar-certificado.html`, `banner-studio/studio.html` y `studio.js`, `gallery.js`, `editor.js`, `import.js`, `issuance.js` de Certificate Studio.
- **Pruebas.** `assistant.studio.test.mjs` y `assistant-studio.browser.mjs` cubren los contratos añadidos. La regresión de navegador anterior conserva sus escenarios y acepta un directorio de captura separado.

## Alcance operativo

Las guías originales pendientes conservan su clasificación editorial. Assistant Studio activa y retira revisiones del laboratorio. El corpus de referencia basado en archivos conserva sus propias reglas de ingesta. La autorización de usuarios reales y la autorización de procesamiento externo tienen campos independientes con el valor deshabilitado en este entorno. La comprobación de destinos estáticos se ejecuta durante la reindexación solicitada en Studio. Los demás procedimientos prioritarios siguen disponibles como guías documentales.

La evaluación automatizada comprueba evidencia, selección, intención, destinos, recorridos y abstención frente a expectativas sintéticas. La revisión pedagógica y editorial corresponde a las personas responsables. El presupuesto y la credencial histórica de Groq se conservaron. El consumo de Groq de estas fases fue **0 solicitudes y 0 tokens**.
