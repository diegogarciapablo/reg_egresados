import { strToU8, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { systemField } from "../../../../frontend/certificate-studio/system-fields.js";

const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const worksheetType = "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";
const drawingType = "application/vnd.openxmlformats-officedocument.drawing+xml";
const drawingNs = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
const drawingMain = "http://schemas.openxmlformats.org/drawingml/2006/main";
const instructionLogos = [
  { file: "escudo-uajms.jpg", name: "Escudo de la UAJMS", width: 45, height: 58, offset: 12 },
  { file: "logo-informatica.png", name: "Ingeniería Informática", width: 58, height: 58, offset: 80 },
].map((logo) => ({
  ...logo, content: readFileSync(new URL(`../../../../frontend/assets/${logo.file}`, import.meta.url)),
}));
const xml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function columnRef(index) {
  let ref = "";
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) {
    ref = String.fromCharCode(65 + (n - 1) % 26) + ref;
  }
  return ref;
}

function column(field) {
  const label = field.label.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (/nombre|participante|apellido|curso|evento|motivo|taller/.test(field.key)) return { width: 47, style: 3 };
  if (field.key.startsWith("fecha") && !label.includes("lugar")) return { width: 22, style: 4 };
  if (/^(horas|carga_horaria|cantidad)$/.test(field.key)) return { width: 22, style: 5 };
  return { width: Math.max(27, Math.min(45, field.label.length + 5)), style: 3 };
}

function row(number, values, styleFor, height) {
  return `<row r="${number}" ht="${height}" customHeight="1">${values.map((value, index) =>
    `<c r="${columnRef(index)}${number}" s="${styleFor(index)}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`,
  ).join("")}</row>`;
}

function logoDrawing() {
  const pictures = instructionLogos.map(({ name, width, height, offset }, index) => {
    const emuWidth = width * 9525;
    const emuHeight = height * 9525;
    return `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${offset * 9525}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from>
      <xdr:ext cx="${emuWidth}" cy="${emuHeight}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${index + 1}" name="${xml(name)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
      <xdr:blipFill><a:blip r:embed="rId${index + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
      <xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuWidth}" cy="${emuHeight}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
      </xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
  });
  return `${header}<xdr:wsDr xmlns:xdr="${drawingNs}" xmlns:a="${drawingMain}" xmlns:r="${relationships}">${pictures.join("")}</xdr:wsDr>`;
}

