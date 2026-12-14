import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readFile, readdir, readlink, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = fileURLToPath(new URL("../../", import.meta.url));
const mediaRoot = "/tmp/red-alumni-farol";
const nodeVersion = "20.20.2";
const mcpVersion = "1.32.2";
const digestPattern = /^[a-f0-9]{64}$/;
const versionPattern = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const scripts = ["assistantLab", "assistantWebLab", "farolRelease", "ingest_assistant", "migrate",
  "seed_certificate_defaults", "refine_certificate_defaults"].map(name => `backend/scripts/${name}.js`);
const include = {
  "backend/src": /\.(?:js|json|md)$/,
  "backend/migrations": /\.sql$/,
  frontend: /\.(?:html|css|js|json|svg|png|jpe?g|webp|ico|ttf|woff2?|wasm|txt|xml|md)$/,
  "docs/asistente": /^(?:(?:admin|catalogos|errores|graduados|plantillas|publico|recorridos|skills)\/).*\.(?:md|json)$/,
};

const encode = value => JSON.stringify(value, null, 2) + "\n";
const digest = value => createHash("sha256").update(value).digest("hex");
const readJson = async file => JSON.parse(await readFile(file, "utf8"));
const safePath = relative => typeof relative === "string" && !/[:\\\x00-\x1f]/.test(relative)
  && relative.split("/").every(segment => segment && segment !== "." && segment !== "..");

async function list(root, prefix = "", exclude = () => false) {
  const paths = [];
  for (const entry of await readdir(path.join(root, prefix), { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (exclude(entry.name, relative)) continue;
    if (entry.isDirectory()) paths.push(...await list(root, relative, exclude));
    else paths.push(relative);
  }
  return paths.sort();
}

async function regularFile(root, relative) {
  if (!safePath(relative)) throw new Error(`Ruta no válida en manifiesto: ${relative}`);
  const segments = relative.split("/");
  let target = root;
  for (const [index, segment] of segments.entries()) {
    target = path.join(target, segment);
    const info = await lstat(target);
    if (!(index === segments.length - 1 ? info.isFile() : info.isDirectory())) {
      throw new Error(`Se esperaba un archivo regular en ${relative}`);
    }
  }
  return target;
}

async function digestFile(target) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(target)) hash.update(chunk);
  return hash.digest("hex");
}

export async function verifyFiles(root, files) {
  for (const [file, expected] of Object.entries(files)) {
    if (!digestPattern.test(expected) || await digestFile(await regularFile(root, file)) !== expected) {
      throw new Error(`Huella incorrecta: ${file}`);
    }
  }
}

export async function stageRelease({ source = appRoot, target, version, baseImage, resources = {} }) {
  if (!versionPattern.test(version ?? "") || !/^sha256:[a-f0-9]{64}$/.test(baseImage ?? "")) {
    throw new Error("Indica una versión de Farol y el SHA-256 completo de la imagen base.");
  }
  if (Object.entries(resources).some(([file, value]) => !safePath(file) || !/^(?:voice|tts)\//.test(file)
      || !(typeof value === "string" ? digestPattern.test(value) : typeof value?.link === "string" && Object.keys(value).length === 1))) {
    throw new Error("Manifiesto de voz incorrecto.");
  }
  const files = ["package.json", "package-lock.json", ...scripts];
  for (const [folder, pattern] of Object.entries(include)) {
    for (const relative of await list(path.join(source, folder), "", name => name.startsWith(".") || name === "node_modules")) {
      if (pattern.test(relative)) files.push(`${folder}/${relative}`);
    }
  }
  const hashes = {};
  await mkdir(target); // El directorio de una versión nueva debe estar libre.
  for (const file of files.sort()) {
    const bytes = await readFile(await regularFile(source, file));
    hashes[file] = digest(bytes);
    const output = path.join(target, "app", file);
    await mkdir(path.dirname(output), { recursive: true });
    await writeFile(output, bytes);
  }
  const migrationName = file => file.split("/").at(-1);
  const manifest = { format: 1, version, baseImage, node: nodeVersion, mcp: mcpVersion, files: hashes,
    schema: { app: files.filter(file => /^backend\/migrations\/[^/]+\.sql$/.test(file)).map(migrationName),
      assistant: files.filter(file => file.startsWith("backend/migrations/assistant/")).map(file => migrationName(file).slice(0, -4)) },
    resources: Object.fromEntries(Object.entries(resources).sort(([a], [b]) => a < b ? -1 : 1)) };
  await writeFile(path.join(target, "app/release.json"), encode(manifest));
  await writeFile(path.join(target, "Dockerfile"), await readFile(await regularFile(source, "docker/Dockerfile.farol")));
  return manifest;
}

