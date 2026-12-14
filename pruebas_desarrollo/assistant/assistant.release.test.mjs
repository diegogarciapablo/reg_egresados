import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { stageRelease, verifyFiles } from "../../backend/scripts/farolRelease.js";
import { PgKnowledgeRepository } from "../../backend/src/adapters/persistence/postgres/assistant/PgKnowledgeRepository.js";

test("H-03 conserva dos instantáneas e identifica cualquier cambio en código o recursos", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "farol-release-"));
  const source = path.join(root, "host");
  const write = async (file, content) => {
    const target = path.join(source, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  };
  await write("docker/Dockerfile.farol", "# Sintético\n");
  await write("package.json", "{}");
  await write("package-lock.json", "{}");
  await write("backend/migrations/001_fixture.sql", "SELECT 1;\n");
  await write("backend/migrations/assistant/020_fixture.sql", "SELECT 1;\n");
  for (const file of ["assistantLab", "assistantWebLab", "farolRelease", "ingest_assistant", "migrate", "seed_certificate_defaults", "refine_certificate_defaults"]) {
    await write(`backend/scripts/${file}.js`, "// Sintético\n");
  }
  await write("docs/asistente/catalogos/publico.json", "{}");
  await write("backend/scripts/assistantWebLabFixtures.js", "credencial ficticia excluida");
  await write("backend/src/app.js", "export const version = 'a';\n");
  await write("frontend/index.html", "<p>a</p>\n");
  await write("backend/multimedia/institucional.png", "excluido");
  await write("frontend/.env", "VALOR_FICTICIO=excluido");
  await write("docs/asistente/evaluacion/ficticio.json", "excluido");
  const baseImage = "sha256:" + "1".repeat(64);
  const first = path.join(root, "a");
  const second = path.join(root, "b");
  const a = await stageRelease({ source, target: first, version: "sintetica-a", baseImage });
  await write("backend/src/app.js", "export const version = 'b';\n");
  await write("frontend/index.html", "<p>b</p>\n");
  const b = await stageRelease({ source, target: second, version: "sintetica-b", baseImage });
  assert.notEqual(a.files["backend/src/app.js"], b.files["backend/src/app.js"]);
  assert.notEqual(a.files["frontend/index.html"], b.files["frontend/index.html"]);
  assert.equal(a.files["package-lock.json"], b.files["package-lock.json"]);
  assert(!Object.keys(a.files).some(file => /institucional|\.env|evaluacion|assistantWebLabFixtures/.test(file)));
  await verifyFiles(path.join(first, "app"), a.files);
  assert.match(await readFile(path.join(first, "app/backend/src/app.js"), "utf8"), /'a'/);
  await writeFile(path.join(first, "app/frontend/index.html"), "<p>alterado</p>");
  await assert.rejects(verifyFiles(path.join(first, "app"), a.files), /frontend\/index.html/);
});

test("H-03 el índice detecta una versión o un fragmento distinto aunque la guía conserve su ID", async () => {
  const guide = { metadata: { id: "pub-ficticia", titulo: "Prueba", version: "1.0.0", modulo: "portada", estado: "aprobada" },
    destination: "inicio", hash: "versión-uno", fragments: [{ section: "descripcion", ordinal: 1, heading: "Resumen", content: "Texto original" }] };
  const row = { id: "pub-ficticia", title: "Prueba", version: "1.0.0", module: "portada", status: "aprobada", destination: "inicio",
    hash: "versión-uno", section: "descripcion", ordinal: 1, heading: "Resumen", content: "Texto original", vector_ok: true };
  let rows = [row];
  const repository = new PgKnowledgeRepository({ query: async () => ({ rows }) }, "publico", { evaluation: true });
  assert.deepEqual(await repository.verifyIndex([guide]), { documents: 1, fragments: 1 });
  for (const change of [{ hash: "versión-dos" }, { content: "Contenido distinto" }, { vector_ok: false }]) {
    rows = [{ ...row, ...change }];
    await assert.rejects(repository.verifyIndex([guide]), /pub-ficticia/);
  }
  rows = [row, { ...row, id: "extra" }];
  await assert.rejects(repository.verifyIndex([guide]), /extra/);
});