const styles = `${header}<styleSheet xmlns="${spreadsheet}">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF14213D"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF14213D"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF3E506C"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFE0E6EF"/></left><right style="thin"><color rgb="FFE0E6EF"/></right><top style="thin"><color rgb="FFE0E6EF"/></top><bottom style="thin"><color rgb="FFE0E6EF"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    ${[2, 3].map((fillId) => `<xf numFmtId="0" fontId="1" fillId="${fillId}" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join("")}
    ${[49, 164, 4].map((numFmtId) => `<xf numFmtId="${numFmtId}" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join("")}
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <dxfs count="1"><dxf><fill><patternFill patternType="solid"><bgColor rgb="FFF0F4FA"/></patternFill></fill></dxf></dxfs>
</styleSheet>`;

export function buildParticipantTemplateXlsx(fields, maxParticipants = 1000) {
  fields = fields.filter(({ key }) => !systemField(key));
  const range = `A1:${columnRef(fields.length - 1)}${maxParticipants + 1}`;
  const columns = fields.map((field, index) => {
    const { width, style } = column(field);
    return `<col min="${index + 1}" max="${index + 1}" width="${width}" style="${style}" customWidth="1"/>`;
  }).join("");
  const print = (orientation) => `<pageMargins left="0.38" right="0.38" top="0.48" bottom="0.48" header="0.2" footer="0.22"/>
    <pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>`;
  const participants = `${header}<worksheet xmlns="${spreadsheet}">
    <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
    <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="24"/><cols>${columns}</cols>
    <sheetData>${row(1, fields.map(({ label }) => label), (index) => fields[index].required ? 1 : 2, 34)}</sheetData>
    <autoFilter ref="${range}"/>
    <conditionalFormatting sqref="${range.replace("A1:", "A2:")}"><cfRule type="expression" dxfId="0" priority="1"><formula>MOD(ROW(),2)=0</formula></cfRule></conditionalFormatting>
    ${print(fields.length > 2 ? "landscape" : "portrait")}
  </worksheet>`;
  const tips = [
    ["Dónde escribir", "Usa la hoja Participantes. Conserva sus encabezados en la fila 1 e ingresa una persona por fila desde la fila 2."],
    ["Campos obligatorios", "Los encabezados azul marino son obligatorios. Los encabezados azul acero pueden dejarse vacíos."],
    ["Nombres completos", "Escribe los nombres y apellidos como deben aparecer en el certificado. Conserva tildes, guiones y otros caracteres propios del nombre."],
    ["Fechas y horas", "Para una fecha usa una fecha de Excel o AAAA-MM-DD. Para lugar y fecha usa texto. En carga horaria, escribe la unidad si debe imprimirse."],
    ["Importación", `Guarda el libro como .xlsx, elige la hoja Participantes y revisa la asignación de columnas. Máximo ${maxParticipants} participantes por archivo.`],
    ["Errores frecuentes", "Evita filas vacías o duplicadas, encabezados modificados, celdas combinadas y fórmulas. Incluye solo los campos solicitados en este modelo."],
    ["Datos automáticos", "Certificate Studio genera el folio, el código de verificación y el QR al emitir."],
  ];
  const instructionStart = 5;
  const fieldHeader = instructionStart + tips.length + 1;
  const instructions = `${header}<worksheet xmlns="${spreadsheet}" xmlns:r="${relationships}">
    <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
    <sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="21"/>
    <cols><col min="1" max="1" width="31" customWidth="1"/><col min="2" max="2" width="88" customWidth="1"/></cols>
    <sheetData>${[1, 2, 3].map((r) => row(r, [], () => 0, 16)).join("")}
    ${row(4, ["UAJMS · Ingeniería Informática", "Instrucciones del modelo académico"], () => 1, 30)}
    ${tips.map((values, i) => row(instructionStart + i, values, () => 3, 34)).join("")}
    ${row(fieldHeader, ["Campo de la plantilla", "Requisito"], () => 1, 26)}
    ${fields.map((field, i) => row(fieldHeader + i + 1, [field.label, field.required ? "Obligatorio" : "Opcional"], () => 3, 24)).join("")}</sheetData>
    ${print("portrait")}<drawing r:id="rId1"/>
  </worksheet>`;

  const files = {
    "[Content_Types].xml": `${header}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${worksheetType}"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${worksheetType}"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="${drawingType}"/></Types>`,
    "_rels/.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${header}<workbook xmlns="${spreadsheet}" xmlns:r="${relationships}"><bookViews><workbookView/></bookViews><sheets><sheet name="Participantes" sheetId="1" r:id="rId1"/><sheet name="Instrucciones" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">Participantes!$1:$1</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationships}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relationships}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${relationships}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": styles,
    "xl/worksheets/sheet1.xml": participants,
    "xl/worksheets/sheet2.xml": instructions,
    "xl/worksheets/_rels/sheet2.xml.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationships}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`,
    "xl/drawings/drawing1.xml": logoDrawing(),
    "xl/drawings/_rels/drawing1.xml.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${instructionLogos.map(({ file }, index) =>
      `<Relationship Id="rId${index + 1}" Type="${relationships}/image" Target="../media/${file}"/>`).join("")}</Relationships>`,
    ...Object.fromEntries(instructionLogos.map(({ file, content }) => [`xl/media/${file}`, content])),
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, value]) =>
    [name, typeof value === "string" ? strToU8(value) : value])), { level: 6 }));
}
