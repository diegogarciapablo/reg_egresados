# Biblioteca de Manuales — Red Alumni Informática Yacuiba (UAJMS)

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

Generado de forma reproducible desde las **68 guías**, **22 Skills** y **12 recorridos interactivos** mediante `node backend/scripts/generate_manuals.js`.

| Documento | Audiencia | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| **Manual General de Usuarios (Visitantes y Graduados)** | Visitantes públicos y graduados autenticados | [MD](markdown/01-manual-general-usuarios.md) | [HTML](html/01-manual-general-usuarios.html) | [PDF](pdf/01-manual-general-usuarios.pdf) |
| **Manual Administrativo — Panel de Gestión** | Personal administrativo autorizado | [MD](markdown/02-manual-administrativo.md) | [HTML](html/02-manual-administrativo.html) | [PDF](pdf/02-manual-administrativo.pdf) |
| **Manual de Banner Studio** | Administradores de portada institucional | [MD](markdown/03-manual-banner-studio.md) | [HTML](html/03-manual-banner-studio.html) | [PDF](pdf/03-manual-banner-studio.pdf) |
| **Manual de Certificate Studio Pro** | Administradores de certificación académica | [MD](markdown/04-manual-certificate-studio-pro.md) | [HTML](html/04-manual-certificate-studio-pro.html) | [PDF](pdf/04-manual-certificate-studio-pro.pdf) |
| **Manual de Assistant Studio y Aprendizaje Supervisado** | Equipo editorial, revisores y responsables técnicos | [MD](markdown/05-manual-assistant-studio.md) | [HTML](html/05-manual-assistant-studio.html) | [PDF](pdf/05-manual-assistant-studio.pdf) |
| **Manual Técnico — Arquitectura, Seguridad y Preparación para Producción** | Desarrolladores, administradores de sistemas y responsables de seguridad | [MD](markdown/06-manual-tecnico.md) | [HTML](html/06-manual-tecnico.html) | [PDF](pdf/06-manual-tecnico.pdf) |
| **Guías Rápidas de Procedimientos Principales** | Visitantes, graduados y administradores | [MD](markdown/07-guias-rapidas.md) | [HTML](html/07-guias-rapidas.html) | [PDF](pdf/07-guias-rapidas.pdf) |

## Disponibilidad por entorno

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |
