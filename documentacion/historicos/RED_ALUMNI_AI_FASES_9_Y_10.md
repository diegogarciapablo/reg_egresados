# Red Alumni AI · Cierre de Fases 9 y 10 (Documentación, Auditoría Final y Preparación para Producción)

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · laboratorio local

Este informe consolida el cierre de la **Fase 9 (Documentación institucional reproducible)** y la **Fase 10 (Auditoría final de seguridad, funcionalidad, rendimiento y preparación documental para producción)**, continuando directamente sobre el estado verificado en [Fase 8.1](RED_ALUMNI_AI_FASE_8_1.md).

---

## 1. Fase 9 — Documentación generada y generador reproducible

Se construyó el generador reproducible [generate_manuals.js](../../backend/scripts/generate_manuals.js), sin dependencias externas adicionales en el host y capaz de compilar desde las **68 guías**, **22 Skills** y **12 recorridos interactivos** los siete manuales institucionales en **Markdown, HTML y PDF (A4)** con identidad visual de la UAJMS, ambos logos auténticos (`escudo-uajms.jpg` y `logo-informatica.png`), texto negro legible (`#111111`), tablas adaptadas a impresión, aviso explícito de **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL**, separación clara de entornos (`8080`, `8081`, `8091`/`8092` y futuro despliegue) y capturas reales etiquetadas como **Capturas de laboratorio (Farol)**.

Comando de regeneración:

```powershell
node backend/scripts/generate_manuals.js
```

| Manual | Alcance / guías compiladas | Markdown | HTML | PDF (A4) |
| --- | --- | --- | --- | --- |
| **Índice general de manuales** | Catálogo y matriz de entornos | [README.md](manuales/README.md) | — | — |
| **Manual general de usuarios** | 30 guías (14 público + 16 graduados; sin guías admin) | [MD](manuales/markdown/01-manual-general-usuarios.md) | [HTML](manuales/html/01-manual-general-usuarios.html) | [PDF](manuales/pdf/01-manual-general-usuarios.pdf) |
| **Manual administrativo** | 18 guías de Panel de Gestión | [MD](manuales/markdown/02-manual-administrativo.md) | [HTML](manuales/html/02-manual-administrativo.html) | [PDF](manuales/pdf/02-manual-administrativo.pdf) |
| **Manual de Banner Studio** | 8 guías de portada, capas y publicación | [MD](manuales/markdown/03-manual-banner-studio.md) | [HTML](manuales/html/03-manual-banner-studio.html) | [PDF](manuales/pdf/03-manual-banner-studio.pdf) |
| **Manual de Certificate Studio Pro** | 12 guías de editor, Excel, emisión y QR/UAJ | [MD](manuales/markdown/04-manual-certificate-studio-pro.md) | [HTML](manuales/html/04-manual-certificate-studio-pro.html) | [PDF](manuales/pdf/04-manual-certificate-studio-pro.pdf) |
| **Manual de Assistant Studio** | Flujo editorial Farol + propuesta de roles reales | [MD](manuales/markdown/05-manual-assistant-studio.md) | [HTML](manuales/html/05-manual-assistant-studio.html) | [PDF](manuales/pdf/05-manual-assistant-studio.pdf) |
| **Manual técnico** | Arquitectura, seguridad, inventario completo y producción | [MD](manuales/markdown/06-manual-tecnico.md) | [HTML](manuales/html/06-manual-tecnico.html) | [PDF](manuales/pdf/06-manual-tecnico.pdf) |
| **Guías rápidas** | 12 procedimientos principales en formato conciso | [MD](manuales/markdown/07-guias-rapidas.md) | [HTML](manuales/html/07-guias-rapidas.html) | [PDF](manuales/pdf/07-guias-rapidas.pdf) |

- **Cobertura**: `30 + 18 + 8 + 12 = 68/68` guías compiladas. Ninguna guía fue aprobada automáticamente (`68/68` siguen en `pendiente_aprobacion`).
- **Privacidad**: el generador y la prueba automatizada `assistant.audit.test.mjs` verifican `0` contraseñas, `0` claves API, `0` datos personales reales y `0` guías administrativas filtradas en el manual de usuarios.

---

## 2. Fase 10 — Auditoría final de seguridad, funcionalidad y rendimiento

### 2.1 Resultados consolidados de pruebas

