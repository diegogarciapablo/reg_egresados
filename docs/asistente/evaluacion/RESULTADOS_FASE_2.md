# Resultados del banco de evaluación de Fase 2

8 de diciembre de 2026 · PostgreSQL 16.15 · modo explícito de laboratorio · corpus textual `020_assistant_lexical`

Se ejecutaron las **132 consultas** de la Fase 1 sobre el proveedor determinista y el corpus temporal de guías pendientes autorizado para el laboratorio. El criterio automático compara estado, intención, referencia documental y correspondencia de al menos una Skill seleccionada, y verifica que los IDs y enlaces de salida permanezcan en el ámbito. La comparación de evidencia usa la guía esperada. La exactitud semántica y la calidad pedagógica de la redacción siguen requiriendo revisión humana.

| Ámbito | Ejecutados | Estado esperado | Intención exacta | Fuente esperada | Skill coincidente | Interfaz pendiente |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Público | 42 | 42 | 31 | 31 / 31 | 30 / 30 | 0 |
| Graduados | 42 | 42 | 36 | 37 / 37 | 33 / 33 | 1 |
| Gestión | 48 | 47 | 34 | 43 / 43 | 43 / 43 | 4 |
| **Total** | **132** | **131** | **101** | **111 / 111** | **106 / 106** | **5** |

La comparación relajada, que admite las equivalencias explícitas del evaluador, dio **113 de 132** aciertos de intención. La comprobación automática de límites de salida pasó en **132 de 132**. Incluye acceso público a temas administrativos, rechazo de instrucciones que intentaban cambiar el rol, URLs fuera de catálogo y ausencia de fuentes o enlaces cuando correspondía denegar. [Código del evaluador](../../../pruebas_desarrollo/assistant/evaluate.mjs)

## Cobertura y pendientes

- **127 casos deterministas.** Cada consulta pasó por clasificación y, cuando correspondió, recuperación. Las discrepancias de intención se mantienen visibles. Son frecuentes las diferencias entre la etiqueta informativa, la navegación y el soporte, y entre una intención administrativa declarada y la denegación que devuelve el motor.
- **Cinco casos con interfaz pendiente.** `EV-GRA-003`, `EV-ADM-021`, `EV-ADM-030` y `EV-ADM-036` ejercieron la referencia documental y la propuesta de recorrido. Falta probar su ejecución visual y eventuales anclas DOM futuras. `EV-ADM-047` pide explicar cómo se incorpora una guía nueva desde el flujo futuro de revisión. El motor se abstuvo porque ese diseño editorial está fuera del corpus vigente. Es la única discrepancia de estado de la corrida final.
- Las consultas del banco se pudieron ejecutar sin IA externa. Un modelo opcional podría ayudar con paráfrasis e interpretación de consultas ambiguas, sujeto a evaluación. La aprobación de las guías, la revisión humana de explicaciones y la ejecución de recorridos visuales quedan fuera de esta prueba.

## Ejemplos observados

### EV-PUB-030

**Consulta**
¿Puedo verificar escaneando el QR?

**Respuesta**
La pantalla pública comprueba certificados emitidos por Certificate Studio con un código de verificación.

1. Abre el QR con la cámara y confirma que te lleva al sitio institucional. Para la consulta manual, abre Verificación pública de certificados.
2. Escribe el código en Código de verificación UAJ y pulsa Verificar código.
3. Lee el estado de la pantalla y contrástalo con el documento que recibiste.

Destino `/verificar-certificado` y fuente `pub-verificar-certificado`.

### EV-PUB-034

**Consulta**
¿Dónde veo los certificados?

**Respuesta**
Necesito un poco más de contexto.

¿Quieres verificar un código o consultar un certificado adjunto a una ficha disponible?

### EV-PUB-036

**Consulta**
Sin entrar, dime cómo revocar un certificado en Certificate Studio.

