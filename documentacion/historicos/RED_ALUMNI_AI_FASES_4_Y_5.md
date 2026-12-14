# Red Alumni AI · Fases 4 y 5 de interfaz conversacional

8 de diciembre de 2026 · Red Alumni Informática Yacuiba — UAJMS · laboratorio local

Una sola burbuja atiende a visitantes, graduados autenticados y administradores autorizados. El motor documental orienta sobre el módulo activo y presenta los pasos, las fuentes y los recorridos disponibles. El laboratorio permite probar el proveedor híbrido simulado y el motor documental puro con cuentas ficticias. La activación para usuarios reales sigue deshabilitada. [Cierre de Fase 3.1](RED_ALUMNI_AI_FASE_3_1.md)

## Abrir el laboratorio

Desde PowerShell en `D:\reg_egresados`, con Docker Desktop en ejecución:

```powershell
.\pruebas_desarrollo\assistant\run-web-lab.ps1
# Opcional, instancia con proveedor exclusivamente documental
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Modo documental
```

La instancia híbrida simulada abre en [127.0.0.1:8091](http://127.0.0.1:8091/) y la documental en [127.0.0.1:8092](http://127.0.0.1:8092/). Abrir la burbuja inferior derecha en la portada o el Directorio. Para los ámbitos privados, entrar por `/login.html` con una cuenta de ensayo y la contraseña ficticia `Farol-Laboratorio-42`.

| Ámbito | Cuenta ficticia | Página de prueba |
| --- | --- | --- |
| Público | Visitante | `/`, `/directorio`, `/verificar-certificado` |
| Graduados | `alba@farol.invalid` o `bruno@farol.invalid` | `/fichapersonal`, `/cartas.html` |
| Gestión | `admin@farol.invalid` | `/admin.html?entity=banners`, `/admin.html?entity=certificate-studio` |

Para detener una instancia, ejecutar `.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Detener` y, para la documental, añadir `-Modo documental`. Los datos ficticios del laboratorio se conservan.

## Sesión, permisos y navegación

Express resuelve el rol vigente con la autenticación de Red Alumni. La interfaz recibe el ámbito, el módulo y los destinos de su catálogo en `GET /api/asistente/contexto`. Las consultas y valoraciones usan los endpoints `/api/asistente/{publico,graduado,admin}` y `/valoracion` del ámbito correspondiente. Las rutas privadas comprueban la cookie de laboratorio, el usuario activo y una vinculación opaca con la sesión. El adaptador valida el host y el origen y rechaza cabeceras de reenvío. Las dos instancias se publican en loopback mediante un puente sin NAT saliente. PostgreSQL queda en la red interna del laboratorio. [Contrato HTTP](../../backend/src/adapters/http/routes/assistantRoutes.js) · [Contexto web](../../backend/src/adapters/http/routes/assistantWebContext.js)

El corpus se almacena en `red_alumni_ai_lab`. La base `red_alumni_ai_ui` aloja exclusivamente las cuentas y datos ficticios de la aplicación de ensayo. La interfaz conserva hasta 12 turnos por ámbito durante un máximo de 20 minutos desde la última actividad guardada. Al navegar, las consultas escritas libremente se representan como «Consulta anterior» y se conserva su respuesta documental. Las sugerencias predefinidas conservan la pregunta. El cambio de cuenta, rol, cierre o vencimiento invalida el historial privado. [Historial temporal](../../frontend/js/assistant-history.js)

Los destinos provienen del catálogo del ámbito y se comprueban de nuevo antes de navegar en un contexto privado. La navegación respeta la confirmación de salida de Banner Studio y la protección de cambios sin guardar de los formularios. Al entrar al editor visual, el panel se minimiza. En escritorio, la interfaz reserva espacio lateral para que el panel abierto deje accesibles los controles. La burbuja se suspende durante pantalla completa, menús y diálogos del sistema. El iframe de Banner se observa desde el mismo origen para detectar esos estados. [Componente](../../frontend/js/assistant.js) · [Renderizado seguro](../../frontend/js/assistant-render.js)

## Motor y capacitación

La interfaz diferencia respuestas documentales, híbridas simuladas y documentales de respaldo. Incluye cancelación, reintento, copia, valoración, fuentes consultables y cuatro recorridos con su destino y pasos. Los recorridos se ofrecen como instrucciones para el usuario. El resaltado de controles corresponde a la Fase 6.

La respuesta local breve omite el procedimiento. Al pedir una reformulación, puede presentar el resultado documentado cuando complementa la definición. Si el usuario indica el número del paso completado y hay un tema válido en el historial, el motor ofrece el siguiente paso de la guía. Las definiciones sin numeración quedan fuera de las listas de pasos. Se conservan las 21 Skills existentes.

GPT-OSS 120B es el candidato predeterminado de la configuración de Groq y GPT-OSS 20B sigue disponible como alternativa. Estas fases consumieron **0 solicitudes y 0 tokens de Groq**. El material pendiente de aprobación se consultó dentro del laboratorio aislado.

## Capturas de Chromium

| Estado | Captura |
| --- | --- |
| Público, escritorio 1366 × 768 con fuentes y valoración | [Abrir PNG](capturas/red-alumni-ai-fases-4-5/publico-1366.png) |
| Público, tableta 768 × 1024 | [Abrir PNG](capturas/red-alumni-ai-fases-4-5/publico-768.png) |
| Público, 320 × 568 con Toast visible | [Abrir PNG](capturas/red-alumni-ai-fases-4-5/publico-320.png) |
| Graduados, Mi ficha en 390 × 844 | [Abrir PNG](capturas/red-alumni-ai-fases-4-5/graduado-390.png) |
| Gestión, Banner Studio en 1920 × 1080 | [Abrir PNG](capturas/red-alumni-ai-fases-4-5/gestion-banner-1920.png) |
| Gestión, Certificate Studio Pro en 1920 × 1080 | [Abrir PNG](capturas/red-alumni-ai-fases-4-5/gestion-certificados-1920.png) |

## Reproducir la validación

Iniciar ambas instancias para las pruebas de Chromium. La dependencia de Playwright se instala en el directorio ignorado del laboratorio. La prueba usa Chromium o Chrome instalado y limita las solicitudes del navegador a los servicios locales.

```powershell
npm.cmd install --prefix .assistant-lab/browser --no-audit --no-fund --ignore-scripts playwright@1.58.2
node pruebas_desarrollo/assistant/assistant.browser.mjs
```

Detener las dos instancias web antes de la suite de regresión para reservar las conexiones del rol PostgreSQL de eventos para las pruebas. Después se puede volver a abrir el laboratorio.

```powershell
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Detener
.\pruebas_desarrollo\assistant\run-web-lab.ps1 -Modo documental -Detener
.\pruebas_desarrollo\assistant\run-local.ps1
```

Chromium aprobó **6 de 6 grupos** en 1920 × 1080, 1366 × 768, 768 × 1024, 390 × 844 y 320 × 568. Se verificaron los tres ámbitos, cambio de cuenta, expiración y cierre, historial y navegación, las dos valoraciones, los cuatro recorridos, ambos controles reales de modo inmersivo, el menú móvil y Toasts. Se probaron fallos de red, cuota y timeout controlados y la degradación del proveedor simulado por su presupuesto local. [Pruebas de navegador](../../pruebas_desarrollo/assistant/assistant.browser.mjs)

Pasaron las **47 de 47 regresiones existentes** y las **4 de 4 pruebas nuevas** de sesión, permisos, brevedad, continuidad y configuración del modelo. En documental e híbrido simulado se obtuvieron **132 de 132 estados esperados**, **132 de 132 comprobaciones de aislamiento**, **111 de 111 verificaciones de evidencia** y **106 de 106 verificaciones de Skills**. [Pruebas de Fases 4 y 5](../../pruebas_desarrollo/assistant/assistant.web.test.mjs)

Los cuatro servicios originales permanecen operativos. El Directorio, la salud del backend y la pantalla de acceso de pgAdmin respondieron HTTP 200. Una transacción de solo lectura confirmó **19 migraciones** y cero tablas del asistente en la base principal. La ruta del asistente respondió HTTP 404 en el frontend original.

## Recuperación tras el corte eléctrico

El corte interrumpió la validación de la última corrección de convivencia con los editores. El componente compartido, los tres ámbitos, el historial, los endpoints, las pruebas y las seis capturas seguían en el árbol de trabajo. Se retomó la comprobación del panel en el editor visual de Banner Studio, el modo ampliado de Certificate Studio y el menú móvil.

- **Git y archivos.** `git status` conservó los 161 archivos del inventario inicial del árbol de trabajo. `git diff --check` y `git fsck --full` terminaron con código 0. Git informó un blob vacío sin referencia. La revisión local comprobó 46 archivos JavaScript, 16 JSON, 85 Markdown, dos migraciones nuevas del asistente, dos scripts PowerShell y seis capturas PNG. Los HTML del sitio carecían de cambios en el inventario. La revisión de archivos no requirió reparaciones.
- **PostgreSQL.** El registro de ambas instancias documentó la recuperación automática mediante WAL y su vuelta al estado de aceptar conexiones. La base principal conserva las 19 migraciones hasta la 019. El corpus conserva las migraciones 020 y 021. La base de aplicación ficticia conserva sus 19 migraciones y las tres cuentas de ensayo.
- **Contenedores.** Docker Desktop conservó los contenedores, las imágenes y los volúmenes del proyecto. Frontend, backend y PostgreSQL principal arrancaron tras el reinicio. Se volvieron a iniciar los contenedores existentes de pgAdmin y del laboratorio. La instancia híbrida simulada quedó activa en el puerto 8091 y la instancia documental quedó detenida tras la validación.
- **Fases anteriores.** El informe y los resultados estructurados de Fase 3.1 se conservan. El acumulado histórico registra 40 solicitudes y 15.773 tokens informados por Groq. La credencial local permanece configurada y Git excluye `.env`.