| Suite / Comprobación | Estado | Resultado verificado |
| --- | --- | --- |
| Suite base y asistente en laboratorio (`run-local.ps1`) | **Aprobada** | **59/59** pruebas de Node (`47` base/Banner/Certificate/Fases 2-3.1 + `4` web + `5` studio + `3` original-local), `0` fallos |
| Pruebas nuevas de auditoría Fases 9 y 10 ([assistant.audit.test.mjs](../../pruebas_desarrollo/assistant/assistant.audit.test.mjs)) | **Aprobada** | **3/3** pruebas (68 guías sin auto-aprobación, 22 Skills, 12 recorridos, 7 manuales MD/HTML/PDF sin fugas, bloqueo de producción en `originalLocalRuntime` y supresión de señal en `8081`) → **62/62** pruebas de Node en total |
| Banco de evaluación y aislamiento (`evaluate-phase3.mjs`) | **Aprobada** | **132/132** estados esperados, **132/132** comprobaciones de aislamiento, **111/111** verificaciones de evidencia, **106/106** verificaciones de Skills (documental e híbrido simulado) |
| Chromium · Integración original (`assistant-original.browser.mjs`) | **Aprobada** | **4/4** grupos (`Directorios 22/22/2`, `7` banners, recorrido interactivo y protección de Gestión/estudios) |
| Chromium · Assistant Studio (`assistant-studio.browser.mjs`) | **Aprobada** | **7/7** grupos en 5 resoluciones (12 recorridos, controles de Banner y Certificate Studio, ciclo editorial dual, laboratorio y aprendizaje) |
| Chromium · Regresión web (`assistant.browser.mjs`, `8091` y `8092`) | **Aprobada** | **6/6** grupos (ámbitos público/graduados/admin, Toasts, menús móviles, modo inmersivo, degradación por cuota) → **17/17** grupos de Chromium |
| Verificación extendida en `127.0.0.1:8081` | **Aprobada** | 7 rutas públicas con `0` errores de consola y `0` HTTP `404`, suspensión en menú móvil (`390 × 844`), recorrido de verificación y `0` fugas en `/.env`, `/backend/.env` y `/.assistant-lab/groq-phase31.ndjson` |
| Auditoría de dependencias (`npm audit --omit=dev`) | **Aprobada** | **0 vulnerabilidades** |
| Inicio de sesión autenticado y pantallas privadas en `8081` con `admin@example.test` | **Pendiente (manual)** | No se eludió ni modificó la contraseña original; requiere comprobación manual autorizada del desarrollador |
| Validación real de GroqCloud mediante el endpoint operativo | **Pendiente** | Mantenida pendiente por restricción de `0` llamadas a Groq; subsiste la validación sintética de Fase 3.1 (`40` req / `15.773` tokens históricos) |

### 2.2 Seguridad y aislamiento auditados

- **Autenticación real en `8081`**: `originalAssistantGateway.js` acepta solo el par firmado `session` + `session.sig`, descarta `alumni_lab_session`, revalida contra `/api/auth/me` con `redirect: "error"`, comprueba `isActive` y rol real en servidor, y vincula cada contexto privado con HMAC-SHA256 (`x-alumni-context`).
- **Aislamiento de bases y red**: `egresados_db` conserva **19 migraciones** y **0 tablas del asistente**; `egresados_ai_lab_db` opera en `egresados_ai_lab_net` (`Internal: true`, sin puerto publicado) con migraciones `020`, `021` y `022`; `egresados_ai_original_local` usa exclusivamente roles `ai_read_{publico,graduados,admin}` (sin superusuario, sin escritura al laboratorio) y rechaza `NODE_ENV=production`.
- **Corrección incorporada y verificada**: en [assistant-tour.js](../../frontend/js/assistant-tour.js) se suprimió el envío de `POST .../senal` cuando `context?.entorno === "original-local"`, eliminando errores `404` en consola al cancelar recorridos en `8081` sin alterar las señales de aprendizaje en Farol.
- **Protección de credenciales y Groq**: `.env` y `.assistant-lab/` están excluidos de Git y Docker; consumo de Groq en Fases 8.1, 9 y 10 = **0 solicitudes y 0 tokens** (`.assistant-lab/groq-phase31.ndjson` intacto en 78 líneas).

### 2.3 Rendimiento y estabilidad locales (sin proveedor externo)

| Medición (12 solicitudes secuenciales locales) | p50 | p95 | Máx. |
| --- | ---: | ---: | ---: |
| `8080` · `GET /api/graduates` (directo) | 7,50 ms | 66,04 ms | 66,04 ms |
| `8081` · `GET /api/graduates` (a través del proxy integrado) | 8,39 ms | 11,60 ms | 11,60 ms |
| `8081` · `GET /api/asistente/contexto?pantalla=publico:directorio` | 3,22 ms | 5,00 ms | 5,00 ms |
| `8081` · `POST /api/asistente/publico` (motor documental local) | 6,67 ms | 22,98 ms | 22,98 ms |
| `8091` · `POST /api/asistente/publico` (motor híbrido simulado) | 12,03 ms | 60,68 ms | 60,68 ms |

Consumo de memoria en reposo/operación medido con `docker stats --no-stream`:

