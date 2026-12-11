# Inventario de funcionalidades de Red Alumni

Las tablas contrastan plantillas HTML, código de interacción, rutas, middleware, validaciones y persistencia. El acceso público requiere una pantalla o recurso publicado. Las tareas de cuenta exigen sesión y propiedad cuando corresponda. **Gestión** incluye **14 pantallas en `/admin.html?entity=…`**, más **Buzón y Propuestas (Comunidad)** en su propia ruta y **Créditos del proyecto** como diálogo.

## Público

| Pantalla o tarea | Cobertura | Guías y código |
| --- | --- | --- |
| Portada y navegación | Carrusel activo, enlaces principales, menú móvil y acceso separado al portal pendiente de confirmación. | [pub-portada](publico/pub-portada.md) · [portada.html](../../frontend/portada.html) · [ui.js](../../frontend/js/ui.js) · [carousel.js](../../frontend/banner-studio/js/carousel.js) |
| Registro y acceso | Alta, términos, correo válido, sesión, recuperar y restablecer contraseña. | [pub-registro](publico/pub-registro.md) · [pub-iniciar-sesion](publico/pub-iniciar-sesion.md) · [pub-recuperar-cuenta](publico/pub-recuperar-cuenta.md) · [registro.js](../../frontend/js/registro.js) · [authRoutes.js](../../backend/src/adapters/http/routes/authRoutes.js) · [schemas.js](../../backend/src/shared/validation/schemas.js) |
| Directorio y ficha visible | Filtros, paginación, estado y visibilidad, insignias, CV público, consultas y recomendaciones. | [pub-directorio](publico/pub-directorio.md) · [pub-perfil](publico/pub-perfil.md) · [directory.js](../../frontend/js/directory.js) · [perfil-publico.js](../../frontend/js/perfil-publico.js) · [publicRoutes.js](../../backend/src/adapters/http/routes/publicRoutes.js) |
| Comunidad, foro y buzón | Leer propuestas, hilos y soluciones. Sugerencias, pulso, anonimato y límite por dirección IP. | [pub-propuestas](publico/pub-propuestas.md) · [pub-foro](publico/pub-foro.md) · [pub-buzon](publico/pub-buzon.md) · [comunidad.js](../../frontend/js/comunidad.js) · [voiceRoutes.js](../../backend/src/adapters/http/routes/voiceRoutes.js) · [communityHelpRoutes.js](../../backend/src/adapters/http/routes/communityHelpRoutes.js) |
| Radiografía Laboral | Consulta de agregados, tamaño de muestra y estados sin resultados. | [pub-radiografia](publico/pub-radiografia.md) · [comunidad.js](../../frontend/js/comunidad.js) · [PgCommunityVoiceRepository.js](../../backend/src/adapters/persistence/postgres/repositories/PgCommunityVoiceRepository.js) |
| Posgrados | Búsqueda y filtros, detalle, galería, contacto, pre-registro y documento si están publicados. | [pub-posgrados](publico/pub-posgrados.md) · [posgrado-detalle.js](../../frontend/js/posgrado-detalle.js) · [admin.js](../../frontend/js/admin.js) · [postgraduateController.js](../../backend/src/adapters/http/controllers/postgraduateController.js) |
| Certificados | Verificación QR o código UAJ, validez, revocación, demo, formato y errores. | [pub-verificar-certificado](publico/pub-verificar-certificado.md) · [verify.js](../../frontend/certificate-studio/verify.js) · [certificateStudioRoutes.js](../../backend/src/adapters/http/routes/certificateStudioRoutes.js) |

## Graduados con sesión

