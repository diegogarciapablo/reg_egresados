import fs from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { z } from "zod";
import { key, intentions, permissions, version } from "./catalogSchemas.js";
import { scopePermissions } from "./policy.js";
import { assistantPhrase } from "./intentRouter.js";

const name = z.string().max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const sha256 = /^[a-f0-9]{64}$/;
const textEncoding = new TextDecoder("utf-8", { fatal: true });
const maxHeader = 8192;
const maxDocument = 128 * 1024;
const resourcePath = /^(?:references|assets)\/(?:[a-z0-9][a-z0-9_-]*\/){0,3}[a-z0-9][a-z0-9_-]*\.(?:md|txt|json|csv)$/;
const allowedLicenses = new Set(["MIT", "Apache-2.0", "BSD-3-Clause"]);
const fileFlags = constants.O_RDONLY | (process.platform === "win32" ? 0 : constants.O_NOFOLLOW | constants.O_NONBLOCK);
const digest = data => createHash("sha256").update(data).digest("hex");
const localDigest = data => digest(textEncoding.decode(data).replaceAll("\r\n", "\n"));

const frontmatterSchema = z.strictObject({
  name,
  description: z.string().trim().min(1).max(1024).refine(text => !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(text)),
  license: z.string().trim().min(1).max(250).optional(),
  compatibility: z.string().trim().min(1).max(500).optional(),
  metadata: z.record(z.string().min(1).max(64), z.string().max(4096)).default({}),
  "allowed-tools": z.string().max(4096).optional(),
});

