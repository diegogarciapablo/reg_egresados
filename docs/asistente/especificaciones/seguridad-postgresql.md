# Mínimo privilegio para PostgreSQL 16

Fase 0 observó una conexión operativa con un rol superusuario. Fase 1 documenta la transición y conserva los usuarios y permisos existentes. El corpus real debe esperar a que la frontera de acceso haya sido verificada. Un rol superusuario en el mismo clúster puede atravesar permisos de esquema y base. Separar credenciales del asistente reduce accesos de ese componente, pero no restringe por sí solo el rol general actual.

## Roles previstos

| Identidad lógica | Acceso concedido | Acceso denegado |
| --- | --- | --- |
| Dueño de corpus por ámbito, sin login | Propiedad del esquema y objetos de ese ámbito. | Conexión interactiva o acceso desde el motor de consulta. |
| Aprovisionamiento, temporal | Crear roles, extensiones aprobadas y objetos necesarios mediante un operador auditado. | Uso por la API o los importadores cotidianos. |
| Migrador efectivo de corpus por ámbito | Cambiar el esquema autorizado durante una entrega controlada. | Uso cotidiano de app, lectura, feedback o ingesta. |
| Ingestor público, graduados o Gestión, por separado | Validar y escribir versiones según el manifiesto, en el esquema correspondiente. | Otro ámbito, tablas operativas, asignación de concesiones y extensiones. |
| Lector público, graduados o Gestión, por separado | Conectar a la base autorizada, `USAGE` del esquema y `SELECT` de las vistas o tablas de lectura de su ámbito. | Escritura, otros ámbitos, catálogos operativos de egresados, listas y certificados. |
| Rol de cuotas y señales | Operaciones específicas y acotadas del esquema operativo del asistente. | Corpus, comentarios crudos y tablas operativas de Red Alumni. |
| Rol operativo futuro de Red Alumni | Mínimo requerido para las rutas, trabajadores, archivos y auditoría existentes. | Corpus del asistente, administración de roles y mantenimiento privilegiado. |

Separar `ai_public`, `ai_member` y `ai_admin` con propietarios sin login. Deshabilitar privilegios concedidos a `PUBLIC` que permitan crear objetos o conectar a la base de corpus según el despliegue. Revisar permisos de tablas, secuencias, funciones y valores por defecto o membresías heredadas. Fijar y comprobar `search_path`, usar nombres cualificados y consultas parametrizadas. Los pools reciben cuentas con identidad distinta, sin capacidad de asumir otro rol. Un rol lector carece de `CREATE`, `CREATEROLE`, `CREATEDB`, `BYPASSRLS` y superusuario. RLS puede ser una capa secundaria cuando exista una razón concreta, con dueños y mantenimiento fuera del camino de consulta.

Express resuelve primero la sesión activa con el middleware existente. El router público y el administrativo consultan conexiones diferentes. Los IDs de cliente se validan e influyen solo en el orden interno de las guías autorizadas. La pérdida de sesión cierra el contexto y los enlaces de Gestión. Las cuentas técnicas participan solo en una base de corpus separada o tienen grants de esquema explicitados. No disponen de vistas sobre registros, archivos, conversaciones ni agregados operativos con información privada. El código del asistente tampoco recibe referencias al pool general.

## Transición gradual y reversión

1. **Fase 1, diseño.** Mantener los permisos y usuarios actuales. Documentar las piezas que heredan privilegios y las rutas cuya regresión debe medirse.
2. **Laboratorio autorizado.** Usar una instancia de PostgreSQL 16 de ensayo con guías y registros sintéticos. Validar provisión de roles, permisos por defecto, propiedad, migración e ingesta idempotente. El laboratorio puede coexistir con el stack operativo si se autoriza y dimensiona.
3. **Preparación operativa.** Levantar en pruebas una identidad de ejecución para Red Alumni con privilegios explícitos y reserva de la identidad de migrador. Probar arranque, cierre, login, perfil, cartas, comunidades, posgrados, notificaciones, auditoría, medios, verificación y trabajador de certificados. Confirmar que el rol de ejecución ya no puede acceder al corpus. Si esa transición queda bloqueada, evaluar un clúster separado para el corpus o conservar el corpus real de Gestión fuera del despliegue hasta resolverlo.
4. **Activación por ámbitos.** Inicialmente solo búsqueda pública textual con cuenta lectora independiente. Activar graduados y Gestión tras aprobar permisos y tratamiento de datos, con guías independientes y sin compartir cuentas, cachés ni índices. Si se exige independencia de memoria del proceso, usar un servicio de lectura de Gestión separado en una fase aprobada.
5. **Reversión operativa.** Desactivar el endpoint o el ámbito correspondiente y retornar a navegación o ayuda estática autorizada. Retirar la conexión lectora del runtime sin cambiar las migraciones previas. En pruebas, comparar el rol operativo anterior y el nuevo antes de promover la reducción de permisos.

## Pruebas de aceptación propuestas

| Caso | Resultado exigido |
| --- | --- |
| Visitante, graduado, administrador, cuenta inactiva y cambio de rol con chat abierto | Solo se usan las colecciones permitidas por la sesión actual. La autorización se ejecuta antes de consultar el índice. |
| Cada lector frente a sus objetos, otros esquemas, funciones, escritura y tablas operativas | Lectura autorizada funciona. Intentos negativos se rechazan. El resultado y los mensajes públicos omiten metadatos de ámbitos ajenos. |
| Cada ingestor frente a escrituras propias y de otro ámbito y a cambios de privilegios | Publica versiones propias autorizadas. La cuenta carece de privilegios para ampliar permisos o cambiar de ámbito. |
| Proveedor o almacenamiento indisponible | Degradación local en el ámbito permitido. Gestión se cierra si no se puede comprobar la autorización. |
| Reinicios, roles previos, migraciones 001–019 y actividad simultánea de emisión | El historial se conserva, los flujos siguen operativos y el rendimiento queda dentro del umbral acordado en Fase 0. |

[Composición de Express](../../../backend/src/app.js) · [Middleware de sesión y rol](../../../backend/src/adapters/http/middleware/auth.js) · [Pool actual](../../../backend/src/config/database.js) · [Migrador actual](../../../backend/scripts/migrate.js) · [Informe de Fase 0](../../../documentacion/historicos/RED_ALUMNI_AI_FASE_0.md)
