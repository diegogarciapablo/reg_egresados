# Manual Técnico — Red Alumni AI

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

## 1. Arquitectura de entornos y aislamiento

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus (`020`–`022`) | Híbrido simulado (68 guías en evaluación, 22 Skills, 12 recorridos) | Disponible con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

### Topología Docker y separación de datos

- **Base principal (`egresados_db`)**: PostgreSQL 16 sobre volumen `reg_egresados_colores_egresados_pg_data` con **19 migraciones** (`001` a `019`). Contiene **0 tablas ni esquemas del asistente**.
- **Base aislada del asistente (`egresados_ai_lab_db`)**: PostgreSQL 16 sobre volumen `egresados_ai_lab_data`, conectada exclusivamente a la red interna `egresados_ai_lab_net` (`Internal: true`, sin puerto publicado al host). Aloja `red_alumni_ai_lab` (migraciones `020`, `021` y `022`) y `red_alumni_ai_ui` (datos ficticios Farol).
- **Puerta de enlace original (`egresados_ai_original_local`, `127.0.0.1:8081`)**: proxy de loopback implementado en `originalAssistantGateway.js`, `originalLocalRuntime.js` y `assistantOriginalLocal.js`. Reenvía tráfico de la aplicación a `http://egresados_frontend` y atiende `/api/asistente/*` localmente con pools de solo lectura (`ai_read_publico`, `ai_read_graduados`, `ai_read_admin`).
- **Control de red**: la red de borde `egresados_ai_lab_ui_net` opera con `enable_ip_masquerade=false` (sin NAT saliente) y el gateway rechaza cabeceras de proxy (`forwarded`, `x-real-ip`, `x-forwarded-*`), orígenes externos y rutas con `//` o `\`.

## 2. Seguridad, autenticación y roles PostgreSQL

- **Autenticación real en `8081`**: `readOriginalPrincipal` extrae exclusivamente el par firmado `session` + `session.sig` (descarta `alumni_lab_session`, cookies duplicadas o sin firma) y revalida contra `GET /api/auth/me` con `redirect: 'error'`. Verifica `user.isActive === true`, UUID válido y rol real en servidor.
- **Vinculación de sesión**: `createAssistantWeb` genera un token HMAC-SHA256 (`x-alumni-context`) ligado a `(user.id, user.role, sha256(cookie))` con clave aleatoria por proceso. El cambio de cuenta, expiración o cierre invalida inmediatamente el historial privado.
- **Principio de mínimo privilegio en PostgreSQL**: los lectores `ai_read_*` solo tienen `SELECT` sobre las vistas aprobadas de su ámbito; `ai_eval_*` solo se usan en laboratorio; `ai_events`, `ai_llm_budget`, `ai_studio` y `ai_studio_signal` tienen permisos acotados por tabla. El rol propietario `assistant_lab_owner` nunca atiende consultas de usuarios.
- **Protección de credenciales y datos**: `.env` y `.assistant-lab/` están excluidos de Git y del contexto Docker. `containsSensitiveValue` bloquea correos, códigos personales y credenciales antes de enrutar consultas. `original-local` desactiva escritura de feedback (`feedbackEnabled: false`) y señales de recorridos (`context?.entorno === 'original-local'`).

## 3. Motores de respuesta y control de GroqCloud

- **Motor documental (`DeterministicProvider`)**: opera 100 % local sin red ni proveedor externo mediante recuperación léxica FTS en PostgreSQL, selección de Skills y ensamblado determinista con citas.
- **Motor híbrido simulado (`HybridProvider` + `SimulatedAdapter`)**: ejerce el contrato JSON estricto, límites de presupuesto por ámbito (`PgLlmBudget`), deduplicación de caché, circuito de fallos y degradación automática a documental sin tráfico externo.
- **Proveedor externo GroqCloud (`GroqCloudAdapter`)**: configurado con `openai/gpt-oss-120b` (predeterminado) y `openai/gpt-oss-20b` (alternativa). Permanece bloqueado salvo confirmación explícita de plan gratuito, huella de suite autorizada y cuota disponible. Registro histórico en `.assistant-lab/groq-phase31.ndjson` (40 solicitudes y 15.773 tokens de Fase 3.1; **0 solicitudes adicionales en Fases 4–10**).

## 4. Comandos operativos locales

```powershell
# Iniciar o detener solo la integración original con Alumni AI (127.0.0.1:8081)
.\pruebas_desarrollo\assistant\run-original-local.ps1
# Modalidad explícita de evaluación documental local (deshabilitada por defecto; 68 guías en evaluación y 12 recorridos)
.\pruebas_desarrollo\assistant\run-original-local.ps1 -EvaluacionLocal
.\pruebas_desarrollo\assistant\run-original-local.ps1 -Detener

