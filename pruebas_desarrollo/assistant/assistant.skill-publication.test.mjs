import assert from "node:assert/strict";
import { mkdir, mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { parse } from "csv-parse/sync";
import { strFromU8, unzipSync } from "fflate";
import { readSheet } from "read-excel-file/node";
import { loadAgentSkill } from "../../backend/src/application/assistant/agentSkillFormat.js";
import { agents } from "../../backend/src/application/assistant/agents/AgentOrchestrator.js";
import { assistantPool, labHost } from "../../backend/src/adapters/persistence/postgres/assistant/roles.js";
import { StudioStore } from "../../backend/src/adapters/persistence/postgres/assistant/StudioStore.js";
import { SkillRegistry } from "../../backend/src/application/assistant/registries.js";
import { SkillConsumer } from "../../backend/src/application/assistant/skills/SkillConsumer.js";
import { ArtifactStore, artifactSettings, describeArtifact } from "../../backend/src/application/assistant/skills/ArtifactStore.js";
import { publicationInput, SkillPublication } from "../../backend/src/application/assistant/skills/publication.js";
import { firstWaveCases, firstWaveSources } from "../../backend/src/application/assistant/skills/publicationFirstWave.js";
import { publicationCases } from "../../backend/src/application/assistant/skills/publicationFixtures.js";
import { thirdWaveCases } from "../../backend/src/application/assistant/skills/publicationThirdWave.js";
import { scopePermissions } from "../../backend/src/application/assistant/policy.js";
import { loadDocumentFonts } from "../../backend/src/application/assistant/skills/trialBuild.js";
import { waveHarness } from "./skill-wave-fixtures.mjs";

const editor = new Set(["consultar", "editar", "evaluar"]);
const reviewer = new Set(["consultar", "aprobar", "publicar"]);
const terms = { origin: "Inventario sintético A", rights: "Autorización sintética A", license: "uso-interno-documentado" };
const id = "admin.generar-pdf";

test("22A ofrece 54 casos de publicación y verifica en aislamiento las muestras autorizadas de las tres olas", async () => {
  const h = await waveHarness();
  h.service.retriever.approved = () => assert.fail("La verificación consultó el repositorio operativo.");
  h.service.skillProgramSource = () => assert.fail("La verificación consultó el catálogo operativo.");
  const policy = new SkillPublication({
    store: { packageRows: async () => [] }, catalogFor: scope => h.staged.get(scope), service: h.service, build: "sintetico-21c",
  });
  const packages = (await Promise.all([...h.staged.keys()].map(scope => policy.list(scope, "editor", editor)))).flat();
  assert.equal(packages.length, 54);
  const fixtureIds = new Set([...firstWaveCases.map(([id]) => id),
    ...[...publicationCases, ...thirdWaveCases].map(([name]) => "admin." + name)]);
  assert.deepEqual(new Set(packages.map(item => item.id)), fixtureIds);
  for (const item of packages) {
    assert.equal(item.state, "borrador", item.id);
    assert.equal(item.active, false, item.id);
    assert.equal(item.license, null, item.id);
    assert.equal(item.provenance.origin, "local-development", item.id);
    assert.match(item.provenance.candidate, /^(fft|alumni)\./);
    assert.deepEqual(item.declaredPermissions, scopePermissions[item.scope], item.id);
    assert.deepEqual(item.actions, ["verificar"], item.id);
    assert(item.blockers.includes("Faltan referencias de procedencia y derechos de uso."));
    assert(item.blockers.includes("Falta aprobación humana."));
  }
  const tested = [];
  const office = new Set(["docx", "xlsx", "pptx"]);
  const callable = [...firstWaveCases.map(([id]) => id),
    ...[...publicationCases, ...thirdWaveCases].filter(([, , , expected]) => !office.has(expected)).map(([name]) => "admin." + name)];
  for (const id of callable) {
    const scope = id.split(".")[0];
    const proof = await policy.verify(scope, id, await policy.fingerprints(scope, id));
    assert.equal(proof.case, "sintetico:" + id);
    assert.equal(proof.passed, true);
    tested.push(proof.case);
  }
  assert.equal(new Set(tested).size, 51);
  await assert.rejects(policy.verify("publico", "admin.extraccion-estructurada", "a".repeat(64)), { status: 409 });
  const principal = { id: "fixture", active: true, role: "admin" };
  const sources = firstWaveSources("graduados", principal);
  await assert.rejects(sources.orchestrator.readForSkill("graduate.get_own_profile", sources.actionContext, "graduate"),
    { statusCode: 403 });
  assert.deepEqual(h.calls, []);
});

test("21C exige revisión independiente y derechos de uso para habilitar en los tres ámbitos", async () => {
  const h = await waveHarness();
  const build = "sintetico-21c";
  const rows = [];
  const policy = new SkillPublication({
    store: {
      packageRows: async (scope, id) => rows.filter(row => row.scope === scope && (!id || row.id === id)),
      transaction: action => action(null),
      updatePackage: () => assert.fail("Se habilitó o aprobó un paquete sin cumplir los requisitos."),
    },
    catalogFor: scope => h.staged.get(scope), service: h.service, build,
  });
  for (const scope of h.staged.keys()) {
    const items = await policy.list(scope, "editor", editor);
    for (const item of items) {
      rows.push({ id: item.id, scope, revision: 1, author: "editor", reviewer: "reviewer", state: "aprobado_local",
        active: true, payload: { version: item.version, fingerprint: "a".repeat(64), verification: { build, passed: true } } });
    }
  }
  for (const scope of h.staged.keys()) assert.equal((await policy.active(scope)).size, 0);
  for (const row of rows) {
    row.payload.terms = terms;
    row.reviewer = row.author;
  }
  for (const scope of h.staged.keys()) assert.equal((await policy.active(scope)).size, 0);

  for (const scope of h.staged.keys()) {
    const row = rows.find(item => item.scope === scope);
    row.payload.fingerprint = await policy.fingerprints(scope, row.id);
    row.active = false;
    const request = { scope, id: row.id, revision: 1 };
    const action = (name, actor = "reviewer") => policy.transition(
      publicationInput.parse({ ...request, action: name }), actor, reviewer, () => true);
    await assert.rejects(action("habilitar"), { status: 409 });
    row.state = "revision";
    row.reviewer = null;
    await assert.rejects(action("habilitar"), { status: 409 });
    await assert.rejects(action("aprobar", row.author), { status: 409 });
    row.payload.terms = { ...terms, rights: "" };
    await assert.rejects(action("aprobar"), { status: 409 });
    assert.throws(() => publicationInput.parse({ ...request, action: "enviar" }));
  }
  await assert.rejects(policy.transition(
    publicationInput.parse({ scope: "admin", id: "admin.aprendizaje", action: "habilitar", revision: 1 }),
    "reviewer", reviewer, () => true), { status: 404 });
});

async function publicationFixture(t) {
  const harness = await waveHarness();
  const catalog = harness.staged.get("admin");
  const root = await mkdtemp(path.join(tmpdir(), "farol-test-"));
  const file = path.join(root, "SKILL.md");
  const references = path.join(root, "references");
  const resource = path.join(references, "example.txt");
  const evidence = "Referencia sintética";
  const checksum = createHash("sha256").update(evidence).digest("hex");
  await mkdir(references);
  await writeFile(resource, evidence);
  const text = [
    "---", "name: generar-pdf", 'description: "Paquete sintético de publicación."',
    "metadata:", "  origin: local-development", "  candidate: fft.publication-test", "  version: '8.0.0'",
    "  modules: gestion", "  agents: orchestrator", "  intents: administrativa, informativa", "  triggers: documento pdf, archivo pdf",
    "  permissions: sesion-activa, rol-admin", "  resources: references/example.txt=" + checksum,
    "---", "", "## Contrato operativo", "", "```json",
    JSON.stringify({ strategy: id, limit: 1 }), "```", "",
  ].join("\n");
  await writeFile(file, text);
  t.after(async () => {
    await unlink(resource);
    await unlink(file);
    await rmdir(references);
    await rmdir(root);
  });
  const loaded = await loadAgentSkill({ root, relative: "", directory: "generar-pdf", scope: "admin", agents, guides: catalog.guides });
  catalog.skills = new SkillRegistry([loaded.skill], "admin", catalog.guides, catalog.navigation, catalog.tutorials, new Map([[id, loaded]]));
  const rows = [];
  const audit = [];
  const store = {
    transaction: action => action(null),
    packageRows: (scope, key) => rows.filter(row => row.scope === scope && (!key || row.id === key)).toReversed(),
    createVersion: async (input, base, author, db, validate, action) => {
      const row = { ...input, payload: await validate(input, db, action), author, state: "borrador", active: false, revision: rows.length + 1 };
      rows.push(row);
      audit.push(action);
      return row;
    },
    updatePackage: (row, action, state, active, actor) => {
      Object.assign(row, { state, active, ...(action === "skill_aprobar" ? { reviewer: actor } : {}) });
      audit.push(action);
      return row;
    },
  };
  const policy = new SkillPublication({ store, catalogFor: scope => harness.staged.get(scope), service: harness.service, build: "sintetico" });
  return { policy, audit, file, text, resource, evidence,
    run(action, revision, role = editor, actor = "editor", current = true, scope = "admin") {
    const input = publicationInput.parse({ scope, id, action, revision, ...(action === "enviar" ? { terms } : {}) });
    return policy.transition(input, actor, role, () => current);
  }, execute() {
    return policy.active("admin").then(publications => harness.evaluate("admin", "Genera un documento PDF", {
      data: { [id]: { title: "Ensayo", paragraphs: ["Una frase"] } }, publications,
      allowed: (id, publication) => policy.allowed("admin", id, publication),
    }));
  } };
}

test("Publicación local de un paquete sintético: revisión separada, ejecución, deshabilitación y revocación", async t => {
  const h = await publicationFixture(t);
  assert.deepEqual((await h.execute()).selected, []);
  await assert.rejects(h.run("verificar", undefined, reviewer, "reviewer"), { status: 403 });
  await assert.rejects(h.run("verificar", undefined, editor, "editor", true, "publico"), { status: 404 });
  const check = await h.run("verificar");
  assert.equal(check.payload.verification.passed, true);
  assert.equal(check.state, "borrador");
  assert.match(check.payload.fingerprint, /^[a-f0-9]{64}$/);
  const review = await h.run("enviar", check.revision);
  assert.equal(review.state, "revision");
  await assert.rejects(h.run("aprobar", review.revision, reviewer, "editor"), { status: 409 });
  await assert.rejects(h.run("aprobar", review.revision, reviewer, "reviewer", false), { status: 409 });
  await assert.rejects(h.run("habilitar", review.revision, reviewer, "reviewer"), { status: 409 });
  await h.run("aprobar", review.revision, reviewer, "reviewer");
  assert.deepEqual((await h.execute()).selected, []);
  await h.run("habilitar", review.revision, reviewer, "reviewer");
  assert.equal((await h.execute()).results[0].status, "ok");
  assert.equal((await h.policy.list("admin", "reviewer", reviewer))[0].active, true);
  await h.run("deshabilitar", review.revision, reviewer, "reviewer");
  assert.deepEqual((await h.execute()).selected, []);
  await h.run("habilitar", review.revision, reviewer, "reviewer");
  await h.run("revocar", review.revision, reviewer, "reviewer");
  assert.deepEqual((await h.execute()).selected, []);
  assert.equal(await h.policy.allowed("admin", id), false);
  await assert.rejects(h.run("habilitar", review.revision, reviewer, "reviewer"), { status: 409 });
  await assert.rejects(h.run("verificar"), { status: 409 });
  await writeFile(h.file, h.text + "\nOtra versión del cuerpo.\n");
  await h.run("verificar");
  await writeFile(h.file, h.text);
  assert.equal(await h.policy.allowed("admin", id), false);
  assert.deepEqual(h.audit, ["skill_verificar", "skill_evidencia", "skill_enviar", "skill_aprobar", "skill_habilitar",
    "skill_deshabilitar", "skill_habilitar", "skill_revocar", "skill_verificar"]);
});

test("Los cambios del cuerpo, manifiesto o recursos invalidan una aprobación efectiva", async t => {
  const h = await publicationFixture(t);
  const check = await h.run("verificar");
  const review = await h.run("enviar", check.revision);
  await h.run("aprobar", review.revision, reviewer, "reviewer");
  await h.run("habilitar", review.revision, reviewer, "reviewer");
  assert.deepEqual((await h.execute()).selected, [id]);
  await writeFile(h.resource, "Recurso modificado");
  assert.deepEqual((await h.execute()).selected, []);
  assert.equal(await h.policy.fingerprints("admin", id), null);
  await writeFile(h.resource, h.evidence);
  await writeFile(h.file, h.text + "\nTexto retocado.\n");
  assert.deepEqual((await h.execute()).selected, []);
  assert.equal((await h.policy.list("admin", "reviewer", reviewer))[0].state, "borrador");
  await assert.rejects(h.run("habilitar", review.revision, reviewer, "reviewer"), { status: 409 });
  const another = await h.run("verificar");
  assert.notEqual(another.payload.fingerprint, check.payload.fingerprint);
  assert.equal(h.audit.at(-2), "skill_invalidar");
  await writeFile(h.file, h.text.replace("8.0.0", "8.0.1"));
  assert.equal(await h.policy.fingerprints("admin", id), null);
  assert.deepEqual((await h.execute()).selected, []);
});

test("PostgreSQL reutiliza versiones y auditoría con una revisión sintética en transacción revertida", {
  skip: !process.env.ASSISTANT_AI_STUDIO_PASSWORD || process.env.ASSISTANT_MODE !== "laboratorio",
}, async () => {
  const pool = assistantPool({ host: labHost, user: "ai_studio", password: process.env.ASSISTANT_AI_STUDIO_PASSWORD, max: 1 });
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const store = new StudioStore(pool);
    const scope = "admin";
    const author = randomUUID();
    const actor = randomUUID();
    const input = { scope, kind: "skill", id: "admin.prueba-21b-" + randomUUID() };
    const payload = { type: "farol_skill_package" };
    const row = await store.createVersion(input, null, author, db, () => payload, "skill_verificar");
    assert.equal((await store.packageRows(scope, input.id, db)).length, 1);
    const approved = await store.updatePackage(row, "skill_aprobar", "aprobado_local", false, actor, db);
    assert.equal(approved.reviewer, actor);
    await store.updatePackage(approved, "skill_habilitar", "aprobado_local", true, actor, db);
    assert((await store.active(scope, db)).some(version => version.id === input.id));
    await store.updatePackage(approved, "skill_revocar", "retirado", false, actor, db);
    assert(!(await store.active(scope, db)).some(version => version.id === input.id));
    const { rows } = await db.query("SELECT action FROM assistant_studio.audit WHERE object_id=$1", [input.id]);
    assert.deepEqual(rows.map(row => row.action).sort(),
      ["skill_verificar", "skill_aprobar", "skill_habilitar", "skill_revocar"].sort());
  } finally {
    await db.query("ROLLBACK");
    db.release();
    await pool.end();
  }
});

