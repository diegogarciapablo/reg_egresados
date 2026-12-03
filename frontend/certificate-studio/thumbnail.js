import { assetUrl } from "./api.js";
import { qrPreviewSvg, sampleValueForField } from "./icons.js";
import { FONT_CSS_MAP } from "./templates-demo.js";

/**
 * Renderiza una miniatura real y fiel a escala desde el documento JSONB del certificado.
 */
export function renderDocumentThumbnail(doc, { widthPx = 290, maxHeightPx = null, samplePreview = true } = {}) {
  const safeW = Number(doc?.width) || 297;
  const safeH = Number(doc?.height) || 210;
  const maxH = maxHeightPx ?? (widthPx <= 320 ? 185 : Math.round(widthPx * 0.78));
  const w = Math.min(widthPx, maxH * safeW / safeH);
  const mm = (value) => `${100 * value / safeW}cqi`;

  const stage = document.createElement("div");
  stage.className = "cs-thumb-stage";
  stage.style.maxWidth = `min(100%, ${w}px)`;

  const sheet = document.createElement("div");
  sheet.className = "cs-thumb-sheet";
  sheet.style.aspectRatio = `${safeW} / ${safeH}`;
  sheet.style.background = doc?.background || "#ffffff";

  if (doc?.backgroundAssetId) {
    const bg = document.createElement("img");
    bg.className = "cs-thumb-bg";
    bg.alt = "";
    bg.loading = "lazy";
    bg.src = assetUrl(doc.backgroundAssetId);
    bg.style.opacity = String(doc.backgroundOpacity ?? 1);
    sheet.append(bg);
  }

  for (const item of doc?.layers || []) {
    if (item.visible === false) continue;
    const node = document.createElement("div");
    node.className = "cs-thumb-layer";
    node.style.left = `${100 * item.x / safeW}%`;
    node.style.top = `${100 * item.y / safeH}%`;
    node.style.width = `${100 * item.width / safeW}%`;
    node.style.height = `${100 * item.height / safeH}%`;
    node.style.transform = `rotate(${item.rotation || 0}deg)`;
    node.style.opacity = String(item.opacity ?? 1);

    if (item.type === "text" || item.type === "field") {
      node.style.fontFamily = FONT_CSS_MAP[item.font] || FONT_CSS_MAP.sans;
      node.style.fontSize = mm(item.size * 25.4 / 72);
      node.style.fontWeight = item.bold ? "700" : "400";
      node.style.fontStyle = item.italic ? "italic" : "normal";
      node.style.lineHeight = String(item.lineHeight ?? 1.2);
      if (item.letterSpacing) node.style.letterSpacing = mm(item.letterSpacing * 25.4 / 72);
      node.style.textAlign = item.align || "center";
      node.style.color = item.color || "#14213D";
      node.textContent = item.type === "text"
        ? item.text
        : (samplePreview ? sampleValueForField(item.field, doc.fields) : `{${item.field}}`);
    } else if (item.type === "shape") {
      if (item.shape === "line") {
        node.style.background = item.strokeColor || item.color || "#14213D";
      } else if (item.shape === "diamond") {
        node.style.background = item.fillEnabled !== false ? item.color : "transparent";
        node.style.clipPath = "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)";
      } else if (item.shape === "frame") {
        node.style.border = `${mm(item.strokeWidth || 1.2)} solid ${item.strokeColor || "#14213D"}`;
        const inner = document.createElement("span");
        inner.style.cssText = `position:absolute; inset:${mm(2.6)}`;
        inner.style.border = `${mm(0.6)} solid ${item.color || item.strokeColor || "#7A1F2B"}`;
        node.append(inner);
      } else {
        node.style.background = item.fillEnabled !== false ? item.color : "transparent";
        if (item.strokeWidth > 0 && item.strokeColor) node.style.border = `${mm(item.strokeWidth)} solid ${item.strokeColor}`;
        node.style.borderRadius = item.shape === "ellipse" ? "50%" : mm(item.borderRadius || 0);
      }
    } else if (item.type === "image") {
      const img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.src = assetUrl(item.assetId);
      img.style.objectFit = item.preserveAspect === false ? "fill" : "contain";
      node.append(img);
    } else if (item.type === "qr") {
      node.innerHTML = qrPreviewSvg(item.quietZone ?? 4);
    }
    sheet.append(node);
  }

  stage.append(sheet);
  return stage;
}
