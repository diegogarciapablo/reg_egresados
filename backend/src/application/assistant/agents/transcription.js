import { createHash } from "node:crypto";
import { z } from "zod";
import { LlmFailure } from "../llm/providerWire.js";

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

export class LocalTranscriptionAdapter {
  async transcribe() { throw new LlmFailure("motor_local_de_voz_pendiente"); }
}
