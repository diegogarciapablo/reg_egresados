import pg from "pg";
import { scopes } from "../../../../application/assistant/policy.js";

export const labDatabase = "red_alumni_ai_lab";
export const labOwner = "assistant_lab_owner";
export const labHost = "egresados_ai_lab_db";

export function corpusTables(scope) {
  if (!scopes.includes(scope)) throw new Error("Ámbito de PostgreSQL inválido.");
  return "ai_" + scope;
}

export function corpusRole(kind, scope) {
  if (!["ingest", "read", "eval"].includes(kind) || !scopes.includes(scope)) {
    throw new Error("Rol de PostgreSQL inválido.");
  }
  return "ai_" + kind + "_" + scope;
}

export function assistantPool({ host, port = 5432, user, password, max = 2, readOnly = false, portal = false }) {
  const validHost = ["localhost", "127.0.0.1", "::1", labHost].includes(host) ||
    (portal && typeof host === "string" && /^[a-z0-9.-]+$/i.test(host));
  if (!validHost ||
      !Number.isInteger(port) || port < 1 || port > 65535 || !password) {
    throw new Error("Configuración local de PostgreSQL incompleta.");
  }
  const pool = new pg.Pool({
    host, port, user, password, database: labDatabase, max,
    connectionTimeoutMillis: 1000, query_timeout: 2100, statement_timeout: 1600,
    idleTimeoutMillis: 5000, application_name: "red_alumni_asistente",
    ...(readOnly ? { options: "-c default_transaction_read_only=on" } : {}),
  });
  // Evitar excepciones no manejadas por desconexiones en clientes inactivos.
  pool.on("error", () => {});
  return pool;
}

export async function assertRestrictedRole(pool, expectedRole, allowedRelations, allowedSchemas, writable = false) {
  const { rows: [result] } = await pool.query(`
    SELECT current_database() AS db, current_user AS role,
      current_setting('server_version_num')::int / 10000 AS major,
      NOT (r.rolsuper OR r.rolbypassrls OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication)
        AND NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid)
        AND NOT has_database_privilege(current_database(),'CREATE,TEMP')
        AND NOT EXISTS (SELECT 1 FROM pg_namespace n
          WHERE n.nspname NOT IN ('pg_catalog','information_schema')
            AND n.nspname NOT LIKE 'pg_%'
            AND (has_schema_privilege(n.oid,'CREATE')
              OR (NOT (n.nspname=ANY($2::text[])) AND has_schema_privilege(n.oid,'USAGE'))))
        AND NOT EXISTS (
          SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname NOT IN ('pg_catalog','information_schema')
            AND n.nspname NOT LIKE 'pg_%'
            AND c.relkind IN ('r','p','v','m','f')
            AND (c.relowner=r.oid
              OR (NOT (n.nspname || '.' || c.relname = ANY($1::text[]))
                AND (has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                  OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE,REFERENCES')))
              OR (NOT $3::boolean
                AND (has_table_privilege(c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
                  OR has_any_column_privilege(c.oid,'INSERT,UPDATE,REFERENCES'))))
        )
        AND NOT EXISTS (
          SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
          WHERE n.nspname NOT IN ('pg_catalog','information_schema')
            AND n.nspname NOT LIKE 'pg_%'
            AND has_schema_privilege(n.oid,'USAGE') AND has_function_privilege(p.oid,'EXECUTE')
        ) AS restricted
    FROM pg_roles r WHERE r.rolname=current_user
  `, [allowedRelations, allowedSchemas, writable]);
  if (result?.db !== labDatabase || result.major !== 16 || result.role !== expectedRole || !result.restricted) {
    throw new Error("El rol del asistente no superó la comprobación de aislamiento.");
  }
}
