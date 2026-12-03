import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { AppError } from "../../shared/errors/AppError.js";
import { inspectRaster } from "../banner/rasterValidation.js";

const execFileAsync = promisify(execFile);
const MAX_ASSET_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 6000;
const MAX_PIXELS = 25_000_000;

function inspectJpeg(buffer) {
  if (buffer.length < 16 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    throw new AppError("Imagen JPEG inválida.");
  }
  let offset = 2;
  let width = 0;
  let height = 0;
  while (offset + 4 < buffer.length) {
    if (buffer[offset] !== 0xff) break;
    while (offset < buffer.length && buffer[offset] === 0xff) offset += 1;
    if (offset >= buffer.length) break;
    const marker = buffer[offset];
    offset += 1;
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buffer.length) break;
    const len = buffer.readUInt16BE(offset);
    if (len < 2 || offset + len > buffer.length) break;
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (offset + 7 > buffer.length) break;
      height = buffer.readUInt16BE(offset + 3);
      width = buffer.readUInt16BE(offset + 5);
      break;
    }
    offset += len;
  }
  if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_PIXELS) {
    throw new AppError("Imagen JPEG inválida o fuera de dimensiones permitidas (máx. 6000×6000 px).");
  }
  return { width, height, mime: "image/jpeg", ext: "jpg" };
}

function inspectLargePng(buffer) {
  if (buffer.length < 45 || !buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw new AppError("Imagen PNG inválida.");
  }
  if (buffer.readUInt32BE(8) !== 13 || buffer.toString("ascii", 12, 16) !== "IHDR") {
    throw new AppError("Imagen PNG inválida.");
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  let end = false;
  let data = false;
  for (let i = 8; i + 12 <= buffer.length;) {
    const n = buffer.readUInt32BE(i);
    const type = buffer.toString("ascii", i + 4, i + 8);
    if (n > buffer.length - i - 12 || ["acTL", "fcTL", "fdAT"].includes(type)) {
      throw new AppError("Solo se admiten imágenes PNG estáticas.");
    }
    if (type === "IDAT") data = true;
    if (type === "IEND") {
      end = n === 0 && i + 12 === buffer.length;
      break;
    }
    i += n + 12;
  }
  if (!end || !data || !width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_PIXELS) {
    throw new AppError("Imagen PNG inválida o fuera de dimensiones permitidas (máx. 6000×6000 px).");
  }
  return { width, height, mime: "image/png", ext: "png" };
}

export function inspectMediaBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24 || buffer.length > MAX_ASSET_BYTES) {
    throw new AppError("Archivo inválido o superior a 8 MB. Formatos permitidos: PNG, JPEG y WebP.");
  }
  // PNG
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return buffer.length <= 3 * 1024 * 1024 ? inspectRaster(buffer) : inspectLargePng(buffer);
  }
  // WebP
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    if (buffer.length > 3 * 1024 * 1024) {
      throw new AppError("Los archivos WebP no pueden superar 3 MB.");
    }
    return inspectRaster(buffer);
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    return inspectJpeg(buffer);
  }
  throw new AppError("Formato no admitido. Usa imágenes estáticas PNG, JPEG o WebP.");
}

export async function toPdfImageBuffer(mimeType, buffer) {
  if (mimeType === "image/png" || mimeType === "image/jpeg") return buffer;
  if (mimeType === "image/webp") {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cs-webp-"));
    try {
      const src = path.join(dir, "in.webp");
      const dst = path.join(dir, "out.png");
      await writeFile(src, buffer);
      await execFileAsync("dwebp", [src, "-o", dst], { timeout: 15000 });
      return await readFile(dst);
    } catch {
      throw new AppError("No se pudo convertir el recurso WebP para PDF. Intenta subirlo en PNG o JPEG.");
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }
  throw new AppError("Tipo de imagen no compatible con PDF.");
}

export async function renderPdfToPng(pdfBuffer, dpi = 300) {
  const safeDpi = Math.max(72, Math.min(300, Math.round(dpi)));
  const dir = await mkdtemp(path.join(os.tmpdir(), "cs-png-"));
  try {
    const src = path.join(dir, "doc.pdf");
    const prefix = path.join(dir, "page");
    await writeFile(src, pdfBuffer);
    await execFileAsync("pdftoppm", ["-png", "-r", String(safeDpi), "-singlefile", src, prefix], { timeout: 30000 });
    return await readFile(`${prefix}.png`);
  } catch {
    throw new AppError("No se pudo rasterizar el certificado a PNG de alta resolución.", 500);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
