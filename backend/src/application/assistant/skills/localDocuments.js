import { strToU8, zipSync } from "fflate";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { table } from "./localTable.js";
import { ok } from "./strategyTypes.js";
import { artifactMime as mime } from "./ArtifactStore.js";

const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageNs = "http://schemas.openxmlformats.org/package/2006/";
const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const sheets = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const presentation = "http://schemas.openxmlformats.org/presentationml/2006/main";
const drawing = "http://schemas.openxmlformats.org/drawingml/2006/main";
const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const escapeXml = value => value.toWellFormed().replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "\uFFFD")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const text = max => z.string().trim().min(1).max(max);
const line = max => text(max).refine(value => !/[\x00-\x1f\x7f]/.test(value));
const block = text(1200).refine(value => !/[\x00-\x09\x0b-\x1f\x7f]/.test(value));
const document = z.strictObject({ title: line(90), paragraphs: z.array(block).min(1).max(28) });
const wordBlock = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("heading"), text: line(100), level: z.number().int().min(1).max(3) }),
  z.strictObject({ type: z.literal("paragraph"), text: block }),
  z.strictObject({ type: z.literal("list"), ordered: z.boolean().default(false), items: z.array(line(180)).min(1).max(16) }),
  z.strictObject({ type: z.literal("table"), table }),
]);
const wordInput = z.union([document, z.strictObject({ title: line(90), blocks: z.array(wordBlock).min(1).max(24) })]);

function relationships(entries) {
  return `<Relationships xmlns="${packageNs}relationships">${entries.map(([type, target], index) =>
    `<Relationship Id="rId${index + 1}" Type="${office}/${type}" Target="${target}"/>`).join("")}</Relationships>`;
}

function officeFile(main, parts) {
  const files = {
    "[Content_Types].xml": `<Types xmlns="${packageNs}content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>${Object.entries(parts)
      .filter(([, part]) => part.type).map(([name, part]) => `<Override PartName="/${name}" ContentType="${part.type}"/>`).join("")}</Types>`,
    "_rels/.rels": relationships([["officeDocument", main]]),
    ...Object.fromEntries(Object.entries(parts).map(([name, { xml }]) => [name, xml])),
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files)
    .map(([name, xml]) => [name, strToU8(header + xml)])), { level: 6 }));
}

function wordFile({ title, paragraphs, blocks }) {
  const paragraph = (value, style = "", layout = "") => `<w:p>${layout}<w:r>${style}${value.split("\n").map(line =>
    `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`).join("<w:br/>")}</w:r></w:p>`;
  const numbering = [];
  const body = blocks?.map(section => {
    if (section.type === "paragraph") return paragraph(section.text);
    if (section.type === "heading") return paragraph(section.text, `<w:rPr><w:b/><w:sz w:val="${34 - section.level * 4}"/></w:rPr>`,
      `<w:pPr><w:keepNext/><w:outlineLvl w:val="${section.level - 1}"/></w:pPr>`);
    if (section.type === "list") {
      const id = numbering.push(section.ordered ? 1 : 0);
      return section.items.map(item => paragraph(item, "", `<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr></w:pPr>`)).join("");
    }
    const { columns, rows } = section.table;
    const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(edge => `<w:${edge} w:val="single" w:sz="4" w:color="AAAAAA"/>`).join("");
    const cells = [columns, ...rows].map((row, index) => `<w:tr>${row.map(value => `<w:tc>${paragraph(String(value ?? ""),
      index === 0 ? "<w:rPr><w:b/></w:rPr>" : "")}</w:tc>`).join("")}</w:tr>`).join("");
    return `<w:tbl><w:tblPr><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${columns.map(() =>
      `<w:gridCol w:w="${Math.floor(9000 / columns.length)}"/>`).join("")}</w:tblGrid>${cells}</w:tbl>`;
  }).join("") ?? paragraphs.map(value => paragraph(value)).join("");
  const parts = { "word/document.xml": {
    type: mime.docx + ".main+xml",
    xml: `<w:document xmlns:w="${word}"><w:body>${paragraph(title, '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr>')}${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`,
  } };
  if (numbering.length) {
    const definitions = [["bullet", "•"], ["decimal", "%1."]].map(([format, label], id) =>
      `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${label}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="420" w:hanging="210"/></w:pPr></w:lvl></w:abstractNum>`).join("");
    const instances = numbering.map((format, index) =>
      `<w:num w:numId="${index + 1}"><w:abstractNumId w:val="${format}"/></w:num>`).join("");
    parts["word/numbering.xml"] = { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml",
      xml: `<w:numbering xmlns:w="${word}">${definitions}${instances}</w:numbering>` };
    parts["word/_rels/document.xml.rels"] = { xml: relationships([["numbering", "numbering.xml"]]) };
  }
  return officeFile("word/document.xml", parts);
}

