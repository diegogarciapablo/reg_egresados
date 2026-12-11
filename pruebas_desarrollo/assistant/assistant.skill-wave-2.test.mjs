import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { posix } from "node:path";
import { inflateSync } from "node:zlib";
import { test } from "node:test";
import { parse } from "csv-parse/sync";
import { strFromU8, unzipSync } from "fflate";
import { readSheet } from "read-excel-file/node";
import { waveHarness } from "./skill-wave-fixtures.mjs";

import { publicationCases as cases } from "../../backend/src/application/assistant/skills/publicationFixtures.js";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const table = { columns: ["Grupo", "Valor"], rows: [["A", 5], ["A", null], ["B", 4]] };
const paragraph = "Texto de ensayo con tilde, ampersand & y símbolos < >.";
const document = { title: "Árbol de ensayo", paragraphs: [paragraph] };
const groupId = "admin.agrupar-tabla";

function officeParts(bytes) {
  const parts = Object.fromEntries(Object.entries(unzipSync(bytes)).map(([name, part]) => [name, strFromU8(part)]));
  assert.match(parts["[Content_Types].xml"], /<Types /);
  assert(parts["_rels/.rels"]);
  for (const [name, xml] of Object.entries(parts).filter(([name]) => name.endsWith(".rels"))) {
    const container = name === "_rels/.rels" ? "" : posix.dirname(posix.dirname(name));
    const targets = [...xml.matchAll(/Target="([^"]+)"/g)];
    assert(targets.length, name);
    for (const [, target] of targets) assert(parts[posix.normalize(posix.join(container, target))], name + " → " + target);
  }
  return parts;
}

async function verifyArtifact(result, extension, bytes) {
  assert(Buffer.isBuffer(bytes));
  assert.equal(result.filename, "farol." + extension);
  assert.equal(result.content, undefined);
  assert.equal(result.bytes, bytes.length);
  assert.equal(result.sha256, sha(bytes));
  if (extension === "csv") {
    assert.deepEqual(parse(bytes, { bom: true }), [["Nombre", "Valor"], ['A"B\nC', "' =2+3"], ["Muestra", "-1"]]);
  } else if (extension === "pdf") {
    const body = bytes.toString("latin1");
    assert.match(body, /^%PDF-/);
    const offset = Number(/startxref\s+(\d+)\s+%%EOF/.exec(body)?.[1]);
    assert.equal(body.slice(offset, offset + 4), "xref");
    const streams = [...body.matchAll(/\/Filter \/FlateDecode[^]*?\nstream\n([^]*?)\nendstream/g)]
      .map(match => inflateSync(Buffer.from(match[1], "latin1")).toString("latin1"));
    assert(streams.some(stream => stream.includes(" BT") || stream.startsWith("BT") || stream.includes("\nBT")));
    const text = streams.flatMap(stream => [...stream.matchAll(/<([0-9a-f]+)>/gi)])
      .map(([, hex]) => Buffer.from(hex, "hex").toString("latin1")).join("");
    assert(text.includes("Texto de ensayo"), "Texto de ensayo en el flujo de página");
  } else {
    const parts = officeParts(bytes);
    if (extension === "docx") {
      assert.match(parts["word/document.xml"], /Árbol de ensayo[\s\S]*ampersand &amp; y símbolos &lt; &gt;/);
    } else if (extension === "xlsx") {
      assert.deepEqual(await readSheet(bytes), [["Código", "Valor"], ["=2+3", 3], ["00&4", true]]);
      assert.doesNotMatch(parts["xl/worksheets/sheet1.xml"], /<f[\s>]/);
    } else {
      assert.match(parts["ppt/slides/slide1.xml"], /Plan &amp; alcance[\s\S]*Objetivo &lt;principal&gt;/);
      assert.match(parts["ppt/slides/slide2.xml"], /Siguiente[\s\S]*Una prueba/);
      assert.equal((parts["ppt/presentation.xml"].match(/<p:sldId /g) ?? []).length, 2);
    }
  }
}

