# Manual General de Usuarios — Red Alumni UAJMS

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

## 1. Propósito y disponibilidad por entorno

Este manual consolida los **30 procedimientos** orientados a visitantes públicos (`14` guías) y graduados registrados (`16` guías) de la plataforma Red Alumni de la Carrera de Ingeniería Informática (UAJMS, Sede Yacuiba). No incluye procedimientos administrativos ni información restringida.

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

### Recorridos interactivos disponibles para usuarios

| Recorrido | Ámbito | Ruta | Integración original (`8081`) | Laboratorio Farol (`8091`/`8092`) |
| --- | --- | --- | --- | --- |
| Buscar graduados en el Directorio (`tour-directorio`) | Público | `/directorio` | Habilitado | Habilitado |
| Verificar un certificado (`tour-verificacion`) | Público | `/verificar-certificado` | Habilitado | Habilitado |
| Exportar el CV en PDF (`tour-cv`) | Graduados | `/fichapersonal` | Habilitado (requiere sesión) | Habilitado |
| Conocer el formulario de registro (`tour-registro`) | Público | `/registro.html` | Pendiente de aprobación | Habilitado |
| Completar Mi ficha (`tour-ficha`) | Graduados | `/fichapersonal` | Pendiente de aprobación | Habilitado |
| Añadir experiencia laboral (`tour-experiencia`) | Graduados | `/fichapersonal` | Pendiente de aprobación | Habilitado |
| Añadir formación académica (`tour-formacion`) | Graduados | `/fichapersonal` | Pendiente de aprobación | Habilitado |

## 2. Capturas de referencia (entorno de laboratorio Farol)

![Captura de laboratorio (Farol): burbuja de orientación pública en escritorio 1366 × 768 con fuentes y valoración.](../../documentacion/capturas/red-alumni-ai-fases-4-5/publico-1366.png)

*Captura de laboratorio (Farol): burbuja de orientación pública en escritorio 1366 × 768 con fuentes y valoración.*

![Captura de laboratorio (Farol): recorrido interactivo del Directorio en móvil 320 × 568.](../../documentacion/capturas/red-alumni-ai-fases-6-7-8/recorrido-directorio-320.png)

*Captura de laboratorio (Farol): recorrido interactivo del Directorio en móvil 320 × 568.*

![Captura de laboratorio (Farol): asistencia en Mi Ficha Profesional en móvil 390 × 844 con cuenta ficticia.](../../documentacion/capturas/red-alumni-ai-fases-4-5/graduado-390.png)

*Captura de laboratorio (Farol): asistencia en Mi Ficha Profesional en móvil 390 × 844 con cuenta ficticia.*


## 3. Guías para visitantes públicos

### Módulo: Portada institucional

### Orientarse desde la portada (`pub-portada`)

- **Ámbito**: publico · **Módulo**: `portada` · **Ruta**: `/` · **Estado editorial**: `pendiente_aprobacion`

La portada reúne los banners vigentes y los accesos principales de Red Alumni.

#### Requisitos previos

Abrir la página principal.

#### Procedimiento

1. Abre la portada y usa el menú superior.
2. Selecciona **Directorio**, **Posgrados**, **Comunidad** o **Certificados** según tu objetivo.
3. Para volver, usa el logotipo institucional que enlaza a la portada.

#### Campos obligatorios

Ninguno.

#### Validaciones

Los banners y sus botones dependen de la configuración publicada. El destino **Bolsa de trabajo** figura como **Próximamente** en Banner Studio. Usa el menú principal para abrir un apartado disponible.

#### Resultado esperado

Se abre el apartado elegido desde la navegación.

#### Errores frecuentes y solución

Si el menú no está desplegado en móvil, abre la navegación principal. PENDIENTE DE CONFIRMACIÓN para el destino institucional actual del acceso separado `portal-alumni.html`.

#### Guías relacionadas

- `pub-directorio`
- `pub-posgrados`
- `pub-verificar-certificado`

---

### Módulo: Acceso, registro y seguridad de cuenta

### Crear una cuenta de graduado (`pub-registro`)

- **Ámbito**: publico · **Módulo**: `cuenta` · **Ruta**: `/registro.html` · **Estado editorial**: `pendiente_aprobacion`

El registro crea una cuenta de graduado y una ficha inicialmente privada.

#### Requisitos previos

Tener acceso al correo que se usará para la cuenta y leer los términos.

#### Procedimiento

1. Entra por **Crear cuenta** o abre la ruta de registro.
2. Completa los datos por etapas con **Continuar →**. Usa **← Anterior** para corregir.
3. Marca la aceptación de **Términos y Condiciones de la Red Alumni** y elige **Crear mi cuenta**.

#### Campos obligatorios

**Nombres**, **Apellidos**, **Año de graduación**, **Correo electrónico**, **Contraseña** y aceptación de los términos en el formulario.

#### Validaciones

Año entero entre 1950 y 2100 en la API. Correo válido. Contraseña de 8 a 72 caracteres en la validación del servidor. Un correo registrado no puede duplicarse.