test("Entrega de archivos: tipo, nombre fijo, sesión, rol, ámbito, revocación, tamaño y vencimiento", async () => {
  let now = 10;
  const store = new ArtifactStore({ ...artifactSettings({}), maxBytes: 1024, totalBytes: 2048, ttlMs: 100, now: () => now });
  const owner = { principal: { active: true, role: "admin", id: "fixture" }, scope: "admin", binding: "one", isCurrent: () => true };
  const artifact = { extension: "csv", buffer: Buffer.from("\uFEFFDatos\r\n") };
  const metadata = describeArtifact(artifact.extension, artifact.buffer);
  assert.equal(describeArtifact("../x", artifact.buffer), null);
  assert.equal(describeArtifact("pdf", artifact.buffer), null);
  assert.equal(describeArtifact("csv", Buffer.from([0xef, 0xbb, 0xbf, 0xff])), null);
  assert.equal(store.put({ buffer: Buffer.alloc(1025) }, metadata, owner, {}), null);
  const { downloadId } = store.put(artifact, metadata, owner, { approval: "fixture" });
  const check = async permission => permission.approval === "fixture";
  assert((await store.get(downloadId, owner, check)).buffer.equals(artifact.buffer));
  assert.equal(await store.get(downloadId, { ...owner, binding: "two" }, check), null);
  assert.equal(await store.get(downloadId, { ...owner, scope: "graduados" }, check), null);
  assert.equal(await store.get(downloadId, { ...owner, principal: { ...owner.principal, id: "otra" } }, check), null);
  assert.equal(await store.get(downloadId, { ...owner, principal: { ...owner.principal, role: "graduate" } }, check), null);
  assert.equal(await store.get(downloadId, { ...owner, isCurrent: () => false }, check), null);
  assert.equal(await store.get(downloadId, owner, () => false), null);
  now += 100;
  assert.equal(await store.get(downloadId, owner, check), null);
  assert.equal(store.bytes, 0);
});

