import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { AppError } from "../../../shared/errors/AppError.js";

const storageRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../multimedia/posgrados"
);

const imageFormats = {
  jpg: { contentType: "image/jpeg" },
  png: { contentType: "image/png" },
  webp: { contentType: "image/webp" },
};

function detectImageFormat(file) {
  const { buffer, mimetype } = file;
  let extension;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) extension = "jpg";
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) extension = "png";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") extension = "webp";

  if (!extension || imageFormats[extension].contentType !== mimetype) {
    throw new AppError("La imagen debe ser un archivo JPEG, PNG o WebP válido.");
  }

  return extension;
}

export class PostgraduateImageStore {
  async save(file) {
    const extension = detectImageFormat(file);
    const filename = `posgrado-${randomUUID()}.${extension}`;
    await mkdir(storageRoot, { recursive: true });
    await writeFile(path.join(storageRoot, filename), file.buffer, { flag: "wx" });

    return {
      imageUrl: `/api/posgrados/images/${filename}`,
      filename,
      contentType: imageFormats[extension].contentType,
    };
  }

  async read(filename) {
    if (!/^posgrado-[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) {
      throw new AppError("Nombre de archivo inválido", 400);
    }
    const filePath = path.join(storageRoot, filename);
    const ext = filename.split(".").pop().toLowerCase();
    const buffer = await readFile(filePath);
    return {
      buffer,
      contentType: imageFormats[ext]?.contentType || "image/jpeg",
    };
  }

  async delete(filename) {
    if (!/^posgrado-[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) return;
    try {
      await unlink(path.join(storageRoot, filename));
    } catch {
      // Ignorar si no existe
    }
  }
}
