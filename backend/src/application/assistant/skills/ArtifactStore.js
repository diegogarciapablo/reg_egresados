import { createHash, randomUUID } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";

const office = "application/vnd.openxmlformats-officedocument.";
export const artifactMime = Object.freeze({
  docx: office + "wordprocessingml.document",
  xlsx: office + "spreadsheetml.sheet",
  pptx: office + "presentationml.presentation",
  pdf: "application/pdf",
  csv: "text/csv",
});
const bounded = (value, fallback, min, max) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= min && number <= max ? number : fallback;
};

export function artifactSettings(env) {
  return {
    maxBytes: bounded(env.ASSISTANT_FILE_MAX_BYTES, 256 * 1024, 1024, 1024 * 1024),
    totalBytes: bounded(env.ASSISTANT_FILE_STORE_BYTES, 8 * 1024 * 1024, 1024 * 1024, 32 * 1024 * 1024),
    ttlMs: bounded(env.ASSISTANT_FILE_TTL_SECONDS, 600, 30, 1800) * 1000,
  };
}

export function describeArtifact(extension, buffer) {
  if (!Object.hasOwn(artifactMime, extension) || !Buffer.isBuffer(buffer) || !buffer.length) return null;
  if (extension === "pdf") {
    if (buffer.subarray(0, 5).toString() !== "%PDF-" || !buffer.subarray(-20).includes("%%EOF")) return null;
  } else if (extension === "csv") {
    if (!buffer.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) || buffer.includes(0)) return null;
    try { new TextDecoder("utf-8", { fatal: true }).decode(buffer); } catch { return null; }
  } else {
    if (buffer.length < 4 || buffer.readUInt32LE(0) !== 0x04034b50) return null;
    try {
      const name = "[Content_Types].xml";
      const types = unzipSync(buffer, { filter: file => file.name === name && file.originalSize <= 65536 })[name];
      if (!types || !strFromU8(types).includes('ContentType="' + artifactMime[extension] + '.main+xml"')) return null;
    } catch { return null; }
  }
  return { filename: "farol." + extension, mimeType: artifactMime[extension], bytes: buffer.length,
    sha256: createHash("sha256").update(buffer).digest("hex") };
}

export class ArtifactStore {
  constructor({ maxBytes, totalBytes, ttlMs, now = Date.now }) {
    Object.assign(this, { maxBytes, totalBytes, ttlMs, now });
    this.files = new Map();
    this.bytes = 0;
  }

  prune() {
    const now = this.now();
    for (const [id, entry] of this.files) {
      if (entry.expires > now) continue;
      this.files.delete(id);
      this.bytes -= entry.buffer.length;
    }
  }

  put({ buffer }, description, owner, permission) {
    this.prune();
    if (!owner?.principal?.active || owner.scope !== "admin" || owner.principal.role !== "admin"
        || !owner.binding || !owner.isCurrent?.() || buffer.length > this.maxBytes || !description) return null;
    if (this.bytes + buffer.length > this.totalBytes || this.files.size >= 64
        || [...this.files.values()].filter(file => file.binding === owner.binding).length >= 6) return null;
    const id = randomUUID();
    const expires = this.now() + this.ttlMs;
    this.files.set(id, { description, buffer, expires, permission, binding: owner.binding,
      scope: owner.scope, actor: owner.principal.id });
    this.bytes += buffer.length;
    return { ...description, downloadId: id, expiresAt: new Date(expires).toISOString() };
  }

  async get(id, owner, authorize) {
    this.prune();
    const entry = this.files.get(id);
    if (!entry || !owner?.principal?.active || owner.principal.role !== "admin" || entry.scope !== owner.scope
        || entry.binding !== owner.binding || entry.actor !== owner.principal.id || !owner.isCurrent?.()) return null;
    if (!await authorize(entry.permission) || !owner.isCurrent() || entry.expires <= this.now()) return null;
    return entry;
  }
}