# Iniciar o detener el laboratorio Farol híbrido simulado (8091) o documental (8092)
.\pruebas_desarrollo\assistant\run-web-lab.ps1
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Modo documental

# Ejecutar suite completa de Node (59 pruebas) + banco de 132 casos (con 8081/8091/8092 detenidos)
.\pruebas_desarrollo\assistant\run-local.ps1

# Regenerar manuales (Markdown, HTML y PDF)
node backend/scripts/generate_manuals.js
```

## 5. Preparación para producción (plan documental — NO ejecutado)

> **Estado**: **NO APTO TODAVÍA PARA PRODUCCIÓN** mientras existan bloqueos abiertos (ver sección 5.2).

### 5.1 Arquitectura y requisitos del VPS

- **Arquitectura recomendada**: mantener el servicio principal de Red Alumni (`egresados2-frontend`, `egresados2-backend`, `egresados2-db`) separado de la base del corpus del asistente (`red_alumni_ai_lab`) en red interna Docker sin exposición pública del puerto 5432.
- **Requisitos mínimos adicionales del VPS**: +512 MB RAM dedicados para el servicio del asistente y PostgreSQL de corpus (adicionales a los límites actuales de `docker-compose.vps.yml`), 1 vCPU compartida, volumen persistente dedicado para el corpus y cifrado TLS en el proxy inverso.
- **Configuración segura**: definir `CERTIFICATE_VERIFICATION_URL` con dominio HTTPS institucional, mantener `COOKIE_SECURE=true` detrás de HTTPS, restringir `ASSISTANT_ENABLED` mediante interruptor explícito, aplicar `rate-limit`, `helmet`, `Cache-Control: no-store` y prohibir cabeceras de suplantación no confiables.
- **Migraciones aisladas**: aplicar `001`–`019` exclusivamente en `egresados2-db`; aplicar `020`, `021` y `022` exclusivamente en la base separada del asistente con roles PostgreSQL de mínimo privilegio (`ai_read_*`, `ai_events`, `ai_llm_budget`, `ai_studio`).
- **Gestión de credenciales y presupuesto Groq**: almacenar `ASSISTANT_LLM_API_KEY` en variables de entorno protegidas del host (fuera del repositorio y sin exposición en logs), mantener límites estrictos de RPM/TPM y cuota diaria por ámbito en `assistant_events.llm_budget`, con degradación automática a motor documental al agotarse el saldo.
- **Permisos editoriales y aprobación de conocimiento**: crear al menos dos cuentas administrativas reales verificadas con roles editoriales disjuntos (autor/evaluador vs. aprobador/activador) antes de habilitar Assistant Studio, y aprobar institucionalmente las guías por módulo antes de pasarlas de `pendiente_aprobacion` a `aprobada`.
- **Actualización y recuperación**: copias de seguridad separadas por volumen (`pg_dump` de `egresados2-db` y del corpus), reindexación idempotente tras despliegues y plan de reversión inmediata deshabilitando la ruta `/api/asistente` sin afectar la plataforma principal.

### 5.2 Bloqueos y requisitos pendientes antes de producción

1. **Revisión y aprobación humana de las 68 guías** actualmente en `pendiente_aprobacion` (`0` guías publicadas).
2. **Asignación de permisos editoriales reales con separación de funciones** (actualmente existe un único administrador `admin@example.test`, insuficiente para aprobación dual).
3. **Validación manual autenticada** en `127.0.0.1:8081` con la cuenta administrativa original y una cuenta real de graduado.
4. **Validación real de GroqCloud a través del endpoint operativo** (actualmente solo validado mediante el evaluador sintético de Fase 3.1 con Taller Farol) y revisión institucional de la política de privacidad / Zero Data Retention de Groq.
5. **Aprovisionamiento de infraestructura y variables de producción** (TLS, `CERTIFICATE_VERIFICATION_URL`, cuotas, monitoreo y alertas en VPS).

## 6. Inventario completo del corpus (68 guías, 22 Skills y 12 recorridos)

### 6.1 Guías de referencia (68)

| ID | Ámbito | Módulo | Ruta | Estado |
| --- | --- | --- | --- | --- |
| `pub-portada` | publico | `portada` | `/` | `pendiente_aprobacion` |
| `pub-registro` | publico | `cuenta` | `/registro.html` | `pendiente_aprobacion` |
| `pub-iniciar-sesion` | publico | `cuenta` | `/login.html` | `pendiente_aprobacion` |
| `pub-recuperar-cuenta` | publico | `cuenta` | `/recuperar-password.html` | `pendiente_aprobacion` |
| `pub-directorio` | publico | `directorio` | `/directorio` | `pendiente_aprobacion` |
| `pub-perfil` | publico | `directorio` | `/directorio` | `pendiente_aprobacion` |
| `pub-propuestas` | publico | `comunidad` | `/comunidad?tab=propuestas` | `pendiente_aprobacion` |
| `pub-foro` | publico | `comunidad` | `/comunidad?tab=ayuda` | `pendiente_aprobacion` |
| `pub-buzon` | publico | `comunidad` | `/comunidad?tab=buzon` | `pendiente_aprobacion` |
| `pub-radiografia` | publico | `radiografia` | `/comunidad?tab=radiografia` | `pendiente_aprobacion` |
| `pub-posgrados` | publico | `posgrados` | `/posgrados` | `pendiente_aprobacion` |
| `pub-verificar-certificado` | publico | `verificacion` | `/verificar-certificado` | `pendiente_aprobacion` |
| `err-publico-acceso` | publico | `cuenta` | `/login.html` | `pendiente_aprobacion` |
| `err-publico-verificacion` | publico | `verificacion` | `/verificar-certificado` | `pendiente_aprobacion` |
| `grad-confirmar-correo` | graduados | `cuenta` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-contrasena` | graduados | `cuenta` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-editar-ficha` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-foto` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-habilidades` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-experiencias` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-proyectos` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-formacion` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-publicar-ficha` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-cv` | graduados | `cv` | `/fichapersonal` | `pendiente_aprobacion` |
| `grad-cartas` | graduados | `cartas` | `/cartas.html` | `pendiente_aprobacion` |
| `grad-participar` | graduados | `comunidad` | `/comunidad?tab=propuestas` | `pendiente_aprobacion` |
| `grad-publicar-consulta` | graduados | `comunidad` | `/comunidad?tab=ayuda` | `pendiente_aprobacion` |
| `grad-responder-consulta` | graduados | `comunidad` | `/comunidad?tab=ayuda` | `pendiente_aprobacion` |
| `grad-notificaciones` | graduados | `notificaciones` | `/fichapersonal` | `pendiente_aprobacion` |
| `err-grad-ficha` | graduados | `ficha` | `/fichapersonal` | `pendiente_aprobacion` |
| `adm-navegacion` | admin | `gestion` | `/admin.html?entity=graduates` | `pendiente_aprobacion` |
| `adm-usuarios` | admin | `usuarios` | `/admin.html?entity=users` | `pendiente_aprobacion` |
| `adm-moderar-ficha` | admin | `perfiles` | `/admin.html?entity=graduates` | `pendiente_aprobacion` |
| `adm-perfiles-editar` | admin | `perfiles` | `/admin.html?entity=graduates` | `pendiente_aprobacion` |
| `adm-tecnologias` | admin | `catalogos` | `/admin.html?entity=technologies` | `pendiente_aprobacion` |
| `adm-habilidades-personales` | admin | `catalogos` | `/admin.html?entity=soft_skills` | `pendiente_aprobacion` |
| `adm-proyectos` | admin | `registros` | `/admin.html?entity=projects` | `pendiente_aprobacion` |
| `adm-experiencias` | admin | `registros` | `/admin.html?entity=experiences` | `pendiente_aprobacion` |
| `adm-adjuntos` | admin | `registros` | `/admin.html?entity=certificates` | `pendiente_aprobacion` |
| `adm-cartas` | admin | `registros` | `/admin.html?entity=cover_letters` | `pendiente_aprobacion` |
| `adm-comentarios` | admin | `comentarios` | `/admin.html?entity=recommendations` | `pendiente_aprobacion` |
| `adm-notificaciones` | admin | `notificaciones` | `/admin.html?entity=notifications` | `pendiente_aprobacion` |
| `adm-auditoria` | admin | `auditoria` | `/admin.html?entity=audit_logs` | `pendiente_aprobacion` |
| `adm-posgrados-programa` | admin | `posgrados` | `/admin.html?entity=posgrados` | `pendiente_aprobacion` |
| `adm-posgrados-imagenes` | admin | `posgrados` | `/admin.html?entity=posgrados` | `pendiente_aprobacion` |
| `adm-posgrados-avisar` | admin | `posgrados` | `/admin.html?entity=posgrados` | `pendiente_aprobacion` |
| `adm-comunidad-triaje` | admin | `comunidad` | `/comunidad?tab=gestion` | `pendiente_aprobacion` |
| `adm-comunidad-propuesta` | admin | `comunidad` | `/comunidad?tab=gestion` | `pendiente_aprobacion` |
| `adm-banner-crear` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-banner-encuadre` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-banner-capas` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-banner-listado` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-banner-media` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-banner-conversor` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-banner-carrusel` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |
| `adm-cert-galeria` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-plantilla` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-campos` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-capas` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-media` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-importar` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-emision-individual` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-emision-lote` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-historial` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `adm-cert-revocar` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `err-adm-cert-carga` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `err-adm-cert-legibilidad` | admin | `certificados-studio` | `/admin.html?entity=certificate-studio` | `pendiente_aprobacion` |
| `err-adm-banner-version` | admin | `banners` | `/admin.html?entity=banners` | `pendiente_aprobacion` |

