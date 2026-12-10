# Skills e intenciones del asistente

Las Skills de Red Alumni AI son registros declarativos, versionados y deshabilitados en Fase 1. El servidor interpreta un conjunto fijo de reglas. El texto de comportamiento de una Skill orienta la respuesta dentro de los permisos ya resueltos por el servidor. Una Skill jamás concede permisos, carga código o decide a qué colección acceder.

## Contrato de la Skill

| Campo | Regla |
| --- | --- |
| `id`, `nombre`, `descripcion`, `version` | Identidad estable dentro del ámbito y versión semántica. |
| `intenciones`, `modulos` | Listas cerradas de intenciones y módulos registrados. |
| `acceso`, `permisos` | Deben ser coherentes con el archivo, la sesión, el ámbito y los permisos vigentes. Los requisitos de una tarea o ruta se revalidan aunque haya coincidido la Skill. |
| `comportamiento`, `guias`, `ejemplos` | Texto editorial, IDs de guías del mismo ámbito y ejemplos con evidencia. Un ejemplo se sirve como respuesta solo después de su aprobación, con fuente vigente y coincidiendo el contexto. `@aprendizaje` referencia el diseño interno para validar el ejemplo editorial de aprendizaje y queda fuera de las fuentes recuperables. |
| `navegacion`, `recorridos` | `ofrecer_enlace` a un ID del catálogo. Los recorridos deben existir y requerir permisos iguales o más estrictos que su Skill. El usuario decide si abre el enlace y cuándo empieza el recorrido. |
| `estado`, `aceptacion` | `deshabilitada` o `habilitada` tras revisión y pruebas. Los criterios cubren contenido respaldado, permiso, abstención y vigencia. |

La importación futura valida estructura, longitud, enumeraciones, referencias, permisos, versión y estado. Desconoce propiedades y tipos fuera del contrato y rechaza todo el paquete de ese ámbito si es inválido. Emite IDs de rutas y tours autorizados. Las rutas dinámicas necesitan un dato público validado en su contexto o un destino de lista estable. La entrada nunca aporta un selector DOM, una ruta a seguir, una consulta SQL ni un identificador de colección con autoridad.

La preferencia de tono admite `principiante` y `directo`, con `principiante` como valor inicial. Para principiantes, nombrar el menú, explicar términos y dividir pasos. Para personas con experiencia, condensar pasos y conservar las advertencias operativas. Una preferencia de estilo no altera requisitos, nombres de botones, fuentes, alcance o permisos. Las guías de tareas administrativas también admiten pasos numerados y un resultado visible.

## Clasificación y precedencia

1. Express resuelve sesión y rol. La entrada pública de Fase 0 da acceso al corpus público y, con sesión válida, puede consultar el corpus de graduados por su conexión propia. Gestión usa un punto de entrada con rol vigente y su catálogo administrativo. Las pistas del cliente solo ordenan las coincidencias dentro del ámbito permitido.
2. Valida tamaño y señales de datos privados. Normaliza mayúsculas, espacios, acentos y alias curados, como CV, currículum, QR, posgrados o Mi ficha. Conserva una versión de trabajo efímera para producir la respuesta. No se copian datos entre ámbitos.
3. Busca coincidencias de intención con catálogo y guías aprobadas. Por ejemplo, «dónde», «llévame» o «abrir» con un destino único sugieren navegación. «guíame», «paso a paso» o «cómo empiezo» pueden sugerir un tutorial. «falla», «no guarda» o un mensaje del formulario sugieren una consulta técnica. Una pregunta administrativa requiere autorización y puede pedir orientación, recorrido o diagnóstico en Gestión. Una petición de ejecutar cambios recibe orientación apropiada al ámbito o una respuesta de alcance.
4. Responde de forma determinista si hay un destino inequívoco, un recorrido aprobado o una respuesta curada con evidencia. Con dudas como «¿dónde se ven los certificados?», pregunta si se quiere verificar un documento o revisar un certificado adjunto disponible en una ficha. No ofrezcas opciones protegidas a quien no puede verlas.
5. Consulta el índice de texto en español para otras preguntas. Si las guías no respaldan una respuesta, ofrece una aclaración o una abstención. El modelo configurable es una opción futura solo para interpretar o redactar con citas validadas, previa autorización de datos, presupuesto y proveedor.

| Resultado | Tratamiento |
| --- | --- |
| Informativa | Texto corto con referencia de la guía. |
| Navegación | Enlace del catálogo con nombre de pantalla. |
| Tutorial | Pasos de la guía o una invitación a un recorrido autorizado. |
| Técnica | Síntoma, verificación y solución documentada. |
| Administrativa | Explicación y enlaces de Gestión con rol verificado. Una petición de modificación no se ejecuta. |
| Fuera del conocimiento o sin acceso | Abstención, aclaración segura o ruta pública pertinente, sin revelar existencia, contenido o metadatos de fuentes restringidas. |

Los accesos de evaluación son el ámbito efectivo de entrada. Los casos de denegación permanecen con el acceso desde el que se formulan. Para aceptar el motor, validar recuperación, fuentes, exactitud de enlaces y permisos de extremo a extremo.

[Catálogo público](../catalogos/publico.json) · [Catálogo de graduados](../catalogos/graduados.json) · [Catálogo de Gestión](../catalogos/admin.json) · [Banco de casos](../evaluacion/README.md)
