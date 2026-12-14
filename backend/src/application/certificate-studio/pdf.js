import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { AppError } from "../../shared/errors/AppError.js";
import { toPdfImageBuffer } from "./media.js";
import { FOLIO_FIELD, systemField, VERIFICATION_CODE_FIELD } from "../../../../frontend/certificate-studio/system-fields.js";
import { issueDesign } from "../../../../frontend/certificate-studio/issue-design.js";
import { layerBounds } from "../../../../frontend/certificate-studio/layer-geometry.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontsDir = path.resolve(__dirname, "..", "..", "..", "..", "frontend", "certificate-studio", "fonts");

const pt = (mm) => mm * 72 / 25.4;

const STANDARD_FAMILIES = {
  sans: { normal: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique", boldItalic: "Helvetica-BoldOblique" },
  serif: { normal: "Times-Roman", bold: "Times-Bold", italic: "Times-Italic", boldItalic: "Times-BoldItalic" },
  mono: { normal: "Courier", bold: "Courier-Bold", italic: "Courier-Oblique", boldItalic: "Courier-BoldOblique" },
};

const CUSTOM_FONT_FILES = {
  montserrat: {
    normal: "Montserrat-Regular.ttf",
    bold: "Montserrat-Bold.ttf",
    italic: "Montserrat-Italic.ttf",
    boldItalic: "Montserrat-BoldItalic.ttf",
  },
  inter: { normal: "Inter-Regular.ttf", bold: "Inter-Bold.ttf", italic: "Inter-Regular.ttf", boldItalic: "Inter-Bold.ttf" },
  opensans: { normal: "OpenSans-Regular.ttf", bold: "OpenSans-Bold.ttf", italic: "OpenSans-Italic.ttf", boldItalic: "OpenSans-Bold.ttf" },
  notosans: { normal: "NotoSans-Regular.ttf", bold: "NotoSans-Bold.ttf", italic: "NotoSans-Italic.ttf", boldItalic: "NotoSans-Bold.ttf" },
  playfair: { normal: "PlayfairDisplay-Regular.ttf", bold: "PlayfairDisplay-Bold.ttf", italic: "PlayfairDisplay-Italic.ttf", boldItalic: "PlayfairDisplay-Bold.ttf" },
  lora: { normal: "Lora-Regular.ttf", bold: "Lora-Bold.ttf", italic: "Lora-Italic.ttf", boldItalic: "Lora-Bold.ttf" },
  cinzel: { normal: "Cinzel-Regular.ttf", bold: "Cinzel-Bold.ttf", italic: "Cinzel-Regular.ttf", boldItalic: "Cinzel-Bold.ttf" },
  baskerville: { normal: "LibreBaskerville-Regular.ttf", bold: "LibreBaskerville-Bold.ttf", italic: "LibreBaskerville-Italic.ttf", boldItalic: "LibreBaskerville-Bold.ttf" },
  greatvibes: { normal: "GreatVibes-Regular.ttf", bold: "GreatVibes-Regular.ttf", italic: "GreatVibes-Regular.ttf", boldItalic: "GreatVibes-Regular.ttf" },
};

// Standard WinAnsi regex (only used when falling back to PDFKit built-in fonts)
const unsupportedWinAnsi = /[^\n -~\u00a0-\u00ffŒœŠšŸŽžƒˆ˜‐‑–—‘’‚“”„†‡•…‰‹›\u202f€™]/u;

function variantKey(layer) {
  if (layer.bold && layer.italic) return "boldItalic";
  if (layer.bold) return "bold";
  if (layer.italic) return "italic";
  return "normal";
}

function registerCustomFont(pdf, fontKey, variant) {
  const map = CUSTOM_FONT_FILES[fontKey];
  if (!map) return null;
  const fileName = map[variant] || map.normal;
  const fullPath = path.join(fontsDir, fileName);
  if (!existsSync(fullPath)) return null;
  const regName = `${fontKey}_${variant}`;
  pdf.registerFont(regName, fullPath);
  return regName;
}

function hasAllGlyphs(pdf, text) {
  const fontObj = pdf._font?.font;
  if (!fontObj || typeof fontObj.hasGlyphForCodePoint !== "function") return true;
  for (const ch of text) {
    if (ch === "\n" || ch === "\r" || ch === " " || ch === "\t") continue;
    if (!fontObj.hasGlyphForCodePoint(ch.codePointAt(0))) return false;
  }
  return true;
}

function selectFontWithCoverage(pdf, layer, text) {
  const variant = variantKey(layer);
  if (CUSTOM_FONT_FILES[layer.font]) {
    const customName = registerCustomFont(pdf, layer.font, variant);
    if (customName) {
      pdf.font(customName);
      if (hasAllGlyphs(pdf, text)) return customName;
      // Fallback to Noto Sans for extended Unicode coverage instead of silent tofu boxes
      const fallback = registerCustomFont(pdf, "notosans", variant);
      if (fallback) {
        pdf.font(fallback);
        if (hasAllGlyphs(pdf, text)) return fallback;
      }
      throw new AppError("Una capa contiene caracteres Unicode que ninguna tipografía empaquetada cubre.");
    }
  }

  const std = (STANDARD_FAMILIES[layer.font] || STANDARD_FAMILIES.sans)[variant];
  if (!unsupportedWinAnsi.test(text)) {
    pdf.font(std);
    return std;
  }
  // If a legacy sans/serif/mono layer receives extended Unicode, switch cleanly to Noto Sans
  const fallback = registerCustomFont(pdf, "notosans", variant);
  if (fallback) {
    pdf.font(fallback);
    if (hasAllGlyphs(pdf, text)) return fallback;
  }
  throw new AppError("Una capa contiene caracteres que la fuente PDF no admite.");
}

function drawQr(pdf, box, url, quietZone = 4) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const qz = Math.max(4, Math.min(8, Math.round(quietZone ?? 4)));
  const size = Math.min(box.width, box.height);
  const x = box.x + (box.width - size) / 2;
  const y = box.y + (box.height - size) / 2;
  const cell = size / (modules.size + qz * 2);
  pdf.rect(x, y, size, size).fill("#ffffff");
  for (let row = 0; row < modules.size; row += 1) {
    for (let col = 0; col < modules.size; col += 1) {
      if (modules.get(row, col)) pdf.rect(x + (col + qz) * cell, y + (row + qz) * cell, cell, cell);
    }
  }
  pdf.fill("#000000");
}

