import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { access, constants, stat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { z } from "zod";
import { LlmFailure } from "../llm/providerWire.js";
import { runVoice, withTimeout } from "./localVoice.js";

export const whisperModels = Object.freeze(["whisper-large-v3", "whisper-large-v3-turbo"]);

export class GroqTranscriptionAdapter {
  constructor({ apiKey, approvedDigests = [], isolatedAuthorization = false, fetcher = fetch } = {}) {
    Object.assign(this, { apiKey, approvedDigests: new Set(approvedDigests), isolatedAuthorization, fetcher });
  }

  async transcribe(model, wav) {
    if (!this.isolatedAuthorization || !this.apiKey || !whisperModels.includes(model) || !Buffer.isBuffer(wav)
        || wav.length < 44 || wav.length > 680000 || wav.toString("ascii", 0, 4) !== "RIFF"
        || wav.toString("ascii", 8, 12) !== "WAVE" || !this.approvedDigests.has(createHash("sha256").update(wav).digest("hex"))) {
      throw new LlmFailure("voz_egreso_denegado");
    }
    const body = new FormData();
    body.append("file", new Blob([wav], { type: "audio/wav" }), "sintetico.wav");
    body.append("model", model);
    body.append("language", "es");
    body.append("response_format", "verbose_json");
    const response = await this.fetcher("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST", body, headers: { Authorization: "Bearer " + this.apiKey }, redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new LlmFailure(response.status === 429 ? "rate_limit" : "voz_indisponible");
    return z.object({ text: z.string().trim().min(1).max(450), duration: z.number().nonnegative().max(20) }).parse(await response.json());
  }
}

// ---------------------------------------------------------------------------
// Contrato de transcripción independiente del proveedor (Fase 23A.1).
// Un motor (Whisper local u otro) implementa:
//   { id: string, simulated?: boolean, available(): boolean|Promise<boolean>,
//     transcribe({ audio: Buffer, sampleRate, channels, durationSeconds, language, signal }) -> { text } }
// El adaptador valida el audio, comprueba disponibilidad, acota el tiempo y normaliza el resultado.
// ---------------------------------------------------------------------------
export const audioLimits = Object.freeze({
  maxBytes: 2_000_000, minSeconds: 0.3, maxSeconds: 20, minSampleRate: 8000, maxSampleRate: 48000,
  maxChannels: 2, maxTextLength: 450, engineTimeoutMs: 15000, availabilityTimeoutMs: 1500,
});

function readWav(audio) {
  if (!Buffer.isBuffer(audio) || audio.length < 44) throw new LlmFailure("audio_invalido");
  if (audio.length > audioLimits.maxBytes) throw new LlmFailure("audio_demasiado_grande");
  if (audio.toString("latin1", 0, 4) !== "RIFF" || audio.toString("latin1", 8, 12) !== "WAVE") {
    throw new LlmFailure("audio_formato_no_soportado");
  }
  if (audio.readUInt32LE(4) !== audio.length - 8) throw new LlmFailure("audio_invalido");
  let format = null;
  let dataBytes = null;
  let dataOffset;
  for (let offset = 12; offset < audio.length;) {
    if (offset + 8 > audio.length) throw new LlmFailure("audio_invalido");
    const id = audio.toString("latin1", offset, offset + 4);
    const size = audio.readUInt32LE(offset + 4);
    const body = offset + 8;
    const next = body + size + (size % 2);
    if (next > audio.length) throw new LlmFailure("audio_invalido");
    if (id === "fmt ") {
      if (format || size < 16) throw new LlmFailure("audio_invalido");
      format = { tag: audio.readUInt16LE(body), channels: audio.readUInt16LE(body + 2),
        sampleRate: audio.readUInt32LE(body + 4), byteRate: audio.readUInt32LE(body + 8),
        blockAlign: audio.readUInt16LE(body + 12), bits: audio.readUInt16LE(body + 14) };
    } else if (id === "data") {
      if (!format || dataBytes !== null) throw new LlmFailure("audio_invalido");
      dataBytes = size;
      dataOffset = body;
    }
    offset = next;
  }
  if (!format || dataBytes === null) throw new LlmFailure("audio_invalido");
  if (format.tag !== 1 || format.bits !== 16 || format.channels < 1 || format.channels > audioLimits.maxChannels
      || format.sampleRate < audioLimits.minSampleRate || format.sampleRate > audioLimits.maxSampleRate) {
    throw new LlmFailure("audio_formato_no_soportado");
  }
  const frameBytes = format.channels * 2;
  const byteRate = format.sampleRate * frameBytes;
  if (format.blockAlign !== frameBytes || format.byteRate !== byteRate || dataBytes % frameBytes) throw new LlmFailure("audio_invalido");
  const durationSeconds = dataBytes / byteRate;
  if (durationSeconds < audioLimits.minSeconds) throw new LlmFailure("audio_demasiado_corto");
  if (durationSeconds > audioLimits.maxSeconds) throw new LlmFailure("audio_demasiado_largo");
  return { container: "wav", sampleRate: format.sampleRate, channels: format.channels, durationSeconds,
    pcm: audio.subarray(dataOffset, dataOffset + dataBytes) };
}

export function inspectWav(audio) {
  const { pcm, ...meta } = readWav(audio);
  return meta;
}

function hasAudioSignal(pcm, { sampleRate, channels }) {
  const frames = Math.floor(sampleRate / 50);
  const stride = channels * 2;
  const windowBytes = frames * stride;
  for (let channel = 0; channel < channels; channel++) {
    let active = 0;
    let broadband = 0;
    let minPower = Infinity;
    let maxPower = 0;
    for (let start = 0; start + windowBytes <= pcm.length; start += windowBytes) {
      let power = 0;
      let sum = 0;
      let differencePower = 0;
      let previous = pcm.readInt16LE(start + channel * 2);
      for (let frame = 0; frame < frames; frame++) {
        const value = pcm.readInt16LE(start + frame * stride + channel * 2);
        sum += value;
        power += value ** 2;
        differencePower += (value - previous) ** 2;
        previous = value;
      }
      power -= sum ** 2 / frames;
      if (power < frames * 131 ** 2) continue;
      active++;
      minPower = Math.min(minPower, power);
      maxPower = Math.max(maxPower, power);
      if (differencePower >= 1.65 * power && differencePower <= 2.35 * power) broadband++;
    }
    // Ignore DC offset in each window and classify noise across the audible windows.
    if (active >= 3 && !(broadband >= active * 0.9 && maxPower <= minPower * 1.6)) return true;
  }
  return false;
}

const engineResult = z.object({ text: z.string().trim().min(1).max(audioLimits.maxTextLength) });
const acousticAnnotation = /[\[(]\s*(?:m[uú]sica|music|r[ií]e|risas?|laughs?|laughter|aplausos?|applause|silencio|silence|ruido|noise)\s*[\])]/giu;
export class LocalTranscriptionAdapter {
  // Sin motor configurado conserva el comportamiento anterior: "motor_local_de_voz_pendiente".
  constructor({ engine = null, engineTimeoutMs = audioLimits.engineTimeoutMs, slot = { busy: false } } = {}) {
    this.engine = engine;
    this.engineTimeoutMs = engineTimeoutMs;
    this.slot = slot;
  }

  async status({ signal } = {}) {
    if (!this.engine) return { available: false, reason: "motor_local_de_voz_pendiente" };
    try {
      const ok = await withTimeout(childSignal => this.engine.available({ signal: childSignal }),
        audioLimits.availabilityTimeoutMs, "motor_local_de_voz_no_disponible", signal);
      return ok === true ? { available: true, engine: String(this.engine.id), simulated: this.engine.simulated === true }
        : { available: false, reason: "motor_local_de_voz_no_disponible" };
    } catch {
      if (signal?.aborted) throw new LlmFailure("voz_cancelada");
      return { available: false, reason: "motor_local_de_voz_no_disponible" };
    }
  }

  async transcribe(audio, { signal } = {}) {
    if (!this.engine) throw new LlmFailure("motor_local_de_voz_pendiente");
    const { pcm, ...meta } = readWav(audio);
    const state = await this.status({ signal });
    if (!state.available) throw new LlmFailure(state.reason);
    if (!hasAudioSignal(pcm, meta)) throw new LlmFailure("audio_silencioso");
    const raw = await runVoice(this.slot, async childSignal => {
      try {
        return await this.engine.transcribe({ audio, ...meta, language: "es", signal: childSignal });
      } catch {
        throw new LlmFailure("voz_indisponible");
      }
    }, this.engineTimeoutMs, signal);
    const parsed = engineResult.safeParse(raw);
    if (!parsed.success) throw new LlmFailure("voz_respuesta_invalida");
    return { text: parsed.data.text, durationSeconds: meta.durationSeconds, language: "es",
      provider: "local", engine: String(this.engine.id), simulated: this.engine.simulated === true };
  }
}

export class WhisperCppEngine {
  constructor({ binary, model, threads = 1, launch = spawn }) {
    Object.assign(this, { binary, model, threads, launch, id: "whisper.cpp" });
  }

  async available({ signal } = {}) {
    if (!this.binary || !this.model || !isAbsolute(this.binary) || !isAbsolute(this.model)) return false;
    const [binary, model] = await Promise.all([stat(this.binary), stat(this.model)]);
    if (!binary.isFile() || !model.isFile() || !model.size || signal?.aborted) return false;
    await Promise.all([access(this.binary, constants.X_OK), access(this.model, constants.R_OK)]);
    return !signal?.aborted;
  }

  transcribe({ audio, language, signal }) {
    return new Promise((resolve, reject) => {
      // v1.8.3 prints segments directly when the output base is not "-".
      // With no export format, the base is never opened as a file.
      const args = ["-m", this.model, "-f", "-", "-l", language, "-t", String(this.threads), "-ng", "-np", "-nt", "-of", "farol"];
      const child = this.launch(this.binary, args, { signal, killSignal: "SIGKILL", windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"] });
      const output = [];
      let size = 0;
      let ioError = false;
      child.on("error", () => { ioError = true; });
      child.stdout.on("data", chunk => {
        size += chunk.length;
        if (size > 8192) child.kill("SIGKILL");
        else output.push(chunk);
      });
      child.once("close", code => {
        if (ioError || code !== 0 || size > 8192) {
          reject(new Error("whisper.cpp"));
          return;
        }
        const text = Buffer.concat(output).toString("utf8").replace(/\s+/gu, " ");
        resolve({ text: /[\p{L}\p{N}]/u.test(text.replace(acousticAnnotation, "")) ? text : "" });
      });
      child.stdin.on("error", () => { ioError = true; child.kill("SIGKILL"); });
      child.stdin.end(audio);
    });
  }
}

export function configuredLocalTranscription(env, slot) {
  const threads = Number(env.ASSISTANT_VOICE_THREADS);
  const engine = env.ASSISTANT_VOICE_ENABLED === "true" ? new WhisperCppEngine({
    binary: env.ASSISTANT_WHISPER_BINARY, model: env.ASSISTANT_WHISPER_MODEL,
    threads: Number.isInteger(threads) && threads >= 1 && threads <= 4 ? threads : undefined,
  }) : null;
  return new LocalTranscriptionAdapter({ engine, slot });
}
