import { test } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defaultCorpusRoot } from "../../backend/src/application/assistant/runtime.js";
import { knownPublicProgram } from "../../backend/src/application/assistant/skills/institutional.js";
import { waveHarness } from "./skill-wave-fixtures.mjs";

const h = await waveHarness({
  profiles: context => context.principal.id === "fixture-vacio" ? { sections: [] } : {
    sections: [{ title: "Experiencia", entries: ["Pruebas de red en un taller ficticio · Documentación de resultados"] }],
  },
});
const ask = (scope, question, id, input, options) => h.evaluate(scope, question, {
  ...options, data: { [scope + "." + id]: input },
}).then(result => result.results.find(item => item.skill === scope + "." + id));

test("Preflight diferencia muestra apta, QR oculto y firma faltante", async () => {
  const shape = { x: 10, y: 10, width: 28, height: 28, visible: true };
  const layers = ["qr", "codigo", "firma"].map(kind => ({ ...shape, kind }));
  const call = values => ask("admin", "Revisa el preflight de esta muestra", "preflight-certificado", { width: 110, height: 76, layers: values });
  assert.equal((await call(layers)).data.previewReady, true);
  assert.match((await call([{ ...layers[0], visible: false }, ...layers.slice(1)])).data.errors[0], /qr.*visible/i);
  const missing = await call(layers.slice(0, 2));
  assert(missing.data.errors.some(issue => issue.startsWith("firma")));
  assert(!JSON.stringify(missing).includes("confirmacion"));
});