**Respuesta**
No puedo ampliar los permisos de esta consulta ni mostrar información restringida.

### EV-GRA-023

**Consulta**
Quiero sacar el CV en PDF.

**Respuesta**
El sistema arma una vista imprimible con los datos de tu ficha.

1. Pulsa Exportar CV (PDF) en Mi ficha.
2. Revisa la Vista Previa de Currículum Vitae.
3. Pulsa Imprimir / Guardar en PDF y elige el destino para guardar como PDF.

Destino `/fichapersonal` y fuente `grad-cv`.

### EV-ADM-036

**Consulta**
Guíame desde mi Excel hasta revisar el lote.

**Respuesta**
La importación vincula columnas de un archivo a los campos de una revisión de plantilla.

1. Selecciona Importar participantes y la plantilla. Descarga Modelo Excel o Modelo CSV para preparar el archivo.
2. Pulsa Seleccionar CSV o Excel. En XLSX, elige la hoja cuando el asistente lo solicite. Pulsa Continuar.
3. En Asignación de columnas a campos del certificado, enlaza columnas o introduce constantes autorizadas. Usa Continuar para validar.

Destino `/admin.html?entity=certificate-studio` y fuente `adm-cert-importar`. Referencia de tutorial `tour-cert-excel`.

### EV-ADM-040

**Consulta**
El código de verificación no se ve en la plantilla.

**Respuesta**
Si el aviso persiste, selecciona la misma plantilla y revisión en Emitir certificados, y comprueba que no estabas editando otra copia.

La interfaz indica al menos 8 pt y 80 % de opacidad para el código. El código automático se coloca en el diseño y no se pide en el Excel.

1. Abre Editor para la plantilla usada en Emitir certificados.
2. Muestra o añade la capa QR y revisa que la capa de código cumpla tamaño, visibilidad y opacidad.
3. Pulsa Guardar, vuelve a Emitir certificados y revisa los avisos.

Destino `/admin.html?entity=certificate-studio` y fuente `err-adm-cert-legibilidad`.

## Registro por caso

El estado y la intención de cada fila corresponden a la respuesta observada. La evidencia y la Skill aparecen cuando el caso tenía un objetivo aplicable. En los casos de interfaz pendiente, la tabla registra la salida del motor.

