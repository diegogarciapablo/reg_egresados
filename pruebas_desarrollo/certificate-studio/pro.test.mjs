import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { buildSafeFilename, csvSafeCell, parse, templateInput } from "../../backend/src/application/certificate-studio/validation.js";
import { buildParticipantTemplateCsv, buildParticipantTemplateXlsx, readParticipantFileDetailed, validateParticipants } from "../../backend/src/application/certificate-studio/participants.js";
import { renderCertificate } from "../../backend/src/application/certificate-studio/pdf.js";
import { fillWorkbook } from "./xlsx-fixture.mjs";
import { layerBounds, proportionalScale, resizeLayer, resizeLayerGroup } from "../../frontend/certificate-studio/layer-geometry.js";
import { normalizeVerificationCode } from "../../frontend/certificate-studio/verification-code.js";
import { VERIFICATION_CODE_FIELD } from "../../frontend/certificate-studio/system-fields.js";

test("csvSafeCell neutraliza fórmulas contra CSV injection", () => {
  assert.equal(csvSafeCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(csvSafeCell("+1+2"), `"'+1+2"`);
  assert.equal(csvSafeCell("-10"), `"'-10"`);
  assert.equal(csvSafeCell("@SUM(A1)"), `"'@SUM(A1)"`);
  assert.equal(csvSafeCell("Ana María"), `"Ana María"`);
});

test("buildSafeFilename sanitiza caracteres inseguros y acentos", () => {
  assert.equal(
    buildSafeFilename("{folio}_{nombre}", { folio: "UAJMS-2026-0000001", nombre: "María José / ../../Ñandú" }),
    "UAJMS-2026-0000001_Maria_Jose_Nandu.pdf",
  );
});

test("Generación de plantillas CSV y Excel dinámicas y lectura detallada", async () => {
  const fields = [
    { key: "nombre", label: "Nombre completo", required: true },
    { key: "curso", label: "Curso", required: true },
  ];
  const csvStr = buildParticipantTemplateCsv(fields);
  assert.ok(csvStr.startsWith("\uFEFF"));
  const csvParsed = await readParticipantFileDetailed({ originalname: "modelo.csv", buffer: Buffer.from(csvStr, "utf8") });
  assert.deepEqual(csvParsed.headers, ["Nombre completo", "Curso"]);
  assert.equal(csvParsed.delimiter, ";");

  const xlsxBuf = buildParticipantTemplateXlsx(fields);
  const xlsxParts = unzipSync(xlsxBuf);
  assert.match(strFromU8(xlsxParts["xl/worksheets/sheet2.xml"]), /drawing r:id="rId1"/);
  assert.ok(xlsxParts["xl/media/escudo-uajms.jpg"].length > 1000);
  assert.ok(xlsxParts["xl/media/logo-informatica.png"].length > 1000);
  assert.match(strFromU8(xlsxParts["xl/worksheets/sheet1.xml"]), /fitToWidth="1"/);
  await assert.rejects(readParticipantFileDetailed({ originalname: "modelo.xlsx", buffer: xlsxBuf }), /entre 1 y 1000/);
  const xlsxParsed = await readParticipantFileDetailed({ originalname: "modelo.xlsx", buffer: fillWorkbook(xlsxBuf, [["Título ficticio Ñandú", "Curso ficticio"]]) });
  assert.deepEqual(xlsxParsed.headers, ["Nombre completo", "Curso"]);
  assert.deepEqual(xlsxParsed.sheets, ["Participantes", "Instrucciones"]);
  assert.deepEqual(xlsxParsed.rows, [["Título ficticio Ñandú", "Curso ficticio"]]);
});

test("Redimensionar lados y esquinas conserva el ancla y permite sangrado", () => {
  const page = { width: 297, height: 210 };
  const shape = { type: "shape", x: 10, y: 30, width: 40, height: 20, rotation: 0 };
  const west = resizeLayer(shape, "w", -25, 0, false, page);
  assert.deepEqual([west.x, west.width, west.height], [-15, 65, 20]);
  assert.equal(west.x + west.width, shape.x + shape.width);
  const south = resizeLayer(shape, "s", 0, -5, false, page);
  assert.deepEqual([south.y, south.width, south.height], [30, 40, 15]);
  const rotate = resizeLayer({ ...shape, rotation: 90 }, "e", 0, 15, false, page);
  assert.deepEqual([rotate.x, rotate.y, rotate.width, rotate.height], [2.5, 37.5, 55, 20]);
  const qr = resizeLayer({ ...shape, type: "qr", width: 28, height: 28, x: 240, rotation: 45 }, "se", 300, 300, true, page);
  const bounds = layerBounds(qr);
  assert.equal(qr.width, qr.height);
  assert.ok(bounds.minX >= 0 && bounds.maxX <= page.width && bounds.minY >= 0 && bounds.maxY <= page.height);
});

test("El código UAJ se normaliza y los folios quedan fuera del formato público", () => {
  assert.equal(normalizeVerificationCode("  uaj – abcd - 5678  jklm  "), "UAJ-ABCD-5678-JKLM");
  assert.equal(normalizeVerificationCode("UAJMS-2026-0000001"), null);
  assert.equal(normalizeVerificationCode("DEMO-ABCDEF0123456789ABCDEF01"), null);
});

test("Las esquinas escalan la tipografía y los lados conservan el tamaño de fuente", () => {
  const page = { width: 297, height: 210 };
  const field = { type: "field", field: VERIFICATION_CODE_FIELD, x: 30, y: 30, width: 60, height: 20, rotation: 0, size: 18, letterSpacing: 0.6 };
  const corner = resizeLayer(field, "nw", -30, -10, false, page);
  assert.deepEqual([corner.width, corner.height, corner.size, corner.letterSpacing], [90, 30, 27, 0.9]);
  assert.deepEqual([corner.x + corner.width, corner.y + corner.height], [90, 50]);
  const rotated = resizeLayer({ ...field, rotation: 90 }, "se", -10, 30, false, page);
  assert.deepEqual([rotated.x, rotated.y, rotated.width, rotated.height, rotated.size], [10, 40, 90, 30, 27]);
  const side = resizeLayer(field, "e", 30, 0, false, page);
  assert.deepEqual([side.width, side.height, side.size], [90, 20, 18]);
  const box = resizeLayer({ ...field, cornerResize: "box" }, "se", 15, 12, false, page);
  assert.deepEqual([box.width, box.height, box.size], [75, 32, 18]);
});

test("Escalado tipográfico progresivo sin saltos bruscos ni acumulación de escala en distintos niveles de zoom", () => {
  const page = { width: 297, height: 210 };
  const wideText = Object.freeze({ type: "text", x: 24, y: 31.5, width: 249, height: 6, rotation: 0, size: 9, letterSpacing: 1.4 });
  const wideField = Object.freeze({ type: "field", field: "nombre", x: 24, y: 80, width: 249, height: 21, rotation: 0, size: 31, letterSpacing: 0.4 });
  const zooms = [0.34, 0.5, 1, 1.5];

  for (const zoom of zooms) {
    const pxPerMm = (96 / 25.4) * zoom;
    for (const layer of [wideText, wideField]) {
      let prevWidthGrow = layer.width;
      let prevSizeGrow = layer.size;
      let prevWidthShrink = layer.width;
      let prevSizeShrink = layer.size;

      for (const px of [1, 5, 10, 80]) {
        const deltaMm = px / pxPerMm;
        const grown = resizeLayer(layer, "se", deltaMm, deltaMm, false, page);
        const shrunk = resizeLayer(layer, "se", -deltaMm, -deltaMm, false, page);

        // Ancla opuesta (nw) permanece fija
        assert.equal(grown.x, layer.x);
        assert.equal(grown.y, layer.y);
        assert.equal(shrunk.x, layer.x);
        assert.equal(shrunk.y, layer.y);

        // Progresión monótona y suave al agrandar y reducir
        assert.ok(grown.width >= prevWidthGrow && grown.size >= prevSizeGrow);
        assert.ok(shrunk.width <= prevWidthShrink && shrunk.size <= prevSizeShrink);
        prevWidthGrow = grown.width;
        prevSizeGrow = grown.size;
        prevWidthShrink = shrunk.width;
        prevSizeShrink = shrunk.size;

        // Regresión: un arrastre de 5 px incluso al 34 % en cajas muy anchas y bajas (< 3 % de cambio, nunca +65 %)
        if (px <= 5) {
          assert.ok(Math.abs(grown.size - layer.size) / layer.size < 0.05, `Salto excesivo (${grown.size} vs ${layer.size}) a zoom ${zoom}`);
          assert.ok(Math.abs(shrunk.size - layer.size) / layer.size < 0.05, `Caída excesiva (${shrunk.size} vs ${layer.size}) a zoom ${zoom}`);
        }
      }
    }
  }

  // Simulación de 25 pasos incrementales de ida y vuelta desde el estado inicial: sin acumulación ni deriva
  const pxPerMm = (96 / 25.4) * 0.5;
  let last = wideField;
  for (let step = 1; step <= 25; step += 1) {
    const mm = (step * 2) / pxPerMm;
    last = resizeLayer(wideField, "nw", -mm, -mm, false, page);
    assert.ok(Math.abs((last.x + last.width) - (wideField.x + wideField.width)) <= 0.11);
    assert.ok(Math.abs((last.y + last.height) - (wideField.y + wideField.height)) <= 0.11);
  }
  const direct = resizeLayer(wideField, "nw", -50 / pxPerMm, -50 / pxPerMm, false, page);
  assert.deepEqual(last, direct);

  // Detectar explícitamente que reutilizar el estado mutado con desplazamiento total acumularía escala
  let compounded = wideField;
  for (let step = 1; step <= 10; step += 1) {
    compounded = resizeLayer(compounded, "se", step * 4, step * 4, false, page);
  }
  const fromOrigin = resizeLayer(wideField, "se", 40, 40, false, page);
  assert.ok(compounded.width > fromOrigin.width && compounded.size > fromOrigin.size,
    "Reutilizar el estado mutado con desplazamiento total provoca acumulación incorrecta frente al estado inicial");

  // Regresar al punto inicial recupera geometría y tipografía exactas
  const backToOrigin = resizeLayer(wideField, "nw", 0, 0, false, page);
  assert.deepEqual(backToOrigin, wideField);

  // Proyección diagonal exacta para esquinas y eje directo para lados
  assert.equal(proportionalScale(249, 6, 0, 0, "se"), 1);
  assert.ok(Math.abs(proportionalScale(249, 6, 4, 4, "se") - (1 + (249 * 4 + 6 * 4) / (249 * 249 + 6 * 6))) < 1e-12);
  assert.equal(proportionalScale(30, 30, 15, 0, "e"), 1.5);
});

test("Redimensionado grupal escala textos proporcionalmente sin explosión y conserva QR cuadrado", () => {
  const page = { width: 297, height: 210 };
  const starts = [
    Object.freeze({ type: "text", x: 24, y: 31.5, width: 249, height: 6, rotation: 0, size: 9, letterSpacing: 1.4 }),
    Object.freeze({ type: "field", field: "nombre", x: 24, y: 45, width: 249, height: 18, rotation: 0, size: 28, letterSpacing: 0.4 }),
    Object.freeze({ type: "qr", x: 243, y: 150, width: 30, height: 30, rotation: 0 }),
  ];
  const box = { minX: 24, minY: 31.5, maxX: 273, maxY: 180 };
  const pxPerMm = (96 / 25.4) * 0.34;
  const smallMm = 5 / pxPerMm;

  const grown = resizeLayerGroup(starts, box, "se", smallMm, smallMm, false, page);
  assert.ok(grown[0].size >= 9 && grown[0].size <= 9.5);
  assert.ok(grown[1].size >= 28 && grown[1].size <= 29.5);
  assert.equal(grown[2].width, grown[2].height);

  // Lado derecho del grupo conserva tamaño tipográfico y QR cuadrado
  const side = resizeLayerGroup(starts, box, "e", 20, 0, false, page);
  assert.equal(side[0].size, 9);
  assert.equal(side[1].size, 28);
  assert.equal(side[2].width, side[2].height);

  // Volver al origen recupera los valores originales exactos
  const reset = resizeLayerGroup(starts, box, "se", 0, 0, false, page);
  assert.deepEqual(reset, starts);
});

test("Los campos automáticos quedan fuera de los datos de participantes", () => {
  const fields = [
    { key: "nombre", label: "Nombre completo", required: true },
    { key: VERIFICATION_CODE_FIELD, label: "Código de verificación", required: true },
  ];
  const [checked] = validateParticipants(fields, [{ nombre: "Nombre ficticio", [VERIFICATION_CODE_FIELD]: "UAJ-AAAA-AAAA-AAAA" }]);
  assert.deepEqual(checked.values, { nombre: "Nombre ficticio" });
  assert.deepEqual(checked.errors, []);
  assert.doesNotMatch(buildParticipantTemplateCsv(fields), /Código de verificación/);
  const xlsx = unzipSync(buildParticipantTemplateXlsx(fields));
  assert.doesNotMatch(strFromU8(xlsx["xl/worksheets/sheet1.xml"]), /Código de verificación/);
});

test("Renderizado PDF con tipografías OFL empaquetadas y Unicode completo sin errores", async () => {
  const tpl = parse(templateInput, {
    name: "Test Unicode Pro",
    category: "participacion",
    isDemo: true,
    document: {
      width: 297,
      height: 210,
      background: "#fdfcf8",
      bleedMm: 3,
      fields: [{ key: "nombre", label: "Nombre", required: true }],
      layers: [
        { id: "11111111-1111-4111-8111-111111111111", type: "shape", shape: "frame", x: 10, y: 10, width: 277, height: 190, rotation: 0, locked: false, color: "#7A1F2B", strokeColor: "#14213D", strokeWidth: 1.2, fillEnabled: false },
        { id: "22222222-2222-4222-8222-222222222222", type: "text", text: "UNIVERSIDAD AUTÓNOMA · ÑANDÚ · ÜBER · ÉCOLE", x: 20, y: 30, width: 257, height: 16, rotation: 0, locked: false, font: "cinzel", size: 16, bold: true, color: "#14213D", align: "center", letterSpacing: 0.6 },
        { id: "33333333-3333-4333-8333-333333333333", type: "field", field: "nombre", x: 20, y: 80, width: 257, height: 26, rotation: 0, locked: false, font: "greatvibes", size: 36, color: "#7A1F2B", align: "center" },
        { id: "44444444-4444-4444-8444-444444444444", type: "qr", x: 245, y: 155, width: 30, height: 30, rotation: 0, locked: false, quietZone: 4 },
      ],
    },
  });
  const pdf = await renderCertificate({
    template: tpl,
    participant: { nombre: "Ing. Óscar Ávila Güemes — João Peña" },
    assets: new Map(),
    verificationUrl: "http://localhost:8080/verificar-certificado#AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    folio: "UAJMS-2026-9999999",
  });
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.length > 5000);
});
