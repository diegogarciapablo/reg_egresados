# Red Alumni AI · Fase 8.1 de integración con el entorno original

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · laboratorio local

Los perfiles Farol pertenecen a la aplicación de ensayo. Su Directorio devolvió **2 perfiles** en el puerto 8091. El Directorio original en 8080 y la entrada integrada en 8081 devolvieron **22 fichas públicas** y los mismos identificadores de registro en la página comparada. Se conservó el volumen principal y la conexión original.

## Acceso y entornos

| Entrada | Aplicación y datos | Estado |
| --- | --- | --- |
| [Sistema original integrado](http://127.0.0.1:8081/) | Frontend y backend originales, con asistente documental local | Activo en loopback |
| [Gestión del sistema integrado](http://127.0.0.1:8081/admin.html) | El acceso se valida con la sesión y el rol de la aplicación original | Requiere inicio de sesión |
| [Sistema original](http://127.0.0.1:8080/) | `egresados_db` y servicios originales | Activo |
| [Farol híbrido simulado](http://127.0.0.1:8091/) | `red_alumni_ai_ui`, con 2 perfiles públicos y 4 cuentas ficticias | Activo en loopback |
| [Farol documental](http://127.0.0.1:8092/) | La misma base ficticia, con motor documental | Disponible mediante su script de arranque |

El volumen original `reg_egresados_colores_egresados_pg_data` pertenece al proyecto Compose documentado en Fase 0 y está montado en `egresados_db`. Se creó el 23 de noviembre de 2026 a las 21:04, hora de La Paz. Los volúmenes históricos de `reg_egresados`, `registro-egresados` y `registro-egresados2` no tenían contenedores asociados y quedaron en su sitio. La observación de perfiles ficticios coincide con abrir Farol. Las consultas de esta fase confirmaron la conexión al volumen documentado. [Arquitectura y entorno de Fase 0](RED_ALUMNI_AI_FASE_0.md)

PostgreSQL del asistente usa el volumen independiente `egresados_ai_lab_data`, en `egresados_ai_lab_net`, sin puerto PostgreSQL publicado. Aloja `red_alumni_ai_lab` con el corpus y las migraciones 020, 021 y 022, y `red_alumni_ai_ui` con la aplicación ficticia. La instancia integrada usa las vistas aprobadas del corpus. Para el resto de la aplicación reenvía las solicitudes al frontend original por la red del proyecto.

## Inventario de la base principal

| Categoría | Resultado de solo lectura |
| --- | --- |
| Graduados | 24 activos. 22 fichas públicas y 23 fichas con cargo o resumen profesional |
| Usuarios y Gestión | 24 activos, de los cuales 1 tiene rol de administrador |
| Experiencia laboral y registros de experiencia | 23 |
| Formación y certificaciones de ficha | 24 |
| Banners | 7 activos |
| Plantillas de Certificate Studio | 9 registradas, 3 sin archivar |
| Certificados de Certificate Studio | 48 registros. 42 emisiones no demo vigentes, 4 revocadas y 2 de demostración |
| Recursos para certificados | 6 registrados: 2 logos institucionales activos (`Escudo de la UAJMS` e `Ingeniería Informática UAJMS`) y 4 recursos de prueba archivados |
| Multimedia de banners | 1 registro de biblioteca, 3 variantes y 3 archivos en el directorio de multimedia |
| Posgrados e imágenes de posgrados | 0 y 0 |
| Comunidad | 0 propuestas, 0 consultas, 0 respuestas y 0 sugerencias |
| Notificaciones | 0 |
| Migraciones | 19, hasta `019_certificate_institutional_refinement.sql` |

El administrador local activo y verificado registrado en el volumen original es **`admin@example.test`**. Las comprobaciones revisaron su rol y estado. El inicio de sesión autenticado con esa cuenta y las pantallas privadas que requieren sus credenciales quedaron fuera de la prueba directa. La verificación de permisos se hizo con solicitudes sin sesión al entorno integrado y casos autenticados ficticios en el laboratorio.

## Integración y alcance editorial

El acceso de 8081 es un proxy de loopback hacia la aplicación original. Para las rutas privadas del asistente valida la cookie original con `/api/auth/me` y comprueba el rol recuperado de esa sesión. Las cookies de Farol quedan fuera. Usa únicamente los roles de lectura del corpus y no persiste consultas, identidades ni valoraciones del portal original en el laboratorio. Assistant Studio sigue disponible en Farol porque sus capacidades editoriales todavía están asignadas a las cuentas de ensayo.

El corpus conserva **68 guías de referencia**, con **0 guías publicadas** en las vistas de consulta original. Los borradores mantienen su estado. La entrada integrada puede orientar con enlaces verificados al Directorio, verificación de certificados y Mi ficha. Los **3 recorridos de interfaz** de esas pantallas usan controles comprobados y no requieren publicar una guía pendiente. Los **12 recorridos**, las **22 Skills** y el flujo editorial completo siguen disponibles en Farol. La integración original registra las 22 Skills y respeta sus estados.

Para iniciar o detener únicamente el acceso integrado desde la raíz (`D:\reg_egresados`), ejecutar:

```powershell
# Iniciar la instancia original integrada con Alumni AI (127.0.0.1:8081)
.\pruebas_desarrollo\assistant\run-original-local.ps1

# Detener únicamente el proxy integrado sin afectar los contenedores originales ni Farol
.\pruebas_desarrollo\assistant\run-original-local.ps1 -Detener
```

## Validación y cierre de Fase 8.1

Al retomar el cierre de Fase 8.1 sobre la arquitectura implementada en el gateway local (`originalAssistantGateway.js`, `originalLocalRuntime.js`, `assistantOriginalLocal.js` y `run-original-local.ps1`), se ejecutó la batería completa de pruebas automatizadas y de navegador, detectando y corrigiendo una regresión menor en `frontend/js/assistant-tour.js`:

- **Corrección aplicada (`frontend/js/assistant-tour.js`)**: al cancelar un recorrido o ante un ancla ausente en `original-local` (`127.0.0.1:8081`), el motor de recorridos enviaba `POST /api/asistente/{ambito}/recorridos/{id}/senal`, endpoint intencionalmente no montado sin `runtime.studio`, lo que generaba un HTTP `404` en consola. Se añadió el resguardo `context?.entorno === "original-local"` en `signal()` para omitir ese envío en el portal original manteniendo intacto el registro de señales en el laboratorio Farol (`8091`/`8092`).

| Comprobación ejecutada | Resultado |
| --- | --- |
| Suite completa de laboratorio (`run-local.ps1`) | **59 de 59** pruebas de Node aprobadas (`47` base + `4` web + `5` studio + `3` de `assistant.original.test.mjs`), `0` fallos |
| Banco de evaluación y aislamiento (documental e híbrido simulado) | **132 de 132** estados esperados, **132 de 132** verificaciones de aislamiento, **111 de 111** evidencias evaluables y **106 de 106** Skills |
| Chromium · integración original (`assistant-original.browser.mjs`) | **4 de 4** grupos aprobados (`Directorios 22/22/2`, `7` banners, recorrido interactivo y protección de Gestión/estudios) |
| Chromium · Assistant Studio (`assistant-studio.browser.mjs`) | **7 de 7** grupos aprobados en 5 resoluciones |
| Chromium · regresión web (`assistant.browser.mjs` en `8091` y `8092`) | **6 de 6** grupos aprobados (ámbitos público/graduados/admin, Toasts, menús móviles, modo inmersivo, Banner Studio y Certificate Studio Pro) |
| Comprobación adicional sobre `127.0.0.1:8081` | **7 rutas públicas** sin errores de consola ni `404`, menú móvil (`390 × 844`) suspende la burbuja, recorrido de verificación operativo y `0` fugas en `/.env`, `/backend/.env` y `/.assistant-lab/groq-phase31.ndjson` |
| Ciclo de arranque/parada (`run-original-local.ps1`) | Verificado con `-Detener` y arranque limpio sobre `http://127.0.0.1:8081` |
| Base principal y laboratorio | Base principal conserva **19 migraciones** (`0` tablas del asistente); `red_alumni_ai_lab` conserva **020, 021 y 022** y **68 guías** (`0` publicadas) |
| Consumo de GroqCloud | **0 solicitudes y 0 tokens** adicionales; registro histórico `.assistant-lab/groq-phase31.ndjson` intacto (`78` líneas, sin modificaciones) |

Durante la fase no se copiaron registros, ni se cambiaron contraseñas ni privilegios, ni se aprobaron automáticamente las 68 guías pendientes. Assistant Studio permanece restringido a Farol (`http://127.0.0.1:8091/admin.html?entity=assistant-studio`) hasta definir una asignación explícita y separada de roles editoriales (autor, evaluador, aprobador y responsable de activación) sobre cuentas administrativas reales.