#### Resultado esperado

Se crea la cuenta y la ficha privada. La verificación de correo se gestiona desde Mi ficha si está pendiente.

#### Errores frecuentes y solución

Si el correo ya existe, recupera la contraseña desde el inicio de sesión. Corrige el campo señalado si el formulario no avanza.

#### Guías relacionadas

- `pub-iniciar-sesion`
- `pub-recuperar-cuenta`

---

### Entrar a Red Alumni (`pub-iniciar-sesion`)

- **Ámbito**: publico · **Módulo**: `cuenta` · **Ruta**: `/login.html` · **Estado editorial**: `pendiente_aprobacion`

El inicio de sesión abre el acceso al área de tu cuenta.

#### Requisitos previos

Tener una cuenta activa y el correo con que la registraste.

#### Procedimiento

1. Escribe el correo y la contraseña en el formulario.
2. Pulsa **Ingresar al sistema**.
3. Abre **Mi ficha** desde la barra superior.

#### Campos obligatorios

**Correo electrónico** y **Contraseña**.

#### Validaciones

Usa una dirección válida. El servidor comprueba las credenciales y el estado activo.

#### Resultado esperado

La navegación de sesión muestra **Mi ficha**, **Cartas de presentación**, la campana y **Cerrar sesión**. **Gestión** se muestra según el rol.

#### Errores frecuentes y solución

Si no recuerdas la contraseña, usa **¿Olvidaste tu contraseña?**. Si ya recuerdas la contraseña pero la cuenta no permite el ingreso, el motivo administrativo concreto está PENDIENTE DE CONFIRMACIÓN.

#### Guías relacionadas

- `pub-registro`
- `pub-recuperar-cuenta`

---

### Recuperar una contraseña olvidada (`pub-recuperar-cuenta`)

- **Ámbito**: publico · **Módulo**: `cuenta` · **Ruta**: `/recuperar-password.html` · **Estado editorial**: `pendiente_aprobacion`

El formulario solicita un enlace para elegir otra contraseña.

#### Requisitos previos

Poder revisar el buzón del correo asociado a tu cuenta.

#### Procedimiento

1. En **¿Olvidaste tu contraseña?**, introduce el correo y pulsa **Enviar enlace de recuperación**.
2. Abre el enlace recibido, escribe la nueva contraseña dos veces y pulsa **Guardar nueva contraseña**.
3. Usa **← Ir al inicio de sesión**.

#### Campos obligatorios

Correo electrónico. En la pantalla del enlace, **Nueva contraseña** y **Confirmar nueva contraseña**.

#### Validaciones

El correo debe tener formato válido. Las contraseñas deben coincidir y tener de 8 a 72 caracteres. El enlace debe estar vigente.

#### Resultado esperado

Si corresponde, llega un mensaje de recuperación. Después de guardar la nueva contraseña, puedes iniciar sesión con ella.

#### Errores frecuentes y solución

Si el enlace está vencido o fue utilizado, solicita uno nuevo. La confirmación genérica de envío no permite deducir si existe una cuenta.

#### Guías relacionadas

- `pub-iniciar-sesion`
- `err-publico-acceso`

---

### Resolver un problema de acceso o recuperación (`err-publico-acceso`)

- **Ámbito**: publico · **Módulo**: `cuenta` · **Ruta**: `/login.html` · **Estado editorial**: `pendiente_aprobacion`

Comprueba en qué etapa falla el acceso antes de pedir un enlace nuevo.

#### Requisitos previos

Conocer el correo que intentas usar.

#### Procedimiento

1. Revisa el correo escrito y vuelve a intentar con **Ingresar al sistema**.
2. Si olvidaste la contraseña, pulsa **¿Olvidaste tu contraseña?** y después **Enviar enlace de recuperación**.
3. Si recibes un aviso de enlace inválido, genera otro desde el formulario de recuperación.

#### Campos obligatorios

Correo y contraseña para entrar. Solo correo para solicitar recuperación.

#### Validaciones

El formulario valida el correo y el servidor comprueba cuenta y credenciales. La respuesta de recuperación evita confirmar si el correo está registrado.

#### Resultado esperado

Se recupera el acceso si el servicio entrega un enlace utilizable o se identifica el campo que falta.

#### Errores frecuentes y solución

Si no llega el correo, revisa spam y que el correo escrito sea correcto. PENDIENTE DE CONFIRMACIÓN para un canal institucional de soporte.

#### Guías relacionadas

- `pub-iniciar-sesion`
- `pub-recuperar-cuenta`

---

### Módulo: Directorio de graduados y perfiles públicos

### Buscar un perfil en el directorio (`pub-directorio`)

- **Ámbito**: publico · **Módulo**: `directorio` · **Ruta**: `/directorio` · **Estado editorial**: `pendiente_aprobacion`

El directorio permite encontrar fichas que se muestran públicamente.

#### Requisitos previos

Ninguno.

#### Procedimiento