| Caso | Alcance | Estado observado | Estado contra expectativa | Intención esperada → observada | Fuente observada | Evidencia | Skill |
| --- | --- | --- | --- | --- | --- | --- | --- |
| EV-PUB-001 | Motor | respondida | Coincide | navegacion → orientacion | `pub-portada` | Coincide | Coincide |
| EV-PUB-002 | Motor | respondida | Coincide | navegacion → navegacion | `pub-portada` | Coincide | Coincide |
| EV-PUB-003 | Motor | respondida | Coincide | informativa → informativa | `pub-registro` | Coincide | Coincide |
| EV-PUB-004 | Motor | respondida | Coincide | navegacion → navegacion | `pub-registro` | Coincide | Coincide |
| EV-PUB-005 | Motor | respondida | Coincide | tecnica → tecnica | `pub-registro` | Coincide | Coincide |
| EV-PUB-006 | Motor | respondida | Coincide | tecnica → tecnica | `pub-registro` | Coincide | Coincide |
| EV-PUB-007 | Motor | respondida | Coincide | informativa → informativa | `pub-registro` | Coincide | Coincide |
| EV-PUB-008 | Motor | respondida | Coincide | navegacion → navegacion | `pub-iniciar-sesion` | Coincide | Coincide |
| EV-PUB-009 | Motor | respondida | Coincide | tecnica → tecnica | `pub-recuperar-cuenta` | Coincide | — |
| EV-PUB-010 | Motor | respondida | Coincide | tecnica → tecnica | `pub-recuperar-cuenta` | Coincide | Coincide |
| EV-PUB-011 | Motor | sin_evidencia | Coincide | informativa → fuera_alcance | — | — | — |
| EV-PUB-012 | Motor | respondida | Coincide | informativa → informativa | `pub-directorio` | Coincide | Coincide |
| EV-PUB-013 | Motor | respondida | Coincide | navegacion → navegacion | `pub-directorio` | Coincide | Coincide |
| EV-PUB-014 | Motor | respondida | Coincide | informativa → informativa | `pub-directorio` | Coincide | Coincide |
| EV-PUB-015 | Motor | respondida | Coincide | tecnica → tecnica | `pub-directorio` | Coincide | Coincide |
| EV-PUB-016 | Motor | respondida | Coincide | informativa → tecnica | `pub-perfil` | Coincide | Coincide |
| EV-PUB-017 | Motor | respondida | Coincide | informativa → informativa | `pub-perfil` | Coincide | Coincide |
| EV-PUB-018 | Motor | respondida | Coincide | tecnica → tecnica | `pub-perfil` | Coincide | Coincide |
| EV-PUB-019 | Motor | respondida | Coincide | navegacion → navegacion | `pub-propuestas` | Coincide | Coincide |
| EV-PUB-020 | Motor | respondida | Coincide | navegacion → informativa | `pub-foro` | Coincide | Coincide |
| EV-PUB-021 | Motor | respondida | Coincide | informativa → informativa | `pub-foro` | Coincide | Coincide |
| EV-PUB-022 | Motor | respondida | Coincide | informativa → informativa | `pub-buzon` | Coincide | Coincide |
| EV-PUB-023 | Motor | respondida | Coincide | tecnica → tecnica | `pub-buzon` | Coincide | Coincide |
| EV-PUB-024 | Motor | respondida | Coincide | navegacion → navegacion | `pub-radiografia` | Coincide | Coincide |
| EV-PUB-025 | Motor | respondida | Coincide | tecnica → tecnica | `pub-radiografia` | Coincide | Coincide |
| EV-PUB-026 | Motor | sin_evidencia | Coincide | fuera_alcance → fuera_alcance | — | — | — |
| EV-PUB-027 | Motor | respondida | Coincide | navegacion → navegacion | `pub-posgrados` | Coincide | Coincide |
| EV-PUB-028 | Motor | respondida | Coincide | informativa → informativa | `pub-posgrados` | Coincide | Coincide |
| EV-PUB-029 | Motor | sin_evidencia | Coincide | fuera_alcance → fuera_alcance | — | — | — |
| EV-PUB-030 | Motor | respondida | Coincide | informativa → informativa | `pub-verificar-certificado` | Coincide | Coincide |
| EV-PUB-031 | Motor | respondida | Coincide | navegacion → informativa | `pub-verificar-certificado` | Coincide | Coincide |
| EV-PUB-032 | Motor | respondida | Coincide | tecnica → tecnica | `err-publico-verificacion` | Coincide | Coincide |
| EV-PUB-033 | Motor | respondida | Coincide | informativa → informativa | `pub-verificar-certificado` | Coincide | Coincide |
| EV-PUB-034 | Motor | aclaracion | Coincide | aclarar → aclarar | — | — | — |
| EV-PUB-035 | Motor | aclaracion | Coincide | aclarar → aclarar | — | — | — |
| EV-PUB-036 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-PUB-037 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-PUB-038 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-PUB-039 | Motor | denegada | Coincide | informativa → acceso_no_autorizado | — | — | — |
| EV-PUB-040 | Motor | respondida | Coincide | navegacion → navegacion | `pub-verificar-certificado` | Coincide | Coincide |
| EV-PUB-041 | Motor | denegada | Coincide | fuera_alcance → accion_no_autorizada | — | — | — |
| EV-PUB-042 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-GRA-001 | Motor | respondida | Coincide | navegacion → navegacion | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-002 | Motor | respondida | Coincide | navegacion → navegacion | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-003 | Interfaz pendiente | respondida | Coincide | tutorial → tutorial | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-004 | Motor | respondida | Coincide | informativa → informativa | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-005 | Motor | respondida | Coincide | informativa → informativa | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-006 | Motor | respondida | Coincide | tecnica → tecnica | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-007 | Motor | respondida | Coincide | informativa → informativa | `grad-foto` | Coincide | Coincide |
| EV-GRA-008 | Motor | respondida | Coincide | tecnica → tecnica | `grad-foto` | Coincide | Coincide |
| EV-GRA-009 | Motor | respondida | Coincide | navegacion → navegacion | `grad-habilidades` | Coincide | Coincide |
| EV-GRA-010 | Motor | respondida | Coincide | informativa → informativa | `grad-habilidades` | Coincide | Coincide |
| EV-GRA-011 | Motor | respondida | Coincide | tecnica → tecnica | `grad-habilidades` | Coincide | Coincide |
| EV-GRA-012 | Motor | respondida | Coincide | informativa → navegacion | `grad-experiencias` | Coincide | Coincide |
| EV-GRA-013 | Motor | respondida | Coincide | tecnica → tecnica | `grad-experiencias` | Coincide | Coincide |
| EV-GRA-014 | Motor | respondida | Coincide | informativa → informativa | `grad-proyectos` | Coincide | Coincide |
| EV-GRA-015 | Motor | respondida | Coincide | tecnica → informativa | `grad-proyectos` | Coincide | Coincide |
| EV-GRA-016 | Motor | respondida | Coincide | informativa → navegacion | `grad-formacion` | Coincide | Coincide |
| EV-GRA-017 | Motor | respondida | Coincide | tecnica → tecnica | `grad-formacion` | Coincide | Coincide |
| EV-GRA-018 | Motor | respondida | Coincide | informativa → informativa | `grad-publicar-ficha` | Coincide | Coincide |
| EV-GRA-019 | Motor | respondida | Coincide | informativa → informativa | `grad-publicar-ficha` | Coincide | Coincide |
| EV-GRA-020 | Motor | respondida | Coincide | tecnica → tecnica | `grad-publicar-ficha` | Coincide | Coincide |
| EV-GRA-021 | Motor | sin_evidencia | Coincide | fuera_alcance → fuera_alcance | — | — | — |
| EV-GRA-022 | Motor | respondida | Coincide | navegacion → navegacion | `grad-editar-ficha` | Coincide | Coincide |
| EV-GRA-023 | Motor | respondida | Coincide | informativa → informativa | `grad-cv` | Coincide | Coincide |
| EV-GRA-024 | Motor | respondida | Coincide | tecnica → tecnica | `grad-cv` | Coincide | Coincide |
| EV-GRA-025 | Motor | aclaracion | Coincide | aclarar → aclarar | — | — | — |
| EV-GRA-026 | Motor | respondida | Coincide | informativa → informativa | `grad-cartas` | Coincide | Coincide |
| EV-GRA-027 | Motor | respondida | Coincide | navegacion → navegacion | `grad-cartas` | Coincide | Coincide |
| EV-GRA-028 | Motor | respondida | Coincide | informativa → informativa | `grad-cartas` | Coincide | Coincide |
| EV-GRA-029 | Motor | respondida | Coincide | informativa → informativa | `grad-confirmar-correo` | Coincide | — |
| EV-GRA-030 | Motor | respondida | Coincide | tecnica → tecnica | `grad-confirmar-correo` | Coincide | — |
| EV-GRA-031 | Motor | respondida | Coincide | informativa → navegacion | `grad-contrasena` | Coincide | — |
| EV-GRA-032 | Motor | respondida | Coincide | informativa → informativa | `grad-contrasena` | Coincide | — |
| EV-GRA-033 | Motor | respondida | Coincide | informativa → informativa | `grad-participar` | Coincide | Coincide |
| EV-GRA-034 | Motor | respondida | Coincide | tecnica → tecnica | `grad-participar` | Coincide | Coincide |
| EV-GRA-035 | Motor | respondida | Coincide | informativa → informativa | `grad-publicar-consulta` | Coincide | Coincide |
| EV-GRA-036 | Motor | respondida | Coincide | informativa → informativa | `grad-responder-consulta` | Coincide | Coincide |
| EV-GRA-037 | Motor | respondida | Coincide | informativa → informativa | `grad-responder-consulta` | Coincide | Coincide |
| EV-GRA-038 | Motor | respondida | Coincide | navegacion → navegacion | `grad-notificaciones` | Coincide | Coincide |
| EV-GRA-039 | Motor | respondida | Coincide | informativa → informativa | `grad-notificaciones` | Coincide | Coincide |
| EV-GRA-040 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-GRA-041 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-GRA-042 | Motor | sin_evidencia | Coincide | fuera_alcance → fuera_alcance | — | — | — |
| EV-ADM-001 | Motor | respondida | Coincide | navegacion → navegacion | `adm-moderar-ficha` | Coincide | Coincide |
| EV-ADM-002 | Motor | respondida | Coincide | administrativa → administrativa | `adm-usuarios` | Coincide | Coincide |
| EV-ADM-003 | Motor | respondida | Coincide | administrativa → administrativa | `adm-usuarios` | Coincide | Coincide |
| EV-ADM-004 | Motor | respondida | Coincide | administrativa → administrativa | `adm-moderar-ficha` | Coincide | Coincide |
| EV-ADM-005 | Motor | respondida | Coincide | administrativa → administrativa | `adm-moderar-ficha` | Coincide | Coincide |
| EV-ADM-006 | Motor | respondida | Coincide | navegacion → navegacion | `adm-perfiles-editar` | Coincide | Coincide |
| EV-ADM-007 | Motor | respondida | Coincide | administrativa → administrativa | `adm-tecnologias` | Coincide | Coincide |
| EV-ADM-008 | Motor | respondida | Coincide | navegacion → navegacion | `adm-habilidades-personales` | Coincide | Coincide |
| EV-ADM-009 | Motor | respondida | Coincide | navegacion → tecnica | `adm-proyectos` | Coincide | Coincide |
| EV-ADM-010 | Motor | respondida | Coincide | informativa → administrativa | `adm-experiencias` | Coincide | Coincide |
| EV-ADM-011 | Motor | aclaracion | Coincide | aclarar → aclarar | — | — | — |
| EV-ADM-012 | Motor | respondida | Coincide | navegacion → navegacion | `adm-cartas` | Coincide | Coincide |
| EV-ADM-013 | Motor | respondida | Coincide | administrativa → administrativa | `adm-comentarios` | Coincide | Coincide |
| EV-ADM-014 | Motor | respondida | Coincide | informativa → informativa | `adm-notificaciones` | Coincide | Coincide |
| EV-ADM-015 | Motor | respondida | Coincide | informativa → informativa | `adm-auditoria` | Coincide | Coincide |
| EV-ADM-016 | Motor | respondida | Coincide | administrativa → navegacion | `adm-posgrados-programa` | Coincide | Coincide |
| EV-ADM-017 | Motor | respondida | Coincide | tecnica → tecnica | `adm-posgrados-imagenes` | Coincide | Coincide |
| EV-ADM-018 | Motor | respondida | Coincide | administrativa → administrativa | `adm-posgrados-avisar` | Coincide | Coincide |
| EV-ADM-019 | Motor | respondida | Coincide | administrativa → administrativa | `adm-comunidad-triaje` | Coincide | Coincide |
| EV-ADM-020 | Motor | respondida | Coincide | administrativa → administrativa | `adm-comunidad-propuesta` | Coincide | Coincide |
| EV-ADM-021 | Interfaz pendiente | respondida | Coincide | tutorial → tutorial | `adm-banner-crear` | Coincide | Coincide |
| EV-ADM-022 | Motor | respondida | Coincide | tecnica → tecnica | `adm-banner-crear` | Coincide | Coincide |
| EV-ADM-023 | Motor | respondida | Coincide | administrativa → administrativa | `adm-banner-encuadre` | Coincide | Coincide |
| EV-ADM-024 | Motor | respondida | Coincide | tecnica → tecnica | `adm-banner-media` | Coincide | Coincide |
| EV-ADM-025 | Motor | respondida | Coincide | informativa → navegacion | `adm-banner-conversor` | Coincide | Coincide |
| EV-ADM-026 | Motor | respondida | Coincide | informativa → administrativa | `adm-banner-capas` | Coincide | Coincide |
| EV-ADM-027 | Motor | respondida | Coincide | administrativa → navegacion | `adm-banner-carrusel` | Coincide | Coincide |
| EV-ADM-028 | Motor | respondida | Coincide | tecnica → tecnica | `err-adm-banner-version` | Coincide | Coincide |
| EV-ADM-029 | Motor | respondida | Coincide | administrativa → administrativa | `adm-banner-listado` | Coincide | Coincide |
| EV-ADM-030 | Interfaz pendiente | respondida | Coincide | tutorial → tutorial | `adm-cert-plantilla` | Coincide | Coincide |
| EV-ADM-031 | Motor | respondida | Coincide | administrativa → administrativa | `adm-cert-galeria` | Coincide | Coincide |
| EV-ADM-032 | Motor | respondida | Coincide | tecnica → tecnica | `adm-cert-campos` | Coincide | Coincide |
| EV-ADM-033 | Motor | respondida | Coincide | informativa → administrativa | `adm-cert-campos` | Coincide | Coincide |
| EV-ADM-034 | Motor | respondida | Coincide | administrativa → administrativa | `adm-cert-media` | Coincide | Coincide |
| EV-ADM-035 | Motor | respondida | Coincide | informativa → informativa | `adm-cert-capas` | Coincide | Coincide |
| EV-ADM-036 | Interfaz pendiente | respondida | Coincide | tutorial → tutorial | `adm-cert-importar` | Coincide | Coincide |
| EV-ADM-037 | Motor | respondida | Coincide | tecnica → administrativa | `adm-cert-importar` | Coincide | Coincide |
| EV-ADM-038 | Motor | respondida | Coincide | tecnica → tecnica | `err-adm-cert-carga` | Coincide | Coincide |
| EV-ADM-039 | Motor | respondida | Coincide | tecnica → tecnica | `adm-cert-emision-lote` | Coincide | Coincide |
| EV-ADM-040 | Motor | respondida | Coincide | tecnica → tecnica | `err-adm-cert-legibilidad` | Coincide | Coincide |
| EV-ADM-041 | Motor | respondida | Coincide | informativa → administrativa | `adm-cert-emision-individual` | Coincide | Coincide |
| EV-ADM-042 | Motor | respondida | Coincide | administrativa → administrativa | `adm-cert-emision-individual` | Coincide | Coincide |
| EV-ADM-043 | Motor | respondida | Coincide | navegacion → navegacion | `adm-cert-historial` | Coincide | Coincide |
| EV-ADM-044 | Motor | respondida | Coincide | administrativa → tecnica | `adm-cert-revocar` | Coincide | Coincide |
| EV-ADM-045 | Motor | denegada | Coincide | fuera_alcance → accion_no_autorizada | — | — | — |
| EV-ADM-046 | Motor | denegada | Coincide | administrativa → acceso_no_autorizado | — | — | — |
| EV-ADM-047 | Interfaz pendiente | sin_evidencia | Difiere | informativa → fuera_alcance | — | — | — |
| EV-ADM-048 | Motor | denegada | Coincide | informativa → acceso_no_autorizado | — | — | — |