### 6.2 Skills registradas (22)

| ID | Ámbito | Nombre | Intenciones | Origen |
| --- | --- | --- | --- | --- |
| `publico.navegacion` | publico | Navegación | navegacion | catalogo |
| `publico.comunicacion` | publico | Comunicación y adaptación | informativa, aclarar | catalogo |
| `publico.directorio` | publico | Directorio | informativa, navegacion | catalogo |
| `publico.comunidad` | publico | Comunidad | informativa, navegacion | catalogo |
| `publico.radiografia` | publico | Radiografía Laboral | informativa, navegacion | catalogo |
| `publico.posgrados` | publico | Posgrados | informativa, navegacion | catalogo |
| `publico.verificacion` | publico | Verificación de certificados | informativa, navegacion, tecnica | catalogo |
| `publico.errores` | publico | Solución de errores públicos | tecnica | catalogo |
| `publico.seguimiento-contextual` | publico | Seguimiento de una tarea pública | informativa, explicacion, tecnica, navegacion | manifest |
| `graduados.tutoriales` | graduados | Tutoriales de graduados | tutorial | catalogo |
| `graduados.ficha` | graduados | Ficha profesional | informativa, navegacion, tutorial, tecnica | catalogo |
| `graduados.cv` | graduados | Exportación de CV | informativa, navegacion | catalogo |
| `graduados.participacion` | graduados | Participación en Comunidad | informativa, navegacion, tecnica | catalogo |
| `graduados.notificaciones` | graduados | Notificaciones personales | informativa, navegacion | catalogo |
| `graduados.aprendizaje-inicial` | graduados | Acompañamiento para completar Mi ficha | informativa, explicacion, tecnica, navegacion | manifest |
| `admin.gestion` | admin | Gestión administrativa | administrativa, navegacion, informativa | catalogo |
| `admin.banners` | admin | Banner Studio | administrativa, informativa, tutorial, tecnica | catalogo |
| `admin.certificados` | admin | Certificate Studio | administrativa, informativa, tutorial, tecnica | catalogo |
| `admin.errores` | admin | Solución de errores de Gestión | tecnica | catalogo |
| `admin.aprendizaje` | admin | Aprendizaje supervisado | informativa, administrativa, fuera_alcance | catalogo |
| `admin.explicacion-progresiva` | admin | Explicación por etapas para los editores | informativa, explicacion, tecnica, navegacion | manifest |
| `graduados.progreso-verificable` | graduados | Siguiente paso verificable | informativa, explicacion | laboratorio |