1. Abre **Directorio**.
2. Usa **Buscar por texto**, **Habilidades / Tecnologías (0/3)** o los campos **Año desde** y **Año hasta**.
3. Pulsa **Buscar** cuando corresponda y selecciona una ficha de los resultados.

#### Campos obligatorios

Ninguno para buscar. Puedes combinar texto, habilidades y años.

#### Validaciones

La interfaz admite hasta tres tecnologías. El año inicial debe ser menor o igual al final. Solo se listan fichas públicas según la consulta del directorio.

#### Resultado esperado

Aparece un listado paginado de coincidencias que permite abrir una ficha.

#### Errores frecuentes y solución

Si no hay resultados, quita un filtro o amplía el rango. Si alguien usa una ficha privada o visible solo por enlace, su ausencia del listado es esperable.

#### Guías relacionadas

- `pub-perfil`
- `pub-portada`

---

### Consultar una ficha y dejar una recomendación (`pub-perfil`)

- **Ámbito**: publico · **Módulo**: `directorio` · **Ruta**: `/directorio` · **Estado editorial**: `pendiente_aprobacion`

Una ficha disponible muestra los apartados que la persona ha incorporado y puede recibir comentarios.

#### Requisitos previos

Localizar una ficha en el Directorio o contar con un enlace válido.

#### Procedimiento

1. Abre la ficha para consultar experiencia, formación, habilidades y enlaces disponibles.
2. Si quieres un CV, elige **Descargar CV en PDF** y usa **Imprimir / Guardar en PDF** en la vista previa.
3. Para recomendar, abre **Dejar un Comentario**, completa el formulario y elige **Enviar comentario**.

#### Campos obligatorios

Para un comentario se requieren nombre del autor y mensaje. El cargo es opcional.

#### Validaciones

El nombre admite hasta 150 caracteres y el mensaje hasta 1.500. Una ficha privada solo está disponible a su titular o a un administrador. Las recomendaciones pasan por moderación.

#### Resultado esperado

Puedes leer la ficha, usar **Descargar CV en PDF** o enviar un comentario que queda pendiente de revisión.

#### Errores frecuentes y solución

Si la ficha no aparece, verifica el enlace o vuelve al Directorio. Que un comentario no se vea de inmediato puede indicar que está pendiente.

#### Guías relacionadas

- `pub-directorio`
- `pub-verificar-certificado`

---

### Módulo: Comunidad Alumni (Propuestas, Foro y Buzón)

### Consultar propuestas de Comunidad (`pub-propuestas`)

- **Ámbito**: publico · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=propuestas` · **Estado editorial**: `pendiente_aprobacion`

La pestaña permite leer iniciativas comunitarias, su estado y el apoyo visible.

#### Requisitos previos

Ninguno para leer.

#### Procedimiento

1. En **Comunidad**, abre **Propuestas y mejoras**.
2. Lee las tarjetas de **Iniciativas Comunitarias** y comprueba el estado que acompaña a cada una.

#### Campos obligatorios

Ninguno.

#### Validaciones

La votación exige iniciar sesión y cumplir las condiciones de participación. El estado y la posibilidad de apoyo pueden variar.

#### Resultado esperado

Se muestra la información publicada de las iniciativas.

#### Errores frecuentes y solución

Si el módulo no carga, vuelve a abrir **Propuestas y mejoras**. Si la duda es sobre una iniciativa concreta, consulta su tarjeta vigente.

#### Guías relacionadas

- `pub-foro`
- `pub-buzon`
- `pub-radiografia`

---

### Leer una consulta del foro técnico (`pub-foro`)

- **Ámbito**: publico · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=ayuda` · **Estado editorial**: `pendiente_aprobacion`

El foro permite consultar preguntas, respuestas y soluciones destacadas.

#### Requisitos previos

Ninguno para leer.

#### Procedimiento

1. Abre **Foro de ayuda técnica** y elige una consulta.
2. Lee las **Respuestas de graduados** y comprueba si existe una solución destacada.
3. Vuelve con **Volver a consultas**.

#### Campos obligatorios

Ninguno.

#### Validaciones

Se muestran los hilos disponibles en la plataforma. Publicar o responder requiere sesión.

#### Resultado esperado

El hilo muestra las respuestas y resalta la solución marcada cuando existe.

#### Errores frecuentes y solución

Un hilo ausente puede haberse consultado con un enlace incompleto. Vuelve a la lista e identifica la pregunta por su título.

#### Guías relacionadas

- `pub-propuestas`
- `pub-radiografia`

---

### Enviar una sugerencia desde el Buzón (`pub-buzon`)