function textLayer(pdf, box, layer, text, minimum = 6) {
  text = text.normalize("NFC");
  if (!text) return false;
  selectFontWithCoverage(pdf, layer, text);
  pdf.fillColor(layer.color);
  const lineHeight = layer.lineHeight ?? 1.2;
  const charSpace = layer.letterSpacing ?? 0;
  const optionsFor = (size) => ({
    width: box.width,
    align: layer.align,
    lineGap: Math.max(-0.25 * size, (lineHeight - 1.2) * size),
    characterSpacing: charSpace,
  });
  const fits = (size) => {
    const options = optionsFor(size);
    // PDFKit includes the final line gap in its measurement, even when it is negative.
    const measuredHeight = pdf.fontSize(size).heightOfString(text, options) - Math.min(0, options.lineGap);
    return measuredHeight <= box.height + 0.001;
  };
  let size = layer.size;
  if (size < minimum || (minimum > 6 && layer.autoFit === false && !fits(size))) return false;
  if (layer.autoFit !== false && !fits(size)) {
    let low = minimum;
    let high = size;
    if (!fits(low)) {
      if (minimum > 6) return false;
      throw new AppError("Un texto no cabe en su capa. Amplía el espacio en la plantilla.");
    }
    for (let i = 0; i < 8; i += 1) {
      const middle = (low + high) / 2;
      if (fits(middle)) low = middle;
      else high = middle;
    }
    size = low;
  }
  const headroom = Math.max(3, size * 0.22);
  pdf.rect(box.x - 1, box.y - headroom, box.width + 2, box.height + headroom + 2).clip();
  pdf.fontSize(size).text(text, box.x, box.y, { ...optionsFor(size), height: box.height + 0.01 });
  return true;
}

