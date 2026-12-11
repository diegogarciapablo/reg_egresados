import { test } from "node:test";
import assert from "node:assert/strict";
import { waveHarness } from "./skill-wave-fixtures.mjs";

const h = await waveHarness();
const ask = (question, id, input, options) => h.evaluate("admin", question, {
  ...options, data: { ["admin." + id]: input },
}).then(result => result.results.find(item => item.skill === "admin." + id));
const task = (id, dependencies = [], acceptance = "Revisar evidencia") => ({ id, title: "Entregar " + id, dependencies, acceptance });

test("Planifica tres entregables, solicita criterios y rechaza ciclos", async () => {
  const call = deliverables => ask("¿Cómo ordeno estas dependencias en una hoja de ruta?", "plan-estructurado", { deliverables });
  assert.deepEqual((await call([task("envio", ["revision"]), task("borrador"), task("revision", ["borrador"])])).data.map(x => x.id),
    ["borrador", "revision", "envio"]);
  assert.deepEqual((await call([{ ...task("borrador"), acceptance: undefined }])).data.incomplete, ["borrador"]);
  assert.equal((await call([task("revision", ["borrador"]), task("borrador", ["revision"])])).status, "blocked");
});

test("Autorrevisa coincidencia, divergencia de fecha y requisitos ausentes", async () => {
  const call = draft => ask("Revisa el borrador contra mi encargo", "autorrevision", {
    expected: { topic: "Práctica", date: "2027-01-10", required: ["aula"] }, draft,
  });
  assert.equal((await call({ topic: "Práctica", date: "2027-01-10", body: "El aula abre temprano" })).status, "ok");
  const divergent = await call({ topic: "Práctica", date: "2027-01-11", body: "El aula abre temprano" });
  assert.deepEqual(divergent.data[1], { field: "date", status: "divergente", expected: "2027-01-10", observed: "2027-01-11" });
  const incomplete = await call({ body: "Lugar pendiente" });
  assert.equal(incomplete.status, "needs_input");
  assert(incomplete.data.every(item => item.status === "faltante"));
});

test("Audita citas exactas, versiones incompatibles y referencias ajenas", async () => {
  const citation = { id: "farol-plazo-a", version: "1.0.1", section: "descripcion", quote: "Plazo: 8 días." };
  const call = citations => ask("Audita las citas y su vigencia", "auditoria-de-citas", { citations });
  assert.equal((await call([citation])).data[0].status, "respaldada");
  assert.equal((await call([{ ...citation, version: "1.0.0" }])).data[0].status, "version_distinta");
  const foreign = await call([{ ...citation, id: "farol-sencillo" }, { ...citation, id: "adm-navegacion" }]);
  assert(foreign.data.every(item => item.status === "fuente_no_disponible"));
  assert.doesNotMatch(JSON.stringify(foreign.data), /farol-sencillo|adm-navegacion/);
});

test("Extrae valores tipados, registra línea y descarta campos ajenos", async () => {
  const fields = [{ field: "fecha", type: "fecha" }, { field: "cupos", type: "entero" }];
  const call = text => ask("¿Puedes devolver un objeto JSON con datos estructurados?", "extraccion-estructurada", { fields, text });
  const result = await call("Fecha: 2027-01-10\nCupos: 15");
  assert.equal(result.data.data.cupos, 15);
  assert.deepEqual(result.data.origins.cupos, [2]);
  assert.deepEqual((await call("Fecha: 2027-02-30\nCupos: 15\nCupos: 20")).data.errors.map(x => x.field), ["fecha", "cupos"]);
  const projected = await call("Fecha: 2027-01-10\nCupos: 15\nFicha ajena: dato sintético");
  assert.doesNotMatch(JSON.stringify(projected.data), /Ficha ajena|dato sintético/);
});

test("Grafica agregados autorizados y oculta categorías pequeñas también en metadatos", async () => {
  const call = args => ask("Necesito un gráfico de barras para los resultados", "especificar-grafico", args);
  assert.equal((await call({})).data.accessibleText, "Trayectoria documentada 7 registros");
  assert(h.calls.includes("institutional.get_authorized_statistics"));
  const privateResult = await call({ series: [{ label: "Aula", count: 13 }, { label: "Marca reservada", count: 3 }] });
  assert.deepEqual(privateResult.data.points, [{ label: "Aula", value: 13 }]);
  assert.doesNotMatch(JSON.stringify(privateResult), /Marca reservada|"contextBytes"|"inputBytes"/);
  const invalidRate = await call({ kind: "tasas", series: [{ label: "Aula", count: 13 }] });
  assert.equal(invalidRate.status, "needs_input");
});