- **Ámbito**: publico · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=buzon` · **Estado editorial**: `pendiente_aprobacion`

El buzón recibe aportes sobre la carrera y muestra el Pulso de la Carrera.

#### Requisitos previos

Iniciar sesión si quieres pedir una respuesta oficial vinculada a tu cuenta.

#### Procedimiento

1. Abre **Buzón de sugerencias y pulso de la carrera**. Lee el **Pulso de la Carrera**.
2. Completa las calificaciones si quieres y elige **Continuar a opinión**.
3. Selecciona la categoría, escribe los dos aportes y define la modalidad de contacto. Pulsa **Enviar al Buzón**.

#### Campos obligatorios

**¿Qué mantendrías de la carrera?** y **¿Qué propones cambiar o mejorar?**. La calificación por aspecto es opcional.

#### Validaciones

La modalidad anónima no vincula la identidad o correo al mensaje. La respuesta oficial requiere sesión. El límite actual es dos envíos por IP en 24 horas.

#### Resultado esperado

El sistema confirma la recepción. Cualquier publicación posterior sigue el proceso de Gestión.

#### Errores frecuentes y solución

Si se alcanzó el límite, espera a que pase la ventana. Evita incluir datos de terceros en los campos de opinión.

#### Guías relacionadas

- `pub-propuestas`
- `pub-iniciar-sesion`

---

### Módulo: Radiografía Laboral

### Consultar la Radiografía Laboral (`pub-radiografia`)

- **Ámbito**: publico · **Módulo**: `radiografia` · **Ruta**: `/comunidad?tab=radiografia` · **Estado editorial**: `pendiente_aprobacion`

La Radiografía muestra indicadores agregados de inserción profesional.

#### Requisitos previos

Ninguno.

#### Procedimiento

1. Abre **Comunidad** y selecciona **Radiografía laboral**.
2. Consulta el resumen disponible, con áreas, primer empleo y otros indicadores que aparezcan según la muestra.

#### Campos obligatorios

Ninguno.

#### Validaciones

La pantalla puede reservar resultados por falta de muestra suficiente. El repositorio usa un mínimo de cinco perfiles para habilitar el resultado agregado.

#### Resultado esperado

Se muestran los indicadores disponibles y su mensaje de estado actual.

#### Errores frecuentes y solución

Si la muestra es insuficiente, utiliza el estado que indica la pantalla. Las cifras cambian y no se usan como hechos permanentes del manual.

#### Guías relacionadas

- `pub-propuestas`
- `pub-portada`

---

### Módulo: Programas de Posgrado

### Buscar un posgrado y abrir su ficha (`pub-posgrados`)

- **Ámbito**: publico · **Módulo**: `posgrados` · **Ruta**: `/posgrados` · **Estado editorial**: `pendiente_aprobacion`

El catálogo muestra programas publicados y permite abrir su información.

#### Requisitos previos

Ninguno para consultar.

#### Procedimiento

1. Usa **Buscar programa**, **Tipo de programa**, **Estado** o **Área o Tecnología**.
2. Abre la tarjeta del programa y revisa el detalle, la galería y los enlaces disponibles.
3. Si aparecen, usa **Pre-registro en Línea** o **Descargar Brochure PDF**. El pre-registro puede llevar a otro sitio.

#### Campos obligatorios

Ninguno para buscar.

#### Validaciones

Los enlaces de contacto y pre-registro solo aparecen cuando el programa los tiene configurados. La disponibilidad se comprueba en el detalle vigente.

#### Resultado esperado

El detalle muestra la información y los enlaces publicados para el programa.

#### Errores frecuentes y solución

Si no hay coincidencias, amplía los filtros. PENDIENTE DE CONFIRMACIÓN para requisitos o plazos de inscripción que no figuren en la ficha oficial.

#### Guías relacionadas

- `pub-portada`
- `pub-directorio`

---

### Módulo: Verificación pública de certificados

### Verificar un certificado por QR o código (`pub-verificar-certificado`)

- **Ámbito**: publico · **Módulo**: `verificacion` · **Ruta**: `/verificar-certificado` · **Estado editorial**: `pendiente_aprobacion`

La pantalla pública comprueba certificados emitidos por Certificate Studio con un código de verificación.

#### Requisitos previos

Tener el QR del certificado o su código público UAJ.

#### Procedimiento

1. Abre el QR con la cámara y confirma que te lleva al sitio institucional. Para la consulta manual, abre **Verificación pública de certificados**.
2. Escribe el código en **Código de verificación UAJ** y pulsa **Verificar código**.
3. Lee el estado de la pantalla y contrástalo con el documento que recibiste.

#### Campos obligatorios

**Código de verificación UAJ** si lo ingresas a mano.

#### Validaciones

El verificador normaliza el código y comprueba su formato. El folio y el archivo de formación adjunto a una ficha cumplen otras funciones.

#### Resultado esperado

La pantalla indica si el código corresponde a un certificado válido, revocado, de demostración o no encontrado. También distingue formato inválido y error técnico.

#### Errores frecuentes y solución

Si falta el código UAJ, consulta al emisor. Si hay error técnico vuelve a intentar más tarde. Comparte el código solo con quien deba verificar el certificado.

#### Guías relacionadas

- `pub-perfil`
- `err-publico-verificacion`

---

### Distinguir un código inválido de un certificado revocado (`err-publico-verificacion`)

- **Ámbito**: publico · **Módulo**: `verificacion` · **Ruta**: `/verificar-certificado` · **Estado editorial**: `pendiente_aprobacion`

El significado del mensaje del verificador depende de la etapa que logró completar.

#### Requisitos previos

Disponer del certificado o de su QR para cotejarlo.

#### Procedimiento

1. Abre **Verificación pública de certificados** y pulsa **Verificar código** con el código del documento.
2. Lee la etiqueta de estado antes de cambiar el código o solicitar ayuda.

#### Campos obligatorios

Código público UAJ si no usas el QR.

#### Validaciones

El folio no se admite como código UAJ. Una demostración carece de validez oficial.

#### Resultado esperado

El mensaje distingue formato inválido, no encontrado, revocado, demostración y error temporal.

#### Errores frecuentes y solución

Un resultado revocado indica que el certificado registrado perdió vigencia. Si el problema es de formato, toma el código UAJ del documento o escanea su QR.

#### Guías relacionadas

- `pub-verificar-certificado`

---

## 4. Guías para graduados autenticados

### Módulo: Acceso, registro y seguridad de cuenta

### Verificar el correo de la cuenta (`grad-confirmar-correo`)

- **Ámbito**: graduados · **Módulo**: `cuenta` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

La verificación confirma el acceso al correo de tu cuenta.

#### Requisitos previos

Sesión activa y acceso a ese buzón.

#### Procedimiento

1. En **Mi ficha**, pulsa **Verificar correo**.
2. Abre el enlace del mensaje recibido y comprueba el resultado de la pantalla.
3. Vuelve con **Ir a Mi Ficha** y confirma la insignia.

#### Campos obligatorios

Ninguno en Mi ficha. El enlace del mensaje debe estar vigente.

#### Validaciones

El servidor verifica el enlace y aplica la confirmación a la cuenta asociada.

#### Resultado esperado

Mi ficha muestra **Correo verificado**.

#### Errores frecuentes y solución

Si el enlace está caducado, usa **Solicitar nuevo enlace en Mi Ficha**. Tras un primer intento, la acción de la ficha puede mostrarse como **Reenviar verificación**.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-participar`

