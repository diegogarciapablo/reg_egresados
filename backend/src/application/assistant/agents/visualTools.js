import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { z } from "zod";
import { inspectRaster } from "../../banner/rasterValidation.js";

const target = z.enum(["banner", "certificate"]);
const input = z.strictObject({ target });
const fixtureName = "Fondo geométrico azul · simulación Farol";
const route = { banner: "/admin?entity=banners", certificate: "/admin?entity=certificate-studio" };

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, contents) {
  const tag = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(contents.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([tag, contents])));
  return Buffer.concat([length, tag, contents, checksum]);
}

export function makeVisualFixture() {
  const width = 960;
  const height = 540;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 3;
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      rows[y * (width + 1) + x + 1] = x > 670 + y / 2 ? 2 : x > 370 + y / 2 ? 1 : 0;
    }
  }
  const buffer = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header),
    chunk("PLTE", Buffer.from("13213d1f39602f547a", "hex")), chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))]);
  const info = inspectRaster(buffer);
  if (info.mime !== "image/png" || info.width !== width || info.height !== height || buffer.length > 250000) {
    throw new Error("Fixture visual inválido.");
  }
  return { buffer, info, provenance: "simulado/geometria-azul-v1" };
}

function fixtureId(actor, destination) {
  const hex = createHash("sha256").update(actor + ":" + destination + ":geometria-azul-v1").digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const output = z.strictObject({ id: z.guid(), target, title: z.string(), provenance: z.literal("simulado/geometria-azul-v1"),
  image: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/).max(340000), width: z.literal(960), height: z.literal(540) });

export function visualTools(tool, adminPrepare) {
  const prepare = ({ target }, context) => {
    const { buffer, info, provenance } = makeVisualFixture();
    return { id: fixtureId(context.principal.id, target), target, title: fixtureName, provenance,
      image: "data:image/png;base64," + buffer.toString("base64"), width: info.width, height: info.height };
  };
  return {
    "visual.preview_fixture": tool("Previsualizar un fondo local identificado como simulación", input, output, prepare, adminPrepare),
    "visual.save_fixture": tool("Confirmar el guardado de un fondo simulado en el Studio elegido", input, output, prepare, {
      ...adminPrepare, risk: "escritura_controlada", level: 2, confirmation: true, idempotency: "fixture_destino_y_propietario",
      verification: "biblioteca_de_farol", prepareConfirmation: result => ({ resource: result.id, version: 0,
        args: { id: result.id, target: result.target }, before: "Antes de incorporar", after: "En la biblioteca de Farol",
        warning: "Confirma la incorporación de un solo recurso simulado." }),
    }),
  };
}

export function visualWriter({ bannerRepo, certificateRepo }) {
  return {
    matches: row => row.base_version === 0 && row.args?.id === row.resource && target.safeParse(row.args.target).success,
    async save(row, { user, isCurrent }) {
      const target = row.args.target;
      const { buffer, info, provenance } = makeVisualFixture();
      const options = { id: fixtureId(user.id, target), isCurrent, provenance };
      if (row.resource !== options.id) throw new Error("Propiedad de fixture inválida.");
      const stored = target === "banner" ? await bannerRepo.addMedia(fixtureName,
        [{ ...info, fieldname: "desktop", buffer, size: buffer.length }], user, options)
        : await certificateRepo.saveAsset({ name: fixtureName, kind: "background" }, buffer, info, user, options);
      return { id: stored.id, version: 1, route: route[target], provenance };
    },
  };
}
