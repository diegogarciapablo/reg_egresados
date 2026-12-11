import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, constants } from "node:fs/promises";
import { join } from "node:path";
import { LlmFailure } from "../llm/providerWire.js";
import { runVoice, withTimeout } from "./localVoice.js";

const pipedPiper = `
import io, json, resource, sys, wave
resource.setrlimit(resource.RLIMIT_AS, (1073741824, 1073741824))
def offline(event, args):
    if event.startswith("socket."):
        raise PermissionError("Local speech only")
sys.addaudithook(offline)
sys.path.insert(0, sys.argv[1])
from piper_tts import PiperVoice
from piper_tts.config import PiperConfig
from onnxruntime import SessionOptions, InferenceSession
options = SessionOptions()
options.intra_op_num_threads = 1
options.inter_op_num_threads = 1
with open(sys.argv[2] + ".json", encoding="utf-8") as config_file:
    config = PiperConfig.from_dict(json.load(config_file))
if config.sample_rate != 22050:
    raise ValueError("Unexpected voice sample rate")
voice = PiperVoice(InferenceSession(sys.argv[2], sess_options=options, providers=["CPUExecutionProvider"]), config)
data = io.BytesIO()
remaining = voice.config.sample_rate * 45 * 2
pause = bytes(round(voice.config.sample_rate * 0.16) * 2)
with wave.open(data, "wb") as audio:
    audio.setparams((1, 2, voice.config.sample_rate, 0, "NONE", "not compressed"))
    for index, chunk in enumerate(voice.synthesize(sys.stdin.read(), syn_config=None)):
        samples = chunk.audio_int16_bytes
        if index:
            samples = pause + samples
        samples = samples[:remaining]
        audio.writeframesraw(samples)
        remaining -= len(samples)
        if not remaining:
            break
sys.stdout.buffer.write(data.getbuffer())
`;

const maxBytes = 2_000_000;
const receiptTtlMs = 10 * 60_000;
const spokenTerms = { UAJMS: "u a jota eme ese", PDF: "pe de efe", CSV: "ce ese uve", CV: "ce uve",
  IA: "i a", MCP: "eme ce pe", PostgreSQL: "Postgre ese cu ele" };
const dateFormatter = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function spokenDate(value) {
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(value + "T")) return value;
  return dateFormatter.format(date);
}

export function speechText(text) {
  const cleaned = text.slice(0, 8000)
    .replace(/(?:```|~~~)[\s\S]*?(?:(?:```|~~~)|$)/g, " ")
    .replace(/^(?: {4}|\t)[^\n]+$/gm, " ")
    .replace(/`([^`\n]*)`/g, (_match, text) => Object.hasOwn(spokenTerms, text) ? text : " ")
    .replace(/!?\[([^\]\n]*)\]\([^\s)]*(?:\([^)]*\)[^)]*)?\)/g, "$1")
    .replace(/(?:https?:\/\/|www\.)[^\s<>()]+/gi, " ")
    .replace(/^[ \t]*\|(?:[ \t]*:?-{3,}:?[ \t]*\|)+[ \t]*$/gm, "")
    .replace(/^[ \t]*\|([^\n]+)\|[ \t]*$/gm, (_, row) => row.split("|").map(cell => cell.trim()).filter(Boolean).join(", ") + ".")
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+([^\n]+)$/gm, (_, item) => /[.!?;:]\s*$/.test(item) ? item : item.trimEnd() + ".")
    .replace(/^[ \t]*(?:#{1,6}|>)[ \t]+/gm, "")
    .replace(/\b(?:UAJMS|PDF|CSV|CV|IA|MCP|PostgreSQL)\b/g, term => spokenTerms[term])
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, spokenDate)
    .replace(/(\d)[ \t]*%/g, "$1 por ciento")
    .replace(/[*_`~|<>\[\]]/g, "").replace(/\s+/g, " ").trim();
  if (cleaned.length <= 700) return cleaned;
  const end = cleaned.lastIndexOf(" ", 700);
  return cleaned.slice(0, end > 600 ? end : 700).trimEnd();
}

export class PiperEngine {
  constructor(dir, launch = spawn) {
    this.python = join(dir, "python", "bin", "python3.12");
    this.packages = join(dir, "packages");
    this.model = join(dir, "es_MX-ald-medium.onnx");
    this.launch = launch;
  }

  async available() {
    try {
      await Promise.all([access(this.python, constants.X_OK), access(this.packages, constants.X_OK),
        access(this.model, constants.R_OK), access(this.model + ".json", constants.R_OK)]);
      return true;
    } catch { return false; }
  }

  synthesize(text, signal) {
    return new Promise((resolve, reject) => {
      const child = this.launch(this.python, ["-I", "-B", "-X", "utf8", "-c", pipedPiper, this.packages, this.model], {
        signal, killSignal: "SIGKILL", stdio: ["pipe", "pipe", "ignore"], windowsHide: true,
        env: { LC_ALL: "C.UTF-8", OMP_NUM_THREADS: "1", OPENBLAS_NUM_THREADS: "1" },
      });
      const chunks = [];
      let size = 0;
      let failed = false;
      child.on("error", () => { failed = true; });
      child.stdin.on("error", () => { failed = true; child.kill("SIGKILL"); });
      child.stdout.on("data", chunk => {
        size += chunk.length;
        if (size > maxBytes) child.kill("SIGKILL");
        else chunks.push(chunk);
      });
      child.once("close", code => {
        const wav = Buffer.concat(chunks);
        if (failed || code !== 0 || size > maxBytes || wav.length <= 44 || wav.toString("ascii", 0, 4) !== "RIFF"
            || wav.toString("ascii", 8, 12) !== "WAVE" || wav.readUInt32LE(4) !== wav.length - 8) {
          reject(new LlmFailure("voz_indisponible"));
        } else resolve(wav);
      });
      child.stdin.end(text, "utf8");
    });
  }
}

export class LocalSynthesisAdapter {
  #answers = new Map();

  constructor({ engine, slot = { busy: false }, timeoutMs = 18000 }) {
    Object.assign(this, { engine, slot, timeoutMs });
  }

  remember(text, { binding, scope }) {
    if (!binding || scope === "publico" || typeof text !== "string") return undefined;
    const speech = speechText(text);
    if (!/[\p{L}\p{N}]/u.test(speech)) return undefined;
    const now = Date.now();
    for (const [key, answer] of this.#answers) if (answer.expires <= now) this.#answers.delete(key);
    if (this.#answers.size >= 128) this.#answers.delete(this.#answers.keys().next().value);
    const id = randomUUID();
    this.#answers.set(id, { speech, binding, scope, expires: now + receiptTtlMs });
    return id;
  }

  async synthesize(id, owner, signal) {
    const answer = this.#answers.get(id);
    if (!answer || answer.expires <= Date.now() || answer.binding !== owner.binding || answer.scope !== owner.scope) {
      throw new LlmFailure("respuesta_no_disponible");
    }
    if (!await withTimeout(() => this.engine.available(), 1500, "voz_indisponible", signal)) {
      throw new LlmFailure("voz_indisponible");
    }
    return runVoice(this.slot, async childSignal => {
      if (answer.expires <= Date.now()) throw new LlmFailure("respuesta_no_disponible");
      try {
        return await this.engine.synthesize(answer.speech, childSignal);
      }
      catch { throw new LlmFailure("voz_indisponible"); }
    }, this.timeoutMs, signal);
  }
}
