import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const host = process.env.UAJMS_E2E_URL;
assert.ok(["http://localhost:8081", "http://127.0.0.1:8081"].includes(host), "Ejecuta las emisiones de prueba en la instancia aislada del puerto 8081.");
const base = "/api/certificate-studio/admin";
const request = (route, options = {}) => fetch(host + route, options);
const json = (body) => ({ "Content-Type": "application/json", body: JSON.stringify(body) });
async function read(response, expected, name) {
  assert.equal(response.status, expected, name + " HTTP " + response.status + (response.status === expected ? "" : " " + await response.text()));
  return response.json();
}
assert.equal((await request(base + "/templates")).status, 401);
assert.equal((await request(base + "/batches", { method: "POST" })).status, 401);
const loginData = json({ email: process.env.UAJMS_E2E_EMAIL, password: process.env.UAJMS_E2E_PASSWORD });
const login = await request("/api/auth/login", { method: "POST", headers: {"Content-Type":loginData["Content-Type"]}, body: loginData.body });
const account = await read(login, 200, "login administrativo");
assert.equal(account.user.role, "admin");
const cookie = login.headers.getSetCookie().map((part) => part.split(";")[0]).join("; ");
assert.ok(cookie.includes("session="));
const authed = (route, method = "GET", body, origin = host) => {
  const headers = { Cookie:cookie, Origin:origin, "X-Certificate-Studio":"1", "Sec-Fetch-Site":"same-origin" };
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  return request(base + route, { method, headers, body });
};
assert.equal((await request(base + "/templates", { method:"POST", headers:{Cookie:cookie} })).status, 403);
assert.equal((await authed("/templates","POST",{},"http://localhost:9999")).status, 403);
const formAsset = new FormData();
formAsset.set("name","Muestra gráfica ficticia");
formAsset.set("kind","seal");
formAsset.set("file",new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5S0AAAAASUVORK5CYII=","base64")],{type:"image/png"}),"muestra.png");
const asset = await read(await authed("/assets","POST",formAsset), 201, "PNG ficticio");
assert.equal((await authed("/assets/"+asset.id)).headers.get("content-type"), "image/png");
const layer = (type, x, y, width, height, rest) => ({id:randomUUID(), type, x,y,width,height,rotation:0,locked:false,...rest});
const textFormat = { font:"sans",size:20,color:"#17416d",align:"center" };
const draft = {
  name:"PRUEBA FICTICIA · Reconocimiento de participación",
  document:{
    width:297,height:210,background:"#f7fafc",
    fields:[{key:"nombre",label:"Nombre",required:true},{key:"curso",label:"Curso",required:true}],
    layers:[
      layer("shape",10,10,277,7,{shape:"rectangle",color:"#17416d"}),
      layer("text",25,35,247,15,{text:"CERTIFICADO DE PRUEBA — SIN VALIDEZ OFICIAL",...textFormat,size:26}),
      layer("text",30,58,237,12,{text:"Se otorga este reconocimiento de demostración a",...textFormat,size:16}),
      layer("field",25,82,247,23,{field:"nombre",...textFormat,size:36}),
      layer("field",25,115,247,20,{field:"curso",...textFormat}),
      layer("image",38,160,15,15,{assetId:asset.id}),
      layer("qr",245,149,31,31,{}),
    ],
  },
};
const created = await read(await authed("/templates","POST",draft), 201, "crear plantilla");
draft.document.layers[3].x = 28;
draft.document.layers[3].width = 241;
const template = await read(await authed("/templates/"+created.id,"PUT",{...draft,revision:1}), 200, "editar plantilla");
assert.equal(template.revision, 2);
const persisted = await read(await authed("/templates/"+created.id),200,"cargar persistencia");
assert.equal(persisted.document.layers[3].x, 28);
assert.equal(persisted.document.layers.length, 7);
assert.equal((await authed("/templates/"+created.id,"PUT",{...draft,revision:1})).status,409);
const body = {templateId:template.id,revision:template.revision};
const issuance = {...body,filenamePattern:"{folio}"};
const indiv = {...issuance,participants:[{nombre:"Ángela Demostración",curso:"Taller ficticio individual"}]};
const one = await read(await authed("/batches","POST",indiv),201,"emisión individual");
assert.equal(one.certificates.length,1);

const names = ["Ana Núñez","Iván O’Neill","Érica Peña","João Dias","María Ángeles","Luis Muñoz","Óscar Ruiz","Lía Soto","Inés Sol","Amélie Cruz"];
const payload = "Nombre;Curso\n" + names.map((name) => name + ";Taller ficticio de informática").join("\n");
const formCsv = new FormData();
formCsv.set("file",new Blob([payload],{type:"text/csv"}),"ficticios.csv");
const csv = await read(await authed("/imports","POST",formCsv),200,"cargar CSV");
assert.deepEqual(csv.headers,["Nombre","Curso"]);
const mapped = await read(await authed("/imports/map","POST",{...body,rows:csv.rows,mapping:{nombre:0,curso:1}}),200,"asignar campos");
assert.deepEqual(mapped.map(({values}) => values.nombre), names);
assert.ok(mapped.every(({errors}) => errors.length === 0));
const participants = mapped.map(({values}) => values);
const validated = await read(await authed("/imports/validate","POST",{...body,participants}),200,"validar diez filas");
assert.ok(validated.every(({errors}) => errors.length === 0));
const pending = await Promise.all([
  authed("/batches","POST",{...issuance,participants}),
  authed("/batches","POST",{...issuance,participants:[...participants].reverse()}),
]);
assert.deepEqual(pending.map(({status}) => status).sort(), [200,201]);
const batches = await Promise.all(pending.map((response) => response.json()));
assert.equal(batches[0].id,batches[1].id);
const batch = batches.find((item) => !item.reused);
assert.equal(batch.certificates.length,10);
assert.equal(new Set(batch.certificates.map(({folio}) => folio)).size,10);
assert.deepEqual(batch.certificates.map(({participantName}) => participantName).sort(),[...names].sort());
const out = process.env.UAJMS_E2E_OUTPUT;
await mkdir(out,{recursive:true});
const zip = await authed("/batches/"+batch.id+"/zip");
assert.equal(zip.status,200);
await writeFile(path.join(out,"certificados.zip"),Buffer.from(await zip.arrayBuffer()));
const pdfRoute = "/certificates/"+batch.certificates[0].id+"/pdf";
const pdf = await authed(pdfRoute);
assert.equal(pdf.status,200);
const beforeEdit = Buffer.from(await pdf.arrayBuffer());
assert.equal(beforeEdit.subarray(0,5).toString(),"%PDF-");
const edited = await read(await authed("/templates/"+created.id,"PUT",{...draft,name:draft.name+" · edición",revision:2}),200,"nueva revisión");
assert.equal(edited.revision,3);
assert.deepEqual(Buffer.from(await (await authed(pdfRoute)).arrayBuffer()),beforeEdit);
const result = await read(await authed("/batches/"+batch.id),200,"historial del lote");
assert.equal(result.revision,2);
const revoke = await read(await authed("/certificates/"+batch.certificates[0].id+"/revoke","POST",{reason:"Revocación ficticia de verificación"}),200,"revocar");
assert.equal(revoke.status,"revoked");
const singlePdf = await authed("/certificates/"+one.certificates[0].id+"/pdf");
assert.equal(singlePdf.status,200);
await writeFile(path.join(out,"individual.pdf"),Buffer.from(await singlePdf.arrayBuffer()));

const stats = await read(await authed("/dashboard"), 200, "resumen antes de registrar una demostración");
const demo = await read(await authed("/templates", "POST", {
  ...draft, name: "PRUEBA FICTICIA · Plantilla de demostración", isDemo: true,
}), 201, "plantilla de demostración");
const demoBatch = await read(await authed("/batches", "POST", {
  templateId: demo.id, revision: demo.revision, isDemo: false,
  participants: [{ nombre: "Persona ficticia de demostración", curso: "Curso de prueba" }],
}), 201, "demostración registrada");
assert.equal(demoBatch.isDemo, true);
assert.equal(demoBatch.certificates[0].isDemo, true);
assert.match(demoBatch.certificates[0].folio, /^DEMO-[A-F0-9]{24}$/);
const demoPdf = await authed(`/certificates/${demoBatch.certificates[0].id}/pdf`);
assert.equal(demoPdf.status, 200);
await writeFile(path.join(out, "demostracion.pdf"), Buffer.from(await demoPdf.arrayBuffer()));
const afterDemo = await read(await authed("/dashboard"), 200, "resumen después de registrar una demostración");
assert.equal(afterDemo.certificatesTotal, stats.certificatesTotal);
assert.equal(afterDemo.certificatesValid, stats.certificatesValid);
assert.equal(afterDemo.certificatesRevoked, stats.certificatesRevoked);
assert.equal(afterDemo.recentBatches.find((b) => b.id === demoBatch.id).isDemo, true);

const queuedDemo = await read(await authed("/batches", "POST", {
  templateId: demo.id, revision: demo.revision, async: true,
  participants: [{ nombre: "Demostración ficticia en cola", curso: "Curso de prueba" }],
}), 202, "demostración asíncrona");
let progress;
for (let attempt = 0; attempt < 40; attempt += 1) {
  progress = await read(await authed(`/batches/${queuedDemo.id}/progress`), 200, "progreso de demostración");
  if (!["queued", "processing"].includes(progress.status)) break;
  await new Promise((resolve) => setTimeout(resolve, 250));
}
assert.equal(progress.status, "issued");
const completedDemo = await read(await authed(`/batches/${queuedDemo.id}`), 200, "demostración asíncrona completada");
assert.equal(completedDemo.certificates[0].isDemo, true);
assert.match(completedDemo.certificates[0].folio, /^DEMO-[A-F0-9]{24}$/);

const following = await read(await authed("/batches", "POST", {
  ...issuance, participants: [{ nombre: "Prueba ficticia de continuidad de folios", curso: "Curso de prueba" }],
}), 201, "folio oficial posterior a las demostraciones");
const sequence = (certificate) => Number(certificate.folio.split("-").at(-1));
assert.equal(sequence(following.certificates[0]), sequence(batch.certificates.at(-1)) + 1);
const demos = await read(await authed("/batches?kind=demo&limit=1&offset=0"), 200, "paginación y filtro de demostraciones");
const nextDemos = await read(await authed("/batches?kind=demo&limit=1&offset=1"), 200, "segunda página filtrada");
assert.equal(demos[0].id, queuedDemo.id);
assert.equal(nextDemos[0].id, demoBatch.id);

const requestDemo = {...indiv, isDemo:true};
const separate = await read(await authed("/batches", "POST", requestDemo), 201, "demostración de una solicitud oficial existente");
assert.notEqual(separate.id, one.id);
assert.match(separate.certificates[0].folio, /^DEMO-[A-F0-9]{24}$/);
assert.equal((await read(await authed("/batches", "POST", requestDemo), 200, "demostración idempotente")).id, separate.id);
assert.equal((await read(await authed("/batches", "POST", indiv), 200, "emisión oficial idempotente")).id, one.id);

await writeFile(path.join(out,"expected.json"), JSON.stringify({
  templateId: template.id,
  certificates:batch.certificates,
  revoked:revoke.folio,
  individual:one.certificates[0],
  demo: demoBatch.certificates[0],
}));
console.log("OK: sesión real, 401/403, recurso, plantilla y tres revisiones, emisión individual, CSV de diez participantes, idempotencia concurrente, PDF, ZIP e historial inmutable, revocación.");
console.log("Plantilla "+created.id+" / lote "+batch.id+" / individual "+one.id);
