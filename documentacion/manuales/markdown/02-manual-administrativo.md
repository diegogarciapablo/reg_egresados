# Manual Administrativo — Panel de Gestión

> **BORRADOR PENDIENTE DE REVISIÓN INSTITUCIONAL — Generado desde las 68 guías base (estado: pendiente_aprobacion). No sustituye normativa oficial ni autoriza su despliegue en producción.**

## 1. Alcance administrativo y disponibilidad

Compila los **18 procedimientos** de administración general del Panel de Gestión (`/admin.html`): usuarios y roles, moderación y edición de perfiles, catálogos de tecnologías y habilidades personales, registros profesionales, comentarios, notificaciones, bitácora de auditoría, gestión de posgrados y moderación de Comunidad Alumni. Los módulos especializados cuentan con sus propios manuales: **Banner Studio**, **Certificate Studio Pro** y **Assistant Studio**.

| Entorno | Puerto / Ruta | Datos | Asistente AI | Assistant Studio |
| --- | --- | --- | --- | --- |
| Sistema original | `http://127.0.0.1:8080/` | Base original (`egresados_db`, 19 migraciones) | Deshabilitado (`404`) | No disponible |
| Integración original | `http://127.0.0.1:8081/` | Base original + corpus aislado solo lectura | Documental local (3 recorridos por defecto; 68 guías y 12 recorridos con `-EvaluacionLocal` opt-in) | Vista solo consulta (edición restringida a Farol) |
| Laboratorio Farol (simulado) | `http://127.0.0.1:8091/` | Base ficticia (`red_alumni_ai_ui`) + corpus y acciones (`020`–`028`) | Híbrido simulado con tareas de sesión y confirmaciones | Alumni Agent Studio con separación editorial |
| Laboratorio Farol (documental) | `http://127.0.0.1:8092/` | Base ficticia + corpus aislado | Documental puro (regresiones) | Disponible con separación editorial |
| Futuro despliegue en producción | Dominio institucional (no ejecutado) | Pendiente de aprobación institucional y permisos reales | Pendiente de validación y autorización | Pendiente de roles editoriales separados |

### Notas de seguridad administrativa

- En la integración original (`http://127.0.0.1:8081/admin.html`), la sesión y el rol se validan contra `/api/auth/me` del sistema original. Las cuentas ficticias de Farol no tienen acceso.
- El asistente documental local nunca ejecuta acciones destructivas, no modifica contraseñas ni sustituye confirmaciones humanas.
- Evitar introducir nombres reales, correos institucionales, folios o contraseñas dentro del chat del asistente.

## 2. Procedimientos de Gestión

### Módulo: Navegación en Panel de Gestión

### Entrar a Gestión y localizar un módulo (`adm-navegacion`)

- **Ámbito**: admin · **Módulo**: `gestion` · **Ruta**: `/admin.html?entity=graduates` · **Estado editorial**: `pendiente_aprobacion`

Gestión reúne tablas de administración, estudios y el acceso a Comunidad.

#### Requisitos previos

Sesión activa y rol de administrador.

#### Procedimiento

1. Abre **Gestión** en la barra superior. En móvil, despliega primero la navegación.
2. Elige una entrada, por ejemplo **Perfiles**. Usa el nombre completo para distinguir **Certificados (Certificate Studio)** de **Certificados**.
3. Para el buzón y las propuestas, usa **Buzón y Propuestas (Comunidad)**.

#### Campos obligatorios

Ninguno.

#### Validaciones

El servidor valida el rol en las rutas protegidas. Cargar una página estática no concede permisos.

#### Resultado esperado

Se abre el módulo seleccionado. **Créditos del proyecto** abre un cuadro desde el mismo menú.

#### Errores frecuentes y solución

Si no aparece **Gestión**, comprueba la sesión y el rol por el procedimiento institucional. PENDIENTE DE CONFIRMACIÓN para el canal de escalamiento.

#### Guías relacionadas

- `adm-usuarios`
- `adm-moderar-ficha`
- `adm-comunidad-triaje`

---

### Módulo: Gestión de usuarios y roles

### Cambiar el rol o el estado de un usuario (`adm-usuarios`)

- **Ámbito**: admin · **Módulo**: `usuarios` · **Ruta**: `/admin.html?entity=users` · **Estado editorial**: `pendiente_aprobacion`