async function verifyDependencies(root) {
  const { packages } = await readJson(path.join(root, "package-lock.json"));
  const { packages: installed } = await readJson(path.join(root, "node_modules/.package-lock.json"));
  const expected = Object.entries(packages).filter(([file, info]) => file && !info.dev);
  if (Object.keys(installed).length !== expected.length || packages["node_modules/@modelcontextprotocol/sdk"]?.version !== mcpVersion) {
    throw new Error("El inventario de producción o la versión de MCP difieren del lockfile.");
  }
  for (const [file, meta] of expected) {
    const record = installed[file];
    const { version } = await readJson(path.join(root, file, "package.json"));
    if (!record || !meta.integrity || version !== meta.version || ["version", "integrity", "resolved"].some(key => record[key] !== meta[key])) {
      throw new Error(`Dependencia fuera del lockfile: ${file}`);
    }
  }
  return expected.length;
}

async function resourceFiles(root) {
  const entries = [];
  for (const folder of ["voice", "tts"]) {
    const directory = path.join(root, folder);
    const info = await lstat(directory).catch(error => { if (error.code !== "ENOENT") throw error; });
    if (!info) continue;
    if (!info.isDirectory()) throw new Error(`Directorio de voz inválido: ${folder}`);
    const bundle = await realpath(directory);
    for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue;
      const filename = path.join(entry.parentPath, entry.name);
      const name = path.relative(root, filename).split(path.sep).join("/");
      if (!safePath(name)) throw new Error(`Ruta no válida en recursos: ${name}`);
      entries.push({ name, filename, bundle, entry });
    }
  }
  const sorted = entries.sort((a, b) => a.name < b.name ? -1 : 1);
  const hashes = [];
  for (let index = 0; index < sorted.length; index += 8) {
    const batch = sorted.slice(index, index + 8);
    hashes.push(...await Promise.all(batch.map(async ({ name, filename, bundle, entry }) => {
      if (entry.isFile()) return [name, await digestFile(filename)];
      if (!entry.isSymbolicLink()) throw new Error(`Tipo de recurso inválido: ${name}`);
      const link = await readlink(filename);
      const actual = path.relative(bundle, await realpath(filename));
      if (path.isAbsolute(link) || !safePath(actual.split(path.sep).join("/"))) throw new Error(`Enlace externo en ${name}`);
      return [name, { link }];
    })));
  }
  return Object.fromEntries(hashes);
}

async function verifyRelease(root, allowDataMount = false) {
  const raw = await readFile(path.join(root, "release.json"));
  const manifest = JSON.parse(raw);
  if (manifest.format !== 1 || process.versions.node !== manifest.node || manifest.node !== nodeVersion || manifest.mcp !== mcpVersion) {
    throw new Error("Contrato de versión incompatible.");
  }
  const outsidePayload = new Set(["node_modules", "release.json"]);
  if (allowDataMount) outsidePayload.add("backend/multimedia");
  const payload = await list(root, "", (_name, relative) => outsidePayload.has(relative));
  if (JSON.stringify(payload) !== JSON.stringify(Object.keys(manifest.files).sort())) throw new Error("Inventario de archivos inesperado.");
  await verifyFiles(root, manifest.files);
  const packages = await verifyDependencies(root);
  const identity = { version: manifest.version, sha256: digest(raw), node: nodeVersion, mcp: mcpVersion, packages };
  console.log(JSON.stringify(identity));
  return { manifest, identity };
}

async function verifyResources(root, expected) {
  const resources = await resourceFiles(root);
  if (encode(resources) !== encode(expected)) throw new Error("Los recursos montados de voz deben coincidir con el manifiesto.");
}

