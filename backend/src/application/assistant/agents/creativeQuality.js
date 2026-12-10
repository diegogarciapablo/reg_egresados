import { AppError } from "../../../shared/errors/AppError.js";

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width &&
  a.y < b.y + b.height && b.y < a.y + a.height;
const rotatedBox = layer => {
  const angle = layer.rotation * Math.PI / 180;
  const width = Math.abs(Math.cos(angle) * layer.width) + Math.abs(Math.sin(angle) * layer.height);
  const height = Math.abs(Math.sin(angle) * layer.width) + Math.abs(Math.cos(angle) * layer.height);
  return { x: layer.x + (layer.width - width) / 2, y: layer.y + (layer.height - height) / 2, width, height };
};
const luminance = color => {
  const values = color.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
};
const contrast = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
};

export function certificateQuality(document) {
  const text = [];
  const issues = [];
  for (const layer of document.layers) {
    const label = layer.name ?? layer.type;
    if (layer.visible === false) continue;
    const box = rotatedBox(layer);
    if (box.x < -.01 || box.y < -.01 || box.x + box.width > document.width + .01 || box.y + box.height > document.height + .01) {
      issues.push("Fuera del área: " + label);
    }
    if (layer.type === "image" && layer.preserveAspect === false) issues.push("Imagen sin proporción protegida: " + label);
    if (!["text", "field"].includes(layer.type)) continue;
    if (layer.size < 10 || (layer.opacity ?? 1) < .75) issues.push("Texto difícil de leer: " + label);
    if (!document.backgroundAssetId && contrast(layer.color, document.background) < 4.5) {
      issues.push("Contraste insuficiente: " + label);
    }
    if (text.some(previous => overlaps(box, previous))) issues.push("Colisión de texto: " + label);
    text.push({ ...box, type: layer.type, field: layer.field });
  }
  if (!text.some(layer => layer.type === "field" && layer.field === "nombre")) issues.push("El nombre debe estar visible.");
  return issues;
}

export function bannerQuality(banner) {
  const issues = [];
  if (banner.overlayOpacity < .62) issues.push("El contraste del texto requiere una capa oscura más intensa.");
  if (banner.title.some(line => line.length > 72)) issues.push("Acorta el título para evitar recortes en móvil.");
  if (banner.mediaType === "image" && (!banner.desktopImage || !banner.mobileImage)) issues.push("Faltan variantes de imagen.");
  for (const [name, layer] of Object.entries(banner.contentLayers ?? {})) {
    if (layer.visible === false && ["titleLine1", "category"].includes(name)) issues.push("Hay texto esencial oculto.");
    for (const overrides of [layer, ...Object.values(layer.deviceOverrides ?? {})]) {
      const x = overrides.x ?? layer.x;
      const width = overrides.widthPct ?? layer.widthPct;
      const halfWidth = x > 20 ? width / 2 : 0;
      if (x - halfWidth < 2 || (overrides.y ?? layer.y) < 12 || (overrides.y ?? layer.y) > 90 || x - halfWidth + width > 98
          || overrides.fontScale < .7) issues.push("Una capa sale de la zona segura o tiene tipografía demasiado pequeña.");
    }
  }
  const content = banner.contentLayers;
  if (content?.titleLine1 && content?.titleLine2 && banner.title[1]) {
    for (const device of ["desktop", "tablet", "mobile"]) {
      const geometry = layer => ({ ...layer, ...layer.deviceOverrides?.[device] });
      const heading = geometry(content.titleLine1);
      const second = geometry(content.titleLine2);
      if (second.y - heading.y < (heading.fontScale ?? 1) * 11) issues.push("Las líneas del título se superponen.");
    }
  }
  return [...new Set(issues)];
}

export function requireQuality(issues) {
  if (issues.length) throw new AppError(issues.join(" "));
}
