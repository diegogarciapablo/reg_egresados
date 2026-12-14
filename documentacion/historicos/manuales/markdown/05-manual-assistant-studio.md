# Manual de Assistant Studio y Aprendizaje Supervisado

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

> **Disponibilidad** · La edición funciona en Farol. La integración original `8081` ofrece la vista de consulta y el sistema original `8080` mantiene el asistente deshabilitado.

## 1. Disponibilidad por entorno

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

## 2. Separación de responsabilidades editoriales

Assistant Studio aplica segregación obligatoria de funciones para evitar que una sola persona redacte, apruebe y active conocimiento sin revisión independiente:

| Rol editorial | Facultades permitidas | Restricciones obligatorias |
| --- | --- | --- |
| **Autor de conocimiento** | Consultar catálogo, redactar borradores de guías/Skills/recorridos, crear versiones, proponer ajustes de configuración no secretos y enviar a revisión | No puede aprobar ni activar sus propias versiones |
| **Evaluador** | Crear y ejecutar casos sintéticos en el Laboratorio de evaluación (motores documental e híbrido simulado) y revisar señales agregadas | No puede activar sin aprobación dual |
| **Aprobador** | Aprobar o rechazar revisiones que superaron evaluación sintética satisfactoria | Debe ser una cuenta distinta de la autora de la revisión |
| **Responsable de activación** | Activar o retirar versiones aprobadas en la proyección de búsqueda, reindexar y cerrar señales de aprendizaje tras reevaluación post-activación | Requiere aprobación previa y evaluación vigente; nunca habilita egreso externo sin autorización explícita |

### Propuesta de habilitación con cuentas reales (considerando 1 administrador original actual)

Actualmente la base original (`egresados_db`) registra **un único administrador activo** (`admin@example.test`). Otorgarle automáticamente las cuatro facultades editoriales eliminaría la segregación de funciones. Se propone el siguiente esquema para habilitar Assistant Studio en un futuro entorno institucional:

1. **Mantener tablas de permisos editoriales en `assistant_studio`** (no inferir permisos solo por `users.role = 'admin'`), asignando facultades por `user_id` UUID y facultad explícita (`autor`, `evaluador`, `aprobador`, `activador`).
2. **Designar al menos dos cuentas administrativas reales verificadas** (por ejemplo, Responsable Técnico/Docente como `autor`/`evaluador` y Dirección de Carrera o Segundo Administrador como `aprobador`/`activador`).
3. **Conservar el bloqueo en servidor (`StudioStore.js`)** que impide aprobar la propia revisión (`author_id !== approver_id`) y exige evaluación sintética previa.
4. **Mantener las 68 guías en `pendiente_aprobacion`** hasta su revisión institucional gradual por módulo.
5. **Registrar toda transición editorial en la auditoría de `assistant_studio`** sin almacenar conversaciones reales ni datos personales de usuarios.

## 3. Flujo operativo en el laboratorio Farol

1. **Catálogo y edición versionada**: abrir `Gestión → Assistant Studio` en `127.0.0.1:8091`. Editar una guía, Skill o recorrido genera una nueva revisión en borrador y permite comparar versiones en paralelo con previsualización estructurada (sin HTML arbitrario).
2. **Evaluación sintética**: antes de enviar a aprobación, registrar y ejecutar al menos un caso sintético que valide intención, evidencia, Skills, destinos y abstención en modo documental y/o híbrido simulado.
3. **Aprobación dual y activación**: una segunda cuenta autorizada revisa la evaluación, aprueba la revisión y la activa transaccionalmente en la proyección del ámbito. Reindexar reconstruye el índice y audita destinos estáticos del catálogo.
4. **Bandeja de aprendizaje supervisado**: agrupa señales técnicas de los últimos 30 días (sin texto libre ni datos personales): insuficiencia de evidencia, guía/Skill incompleta, intención desconocida, valoraciones negativas y recorridos incompletos o con anclas faltantes. El cierre requiere vincular una versión activa y una reevaluación aprobada ejecutada después de la activación.
5. **Configuración de modelo y personalidad**: admite seleccionar `openai/gpt-oss-120b` (predeterminado) u `openai/gpt-oss-20b` (alternativa) y parámetros no secretos sujetos a aprobación. Los motores ejecutables desde Studio se limitan a **documental** e **híbrido simulado**; ninguna acción en Studio dispara llamadas a Groq.

## 4. Alumni Agent Studio en Farol 8091

Abre Gestión → Assistant Studio → Alumni Agent Studio. Consulta los agentes, los esquemas MCP, los proveedores y las cuotas de referencia, los flujos, los permisos efectivos y la auditoría filtrada. El Laboratorio de agentes usa casos sintéticos fijos y registra la evaluación editorial de cada revisión.

Para versionar un agente, selecciona Agentes, abre el agente y elige Revisar versiones editoriales. Guarda la propuesta, evalúa el borrador y envíalo a revisión. La cuenta aprobadora es distinta de la autora. La revisión activa puede ajustar el tono o pedir una verificación previa en Farol. Los permisos y las herramientas ejecutables siguen definidos en el servidor.

Una campaña muestra los datos faltantes y pide confirmar cada borrador. Abre el comunicado guardado desde el resultado de la conversación. Completa los campos, prepara la revisión y confirma el nuevo guardado. Los borradores institucionales permanecen aislados. Los proveedores externos están deshabilitados.

La burbuja ofrece Tareas para consultar, pausar y reanudar borradores en la sesión vigente. El micrófono dura como máximo veinte segundos y el laboratorio proporciona una transcripción sintética editable. En Gestión se puede solicitar un fondo simulado y confirmar su incorporación a la biblioteca del Studio elegido.

## 5. Capturas de referencia (entorno de laboratorio Farol)

![Borrador de comunicado de la campaña de desarrollo web en Agent Studio.](../../documentacion/capturas/red-alumni-ai-fases-16-17/06-comunicado-en-agent-studio.png)

*Borrador de comunicado de la campaña de desarrollo web en Agent Studio.*

![Laboratorio de agentes en la vista móvil.](../../documentacion/capturas/red-alumni-ai-fases-16-17/08-agent-studio-movil.png)

*Laboratorio de agentes en la vista móvil.*

![Campaña recuperada desde su sesión de Farol tras reiniciar el servicio.](../../documentacion/capturas/red-alumni-ai-fases-18-19/04-recuperada-tras-reinicio.png)

*Campaña recuperada desde su sesión de Farol tras reiniciar el servicio.*

![Captura de laboratorio (Farol): vista principal de Assistant Studio en escritorio 1920 × 1080.](../../documentacion/capturas/red-alumni-ai-fases-6-7-8/assistant-studio-1920.png)

*Captura de laboratorio (Farol): vista principal de Assistant Studio en escritorio 1920 × 1080.*

![Captura de laboratorio (Farol): evaluador sintético de revisiones en 1366 × 768.](../../documentacion/capturas/red-alumni-ai-fases-6-7-8/laboratorio-1366.png)

*Captura de laboratorio (Farol): evaluador sintético de revisiones en 1366 × 768.*

![Captura de laboratorio (Farol): bandeja de señales técnicas y aprendizaje supervisado en 1366 × 768.](../../documentacion/capturas/red-alumni-ai-fases-6-7-8/aprendizaje-1366.png)

*Captura de laboratorio (Farol): bandeja de señales técnicas y aprendizaje supervisado en 1366 × 768.*
