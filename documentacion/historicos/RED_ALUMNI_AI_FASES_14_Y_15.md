# Red Alumni AI · Fases 14 y 15

9 de diciembre de 2026 · Rama `alumni-ai` · Laboratorio Farol

La migración `024_assistant_specialists` amplía la confirmación existente a ficha propia, revisiones de banners y borradores de certificados. Las propuestas guardan ámbito, identidad, sesión, recurso y revisión. Las confirmaciones se consumen por el mismo motor desde la burbuja. MCP reutiliza el catálogo y sus políticas para preparar propuestas. El guardado verifica la sesión y el resultado en PostgreSQL y deja un comprobante idempotente.

## Demostración A · Graduate Agent

La cuenta ficticia `alba@farol.invalid` propuso un resumen, tecnologías del catálogo y una experiencia en Laboratorio Horizonte con las fechas dadas. La burbuja mostró las diferencias y permitió modificar el resumen antes de confirmar. Al recargar Mi ficha se comprobaron los datos y la visibilidad privada. Se abrió el generador real de CV y se exportó el documento desde su vista de impresión.

El agente obtiene el identificador de graduado únicamente desde la sesión. Un intento con una ficha ajena o con campos de rol y visibilidad se rechaza mediante los esquemas de la herramienta y el control de propiedad. Las fechas, las instituciones y los títulos faltantes quedan pendientes. La escritura confirmada cubre resumen, cargo, tecnologías y la incorporación de experiencia. Idiomas, proyectos y formación tienen herramientas de preparación local.