test("Archivos ampliados: componentes OOXML, fórmulas neutralizadas, páginas y presupuesto separado", async t => {
  const h = await waveHarness();
  const run = async (name, query, input) => {
    const id = "admin." + name;
    const result = (await h.evaluate("admin", query, { data: { [id]: input } })).results[0];
    assert.equal(result.status, "ok", result.text);
    assert.equal(result.data.content, undefined);
    return { ...result, buffer: h.artifacts.get(result.data.sha256) };
  };
  const table = { columns: ["Código", "Monto"], rows: [["=5+5", 5.25]] };
  const word = await run("generar-word", "Genera un documento Word", { title: "Portada", blocks: [
    { type: "heading", level: 1, text: "Sección" }, { type: "paragraph", text: "<literal>" },
    { type: "list", ordered: true, items: ["Uno", "Dos"] }, { type: "table", table },
  ] });
  const docx = unzipSync(word.buffer);
  assert.match(strFromU8(docx["word/document.xml"]), /outlineLvl[\s\S]+&lt;literal&gt;[\s\S]+w:numPr[\s\S]+w:tblGrid/);
  assert.match(strFromU8(docx["word/numbering.xml"]), /decimal/);
  assert.equal(describeArtifact("xlsx", word.buffer), null);
  const xlsx = await run("generar-excel", "Genera un libro Excel", { sheets: [
    { name: "Resumen", table }, { name: "Detalle", table, decimals: true },
  ] });
  assert.deepEqual(await readSheet(xlsx.buffer, "Detalle"), [["Código", "Monto"], ["=5+5", 5.25]]);
  assert.match(strFromU8(unzipSync(xlsx.buffer)["xl/worksheets/sheet2.xml"]), /state="frozen"[\s\S]+<c r="B2" s="2"/);
  const pptx = await run("generar-presentacion", "Arma una presentación", { slides: Array.from({ length: 8 }, (_, index) =>
    ({ title: "Sección " + (index + 1), blocks: [{ type: "paragraph", text: "Texto" }, { type: "bullets", items: ["Lista"] }] })) });
  assert.match(strFromU8(unzipSync(pptx.buffer)["ppt/slides/slide8.xml"]), /Sección 8[\s\S]+Lista/);
  assert(pptx.data.bytes > 7200);
  const csv = await run("exportar-csv", "Exporta a CSV", { table: { columns: ["Entrada"], rows: [["\u200B=cmd"], ["\ttexto"], ["＝1+1"]] } });
  assert.deepEqual(parse(csv.buffer, { bom: true }), [["Entrada"], ["'\u200B=cmd"], ["'\ttexto"], ["'＝1+1"]]);
  const query = "Genera un archivo PDF";
  const input = { title: "Índice", paragraphs: Array(14).fill(("Texto paginado con evaluación y medición. ").repeat(20).trim()) };
  const latin = await run("generar-pdf", query, input);
  h.service.skillConsumer = new SkillConsumer({ documentFonts: await loadDocumentFonts() });
  const embedded = await run("generar-pdf", query, input);
  assert.match(embedded.buffer.toString("latin1"), /\/Type \/Pages\s+\/Count [2-9]/);
  assert(embedded.data.bytes > latin.data.bytes);
  assert.equal(embedded.measurement.contextBytes, latin.measurement.contextBytes);
  t.diagnostic(JSON.stringify({ pptxBytes: pptx.data.bytes, pdfLatin: latin.data.bytes, pdfEmbedded: embedded.data.bytes,
    sameContext: embedded.measurement.contextBytes }));
});
