# Red Alumni AI · Fase 11 — Integración Definitiva Local, Refinamiento y Preparación de Rama

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · Rama `alumni-ai`

Cierre de la jornada de desarrollo sobre la rama autorizada `alumni-ai` (creada desde `main` conservando íntegro el árbol de trabajo de Fases 0–10).

---

## 1. Funcionalidades integradas en Fase 11

- **Rama Git autorizada (`alumni-ai`)**: creada mediante `git switch -c alumni-ai` desde `main` (`4d17060`) sin pérdida de trabajo, sin commits, push ni merge automáticos.
- **Modalidad explícita de evaluación documental local (`-EvaluacionLocal`)**:
  - Implementada en [originalLocalRuntime.js](../../backend/src/application/assistant/originalLocalRuntime.js), [assistantWebContext.js](../../backend/src/adapters/http/routes/assistantWebContext.js) y [run-original-local.ps1](../../pruebas_desarrollo/assistant/run-original-local.ps1).
  - **Deshabilitada por defecto** (`ASSISTANT_LOCAL_EVALUATION=false`, roles `ai_read_*`, `0` guías en borrador y `3` recorridos de interfaz).
  - Cuando se habilita explícitamente (`.\pruebas_desarrollo\assistant\run-original-local.ps1 -EvaluacionLocal`), queda restringida a loopback (`127.0.0.1:8081`) y `NODE_ENV=development`, utiliza únicamente los roles de solo lectura `ai_eval_{publico,graduados,admin}` (sin superusuario ni escritura al laboratorio, `feedbackEnabled: false`), conserva intacto el estado editorial `pendiente_aprobacion` de las **68 guías**, selecciona las **22 Skills**, habilita los **12 recorridos interactivos** según ámbito y muestra visiblemente el aviso **"Contenido en evaluación local · guías pendientes de aprobación institucional"** y la insignia **"En evaluación local"** en cada respuesta.
  - No almacena conversaciones personales en PostgreSQL ni en `sessionStorage` en `original-local`, y realiza **0 llamadas a Groq**.
- **Vista de solo consulta de Assistant Studio en `8081`**:
  - Añadido [assistant-studio-readonly.js](../../frontend/js/assistant-studio-readonly.js) y conectado en [ui.js](../../frontend/js/ui.js) y [admin.js](../../frontend/js/admin.js) exclusivamente para administradores autenticados en `127.0.0.1:8081`.
  - Presenta el inventario del corpus, el estado del motor documental/candidatos Groq (`openai/gpt-oss-120b` y `openai/gpt-oss-20b`), la explicación de la separación de funciones editoriales (`autor`, `evaluador`, `aprobador`, `activador`) y un acceso claramente identificado al laboratorio independiente Farol (`http://127.0.0.1:8091/admin.html?entity=assistant-studio`) sin compartir sesiones ni cookies.
  - Los endpoints editoriales `/api/asistente/studio/*` permanecen deshabilitados (`HTTP 404`) en `8081` y no se otorgan facultades editoriales automáticas a `admin@example.test`.
- **Refinamiento visual y conversacional**:
  - Pulido visual en [assistant.css](../../frontend/css/assistant.css), [assistant.js](../../frontend/js/assistant.js) y [assistant-render.js](../../frontend/js/assistant-render.js): gradiente institucional en lanzador y cabecera, distribución flex segura con barra de evaluación condicional, indicador animado de carga (`.is-busy`), tarjetas con sombra sutil e insignia de evaluación, sin desbordamiento horizontal en `1366`, `768` y `390 px` y sin afectar Banner Studio, Certificate Studio Pro ni Toasts.
  - Mejora conversacional en [intentRouter.js](../../backend/src/application/assistant/intentRouter.js) y [response.js](../../backend/src/application/assistant/response.js): reconocimiento natural de saludos compuestos (`"Hola, buenos días"`, `"Hola Alumni AI"`, etc.), reformulación pedagógica (`"No entendí"`, `"más fácil"`) y sugerencias seguras relacionadas cuando falta evidencia específica sin inventar rutas ni botones.

---

## 2. Errores detectados y corregidos durante Fase 11