[Mi ficha de Farol](http://127.0.0.1:8091/fichapersonal) · [Diferencias y confirmación](capturas/red-alumni-ai-fases-14-15/01-ficha-propuesta.png) · [Vista previa del CV](capturas/red-alumni-ai-fases-14-15/02-cv-vista-previa.png) · [CV ficticio en PDF](capturas/red-alumni-ai-fases-14-15/CV-Alba-Farol.pdf)

## Demostración B · Design Agent

El agente creó una composición con fotografía autorizada, capas y encuadres adaptados. Dejó la fecha y el enlace de inscripción como campos pendientes. Las instrucciones «Haz el título más grande» y «Adapta el diseño para celular» guardaron revisiones del mismo banner inactivo con confirmaciones separadas. La previsualización móvil verificó la separación de las líneas del título sobre el renderizado real. El primer borrador de las fases 12 y 13 se conserva como caso de regresión.

Las revisiones comprueban que el recurso pertenece al administrador, es un borrador de Farol y carece de versión publicada. El usuario puede cambiar fondo, estilo, texto, contraste, encuadre móvil o animación, mover un logo existente, duplicar un borrador o recuperar el estado anterior. La recuperación usa el estado anterior guardado por la auditoría de una revisión del asistente. Las variantes se pueden previsualizar con el visor de Banner Studio. Las comprobaciones locales revisan contraste mediante la opacidad de la capa, límites y separación de texto, legibilidad, disponibilidad de imágenes y estados de capas. La comprobación en navegador cubre escritorio y móvil.

[Borrador revisado en Banner Studio](http://127.0.0.1:8091/admin?entity=banners&draft=farol-ai-1922f447-d6db-4859-a427-5ecb60184440) · [Primera demostración preservada](http://127.0.0.1:8091/admin?entity=banners&draft=farol-ai-90b45edb-6792-4f9b-ae49-c8e4a1a6ade1) · [Escritorio](capturas/red-alumni-ai-fases-14-15/03-banner-escritorio.png) · [Revisión móvil](capturas/red-alumni-ai-fases-14-15/04-banner-revision-movil.png) · [Editor](capturas/red-alumni-ai-fases-14-15/05-banner-editor.png)

## Demostración C · Certificate Agent

El agente diseñó un certificado editable para un curso de programación web con campos dinámicos de nombre, fecha y duración y espacio para las firmas. Guardó la plantilla en estado archivado y de demostración, estados que el repositorio existente puede verificar y excluir de emisión. El lector local de CSV y XLSX validó un lote de dos participantes inventados desde la burbuja. Se abrió la plantilla en el editor de Certificate Studio. El lote queda como vista previa y las operaciones de emisión y revocación siguen fuera del catálogo del asistente.

[Plantilla archivada en el editor](http://127.0.0.1:8091/admin?entity=certificate-studio&templateDraft=9b7d7793-90a9-4239-b355-82b908ca91c9) · [Composición](capturas/red-alumni-ai-fases-14-15/06-certificado-ficha-previa.png) · [Importación en preparación](capturas/red-alumni-ai-fases-14-15/07-certificado-importacion.png) · [Editor](capturas/red-alumni-ai-fases-14-15/08-certificado-editor.png)

## Reproducción y límites

Usar solo Farol con las cuentas `alba@farol.invalid` para Mi ficha y `admin@farol.invalid` para Gestión. La contraseña del fixture es `Farol-Laboratorio-42`. El ensayo en Chromium admite las mismas variables de Playwright que las fases anteriores.

```powershell
node --test pruebas_desarrollo/assistant/assistant.specialists.test.mjs
node pruebas_desarrollo/assistant/assistant.specialists.browser.mjs

# Verificar la primera demostración de banner sin crear otro
$env:ALUMNI_ACTION_EXISTING_DRAFT='farol-ai-90b45edb-6792-4f9b-ae49-c8e4a1a6ade1'
node pruebas_desarrollo/assistant/assistant.actions.browser.mjs
Remove-Item Env:ALUMNI_ACTION_EXISTING_DRAFT

# Verificar las demostraciones existentes sin crear otros borradores
$env:ALUMNI_PHASE15_BANNER_ID='farol-ai-1922f447-d6db-4859-a427-5ecb60184440'
$env:ALUMNI_PHASE15_CERTIFICATE_ID='9b7d7793-90a9-4239-b355-82b908ca91c9'
node pruebas_desarrollo/assistant/assistant.specialists.browser.mjs
Remove-Item Env:ALUMNI_PHASE15_BANNER_ID,Env:ALUMNI_PHASE15_CERTIFICATE_ID
```

El ensayo de navegador guarda nuevos borradores en Farol cuando se ejecuta completo. Las preparaciones de participantes quedan en la conversación activa. La generación visual externa tiene un adaptador validado con transporte simulado y mantiene la biblioteca local como fuente del diseño activo. [Política de proveedores y presupuesto](RED_ALUMNI_AI_FASE_13_1.md)

## Verificación consolidada

| Comprobación | Resultado |
| --- | --- |
| Node y PostgreSQL aislado | 80 pruebas aprobadas. Las nuevas cubren adaptadores simulados, presupuestos por proveedor y minuto, privacidad, validación local de CSV y XLSX y reutilización del motor de permisos. |
| Chromium | 17 grupos de regresión aprobados, incluidos Toasts, Assistant Studio y ambos editores. Pasaron también los 4 grupos del primer banner y los 4 grupos que verifican las nuevas demostraciones y los permisos MCP. |
| Banco documental y aislamiento | 132 de 132 casos en los modos determinista y simulado, 111 de 111 verificaciones de evidencia y 106 de 106 de Skills. |
| Demostraciones en Farol | Ficha propia verificada y PDF con los datos confirmados, banner inactivo revisado en escritorio y móvil, plantilla archivada con dos participantes ficticios válidos en la prueba de importación. |
| Protección de datos originales | 24 graduados, 22 perfiles públicos, 7 banners, 9 plantillas, 48 certificados y 19 migraciones comprobados con una transacción de solo lectura. |
| Proveedores | Seis variables presentes. Transporte probado con simulación. Cero solicitudes de inferencia y cero tokens externos. |