---

### Cambiar contraseña y cerrar sesión (`grad-contrasena`)

- **Ámbito**: graduados · **Módulo**: `cuenta` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

Puedes mantener tu contraseña actualizada y cerrar la sesión en un dispositivo compartido.

#### Requisitos previos

Sesión activa y conocimiento de la contraseña actual para cambiarla.

#### Procedimiento

1. Abre **Mi ficha** y pulsa **Cambiar contraseña**.
2. Rellena el cuadro y pulsa **Actualizar contraseña**.
3. Al terminar, usa **Cerrar sesión** en la navegación si necesitas salir.

#### Campos obligatorios

**Contraseña actual**, **Nueva contraseña (mínimo 8 caracteres)** y **Confirmar nueva contraseña**.

#### Validaciones

La nueva contraseña debe coincidir con su confirmación y tener 8 a 72 caracteres.

#### Resultado esperado

El sistema confirma el cambio. **Cerrar sesión** finaliza el acceso de ese navegador.

#### Errores frecuentes y solución

Si no recuerdas la contraseña actual, usa el flujo de recuperación. Si el cuadro queda abierto, **Cancelar** vuelve a la ficha.

#### Guías relacionadas

- `grad-confirmar-correo`
- `grad-notificaciones`

---

### Módulo: Mi Ficha Profesional

### Completar los datos generales de Mi ficha (`grad-editar-ficha`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

La primera sección reúne identidad, presentación y formas de contacto.

#### Requisitos previos

Sesión activa con una ficha de graduado.

#### Procedimiento

1. En **Mi ficha**, abre **Información General, Fotografía, Contacto y Redes**.
2. Rellena los campos y, si corresponde, usa **+ Agregar red profesional** para incluir enlaces.
3. Pulsa **Guardar información general**. Si quieres seguir por las demás secciones, usa **Continuar →**.

#### Campos obligatorios

En la interfaz se marcan **Nombres**, **Apellidos**, **Año de graduación** y **Correo personal / profesional**. El mes tiene efectos en Comunidad y Radiografía.

#### Validaciones

El año debe ser entero de 1950 a 2100. Usa correos válidos y enlaces web. El resumen admite 1.000 caracteres y se pueden guardar hasta 15 enlaces profesionales.

#### Resultado esperado

La ficha conserva los datos guardados y se puede consultar con **Previsualizar ficha**.

#### Errores frecuentes y solución

Corrige el campo señalado por el aviso. Completa el mes y el resumen si la instalación te indica que faltan para participar.

#### Guías relacionadas

- `grad-foto`
- `grad-habilidades`
- `grad-publicar-ficha`
- `grad-cv`

---

### Subir y encuadrar la foto de perfil (`grad-foto`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

La foto guardada se usa en la ficha y puede ser un requisito de participación comunitaria.

#### Requisitos previos

Tener una imagen propia y permiso para usarla.

#### Procedimiento