La pestaña Usuarios y roles permite administrar una cuenta que ya existe.

#### Requisitos previos

Identificar la cuenta y tener autorización institucional para cambiar su acceso.

#### Procedimiento

1. En **Usuarios y roles**, localiza la cuenta con el filtro del panel.
2. Usa **Hacer admin** o **Pasar a estándar** según el caso. Para otros campos editables, pulsa **Editar** y **Guardar cambios**.
3. Para habilitar o deshabilitar, usa el control de estado de la fila y verifica el aviso.

#### Campos obligatorios

Al editar, **Correo** y **Rol** son los campos obligatorios que define la entidad.

#### Validaciones

Los roles admitidos son usuario estándar y administrador. El panel de Usuarios no ofrece alta de cuentas. El servidor impide quitarse el rol de administrador o deshabilitar la propia cuenta y mantiene al menos un administrador activo.

#### Resultado esperado

La tabla muestra el nuevo rol o estado. Una cuenta inactiva pierde acceso cuando el servidor vuelve a comprobarla.

#### Errores frecuentes y solución

Si el cambio se rechaza, revisa la sesión y el mensaje del panel. PENDIENTE DE CONFIRMACIÓN para la política institucional que autoriza asignar o retirar roles.

#### Guías relacionadas

- `adm-navegacion`
- `adm-auditoria`

---

### Módulo: Moderación y edición de perfiles

### Revisar y moderar una ficha profesional (`adm-moderar-ficha`)

- **Ámbito**: admin · **Módulo**: `perfiles` · **Ruta**: `/admin.html?entity=graduates` · **Estado editorial**: `pendiente_aprobacion`

La revisión editorial puede aprobar una ficha o devolverla con observaciones al graduado.

#### Requisitos previos

Tener rol de administrador y una ficha para revisar.

#### Procedimiento

1. En **Perfiles**, pulsa **Revisar Ficha** en la fila.
2. Revisa la información y usa **Enviar observación al graduado** si necesita correcciones.
3. Para aprobar, revisa **Publicar en el directorio público** o **Mantener como ficha privada** y pulsa **Guardar y Aprobar Ficha**.

#### Campos obligatorios

Texto de observación cuando se devuelve. En la aprobación, decidir el estado de visibilidad que corresponde.

#### Validaciones

La devolución exige observaciones. El servidor registra la decisión y aplica la visibilidad seleccionada.

#### Resultado esperado

La ficha queda aprobada o con observaciones. El flujo genera un aviso interno y, cuando procede, correo.

#### Errores frecuentes y solución

Si la ficha no corresponde, vuelve a **Perfiles**. Si se mantiene privada tras aprobarla, revisa el selector de publicación. PENDIENTE DE CONFIRMACIÓN para criterios editoriales institucionales no codificados.

#### Guías relacionadas

- `adm-perfiles-editar`
- `adm-notificaciones`
- `adm-auditoria`

---

### Editar datos de un perfil desde Gestión (`adm-perfiles-editar`)

- **Ámbito**: admin · **Módulo**: `perfiles` · **Ruta**: `/admin.html?entity=graduates` · **Estado editorial**: `pendiente_aprobacion`

La tabla permite corregir campos administrativos y gestionar la condición Docente.

#### Requisitos previos

Identificar el perfil con el registro autorizado.

#### Procedimiento

1. Ve a **Perfiles**, busca el registro y pulsa **Editar**.
2. Corrige los campos autorizados. Usa el control **Docente** de la fila cuando corresponda.
3. Pulsa **Guardar cambios** y revisa la confirmación.

#### Campos obligatorios

En el formulario de entidad, código, nombres, apellidos, año de egreso y visibilidad son obligatorios según el esquema.

#### Validaciones

Respeta longitudes y opciones del formulario. La visibilidad admite público, solo con enlace o privado. La vista de revisión conduce al flujo de moderación.

#### Resultado esperado

El panel refleja los datos guardados y la insignia Docente cuando procede.

#### Errores frecuentes y solución

Para aprobar o devolver una ficha, usa el flujo de revisión. Cambia la visibilidad solo con autorización y confirma el estado de la ficha.

#### Guías relacionadas

- `adm-moderar-ficha`
- `adm-usuarios`

---

### Módulo: Catálogos institucionales (Tecnologías y Habilidades)