| Pantalla o tarea | Cobertura | Guías y código |
| --- | --- | --- |
| Cuenta y seguridad | Verificar y reenviar correo, actualizar contraseña y cerrar sesión. | [grad-confirmar-correo](graduados/grad-confirmar-correo.md) · [grad-contrasena](graduados/grad-contrasena.md) · [registro.js](../../frontend/js/registro.js) · [authRoutes.js](../../backend/src/adapters/http/routes/authRoutes.js) · [schemas.js](../../backend/src/shared/validation/schemas.js) |
| Mi ficha | Identidad, foto, contacto, redes, habilidades, idiomas, tres clases de experiencia, proyectos, formación, adjuntos, revisión y publicación. | [grad-editar-ficha](graduados/grad-editar-ficha.md) · [grad-foto](graduados/grad-foto.md) · [grad-habilidades](graduados/grad-habilidades.md) · [grad-experiencias](graduados/grad-experiencias.md) · [grad-proyectos](graduados/grad-proyectos.md) · [grad-formacion](graduados/grad-formacion.md) · [grad-publicar-ficha](graduados/grad-publicar-ficha.md) · [dashboard.js](../../frontend/js/dashboard.js) · [meRoutes.js](../../backend/src/adapters/http/routes/meRoutes.js) · [schemas.js](../../backend/src/shared/validation/schemas.js) |
| CV | Vista previa, impresión y PDF desde datos guardados. | [grad-cv](graduados/grad-cv.md) · [cv-exporter.js](../../frontend/js/cv-exporter.js) · [dashboard.html](../../frontend/dashboard.html) |
| Cartas de presentación | Datos, selecciones, lista, edición, vista previa e impresión. | [grad-cartas](graduados/grad-cartas.md) · [cartas.js](../../frontend/js/cartas.js) · [meRoutes.js](../../backend/src/adapters/http/routes/meRoutes.js) |
| Comunidad | Elegibilidad, voto, nueva consulta, respuestas y aceptación por el titular. | [grad-participar](graduados/grad-participar.md) · [grad-publicar-consulta](graduados/grad-publicar-consulta.md) · [grad-responder-consulta](graduados/grad-responder-consulta.md) · [comunidad.js](../../frontend/js/comunidad.js) · [voiceRoutes.js](../../backend/src/adapters/http/routes/voiceRoutes.js) · [communityHelpRoutes.js](../../backend/src/adapters/http/routes/communityHelpRoutes.js) |
| Notificaciones | Campana, enlaces, contador y estados de lectura. | [grad-notificaciones](graduados/grad-notificaciones.md) · [ui.js](../../frontend/js/ui.js) · [notificationRoutes.js](../../backend/src/adapters/http/routes/notificationRoutes.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) |

## Gestión

| Pantalla o tarea | Cobertura | Guías y código |
| --- | --- | --- |
| 1. Portada (Banner Studio) | Mis banners, creación, fotografía y encuadres, botones, apariencia, capas, revisión, biblioteca, configuración y conversor. | [adm-banner-crear](admin/adm-banner-crear.md) · [adm-banner-encuadre](admin/adm-banner-encuadre.md) · [adm-banner-capas](admin/adm-banner-capas.md) · [adm-banner-listado](admin/adm-banner-listado.md) · [adm-banner-media](admin/adm-banner-media.md) · [adm-banner-conversor](admin/adm-banner-conversor.md) · [adm-banner-carrusel](admin/adm-banner-carrusel.md) · [studio.html](../../frontend/banner-studio/studio.html) · [admin.js](../../frontend/banner-studio/js/admin.js) · [bannerRoutes.js](../../backend/src/adapters/http/routes/bannerRoutes.js) |
| 2. Certificados (Certificate Studio) | Centro de control, Mis plantillas, Editor, Importar participantes, Emitir certificados, Historial, Biblioteca, documentos de prueba, emisión, progreso, revocación y verificación. | [adm-cert-galeria](admin/adm-cert-galeria.md) · [adm-cert-plantilla](admin/adm-cert-plantilla.md) · [adm-cert-campos](admin/adm-cert-campos.md) · [adm-cert-capas](admin/adm-cert-capas.md) · [adm-cert-media](admin/adm-cert-media.md) · [adm-cert-importar](admin/adm-cert-importar.md) · [adm-cert-emision-individual](admin/adm-cert-emision-individual.md) · [adm-cert-emision-lote](admin/adm-cert-emision-lote.md) · [adm-cert-historial](admin/adm-cert-historial.md) · [adm-cert-revocar](admin/adm-cert-revocar.md) · [studio.js](../../frontend/certificate-studio/studio.js) · [editor.js](../../frontend/certificate-studio/editor.js) · [certificateStudioRoutes.js](../../backend/src/adapters/http/routes/certificateStudioRoutes.js) |
| 3. Usuarios y roles | Filtros, estado, edición y cambio de rol. | [adm-usuarios](admin/adm-usuarios.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) · [auth.js](../../backend/src/adapters/http/middleware/auth.js) |
| 4. Habilidades técnicas | Catálogo técnico, altas, edición, slug y estado. | [adm-tecnologias](admin/adm-tecnologias.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) · [publicRoutes.js](../../backend/src/adapters/http/routes/publicRoutes.js) |
| 5. Habilidades Personales | Catálogo personal, altas, edición, slug y estado. | [adm-habilidades-personales](admin/adm-habilidades-personales.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) · [publicRoutes.js](../../backend/src/adapters/http/routes/publicRoutes.js) |
| 6. Perfiles | Revisión, observaciones, aprobación, visibilidad, edición e insignia Docente. | [adm-moderar-ficha](admin/adm-moderar-ficha.md) · [adm-perfiles-editar](admin/adm-perfiles-editar.md) · [perfil-publico.js](../../frontend/js/perfil-publico.js) · [admin.js](../../frontend/js/admin.js) · [moderationService.js](../../backend/src/application/moderation/moderationService.js) |
| 7. Posgrados e Investigación | Alta/edición, estado de publicación, galerías y aviso interno. | [adm-posgrados-programa](admin/adm-posgrados-programa.md) · [adm-posgrados-imagenes](admin/adm-posgrados-imagenes.md) · [adm-posgrados-avisar](admin/adm-posgrados-avisar.md) · [posgrado-detalle.js](../../frontend/js/posgrado-detalle.js) · [admin.js](../../frontend/js/admin.js) · [postgraduateController.js](../../backend/src/adapters/http/controllers/postgraduateController.js) |
| 8. Proyectos | Consultar y corregir registros vinculados. | [adm-proyectos](admin/adm-proyectos.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) |
| 9. Experiencias | Consultar y corregir experiencias vinculadas. | [adm-experiencias](admin/adm-experiencias.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) |
| 10. Certificados | Formación y archivos adjuntos registrados en ficha. | [adm-adjuntos](admin/adm-adjuntos.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) |
| 11. Comentarios | Moderación de recomendaciones. | [adm-comentarios](admin/adm-comentarios.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) · [manageRecommendations.js](../../backend/src/application/recommendation/manageRecommendations.js) |
| 12. Cartas de presentación | Consultar y editar registros existentes. | [adm-cartas](admin/adm-cartas.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) |
| 13. Notificaciones | Consulta administrativa en solo lectura. | [adm-notificaciones](admin/adm-notificaciones.md) · [ui.js](../../frontend/js/ui.js) · [notificationRoutes.js](../../backend/src/adapters/http/routes/notificationRoutes.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) |
| 14. Registro de Auditoría | Consulta de operaciones registradas y alcance de su protección pendiente. | [adm-auditoria](admin/adm-auditoria.md) · [admin.js](../../frontend/js/admin.js) · [adminEntitySchemas.js](../../backend/src/domain/admin/adminEntitySchemas.js) · [PgAuditLogRepository.js](../../backend/src/adapters/persistence/postgres/repositories/PgAuditLogRepository.js) |
| Buzón y Propuestas (Comunidad) | Gestión Admin, triaje, notas, estados, respuesta y promoción a propuesta. Se abre en Comunidad. | [adm-comunidad-triaje](admin/adm-comunidad-triaje.md) · [adm-comunidad-propuesta](admin/adm-comunidad-propuesta.md) · [comunidad.js](../../frontend/js/comunidad.js) · [voiceRoutes.js](../../backend/src/adapters/http/routes/voiceRoutes.js) · [communityHelpRoutes.js](../../backend/src/adapters/http/routes/communityHelpRoutes.js) |
| Menú Gestión y Créditos del proyecto | Marco de navegación y cuadro de créditos. Créditos es un cuadro de diálogo. | [adm-navegacion](admin/adm-navegacion.md) · [ui.js](../../frontend/js/ui.js) · [admin.js](../../frontend/js/admin.js) · [auth.js](../../backend/src/adapters/http/middleware/auth.js) |