function drawCertificateReference(pdf, page, text, { right = false, size = 8, exclude = [] } = {}) {
  const width = pt(page.width);
  const height = pt(page.height);
  pdf.font("Helvetica").fontSize(size);
  const labelWidth = pdf.widthOfString(text) + 8;
  const cardHeight = 13;
  const margin = pt(5);
  const primary = [margin, width - margin - labelWidth];
  const xOptions = right ? primary.reverse() : primary;
  let x = xOptions[0];
  let y = height - pt(7);
  const overlaps = (left, top) => exclude.some(({ minX, minY, maxX, maxY }) =>
    left < pt(maxX) && left + labelWidth > pt(minX) && top < pt(maxY) && top + cardHeight > pt(minY));
  while (y > margin && xOptions.every((left) => overlaps(left, y))) y -= cardHeight;
  x = xOptions.find((left) => !overlaps(left, y)) ?? x;
  pdf.rect(x, y, labelWidth, cardHeight).fill("#ffffff");
  pdf.fillColor("#26384d").text(text, x + 4, y + 2, { lineBreak: false });
  return { minX: x / pt(1), minY: y / pt(1), maxX: (x + labelWidth) / pt(1), maxY: (y + cardHeight) / pt(1) };
}

function drawShape(pdf, box, layer) {
  const fillOn = layer.shape === "line" ? false : layer.fillEnabled !== false;
  const strokeWidthPt = pt(layer.strokeWidth || (layer.shape === "line" ? Math.max(0.4, layer.height) : 0));
  const strokeColor = layer.strokeColor || layer.color;
  const strokeOn = strokeWidthPt > 0 && Boolean(strokeColor);
  if (!fillOn && !strokeOn) return;

  if (layer.shape === "line") {
    const cy = box.y + box.height / 2;
    pdf.lineWidth(Math.max(0.5, pt(Math.min(layer.height, layer.strokeWidth || layer.height))))
      .moveTo(box.x, cy)
      .lineTo(box.x + box.width, cy)
      .stroke(strokeColor);
    return;
  }

  const inset = strokeOn ? Math.min(strokeWidthPt / 2, box.width / 2 - 0.1, box.height / 2 - 0.1) : 0;
  const x = box.x + inset;
  const y = box.y + inset;
  const w = Math.max(0.2, box.width - inset * 2);
  const h = Math.max(0.2, box.height - inset * 2);

  if (layer.shape === "ellipse") {
    pdf.ellipse(x + w / 2, y + h / 2, w / 2, h / 2);
  } else if (layer.shape === "diamond") {
    pdf.polygon(
      [x + w / 2, y],
      [x + w, y + h / 2],
      [x + w / 2, y + h],
      [x, y + h / 2],
    );
  } else if (layer.shape === "frame") {
    // Institutional double ornamental frame
    const sw = Math.max(1, strokeWidthPt || pt(1.2));
    pdf.lineWidth(sw).rect(x, y, w, h).stroke(strokeColor);
    const gap = Math.min(pt(3.2), w * 0.15, h * 0.15);
    pdf.lineWidth(Math.max(0.4, sw * 0.4)).rect(x + gap, y + gap, Math.max(0.2, w - gap * 2), Math.max(0.2, h - gap * 2)).stroke(layer.color || strokeColor);
    return;
  } else {
    const radius = Math.min(pt(layer.borderRadius || 0), w / 2, h / 2);
    if (radius > 0.1) pdf.roundedRect(x, y, w, h, radius);
    else pdf.rect(x, y, w, h);
  }

  if (strokeOn) pdf.lineWidth(strokeWidthPt);
  if (fillOn && strokeOn) pdf.fillAndStroke(layer.color, strokeColor);
  else if (fillOn) pdf.fill(layer.color);
  else pdf.stroke(strokeColor);
}

async function resolveAssetBuffer(assets, assetId) {
  const entry = assets.get(assetId);
  if (!entry) return null;
  if (Buffer.isBuffer(entry)) return entry;
  return toPdfImageBuffer(entry.mimeType, entry.content);
}

