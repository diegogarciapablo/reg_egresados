# Recorridos interactivos sin modelo de IA

Cada recorrido describe la secuencia de ayuda sobre una pantalla existente. Funciona con el catálogo de rutas, la sesión y eventos de interfaz permitidos. La interacción sigue dependiendo del usuario. Los cuatro pilotos son definiciones deshabilitadas.

## Formato

| Campo | Significado |
| --- | --- |
| `id`, `titulo`, `modulo`, `version`, `estado` | Identidad, pantalla de referencia y estado editorial. |
| `acceso`, `permisos`, `inicio`, `rutaInicial` | Ámbito y requisitos. Inicio es un ID de catálogo y la ruta literal audita el enlace. |
| `guias`, `resultado`, `modo` | Tareas autorizadas, final observable y modalidad. `practica_sintetica` usa cuenta y datos de ensayo. `interactivo` guía la navegación y recuerda cuándo una acción depende del usuario. |
| `pasos[]` | Lista ordenada. Cada paso tiene ID, título, instrucciones, superficie, ID visual, referencia de código, posición, avance y alternativa si no se encuentra el elemento. |
| `elemento`, `anclaActual` | El primero identifica el futuro `data-tour-id`. El segundo es evidencia editorial del elemento observado, puede identificar un control actual o el panel en que aparece y se usa para comprobar el mapeo, fuera de la ejecución. |
| `avance` | `confirmacion_usuario`, `panel_visible` o `estado_validado`. Los dos últimos requieren una clave resuelta por el registro de estados del cliente. Nunca se evalúan condiciones de texto libre. |
| `siFalta`, `posicion` | Pasar a explicación textual o cerrar si el paso requiere una acción sensible. Posiciones permitidas superior, inferior, izquierda y derecha. En móvil puede reubicarse a un panel pequeño. |

## Integración prevista por pantalla

- **Mi ficha.** El HTML tiene IDs estables para Nombre, foto, guardado de cada bloque y revisión. Los bloques se ocultan y muestran con el asistente de pasos existente. Vincular la guía al panel visible, evitar doble control del foco y dejar que el usuario confirme el guardado.
- **Banner Studio.** El Panel de Gestión hospeda el editor en un iframe con vista previa adicional. Apuntar al documento del editor, nunca al iframe de vista previa. El atributo futuro va en el control interactivo real. Para comunicar estados al padre, validar origen, ventana, instancia de recorrido y un tipo de evento permitido. No transmitir imágenes, textos de banner ni datos de formulario.
- **Certificate Studio.** Las pestañas usan IDs generados a partir del módulo y los paneles se montan con JavaScript. Reservar los atributos para cada superficie concreta, porque un selector como `[data-next]` puede reaparecer. Una clave de estado solo indica que la vista o validación existe. La reanudación debe revalidar rol y paso, y no lee los valores del XLSX ni los campos del certificado.
- **Anclas ausentes.** Esperar brevemente el renderizado del panel autorizado, una única vez y con tiempo acotado. Si el control falta, ofrecer la instrucción textual y la guía. Si se trata de un guardado o de un paso donde una alternativa sería engañosa, cerrar el recorrido sin actuar.

## Accesibilidad y control

El usuario puede omitir, pausar o cerrar. Escape cierra la ayuda activa y el foco vuelve a un control visible. Mantener los atajos de los editores y anunciar avance en una región de estado. Evitar cubrir encabezados, validaciones, confirmaciones o controles al cambiar tamaños. Durante cambios de modo inmersivo, reubicar o suspender la ayuda. Usar mensajes de estado efímeros con ID de paso, sin datos de formularios. Los atributos no cambian la autorización y se deben probar en escritorio, móvil y con el modo inmersivo abierto.

En los pilotos de administración el motor nunca pulsa botones, envía formularios, guarda, publica ni emite. El recorrido de Excel describe la revisión y, en práctica autorizada, el operador puede registrar manualmente una demostración con datos ficticios. El recorrido no propone emitir certificados oficiales como acción de entrenamiento.

[Mi ficha](../../../frontend/dashboard.html) · [Banner Studio](../../../frontend/banner-studio/studio.html) · [Montaje del iframe](../../../frontend/js/admin.js) · [Pestañas de Certificate Studio](../../../frontend/certificate-studio/studio.js) · [Importación](../../../frontend/certificate-studio/import.js)