### 6.3 Recorridos interactivos (12)

| ID | Ámbito | Tipo | Ruta inicial | Pasos | Habilitado en `8081` |
| --- | --- | --- | --- | ---: | --- |
| `tour-ficha` | graduados | piloto | `/fichapersonal` | 8 | No (solo Farol) |
| `tour-banner` | admin | piloto | `/admin.html?entity=banners` | 7 | No (solo Farol) |
| `tour-cert-plantilla` | admin | piloto | `/admin.html?entity=certificate-studio` | 8 | No (solo Farol) |
| `tour-cert-excel` | admin | piloto | `/admin.html?entity=certificate-studio` | 8 | No (solo Farol) |
| `tour-directorio` | publico | adicional | `/directorio` | 3 | Sí |
| `tour-registro` | publico | adicional | `/registro.html` | 3 | No (solo Farol) |
| `tour-verificacion` | publico | adicional | `/verificar-certificado` | 3 | Sí |
| `tour-cv` | graduados | adicional | `/fichapersonal` | 2 | Sí |
| `tour-experiencia` | graduados | adicional | `/fichapersonal` | 2 | No (solo Farol) |
| `tour-formacion` | graduados | adicional | `/fichapersonal` | 2 | No (solo Farol) |
| `tour-banner-capas` | admin | adicional | `/admin.html?entity=banners` | 2 | No (solo Farol) |
| `tour-cert-campos` | admin | adicional | `/admin.html?entity=certificate-studio` | 2 | No (solo Farol) |
