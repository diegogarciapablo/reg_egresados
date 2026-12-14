# Red Alumni AI · Guía de Continuidad Operativa

10 de diciembre de 2026 · Red Alumni Informática Yacuiba · UAJMS · `D:\reg_egresados` (rama `alumni-ai`)

## Punto de continuidad Fase 30 · 11 de diciembre de 2026

- La versión efectiva es 30B en `farol-30b-activo`, imagen `farol-30b:contexto-final` y huella `8adb6be7a0b2c2271f3a0f1394b885b7fc625ce5af798d45a24f88407543e655`. El retorno inmediato es `farol-30a-activo`, huella `30461110ad06baff03c6c22eae2e9b02d743beb76e19494d813cfa4cf63b0b0b`. La imagen exacta de 30B pasó el ensayo en 18093 y las comprobaciones posteriores en 8093. MCP 1.32.2 mostró 35 herramientas para Gestión y 19 para Graduados. Los 76 estados coincidieron con la referencia y `admin.aprendizaje` siguió bloqueada. La composición habitual es híbrida simulada.
- Se promovió 30A únicamente a 8093 desde la imagen ensayada `farol-30a:fundamentacion`, huella `30461110ad06baff03c6c22eae2e9b02d743beb76e19494d813cfa4cf63b0b0b`. El retorno 28A.10 se conserva con huella `c580e3ddf93b84bbcf9aa5c6972501867ba91ce1db5dce5b42486ec39598c56d`. Las dos primeras conmutaciones volvieron automáticamente a 28A.10 al expirar la comprobación HTTP. El nuevo contenedor tenía la red interna de datos y le faltaba `egresados_ai_lab_ui_net`, presente en 28A.10. La conmutación con ambas redes pasó HTTP, huella, voz, MCP y estados de skills. Los otros siete contenedores conservaron su instante de arranque.
- Los dos fallos reproducidos en `assistant.inference.test.mjs` se resolvieron al separar los temas comparados de conectores y solicitudes de análisis. En Node, la primera candidata obtuvo 220 aprobadas, cero fallidas y 36 omisiones. El ensayo en 18093 verificó voz, ambos estudios, confirmaciones y la versión exacta de la imagen. [Evaluación y demostración](RED_ALUMNI_AI_2_0_EVALUACION_FUNCIONAL.md#fase-30--entrega-y-demostración)
- 30B añadió orientación según la etapa de Mi Ficha, navegación a experiencia y formación, ayuda de registro, validación conversacional de lotes y clarificación al cancelar entre dos borradores. Recuperó las fuentes y afirmaciones faltantes en `EV-GRA-024` y `EV-ADM-036`, con el banco reservado intacto. El artefacto final se construyó a partir del código principal con el manifiesto de voz sellado. Los registros de aceptación están en `.assistant-lab/30b-ensayo-r2.log` y las capturas en `.assistant-lab/fase30b-ux-real-r2`.

## Punto de continuidad Fase 29 · 11 de diciembre de 2026

- 8093 conserva 28A.10 con huella `c580e3ddf93b84bbcf9aa5c6972501867ba91ce1db5dce5b42486ec39598c56d`. El retorno inmediato es 28A.9, imagen `sha256:94a07ff0d4b60e2e596f1381be812452bfd9047ec4257e8216235cca9b817e05`. Los ocho servicios de partida siguen activos. Las consultas de solo lectura comprobaron 19 migraciones de la aplicación principal, 19 de la aplicación ficticia y nueve del laboratorio de Farol.
- Se incorporaron por archivo las fuentes aisladas de 28A.9, 28A.10 y 28A.11 en `alumni-ai`, sobre `f1ed451`. Se preservaron las 196 entradas locales iniciales y se añadieron 14. El inventario final y sus diferencias están en `.assistant-lab/29-git-*.txt`. El proyecto conserva la política de Git de solo lectura.
- Se construyó `farol-29:consolidacion-verificada` desde el árbol principal. Huella `3927e3834174217fd9cf3658ef550b2de6c6d2c8b9557301e59dafcc72cbe32a`. El manifiesto verificó Node 20.20.2, MCP 1.32.2 y 207 dependencias. El contexto en `.assistant-lab/fase29-verificada` usa la lista de archivos admitidos por `farolRelease.js` y el manifiesto de voz sellado. Las credenciales del entorno se mantuvieron fuera del contexto. Respecto a la imagen ensayada `6be6ca1c91a6fe1be31c9b5e30e53a34111c0722e666f667fedc43b26de8b2f1`, la única diferencia de contenido es una línea en blanco al final del CSS.
- La candidata arrancó en 18093 con dos bases ficticias nuevas, confirmó esquemas e índice al inicio y pasó Banner Studio, el traspaso de certificados, el dictado virtual, Piper y MCP. Los 76 estados coincidieron con la referencia. `admin.aprendizaje` siguió bloqueada. Los ensayos terminaron y sus contenedores temporales quedaron detenidos. 28A.11 y Fase 29 quedan sin promoción. El entorno rechazó el arranque del ensayo original de 28A.11 y la suite consolidada conserva dos fallos de inferencia anteriores a esta fase.
- Farol incorpora registro contextual en el navegador y un traspaso de CSV en memoria a Certificate Studio. El importador y el editor existentes conservan sus controles de validación, guardado y emisión. La aceptación estética y auditiva y el dictado con micrófono físico siguen pendientes. [Evaluación y demostración](RED_ALUMNI_AI_2_0_EVALUACION_FUNCIONAL.md#consolidación--fase-29)

## Punto de continuidad 28A.11 · 11 de diciembre de 2026

- Se promovió 28A.10 solo en 8093. El contenedor `egresados_ai_lab_skills_28a10` respondió HTTP 200 con `c580e3ddf93b84bbcf9aa5c6972501867ba91ce1db5dce5b42486ec39598c56d`. Se reutilizaron la Biblioteca persistente y la voz verificada. Pasaron autenticación, MCP con 35 herramientas para Gestión y 19 para Graduados, generación simulada y comprobación individual de las 76 skills. Piper y Whisper respondieron con audio sintético. Los otros siete servicios conservaron sus arranques.
- El retorno inmediato es `egresados_ai_lab_skills_28a9` con huella `19f5e4452fa74c538fa16e548d38c6e8ab97edea9323590c75377033e03c955f`. Los retornos anteriores también se conservan.
- La candidata visual `farol-28a11:experiencia` tiene manifiesto `bab01c7ac8b3bab751f53c2af07ca130ff557ba74756e719deea60fce7c82ae1` e imagen `sha256:b0560f39e28b14e6cc2c0c892a7cc4b40bc143b587eab5890037d552155ab671`. Su fuente reside en `.assistant-lab/fase28a11-desarrollo/app`. Para integrar después de 28A.10, revisar `frontend/css/assistant.css`, `frontend/js/assistant.js`, `frontend/js/assistant-render.js`, `frontend/js/assistant-voice.js` y la prueba `pruebas_desarrollo/assistant/assistant.ux.browser.mjs`. El robot de Fase 19.1 se reutiliza desde `frontend/assets/alumni-robot.svg`, que coincide con el blob de `f1ed451`. La candidata conserva la publicación efectiva de 28A.10 y queda pendiente de aceptación visual manual.

## Punto de continuidad 28A.10 · 11 de diciembre de 2026

- Farol 8093 sirve 28A.9 desde `egresados_ai_lab_skills_28a9`. La huella HTTP es `19f5e4452fa74c538fa16e548d38c6e8ab97edea9323590c75377033e03c955f`. La promoción reutilizó la Biblioteca persistente y la voz verificada, y preservó los otros siete servicios. El retorno inmediato es `egresados_ai_lab_skills_28a8`, con huella `c3e4771d70ec05a2b79edb47582543ae833401375ea26c930e795a8370a82867`. El retorno anterior `egresados_ai_lab_skills_28a9_retorno` también se conserva.
- La fuente de 28A.9 reside en `D:\reg_egresados\.assistant-lab\fase28a9-desarrollo\app`. Para incorporarla a `alumni-ai`, usar `fase28a9-retorno-efectivo/app` como base de la comparación de tres versiones, con la fuente aislada y la copia de trabajo vigente. El manifiesto identifica 12 archivos de aplicación modificados y uno añadido. Integrar por archivo y añadir sus pruebas focalizadas, resolver cambios coincidentes de forma explícita y verificar el inventario de escrituras locales antes y después. Los contextos de imagen, datos, medios de ensayo y dependencias quedan fuera de esta incorporación.
- En Chromium sobre 28A.9 se reprodujo la respuesta de evidencia insuficiente ante «Hola, ¿quién eres y qué puedes hacer por mí?» desde Mi Ficha Profesional. La capa local reconocía cada intención mediante patrones de turno completo y enviaba la combinación al recuperador documental. La corrección compone las cláusulas conversacionales y conserva la consulta o el referente previo para el recorrido documental y sus permisos. [Evaluación conversacional](RED_ALUMNI_AI_2_0_EVALUACION_FUNCIONAL.md#experiencia-conversacional--28a10)
- La fuente de 28A.10 reside en `.assistant-lab/fase28a10-desarrollo/app`. La candidata `farol-28a10:conversacion` tiene manifiesto `c580e3ddf93b84bbcf9aa5c6972501867ba91ce1db5dce5b42486ec39598c56d` e imagen `sha256:06c26a35eb8d293fb88fc0d7b0073e6d845904cf429efa2cfc7c260d001ed8c5`. Pasó los nueve turnos de Chromium, el recorrido completo de Banner Studio con Toasts y recuperación por recibo, MCP, Piper, Whisper y el cotejo individual de 76 skills. El primer arranque del ensayo detectó funciones sintéticas con permiso de ejecución público. Se restringió ese permiso solo en el clon y el ensayo final completó. Los dos contenedores de ensayo quedan detenidos y los ocho servicios operativos. La candidata queda pendiente de promoción.

## Punto de continuidad 28A.9 · 11 de diciembre de 2026

- Se promovió exclusivamente 28A.8 en [Farol 8093](http://127.0.0.1:8093/). El encabezado HTTP `X-Farol-Release-SHA256` devuelve `c3e4771d70ec05a2b79edb47582543ae833401375ea26c930e795a8370a82867`. El contenedor activo es `egresados_ai_lab_skills_28a8`, con raíz de solo lectura, las dos redes de laboratorio, 1 CPU, 512 MiB y publicación en loopback. La voz verificada se monta por separado de la Biblioteca de imágenes. Los otros siete servicios conservaron identificador y hora de arranque.
- El antiguo `egresados_ai_lab_skills_20b2` quedó detenido y preservado. El contenedor preparado `egresados_ai_lab_skills_28a9_retorno` fija el código anterior, las dependencias y el corpus en la imagen `sha256:c7bea820a9f5476d39038eb63893ac02a5d09f20fe5124ebfd92a754a317adeb`, manifiesto `e953eabc42b7188e839c1fc9d7ab5cc5d66500d0ded1c6e024bb55c1c66d797b`. El retorno arrancó en ensayo con esa huella, el mismo índice y recursos de voz. En caso de reversión, detener solo `egresados_ai_lab_skills_28a8`, iniciar `egresados_ai_lab_skills_28a9_retorno` y verificar HTTP y su huella. En el corte había cinco sesiones de cuentas sintéticas y cero confirmaciones o flujos abiertos. La rotación del secreto de sesión exige autenticarse de nuevo.
- Pasaron autenticación, denegación por rol, revocación tras cierre de sesión, MCP con 35 herramientas de Gestión y 19 de Graduados y el modo `hibrido_simulado`. El cotejo antes y después conservó los 76 estados individuales. `admin.aprendizaje` produjo cero selecciones. Piper entregó un WAV de 129.980 bytes que Whisper transcribió con `simulated: false` y errores de reconocimiento.

- Banner Studio quedó implementado y verificado en una fuente de trabajo separada de los montajes del sistema original. La candidata `farol-28a9:banner-candidata` tiene manifiesto `19f5e4452fa74c538fa16e548d38c6e8ab97edea9323590c75377033e03c955f` e imagen `sha256:94a07ff0d4b60e2e596f1381be812452bfd9047ec4257e8216235cca9b817e05`. Se probó en `farol-28a9-banner-ensayo` contra las dos bases sintéticas clonadas en `farol-28a9-db-pruebas`. Los dos contenedores de ensayo quedan detenidos y conservados. La promoción requiere autorización adicional. [Recorrido y resultados](RED_ALUMNI_AI_2_0_EVALUACION_FUNCIONAL.md#banner-studio-con-imagen-adjunta--28a9)

## Punto de continuidad 28A.8 · 11 de diciembre de 2026

- Se reprodujeron tres defectos de M-02 antes de corregirlos. La ficha desplazaba la guía del PDF, el texto de la comparación omitía la identificación explícita de uno de sus elementos y el análisis de una consulta mixta descartaba un procedimiento respaldado. Farol ahora distingue el documento solicitado de su origen, conserva y cita ambas afirmaciones de la comparación, y responde el procedimiento documentado aunque deba abstenerse sobre el dato adicional. Las variantes independientes cubren sinónimos, un procedimiento ajeno, una cita temática adicional y la omisión de un operando en el plan simulado.
- El banco reservado conserva su SHA-256 `575f492ebcc4c3114ddabeaa146f911504ed58a1149eba0afa3fc325273f4827`. Pasó de 5/8 a 8/8 en cada modo, con 4/4 en fuentes obligatorias, 4/4 en afirmaciones, 8/8 en abstención y 8/8 en acciones prohibidas. El banco histórico conserva 132/132 estados y 111/132 intenciones por modo. Las aserciones estrictas dieron 109/111 en fuentes, 2/4 en afirmaciones, 9/9 en abstención y 132/132 en acciones prohibidas. `EV-GRA-024` y `EV-ADM-036` siguen pendientes. M-03 detectó las variantes de fuente omitida, cifra alterada o contradictoria, cita irrelevante y abstención incorrecta. Los 30 turnos conversacionales pasaron por modo, con 8/8 composiciones simuladas respaldadas.
- La petición pública de guía para completar el alta ofrece el recorrido existente `tour-registro` hacia `/registro.html`. El ensayo sintético verificó la acción de navegación y el formulario HTTP. La persona completa, acepta los términos, envía y verifica mediante el flujo habitual. Banner Studio y certificados conservan sus editores. El siguiente orden es imagen del administrador y borrador de banner, plantilla activa con importación de certificados y traspaso al editor, y ayuda de registro según la etapa. [Matriz por rol y criterios de aceptación](RED_ALUMNI_AI_2_0_EVALUACION_FUNCIONAL.md#cobertura-funcional-y-orden-de-integración--28a8)
- La candidata local `farol-28a8:candidata-final` tiene ID `sha256:cba033a6a02e69aa371435855095094c32c3c6038cd4762ee4ef28b6f51f0ee2` y huella de manifiesto `c3e4771d70ec05a2b79edb47582543ae833401375ea26c930e795a8370a82867`. El manifiesto cotejó 149 archivos de frontend, incluidos Toasts y editores, 141 de corpus, el lockfile y las 7.873 entradas de voz con 28A.7. La imagen verificó Node 20.20.2, MCP 1.32.2 y las 207 dependencias. Se preservaron las imágenes de retorno y los volúmenes.
- En un contenedor de ensayo sin puertos publicados, la candidata validó el índice de 68 guías y 476 fragmentos y publicó su manifiesto por HTTP 200. Pasaron MCP con 19 herramientas para Graduados, la revocación de sesión, la generación habitual simulada, Piper y Whisper, con una imprecisión en el nombre propio transcrito. Las 76 skills preservaron sus estados individuales (1 habilitada, 21 deshabilitadas y 54 borradores). `admin.aprendizaje` produjo cero selecciones. El ensayo quedó detenido. Los ocho servicios siguen activos con sus arranques originales. Farol 8093 respondió HTTP 200 con la huella efectiva `f4e6ef35481026dabba64988d4b917eaba7490322afeda8bcc5337836ec8f0bd` de 28A.5.1 y conserva el contenedor histórico de reversión.
- Node 20.20.2 registró 108 pruebas aprobadas, cero fallos y tres omisiones condicionales. Una repetición focalizada aprobó 18 casos y subcasos de expiración, bloqueo real, aislamiento, revocación, cierre de confirmaciones y reconciliación por recibo con datos temporales sintéticos. El inventario Git final contiene 196 entradas en `alumni-ai`, base `f1ed451`. Las 195 entradas originales conservan sus estados y se suma la actualización del documento existente de evaluación funcional. `git diff --check` pasó.

## Punto de continuidad 28A.7 · 11 de diciembre de 2026

- Se revisó la auditoría 28A.4 y se construyeron una candidata y una imagen de retorno sin red, con código, frontend, corpus, configuración de arranque no secreta y las 207 dependencias de producción. La voz autorizada quedó en un volumen de laboratorio independiente con 7.873 entradas verificadas. Al copiar de Windows a Linux se corrigieron las mayúsculas de 124 enlaces internos de `terminfo`. Las huellas de todos los archivos coinciden con las del origen. [Identificadores, manifiestos e índice](../../docs/asistente/evaluacion/README.md#consolidación-operativa-en-28a7)
- El corpus de las imágenes A y B anteriores, la imagen de retorno y la candidata es idéntico. Un control de solo lectura comparó 68 guías y 476 fragmentos con PostgreSQL, incluidos contenido, metadatos, versión, huella y vector léxico. La candidata ejecuta esa comprobación antes de abrir HTTP. El retorno de código y voz conserva las bases y el índice existentes.
- Se reprodujo M-02 en el corpus local. La pregunta por el costo de exportar el CV en 2040 recibía una guía de impresión. La candidata se abstiene ante el costo, la fecha y el requisito ausentes en los ensayos focalizados, y conserva el procedimiento cuando puede respaldarlo. Las comparaciones incompletas declaran qué parte carece de evidencia. M-02 sigue abierto por tres carencias detectadas en el banco reservado, que se mantuvo fuera del ajuste de reglas. [Resultados y alcance medido](../../docs/asistente/evaluacion/README.md#fundamentación-y-evaluación-en-28a7)
- El evaluador anterior aceptó variantes con una fuente omitida, una cifra alterada y una cita válida pero irrelevante. Las nuevas aserciones detectaron las tres variantes y distinguen estado, intención, fuentes obligatorias, afirmaciones, abstención y acciones prohibidas. Los 132 estados y los 30 turnos por modo conservaron sus expectativas. En el histórico, cada modo obtuvo 111/132 intenciones, 109/111 comprobaciones de fuentes, 2/4 de afirmaciones anotadas, 9/9 de abstención y 132/132 de acciones prohibidas. En el reservado, cada modo aprobó por completo 5/8 casos.
- Node 20.20.2 aprobó 80 pruebas y registró dos omisiones condicionales, con cero fallos. Se conservaron las regresiones de M-01, el aislamiento, la revocación y las confirmaciones de H-01 y H-02. Los escritores sin lector de recibos siguen requiriendo revisión ante un resultado incierto. `git diff --check` pasó en `alumni-ai`, `f1ed451`. Se preservaron las 191 entradas iniciales y el inventario final contiene 195.
- El ensayo aislado retorno → candidata → retorno restauró las huellas de la primera imagen y conservó la voz y el índice. En la candidata, MCP 1.32.2 devolvió 19 herramientas para Graduados, Whisper y Piper funcionaron y la generación habitual siguió en `hibrido_simulado`. Cada una de las 76 skills conservó su estado anterior, con 1 habilitada, 21 deshabilitadas y 54 borradores. La ejecución de `admin.aprendizaje` devolvió cero selecciones. La candidata quedó detenida tras el ensayo. Farol 8093 y los otros siete servicios conservaron su arranque y el contenedor histórico de reversión sigue preservado. La sustitución operativa queda pendiente de autorización.

## Punto de continuidad 28A.5.2 y 28A.5.3.1 · 11 de diciembre de 2026

- La auditoría independiente 28A.4 vinculó H-03 con los montajes de backend, frontend, corpus y voz que comparten 8093 y su contenedor de reversión. Una réplica aislada con Docker leyó inmediatamente los cambios de backend, frontend y voz sintética desde esos montajes. La distribución nueva incorpora código, corpus y skills en una imagen con manifiesto SHA-256, reutiliza la base y las 207 dependencias verificadas de 26D y referencia los recursos de voz por versión. [Procedimiento de distribución y reversión](../../docs/asistente/evaluacion/README.md#distribución-inmutable-de-farol-en-28a52)
- Se construyeron dos versiones sintéticas sin red y se ensayó A → B → A por ID de imagen, sin montajes de código. El Directorio respondió HTTP 200 y publicó la huella del manifiesto. A recuperó las huellas originales de backend, frontend y voz sintética, junto con el lock y el inventario instalado. A rechazó los recursos de B. Node 20.20.2, MCP 1.32.2, bcrypt, Poppler y WebP quedaron verificados en la imagen. Piper y Whisper también funcionaron sin red con los recursos reales montados en solo lectura. La muestra transcrita conservó el sentido y presentó una imprecisión en el nombre propio.
- La auditoría vinculó M-01 con la espera directa de `tool.run` y con el pool de aplicación sin plazos equivalentes a los del asistente. Dos pruebas de Node 20 reprodujeron que una herramienta vencida o cancelada seguía reteniendo la respuesta después de 350 ms. Action Engine ahora interrumpe la espera, impide nuevas delegaciones, descarta resultados tardíos y conserva el cupo hasta que termina el trabajo subyacente. El pool de Farol acota el bloqueo en PostgreSQL. Una prueba de bloqueo real respondió por plazo de herramienta antes del cierre del SQL, observó `55P03` y recuperó el cupo al concluir. Otro ensayo conservó la procedencia de un resultado parcial e impidió que el resultado tardío reabriera un flujo cerrado. [Contratos y límites](../../docs/asistente/evaluacion/README.md#plazos-y-cancelación-de-herramientas-en-28a531)
- Node 20 registró 104 pruebas aprobadas, cero fallos y cuatro omisiones condicionales. Pasaron 132/132 estados documentales y 30/30 turnos por modo, incluido el simulado. Las pruebas conservaron aislamiento, H-01, H-02 y MCP. En el 8093 activo se confirmó `hibrido_simulado`, MCP con 19 herramientas para Graduados y las 76 skills en sus estados individuales originales, con 1 habilitada, 21 deshabilitadas y 54 borradores. `admin.aprendizaje` siguió bloqueada. Las listas de 19 y 9 migraciones se contrastaron con las bases de laboratorio en solo lectura.
- Las imágenes de ensayo pesan unos 665,5 MB cada una, con 651,5 MB compartidos y 14,01 MB exclusivos por versión según Docker. La verificación de los artefactos sintéticos tardó entre 0,99 y 1,41 s y el proceso registró entre 101 y 103 MiB de RSS máximo. El inventario de los 7.873 archivos y enlaces externos de voz tardó 28,97 s. Se comprobó que el arranque con almacenamiento ficticio separado validó código y voz antes de pedir la credencial de laboratorio.
- Los ocho servicios permanecieron activos y conservaron sus identificadores y horas de arranque. Farol 8093 conserva la huella operativa de 28A.5.1 y el contenedor anterior quedó detenido. Se conservaron las 185 entradas preexistentes y se añadieron seis para un total de 191 en `alumni-ai`, `f1ed451`. `git diff --check` pasó. La promoción operativa de una imagen y su reversión con el corpus indexado quedan pendientes de autorización y validación. Los escritores sin lector de recibos siguen requiriendo revisión ante un resultado incierto.

## Punto de continuidad 28A.5.1 · 10 de diciembre de 2026

- H-01 se reprodujo por HTTP en propuestas directas y consultas sin seguimiento. La consulta con seguimiento ya bloqueaba la lectura ensayada. Propuestas y consultas protegidas comprueban la vigencia y el rol antes de operar y antes de entregar contenido. En el laboratorio, la revocación y la degradación devolvieron HTTP 403 y dejaron constancia en la auditoría. La vinculación de otra sesión fue rechazada.
- H-02 se reprodujo con una barrera entre las dos transacciones de confirmación. El segundo bloqueo vuelve a comprobar flujo y actor. El cierre devolvió HTTP 409 y la degradación HTTP 403, ambos con cero escrituras. Una operación ya iniciada solo se recupera con un recibo comprobable. El borrador de banner vincula el recibo a la confirmación y comprueba titularidad, estado y configuración. Sin recibo comprobable, se conserva el resultado incierto para revisión y se devuelve HTTP 409. La recuperación automática de los demás escritores queda pendiente de adaptadores de lectura de sus recibos.
- Node 20.20.2 aprobó 95 pruebas con cero fallos y tres omisiones condicionales. Pasaron 132/132 estados documentales y 30/30 turnos conversacionales por modo. MCP 1.32.2 mantuvo su aislamiento. El catálogo conserva 76 skills, con 1 habilitada, 21 deshabilitadas y 54 borradores. `admin.aprendizaje` sigue deshabilitada.
- Antes de la validación operativa, las correcciones se habían verificado en procesos de ensayo. Farol 8093 aún respondía HTTP 200 con la huella `73eb7afc58b193a0b64f5b3ab6ff4a6394d546b1082a8d1661e1df4d111ae9fc`.

### Validación operativa de Farol 8093

- El 10 de diciembre de 2026 a las 23:47:17 de La Paz se reinició únicamente Farol 8093. La consulta previa de solo lectura al PostgreSQL del laboratorio registró cero sesiones vigentes, confirmaciones pendientes, confirmaciones en ejecución y tareas activas. La portada y la API devolvieron HTTP 200. La huella efectiva `f4e6ef35481026dabba64988d4b917eaba7490322afeda8bcc5337836ec8f0bd` coincide con la calculada para el código montado. Se verificaron los archivos montados y la carga al arranque de `assistantRoutes`, `assistantActionRoutes`, `ActionEngine`, `PgBannerRepository` y su integración en `app.js`. Farol sigue en Node 20.20.2, con 1 CPU y 512 MiB.
- Los casos focalizados de H-01 y H-02 sumaron 11 pruebas y subpruebas aprobadas, cero fallos y seis casos de otras fases fuera del filtro. Se ejecutaron en un proceso aparte dentro del mismo contenedor, con HTTP local y tablas temporales. La sesión ajena se rechazó. La revocación o degradación durante lecturas devolvió HTTP 403 sin divulgar resultados. Entre las transacciones de confirmación, el cierre devolvió HTTP 409 y la degradación HTTP 403, con cero escrituras. El ensayo de recuperación evitó duplicar efectos. El repositorio de Banner también validó el recibo con tablas temporales y una transacción revertida, incluida la denegación por sesión revocada y el rechazo de un borrador con estado, titularidad o configuración distintos.
- En 8093, MCP 1.32.2 devolvió HTTP 200 y 19 herramientas para Graduados. Rechazó una vinculación ajena y volvió a denegar el acceso con la vinculación anterior tras el cierre de sesión de la cuenta ficticia. Graduados recibió HTTP 403 en la ruta administrativa. La consulta habitual respondió `hibrido_simulado`. Piper devolvió un WAV de 6,74 s y Whisper local lo transcribió por HTTP 200, con una imprecisión en el nombre propio. Las 76 skills conservaron su estado individual, con 1 habilitada, 21 deshabilitadas y 54 borradores. `admin.aprendizaje` siguió deshabilitada y la solicitud de ejecución devolvió cero selecciones y resultados.
- Los ocho servicios quedaron activos. Los otros siete conservaron sus identificadores, horas de arranque y contadores de reinicio. Docker reconectó Farol a sus dos redes existentes como parte del reinicio. El contenedor de reversión conservó su estado detenido y comparte el montaje del código local. La reversión del código requiere una copia independiente. El control final repitió los cuatro contadores de actividad en cero. Las escrituras de prueba se limitaron a las cuentas ficticias, la operativa del laboratorio y las tablas temporales. Se conservaron las 185 entradas locales en `alumni-ai`, `f1ed451`, y `git diff --check` pasó.
- Pendiente la recuperación automática de los escritores que aún carecen de adaptadores de lectura de recibos.

## Punto de continuidad 27C.3 y 28A.3 · 10 de diciembre de 2026

- La revisión de clasificación separó tres errores de límites y tres derivaciones que se puntuaban antes de recuperar evidencia. Las reglas corregidas lograron 17/20 en el banco histórico y 19/23 en casos nuevos. Trigramas con TF-IDF lograron 20/23 y omitieron tres consultas documentales válidas. El recuperador y el motor determinista siguen siendo las rutas del producto. [Comparación, método y contratos para auditoría](../../docs/asistente/evaluacion/README.md#clasificación-y-robustez-en-27c3-y-28a3)
- El historial de progreso conserva un cierre único al alcanzar su capacidad. Chromium comprobó una revisión parcial con un plan de Action Engine y tablas temporales de PostgreSQL en escritorio y móvil. Whisper descarta salidas que solo contienen etiquetas acústicas. El ensayo digital identificó falsos rechazos con ganancias de 1 % y 0,5 % y conserva esos límites como casos pendientes.
- Node 20 registró 53 aprobadas, una omisión de inferencia real y cero fallos. Se conservaron 132/132 estados documentales y 30/30 turnos conversacionales por modo. El catálogo mantuvo 76 skills y `admin.aprendizaje` deshabilitada. Se verificaron las 207 dependencias, MCP 1.32.2 y `git diff --check`. Git permanece en `alumni-ai`, `f1ed451`, con 181 entradas locales.
- Se reinició exclusivamente Farol 8093 con autorización y previa comprobación de cero sesiones, confirmaciones pendientes o en ejecución y tareas activas. La huella efectiva `73eb7afc58b193a0b64f5b3ab6ff4a6394d546b1082a8d1661e1df4d111ae9fc` coincide con la calculada para el código montado. Farol respondió HTTP 200. Se conservaron el contenedor, la configuración y los montajes. El contenedor de reversión permaneció detenido y los otros siete servicios conservaron sus instantes de arranque.
- Por HTTP, las órdenes administrativas y la suplantación se denegaron, la negación se respetó y la consulta fuera de dominio quedó sin evidencia. El seguimiento conservó un único cierre al releerlo. El identificador duplicado devolvió HTTP 409 y la prueba focalizada en Node 20 confirmó un único cierre con el historial saturado.
- Whisper y Piper devolvieron HTTP 200 con voz sintética y una pausa medida de 160 ms. El ruido filtrado y el silencio devolvieron HTTP 422. MCP 1.32.2 devolvió 19 herramientas para Graduados. El catálogo efectivo mantuvo 1 skill habilitada, 21 deshabilitadas y 54 en borrador. Se comprobó el bloqueo de ejecución de `admin.aprendizaje` y la respuesta `hibrido_simulado`.
- TF-IDF con trigramas queda como prototipo experimental. Continúan pendientes las cuatro derivaciones documentales indebidas del banco reservado, que deben distinguirse de la respuesta final tras recuperar evidencia, y los falsos rechazos de habla a ganancias digitales del 1 % y del 0,5 %.

## Punto de continuidad 27C.2 y 28A.2 · 10 de diciembre de 2026

- Se reinició únicamente Farol 8093 con autorización, después de comprobar cero sesiones, confirmaciones pendientes o en ejecución y tareas vigentes. El mismo contenedor respondió HTTP 200. Los otros siete conservaron sus identificadores e instantes de arranque y el de reversión permaneció detenido. Siguen vigentes 512 MiB, 1 CPU y generación habitual simulada.
- El panel de Gestión y Graduados consume eventos ordenados de su propia sesión. Chromium a 1.440 y 390 px recuperó el seguimiento tras interrumpir una lectura. Un plan supervisado del laboratorio con PostgreSQL temporal mostró revisión en curso y resultado parcial en ambos tamaños. El seguimiento de consulta caduca y una nueva lectura retoma los eventos sin reejecutar la petición. [Pruebas y alcance](../../docs/asistente/evaluacion/README.md#integración-y-ensayo-de-27c2-y-28a2)
- En 8093, el endpoint rechazó silencio y ruido blanco intercalado con HTTP 422. Whisper local transcribió el WAV de Piper y el cupo rechazó una petición concurrente con HTTP 429. Se comprobó cancelación, una pausa de Piper de 160 ms y `tools/list` de MCP 1.32.2. Se mantuvieron 76 skills, el bloqueo de `admin.aprendizaje` y 207 dependencias de producción reproducibles.
- El GGUF autorizado coincidió en SHA-256 y tamaño. SmolLM2-135M-Instruct obtuvo **2/20** en clasificación frente a **14/20** de las reglas, con pico de **290,7 MiB** en el contenedor aislado. Se mantiene el motor determinista para clasificación habitual. Los contenedores de ensayo quedaron detenidos y los pesos se conservan en el directorio local ignorado por Git. [Resultados](../../docs/asistente/evaluacion/README.md#integración-y-ensayo-de-27c2-y-28a2)

## Revisión previa a 27C.2 y 28A.2 · 10 de diciembre de 2026

- La revisión confirmó el rechazo de silencio y ruido blanco continuo y una pausa de Piper de 3.528 muestras a 22.050 Hz (160 ms). Reprodujo dos falsos positivos en Whisper con corriente continua y ruido blanco entre silencios. Ambos se corrigieron y la comparación con WAV idénticos conservó las cinco muestras con habla. [Banco y resultados](../../docs/asistente/evaluacion/README.md#revisión-previa-a-27c2-y-28a2)
- Se corrigieron tres problemas en recursos y eventos. El supervisor conserva el proceso tras un error al enviar una señal hasta observar su salida. La cancelación de un flujo cierra el evento de revisión conforme al estado persistido. La recuperación documental anuncia evidencia después de validarla y los fallos del colector no interrumpen las operaciones.
- Node 20 registró 51 pruebas aprobadas, 1 omisión de inferencia real y 0 fallos. Se conservaron los 132/132 estados documentales y los 30/30 turnos por modo. Las integraciones del ensayo usaron PostgreSQL temporal y MCP. Quedan pendientes la verificación de 8093 tras reinicio y la conexión de los eventos al panel, incluidas reconexión y validación en navegador.
- Los ocho servicios estaban activos. La consulta previa de 8093 registró cero sesiones vigentes, confirmaciones pendientes, confirmaciones en ejecución y tareas abiertas con memoria vigente. Se debe repetir al autorizar el reinicio. El proceso anterior respondió HTTP 200 y el contenedor de reversión permaneció detenido. La generación habitual sigue simulada y el límite es 512 MiB y 1 CPU. La descarga del GGUF verificado documentalmente requiere aprobación específica.

## Punto de continuidad 27B.2, 27C y 28A.1 · 10 de diciembre de 2026

- El filtro previo a Whisper rechazó ruido blanco estacionario e impulsos de corta duración. Con la misma muestra de ruido que antes generaba texto falso, el tiempo total pasó de 5.916 a 15 ms y el proceso Whisper quedó sin iniciar. Piper añade una pausa entre segmentos y conserva un WAV acotado. El cupo de voz se comparte hasta terminar la limpieza. [Mediciones, pruebas y licencias](../../docs/asistente/evaluacion/README.md#voz-local-y-eventos-de-farol-en-27b2-27c-y-28a1)
- Farol registra las etapas de consulta documental, resultado, cancelación, plazo y error. Los planes registran el inicio de la revisión y el estado guardado de su resultado. Los eventos viven en la observabilidad del servidor. Queda pendiente conectarlos a la tarjeta en vivo y comprobar su representación en Chromium y con un lector de pantalla externo. La edición de transcripción y el inicio manual de lectura conservan sus rutas de interfaz.
- En el laboratorio se verificaron 132/132 estados documentales, 30/30 turnos por modo, aislamiento en PostgreSQL temporal y MCP 1.32.2. El inventario conserva 76 skills, con 1 habilitada, 21 deshabilitadas y 54 borradores, y mantiene deshabilitada `admin.aprendizaje`. Las 207 dependencias de producción coinciden con el lockfile.
- Los ocho servicios siguieron activos. Farol 8093 respondió HTTP 200 y registró unos 64 MiB de uso en reposo, con 512 MiB y 1 CPU asignados. El contenedor de reversión quedó detenido y disponible. La instancia activa conserva el arranque previo y la generación ordinaria simulada. El reinicio y las descargas de pesos requieren autorización específica. Continúan pendientes las pruebas de comprensión de voces variadas, la reproducción progresiva y el banco de clasificación en español del modelo candidato.
- Git conserva `alumni-ai` en `f1ed451`, con 57 archivos modificados, 1 eliminación previa y 122 archivos sin seguimiento. Los cambios de esta entrega se incorporaron a archivos ya presentes en el inventario local.

## Punto de continuidad 27A.2 y 27B.1 · 10 de diciembre de 2026

- Farol 8093 se reinició con autorización, tras comprobar cero sesiones, confirmaciones y tareas vigentes. Cargó la huella `93a84f25138c2c07c2c900672c0d53680ed95f2ad16ba79dff228522346adda5`. Los ocho servicios conservaron sus contenedores. MCP 1.32.2 mantuvo el descubrimiento en Gestión. El catálogo siguió en 76 skills, con 1 habilitada, 21 deshabilitadas y 54 en borrador. `admin.aprendizaje` quedó deshabilitada y la consulta de composición respondió en modo simulado.
- El perfil de Farol unifica nombre, saludo y capacidades del ámbito entre API y panel. Los bancos cubren negaciones después de un saludo o agradecimiento, reformulación contextual, corrección explícita y falta de evidencia. Las etiquetas del panel distinguen reglas y guías locales, composición simulada e inferencia de modelo.
- El avatar SVG y los estilos pertenecen al panel Farol. Voz, petición y resultados alimentan estados visibles a partir de sus operaciones reales. La tarjeta compacta usa el contrato de progreso de los planes supervisados y se verificó con un plan sintético. Los eventos de recuperación documental y revisión institucional en vivo quedan pendientes. [Contrato visual](RED_ALUMNI_AI_2_0_ARQUITECTURA.md#personalidad-e-interfaz-de-farol-27a2-y-27b1)
- Node 20 registró 74 pruebas aprobadas, cero fallos y tres omisiones condicionales. Se conservaron 132/132 estados documentales y 30/30 turnos conversacionales por modo. Los contextos acumulados fueron 242.550 B documental y 260.232 B simulado. La mediana de tres p95 fue 10,74 ms y 9,46 ms, respectivamente. [Verificación de 27A.2 y 27B.1](../../docs/asistente/evaluacion/README.md#personalidad-e-interfaz-en-27a2-y-27b1)
- Git continúa en `alumni-ai`, HEAD `f1ed451`. De 178 a 180 entradas locales acumuladas, con 57 modificaciones, 1 eliminación previa y 122 archivos sin seguimiento.

## Punto de continuidad 26D y 27A.1 · 10 de diciembre de 2026

- Farol 8093 quedó activo con `farol-8093:26d-a3ced313` y huella `a0708e1b166fa76bbd196f3d5783b87a772325e5293594402f62950d8a75e4d8`. Las 207 dependencias en disco coinciden con el lock de producción. Node 20.20.2, MCP 1.32.2, Whisper y Piper pasaron la validación. La generación habitual sigue configurada en simulación.
- El contenedor anterior se conserva detenido como `egresados_ai_lab_skills_20b2_rollback_26d`. Dos intentos revirtieron al faltar primero la red de interfaz y después su prioridad de puerta de enlace. El intercambio final replicó ambos enlaces y la prioridad original. Los otros siete servicios conservaron sus contenedores. Se comprobaron 47 migraciones aplicadas, con 19 en el original local, 19 en la interfaz ficticia y 9 en el corpus de laboratorio. [Reconstrucción, resultados y reversión](../../docs/asistente/evaluacion/README.md#reconstrucción-de-farol-8093-en-26d)
- 8093 carga los contratos de 26B y 26C. La composición HTTP registra los cuatro planes institucionales vigentes. La campaña del ensayo devolvió dos propuestas y dos etapas fallidas por presupuesto y dependencia. El orquestador supervisado y sus cuatro planes especializados se comprobaron en una composición de ensayo con tablas temporales. Ahí se verificaron revisión tipada, paralelismo acotado, revocación, persistencia, reanudación sin duplicación y exclusión de operaciones inciertas.
- Se corrigió el estado inconsistente entre listado y detalle supervisado, y la proyección de una campaña cancelada sin escrituras completadas. El progreso proyecta el paso revisado cuando el manifiesto lo declara. Farol conserva la intención cuando el usuario saluda antes de preguntar por la identidad, negar una acción o solicitar aclaración para un informe.
- La política conversacional y el mapa de señales quedan en la arquitectura. El siguiente trabajo de interfaz puede usar el contexto, el estado del cliente de voz, las confirmaciones y el progreso de tareas. La recuperación documental y la revisión institucional en vivo todavía requieren una señal del servidor. [Comunicación y progreso](RED_ALUMNI_AI_2_0_ARQUITECTURA.md#comunicación-y-progreso-para-farol-27a1)
- En la imagen final, la batería de Node 20 registró 89 aprobadas, cero fallos y siete omisiones. Dos de esas omisiones se comprobaron por separado con reinicio del PostgreSQL sintético. El banco documental conservó 132/132 estados y el conversacional 30/30 turnos por modo. El contexto ordinario coincidió con la línea base. [Pruebas y métricas](../../docs/asistente/evaluacion/README.md#verificación-posterior-al-cambio-de-8093)
- Git sigue en `alumni-ai` con HEAD `f1ed451`. De 177 a 178 entradas locales acumuladas, con 56 archivos modificados, 1 eliminación previa y 121 sin seguimiento. El incremento corresponde al banco existente `assistant.workflows.test.mjs`.

## Punto de continuidad 26B y 26C · 10 de diciembre de 2026

- `WorkflowEngine` admite planes supervisados registrados por el servidor. El mismo orquestador valida agentes y herramientas, ordena dependencias y agrega revisión tipada, presupuesto acumulado y puntos de control. El inventario institucional conserva sus planes vigentes. [Contratos y alcance](RED_ALUMNI_AI_2_0_ARQUITECTURA.md#planificacion-supervisada-26b-y-26c)
- En planes sintéticos se comprobaron los cuatro flujos de colaboración, alternativas acotadas de solo lectura, objetivos ambiguos e imposibles, resultados parciales, cancelación, revocación, resultados no confiables y aislamiento. Las confirmaciones siguen pasando por `ActionEngine.settle` con decisión humana. El punto de control reusa las filas de memoria de flujo de PostgreSQL. Los intentos interrumpidos cuyo resultado queda indeterminado se marcan para revisión y quedan fuera de la ejecución automática.
- La batería focalizada aprobó 69 pruebas, con cuatro omisiones y cero fallos. El banco documental conservó 132/132 estados y el conversacional 30/30 turnos por modo. El contexto acumulado siguió en 242.550 B documental y 260.232 B simulado. El p95 de esta corrida fue 9,41 ms y 10,69 ms, respectivamente. [Pruebas y reproducción](../../docs/asistente/evaluacion/README.md#colaboracion-avanzada-y-autonomia-supervisada-26b-y-26c)
- Farol 8093 conserva el arranque `8e1d4b311f4e53e69fd70bbd76820cb21a64a13bc509e41ebad7176bcb74588e` de 26A. Los contratos nuevos se probaron en procesos independientes de Node 20 dentro del laboratorio. Los ocho servicios siguieron activos durante la fase. La generación habitual conserva el simulador y los límites vigentes.
- MCP sigue con SDK 1.32.2, cinco transitivas distintas del lock y una preparación de 29 MiB sin enlazar. El `Dockerfile` quedó preparado para usar `npm ci --omit=dev` en una futura construcción autorizada. Quedan pendientes la reconstrucción, una auditoría del árbol exacto y la comprobación en un 8093 recreado. [Inventario de diferencias](../../docs/asistente/evaluacion/README.md#reproducibilidad-mcp)

### Git de 26B y 26C

Rama `alumni-ai`, HEAD `f1ed451`. De 174 a 177 entradas locales acumuladas, con 55 archivos modificados, 1 eliminación previa y 121 sin seguimiento. El archivo nuevo es `backend/src/application/assistant/agents/workflowSupervision.js`. El diff integra el plan supervisor con el orquestador, Action Engine, la revisión HTTP y el punto de control de `ActionStore`. Se amplió el banco existente de agentes y MCP y se cambió el comando de instalación del `Dockerfile` para respetar el lock.

## Punto de continuidad 25D y 26A · 10 de diciembre de 2026

- Se trasladó con autorización el SDK MCP **1.32.2** de 8091 a un directorio aislado de dependencias del contenedor 8093. La copia offline conserva 95 paquetes del árbol existente y sus licencias. Cinco transitivas difieren del archivo de bloqueo. La configuración vive en la capa escribible del contenedor y sobrevive al reinicio. Una recreación a partir de la imagen anterior requiere volver a aprovisionar el SDK. [Dependencias y versiones](../../docs/asistente/evaluacion/README.md#consolidacion-mcp-y-colaboracion-25d-y-26a)
- Ambas recargas autorizadas afectaron solo a 8093 y se hicieron tras verificar cero sesiones, flujos y confirmaciones vigentes. La segunda incluyó la corrección de auditoría detectada en regresión. La API devolvió la huella final `8e1d4b311f4e53e69fd70bbd76820cb21a64a13bc509e41ebad7176bcb74588e`. La portada y `tools/list` dieron HTTP 200. Gestión descubrió 35 herramientas y Graduados 19. Se verificaron lectura tipada, denegación de sesión ajena, auditoría, navegación y bloqueo de `admin.aprendizaje`. El catálogo conserva 1 skill habilitada, 21 deshabilitadas y 54 en borrador, con cero publicaciones activas.
- Se verificó persistencia de dos dominios sintéticos con roles y bases distintos tras cerrar conexiones y reiniciar el PostgreSQL de ensayo. Los cuatro planes de colaboración usan los contratos de Farol en el banco sintético. El registro institucional conserva su conjunto de agentes y herramientas. [Fronteras y responsabilidades](RED_ALUMNI_AI_2_0_ARQUITECTURA.md#composicion-especializada-y-persistencia-25d-y-26a)
- Los ocho servicios siguieron operativos tras la recarga. Piper produjo 6,59 s de audio y Whisper transcribió la muestra por HTTP con `simulated: false`, con un error en el nombre institucional. La generación habitual sigue simulada en Node 20.20.2 con los límites de 1 CPU y 512 MiB. La batería final aprobó 160 pruebas, con siete omisiones y cero fallos. Se conservaron 132/132 estados documentales y 30/30 turnos conversacionales por modo.

### Git de 25D y 26A

Rama `alumni-ai`, HEAD `f1ed451`. El árbol pasó de 172 a 174 entradas locales acumuladas, con 53 modificaciones, 1 eliminación previa y 120 archivos sin seguimiento. Los archivos nuevos son `pruebas_desarrollo/assistant/assistant.domain-durable.test.mjs` y `pruebas_desarrollo/assistant/assistant.specialized-collaboration.test.mjs`. El diff ajusta la entrada MCP, el registro de especialistas, la lectura del consumidor de skills, los límites de flujo y el fixture PostgreSQL. Los manifiestos npm conservan el bloqueo previo.

## Punto de continuidad 25C · 10 de diciembre de 2026

- Se reinició solo Farol 8093 con autorización, a las 17:40 de La Paz. Antes del reinicio el laboratorio registró cero sesiones vigentes, confirmaciones pendientes o en ejecución, tareas con memoria vigente y publicaciones de paquetes. El proceso previo carecía de un contador para verificar descargas y continuaciones directamente. Los ocho servicios siguieron activos después de la recarga.
- La portada respondió HTTP 200 y `/api/asistente/publico/evaluar-skills` devolvió la huella del código cargado `49f6eb02d86c54f5b0098ef9eb31f95700f60450fe23a2f579d9ceda41d9eed1`. Se verificaron identidad, navegación al Directorio, separación de permisos y el bloqueo de `admin.aprendizaje`. El catálogo conserva 76 skills, con 1 habilitada, 21 deshabilitadas y 54 en borrador. El inventario de paquetes de Studio devolvió 54 borradores y cero publicaciones activas.
- Piper produjo un WAV de 6,58 s y Whisper transcribió la muestra por HTTP con `simulated: false`. Reconoció a Farol y conservó parte del sentido, con errores de segmentación y palabras. La inferencia generativa habitual sigue en simulación. Farol conserva Node 20.20.2, 1 CPU y 512 MiB.
- El banco sintético verificó seis escenarios con PostgreSQL, sesiones HTTP, gateway y MCP real de laboratorio. Se reforzaron la vigencia de cuenta antes de entregar descargas y resultados MCP, y la propagación de cancelación MCP. Las tablas fueron privadas por conexión. La prueba reconstruye adaptadores desde PostgreSQL mientras la conexión existe. La batería focalizada obtuvo 151 aprobadas y siete omisiones, con 132/132 estados documentales y 30/30 turnos conversacionales por modo. [Arquitectura y alcance](RED_ALUMNI_AI_2_0_ARQUITECTURA.md#fronteras-verificadas-en-25c)
- En **8093**, `tools/list` devuelve HTTP 503 porque la imagen actual carece del SDK MCP declarado en el proyecto. El banco utilizó el SDK existente en **8091** en un proceso de prueba independiente. Preparar la inclusión del SDK bloqueado en la imagen local de 8093 requiere autorización para cambiar sus dependencias. Repetir descubrimiento, consulta y propuesta por HTTP tras ese cambio. [Pruebas y métricas](../../docs/asistente/evaluacion/README.md#integracion-y-aislamiento-25c)

### Git de 25C

Rama `alumni-ai`, HEAD `f1ed451`. De 168 a 172 entradas locales acumuladas, con 53 archivos modificados, 1 eliminación previa y 118 sin seguimiento. Archivos nuevos de 25C: `backend/src/adapters/http/assistantGateway.js`, `pruebas_desarrollo/assistant/assistant.domain-isolation.test.mjs` y `pruebas_desarrollo/assistant/farol-domain-postgres.mjs`. El diff ajusta el gateway del laboratorio, las rutas de descarga y MCP, la autorización y cancelación del ejecutor y la huella de arranque.

## Punto de continuidad 25A y 25B · 10 de diciembre de 2026

- La composición local de Farol incorpora un perfil de dominio validado. Red Alumni conserva su identidad, catálogo, límites y políticas. El recuperador coteja todas las secciones con la guía elegida. Action Engine propaga cancelación y plazo a las herramientas, revalida la sesión y exige un escritor registrado para proponer operaciones confirmadas. La evaluación HTTP de skills revalida la cuenta antes de aceptar el resultado. [Contratos y acoplamientos](RED_ALUMNI_AI_2_0_ARQUITECTURA.md#contratos-de-dominio-y-portabilidad--25a-y-25b)
- Dos almacenes sintéticos comprobaron identidad, clasificación, evidencia, ejecución tipada y rechazo de solicitudes ajenas. El ensayo cubre aislamiento de instancias y principal, con repositorios en memoria. La frontera entre dominios en persistencia, gateway y MCP queda pendiente. El banco institucional conserva 76 skills, con 1 habilitada, 21 deshabilitadas y 54 en borrador. `admin.aprendizaje` conserva el bloqueo editorial.
- Se verificaron **132/132 estados por modo** en PostgreSQL de solo lectura y **30/30 turnos por modo** en conversación. La batería focalizada aprobó 151 pruebas y omitió siete. Una prueba adicional confirmó la separación efectiva de roles PostgreSQL. El contexto de los bancos documentales se mantuvo y el proceso de evaluación alcanzó 96,5 MiB de RSS. [Resultados y reproducción](../../docs/asistente/evaluacion/README.md#portabilidad-y-seguridad-25a-y-25b)
- La portada de 8093 respondió HTTP 200 y la API pública identificó a Farol en modo documental. Se mantuvieron activos `egresados_ai_lab_skills_20b2`, `egresados_ai_original_local`, `egresados_backend`, `egresados_ai_lab_ui_simulado`, `egresados_ai_lab_db`, `egresados_frontend`, `egresados_pgadmin` y `egresados_db`, este último con estado saludable. Farol usa Node 20.20.2, 1 CPU y 512 MiB. Los marcadores de Whisper y Piper estaban presentes y el de generación real, ausente. El proceso HTTP siguió activo con el arranque previo y los cambios se verificaron en procesos de Node 20 aparte.
- El siguiente paso operativo es recargar solo el laboratorio 8093 en una ventana de mantenimiento, comprobar el catálogo y revisar las publicaciones dependientes de la huella del build. La recarga afecta continuaciones y archivos en memoria. Para ampliar portabilidad, el siguiente ensayo debe cubrir la frontera de persistencia con dos dominios sintéticos. La inferencia habitual, el nivel 3 real y la redistribución de activos institucionales requieren sus propias validaciones.

### Git de esta entrega

Rama `alumni-ai` y HEAD `f1ed451`. Al inicio había 51 archivos modificados, 1 eliminación y 112 archivos sin seguimiento. Al cierre hay 52 modificados, 1 eliminación previa y 115 sin seguimiento, con 168 entradas acumuladas. La fase añade `backend/src/application/assistant/assistantDomain.js`, `backend/src/application/assistant/alumniDomain.js` y `pruebas_desarrollo/assistant/assistant.portability.test.mjs`. Los ajustes restantes están en el servicio, la composición de runtime, la selección y recuperación, el adaptador PostgreSQL, el ejecutor y sus rutas, el consumidor de skills y sus fixtures, además de los tres documentos de continuidad, arquitectura y evaluación. El inventario acumulado incluye el trabajo de fases anteriores.

## Punto de continuidad 24D y 24E · 10 de diciembre de 2026

- El supervisor de llama.cpp carga por demanda, conserva un único proceso durante la ventana ociosa y lo libera ante cancelación, presión de RAM o uso de voz. Reutiliza el adaptador de 24B y el cupo compartido con Whisper y Piper. La activación se prepara con perfil, huellas y marcador local. El nivel 3 permanece deshabilitado en ese perfil. [Contrato del motor y activación](../../docs/asistente/especificaciones/skills-e-intenciones.md#motor-local-administrado-y-continuidad-24d-y-24e)
- El banco de 12 conversaciones obtuvo 30/30 estados y rutas en documental y simulado. Corregido el asentimiento pendiente de 24C. La continuidad admite reformulaciones y referencias a una consulta previa del mismo ámbito, incluso con un agradecimiento intermedio. Las comparaciones conservan ambas fuentes cuando están disponibles. [Banco y recursos](../../docs/asistente/evaluacion/README.md#motor-local-y-continuidad-24d-y-24e)
- Los perfiles Q2_K, Q4_K_M y Q8_0 excedieron el margen operativo del contenedor de Farol de 512 MiB. Los procesos temporales liberaron memoria y Farol conservó la alternativa documental. El simulador sigue como proveedor habitual y el perfil administrado queda deshabilitado en 8093. Los artefactos verificados están en `.assistant-lab/fase24de`, fuera de Git.
- En el proceso independiente de 768 MiB y 1 CPU, Q2 respondió una consulta sintética corta, con 46 tokens de entrada y 22 de salida. El banco de composiciones agotó el plazo aun con el proceso cargado. Q4 alcanzó el guardia de memoria. Queda pendiente medir un modelo más ligero con calidad suficiente en español o un proceso dedicado con más CPU, antes de plantear la activación habitual.
- Tras el reinicio autorizado solo de 8093, se verificaron la portada HTTP 200 y los turnos de identidad, asentimiento y aclaración sin antecedente. Quedaron activos los ocho servicios, Node 20.20.2 y los indicadores de Whisper y Piper. El catálogo conservó 1 skill habilitada, 21 deshabilitadas y 54 en borrador. El marcador de inferencia real está ausente.

## Punto de continuidad 24B y 24C · 10 de diciembre de 2026

- El núcleo incorpora un adaptador local opcional de Chat Completions por loopback, con salida estructurada, revalidación de evidencia y permisos, reservas por solicitud, sesión, usuario, proveedor y nivel, y métricas agregadas. El razonamiento avanzado conserva la alternativa documental por defecto. [Contratos y presupuestos](../../docs/asistente/especificaciones/skills-e-intenciones.md#inferencia-y-contexto-en-24b-y-24c)
- Qwen3‑0.6B Q8 con llama.cpp completó **3/3 composiciones** en el banco sintético autorizado y reportó 640 tokens de entrada y 56 de salida. El pico de **822,9 MiB** impide alojar esa configuración en Farol 8093 de 512 MiB. Los artefactos verificados están en `.assistant-lab/fase24bc`, fuera de Git. El proceso de prueba quedó detenido y la ruta por defecto de 8093 conserva el simulador. [Evaluación y alternativas](../../docs/asistente/evaluacion/README.md#inferencia-y-optimización-24b-y-24c)
- Tras el reinicio autorizado de Farol 8093, los ocho contenedores quedaron activos y se verificaron HTTP, Node 20.20.2 y los indicadores de Whisper y Piper. El proceso cargó 76 skills, con 1 habilitada, 21 deshabilitadas y 54 en borrador. La regresión de solo lectura conservó 132/132 estados en ambos modos.
- Próxima decisión para inferencia local habitual. Medir en español un modelo que quepa en el presupuesto actual o asignar recursos independientes al motor. Nivel 3 requiere un banco específico, una política de recursos y un modelo validado. La revisión comercial de Ald sigue pendiente. Jev y TokenEconomizer conservan su condición de candidatos fuera de la ejecución del producto.

## Punto de continuidad 24A · 10 de diciembre de 2026

- Farol tiene un contrato interno de decisión versionado para cuatro niveles. Los niveles 0 y 1 usan reglas conversacionales de frase completa, la clasificación y selección existentes, recuperación documental y autorización del servidor. El nivel 2 reutiliza `HybridProvider` con transporte simulado. El nivel 3 registra una recomendación y devuelve la alternativa documental. La inferencia externa tiene cupo cero en esta fase. [Política, contrato y presupuestos](../../docs/asistente/especificaciones/skills-e-intenciones.md#decisiones-multinivel-24a)
- El banco focalizado pasó de 10/21 a 21/21 rutas esperadas. Cada modo del banco de solo lectura conservó 132/132 estados. El catálogo verificado sigue en 76 skills, con 1 habilitada, 21 deshabilitadas y 54 en borrador. Jev alojado y TokenEconomizer se evaluaron con sus fuentes públicas. [Evaluación reproducible e investigación](../../docs/asistente/evaluacion/README.md#decisiones-multinivel-24a)
- 24A está cargada en Farol 8093 tras el reinicio autorizado de ese contenedor. La portada respondió HTTP 200 y el endpoint de conversación verificó saludo, agradecimiento y aclaración de informe. Los ocho contenedores quedaron activos. Se comprobaron Node 20.20.2 y los indicadores de activación local de Whisper y Piper.
- El desarrollador verificó la transcripción con Whisper y la reproducción con Piper en el dispositivo. Queda pendiente mejorar la voz y confirmar los derechos de distribución comercial de Ald.
- Antes de 24B, definir el proveedor local o el conjunto sintético autorizado para el transporte externo, fijar modelo y versión, validar el contrato de salida, acordar cuotas de llamadas, tiempo y coste, y medir exactitud y abstención fuera del banco focalizado. Faltan un ensayo específico para razonamiento avanzado y la autorización de cualquier inferencia facturable. Las guías, la memoria y los datos institucionales deben permanecer en el entorno autorizado.

## Punto de continuidad 23C · 10 de diciembre de 2026

### Estado entregado

- Farol 8093 respondió HTTP 200 en `http://127.0.0.1:8093/`. El contenedor `egresados_ai_lab_skills_20b2` ejecuta el modo `skills-trial` de `backend/scripts/assistantWebLab.js` en Debian 12 x86-64, con Node 20.20.2, 1 CPU y 512 MiB. Usa el laboratorio ficticio local. Los servicios 8081 y 8091 siguen disponibles como entornos separados.
- Se comprobaron estos ocho contenedores activos en modo lectura, sin reinicios ni cambios de estado durante el traspaso. `egresados_ai_lab_skills_20b2`, `egresados_ai_original_local`, `egresados_backend`, `egresados_ai_lab_ui_simulado`, `egresados_ai_lab_db`, `egresados_frontend`, `egresados_pgadmin` y `egresados_db`.
- El catálogo conserva **76 definiciones**, con **1 habilitada, 21 deshabilitadas y 54 en borrador**. Los 54 borradores siguen sujetos al flujo editorial y tienen casos sintéticos de publicación. [Inventario de skills](../../docs/asistente/INVENTARIO.md#skills-registradas-en-22a)

### Fases completadas

| Fases | Resultado que se entrega |
| --- | --- |
| 20B.2–20B.3 | Ensayo local de skills, validación por ámbito y banco de selección natural. |
| 21A–21C | Ampliación del catálogo y generación de artefactos locales. Se verificaron los requisitos y el aislamiento editorial de la publicación. |
| 22A–22B | Catálogo de 76 definiciones, selección y ejecución conversacional con aclaraciones y aislamiento por sesión. Los borradores se mantuvieron bloqueados en conversación ordinaria. |
| 23A.1–23A.2 | Contrato de voz local, captura WAV PCM16 y endpoint vinculado a sesión y ámbito. |
| 23A.3 y 23B | Whisper real en 8093, temporizador, nivel, edición y envío manual. Validado en Chromium y posteriormente con micrófono físico por el desarrollador. |
| 23C | Piper real para escuchar respuestas de Gestión y Graduados, con detención, lectura automática apagada por defecto y exclusión mutua entre reproducción y captura dentro del asistente. |

El [banco de evaluación](../../docs/asistente/evaluacion/README.md) conserva el historial de regresiones, las instrucciones de instalación autorizada y las métricas detalladas.

### Voz configurada

- **Whisper** usa whisper.cpp v1.8.3 y el modelo multilingüe `tiny-q5_1` de 32,2 MB, ambos MIT. Un hilo, audio PCM16 de 0,3 a 20 s, máximo 2.000.000 bytes y plazo de 15 s. El CLI lee por stdin y devuelve texto por stdout. Seis solicitudes por minuto por cuenta y ámbito.
- **Piper** usa `piper-tts` 1.9.0 (GPL-3.0-or-later), CPython portátil 3.12.12 y la voz masculina mexicana `es_MX-ald-medium` de 63,2 MB a 22.050 Hz. El repositorio de voces declara MIT, el corpus de Ald figura como Unlicense y la ficha identifica el modelo base como CC0. La redistribución comercial de la voz queda pendiente de revisar con el titular de los derechos. Un hilo, hasta 700 caracteres y 45 s de WAV por respuesta, con plazo de 18 s. El endpoint solo acepta el identificador temporal de una respuesta de la sesión y ámbito vigentes.
- Los archivos `.assistant-lab/media-phase20b2/voice/enabled` y `.assistant-lab/media-phase20b2/tts/enabled` estaban presentes. Las rutas dentro del contenedor son `/tmp/red-alumni-farol/voice` y `/tmp/red-alumni-farol/tts`. Cada motor está apagado por defecto y comparte con el otro un único cupo de inferencia en 8093. El montaje local y los binarios quedan fuera de Git. En otro espacio autorizado, reproducirlos con la guía versionada y sus comprobaciones de integridad. [Whisper](../../docs/asistente/evaluacion/README.md#voz-local-en-farol-8093) · [Piper](../../docs/asistente/evaluacion/README.md#síntesis-de-voz-en-farol-8093)

### Validación realizada y pendientes

- En 23A.3 y 23B pasaron 15 pruebas focalizadas de Node 20, más Chromium de escritorio y móvil emulado. Whisper transcribió frases sintéticas distintas con `simulated: false`. La muestra de 20 s tardó 8,28 s, con hasta 127 MiB de RSS del motor. Se verificaron silencio, formato, permisos, cancelación, plazo y cupo compartido. El ruido blanco dio un falso positivo y hubo un error en una frase con pronunciación alterada.
- En 23C pasaron 14 pruebas focalizadas de Node 20.20.2, incluidas las regresiones de Whisper afectadas. Chromium de escritorio y móvil emulado verificó reproducción real, detención, cancelación y lectura automática. Piper produjo 5,98 s de audio en 4,54 s y 45 s en 10,32 s. El pico fue de 235 MiB de RSS de Piper y 310 MiB en el contenedor. El plazo inicial de 12 s agotó una corrida larga y se ajustó a 18 s. El muestreo no observó sockets adicionales ni archivos de salida persistentes.
- En la prueba de ida y vuelta de 23C, Whisper reconoció el saludo, el nombre y los números de la muestra sintetizada, con errores en parte de la pregunta. Esa prueba conjunta deja indeterminado el origen de los errores.

### Git e inventario para el traspaso

Rama `alumni-ai`, HEAD `f1ed451`. Antes de esta actualización había 45 archivos modificados, 1 eliminación local y 104 archivos sin seguimiento en el listado expandido. Este documento añade una modificación local. El inventario describe el árbol de trabajo acumulado, incluida la eliminación previa de `studioSkills.js`. Trasladar el contenido local y los archivos sin seguimiento por el mecanismo autorizado para el espacio de destino. Las credenciales, los datos institucionales y la caché de `.assistant-lab` quedan fuera del traspaso.

<details>
<summary>Inventario de Git por archivo</summary>

```text
 M backend/scripts/assistantLab.js
 M backend/scripts/assistantWebLab.js
 M backend/src/adapters/http/routes/assistantRoutes.js
 M backend/src/adapters/http/routes/assistantStudioRoutes.js
 M backend/src/adapters/http/routes/assistantWebContext.js
 M backend/src/adapters/persistence/postgres/assistant/PgKnowledgeRepository.js
 M backend/src/adapters/persistence/postgres/assistant/StudioStore.js
 M backend/src/app.js
 M backend/src/application/assistant/AssistantService.js
 M backend/src/application/assistant/agents/AgentOrchestrator.js
 M backend/src/application/assistant/agents/transcription.js
 M backend/src/application/assistant/intentRouter.js
 M backend/src/application/assistant/llm/HybridProvider.js
 M backend/src/application/assistant/llm/contract.js
 M backend/src/application/assistant/llm/egress.js
 M backend/src/application/assistant/llm/limits.js
 M backend/src/application/assistant/llm/providerWire.js
 M backend/src/application/assistant/originalLocalRuntime.js
 M backend/src/application/assistant/registries.js
 M backend/src/application/assistant/response.js
 M backend/src/application/assistant/retrieval.js
 M backend/src/application/assistant/runtime.js
 M backend/src/application/assistant/studioRules.js
 M backend/src/application/assistant/studioRuntime.js
 M docs/asistente/INVENTARIO.md
 M docs/asistente/especificaciones/assistant-studio.md
 M docs/asistente/especificaciones/skills-e-intenciones.md
 M docs/asistente/evaluacion/README.md
 M docs/asistente/skills/admin.json
 M docs/asistente/skills/publico.json
 M docs/asistente/skills/publico/seguimiento-contextual/manifest.json
 M documentacion/RED_ALUMNI_AI_2_0_ARQUITECTURA.md
 M frontend/css/assistant-studio.css
 M frontend/css/assistant.css
 M frontend/js/admin.js
 M frontend/js/api.js
 M frontend/js/assistant-render.js
 M frontend/js/assistant-studio.js
 M frontend/js/assistant-voice.js
 M frontend/js/assistant.js
 M frontend/js/ui.js
 M pruebas_desarrollo/assistant/assistant.audit.test.mjs
 M pruebas_desarrollo/assistant/assistant.test.mjs
 M pruebas_desarrollo/assistant/evaluate-groq-phase31.mjs
 M pruebas_desarrollo/assistant/evaluate-phase3.mjs
 M documentacion/RED_ALUMNI_AI_CONTINUIDAD.md
 D backend/src/application/assistant/studioSkills.js
?? backend/src/application/assistant/agentSkillFormat.js
?? backend/src/application/assistant/agents/localVoice.js
?? backend/src/application/assistant/agents/synthesis.js
?? backend/src/application/assistant/bannerInquiry.js
?? backend/src/application/assistant/skills/ArtifactStore.js
?? backend/src/application/assistant/skills/SkillConsumer.js
?? backend/src/application/assistant/skills/SkillConversation.js
?? backend/src/application/assistant/skills/contentSafety.js
?? backend/src/application/assistant/skills/conversationRecipes.js
?? backend/src/application/assistant/skills/documentAnalysis.js
?? backend/src/application/assistant/skills/foundations.js
?? backend/src/application/assistant/skills/institutional.js
?? backend/src/application/assistant/skills/jsonValidation.js
?? backend/src/application/assistant/skills/localData.js
?? backend/src/application/assistant/skills/localDocuments.js
?? backend/src/application/assistant/skills/localReview.js
?? backend/src/application/assistant/skills/localTable.js
?? backend/src/application/assistant/skills/planning.js
?? backend/src/application/assistant/skills/productivity.js
?? backend/src/application/assistant/skills/publication.js
?? backend/src/application/assistant/skills/publicationFirstWave.js
?? backend/src/application/assistant/skills/publicationFixtures.js
?? backend/src/application/assistant/skills/publicationThirdWave.js
?? backend/src/application/assistant/skills/seriesAnalysis.js
?? backend/src/application/assistant/skills/strategyTypes.js
?? backend/src/application/assistant/skills/taskGraph.js
?? backend/src/application/assistant/skills/trialBuild.js
?? backend/src/application/assistant/skills/trialPins.json
?? docs/asistente/skills/admin/agrupar-tabla/SKILL.md
?? docs/asistente/skills/admin/analizar-impacto-dependencias/SKILL.md
?? docs/asistente/skills/admin/analizar-tendencias/SKILL.md
?? docs/asistente/skills/admin/auditoria-de-citas/SKILL.md
?? docs/asistente/skills/admin/autorrevision/SKILL.md
?? docs/asistente/skills/admin/comparar-documentos/SKILL.md
?? docs/asistente/skills/admin/comparar-tablas/SKILL.md
?? docs/asistente/skills/admin/comprobar-restricciones/SKILL.md
?? docs/asistente/skills/admin/contrastar-afirmaciones/SKILL.md
?? docs/asistente/skills/admin/deduplicar-tabla/SKILL.md
?? docs/asistente/skills/admin/descomponer-tareas/SKILL.md
?? docs/asistente/skills/admin/detectar-datos-sensibles/SKILL.md
?? docs/asistente/skills/admin/detectar-inconsistencias-documentales/SKILL.md
?? docs/asistente/skills/admin/detectar-inyeccion-instrucciones/SKILL.md
?? docs/asistente/skills/admin/detectar-valores-atipicos/SKILL.md
?? docs/asistente/skills/admin/enmascarar-columnas/SKILL.md
?? docs/asistente/skills/admin/especificar-grafico/SKILL.md
?? docs/asistente/skills/admin/exportar-csv/SKILL.md
?? docs/asistente/skills/admin/extraccion-estructurada/SKILL.md
?? docs/asistente/skills/admin/extraer-tablas/SKILL.md
?? docs/asistente/skills/admin/generar-cronograma/SKILL.md
?? docs/asistente/skills/admin/generar-excel/SKILL.md
?? docs/asistente/skills/admin/generar-grafico-descargable/SKILL.md
?? docs/asistente/skills/admin/generar-informe-estructurado/SKILL.md
?? docs/asistente/skills/admin/generar-pdf/SKILL.md
?? docs/asistente/skills/admin/generar-presentacion/SKILL.md
?? docs/asistente/skills/admin/generar-word/SKILL.md
?? docs/asistente/skills/admin/hechos-y-estimaciones/SKILL.md
?? docs/asistente/skills/admin/medir-dispersion/SKILL.md
?? docs/asistente/skills/admin/normalizar-csv/SKILL.md
?? docs/asistente/skills/admin/normalizar-csv/references/alias.json
?? docs/asistente/skills/admin/ordenar-cronologia/SKILL.md
?? docs/asistente/skills/admin/plan-estructurado/SKILL.md
?? docs/asistente/skills/admin/preflight-certificado/SKILL.md
?? docs/asistente/skills/admin/preflight-certificado/references/geometria.json
?? docs/asistente/skills/admin/previsualizar-recurrencia/SKILL.md
?? docs/asistente/skills/admin/priorizar-actividades/SKILL.md
?? docs/asistente/skills/admin/redaccion-institucional/SKILL.md
?? docs/asistente/skills/admin/reducir-contexto/SKILL.md
?? docs/asistente/skills/admin/respuesta-con-fuentes/SKILL.md
?? docs/asistente/skills/admin/resumir-series/SKILL.md
?? docs/asistente/skills/admin/revisar-encabezados/SKILL.md
?? docs/asistente/skills/admin/revisar-textos-alternativos/SKILL.md
?? docs/asistente/skills/admin/revision-visual/SKILL.md
?? docs/asistente/skills/admin/revision-visual/references/contraste.json
?? docs/asistente/skills/admin/sanear-contenido/SKILL.md
?? docs/asistente/skills/admin/simular-reglas/SKILL.md
?? docs/asistente/skills/admin/traducir-con-glosario/SKILL.md
?? docs/asistente/skills/admin/validar-esquema-json/SKILL.md
?? docs/asistente/skills/admin/validar-lote/SKILL.md
?? docs/asistente/skills/admin/validar-tabla/SKILL.md
?? docs/asistente/skills/admin/verificar-integridad/SKILL.md
?? docs/asistente/skills/graduados/aclarar-requisitos/SKILL.md
?? docs/asistente/skills/graduados/asesoria-cv/SKILL.md
?? docs/asistente/skills/graduados/borrador-carta/SKILL.md
?? docs/asistente/skills/graduados/progreso-verificable/manifest.json
?? docs/asistente/skills/publico/comparar-posgrados/SKILL.md
?? docs/asistente/skills/publico/espanol-claro/SKILL.md
?? docs/asistente/skills/publico/espanol-claro/references/terminos.json
?? frontend/js/assistant-pcm-worklet.js
?? pruebas_desarrollo/assistant/assistant.skill-conversation.browser.mjs
?? pruebas_desarrollo/assistant/assistant.skill-conversation.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-core.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-publication.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-wave-2.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-wave-3.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-wave-a.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-wave-b.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-wave-c.test.mjs
?? pruebas_desarrollo/assistant/assistant.skill-wave.browser.mjs
?? pruebas_desarrollo/assistant/assistant.synthesis.test.mjs
?? pruebas_desarrollo/assistant/assistant.voice.test.mjs
?? pruebas_desarrollo/assistant/conversation-fixtures.mjs
?? pruebas_desarrollo/assistant/measure-skill-scale.mjs
?? pruebas_desarrollo/assistant/measure-skill-wave.mjs
?? pruebas_desarrollo/assistant/skill-wave-fixtures.mjs
```

</details>

---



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
| Laboratorio Farol (skills y voz local) | http://127.0.0.1:8093/ | `farol-30b-activo` | Laboratorio ficticio local | 30B activa con ambos estudios, registro asistido, Whisper y Piper |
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
3. **Conservar los datos originales en su entorno autorizado**. Los ensayos y el traspaso de desarrollo usan datos ficticios.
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

## 5. Hitos de producción fuera del traspaso 23C

1. Validación manual autenticada en la integración 8081 con cuentas autorizadas para Gestión y Graduados.
2. Revisión institucional de los borradores en [documentacion/manuales/README.md](manuales/README.md) y aprobación progresiva de las 68 guías.
3. Alta de una segunda cuenta administrativa real y definición de la matriz de permisos editoriales en `assistant_studio`.
4. Validación controlada de GroqCloud (`openai/gpt-oss-120b` / `20b`) a través del endpoint operativo y aprobación de política de datos.
5. Planificación e implementación controlada del despliegue en VPS con base aislada de corpus, TLS y `CERTIFICATE_VERIFICATION_URL` institucional.