### Mantener el catálogo de habilidades técnicas (`adm-tecnologias`)

- **Ámbito**: admin · **Módulo**: `catalogos` · **Ruta**: `/admin.html?entity=technologies` · **Estado editorial**: `pendiente_aprobacion`

El catálogo aporta opciones a fichas y filtros.

#### Requisitos previos

Conocer el nombre autorizado de la tecnología.

#### Procedimiento

1. Abre **Habilidades técnicas**. Usa **+ Agregar tecnologia** para una entrada nueva o **Editar** para una existente.
2. Completa el formulario y pulsa **Crear registro** o **Guardar cambios**.
3. Comprueba que queda en el estado previsto.

#### Campos obligatorios

**Nombre** e identificador **Slug** en el esquema. El servidor puede derivar el slug a partir del nombre al crear.

#### Validaciones

Nombre e identificador de hasta 80 caracteres. Si ya existe un identificador equivalente, revisa antes de crear otro.

#### Resultado esperado

La nueva opción o actualización se muestra en la tabla. El control de estado permite retirar o reactivar una opción.

#### Errores frecuentes y solución

Si una tecnología parece duplicada, busca la entrada existente. No se comprobó un editor administrativo de idiomas en esta navegación.

#### Guías relacionadas

- `adm-habilidades-personales`
- `adm-navegacion`

---

### Mantener el catálogo de habilidades personales (`adm-habilidades-personales`)

- **Ámbito**: admin · **Módulo**: `catalogos` · **Ruta**: `/admin.html?entity=soft_skills` · **Estado editorial**: `pendiente_aprobacion`

El catálogo de habilidades personales alimenta las opciones de Mi ficha.

#### Requisitos previos

Conocer el nombre autorizado de la habilidad.

#### Procedimiento

1. Abre **Habilidades Personales** y pulsa **+ Agregar habilidad personal** o **Editar**.
2. Completa los campos y pulsa **Crear registro** o **Guardar cambios**.
3. Revisa el estado de la fila.

#### Campos obligatorios

**Nombre** e identificador **Slug** en el esquema. El servidor puede derivar el slug a partir del nombre al crear.

#### Validaciones

Nombre e identificador de hasta 100 caracteres. Comprueba posibles duplicados antes de crearlos.

#### Resultado esperado

La habilidad aparece en la tabla. El estado determina si permanece habilitada como opción.

#### Errores frecuentes y solución

Si el nombre ya existe, usa **Editar** sobre la entrada correcta o revisa su estado.

#### Guías relacionadas

- `adm-tecnologias`
- `adm-navegacion`

---

### Módulo: Registros profesionales y adjuntos

### Revisar Proyectos en Gestión (`adm-proyectos`)

- **Ámbito**: admin · **Módulo**: `registros` · **Ruta**: `/admin.html?entity=projects` · **Estado editorial**: `pendiente_aprobacion`

La pantalla muestra los registros existentes vinculados a graduados.

#### Requisitos previos

Abrir **Gestión** y elegir **Proyectos**.

#### Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

#### Campos obligatorios

**Título** y **Orden**.

#### Validaciones

Título de hasta 150 caracteres, orden entero y URL web cuando corresponda.

#### Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

#### Errores frecuentes y solución

Si no encuentras el registro, ajusta el filtro. El alta se realiza desde Mi ficha.

#### Guías relacionadas

- `adm-experiencias`
- `adm-perfiles-editar`

---

### Revisar Experiencias en Gestión (`adm-experiencias`)

- **Ámbito**: admin · **Módulo**: `registros` · **Ruta**: `/admin.html?entity=experiences` · **Estado editorial**: `pendiente_aprobacion`

La pantalla muestra los registros existentes vinculados a graduados.

#### Requisitos previos

Abrir **Gestión** y elegir **Experiencias**.

#### Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

#### Campos obligatorios

**Puesto**, **Organización**, **Actual** y **Orden** según el esquema.

#### Validaciones

Puesto y organización de hasta 150 caracteres. Usa los formatos y opciones que indica el formulario.

#### Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

#### Errores frecuentes y solución

Si falta un registro, verifica el graduado y el filtro. El alta se realiza desde Mi ficha.

#### Guías relacionadas

- `adm-proyectos`
- `adm-perfiles-editar`

---

### Revisar Certificados en Gestión (`adm-adjuntos`)

