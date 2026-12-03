import assert from "node:assert/strict";
import { strToU8, zipSync } from "fflate";
import { readParticipantFile, mapParticipants, validateParticipants } from "../../backend/src/application/certificate-studio/participants.js";
const fields = [{key:"nombre",label:"Nombre",required:true},{key:"curso",label:"Curso",required:true}];
const names = ["Ana Núñez", "Iván O’Neill", "Érica Peña", "João Dias", "María Ángeles", "Luis Muñoz", "Óscar Ruiz", "Lía Soto", "Inés Sol", "Amélie Cruz"];
const csv = Buffer.from("Nombre;Curso\n" + names.map((name) => name + ";Curso ficticio").join("\n"));
const result = await readParticipantFile({ originalname: "prueba.csv", buffer: csv });
assert.deepEqual(result.headers, ["Nombre", "Curso"]);
const mapped = mapParticipants(fields, result.rows, {nombre:0,curso:1});
assert.deepEqual(mapped.map(({values}) => values.nombre), names);
assert.ok(mapped.every(({errors}) => !errors.length));
const invalid = validateParticipants(fields, [{nombre:names[0],curso:"A"},{nombre:names[0].toLowerCase().normalize("NFD"),curso:"A"},{nombre:"",curso:""}]);
assert.ok(invalid[1].errors[0].includes("Duplicado"));
assert.ok(invalid[2].errors.some((error) => error.startsWith("Fila vac")));
assert.ok(mapParticipants(fields, result.rows, { nombre:0 })[0].errors.length);
const base = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const testXlsx = Object.fromEntries(Object.entries({
  "[Content_Types].xml": "<Types xmlns='http://schemas.openxmlformats.org/package/2006/content-types'></Types>",
  "xl/workbook.xml": '<workbook xmlns="'+base+'" xmlns:r="'+rel+'"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
  "xl/_rels/workbook.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  "xl/worksheets/sheet1.xml": '<worksheet xmlns="'+base+'"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Nombre</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>María Ñandú</t></is></c></row></sheetData></worksheet>',
}).map(([name, xml]) => [name, strToU8(xml)]));
const excel = await readParticipantFile({ originalname: "prueba.xlsx", buffer: Buffer.from(zipSync(testXlsx)) });
assert.deepEqual(excel, { headers: ["Nombre"], rows: [["María Ñandú"]] });
console.log("OK: CSV con 10 participantes, Excel, caracteres Unicode, campos faltantes, filas vacías y duplicados");