function scalar(raw) {
  if (raw.startsWith('"')) {
    const value = JSON.parse(raw);
    if (typeof value === "string") return value;
  } else if (/^'(?:[^']|'')*'$/.test(raw)) {
    return raw.slice(1, -1).replaceAll("''", "'");
  } else if (raw && !/^['"\[\]{}&*!>|%@`]/.test(raw) && !/:\s/.test(raw)) {
    return raw.replace(/\s+#.*$/, "").trimEnd();
  }
  throw new Error("Escalar YAML de Skill inválido.");
}

// Perfil YAML de datos. Los alias, tipos ejecutables y colecciones arbitrarias quedan fuera del formato local.
function parseHeader(header) {
  const result = Object.create(null);
  const lines = header.split(/\r?\n/);
  let metadata = false;
  for (let index = 0; index < lines.length; index++) {
    if (/^\s*(?:#.*)?$/.test(lines[index])) continue;
    const entry = /^( {2})?([a-zA-Z0-9_.-]+):(?: +(.+))?$/.exec(lines[index]);
    if (!entry || (entry[1] && !metadata)) throw new Error("Frontmatter YAML de Skill inválido.");
    const [, nested, field, value] = entry;
    const target = nested ? result.metadata : result;
    if (Object.hasOwn(target, field) || ["__proto__", "constructor", "prototype"].includes(field)) {
      throw new Error("Campo YAML de Skill duplicado o reservado.");
    }
    if (!nested) metadata = field === "metadata" && (value === undefined || value === "{}");
    if (!nested && metadata) {
      target[field] = Object.create(null);
    } else if (/^[>|][+-]?$/.test(value ?? "")) {
      const indentation = nested ? "    " : "  ";
      const content = [];
      while (lines[index + 1]?.startsWith(indentation) || lines[index + 1] === "") {
        content.push(lines[++index].slice(indentation.length));
      }
      const literal = content.join("\n");
      target[field] = value[0] === ">" ? literal.replace(/([^\n])\n(?=[^\n])/g, "$1 ") : literal;
    } else {
      target[field] = scalar(value ?? "");
    }
  }
  return frontmatterSchema.parse(result);
}

async function openFile(root, relative, maxBytes) {
  let filename = root;
  let stat;
  const parts = relative.split(path.sep);
  for (const [index, part] of parts.entries()) {
    if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(part) || part.endsWith(".")) throw new Error("Ruta de Skill inválida.");
    filename = path.join(filename, part);
    stat = await fs.lstat(filename);
    if (stat.isSymbolicLink() || (index < parts.length - 1 && !stat.isDirectory())) {
      throw new Error("Enlace o directorio de Skill inválido.");
    }
  }
  if ((await fs.realpath(filename)) !== filename || !stat?.isFile() || stat.nlink !== 1 || stat.size > maxBytes) {
    throw new Error("Archivo de Skill fuera del perfil permitido.");
  }
  const handle = await fs.open(filename, fileFlags);
  try {
    const opened = await handle.stat();
    if (!opened.isFile() || opened.nlink !== 1 || opened.dev !== stat.dev || opened.ino !== stat.ino || opened.size > maxBytes) {
      throw new Error("Archivo de Skill cambió durante la apertura.");
    }
    return handle;
  } catch (error) {
    await handle.close();
    throw error;
  }
}

async function readDocument(root, relative, full) {
  const handle = await openFile(root, relative, maxDocument);
  try {
    // latin1 is only used to find ASCII delimiters without splitting a UTF-8 character.
    const data = Buffer.alloc((full ? maxDocument : maxHeader) + 1);
    let length = 0;
    const delimiter = /^(?:\xef\xbb\xbf)?---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m;
    let match;
    while (length < data.length) {
      const chunk = full ? data.length - length : Math.min(512, data.length - length);
      const { bytesRead } = await handle.read(data, length, chunk, length);
      if (!bytesRead) break;
      length += bytesRead;
      if (!full) {
        match = delimiter.exec(data.subarray(0, length).toString("latin1"));
        if (match?.[0].endsWith("\n")) break;
      }
    }
    const bytes = data.subarray(0, length);
    if (full) match = delimiter.exec(bytes.toString("latin1"));
    if (!match || match.index !== 0 || match[0].length > maxHeader || (full && length > maxDocument)) {
      throw new Error("Frontmatter de Skill ausente o fuera de límite.");
    }
    return {
      header: bytes.subarray(0, match[0].length),
      yaml: textEncoding.decode(Buffer.from(match[1], "latin1")),
      body: full ? bytes.subarray(match[0].length) : null,
    };
  } finally {
    await handle.close();
  }
}

const list = (schema, raw, separator = /\s*,\s*/) => {
  const values = z.array(schema).max(30).parse(raw?.trim().split(separator) ?? []);
  if (new Set(values).size !== values.length) throw new Error("Declaración de Skill duplicada.");
  return values;
};

function provenance(metadata) {
  if (!metadata.source && !metadata.revision) return null;
  const url = new URL(metadata.source);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(metadata.revision ?? "")) {
    throw new Error("Procedencia de Skill inválida.");
  }
  return { url: url.href, revision: metadata.revision };
}

export async function loadAgentSkill({ root, relative, directory, scope, agents, guides, review, trialPin }) {
  const filename = path.join(relative, "SKILL.md");
  const { header, yaml } = await readDocument(root, filename, false);
  const data = parseHeader(yaml);
  if (data.name !== directory) throw new Error("El nombre de Skill debe coincidir con su directorio.");
  const id = key.parse(scope + "." + data.name);
  const source = provenance(data.metadata);
  const skillVersion = data.metadata.version ? version.parse(data.metadata.version.replace(/^(\d+\.\d+)$/, "$1.0")) : null;
  const modules = list(key, data.metadata.modules);
  const intents = list(z.enum(intentions), data.metadata.intents);
  const triggers = list(z.string().trim().min(2).max(120).transform(assistantPhrase).pipe(z.string().min(2)),
    data.metadata.triggers);
  const trialExclusions = list(z.string().trim().min(2).max(120).transform(assistantPhrase).pipe(z.string().min(2)),
    data.metadata["trial-exclusions"]);
  const trialRequirements = list(z.string().trim().min(2).max(120).transform(assistantPhrase).pipe(z.string().min(2)),
    data.metadata["trial-requires"]);
  const associatedAgents = list(key, data.metadata.agents);
  const requiredTools = list(key, data.metadata["required-tools"] ?? data["allowed-tools"], /[\s,]+/);
  const compatibilityTools = list(key, data["allowed-tools"], /\s+/);
  const declaredPermissions = data.metadata.permissions ? permissions.parse(list(z.string(), data.metadata.permissions)) : [];
  const knownModules = new Set([...guides.values()].map(guide => guide.modulo));
  if (modules.some(module => !knownModules.has(module)) ||
      associatedAgents.some(agent => !Object.hasOwn(agents, agent) || !agents[agent].scopes.includes(scope)) ||
      [...requiredTools, ...compatibilityTools].some(tool => !associatedAgents.some(agent => agents[agent].tools.includes(tool))) ||
      declaredPermissions.some(permission => !scopePermissions[scope].includes(permission))) {
    throw new Error("Asociación, herramienta o permiso de Skill fuera de su ámbito.");
  }
  const resourceEntries = list(z.string().max(240), data.metadata.resources);
  const resources = new Map();
  for (const entry of resourceEntries) {
    const [name, checksum, unexpected] = entry.split("=");
    if (unexpected !== undefined || !resourcePath.test(name) || !sha256.test(checksum ?? "") || resources.has(name)) {
      throw new Error("Recurso de Skill inválido o duplicado.");
    }
    const file = await openFile(root, path.join(relative, name), maxDocument);
    await file.close();
    resources.set(name, checksum);
  }
  const manifestSha256 = digest(header);
  const license = data.license ?? null;
  const local = !source && data.metadata.origin === "local-development"
    && /^(?:fft|alumni)\.[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.metadata.candidate ?? "");
  const manageable = Boolean(local && skillVersion && modules.length && intents.length && triggers.length && associatedAgents.length);
  const trial = Boolean(local && !license && skillVersion && modules.length && intents.length
    && triggers.length && associatedAgents.length && trialPin?.header === localDigest(header)
    && sha256.test(trialPin.body));
  const eligible = Boolean(source && allowedLicenses.has(license) && skillVersion && modules.length
    && intents.length && triggers.length && associatedAgents.length);
  const evaluated = review?.evaluation === "passed" && review.manifestSha256 === manifestSha256
    && sha256.test(review.instructionsSha256 ?? "");
  const active = Boolean(review?.activate === true && eligible && evaluated);
  const metadata = {
    format: "agent-skills", id, name: data.name, description: data.description, version: skillVersion,
    provenance: local ? { origin: "local-development", candidate: data.metadata.candidate,
      path: filename.split(path.sep).join("/") } : source,
    license, compatibility: data.compatibility ?? null,
    agents: associatedAgents, requiredTools: [...new Set([...requiredTools, ...compatibilityTools])],
    declaredPermissions, modules, intents, triggers, resources: resourceEntries, manifestSha256,
    ...(trialExclusions.length ? { trialExclusions } : {}),
    ...(trialRequirements.length ? { trialRequirements } : {}),
    evaluation: local ? "pending-review" : !eligible ? "incomplete" : evaluated ? "passed" : "pending",
    activation: active ? "active" : "pending", trial, active, manageable,
  };
  async function checkedResource(name) {
    if (!resources.has(name)) throw new Error("Recurso de Skill sin autorización.");
    const file = await openFile(root, path.join(relative, name), maxDocument);
    try {
      const buffer = Buffer.alloc(maxDocument + 1);
      let length = 0;
      while (length < buffer.length) {
        const { bytesRead } = await file.read(buffer, length, buffer.length - length, length);
        if (!bytesRead) break;
        length += bytesRead;
      }
      const bytes = buffer.subarray(0, length);
      if (length > maxDocument || digest(bytes) !== resources.get(name)) throw new Error("El recurso cambió después de la evaluación.");
      return textEncoding.decode(bytes);
    } finally {
      await file.close();
    }
  }
  async function inspect() {
    if (!manageable) throw new Error("Paquete local no publicable.");
    const document = await readDocument(root, filename, true);
    if (digest(document.header) !== manifestSha256) throw new Error("El manifiesto cambió. Recarga el catálogo.");
    await Promise.all([...resources.keys()].map(checkedResource));
    return { fingerprint: digest(JSON.stringify([manifestSha256, digest(document.body), [...resources]])),
      instructions: textEncoding.decode(document.body).trim() };
  }
  return {
    skill: { id, nombre: data.name, descripcion: data.description, version: skillVersion ?? "0.0.0",
      acceso: scope, permisos: [...scopePermissions[scope]], estado: active ? "habilitada" : "borrador",
      modulos: modules, intenciones: intents, estrategias: [], dependeDe: [],
      guias: [], ejemplos: [], navegacion: [], recorridos: [], aceptacion: [] },
    metadata,
    async fingerprint() { return (await inspect()).fingerprint; },
    async instructions(localTrial = false, publication) {
      if (publication) {
        const current = await inspect();
        if (current.fingerprint !== publication || !current.instructions) throw new Error("Huella de Skill inválida.");
        return current.instructions;
      }
      if (localTrial ? !trial : !active) throw new Error("Skill sin activación autorizada.");
      const document = await readDocument(root, filename, true);
      const matches = localTrial
        ? localDigest(document.header) === trialPin.header && localDigest(document.body) === trialPin.body
        : digest(document.header) === manifestSha256 && digest(document.body) === review.instructionsSha256;
      if (!matches) {
        throw new Error("La versión de la Skill cambió después de la evaluación.");
      }
      const body = textEncoding.decode(document.body).trim();
      if (!body) throw new Error("Skill sin instrucciones.");
      return body;
    },
    async resource(name, localTrial = false, publication) {
      if (publication ? (await inspect()).fingerprint !== publication : (localTrial ? !trial : !active)) {
        throw new Error("Recurso de Skill sin autorización.");
      }
      return checkedResource(name);
    },
  };
}
