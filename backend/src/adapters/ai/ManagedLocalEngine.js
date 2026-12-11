import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { z } from "zod";
import { readLocalInference } from "../../application/assistant/llm/config.js";
import { LlmFailure } from "../../application/assistant/llm/providerWire.js";

const MiB = 1024 * 1024;
const profileSchema = z.strictObject({
  alias: z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/),
  model: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}\.gguf$/),
  weights: z.string().regex(/^[a-f0-9]{64}$/), binary: z.string().regex(/^[a-f0-9]{64}$/),
  context: z.number().int().min(384).max(1024), batch: z.number().int().min(32).max(256),
  microBatch: z.number().int().min(16).max(128),
  kv: z.enum(["f16", "q8_0"]).default("f16"),
  idleMs: z.number().int().min(5000).max(90000),
  timeoutMs: z.number().int().min(2000).max(7500),
}).refine(profile => profile.microBatch <= profile.batch && profile.batch <= profile.context);

export function cgroupMemory() {
  return readFile("/sys/fs/cgroup/memory.current", "ascii").then(value => Number(value.trim()));
}

async function verifiedFiles(files, known, signal) {
  for (const [file, expected] of files) {
    const inspect = async () => {
      const item = await stat(file, { bigint: true });
      if (!item.isFile()) throw new LlmFailure("motor_integridad");
      return `${item.dev}:${item.ino}:${item.size}:${item.mtimeNs}:${item.ctimeNs}`;
    };
    const identity = await inspect();
    if (known.get(file) === identity) continue;
    const sha = createHash("sha256");
    for await (const chunk of createReadStream(file, { signal })) sha.update(chunk);
    if (sha.digest("hex") !== expected || identity !== await inspect()) throw new LlmFailure("motor_integridad");
    known.set(file, identity);
  }
}

export class ManagedLocalEngine {
  #worker;
  #shutdown = new AbortController();
  #timer;
  #failed = 0;
  #next = 0;
  #busy = false;
  #lastError = null;
  #closed = false;
  #finished;
  #totals = { starts: 0, releases: 0, peakBytes: 0, lastLoadMs: null };

  constructor({ launch, probe, verify = async () => {}, memory, slot, idleMs = 45000, memoryBytes = 480 * MiB,
    readyMs = 5200, pollMs = 100, stopMs = 500, clock = Date.now }) {
    Object.assign(this, { launch, probe, verify, memory, slot, idleMs, memoryBytes, readyMs, pollMs, stopMs, clock });
  }

