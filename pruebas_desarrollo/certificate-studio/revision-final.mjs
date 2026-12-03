import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fillWorkbook } from "./xlsx-fixture.mjs";

const host = process.env.UAJMS_E2E_URL;
assert.ok(["http://localhost:8081", "http://cs-studio-audit-app:3000"].includes(host), "Usa exclusivamente la instancia aislada de pruebas.");
const out = process.env.UAJMS_E2E_OUTPUT;
const run = randomUUID().slice(0, 8);
assert.ok(out, "Indica un directorio de resultados fuera de los archivos versionados.");
await mkdir(out, { recursive: true });
const prefix = "/api/certificate-studio/admin";
const login = await fetch(host + "/api/auth/login", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: process.env.UAJMS_E2E_EMAIL, password: process.env.UAJMS_E2E_PASSWORD }),
});
assert.equal(login.status, 200, "sesión de pruebas");
const cookie = login.headers.getSetCookie().map((part) => part.split(";")[0]).join("; ");

async function request(route, { method = "GET", body, expected = 200, binary = false, publicRoute = false } = {}) {
  const headers = publicRoute ? {} : { Cookie: cookie, "X-Certificate-Studio": "1" };
  if (body != null && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(host + (publicRoute ? route : prefix + route), {
    method, headers, body, signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, expected, `${method} ${route}: ${response.status === expected ? "" : await response.text()}`);
  return binary ? Buffer.from(await response.arrayBuffer()) : response.json();
}

const templateIds = [1, 2, 3].map((index) => `186b633a-4e4d-4801-8a64-10536118c00${index}`);
const templates = await Promise.all(templateIds.map((id) => request(`/templates/${id}`)));
for (const template of templates) {
  assert.equal(template.isDemo, true);
  assert.equal(template.document.layers.filter((layer) => layer.type === "image" && layer.role === "logo").length, 2);
}
const approval = templates[1];
const original = await request(`/templates/${approval.id}/sample-xlsx`, { binary: true });
await writeFile(path.join(out, "Modelo-excel-participantes.xlsx"), original);
const firstName = "María Dolores de la Concepción Valentina Ñandú de O’Ríos Calderón";
const people = Array.from({ length: 10 }, (_, i) => ({
  nombre: i === 0 ? firstName : `Participante ficticio Ñandú ${i + 1}`,
  curso: `Taller ficticio de comunicación, diálogo y diseño ${run}`,
  horas: i === 1 ? "" : "40 horas",
  calificacion: i === 3 ? "" : "Excelente",
  fecha: i === 4 ? "" : new Date(Date.UTC(2026, 10, i + 1)),
}));
const columns = approval.document.fields.map(({ key }) => key);
const filled = fillWorkbook(original, people.map((person) => columns.map((field) => person[field])));
await writeFile(path.join(out, "Participantes-ficticios.xlsx"), filled);
const file = new FormData();
file.set("file", new Blob([filled]), "Participantes-ficticios.xlsx");
const parsed = await request("/imports?sheet=Participantes", { method: "POST", body: file });
assert.deepEqual(parsed.sheets, ["Participantes", "Instrucciones"]);
assert.equal(parsed.selectedSheet, "Participantes");
assert.deepEqual(parsed.headers, approval.document.fields.map(({ label }) => label));
assert.equal(parsed.rows.length, 10);
assert.equal(parsed.rows[0][columns.indexOf("fecha")], "2026-11-01");
assert.equal(parsed.rows[4][columns.indexOf("fecha")] || "", "");

const context = { templateId: approval.id, revision: approval.revision };
const mapping = Object.fromEntries(approval.document.fields.map((field) => [field.key, parsed.headers.indexOf(field.label)]));
const mapped = await request("/imports/map", { method: "POST", body: { ...context, rows: parsed.rows, mapping } });
assert.ok(mapped.every(({ errors }) => errors.length === 0));
assert.equal(mapped[0].values.nombre, firstName);
assert.equal(mapped[1].values.horas, "");
const manual = { ...mapping };
delete manual.horas;
const remapped = await request("/imports/map", {
  method: "POST", body: { ...context, rows: parsed.rows, mapping: manual, constants: { horas: "48 horas" } },
});
assert.equal(remapped[1].values.horas, "48 horas");

const valid = await request("/imports/validate", { method: "POST", body: { ...context, participants: mapped.map(({ values }) => values) } });
assert.ok(valid.every(({ errors }) => errors.length === 0));

const records = [];
for (const [index, template] of templates.entries()) {
  const participants = index === 1 ? mapped.map(({ values }) => values) : [{
    nombre: `Ficción Álvarez Ñandú ${run}`,
    [index === 0 ? "curso" : "motivo"]: `Validación ficticia de ${template.name}`,
    fecha: "Yacuiba, noviembre de 2026",
    ...(index === 0 ? { horas: "40 horas" } : {}),
  }];
  const batch = await request("/batches", {
    method: "POST", expected: 201,
    body: { templateId: template.id, revision: template.revision, eventName: `Ajustes finales ${run}`, isDemo: true, participants },
  });
  assert.equal(batch.isDemo, true);
  assert.equal(batch.certificates.length, participants.length);
  for (const [position, cert] of batch.certificates.entries()) {
    const pdf = await request(`/certificates/${cert.id}/pdf`, { binary: true });
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    const name = `demo-${index + 1}-${position + 1}.pdf`;
    await writeFile(path.join(out, name), pdf);
    records.push({ name, participant: participants[position], code: cert.verificationCode, folio: cert.folio });
  }
  const code = batch.certificates[0].verificationCode.toLowerCase().replaceAll("-", " – ");
  const check = await request("/api/certificate-studio/verify", { method: "POST", publicRoute: true, body: { code } });
  assert.equal(check.isDemo, true);
  assert.equal(check.participantName, participants[0].nombre);
}
await request("/api/certificate-studio/verify", { method: "POST", publicRoute: true, body: { code: records[0].folio }, expected: 400 });
await request("/api/certificate-studio/verify", { method: "POST", publicRoute: true, body: { code: "UAJ-0000-0000-0000" }, expected: 404 });
await writeFile(path.join(out, "certificados.json"), JSON.stringify(records, null, 2));
console.log("Excel descargado, completado e importado. Diez participantes, fechas Excel, tildes, faltantes opcionales y mapeo manual. Doce PDF de los tres diseños.");

if (!process.argv.includes("--bench")) process.exit(0);
const light = await request("/templates", {
  method: "POST", expected: 201,
  body: { name: `Prueba masiva ficticia ${run}`, isDemo: true, category: "general", document: {
    width: 297, height: 210, background: "#ffffff",
    fields: [{ key: "nombre", label: "Nombre", required: true }],
    layers: [
      { id: randomUUID(), type: "field", field: "nombre", x: 30, y: 85, width: 205, height: 24, rotation: 0, locked: false, font: "sans", size: 25, color: "#14213D", align: "center" },
      { id: randomUUID(), type: "qr", x: 245, y: 150, width: 30, height: 30, rotation: 0, locked: false, quietZone: 4 },
    ],
  } },
});
const metrics = [];
for (const count of [100, 500, 1000]) {
  const payload = {
    async: true, isDemo: true, templateId: light.id, revision: light.revision,
    eventName: `Prueba ficticia con ${count} certificados`,
    participants: Array.from({ length: count }, (_, i) => ({ nombre: `Persona ficticia ${count} – ${i + 1}` })),
  };
  const start = performance.now();
  const queued = await request("/batches", { method: "POST", body: payload, expected: 202 });
  let progress;
  do {
    await new Promise((resolve) => setTimeout(resolve, 350));
    progress = await request(`/batches/${queued.id}/progress`);
    assert.ok(performance.now() - start < 600000, `tiempo límite del lote ${count}`);
  } while (["queued", "processing"].includes(progress.status));
  assert.equal(progress.successCount, count);
  assert.equal(progress.failedCount, 0);
  const batch = await request(`/batches/${queued.id}`);
  assert.equal(batch.certificates.length, count);
  assert.equal(new Set(batch.certificates.map(({ folio }) => folio)).size, count);
  const metric = { count, seconds: Number(((performance.now() - start) / 1000).toFixed(2)), failures: progress.failedCount };
  metrics.push(metric);
  console.log(JSON.stringify(metric));
  await writeFile(path.join(out, "rendimiento.json"), JSON.stringify(metrics, null, 2));
}