- **Ámbito**: admin · **Módulo**: `registros` · **Ruta**: `/admin.html?entity=certificates` · **Estado editorial**: `pendiente_aprobacion`

La pantalla muestra los registros existentes vinculados a graduados.

#### Requisitos previos

Abrir **Gestión** y elegir **Certificados**.

#### Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

#### Campos obligatorios

**Título o Programa** y **Orden**.

#### Validaciones

Título de hasta 150 caracteres, orden entero y fecha o enlace cuando corresponda. El archivo acompaña una formación existente.

#### Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

#### Errores frecuentes y solución

Si estás buscando lotes, emisión, QR o revocación, abre **Certificados (Certificate Studio)**.

#### Guías relacionadas

- `adm-cert-historial`
- `adm-perfiles-editar`

---

### Revisar Cartas de presentación en Gestión (`adm-cartas`)

- **Ámbito**: admin · **Módulo**: `registros` · **Ruta**: `/admin.html?entity=cover_letters` · **Estado editorial**: `pendiente_aprobacion`

La pantalla muestra los registros existentes vinculados a graduados.

#### Requisitos previos

Abrir **Gestión** y elegir **Cartas de presentación**.

#### Procedimiento

1. Filtra la tabla por el dato permitido en la pantalla y localiza la fila correcta.
2. Pulsa **Editar**, revisa el formulario y corrige solo el dato que corresponde.
3. Pulsa **Guardar cambios** y verifica la fila actualizada.

#### Campos obligatorios

**Nombre completo**, **Empresa** y **Puesto**.

#### Validaciones

Nombre de hasta 200 caracteres y empresa y puesto de hasta 150. Respeta el formato de correo, fecha y textos de los campos que edites.

#### Resultado esperado

La edición aparece en la fila después de guardar o el panel indica el campo pendiente.

#### Errores frecuentes y solución

Si la carta no aparece, revisa el filtro. La creación de cartas corresponde al área de la cuenta.

#### Guías relacionadas

- `adm-navegacion`
- `adm-perfiles-editar`

---

### Módulo: Moderación de comentarios

### Moderar comentarios y recomendaciones (`adm-comentarios`)

- **Ámbito**: admin · **Módulo**: `comentarios` · **Ruta**: `/admin.html?entity=recommendations` · **Estado editorial**: `pendiente_aprobacion`

Las recomendaciones del perfil se revisan desde el listado de Comentarios.

#### Requisitos previos

Tener un comentario registrado y autorización para revisarlo.

#### Procedimiento

1. Abre **Comentarios** y localiza el registro.
2. Pulsa **Editar**, revisa el contenido y selecciona el estado previsto en el formulario.
3. Pulsa **Guardar cambios** y comprueba el estado resultante.

#### Campos obligatorios

Los campos marcados del formulario incluyen **Autor** y **Mensaje** cuando se edita.

#### Validaciones

El estado de moderación admite pendiente, publicado y rechazado. El nombre admite 150 caracteres y el mensaje, 1.500.

#### Resultado esperado

El estado del registro se actualiza. El comentario publicado puede mostrarse en la ficha que corresponda.

#### Errores frecuentes y solución

Si sigue sin mostrarse, comprueba que quedó publicado y que estás consultando la ficha correcta.

#### Guías relacionadas

- `adm-moderar-ficha`
- `adm-auditoria`

---

### Módulo: Notificaciones

### Consultar notificaciones registradas desde Gestión (`adm-notificaciones`)

- **Ámbito**: admin · **Módulo**: `notificaciones` · **Ruta**: `/admin.html?entity=notifications` · **Estado editorial**: `pendiente_aprobacion`

La tabla administrativa muestra notificaciones registradas. La campana personal sigue operando por cuenta.

#### Requisitos previos

Sesión activa con rol administrador.

#### Procedimiento

1. Abre **Notificaciones** en **Gestión**.
2. Usa el campo de búsqueda y revisa el estado. Si corresponde, abre **Abrir destino ↗**.

#### Campos obligatorios

Ninguno para consultar.

#### Validaciones

La entidad Notificaciones está configurada como solo lectura. El enlace de destino conserva sus propios permisos.

#### Resultado esperado

Puedes comprobar fecha, destinatario, título, tipo y estado de lectura cuando figuran.

