import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cookieSession from "cookie-session";
import { makeLoadUser } from "../../backend/src/adapters/http/middleware/auth.js";
import { assistantRoutes } from "../../backend/src/adapters/http/routes/assistantRoutes.js";
import { createAssistantWeb } from "../../backend/src/adapters/http/routes/assistantWebContext.js";
import { loadAgentSkill } from "../../backend/src/application/assistant/agentSkillFormat.js";
import { agents } from "../../backend/src/application/assistant/agents/AgentOrchestrator.js";
import { SkillRegistry } from "../../backend/src/application/assistant/registries.js";
import { ArtifactStore, artifactSettings } from "../../backend/src/application/assistant/skills/ArtifactStore.js";
import { conversationRecipes } from "../../backend/src/application/assistant/skills/conversationRecipes.js";
import { SkillConversation } from "../../backend/src/application/assistant/skills/SkillConversation.js";
import { SkillPublication } from "../../backend/src/application/assistant/skills/publication.js";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { waveHarness } from "./skill-wave-fixtures.mjs";

export const conversationCases = {
  data: { query: "Compón análisis de datos", input: { title: "Variación de ejemplo",
    series: [1, 2, 2, 3, 40].map((value, index) => ({ label: "Grupo " + (index + 1), value })) } },
  planning: { query: "Compón planificación de tareas", input: {
    criteria: [{ id: "impacto", weight: 2, preference: "higher" }], roots: ["a"],
    tasks: [["a", [], 2, 6], ["b", ["a"], 3, 5], ["c", ["b"], 1, 3], ["d", [], 4, 9]].map(([id, dependencies, duration, score]) =>
      ({ id, dependencies, duration, ratings: [{ criterion: "impacto", score }] })),
  } },
  documents: { query: "Compón revisión documental", input: {
    title: "Cotejo de borradores", before: [{ id: "punto-a", text: "Plazo de cinco días" }],
    after: [{ id: "punto-a", text: "Plazo de seis días" }, { id: "punto-b", text: "Muestra" }],
  } },
  csv: { query: "Compón saneamiento y exportación CSV", input: {
    schema: JSON.stringify({ type: "object", required: ["columns", "rows"], additionalProperties: false,
      properties: { columns: { type: "array", minItems: 1, items: { type: "string" } }, rows: { type: "array", minItems: 1 } } }),
    json: JSON.stringify({ columns: ["Código", "Valor"], rows: [["007", "=2+3"]] }),
  } },
};

export async function conversationFixture({ synthetic = true, now, decisionLimits } = {}) {
  const h = await waveHarness({ decisionLimits });
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "farol-conversation-")));
  const scope = "admin";
  const catalog = h.staged.get(scope);
  const ids = [...new Set([...conversationRecipes.values()].flatMap(recipe => recipe.steps.map(step => step.id)))];
  const files = new Map();
  const directories = [];
  const cleanup = async () => {
    for (const { filename } of files.values()) await rm(filename, { force: true });
    for (const directory of directories) await rmdir(directory);
    await rmdir(root);
  };
  const rows = [];
  h.service.skillConversation = new SkillConversation({ now });
  h.service.skillTrialBuild = "compilacion-sintetica-22b";
  const policy = new SkillPublication({ store: { packageRows: (scope, id) => rows.filter(row => row.scope === scope && (!id || row.id === id)) },
    catalogFor: scope => h.staged.get(scope), service: h.service, build: h.service.skillTrialBuild });
  const artifacts = new ArtifactStore(artifactSettings({}));
  let server;
  try {
    if (synthetic) {
      const packages = new Map();
      for (const id of ids) {
        const directory = id.split(".")[1];
        await mkdir(path.join(root, directory));
        directories.push(path.join(root, directory));
        const source = await readFile(path.join(defaultCorpusRoot, "skills", scope, directory, "SKILL.md"), "utf8");
        const copy = source.replace(/description: [^\r\n]+/, 'description: "Paquete sintético aislado de 22B."')
          .replace(/version: [^\r\n]+/, "version: '9.0.0'").replace(/candidate: [^\r\n]+/, "candidate: fft.synthetic-conversation");
        const filename = path.join(root, directory, "SKILL.md");
        files.set(id, { filename, copy });
        await writeFile(filename, copy);
        packages.set(id, await loadAgentSkill({ root, relative: directory, directory, scope, agents, guides: catalog.guides }));
      }
      catalog.skills = new SkillRegistry([...packages.values()].map(item => item.skill), scope, catalog.guides,
        catalog.navigation, catalog.tutorials, packages);
      for (const id of ids) rows.push({ id, scope, state: "aprobado_local", active: true, author: "editor-de-prueba", reviewer: "revisor-de-prueba",
        payload: { version: "9.0.0", fingerprint: await policy.fingerprints(scope, id),
          terms: { origin: "Paquete sintético temporal", rights: "Fixture aislado de la prueba", license: "uso-interno-documentado" },
          verification: { build: policy.build, passed: true } } });
    }

    const web = createAssistantWeb();
    const users = new Map([["alice", "admin"], ["bob", "admin"], ["graduate", "graduate"]]);
    const findUser = async id => {
      if (!users.has(id)) return null;
      return { role: users.get(id), isActive: true, toSafeObject: () => ({ id, role: users.get(id), isActive: true }) };
    };
    const app = express();
    app.use(cookieSession({ name: "farol-test", keys: ["farol-conversation-fixture"] }));
    app.use(web.checkExpiry, makeLoadUser({ findById: findUser }));
    app.post("/fixture/session/:id", async (req, res) => {
      if (!users.has(req.params.id)) return res.sendStatus(404);
      await web.startSession(req, req.params.id);
      return res.sendStatus(204);
    });
    app.use("/api/asistente", assistantRoutes({ catalogs: { forScope: name => h.staged.get(name) }, service: h.service,
      studio: { publications: policy, refresh: async () => {}, capabilities: new Map() },
      actions: { orchestrator: h.orchestrator }, artifacts }, web, findUser));
    app.get("/admin.html", (_req, res) => res.send(`<!doctype html><html lang="es">
      <meta name="viewport" content="width=device-width, initial-scale=1"><title>Farol de prueba</title><body>
      <script src="/js/api.js"></script><script type="module">
        import { mountAssistant } from "/js/assistant.js";
        void mountAssistant(api.assistant);
      </script></body></html>`));
    app.use(express.static(fileURLToPath(new URL("../../frontend/", import.meta.url))));
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    return { h, rows, files, ids, users, policy, artifacts, origin: "http://127.0.0.1:" + server.address().port, async close() {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      await cleanup();
    } };
  } catch (error) {
    if (server?.listening) server.close();
    await cleanup();
    throw error;
  }
}
