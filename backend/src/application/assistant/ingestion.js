import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { guideMetadataSchema } from "./catalogSchemas.js";
import { containsSensitiveValue, normalize, plainText } from "./text.js";
import { readCorpusFile } from "./registries.js";

const indexSections = new Set([
  "requisitos-previos", "procedimiento", "campos-obligatorios", "validaciones",
  "resultado-esperado", "errores-frecuentes-y-solucion",
]);

export function splitGuide(raw) {
  const document = raw.replace(/\r\n/g, "\n").normalize("NFC");
  const header = /^---\n([\s\S]+?)\n---\n/.exec(document);
  if (!header) throw new Error("Una guía no tiene metadatos reconocidos.");
  const metadata = guideMetadataSchema.parse(JSON.parse(header[1]));
  const body = document.slice(header[0].length).trim();
  if (containsSensitiveValue(body) || containsSensitiveValue(metadata.titulo)) {
    throw new Error("Una guía contiene un valor potencialmente sensible.");
  }

  const fragments = [];
  const add = (heading, section, content) => {
    const paragraphs = plainText(content).split(/\n\s*\n/).filter(Boolean);
    let ordinal = 0;
    let chunk = "";
    for (const paragraph of paragraphs) {
      if (paragraph.length > 2200) throw new Error("Párrafo demasiado extenso para el corpus.");
      if (chunk && chunk.length + paragraph.length > 1600) {
        fragments.push({ heading, section, ordinal: ++ordinal, content: chunk });
        chunk = "";
      }
      chunk += (chunk ? "\n\n" : "") + paragraph;
    }
    if (chunk) fragments.push({ heading, section, ordinal: ++ordinal, content: chunk });
  };

  const first = /^# [^\n]+\n+/.exec(body);
  if (!first) throw new Error("Una guía no tiene título Markdown.");
  const parts = body.slice(first[0].length).split(/^##\s+(.+)\n/gm);
  add("Descripción", "descripcion", parts[0]);
  for (let index = 1; index < parts.length; index += 2) {
    const heading = parts[index].trim();
    const section = normalize(heading).replaceAll(" ", "-");
    if (indexSections.has(section)) add(heading, section, parts[index + 1]);
  }
  if (!fragments.some(item => item.section === "procedimiento")) throw new Error("Una guía no tiene procedimiento.");
  return {
    metadata, fragments,
    hash: createHash("sha256").update(document).digest("hex"),
  };
}

export async function collectGuides(catalogs, scope, { evaluation = false } = {}) {
  const root = await fs.realpath(catalogs.root);
  const catalog = catalogs.forScope(scope);
  const accepted = [];
  for (const entry of catalog.guides.values()) {
    if (!["aprobada", ...(evaluation ? ["pendiente_aprobacion"] : [])].includes(entry.estado)) continue;
    const id = entry.id.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&");
    const permitted = new RegExp("^\\.\\./(?:errores/)?" + scope + "/" + id + "\\.md$");
    if (!permitted.test(entry.archivo)) throw new Error("Guía fuera del directorio de su ámbito.");
    const relative = path.posix.normalize("catalogos/" + entry.archivo);
    const guide = splitGuide(await readCorpusFile(root, relative));
    const meta = guide.metadata;
    if (meta.acceso !== scope || meta.id !== entry.id || meta.modulo !== entry.modulo
       || meta.estado !== entry.estado || meta.version !== entry.version
       || catalog.navigation.get(entry.destino)?.ruta !== meta.ruta
       || JSON.stringify([...entry.permisos].sort()) !== JSON.stringify([...meta.permisos].sort())) {
      throw new Error("La guía no coincide con su catálogo.");
    }
    accepted.push({ ...guide, destination: entry.destino, source: relative });
  }
  return accepted;
}

export async function ingestCorpus(catalogs, scope, writer, options) {
  const guides = await collectGuides(catalogs, scope, options);
  return writer.publish(guides);
}