#### Errores frecuentes y solución

Si la tabla está vacía, amplía el filtro de gestión. Si la duda es un aviso de posgrado, revisa si el programa registra el envío.

#### Guías relacionadas

- `adm-posgrados-avisar`
- `adm-moderar-ficha`

---

### Módulo: Bitácora de auditoría

### Consultar el Registro de Auditoría (`adm-auditoria`)

- **Ámbito**: admin · **Módulo**: `auditoria` · **Ruta**: `/admin.html?entity=audit_logs` · **Estado editorial**: `pendiente_aprobacion`

El registro permite reconstruir cambios que la plataforma decidió auditar.

#### Requisitos previos

Sesión administrativa y motivo de consulta autorizado.

#### Procedimiento

1. Abre **Registro de Auditoría** y localiza la acción mediante el filtro.
2. Contrasta **Fecha y Hora**, **Acción**, **Módulo**, **Estado Anterior** y **Estado Posterior** cuando se muestran.

#### Campos obligatorios

Ninguno para consultar.

#### Validaciones

Pueden existir datos de operación sensibles. La capacitación se basa en registros sintéticos. PENDIENTE DE CONFIRMACIÓN para declarar el registro inmutable: la entidad no declara `readOnly` en su definición.

#### Resultado esperado

Puedes revisar fecha, usuario, rol, acción, módulo y estados cuando están disponibles.

#### Errores frecuentes y solución

Una acción ausente puede no estar instrumentada. No deduzcas exhaustividad ni reconstruyas datos personales en el asistente.

#### Guías relacionadas

- `adm-usuarios`
- `adm-moderar-ficha`
- `adm-cert-revocar`

---

### Módulo: Programas de Posgrado

### Crear o editar un programa de posgrado (`adm-posgrados-programa`)

- **Ámbito**: admin · **Módulo**: `posgrados` · **Ruta**: `/admin.html?entity=posgrados` · **Estado editorial**: `pendiente_aprobacion`

Gestión registra ofertas de posgrado y controla su presencia en el catálogo.

#### Requisitos previos

Contar con contenido del programa confirmado por el responsable institucional.

#### Procedimiento

1. Abre **Posgrados e Investigación** y pulsa **+ Agregar programa de posgrado** para crear o **Editar** para actualizar.
2. Rellena ficha, estado, modalidad, fechas, contacto y otros datos que correspondan.
3. Pulsa **Crear Programa** o **Guardar Cambios**, y comprueba la fila.

#### Campos obligatorios

**Título del programa**, **Tipo de programa** y **Descripción general**. El formulario indica requisitos adicionales según los datos que introduces.

#### Validaciones

Título desde 3 caracteres y descripción desde 5 en la API. Carga horaria y créditos deben ser enteros positivos si se informan. Correo y enlaces se validan cuando se completan.

#### Resultado esperado

El programa queda guardado. Si está activo, puede mostrarse en el catálogo según sus datos publicados.

#### Errores frecuentes y solución

Si el programa no aparece, revisa el interruptor de estado. PENDIENTE DE CONFIRMACIÓN para la autorización institucional de publicación y las fechas sin respaldo documental.

#### Guías relacionadas

- `adm-posgrados-imagenes`
- `adm-posgrados-avisar`

---

### Administrar las imágenes de un posgrado (`adm-posgrados-imagenes`)

- **Ámbito**: admin · **Módulo**: `posgrados` · **Ruta**: `/admin.html?entity=posgrados` · **Estado editorial**: `pendiente_aprobacion`

La galería acompaña el detalle público del programa y diferencia categorías.

#### Requisitos previos

Tener un programa guardado y material autorizado.

#### Procedimiento

1. En **Posgrados e Investigación**, pulsa **Imágenes** en la fila. El botón puede mostrar un contador.
2. Selecciona la categoría y el archivo. Pulsa **Subir Imagen** en el cuadro de la fila o **⬆️ Subir Imagen al Programa** si estás en el formulario del programa.
3. Comprueba la miniatura. Usa **Eliminar** solo sobre la imagen autorizada para retirar.

#### Campos obligatorios

**Categoría de imagen** y archivo JPEG, PNG o WebP.

#### Validaciones

Tamaño de hasta 8 MB por archivo en esta subida. Usar una categoría habilitada para ese recurso.

#### Resultado esperado