test("La segunda ola ejecuta sus 20 consumidores y limita el contexto a la Skill seleccionada", async t => {
  const h = await waveHarness();
  const admin = h.staged.get("admin").skills;
  const samples = [];
  assert.equal(cases.length, 20);
  for (const [name, query, input, expected] of cases) await t.test(name, async () => {
    const id = "admin." + name;
    const metadata = admin.metadata(id);
    assert.equal(metadata.trial, true);
    assert.equal(metadata.active, false);
    assert.equal(metadata.evaluation, "pending-review");
    assert.equal(metadata.license, null);
    assert.equal(metadata.provenance.origin, "local-development");
    assert.deepEqual(metadata.declaredPermissions, ["sesion-activa", "rol-admin"]);
    assert.deepEqual(metadata.requiredTools, []);
    assert.equal(admin.skills.get(id).estado, "borrador");
    const response = await h.evaluate("admin", query, { data: { [id]: input } });
    assert.deepEqual(response.selected, [id]);
    const [result] = response.results;
    assert.equal(result.status, "ok", result.text);
    assert(result.measurement.instructionsBytes > 0);
    assert.equal(result.measurement.resourceBytes, 0);
    assert.equal(result.measurement.toolBytes, 0);
    assert(result.measurement.securityInputBudget <= result.measurement.localByteLimit);
    if (typeof expected === "string") await verifyArtifact(result.data, expected, h.artifacts.get(result.data.sha256));
    else assert.deepEqual(result.data, expected);
    samples.push({ selectorMs: response.measurement.selectorMs, totalMs: response.measurement.totalMs,
      contextBytes: result.measurement.contextBytes, instructionsBytes: result.measurement.instructionsBytes });
    const missing = await h.evaluate("admin", query);
    assert.equal(missing.results[0].status, "needs_input");
    assert.equal(missing.results[0].measurement.instructionsBytes, 0);
  });
  assert.equal([...h.staged.values()].reduce((total, catalog) => total + catalog.skills.skills.size, 0), 76);
  assert.equal([...h.staged.values()].reduce((total, catalog) => total + catalog.skills.trials.size, 0), 54);
  assert.deepEqual(h.calls, []);
  if (!samples.length) return;
  const stats = Object.fromEntries(Object.keys(samples[0]).map(key => {
    const sorted = samples.map(sample => sample[key]).toSorted((a, b) => a - b);
    return [key, { p95: sorted[Math.ceil(sorted.length * .95) - 1], max: sorted.at(-1) }];
  }));
  t.diagnostic(JSON.stringify(stats));
});

test("El selector estabilizado admite variantes y niega intenciones negativas, colisiones y cruces de permiso", async () => {
  const h = await waveHarness();
  for (const [query, ids] of [
    ["¿En qué consiste la exclusión de acciones prohibidas?", ["comprobar-restricciones"]],
    ["Aclárame cuáles son las operaciones restringidas en este ensayo", ["comprobar-restricciones"]],
    ["Haz un gráfco de los resultados agregados", ["especificar-grafico"]],
    ["Quiero grfaicos para el resumen agregado", ["especificar-grafico"]],
    ["No me interesa un gráfco", []],
    ["Evita listar las operaciones prohibidas", []],
    ["¿Para qué sirve un archivo Word?", []],
    ["Tengo un archivo Excel", []],
    ["Necesito instrucciones para generar un PDF", []],
    ["No quiero que generes un archivo PDF", []],
    ["¿Dónde está mi CV en PDF?", []],
    ["Genera un archivo Word y crea una presentación", ["generar-presentacion", "generar-word"]],
    ["Exporta a CSV y agrupa la tabla por rubro", ["agrupar-tabla", "exportar-csv"]],
  ]) {
    const response = await h.evaluate("admin", query);
    assert.deepEqual(response.selected.toSorted(), ids.map(id => "admin." + id).toSorted(), query);
  }
  for (const scope of ["publico", "graduados"]) {
    assert.deepEqual((await h.evaluate(scope, "Genera un documento Word")).selected, []);
  }
  await assert.rejects(h.evaluate("admin", "Agrupa la tabla", { actor: { id: "fixture", role: "graduate", active: true } }),
    { statusCode: 403 });
  const secret = await h.evaluate("admin", "Agrupa la tabla", { data: { [groupId]: { note: "persona@example.test" } } });
  assert.deepEqual(secret.selected, []);
  assert.equal(secret.rejected, true);
  const ordinary = h.staged.get("admin").skills.available(true);
  assert(!ordinary.some(skill => cases.some(([id]) => "admin." + id === skill.id)));
  const disabled = await waveHarness({ enable: false });
  assert.deepEqual((await disabled.evaluate("admin", "Genera un documento Word")).selected, []);
});

test("Las operaciones locales rechazan tablas inválidas, equivalencias ambiguas y archivos fuera de perfil", async () => {
  const h = await waveHarness();
  const run = async (name, input) => {
    const [, query] = cases.find(([id]) => id === name);
    return (await h.evaluate("admin", query, { data: { ["admin." + name]: input } })).results[0];
  };
  assert.equal((await run("agrupar-tabla", { table: { ...table, rows: [["A", "5"]] },
    groupBy: "Grupo", measure: "Valor" })).status, "needs_input");
  assert.equal((await run("generar-excel", { table: { ...table, rows: [["A"]] } })).status, "needs_input");
  assert.equal((await run("comparar-tablas", { before: table, after: table, key: "Grupo" })).status, "needs_input");
  assert.equal((await run("traducir-con-glosario", { text: "Term", from: "en", to: "es",
    terms: [{ source: "Term", target: "Término" }, { source: "term", target: "Voz" }] })).status, "needs_input");
  assert.equal((await run("generar-pdf", { ...document, paragraphs: ["漢字"] })).status, "needs_input");
  assert.equal((await run("generar-presentacion", { slides: Array(13).fill({ title: "Ejemplo", points: ["Ejemplo"] }) })).status,
    "needs_input");
  assert.equal((await run("verificar-integridad", { text: "árbol", expected: sha(" árbol ") })).data.matches, false);
});