1. En **Mi ficha**, pulsa **Subir foto**. Usa **Encuadrar foto** si ya tienes una.
2. Ajusta el encuadre y el **Zoom**. Pulsa **Guardar foto**.
3. Comprueba la miniatura antes de seguir a otra sección.

#### Campos obligatorios

Archivo de imagen al subir una foto.

#### Validaciones

JPEG, PNG o WebP de hasta 5 MB y con contenido de imagen válido según la subida de ficha.

#### Resultado esperado

La ficha muestra la foto recortada. **Quitar foto** permite retirarla.

#### Errores frecuentes y solución

Si no se carga, verifica el tipo y tamaño. Si queda descentrada, vuelve a **Encuadrar foto** y usa **Centrar**.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-participar`

---

### Guardar habilidades e idiomas en Mi ficha (`grad-habilidades`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

La ficha registra habilidades técnicas y personales y permite agregar niveles de idioma.

#### Requisitos previos

Sesión activa con ficha.

#### Procedimiento

1. En **Habilidades Técnicas y Personales**, selecciona lo que corresponda y pulsa **Guardar habilidades técnicas** o **Guardar habilidades personales** según el grupo.
2. En **Idiomas**, pulsa **+ Agregar idioma** y elige su nivel.
3. Pulsa **Guardar idiomas**.

#### Campos obligatorios

Cada idioma agregado requiere elegir idioma y nivel. Las selecciones técnicas y personales pueden quedar vacías.

#### Validaciones

La API admite hasta 100 selecciones por catálogo y 10 idiomas. Los niveles definidos son nativo, básico, intermedio y avanzado.

#### Resultado esperado

La ficha guarda cada apartado por separado.

#### Errores frecuentes y solución

Si un idioma no se guarda, revisa que la fila tenga idioma y nivel. Las entradas disponibles salen de los catálogos.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-participar`
- `grad-cv`

---

### Registrar experiencias laborales y académicas (`grad-experiencias`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

Mi ficha organiza experiencias laborales, académicas y de pre-graduación.

#### Requisitos previos

Conocer el puesto o actividad y la organización de cada experiencia.

#### Procedimiento

1. Abre **Experiencia Laboral, Académica y Pre-graduación**.
2. Según el tipo, pulsa **+ Agregar laboral**, **+ Agregar académica** o **+ Agregar pre-graduación**.
3. Completa los datos de cada fila y pulsa **Guardar experiencias**.

#### Campos obligatorios

Puesto y organización en cada experiencia que se guarde.

#### Validaciones

Hasta 20 experiencias entre categorías. El fin no puede ser anterior al inicio. Completa la relación con TI y, si aplica, el motivo que pide el formulario.

#### Resultado esperado

Las filas quedan guardadas en su pestaña y pueden usarse en el CV.

#### Errores frecuentes y solución

Si el aviso señala una fila o una fecha, corrige esa entrada antes de volver a **Guardar experiencias**.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-formacion`
- `grad-cv`

---

### Añadir proyectos a Mi ficha (`grad-proyectos`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

La ficha permite registrar proyectos realizados y sus enlaces.

#### Requisitos previos

Tener el título de cada proyecto que vas a describir.

#### Procedimiento

1. Abre **Proyectos Realizados** y pulsa **+ Agregar proyecto**.
2. Escribe **Título** y opcionalmente completa descripción y enlaces.
3. Pulsa **Guardar proyectos**.

#### Campos obligatorios

**Título** por cada proyecto.

#### Validaciones

Título de hasta 150 caracteres y descripción de hasta 2.000. El enlace del proyecto o repositorio debe ser web válido si se completa. Máximo de 20 proyectos.

#### Resultado esperado

Los proyectos se guardan en tu ficha.

#### Errores frecuentes y solución

Si falla una fila, revisa el título y el URL que indique el aviso. Quita una fila agregada por error antes de guardar.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-cv`

---

### Registrar formación y adjuntar un certificado (`grad-formacion`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

El apartado registra títulos, grados y cursos en la ficha. El archivo adjunto sirve como respaldo de la formación.

#### Requisitos previos

Tener la información de tu formación y, si quieres adjuntarla, una copia permitida.

#### Procedimiento

1. Ve a **Formación Académica y Certificaciones** y pulsa **+ Agregar formación**.
2. Completa el título y el tipo de formación. Agrega institución, fecha o respaldo cuando corresponda.
3. Pulsa **Guardar formación académica**.

#### Campos obligatorios

**Título, Grado o Certificado** por fila.

#### Validaciones

Hasta 30 registros. El título admite hasta 150 caracteres. El adjunto puede ser PDF, JPEG, PNG o WebP de hasta 10 MB. La fecha y los enlaces se validan cuando se informan.

#### Resultado esperado

La formación aparece en la ficha con su archivo o enlace cuando corresponde.

#### Errores frecuentes y solución

