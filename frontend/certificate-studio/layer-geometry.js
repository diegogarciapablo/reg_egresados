export const MAX_LAYER_MM = 600;
const minDimension = 0.4;
const qrMinimum = 20;
const round = (value) => Math.round(value * 10) / 10;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function locksAspect(layer) {
  return layer.type === "qr" || (layer.type === "image" ? layer.preserveAspect !== false : layer.lockAspect === true);
}

export function scalesTypography(layer, dir) {
  return dir.length === 2 && (layer.type === "text" || layer.type === "field") && layer.cornerResize !== "box";
}

export function scaleTypography(result, start, factor) {
  result.size = round(clamp(start.size * factor, 6, 120));
  if (start.letterSpacing !== undefined) {
    result.letterSpacing = round(clamp(start.letterSpacing * factor, -2, 20));
  }
}

export function proportionalScale(width, height, deltaW, deltaH, dir) {
  if (dir.length === 1) {
    if (dir === "e" || dir === "w") return width > 0 ? 1 + deltaW / width : 1;
    return height > 0 ? 1 + deltaH / height : 1;
  }
  const diagSq = width * width + height * height;
  if (!diagSq) return 1;
  return 1 + (width * deltaW + height * deltaH) / diagSq;
}

export function layerBounds(layer) {
  const theta = layer.rotation * Math.PI / 180;
  const cos = Math.abs(Math.cos(theta));
  const sin = Math.abs(Math.sin(theta));
  const x = layer.x + layer.width / 2;
  const y = layer.y + layer.height / 2;
  const halfX = (layer.width * cos + layer.height * sin) / 2;
  const halfY = (layer.width * sin + layer.height * cos) / 2;
  return { minX: x - halfX, minY: y - halfY, maxX: x + halfX, maxY: y + halfY };
}

export function fitLayerGeometry(item, page) {
  item.rotation = round(clamp(item.rotation || 0, -180, 180));
  if (item.type === "qr") {
    const theta = item.rotation * Math.PI / 180;
    const factor = Math.abs(Math.cos(theta)) + Math.abs(Math.sin(theta));
    const limit = Math.floor((Math.min(page.width, page.height) - 0.15) / factor * 10) / 10;
    const side = round(clamp(Math.min(item.width, item.height), qrMinimum, limit));
    item.width = side;
    item.height = side;
    const offset = side * (factor - 1) / 2;
    item.x = clamp(round(item.x), Math.ceil(offset * 10) / 10, Math.floor((page.width - side - offset) * 10) / 10);
    item.y = clamp(round(item.y), Math.ceil(offset * 10) / 10, Math.floor((page.height - side - offset) * 10) / 10);
  } else {
    item.x = round(clamp(item.x, -MAX_LAYER_MM, MAX_LAYER_MM));
    item.y = round(clamp(item.y, -MAX_LAYER_MM, MAX_LAYER_MM));
    item.width = round(clamp(item.width, minDimension, MAX_LAYER_MM));
    item.height = round(clamp(item.height, minDimension, MAX_LAYER_MM));
  }
}

