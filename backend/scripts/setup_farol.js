import { AssistantCatalogs } from "../src/application/assistant/registries.js";
import { collectGuides } from "../src/application/assistant/ingestion.js";
import { scopes } from "../src/application/assistant/policy.js";
import { defaultCorpusRoot } from "../src/application/assistant/runtime.js";
import { PgKnowledgeWriter } from "../src/adapters/persistence/postgres/assistant/PgKnowledgeWriter.js";

export async function configureIntegratedDatabase(client, password) {
  if (!password || password.length < 16) throw new Error("DB_APP_PASSWORD debe tener al menos 16 caracteres.");
  const catalogs = new AssistantCatalogs(defaultCorpusRoot);
  await catalogs.reload();
  // All scopes and grants become visible together. The migrator owns this transaction.
  await client.query("BEGIN");
  try {
    await client.query(`DO $role$
      BEGIN
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='red_alumni_app') THEN
          CREATE ROLE red_alumni_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
        ELSIF EXISTS (SELECT FROM pg_roles WHERE rolname='red_alumni_app' AND
            (rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls OR NOT rolcanlogin))
            OR EXISTS (SELECT FROM pg_auth_members WHERE member='red_alumni_app'::regrole) THEN
          RAISE EXCEPTION 'El rol de aplicación existente tiene privilegios incompatibles';
        END IF;
      END $role$`);
    const { rows: [role] } = await client.query(
      "SELECT format('ALTER ROLE red_alumni_app PASSWORD %L', $1::text) AS statement", [password]);
    await client.query(role.statement);
    await client.query(`
      GRANT USAGE ON SCHEMA public TO red_alumni_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO red_alumni_app;
      REVOKE ALL ON public.schema_migrations FROM red_alumni_app;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO red_alumni_app;
      GRANT USAGE ON SCHEMA ai_publico, ai_graduados, ai_admin, assistant_actions, assistant_events TO red_alumni_app;
      GRANT SELECT ON ai_publico.published_fragments, ai_graduados.published_fragments,
        ai_admin.published_fragments TO red_alumni_app;
      GRANT SELECT, INSERT, UPDATE ON assistant_actions.confirmations, assistant_actions.workflow_runs,
        assistant_actions.institutional_drafts TO red_alumni_app;
      GRANT SELECT, INSERT ON assistant_actions.events TO red_alumni_app;
      GRANT SELECT, INSERT, DELETE ON assistant_actions.farol_sessions TO red_alumni_app;
      GRANT INSERT ON assistant_events.queries, assistant_events.feedback TO red_alumni_app;
      GRANT SELECT (id, scope, created_at) ON assistant_events.queries TO red_alumni_app;
      GRANT SELECT ON assistant_events.feedback TO red_alumni_app;
    `);
    for (const scope of scopes) {
      const guides = await collectGuides(catalogs, scope);
      const writer = new PgKnowledgeWriter(null, scope);
      const result = await writer.publishWithClient(client, guides);
      console.info(`Corpus aprobado de ${scope}: ${guides.length} guías (${result.updated} actualizadas).`);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
