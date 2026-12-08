# Red Alumni AI · Guía de Continuidad Operativa (Post-Fase 11)

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · `D:\reg_egresados` (rama `alumni-ai`)

Documento de traspaso rápido tras el cierre de la **Fase 11** ([RED_ALUMNI_AI_FASE_11.md](RED_ALUMNI_AI_FASE_11.md)) para revisión del Pull Request o futura salida a producción sin perder el aislamiento ni los datos originales.

---

## 1. Mapa de entornos locales

| Entorno | URL | Contenedor de entrada | Base de datos y migraciones | Estado |
| --- | --- | --- | --- | --- |
| Sistema original | http://127.0.0.1:8080/ | `egresados_frontend` → `egresados_backend` | `egresados_db` (`reg_egresados_colores_egresados_pg_data`, `001`–`019`) | Activo |
| Original + Alumni AI integrado | http://127.0.0.1:8081/ | `egresados_ai_original_local` | App original + `red_alumni_ai_lab` solo lectura (`-EvaluacionLocal` opt-in con 68 guías en evaluación y 12 recorridos; estricto por defecto) | Activo (`-EvaluacionLocal`) |
| Panel de Gestión integrado | http://127.0.0.1:8081/admin.html | `egresados_ai_original_local` | Autenticación real `/api/auth/me` + vista **Assistant Studio (consulta)** | Activo |
| Laboratorio Farol (simulado) | http://127.0.0.1:8091/ | `egresados_ai_lab_ui_simulado` | `red_alumni_ai_ui` (ficticia) + `red_alumni_ai_lab` (`020`–`022`) | Activo |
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

# Regenerar los 7 manuales en Markdown, HTML y PDF
node backend/scripts/generate_manuals.js
```

---

## 3. Reglas invariantes de seguridad y conservación

1. **Nunca aplicar migraciones `020`, `021` o `022` sobre `egresados_db`**. La base principal conserva `19` migraciones (`001`–`019`) y `0` tablas del asistente.
2. **Nunca mezclar datos originales con Farol**. Toda prueba destructiva o de creación/emisión/publicación se ejecuta solo en `8091`/`8092` o mediante fixtures aislados.
3. **Datos originales verificados e intactos**: `24` usuarios activos (`1` admin `admin@example.test`), `24` graduados (`22` perfiles públicos), `7` banners, `9` plantillas de certificados (`3` activas), `48` certificados, `2` logos institucionales activos.
4. **Assistant Studio en `8081` permanece permitido únicamente como vista de solo consulta (`Assistant Studio (consulta)`)**; las capacidades editoriales (edición, aprobación, activación y reindexación) siguen restringidas a Farol (`8091`/`8092`) y deshabilitadas en producción mientras no existan al menos dos cuentas administrativas reales con roles editoriales separados (`autor`/`evaluador` vs. `aprobador`/`activador`).
5. **No aprobar automáticamente las 68 guías** (`docs/asistente/`) ni disparar llamadas no autorizadas a GroqCloud (`.assistant-lab/groq-phase31.ndjson` conserva el histórico de Fase 3.1: `40` solicitudes / `15.773` tokens; `0` adicionales).

---

## 4. Próximos pasos sugeridos para revisión y salida a producción

1. Validación manual autenticada en http://127.0.0.1:8081/admin.html con `admin@example.test` y en `/fichapersonal` con una cuenta real de graduado.
2. Revisión institucional de los borradores en [documentacion/manuales/README.md](manuales/README.md) y aprobación progresiva de las 68 guías.
3. Alta de una segunda cuenta administrativa real y definición de la matriz de permisos editoriales en `assistant_studio`.
4. Validación controlada de GroqCloud (`openai/gpt-oss-120b` / `20b`) a través del endpoint operativo y aprobación de política de datos.
5. Planificación e implementación controlada del despliegue en VPS con base aislada de corpus, TLS y `CERTIFICATE_VERIFICATION_URL` institucional.