export function resizeLayer(start, dir, dx, dy, lock, page) {
  if (dx === 0 && dy === 0) return { ...start };
  const scaleText = scalesTypography(start, dir);
  const horizontal = Number(dir.includes("e")) - Number(dir.includes("w"));
  const vertical = Number(dir.includes("s")) - Number(dir.includes("n"));
  const theta = (start.rotation || 0) * Math.PI / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const localX = dx * cos + dy * sin;
  const localY = dy * cos - dx * sin;
  const deltaW = horizontal * localX;
  const deltaH = vertical * localY;
  const min = start.type === "qr" ? qrMinimum : minDimension;
  const max = start.type === "qr" ? Math.min(page.width, page.height) / (Math.abs(sin) + Math.abs(cos)) : MAX_LAYER_MM;
  let factor = 1;
  let width;
  let height;
  if (lock || scaleText) {
    const preferred = proportionalScale(start.width, start.height, deltaW, deltaH, dir);
    const minScale = Math.max(min / Math.min(start.width, start.height), scaleText ? 6 / start.size : 0);
    const maxScale = Math.min(max / Math.max(start.width, start.height), scaleText ? 120 / start.size : Infinity);
    factor = clamp(preferred, minScale, Math.max(minScale, maxScale));
    width = round(clamp(start.width * factor, min, max));
    height = round(clamp(start.height * factor, min, max));
  } else {
    width = round(clamp(start.width + deltaW, min, max));
    height = round(clamp(start.height + deltaH, min, max));
  }
  const shiftX = horizontal * (width - start.width) / 2;
  const shiftY = vertical * (height - start.height) / 2;
  const result = {
    ...start, width, height,
    x: start.x + (start.width - width) / 2 + shiftX * cos - shiftY * sin,
    y: start.y + (start.height - height) / 2 + shiftX * sin + shiftY * cos,
  };
  if (scaleText) scaleTypography(result, start, factor);
  fitLayerGeometry(result, page);
  return result;
}

export function resizeLayerGroup(starts, box, dir, dx, dy, lockGroup, page) {
  if (dx === 0 && dy === 0) return starts.map((start) => ({ ...start }));
  const bw = Math.max(1, box.maxX - box.minX);
  const bh = Math.max(1, box.maxY - box.minY);
  const horizontal = Number(dir.includes("e")) - Number(dir.includes("w"));
  const vertical = Number(dir.includes("s")) - Number(dir.includes("n"));
  const deltaW = horizontal * dx;
  const deltaH = vertical * dy;
  const anchorX = dir.includes("w") ? box.maxX : box.minX;
  const anchorY = dir.includes("n") ? box.maxY : box.minY;
  const textLayers = starts.filter((start) => scalesTypography(start, dir));
  const rawUniform = proportionalScale(bw, bh, deltaW, deltaH, dir);

  let sx;
  let sy;
  let uniform = rawUniform;
  if (lockGroup || textLayers.length) {
    const floor = Math.max(
      0.01,
      ...textLayers.map((start) => 6 / start.size),
      ...starts.map((start) => (start.type === "qr" ? qrMinimum : minDimension) / Math.min(start.width, start.height)),
    );
    const ceiling = Math.min(
      ...textLayers.map((start) => 120 / start.size),
      ...starts.map((start) => {
        const theta = (start.rotation || 0) * Math.PI / 180;
        const limit = start.type === "qr"
          ? Math.min(page.width, page.height) / (Math.abs(Math.sin(theta)) + Math.abs(Math.cos(theta)))
          : MAX_LAYER_MM;
        return limit / Math.max(start.width, start.height);
      }),
    );
    uniform = clamp(rawUniform, floor, Math.max(floor, ceiling));
    sx = uniform;
    sy = uniform;
  } else {
    const nextW = Math.max(minDimension, bw + deltaW);
    const nextH = Math.max(minDimension, bh + deltaH);
    sx = nextW / bw;
    sy = nextH / bh;
  }

  return starts.map((start) => {
    const lock = locksAspect(start);
    const itemFloor = (start.type === "qr" ? qrMinimum : minDimension) / Math.min(start.width, start.height);
    const itemCeiling = MAX_LAYER_MM / Math.max(start.width, start.height);
    const itemScale = lock ? clamp(uniform, itemFloor, Math.max(itemFloor, itemCeiling)) : uniform;
    const width = round(start.width * (lock ? itemScale : sx));
    const height = round(start.height * (lock ? itemScale : sy));
    const result = {
      ...start,
      width,
      height,
      x: round(anchorX + (start.x + start.width / 2 - anchorX) * sx - width / 2),
      y: round(anchorY + (start.y + start.height / 2 - anchorY) * sy - height / 2),
    };
    if (scalesTypography(start, dir)) scaleTypography(result, start, uniform);
    fitLayerGeometry(result, page);
    return result;
  });
}