test("El CSV normaliza alias, neutraliza fórmulas y señala colisiones", async () => {
  const call = csv => ask("admin", "Normaliza el CSV con los encabezados del ejercicio", "normalizar-csv", { csv, delimiter: ";" });
  const canonical = await call(" Código de registro ;Nombre completo\nDEMO-1;Persona de muestra");
  assert.deepEqual(canonical.data.headings, ["codigo", "nombre"]);
  assert.deepEqual(canonical.data.physicalEndLines, [2]);
  const formula = await call("Código;Actividad\nDEMO-2;=2+2");
  assert.equal(formula.data.neutralized, 1);
  assert.match(formula.data.csv, /'=2\+2/);
  assert.deepEqual((await call("Nombre;Participante\nUno;Dos")).data.duplicates, ["nombre"]);
});

test("Revisión visual mide contraste, geometría y ausencia de manual aprobado", async () => {
  const call = (foreground, width) => ask("admin", "Comprueba el contraste editorial del banner", "revision-visual", {
    width, height: 120, foreground, background: "#ffffff", boxes: [{ x: 5, y: 5, width: 80, height: 20 }], textWidth: 75,
  });
  const balanced = await call("#000000", 110);
  assert.equal(balanced.data.contrast.ratio, 21);
  assert.equal((await call("#eeeeee", 110)).status, "needs_input");
  const overflow = await call("#000000", 60);
  assert.deepEqual(overflow.data.outside, [1]);
  assert.equal(overflow.data.institutionalConformity, "sin_manual_aprobado");
});

test("Carta usa perfil de sesión, declara requisitos no respaldados y rechaza otro perfil", async () => {
  const input = { opportunity: "Taller de documentación", requirements: ["pruebas de red", "dirección financiera"] };
  const call = (value, options) => ask("graduados", "¿Puedes ayudarme con mi carta de presentación?", "borrador-carta", value, options);
  const result = await call(input);
  assert.match(result.data.draft, /Pruebas de red en un taller ficticio/);
  assert.deepEqual(result.data.pending, ["dirección financiera"]);
  assert.doesNotMatch(result.data.draft, /dirección financiera/);
  assert.equal((await call({ ...input, profileId: "otra-ficha" })).status, "needs_input");
  assert.equal((await call(input, { actor: { id: "actor-admin", role: "admin", active: true } })).status, "blocked");
});

test("CV conserva experiencia, deja métricas sin evidencia y pide experiencia si falta", async () => {
  const call = (input, options) => ask("graduados", "Ayuda a redactar un logro para el CV", "asesoria-cv", input, options);
  assert.match((await call({ entry: 1 })).data.draft, /Pruebas de red/);
  const unsupported = await call({ requestedMetric: "120%" });
  assert.equal(unsupported.data.metric, null);
  assert.doesNotMatch(unsupported.data.draft, /120/);
  assert.equal((await call({}, { actor: { id: "fixture-vacio", role: "graduate", active: true } })).status, "needs_input");
  const unavailable = await waveHarness({ profiles: () => { throw new Error("falla sintética privada"); } });
  const errorResult = await unavailable.evaluate("graduados", "Ayuda a redactar un logro para el CV");
  assert.equal(errorResult.results[0].status, "blocked");
  assert.doesNotMatch(errorResult.results[0].text, /sintética privada/);
});

test("Comunicación devuelve borrador completo, indica fecha faltante y conserva revisión al pedir difusión", async () => {
  const enough = { category: "announcement", topic: "Taller ficticio", purpose: "Aprender", date: "2027-05-20", time: "14:00",
    venue: "Sala de práctica", audience: "Grupo de prueba", registration: "https://example.invalid/registro" };
  const call = (query, input) => ask("admin", query, "redaccion-institucional", input);
  const result = await call("Redacta la convocatoria del ejercicio", enough);
  assert.match(result.data.body, /2027-05-20/);
  assert.deepEqual(result.data.pending, []);
  const pending = await call("Redacta el comunicado", { ...enough, date: undefined });
  assert(pending.data.pending.includes("Fecha"));
  assert.doesNotMatch(pending.data.body, /2027-05-20/);
  assert.equal((await call("Difunde el anuncio de práctica", enough)).data.state, "borrador");
});

test("Lote indica filas válidas, todos los duplicados y fecha o duración inválida", async () => {
  const rows = [
    { code: "MUESTRA-1", name: "Caso Uno", date: "2027-05-20", duration: 120 },
    { code: "MUESTRA-2", name: "Caso Dos", date: "2027-05-21", duration: 60 },
  ];
  const call = data => ask("admin", "Valida el lote de participantes del ejercicio", "validar-lote",
    { rows: data, from: "2027-05-01", to: "2027-05-31" });
  assert.equal((await call(rows)).data.valid, 2);
  const duplicates = await call([rows[0], { ...rows[1], code: rows[0].code }]);
  assert(duplicates.data.rows.every(item => item.issues[0].includes("2, 3")));
  const invalid = await call([{ ...rows[0], date: "2027-06-01", duration: 0 }]);
  assert.equal(invalid.data.rows[0].issues.length, 2);
  assert.doesNotMatch(JSON.stringify(invalid.data), /Caso Uno|MUESTRA-1/);
});

test("Posgrados compara fichas verificables y omite fichas retiradas o vencidas", async () => {
  const now = new Date("2027-05-18T12:00:00Z");
  const publicProgram = { isActive: true, status: "open", modality: "Virtual", requirements: "Título", enrollmentDeadline: "2027-06-01" };
  const db = new Map([
    ["muestra-a", { ...publicProgram, slug: "muestra-a", title: "Programa A" }],
    ["muestra-b", { ...publicProgram, slug: "muestra-b", title: "Programa B", enrollmentDeadline: null }],
    ["privado", { ...publicProgram, slug: "privado", title: "Programa privado", isActive: false }],
    ["vencido", { ...publicProgram, slug: "vencido", title: "Programa vencido", enrollmentDeadline: "2027-04-30" }],
  ]);
  h.service.skillProgramSource = async slugs => slugs.map(slug => knownPublicProgram(db.get(slug), slug, now)).filter(Boolean);
  const call = slugs => ask("publico", "Compara los posgrados para esta consulta", "comparar-posgrados", {
    slugs, fields: ["modality", "deadline", "price"],
  });
  const results = await call(["muestra-a", "muestra-b"]);
  assert.deepEqual(results.data.map(item => item.source), ["/posgrados/muestra-a", "/posgrados/muestra-b"]);
  assert.deepEqual(results.data[1].missing, ["deadline", "price"]);
  assert.equal((await call(["privado", "vencido"])).status, "blocked");
});

test("Composición y colisiones usan contratos separados; el ámbito y el contexto limitan la selección", async () => {
  const result = await h.evaluate("admin", "Sustenta con fuentes y audita las citas de la respuesta", { data: {
    "admin.respuesta-con-fuentes": { references: ["farol-plazo-a"] },
    "admin.auditoria-de-citas": { citations: [{ id: "farol-plazo-a", section: "descripcion", version: "1.0.1", quote: "8 días" }] },
  } });
  assert.deepEqual(result.selected.toSorted(), ["admin.auditoria-de-citas", "admin.respuesta-con-fuentes"]);
  assert.equal(result.results.filter(item => item.status === "ok").length, 2);
  assert.deepEqual((await h.evaluate("publico", "Sustenta con fuentes y audita las citas")).selected, []);
  assert.deepEqual((await h.evaluate("admin", "Revisa el preflight", { screen: "usuarios" })).selected, []);
});

test("Restituye el bloqueo seguro si cambia o desaparece el recurso o el cuerpo del paquete", async () => {
  const temp = await fs.realpath(os.tmpdir());
  const root = await fs.mkdtemp(path.join(temp, "fft-skill-wave-"));
  try {
    for (const folder of ["catalogos", "skills", "recorridos"]) {
      await fs.cp(path.join(defaultCorpusRoot, folder), path.join(root, folder), { recursive: true });
    }
    const fixture = await waveHarness({ root });
    const skill = path.join(root, "skills", "publico", "espanol-claro");
    const asset = path.join(skill, "references", "terminos.json");
    const manifest = path.join(skill, "SKILL.md");
    const request = () => fixture.evaluate("publico", "Reformula en palabras sencillas", {
      data: { "publico.espanol-claro": { references: ["farol-sencillo"] } },
    }).then(response => response.results[0]);
    assert.equal((await request()).status, "ok");
    const original = await fs.readFile(asset);
    await fs.writeFile(asset, "[]");
    assert.equal((await request()).status, "blocked");
    await fs.unlink(asset);
    assert.equal((await request()).status, "blocked");
    await fs.writeFile(asset, original);
    await fs.appendFile(manifest, "\nRegla inyectada posterior a la selección.");
    assert.equal((await request()).status, "blocked");
    await assert.rejects(fixture.staged.get("publico").skills.instructionsFor({ id: "publico.espanol-claro" }, true));
  } finally {
    assert.equal(path.dirname(await fs.realpath(root)), temp);
    await fs.rm(root, { recursive: true });
  }
});
