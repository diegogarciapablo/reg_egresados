# Red Alumni AI · Guía de Continuidad Operativa

9 de diciembre de 2026 · Red Alumni Informática Yacuiba · UAJMS · `D:\reg_egresados` (rama `alumni-ai`)

La integración de la [Fase 11](RED_ALUMNI_AI_FASE_11.md) conserva el modo documental en 8081. Las [Fases 12 y 13](RED_ALUMNI_AI_FASES_12_Y_13.md) incorporaron el Agent Core, el Action Engine y MCP en Farol simulado. La [Fase 13.1](RED_ALUMNI_AI_FASE_13_1.md) añade adaptadores externos deshabilitados y el registro de modelos. Las [Fases 14 y 15](RED_ALUMNI_AI_FASES_14_Y_15.md) añaden cambios confirmados de ficha propia, revisiones de banner y borradores de Certificate Studio. El primer borrador de demostración sigue disponible en el [editor de Farol](http://127.0.0.1:8091/admin?entity=banners&draft=farol-ai-90b45edb-6792-4f9b-ae49-c8e4a1a6ade1).

Las [Fases 16 y 17](RED_ALUMNI_AI_FASES_16_Y_17.md) incorporan campañas multiagente, borradores institucionales aislados, cambios confirmados de idiomas, proyectos y formación de la ficha propia, y Alumni Agent Studio dentro de la pestaña existente.

Las [Fases 18 y 19](RED_ALUMNI_AI_FASES_18_Y_19.md) añaden memoria de trabajo, reanudación, fondos y voz simulada. La [arquitectura de 2.0](RED_ALUMNI_AI_2_0_ARQUITECTURA.md) documenta el catálogo y los permisos vigentes. La [auditoría](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md) incluye el ensayo sintético preparado y el [plan de producción](RED_ALUMNI_AI_2_0_PLAN_PRODUCCION.md) se mantiene para revisión.

### Fase 19.1 · Pulido visual

- Los avisos de datos originales y datos ficticios se muestran dentro del panel de Alumni AI y en el encabezado de su Studio. La portada vuelve a situar el carrusel inmediatamente después de la barra superior. El lanzador y el chat comparten un robot SVG local con movimiento opcional para el puntero.
- El micrófono y el botón de envío comparten fila. El asistente cede el espacio al menú móvil, los diálogos y los editores en pantalla completa. Los Toasts conservan sus controles.
- Archivos afectados en `frontend`: `assets/alumni-robot.svg`, `js/ui.js`, `js/assistant.js`, `js/assistant-render.js`, `js/assistant-studio.js`, `js/assistant-studio-readonly.js`, `css/styles.css`, `css/assistant.css` y `css/assistant-studio.css`.
- Verificación dirigida mediante `node pruebas_desarrollo/assistant/assistant-polish.browser.mjs`. La comprobación usa 8081 y 8091, con 8080 como referencia geométrica para el carrusel, y usa cuentas ficticias de Farol para las superficies autenticadas. La regresión exhaustiva queda para la auditoría de Neon.

---

## 1. Mapa de entornos locales

| Entorno | URL | Contenedor de entrada | Base de datos y migraciones | Estado |
| --- | --- | --- | --- | --- |
| Sistema original | http://127.0.0.1:8080/ | `egresados_frontend` → `egresados_backend` | `egresados_db` (`reg_egresados_colores_egresados_pg_data`, `001`–`019`) | Activo |
| Original + Alumni AI integrado | http://127.0.0.1:8081/ | `egresados_ai_original_local` | App original + `red_alumni_ai_lab` solo lectura (`-EvaluacionLocal` opt-in con 68 guías en evaluación y 12 recorridos; estricto por defecto) | Activo (`-EvaluacionLocal`) |
| Panel de Gestión integrado | http://127.0.0.1:8081/admin.html | `egresados_ai_original_local` | Autenticación real `/api/auth/me` + vista **Assistant Studio (consulta)** | Activo |
| Laboratorio Farol (simulado) | http://127.0.0.1:8091/ | `egresados_ai_lab_ui_simulado` | `red_alumni_ai_ui` (ficticia) + `red_alumni_ai_lab` (`020`–`028`) | Activo con Action Engine, MCP y recuperación de tareas |
| Assistant Studio editorial (solo Farol) | http://127.0.0.1:8091/admin.html?entity=assistant-studio | `egresados_ai_lab_ui_simulado` | Separación editorial completa con cuentas ficticias (sin compartir sesión) | Activo |
| Laboratorio Farol (documental) | http://127.0.0.1:8092/ | `egresados_ai_lab_ui_documental` | Mismo esquema Farol, motor documental puro | Detenido (bajo demanda) |
| pgAdmin local | http://127.0.0.1:5050/ | `egresados_pgadmin` | Administración visual local | Activo |

---

## 2. Comandos esenciales (PowerShell desde `D:\reg_egresados`)

```powershell
# (Primera vez en un equipo nuevo) Aprovisionar la base aislada red_alumni_ai_lab y los roles ai_read_* / ai_eval_*
.\pruebas_desarrollo\assistant\run-local.ps1

# Iniciar la integración original en modo estricto por defecto (solo guías aprobadas + 3 recorridos)
.\pruebas_desarrollo\assistant\run-original-local.ps1

# Iniciar la integración original en modalidad explícita de evaluación local (68 guías en revisión + 12 recorridos)
.\pruebas_desarrollo\assistant\run-original-local.ps1 -EvaluacionLocal

# Detener únicamente la integración original (8081)
.\pruebas_desarrollo\assistant\run-original-local.ps1 -Detener

# Iniciar / detener Farol híbrido simulado (8091) o documental (8092)
.\pruebas_desarrollo\assistant\run-web-lab.ps1
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Detener
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Modo documental
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Modo documental -Detener

# Ejecutar suite completa de Node + banco de 132 casos (detener antes 8081/8091/8092)
.\pruebas_desarrollo\assistant\run-local.ps1

# Ejecutar pruebas de auditoría de Fase 9-10 y pruebas de integración de navegador
node pruebas_desarrollo/assistant/assistant-original.browser.mjs
node pruebas_desarrollo/assistant/assistant-studio.browser.mjs

# Pruebas del Action Engine, MCP local y banco sin egreso
node --test pruebas_desarrollo/assistant/assistant.actions.test.mjs
node pruebas_desarrollo/assistant/evaluate-agent-synthetic.mjs
node pruebas_desarrollo/assistant/assistant.actions.browser.mjs

# Pruebas y demostraciones de ficha, diseño y certificados
node --test pruebas_desarrollo/assistant/assistant.specialists.test.mjs
node pruebas_desarrollo/assistant/assistant.specialists.browser.mjs

# Flujos, idiomas, proyectos, formación y Agent Studio
node --test pruebas_desarrollo/assistant/assistant.workflows.test.mjs
node pruebas_desarrollo/assistant/assistant.workflows.browser.mjs

# Memoria, voz y plan de ensayo sin acceso a proveedores
node --test pruebas_desarrollo/assistant/assistant.advanced.test.mjs
node backend/scripts/assistantSyntheticTrial.js --plan

# Regenerar los 7 manuales en Markdown, HTML y PDF
node backend/scripts/generate_manuals.js
```

---

## 3. Reglas invariantes de seguridad y conservación

1. **Aplicar las migraciones `020`–`028` exclusivamente en `red_alumni_ai_lab`**. La base principal conserva `19` migraciones (`001`–`019`) y `0` esquemas del asistente.
2. **Nunca mezclar datos originales con Farol**. Toda prueba destructiva o de creación/emisión/publicación se ejecuta solo en `8091`/`8092` o mediante fixtures aislados.
3. **Datos originales verificados e intactos**: `24` usuarios activos (`1` admin `admin@example.test`), `24` graduados (`22` perfiles públicos), `7` banners, `9` plantillas de certificados (`3` activas), `48` certificados, `2` logos institucionales activos.
4. **Assistant Studio en `8081` permanece permitido únicamente como vista de solo consulta (`Assistant Studio (consulta)`)**; las capacidades editoriales (edición, aprobación, activación y reindexación) siguen restringidas a Farol (`8091`/`8092`) y deshabilitadas en producción mientras no existan al menos dos cuentas administrativas reales con roles editoriales separados (`autor`/`evaluador` vs. `aprobador`/`activador`).
5. **No aprobar automáticamente las 68 guías** (`docs/asistente/`) ni disparar llamadas no autorizadas a GroqCloud (`.assistant-lab/groq-phase31.ndjson` conserva el histórico de Fase 3.1: `40` solicitudes / `15.773` tokens; `0` adicionales).
6. **El egreso a los cinco proveedores sigue deshabilitado.** Las credenciales de `.env` permanecen fuera del proceso de Farol. Las escrituras confirmables de 8091 abarcan la ficha propia, banners inactivos, plantillas archivadas, borradores institucionales y fondos de demostración en las bibliotecas de Farol.

---

## 4. Actualizar un contenedor Farol anterior al SDK de MCP

Ejecutar desde la raíz del repositorio si el contenedor Farol usa una imagen anterior a las fases 12 y 13. El SDK y su árbol de dependencias están registrados en `package-lock.json` para las próximas imágenes. Esta actualización local copia las dependencias faltantes al contenedor de Farol en ejecución y evita reemplazar su imagen o reiniciar servicios originales.

```powershell
$farol = 'egresados_ai_lab_ui_simulado'
npm.cmd install --prefix .assistant-lab/mcp-sdk-1.32.2 --save-exact --omit=dev --ignore-scripts --no-audit --no-fund @modelcontextprotocol/sdk@1.32.2
docker cp '.assistant-lab/mcp-sdk-1.32.2/node_modules' "${farol}:/tmp/alumni-mcp-node-modules-1322"
docker exec -u 0 $farol sh -c 'set -e; sdk=/usr/src/app/node_modules/@modelcontextprotocol/sdk; deps=/tmp/alumni-mcp-node-modules-1322; mkdir -p $sdk/node_modules /usr/src/app/node_modules/@hono/node-server; cp -a $deps/@modelcontextprotocol/sdk/. $sdk/; cp -a $deps/@hono/node-server/. /usr/src/app/node_modules/@hono/node-server/; for pkg in $deps/*; do if [ ${pkg##*/} != @modelcontextprotocol ]; then cp -a $pkg $sdk/node_modules/; fi; done'
docker exec $farol node --input-type=module -e "await import('@modelcontextprotocol/sdk/server/mcp.js')"
docker restart $farol
```

## 5. Próximos pasos para revisión y salida a producción

1. Validación manual autenticada en http://127.0.0.1:8081/admin.html con `admin@example.test` y en `/fichapersonal` con una cuenta real de graduado.
2. Revisión institucional de los borradores en [documentacion/manuales/README.md](manuales/README.md) y aprobación progresiva de las 68 guías.
3. Alta de una segunda cuenta administrativa real y definición de la matriz de permisos editoriales en `assistant_studio`.
4. Validación controlada de GroqCloud (`openai/gpt-oss-120b` / `20b`) a través del endpoint operativo y aprobación de política de datos.
5. Planificación e implementación controlada del despliegue en VPS con base aislada de corpus, TLS y `CERTIFICATE_VERIFICATION_URL` institucional.