## Servicios transversales y límites

- **Sesión y autorización.** La cookie firmada vincula el identificador de sesión con una cuenta activa. Express revalida el rol. El invitado tiene contenido de visita, la sesión de graduado su ayuda de cuenta y Gestión el ámbito administrativo. Las decisiones de visibilidad, propiedad y moderación pertenecen al servidor. [Sesión](../../backend/src/adapters/http/middleware/auth.js) · [Composición](../../backend/src/app.js)
- **Archivos y correo.** Foto, adjuntos, imágenes de posgrado, bibliotecas de los estudios, listado XLSX/CSV y PDF, PNG, ZIP, QR o informes se gobiernan por sus respectivos módulos. La campana usa notificaciones internas. La verificación, recuperación y determinados avisos de moderación emplean correo. [Archivos](../../backend/src/adapters/persistence/filesystem) · [Correo](../../backend/src/shared/email/emailService.js)
- **Navegación, avisos y despliegue.** Nginx y Express sirven las rutas amigables. La UI compartida usa toasts y navegación con sesión. Los dos estudios presentan avisos propios. Los despliegues, migraciones, servicios de soporte y parámetros internos pertenecen al manual técnico y quedan fuera del corpus que atiende visitantes. [Nginx](../../frontend/nginx.conf) · [UI](../../frontend/js/ui.js) · [Arranque](../../backend/src/server.js)
- **Idiomas.** Las opciones se consultan desde el catálogo y se guardan en Mi ficha. Gestión carece de una entrada de mantenimiento de idiomas en el mapa revisado. [Gestión](../../frontend/js/ui.js) · [Catálogo público](../../backend/src/adapters/http/routes/publicRoutes.js)
- **PENDIENTE DE CONFIRMACIÓN.** Validar los procedimientos de titulación, inscripción y otras decisiones universitarias externas a la plataforma, el destino oficial del portal separado, el alcance de las respuestas públicas de Comunidad, la inmutabilidad de Auditoría y las operaciones que el código permite en API sin un recorrido completo verificado en interfaz. No incorporar estas afirmaciones al índice sin comprobación.