export async function renderCertificate({ template, participant, assets, verificationUrl, folio, verificationCode, watermark = false, official = false }) {
  const page = issueDesign(template, { official });
  const width = pt(page.width);
  const height = pt(page.height);

  // Pre-convert any WebP assets asynchronously before synchronous PDFKit drawing
  const resolvedAssets = new Map();
  const assetIds = new Set([
    ...page.layers.filter((l) => l.type === "image" && l.visible !== false).map((l) => l.assetId),
    ...(page.backgroundAssetId ? [page.backgroundAssetId] : []),
  ]);
  for (const id of assetIds) {
    const buf = await resolveAssetBuffer(assets, id);
    if (!buf) throw new AppError("Falta un recurso gráfico de la plantilla.");
    resolvedAssets.set(id, buf);
  }

  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      size: [width, height],
      margin: 0,
      info: { Title: template.name, Author: "Universidad Autónoma Juan Misael Saracho", Subject: folio },
    });
    const chunks = [];
    pdf.on("data", (chunk) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
    try {
      pdf.rect(0, 0, width, height).fill(page.background);
      if (page.backgroundAssetId) {
        const bgAsset = resolvedAssets.get(page.backgroundAssetId);
        pdf.save();
        if (page.backgroundOpacity !== undefined && page.backgroundOpacity < 1) {
          pdf.opacity(page.backgroundOpacity);
        }
        pdf.image(bgAsset, 0, 0, { width, height });
        pdf.restore();
      }
      pdf.save().rect(0, 0, width, height).clip();
      const references = { [FOLIO_FIELD]: folio, [VERIFICATION_CODE_FIELD]: verificationCode };
      const printed = new Set();
      const qrBounds = [];
      for (const layer of page.layers) {
        if (layer.visible === false) continue;
        const box = { x: pt(layer.x), y: pt(layer.y), width: pt(layer.width), height: pt(layer.height) };
        pdf.save();
        if (layer.opacity !== undefined && layer.opacity < 1) pdf.opacity(layer.opacity);
        pdf.rotate(layer.rotation, { origin: [box.x + box.width / 2, box.y + box.height / 2] });
        if (layer.type === "image") {
          const asset = resolvedAssets.get(layer.assetId);
          if (layer.preserveAspect === false) {
            pdf.image(asset, box.x, box.y, { width: box.width, height: box.height });
          } else {
            pdf.image(asset, box.x, box.y, { fit: [box.width, box.height], align: "center", valign: "center" });
          }
        } else if (layer.type === "shape") {
          drawShape(pdf, box, layer);
        } else if (layer.type === "qr") {
          drawQr(pdf, box, verificationUrl, layer.quietZone);
          qrBounds.push(layerBounds(layer));
        } else if (layer.type === "field" && systemField(layer.field)) {
          const value = references[layer.field];
          const bounds = layerBounds(layer);
          const inPage = bounds.minX >= 2 && bounds.minY >= 2 && bounds.maxX <= page.width - 2 && bounds.maxY <= page.height - 2;
          if (value && inPage && (layer.opacity ?? 1) >= 0.8 && textLayer(pdf, box, layer, value, 8)) printed.add(layer.field);
        } else {
          textLayer(pdf, box, layer, layer.type === "text" ? layer.text : participant[layer.field] ?? "");
        }
        pdf.restore();
      }
      pdf.restore();
      if (watermark) {
        pdf.save();
        pdf.opacity(0.16).rotate(-25, { origin: [width / 2, height / 2] });
        pdf.font("Helvetica-Bold").fontSize(42).fillColor("#7a1f2b")
          .text("PRUEBA · SIN VALIDEZ OFICIAL", 0, height / 2 - 22, { width, align: "center" });
        pdf.restore();
      }
      if (folio && !printed.has(FOLIO_FIELD)) {
        qrBounds.push(drawCertificateReference(pdf, page, folio, { right: true, size: 7, exclude: qrBounds }));
      }
      if (verificationCode && !printed.has(VERIFICATION_CODE_FIELD)) {
        drawCertificateReference(pdf, page, `Código de verificación: ${verificationCode}`, { exclude: qrBounds });
      }
      pdf.end();
    } catch (error) {
      pdf.destroy();
      reject(error);
    }
  });
}

export async function generateQrPng(url, width = 420) {
  return QRCode.toBuffer(url, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 4,
    width: Math.max(200, Math.min(1024, width)),
    color: { dark: "#000000", light: "#ffffff" },
  });
}

export function publicVerificationUrl(configuredUrl, token, code) {
  let url;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new AppError("Configura una URL pública de verificación válida.", 503);
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new AppError("Configura una URL pública de verificación válida.", 503);
  }
  if (code) url.searchParams.set("code", code);
  else url.hash = token;
  return url.href;
}