  snapshot() {
    const worker = this.#worker;
    return { state: this.#closed ? "cerrado" : worker?.closing ? "liberando" : worker?.ready ? (this.#busy ? "ocupado" : "listo")
      : this.#busy ? "iniciando" : this.#failed >= 2 ? "bloqueado" : this.#next > this.clock() ? "espera" : "disponible",
    ...this.#totals, resident: Boolean(worker), error: this.#lastError };
  }

  async use(operation, requestSignal) {
    if (this.#closed || this.#failed >= 2 || this.clock() < this.#next) throw new LlmFailure("motor_no_disponible");
    if (this.slot.busy || this.#worker?.closing) throw new LlmFailure("motor_ocupado");
    this.slot.busy = this.#busy = true;
    let done;
    this.#finished = new Promise(resolve => { done = resolve; });
    clearTimeout(this.#timer);
    const signal = AbortSignal.any([requestSignal, this.#shutdown.signal]);
    let worker;
    try {
      signal.throwIfAborted();
      worker = this.#worker ?? await this.#start(signal);
      const deadline = AbortSignal.any([signal, worker.controller.signal]);
      const result = await operation(deadline);
      deadline.throwIfAborted();
      this.#failed = 0;
      this.#lastError = null;
      return result;
    } catch (error) {
      const reason = worker?.controller.signal.reason ?? this.#worker?.controller.signal.reason ?? error;
      const code = signal.aborted && signal.reason?.name === "AbortError" ? "cancelada" : reason instanceof LlmFailure ? reason.code
        : signal.aborted ? "timeout" : "motor_no_disponible";
      if (["timeout", "cancelada", "motor_no_disponible", "no_disponible", "motor_integridad", "motor_memoria", "motor_puerto"].includes(code)) {
        if (code !== "cancelada" && !(code === "timeout" && this.#worker?.ready)) this.#fault(code);
        await this.unload();
      }
      throw new LlmFailure(code);
    } finally {
      this.#busy = this.slot.busy = false;
      if (this.#worker?.ready && !this.#worker.closing) {
        this.#timer = setTimeout(() => void this.unload(), this.idleMs).unref();
      }
      done();
    }
  }

  #fault(code) {
    this.#failed++;
    this.#next = this.clock() + 10000;
    this.#lastError = code;
  }

  async #start(signal) {
    const start = performance.now();
    const readiness = AbortSignal.any([signal, AbortSignal.timeout(this.readyMs)]);
    await this.verify(readiness);
    readiness.throwIfAborted();
    if (await this.probe(readiness)) throw new LlmFailure("motor_puerto");
    readiness.throwIfAborted();
    const child = this.launch();
    const worker = { child, controller: new AbortController(), ready: false, closing: null };
    this.#worker = worker;
    this.#totals.starts++;
    worker.exited = new Promise(resolve => {
      const failed = () => {
        if (!worker.closing) worker.controller.abort(new LlmFailure("motor_no_disponible"));
      };
      const ended = () => {
        child.off("exit", ended);
        child.off("close", ended);
        child.off("error", failed);
        if (this.#worker === worker) this.#worker = undefined;
        this.#totals.releases++;
        if (!worker.ready || !worker.closing) worker.controller.abort(new LlmFailure("motor_no_disponible"));
        if (worker.ready && !worker.closing && !this.#busy && !this.#closed) this.#fault("motor_no_disponible");
        resolve();
      };
      child.once("exit", ended);
      child.once("close", ended);
      child.on("error", failed);
    });
    const startup = AbortSignal.any([readiness, worker.controller.signal]);
    void this.#watch(worker);
    try {
      while (true) {
        startup.throwIfAborted();
        if (await this.probe(startup)) break;
        await pause(this.pollMs, undefined, { signal: startup });
      }
      startup.throwIfAborted();
    } catch (error) {
      throw worker.controller.signal.reason ?? error;
    }
    worker.ready = true;
    this.#totals.lastLoadMs = performance.now() - start;
    return worker;
  }

  async #watch(worker) {
    if (!this.memory) return;
    while (this.#worker === worker && !worker.closing) {
      const bytes = await this.memory().catch(() => NaN);
      if (this.#worker !== worker || worker.closing) return;
      if (Number.isFinite(bytes) && bytes >= 0) this.#totals.peakBytes = Math.max(this.#totals.peakBytes, bytes);
      if (!Number.isFinite(bytes) || bytes > this.memoryBytes) {
        worker.controller.abort(new LlmFailure("motor_memoria"));
        if (!this.#busy) this.#fault("motor_memoria");
        await this.unload();
        return;
      }
      await pause(this.pollMs, undefined, { ref: false });
    }
  }

  async unload() {
    clearTimeout(this.#timer);
    const worker = this.#worker;
    if (!worker) return true;
    worker.closing ??= Promise.resolve().then(async () => {
      worker.child.kill("SIGTERM");
      await this.#waitExit(worker);
      if (this.#worker === worker) {
        worker.child.kill("SIGKILL");
        await this.#waitExit(worker);
      }
    });
    await worker.closing;
    const released = this.#worker !== worker;
    if (!released) this.#lastError = "motor_no_liberado";
    return released;
  }

  async #waitExit(worker) {
    let timeout;
    try {
      await Promise.race([worker.exited, new Promise(resolve => { timeout = setTimeout(resolve, this.stopMs); })]);
    } finally { clearTimeout(timeout); }
  }

  async close() {
    this.#closed = true;
    this.#shutdown.abort(new LlmFailure("cancelada"));
    await Promise.all([this.unload(), this.#finished]);
  }
}

export async function managedLocalInference(directory, slot, { port = 18095, memory = cgroupMemory, memoryBytes } = {}) {
  const path = join(directory, "profile.json");
  const profileFile = await stat(path);
  if (!profileFile.isFile() || profileFile.size > 2048) throw new LlmFailure("motor_integridad");
  const profile = profileSchema.parse(JSON.parse(await readFile(path, "utf8")));
  const configuration = readLocalInference({ ASSISTANT_INFERENCE_LOCAL: "true", ASSISTANT_INFERENCE_PORT: String(port),
    ASSISTANT_INFERENCE_MODEL: profile.alias, ASSISTANT_INFERENCE_MODEL_SHA256: profile.weights,
    ASSISTANT_INFERENCE_TIMEOUT_MS: String(profile.timeoutMs) });
  if (!configuration) throw new LlmFailure("motor_integridad");
  configuration.settings.maxOutputTokens = 64;
  const binary = join(directory, "engine", "llama-server");
  const model = join(directory, profile.model);
  const known = new Map();
  const files = [[binary, profile.binary], [model, profile.weights]];
  const start = performance.now();
  await verifiedFiles(files, known, AbortSignal.timeout(45000));
  const integrityMs = performance.now() - start;
  const args = ["-m", model, "--alias", profile.alias, "--host", "127.0.0.1", "--port", String(port), "-t", "1", "-tb", "1",
    "-c", String(profile.context), "-b", String(profile.batch), "-ub", String(profile.microBatch), "-ngl", "0",
    "--parallel", "1", "--threads-http", "2", "--no-webui", "--no-slots", "--cache-ram", "0", "--no-warmup", "-fit", "off",
    ...(profile.kv === "q8_0" ? ["-ctk", "q8_0", "-ctv", "q8_0", "-fa", "on"] : [])];
  const engine = new ManagedLocalEngine({ slot, memory, memoryBytes, idleMs: profile.idleMs,
    verify: signal => verifiedFiles(files, known, signal),
    probe: async signal => {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/health`, { redirect: "error",
          signal: AbortSignal.any([signal, AbortSignal.timeout(250)]) });
        await response.body?.cancel();
        return response.ok;
      } catch { signal.throwIfAborted(); return false; }
    },
    launch: () => spawn(binary, args, { stdio: "ignore", shell: false, cwd: directory,
      env: { PATH: process.env.PATH, LD_LIBRARY_PATH: dirname(binary), LC_ALL: "C.UTF-8" } }),
  });
  return { ...configuration, engine, profile, integrityMs };
}