## Skills registradas en 20B.2

| Ámbito | Paquetes nuevos disponibles en el ensayo explícito |
| --- | --- |
| Gestión (13) | `auditoria-de-citas`, `autorrevision`, `comprobar-restricciones`, `especificar-grafico`, `extraccion-estructurada`, `hechos-y-estimaciones`, `normalizar-csv`, `plan-estructurado`, `preflight-certificado`, `redaccion-institucional`, `respuesta-con-fuentes`, `revision-visual`, `validar-lote`. [Paquetes](skills/admin) |
| Graduados (3) | `aclarar-requisitos`, `asesoria-cv`, `borrador-carta`. [Paquetes](skills/graduados) |
| Público (2) | `comparar-posgrados`, `espanol-claro`. [Paquetes](skills/publico) |

Los IDs se forman con el prefijo `admin.`, `graduados.` o `publico.` y el nombre del paquete. El estado de activación y las decisiones pendientes están en la [especificación](especificaciones/skills-e-intenciones.md#estado-y-decisiones-de-20b2).

## Skills registradas en 21A

| Capacidad | Paquetes del ensayo de Gestión |
| --- | --- |
| Archivos | `generar-word`, `generar-pdf`, `generar-excel`, `generar-presentacion`, `exportar-csv` |
| Datos | `resumir-series`, `agrupar-tabla`, `comparar-tablas`, `deduplicar-tabla`, `validar-tabla` |
| Investigación y traducción | `contrastar-afirmaciones`, `ordenar-cronologia`, `traducir-con-glosario` |
| Automatización | `previsualizar-recurrencia`, `simular-reglas` |
| Accesibilidad | `revisar-encabezados`, `revisar-textos-alternativos` |
| Privacidad, integridad y contexto | `enmascarar-columnas`, `verificar-integridad`, `reducir-contexto` |

Las 20 usan el prefijo `admin.` en Red Alumni. Desde 21C, los 38 paquetes de ambas olas cuentan con casos sintéticos de publicación y siguen en borrador. [Paquetes](skills/admin) · [Publicación local y descargas](especificaciones/skills-e-intenciones.md#publicación-local-y-archivos-en-21b)

## Skills registradas en 22A

| Capacidad | Paquetes en borrador del ensayo de Gestión |
| --- | --- |
| Documentos | `comparar-documentos`, `extraer-tablas`, `detectar-inconsistencias-documentales`, `generar-informe-estructurado` |
| Datos | `medir-dispersion`, `detectar-valores-atipicos`, `analizar-tendencias`, `generar-grafico-descargable` |
| Productividad | `descomponer-tareas`, `priorizar-actividades`, `analizar-impacto-dependencias`, `generar-cronograma` |
| Seguridad | `detectar-datos-sensibles`, `detectar-inyeccion-instrucciones`, `sanear-contenido`, `validar-esquema-json` |

El catálogo llega a 76 definiciones, con una habilitada, 21 deshabilitadas y 54 en borrador. Los 54 paquetes de las tres olas tienen caso sintético de publicación. Los manifiestos de 22A documentan procedencia local, entradas, salidas y permisos de Gestión. [Paquetes](skills/admin) · [Contratos y límites de 22A](especificaciones/skills-e-intenciones.md#tercera-ola-22a)

## Manuales a partir de las mismas guías

| Producto | Selección editorial | Salida prevista |
| --- | --- | --- |
| Manual de usuarios | Guías públicas y, para público autenticado, guías de graduados. | Manual web o imprimible con navegación por tarea. |
| Manual administrativo | Guías de Gestión y errores administrativos con el mismo control de acceso. | Manual interno y guías de onboarding. |
| Manual técnico | Inventario de permisos, arquitectura, despliegue y validaciones. Incluir referencias al código en la edición interna. | Documento del mantenedor con procedimientos contextualizados. |
| Guía rápida | Resumen, requisitos y primer paso de cada guía elegida. | Inicio por módulo o rol. |
| PDF por módulo | Versión publicada de las mismas guías y un índice de sus identificadores. | Exportación desde un manifiesto por audiencia, sin presentarla como segunda fuente canónica. |

El ensamblado futuro usa orden de catálogo, versión, estado editorial y audiencia. Puede ocultar detalles internos al exportar, conservando el mismo ID y procedencia. Si una ruta o un control cambia, se corrige una sola guía y se regeneran las salidas de ese ámbito. Los manuales administrativos se distribuyen por un canal de acceso autorizado.