1. **Saludos compuestos no reconocidos (`intentRouter.js`)**: `"Hola, buenos días"` devolvía `sin_evidencia` por coincidencia estricta de un único término de saludo. Corregido en `IntentRouter.classify` junto con soporte para `"no entendí"` y `"más fácil"` en `followUp`.
2. **Desalineación de filas CSS Grid cuando `evalBanner` está oculto (`assistant.css`)**: se migró `.ra-ai-panel` de `grid-template-rows` fijo a `display: flex; flex-direction: column` con `.ra-ai-transcript { flex: 1 1 0; min-height: 0; }`, garantizando ajuste exacto tanto con barra de evaluación visible como oculta.

---

## 3. Pruebas ejecutadas después de los últimos cambios

| Comprobación | Resultado |
| --- | --- |
| Suite de laboratorio (`run-local.ps1` + `assistant.audit.test.mjs`) | **63/63 pruebas de Node aprobadas** (`47` base/Banner/Certificate/Fases 2-3.1 + `4` web + `5` studio + `4` original-local + `3` auditoría), `0` fallos |
| Banco de evaluación y aislamiento (`evaluate-phase3.mjs`) | **132/132** estados esperados, **132/132** verificaciones de aislamiento, **111/111** evidencias, **106/106** Skills |
| Chromium · Integración original (`assistant-original.browser.mjs`, modo por defecto) | **4/4** grupos aprobados (`Directorios 22/22/2`, `7` banners, recorrido y protección) |
| Chromium · Assistant Studio (`assistant-studio.browser.mjs`) | **7/7** grupos aprobados |
| Chromium · Regresión web (`assistant.browser.mjs`, `8091` y `8092`) | **6/6** grupos aprobados (Toasts, menús móviles, modo inmersivo, Banner Studio, Certificate Studio Pro) |
| Verificación en vivo de `-EvaluacionLocal` en `8081` | **6/6** escenarios (saludo, guía paso a paso citada + pill, rechazo de intento admin, fuera de alcance sin inventar rutas, `tour-registro`, `0` overflow y `0` errores de consola en `1366`, `768` y `390 px`) |
| Re-verificación de Node tras el ajuste de `intentRouter.js` | **18/18** pruebas en `assistant.test.mjs`, `assistant.web.test.mjs`, `assistant.original.test.mjs` y `assistant.audit.test.mjs` |
| Seguridad y salud Git | `npm audit --omit=dev`: **0 vulnerabilidades** · `git diff --check`: código `0` · `git fsck --full`: código `0` · Groq: **0 solicitudes y 0 tokens adicionales** |

### Pruebas autenticadas manuales pendientes del desarrollador
Por política de no eludir autenticación ni modificar contraseñas originales:
1. Iniciar sesión en http://127.0.0.1:8081/login.html con `admin@example.test`, abrir **Gestión → Assistant Studio (consulta)** y verificar los recorridos administrativos en Banner Studio y Certificate Studio Pro.
2. Iniciar sesión con una cuenta real de graduado en http://127.0.0.1:8081/fichapersonal y verificar los recorridos de Mi ficha, CV, Experiencia y Formación académica.

---

## 4. Capturas finales de Fase 11 (sin datos personales reales)

- Escritorio `1366 × 768`: [original-8081-escritorio-1366.png](capturas/red-alumni-ai-fase-11/original-8081-escritorio-1366.png)
- Tableta `768 × 1024`: [original-8081-tablet-768.png](capturas/red-alumni-ai-fase-11/original-8081-tablet-768.png)
- Móvil `390 × 844`: [original-8081-movil-390.png](capturas/red-alumni-ai-fase-11/original-8081-movil-390.png)

---

## 5. Acceso principal, limitaciones y requisitos pendientes de producción

- **Acceso integrado principal**: http://127.0.0.1:8081/ (activo con `-EvaluacionLocal` para revisión local inmediata; modo estricto por defecto mediante `.\pruebas_desarrollo\assistant\run-original-local.ps1`).
- **Limitaciones vigentes**: Assistant Studio permanece en modo **solo consulta** en `8081` (edición/aprobación dual en Farol `http://127.0.0.1:8091/admin.html?entity=assistant-studio`); las 68 guías conservan el estado `pendiente_aprobacion`; la activación en producción sigue deshabilitada.
- **Requisitos pendientes antes de producción**: (1) aprobación institucional humana de las 68 guías, (2) creación de al menos dos cuentas administrativas reales con roles editoriales separados, (3) validación manual autenticada en `8081`, (4) validación controlada de GroqCloud mediante el endpoint operativo y (5) aprovisionamiento en VPS (TLS, `CERTIFICATE_VERIFICATION_URL`, cuotas y base aislada de corpus).