async function verifySchema(schema) {
  const { Client } = (await import("pg")).default;
  const { labHost, labDatabase, labOwner } = await import("../src/adapters/persistence/postgres/assistant/roles.js");
  const { labPassword } = await import("./assistantLab.js");
  const compare = async (database, user, password, sql, expected) => {
    const client = new Client({ host: labHost, database, user, password, connectionTimeoutMillis: 2000,
      statement_timeout: 2000, options: "-c default_transaction_read_only=on" });
    try {
      await client.connect();
      const { rows } = await client.query(sql);
      if (JSON.stringify(rows.map(row => row.migration).sort()) !== JSON.stringify([...expected].sort())) {
        throw new Error(`Esquema de ${database} incompatible con esta versión.`);
      }
    } finally { await client.end(); }
  };
  await compare("red_alumni_ai_ui", "assistant_lab_ui", labPassword("assistant_lab_ui"),
    "SELECT name AS migration FROM public.schema_migrations", schema.app);
  await compare(labDatabase, labOwner, process.env.ASSISTANT_LAB_BOOTSTRAP_PASSWORD,
    "SELECT version AS migration FROM assistant_control.migrations", schema.assistant);
}

async function verifyIndex() {
  const { AssistantCatalogs } = await import("../src/application/assistant/registries.js");
  const { collectGuides } = await import("../src/application/assistant/ingestion.js");
  const { scopes } = await import("../src/application/assistant/policy.js");
  const { assistantPool, labHost, corpusRole } = await import("../src/adapters/persistence/postgres/assistant/roles.js");
  const { PgKnowledgeRepository } = await import("../src/adapters/persistence/postgres/assistant/PgKnowledgeRepository.js");
  const { labPassword } = await import("./assistantLab.js");
  const catalogs = new AssistantCatalogs(path.join(appRoot, "docs/asistente"));
  await catalogs.reload();
  const report = {};
  for (const scope of scopes) {
    const user = corpusRole("eval", scope);
    const pool = assistantPool({ host: labHost, user, password: labPassword(user), readOnly: true, max: 1 });
    try {
      report[scope] = await new PgKnowledgeRepository(pool, scope, { evaluation: true })
        .verifyIndex(await collectGuides(catalogs, scope, { evaluation: true }));
    } finally { await pool.end(); }
  }
  console.log(JSON.stringify({ index: report }));
}

async function main([command, ...args]) {
  if (command === "stage" && (args.length === 3 || args.length === 4)) {
    const [target, version, baseImage, resourceManifest] = args;
    await stageRelease({ target, version, baseImage, resources: resourceManifest ? await readJson(resourceManifest) : {} });
    return;
  }
  if (command === "resources" && args.length === 1) {
    console.log(encode(await resourceFiles(args[0])).trimEnd());
    return;
  }
  if (command === "verify" && args.length <= 1) {
    const { manifest } = await verifyRelease(appRoot);
    if (args.length) await verifyResources(args[0], manifest.resources);
    return;
  }
  if (command === "index" && !args.length) return verifyIndex();
  if (args.length || command !== "serve") throw new Error("Usa stage, resources, verify, index o serve.");
  const { manifest, identity } = await verifyRelease(appRoot, true);
  await verifyResources(mediaRoot, manifest.resources);
  if (process.env.ASSISTANT_WHISPER_BINARY || process.env.ASSISTANT_WHISPER_MODEL) {
    throw new Error("Los recursos montados de voz deben coincidir con el manifiesto.");
  }
  // Solo se permite el perfil habitual simulado en esta distribución.
  const experimental = await lstat(path.join(mediaRoot, "generation/enabled")).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  if (experimental) throw new Error("La inferencia experimental queda fuera de esta distribución.");
  await verifySchema(manifest.schema);
  await verifyIndex();
  process.env.FAROL_RELEASE_SHA256 = identity.sha256;
  process.argv[2] = "skills-trial";
  await import("./assistantWebLab.js");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    console.error(`Farol: ${error.message}`);
    process.exitCode = 1;
  });
}
