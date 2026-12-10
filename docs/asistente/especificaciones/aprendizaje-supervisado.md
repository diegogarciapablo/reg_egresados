# Aprendizaje supervisado del conocimiento

El asistente mejora cuando un responsable encuentra una pregunta recurrente, verifica la función y argumenta una actualización del manual. Este flujo podrá funcionar con búsqueda local. Las conversaciones y el feedback son señales de evaluación. La fuente canónica es una guía revisada.

1. **Detectar.** Una respuesta sin evidencia, una abstención o una valoración negativa genera una señal técnica limitada por ámbito y módulo, con categoría de intención, código de error, versión del corpus e identificador opaco de evento.
2. **Minimizar.** Por defecto guardar solo la señal agregada. Si se aprueba recoger una frase desidentificada y breve, pedir consentimiento claro, aplicar detección y enmascaramiento antes de persistir y descartar si hay incertidumbre. Nunca guardar texto crudo, conversación, identificadores de perfil, correo, folio, QR, archivos o direcciones IP en este flujo. Los límites de frecuencia operan fuera del registro editorial.
3. **Clasificar.** El servidor asigna el ámbito autorizado. El revisor agrupa patrones y redacta una pregunta canónica sin reproducir texto de visitantes. Cualquier reclasificación es un nuevo caso de revisión autorizado, con evidencia pública independiente si se propone publicar en un ámbito más amplio.
4. **Redactar y revisar.** Un administrador designado propone una versión de la guía. Otro administrador responsable o el circuito formal que apruebe la institución valida hechos, botones, rutas, procedencia y tratamiento de datos. Si hay afirmaciones nuevas sobre un trámite universitario, se exige respaldo institucional vigente. Los roles funcionales de revisor y publicador son permisos futuros y no se deducen del menú actual.
5. **Publicar y reindexar.** El servicio de ingesta del ámbito publica solo material en estado `aprobada` de un manifiesto versionado. Valida hash y referencias y activa el nuevo conjunto de guías en una transacción. Si falla, sigue activa la revisión anterior.
6. **Evaluar.** Agrega al banco un caso sintético con expectativa, referencias y nivel. Repite casos del módulo y casos negativos de acceso e inyección. Comprueba evidencia, enlaces, abstención y cambio de ranking antes de considerar resuelta la laguna.
7. **Cerrar o revertir.** Vincula el caso a la guía y versión aprobadas. Desactiva el corpus nuevo si la validación produce una regresión y activa el último manifiesto aprobado bajo el mismo ámbito.

La cola propuesta retiene señales desidentificadas hasta 30 días como valor de diseño, sujeto a autorización institucional. Las guías, tests sintéticos y decisiones editoriales pueden mantenerse por versión. El autor de una pregunta no puede modificar instrucciones del sistema. Todo texto de visitantes se trata como entrada no confiable y nunca se incorpora por acumulación automática.

[Plantilla](../plantillas/guia.md) · [Assistant Studio](assistant-studio.md) · [Seguridad de PostgreSQL](seguridad-postgresql.md)