La galería del programa muestra la imagen cargada y ofrece los controles disponibles para los recursos del programa.

#### Errores frecuentes y solución

Si no puedes subir, guarda primero el programa. Si el archivo no se valida, corrige tipo o tamaño.

#### Guías relacionadas

- `adm-posgrados-programa`
- `adm-posgrados-avisar`

---

### Notificar a graduados sobre un posgrado (`adm-posgrados-avisar`)

- **Ámbito**: admin · **Módulo**: `posgrados` · **Ruta**: `/admin.html?entity=posgrados` · **Estado editorial**: `pendiente_aprobacion`

La acción de notificar registra avisos internos sobre un programa.

#### Requisitos previos

Programa guardado y autorización institucional del envío.

#### Procedimiento

1. Localiza el programa en **Posgrados e Investigación**.
2. Pulsa **Notificar** y lee la confirmación antes de aceptar.
3. Comprueba la fecha de la columna **Notificado** cuando se actualice.

#### Campos obligatorios

Identificar el programa correcto y aceptar la confirmación de envío que se muestra.

#### Validaciones

El servidor exige permisos de administración. El panel registra cuándo se notificó el programa.

#### Resultado esperado

La aplicación informa el número de graduados alcanzados y el panel puede actualizar la fecha de notificación.

#### Errores frecuentes y solución

Si el envío falla, revisa el estado del programa y el aviso antes de repetir la operación.

#### Guías relacionadas

- `adm-posgrados-programa`
- `adm-notificaciones`

---

### Módulo: Comunidad Alumni (Propuestas, Foro y Buzón)

### Revisar una sugerencia del Buzón (`adm-comunidad-triaje`)

- **Ámbito**: admin · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=gestion` · **Estado editorial**: `pendiente_aprobacion`

La bandeja administrativa permite clasificar sugerencias y registrar la respuesta que corresponda.

#### Requisitos previos

Sesión administrativa. Tener una sugerencia en la bandeja.

#### Procedimiento

1. En **Gestión**, abre **Buzón y Propuestas (Comunidad)**.
2. Abre la sugerencia para ver **Gestionar Sugerencia / Responder**. Revisa el estado y los campos de notas o motivo.
3. Pulsa **Guardar Cambios** y comprueba el estado.

#### Campos obligatorios

**Estado de la sugerencia** y el motivo cuando se registra una desestimación que requiera explicación en el flujo.

#### Validaciones

Usa los estados que ofrece el formulario. Revisa dónde aparece cada nota antes de tratarla como respuesta pública. La política de respuesta oficial queda PENDIENTE DE CONFIRMACIÓN.

#### Resultado esperado

La sugerencia muestra su estado actualizado en la bandeja.

#### Errores frecuentes y solución

Si el elemento ya fue revisado por otra persona, recarga la bandeja antes de guardar de nuevo.

#### Guías relacionadas

- `adm-comunidad-propuesta`
- `adm-notificaciones`

---

### Promover una sugerencia a propuesta comunitaria (`adm-comunidad-propuesta`)

- **Ámbito**: admin · **Módulo**: `comunidad` · **Ruta**: `/comunidad?tab=gestion` · **Estado editorial**: `pendiente_aprobacion`

Las sugerencias que Gestión considera oportunas pueden convertirse en una propuesta para votación.

#### Requisitos previos

Sugerencia disponible para promover y autorización para publicar la propuesta.

#### Procedimiento

1. Localiza la sugerencia y abre **Promover a Propuesta Comunitaria**.
2. Revisa el texto sugerido, el alcance y la categoría.
3. Pulsa **Publicar Propuesta para Votación** y verifica la publicación prevista.

#### Campos obligatorios

**Título de la propuesta** y **Descripción / Justificación de la propuesta**.

#### Validaciones

Revisa categoría y alcance. La visibilidad del nuevo contenido depende de su publicación y estado.

#### Resultado esperado

La propuesta puede verse en **Propuestas y mejoras** cuando se publica.

#### Errores frecuentes y solución

Si no se crea, comprueba que los dos campos obligatorios tienen contenido. El backend permite actualizar propuestas, pero el procedimiento completo de edición desde UI se deja PENDIENTE DE CONFIRMACIÓN.

#### Guías relacionadas

- `adm-comunidad-triaje`
- `adm-navegacion`

---
