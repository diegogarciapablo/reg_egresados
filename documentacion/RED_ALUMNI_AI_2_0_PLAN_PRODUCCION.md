# Plan de preparación para producción

9 de diciembre de 2026 · Borrador institucional pendiente de aprobación · Despliegue sin ejecutar

## Decisión de salida

La Dirección de Carrera debe aprobar el corpus, designar responsables editoriales distintos y autorizar el tratamiento de datos y el monitoreo. Las sesiones de ensayo, los perfiles de Farol y las plantillas de demostración quedan fuera del entorno real. El asistente documental puede evaluarse primero en preproducción con acceso de consulta. La activación de habilidades, escritura y proveedores requiere aceptación independiente de cada capacidad.

| Control | Condición de aceptación |
| --- | --- |
| Docker y red | Imágenes fijadas por versión y revisadas, redes separadas, PostgreSQL privado, un proxy TLS institucional y servicios internos sin puertos públicos |
| Recursos | Dimensionar en preproducción con carga concurrente de navegación, búsquedas, edición y PDF. Medir latencia p95, memoria, CPU, conexiones y crecimiento del corpus y auditoría |
| Datos | Separar base transaccional, corpus y funcionalidad de evaluación. Crear roles con mínimos permisos y probar acceso denegado entre bases y ámbitos |
| Identidad | Mantener cookies seguras, vencimiento y revocación verificables. Definir almacén de sesiones compartido antes de ejecutar varias réplicas |
| Secretaría y Dirección | Designar autor, evaluador y otra cuenta aprobadora y activadora. Aprobar guías por responsables de módulo |
| Secretos | Inyectar del gestor institucional únicamente al proceso autorizado. Ensayar rotación y revocación, mantener registro del acceso y filtrar observabilidad |
| Privacidad | Aprobar categorías de datos, finalidades, conservación, roles, solicitudes de acceso y eliminación, y contratos antes de procesar datos institucionales |
| Consumo | Egreso bloqueado por defecto y gasto objetivo de USD 0. Cualquier ensayo usa cuenta de prueba y cuotas verificadas. Las alertas distinguen tokens, segundos de audio y neuronas |
| Monitoreo | Supervisar disponibilidad, tiempos, error seguro, confirmaciones, degradaciones, reservas, conciliación y auditoría. Probar alertas y responsables de respuesta |

## Migración, reversión y contingencia

1. Verificar en una copia de preproducción las 19 migraciones del sistema base. Aplicar el corpus y las migraciones `020`–`028` únicamente al PostgreSQL aislado. Ejecutar las regresiones de lectura, identidades, formularios, Studios y presupuesto con datos ficticios.
2. Preparar una ventana aprobada, inventariar imágenes y versiones aplicadas, y hacer respaldos cifrados del volumen y de cada base. Probar restauración en otra instancia y registrar duración, punto recuperable y responsables. Los respaldos deben proteger también las claves necesarias para la restauración y respetar el periodo de conservación aprobado.
3. Para un piloto, verificar TLS, cookies, cabeceras, CSP, base, perfiles, QR, rutas permitidas y accesibilidad antes de habilitar enlaces institucionales. Un fallo de políticas, repositorio, sesión o proveedor debe cerrar el acceso o degradar a una respuesta documental autorizada.
4. Para desactivación, cerrar primero el egreso en el proxy o la red, desactivar el punto de entrada de agentes y suspender confirmaciones pendientes. Mantener disponibles la lectura autorizada que tenga aceptación y las auditorías. Revertir a la última imagen validada o restaurar en una instancia nueva si el esquema anterior no es compatible.
5. Aprobar salida solo con una prueba documentada de recuperación, red, carga, administración, rotación, auditoría y derechos de acceso. Validar el uso institucional de proveedores con compras y privacidad antes de aplicar credenciales reales.

El [informe de fases](RED_ALUMNI_AI_FASES_18_Y_19.md) y la [auditoría](RED_ALUMNI_AI_2_0_AUDITORIA_FINAL.md) documentan el estado local y las verificaciones pendientes antes de esta decisión.