| Contenedor | Memoria usada / Límite | Estado |
| --- | --- | --- |
| `egresados_db` | 58,44 MiB / 7,71 GiB | Saludable |
| `egresados_backend` | 115,1 MiB / 7,71 GiB | Activo |
| `egresados_frontend` | 6,63 MiB / 7,71 GiB | Activo |
| `egresados_pgadmin` | 297,1 MiB / 7,71 GiB | Activo |
| `egresados_ai_lab_db` | 22,44 MiB / 384 MiB | Activo (interno) |
| `egresados_ai_original_local` | 27,25 MiB / 384 MiB | Activo (`127.0.0.1:8081`) |
| `egresados_ai_lab_ui_simulado` | 56,88 MiB / 512 MiB | Activo (`127.0.0.1:8091`) |

---

## 3. Preparación para producción (plan documental — NO ejecutado)

> **Dictamen de despliegue**: **NO PREPARADO TODAVÍA PARA PRODUCCIÓN** mientras existan los bloqueos enumerados en la sección 3.2.

### 3.1 Arquitectura, configuración y operación recomendada

- **Arquitectura**: mantener la base principal (`egresados2-db`, migraciones `001`–`019`) completamente separada de la base de conocimiento del asistente (`red_alumni_ai_lab`, migraciones `020`–`022`) en una red interna Docker sin exposición del puerto `5432`.
- **Requisitos del VPS**: añadir al menos **+512 MB RAM** dedicados (servicio del asistente + PostgreSQL del corpus), volumen persistente separado para el corpus y proxy inverso con TLS.
- **Configuración segura**: `COOKIE_SECURE=true`, `CERTIFICATE_VERIFICATION_URL=https://<dominio>/verificar-certificado`, `Cache-Control: no-store`, `rate-limit`, validación estricta de `Host`/`Origin` y habilitación explícita por entorno (`ASSISTANT_ENABLED`).
- **Migraciones aisladas**: nunca ejecutar `020`–`022` sobre `egresados2-db`; aplicar las migraciones del asistente solo sobre su base dedicada con roles `ai_read_*`, `ai_events`, `ai_llm_budget` y `ai_studio` de mínimo privilegio.
- **Gestión de credenciales y presupuesto Groq**: inyectar `ASSISTANT_LLM_API_KEY` desde entorno seguro del servidor (fuera de Git y sin registro en logs), conservar `openai/gpt-oss-120b` (predeterminado) y `openai/gpt-oss-20b` (alternativa), imponer presupuestos diarios/por minuto por ámbito en `assistant_events.llm_budget` y degradar automáticamente a motor documental ante agotamiento o error de red.
- **Permisos editoriales reales**: mantener Assistant Studio fuera de producción mientras exista un único administrador (`admin@example.test`). Requerir al menos **dos cuentas administrativas reales verificadas** con facultades explícitas y separadas en `assistant_studio` (`autor`/`evaluador` vs. `aprobador`/`activador`) conservando la regla de servidor `author_id !== approver_id`.
- **Aprobación de conocimiento**: revisar y aprobar las 68 guías por módulos (empezando por público y graduados) mediante evaluación sintética antes de publicarlas en las vistas `ai_read_*`.
- **Actualización y recuperación**: respaldos independientes por base (`pg_dump` separado para aplicación y corpus), reindexación idempotente tras actualizaciones y reversión segura deshabilitando `/api/asistente` sin impactar el portal principal ni Banner/Certificate Studio.

### 3.2 Lista de bloqueos y requisitos pendientes para producción

1. **Aprobación institucional humana de las 68 guías** (`0` publicadas actualmente).
2. **Definición y provisión de al menos dos cuentas administrativas reales** con roles editoriales separados para habilitar Assistant Studio sin romper la aprobación dual.
3. **Prueba manual autenticada en `127.0.0.1:8081`** con el administrador original (`admin@example.test`) y un graduado real.
4. **Validación real de GroqCloud mediante el endpoint operativo** (bajo límites controlados y previa revisión de políticas de datos / Zero Data Retention).
5. **Aprovisionamiento de infraestructura VPS** (recursos adicionales, TLS, variables de entorno seguras, respaldo y monitoreo).

---

## 4. Inventario final del conocimiento

| Activo | Cantidad | Detalle |
| --- | ---: | --- |
| Guías de referencia | **68** | `14` público · `16` graduados · `38` admin (todas en `pendiente_aprobacion`) |
| Skills registradas | **22** | `18` en `skills/{scope}.json` + `3` manifests de Fase 3.1 + `1` Skill de laboratorio (`graduados.progreso-verificable`) |
| Recorridos interactivos en Farol | **12** | `4` pilotos (`tour-ficha`, `tour-banner`, `tour-cert-plantilla`, `tour-cert-excel`) + `8` adicionales |
| Recorridos habilitados en `8081` | **3** | `tour-directorio`, `tour-verificacion` y `tour-cv` |
| Manuales generados (Fase 9) | **7 × 3** | 7 Markdown + 7 HTML + 7 PDF (A4) + índice `documentacion/manuales/README.md` |

El listado completo ítem por ítem de las 68 guías, 22 Skills y 12 recorridos se encuentra en la sección 6 del [Manual Técnico](manuales/markdown/06-manual-tecnico.md).