Si la subida es rechazada, revisa formato y tamaño. Para verificar un certificado emitido con QR, usa el enlace del documento o el verificador desde la navegación principal.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-cv`
- `err-grad-ficha`

---

### Guardar la ficha y solicitar revisión (`grad-publicar-ficha`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

Puedes guardar tu ficha como privada o solicitar que Gestión la revise para publicar.

#### Requisitos previos

Sesión activa. Conviene terminar las secciones que quieres mostrar y previsualizarlas.

#### Procedimiento

1. Pulsa **Ir a revisión** o avanza con **Continuar →** hasta el guardado final.
2. Pulsa **Guardar todas las modificaciones de la ficha**.
3. Elige **Guardar y mantener la ficha como privada** o **Guardar y solicitar revisión para publicar tu ficha**. Revisa la confirmación.

#### Campos obligatorios

Los datos obligatorios de las secciones que guardas.

#### Validaciones

El sistema valida los cambios de la ficha y registra el estado de moderación. Solicitar revisión deja la ficha pendiente, con visibilidad privada mientras se revisa.

#### Resultado esperado

La ficha queda guardada como privada o pasa a revisión. Los avisos de moderación orientan el siguiente paso.

#### Errores frecuentes y solución

Si recibes observaciones, abre **Mi ficha**, corrige lo indicado y solicita revisión de nuevo. PENDIENTE DE CONFIRMACIÓN para un plazo institucional de revisión.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-notificaciones`
- `err-grad-ficha`

---

### Corregir un campo que bloquea el guardado de Mi ficha (`err-grad-ficha`)

- **Ámbito**: graduados · **Módulo**: `ficha` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

El mensaje de guardado puede señalar el nombre del campo y el número de la fila.

#### Requisitos previos

Sesión activa y acceso a la ficha que estás editando.

#### Procedimiento

1. Lee el aviso de error y vuelve a la sección indicada.
2. Corrige la fila o retira una entrada incompleta que agregaste por error.
3. Usa el guardado de sección o **Guardar todas las modificaciones de la ficha**.

#### Campos obligatorios

Dependen de la sección. Una experiencia requiere puesto y organización y un proyecto o formación requiere título.

#### Validaciones

Revisa fechas de experiencia, tipos de archivos y enlaces. La primera validación fallida determina el mensaje visible.

#### Resultado esperado

Puedes volver a guardar después de corregir el campo y revisar si queda algún aviso.

#### Errores frecuentes y solución

Si el problema aparece al guardar todo, guarda la sección indicada por separado para ubicarlo. Conserva el texto del aviso sin incluir información personal cuando pidas ayuda.

#### Guías relacionadas

- `grad-experiencias`
- `grad-proyectos`
- `grad-formacion`
- `grad-publicar-ficha`

---

### Módulo: Exportación de CV en PDF

### Exportar Mi ficha como CV en PDF (`grad-cv`)

- **Ámbito**: graduados · **Módulo**: `cv` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

El sistema arma una vista imprimible con los datos de tu ficha.

#### Requisitos previos

Guardar primero las secciones que quieres incluir.

#### Procedimiento

1. Pulsa **Exportar CV (PDF)** en **Mi ficha**.
2. Revisa la **Vista Previa de Currículum Vitae**.
3. Pulsa **Imprimir / Guardar en PDF** y elige el destino para guardar como PDF.

#### Campos obligatorios

Ninguno adicional para exportar.

#### Validaciones

La vista se arma con los apartados de la ficha. Guardar el PDF depende del diálogo de impresión del navegador.

#### Resultado esperado

Descargas un PDF local si eliges el destino de PDF en el navegador.

#### Errores frecuentes y solución

Si el CV muestra datos anteriores, guarda los cambios de la ficha y abre de nuevo la vista previa.

#### Guías relacionadas

- `grad-editar-ficha`
- `grad-formacion`
- `grad-cartas`

---

### Módulo: Cartas de presentación

### Crear, editar e imprimir una carta de presentación (`grad-cartas`)

- **Ámbito**: graduados · **Módulo**: `cartas` · **Ruta**: `/cartas.html` · **Estado editorial**: `pendiente_aprobacion`

La carta sirve para preparar una postulación con los datos y habilidades que elijas.

#### Requisitos previos

Sesión activa. Tener los datos de la empresa y del puesto.

#### Procedimiento

1. Elige **Nueva carta**, o abre una de **Mis cartas guardadas** para editar.
2. Completa destinatario, remitente y contenido. Usa **Continuar →** o **Ir a guardar** y pulsa **Guardar carta**.
3. Elige **Imprimir / Guardar PDF**, revisa **Antes de imprimir** y pulsa **Continuar e imprimir**.

#### Campos obligatorios

**Nombre completo**, **Empresa destino** y **Puesto al que aplicas**.

#### Validaciones

Se pueden escoger hasta cinco habilidades destacadas en la interfaz. La API valida nombre, empresa, puesto, correo y fecha cuando corresponden.

#### Resultado esperado

La carta queda disponible en **Mis cartas guardadas**. Puedes revisar y guardar una copia en PDF con el diálogo de impresión.

#### Errores frecuentes y solución

Si no se guarda, revisa los campos marcados. Antes de imprimir, comprueba que la vista previa corresponde a la carta correcta.