function worksheet({ table: { columns, rows }, decimals = false }) {
  const data = [columns, ...rows].map((row, index) => {
    const number = index + 1;
    const cells = row.map((value, position) => {
      const ref = String.fromCharCode(65 + position) + number;
      if (value === null) return `<c r="${ref}"/>`;
      if (typeof value === "number") return `<c r="${ref}"${decimals ? ' s="2"' : ""}><v>${value}</v></c>`;
      if (typeof value === "boolean") return `<c r="${ref}" t="b"><v>${Number(value)}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${index ? "" : ' s="1"'}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    });
    return `<row r="${number}">${cells.join("")}</row>`;
  }).join("");
  const range = "A1:" + String.fromCharCode(64 + columns.length) + (rows.length + 1);
  return `<worksheet xmlns="${sheets}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${data}</sheetData><autoFilter ref="${range}"/></worksheet>`;
}

function workbookFile(input) {
  const worksheets = input.sheets ?? [{ name: "Datos", table: input.table }];
  const relationship = worksheets.map((_, index) => ["worksheet", `worksheets/sheet${index + 1}.xml`]);
  const parts = {
    "xl/workbook.xml": { type: mime.xlsx + ".main+xml",
      xml: `<workbook xmlns="${sheets}" xmlns:r="${office}"><bookViews><workbookView/></bookViews><sheets>${worksheets.map(({ name }, index) =>
        `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>` },
    "xl/_rels/workbook.xml.rels": { xml: relationships([...relationship, ["styles", "styles.xml"]]) },
    "xl/styles.xml": { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml",
      xml: `<styleSheet xmlns="${sheets}"><fonts count="2"><font><sz val="11"/></font><font><b/><sz val="11"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
  };
  for (const [index, sheet] of worksheets.entries()) {
    parts["xl/" + relationship[index][1]] = { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml",
      xml: worksheet(sheet) };
  }
  return officeFile("xl/workbook.xml", parts);
}

const pptType = "application/vnd.openxmlformats-officedocument.presentationml.";
const pptNamespaces = `xmlns:p="${presentation}" xmlns:a="${drawing}" xmlns:r="${office}"`;
const colorMap = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const shapeTree = shapes => `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld>`;

function pptTheme() {
  const colors = { dk1: "121F33", lt1: "FFFFFF", dk2: "243551", lt2: "EFF3FA", accent1: "2155A3",
    accent2: "477961", accent3: "9F5C2B", accent4: "763F80", accent5: "506378", accent6: "AF3636",
    hlink: "164B9B", folHlink: "703678" };
  const scheme = Object.entries(colors).map(([name, hex]) => `<a:${name}><a:srgbClr val="${hex}"/></a:${name}>`).join("");
  const font = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  return `<a:theme xmlns:a="${drawing}" name="Farol"><a:themeElements><a:clrScheme name="Farol">${scheme}</a:clrScheme>
    <a:fontScheme name="Arial"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme>
    <a:fmtScheme name="Farol"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst>
    <a:lnStyleLst>${[9525, 25400, 38100].map(width => `<a:ln w="${width}">${fill}</a:ln>`).join("")}</a:lnStyleLst>
    <a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst>
    <a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

function textShape(id, name, y, height, lines, size) {
  const paragraphs = lines.map(line => `<a:p><a:r><a:rPr lang="es" sz="${size}"/><a:t>${escapeXml(line)}</a:t></a:r></a:p>`).join("");
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>
    <a:xfrm><a:off x="650000" y="${y}"/><a:ext cx="10700000" cy="${height}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
    <p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
}

function presentationFile({ slides }) {
  const parts = {
    "ppt/presentation.xml": { type: mime.pptx + ".main+xml", xml: `<p:presentation ${pptNamespaces}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, index) =>
      `<p:sldId id="${256 + index}" r:id="rId${index + 2}"/>`).join("")}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>` },
    "ppt/_rels/presentation.xml.rels": { xml: relationships([["slideMaster", "slideMasters/master.xml"],
      ...slides.map((_, index) => ["slide", `slides/slide${index + 1}.xml`])]) },
    "ppt/slideMasters/master.xml": { type: pptType + "slideMaster+xml",
      xml: `<p:sldMaster ${pptNamespaces}>${shapeTree("")}${colorMap}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>` },
    "ppt/slideMasters/_rels/master.xml.rels": { xml: relationships([["slideLayout", "../slideLayouts/layout.xml"], ["theme", "../theme/theme.xml"]]) },
    "ppt/slideLayouts/layout.xml": { type: pptType + "slideLayout+xml",
      xml: `<p:sldLayout ${pptNamespaces} type="blank">${shapeTree("")}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>` },
    "ppt/slideLayouts/_rels/layout.xml.rels": { xml: relationships([["slideMaster", "../slideMasters/master.xml"]]) },
    "ppt/theme/theme.xml": { type: "application/vnd.openxmlformats-officedocument.theme+xml", xml: pptTheme() },
  };
  for (const [offset, slide] of slides.entries()) {
    const name = "slide" + (offset + 1) + ".xml";
    const lines = slide.points?.map(point => "• " + point) ?? slide.blocks.flatMap(block =>
      block.type === "bullets" ? block.items.map(point => "• " + point) : [block.text]);
    const shapes = textShape(2, "Title", 450000, 1350000, [slide.title], 3200)
      + textShape(3, "Content", 2000000, 4050000, lines, 2200);
    parts["ppt/slides/" + name] = { type: pptType + "slide+xml",
      xml: `<p:sld ${pptNamespaces}>${shapeTree(shapes)}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>` };
    parts["ppt/slides/_rels/" + name + ".rels"] = { xml: relationships([["slideLayout", "../slideLayouts/layout.xml"]]) };
  }
  return officeFile("ppt/presentation.xml", parts);
}

const pdfText = /^[\n\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]+$/u;

function pdfFile({ title, paragraphs }, fonts) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: "A4", margins: { top: 64, left: 48, right: 48, bottom: 64 },
      bufferPages: true, info: { Title: title } });
    const regular = fonts?.regular ?? "Helvetica";
    const bold = fonts?.bold ?? "Helvetica-Bold";
    function supports(value) {
      if (!fonts) return pdfText.test(value);
      const font = pdf._font.font;
      return [...value].every(char => char === "\n" || font.hasGlyphForCodePoint(char.codePointAt(0)));
    }
    pdf.font(bold);
    const validTitle = supports(title);
    pdf.font(regular);
    if (!validTitle || ![title, ...paragraphs].every(supports)) {
      pdf.resume();
      pdf.end();
      resolve(null);
      return;
    }
    const chunks = [];
    pdf.on("data", chunk => chunks.push(chunk));
    pdf.once("error", reject);
    pdf.once("end", () => resolve(Buffer.concat(chunks)));
    pdf.font(bold).fontSize(18).text(title).moveDown();
    pdf.font(regular).fontSize(11);
    for (const paragraph of paragraphs) pdf.text(paragraph).moveDown(0.6);
    const { count } = pdf.bufferedPageRange();
    for (let index = 0; index < count; index++) {
      pdf.switchToPage(index);
      const heading = index ? title : "";
      pdf.font(regular).fontSize(9).fillColor("#3b4657")
        .text(heading, 48, 32, { width: pdf.page.width - 96, ellipsis: true, lineBreak: false })
        .text(`${index + 1} / ${count}`, 48, pdf.page.height - 42, { lineBreak: false }).fillColor("black");
    }
    pdf.end();
  });
}

export function quoteCsvCell(value) {
  const cell = String(value ?? "");
  const unsafe = typeof value === "string" && /^(?:[\t\r\n]|[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠])/u.test(cell);
  return '"' + (unsafe ? "'" : "") + cell.replaceAll('"', '""') + '"';
}

function csvFile({ table: { columns, rows } }) {
  return Buffer.from("\uFEFF" + [columns, ...rows].map(row => row.map(quoteCsvCell).join(",")).join("\r\n") + "\r\n");
}

function artifact(extension, input, serialize) {
  return { input, async run({ input, documentFonts }) {
    const buffer = await serialize(input, documentFonts);
    if (!buffer) return { status: "needs_input", text: "Algunos caracteres exceden la cobertura de las fuentes disponibles.", data: null };
    return { ...ok("Archivo generado en memoria."), artifact: { extension, buffer } };
  } };
}

const worksheetName = line(31).refine(value => !/[\\/\[\]:*?]|^'|'$/.test(value) && value.toLowerCase() !== "history");
const workbookInput = z.union([z.strictObject({ table }), z.strictObject({
  sheets: z.array(z.strictObject({ name: worksheetName, table, decimals: z.boolean().optional() })).min(1).max(6)
    .refine(items => new Set(items.map(item => item.name.normalize("NFC").toLowerCase())).size === items.length),
})]);
const slideBlock = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("paragraph"), text: line(160) }),
  z.strictObject({ type: z.literal("bullets"), items: z.array(line(120)).min(1).max(5) }),
]);
const slide = z.union([
  z.strictObject({ title: line(80), points: z.array(line(120)).min(1).max(6) }),
  z.strictObject({ title: line(80), blocks: z.array(slideBlock).min(1).max(6)
    .refine(items => items.reduce((count, item) => count + (item.items?.length ?? 1), 0) <= 8) }),
]);
export const localDocuments = {
  "generar-word": artifact("docx", wordInput, wordFile),
  "generar-pdf": artifact("pdf", document, pdfFile),
  "generar-excel": artifact("xlsx", workbookInput, workbookFile),
  "generar-presentacion": artifact("pptx", z.strictObject({ slides: z.array(slide).min(1).max(12) }), presentationFile),
  "exportar-csv": artifact("csv", z.strictObject({ table }), csvFile),
};