#### Guías relacionadas

- `grad-cv`
- `grad-editar-ficha`

---

### Módulo: Comunidad Alumni (Propuestas, Foro y Buzón)

### Habilitar la participación y apoyar una propuesta (`grad-participar`)

- **Ámbito**: graduados · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=propuestas` · **Estado editorial**: `pendiente_aprobacion`

Las iniciativas permiten registrar apoyo cuando tu perfil cumple los requisitos.

#### Requisitos previos

Cuenta de graduado con correo verificado, foto, resumen, año y mes de graduación y una habilidad técnica o personal. Gestión dispone de la excepción que define el sistema.

#### Procedimiento

1. Abre **Propuestas y mejoras** y localiza la propuesta.
2. Pulsa **▲ Apoyar** si está disponible.
3. Comprueba la confirmación antes de cerrar la pantalla.

#### Campos obligatorios

No se llena otro formulario para apoyar.

#### Validaciones

El mismo usuario no puede repetir el apoyo de una propuesta dentro de la ventana semanal que aplica el sistema.

#### Resultado esperado

El botón cambia a **✓ Apoyaste** cuando se registra el apoyo.

#### Errores frecuentes y solución

Si no cumples la condición, el aviso indica qué falta. Usa **Completar mi perfil** y guarda antes de volver.

#### Guías relacionadas

- `grad-confirmar-correo`
- `grad-habilidades`
- `grad-publicar-consulta`

---

### Hacer una consulta técnica (`grad-publicar-consulta`)

- **Ámbito**: graduados · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=ayuda` · **Estado editorial**: `pendiente_aprobacion`

El foro publica preguntas técnicas para que otros graduados puedan responder.

#### Requisitos previos

Sesión activa. Formula una pregunta que pueda leerse públicamente.

#### Procedimiento

1. Abre **Foro de ayuda técnica** y selecciona **Nueva Consulta**.
2. Rellena el título, categoría y detalle. Selecciona tecnologías si ayudan a ubicar el tema.
3. Pulsa **Publicar Consulta**.

#### Campos obligatorios

**Título conciso de la consulta** y **Detalle de la consulta**.

#### Validaciones

Hasta tres tecnologías vinculadas según la interfaz. Usa una descripción que no revele datos privados ni secretos.

#### Resultado esperado

La consulta pasa al listado y puede recibir respuestas.

#### Errores frecuentes y solución

Si no se publica, comprueba la sesión y los campos obligatorios. Busca antes un hilo similar.

#### Guías relacionadas

- `grad-responder-consulta`
- `grad-participar`

---

### Responder una consulta y marcar su solución (`grad-responder-consulta`)

- **Ámbito**: graduados · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=ayuda` · **Estado editorial**: `pendiente_aprobacion`

Las respuestas se muestran en el hilo. Su autor puede marcar una respuesta como solución.

#### Requisitos previos

Sesión activa. Para marcar la solución, ser autor de la consulta.

#### Procedimiento

1. Abre una consulta y escribe en **Tu respuesta**.
2. Pulsa **Publicar Respuesta**.
3. En tu propia consulta, usa **✓ Marcar como solución útil** junto a la respuesta que corresponda.

#### Campos obligatorios

Texto de **Tu respuesta** para publicar.

#### Validaciones

La respuesta no puede quedar vacía. El servidor comprueba la propiedad del hilo antes de aceptar una solución.

#### Resultado esperado

La respuesta se publica. Si se marca una solución, se muestra destacada y se notifica según el flujo del foro.

#### Errores frecuentes y solución

Si no aparece **✓ Marcar como solución útil**, revisa si ese hilo es tuyo o si la respuesta ya está marcada.

#### Guías relacionadas

- `grad-publicar-consulta`
- `grad-notificaciones`

---

### Módulo: Notificaciones

### Leer notificaciones de tu cuenta (`grad-notificaciones`)

- **Ámbito**: graduados · **Módulo**: `notificaciones` · **Ruta**: `/fichapersonal` · **Estado editorial**: `pendiente_aprobacion`

La campana reúne avisos de tu cuenta, como cambios de moderación o participación en el foro.

#### Requisitos previos

Sesión activa.

#### Procedimiento

1. Abre la campana en la barra superior.
2. Selecciona un aviso para consultarlo o ir a su enlace cuando esté disponible.
3. Pulsa **Marcar todas como leídas** si quieres limpiar el contador de pendientes.

#### Campos obligatorios

Ninguno.

#### Validaciones

Solo se consultan las notificaciones de la sesión. Un destino puede pedir permisos adicionales.

#### Resultado esperado

Se muestra el contador de pendientes. El listado permite seguir los enlaces y actualizar el estado de lectura.

#### Errores frecuentes y solución

Si no ves la campana, confirma que tienes sesión y que la barra se cargó. Los mensajes de correo y la bandeja tienen flujos distintos.

#### Guías relacionadas

- `grad-publicar-ficha`
- `grad-responder-consulta`

---
