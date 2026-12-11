import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { LocalTranscriptionAdapter, WhisperCppEngine, audioLimits, configuredLocalTranscription, inspectWav } from "../../backend/src/application/assistant/agents/transcription.js";
import { assistantRoutes } from "../../backend/src/adapters/http/routes/assistantRoutes.js";
import { encodeVoiceWav } from "../../frontend/js/assistant-voice.js";

// Señal PCM sintética para probar el transporte, sin voz real.
function wav({ seconds = 1, sampleRate = 16000, channels = 1, bits = 16, tag = 1, riff = "RIFF", silent = false } = {}) {
  const data = Math.round(seconds * sampleRate * channels * (bits / 8));
  const buffer = Buffer.alloc(44 + data);
  buffer.write(riff, 0); buffer.writeUInt32LE(36 + data, 4); buffer.write("WAVE", 8);
  buffer.write("fmt ", 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(tag, 20);
  buffer.writeUInt16LE(channels, 22); buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * (bits / 8), 28); buffer.writeUInt16LE(channels * (bits / 8), 32);
  buffer.writeUInt16LE(bits, 34); buffer.write("data", 36); buffer.writeUInt32LE(data, 40);
  if (!silent) for (let offset = 44; offset + 1 < buffer.length; offset += 2) {
    buffer.writeInt16LE(Math.round(4096 * Math.cos((offset - 44) * Math.PI * 220 / sampleRate)), offset);
  }
  return buffer;
}
const engine = (overrides = {}) => ({ id: "motor-sintetico", simulated: true, available: () => true,
  transcribe: async () => ({ text: "  Texto sintético de prueba  " }), ...overrides });
const code = promise => promise.then(() => null, error => error.code);

test("el rechazo de ruido blanco, ruido con pausas, corriente continua e impulsos evita abrir Whisper", async () => {
  let launches = 0;
  const whisper = new WhisperCppEngine({ binary: process.execPath, model: process.execPath,
    launch() { launches++; throw new Error("No se necesita abrir un proceso"); } });
  const adapter = new LocalTranscriptionAdapter({ engine: whisper });
  const impulse = wav({ silent: true });
  impulse.writeInt16LE(16000, 100);
  const noise = wav({ silent: true });
  const interrupted = wav({ seconds: 3, silent: true });
  const offset = wav({ silent: true });
  let seed = 91;
  for (let i = 44; i < noise.length; i += 2) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise.writeInt16LE((seed >>> 21) - 1024, i);
    offset.writeInt16LE(800, i);
  }
  noise.copy(interrupted, 44 + 32000, 44);
  for (const sample of [impulse, noise, interrupted, offset]) {
    await assert.rejects(adapter.transcribe(sample), { code: "audio_silencioso" });
  }
  assert.equal(launches, 0);
});

test("sin motor conserva el comportamiento previo y no inventa una transcripción", async () => {
  const adapter = new LocalTranscriptionAdapter();
  assert.equal(await code(adapter.transcribe()), "motor_local_de_voz_pendiente");
  assert.equal(await code(adapter.transcribe(wav())), "motor_local_de_voz_pendiente");
  assert.deepEqual(await adapter.status(), { available: false, reason: "motor_local_de_voz_pendiente" });
});

test("la validación rechaza formato, tamaño y duración fuera de los límites", () => {
  assert.deepEqual(inspectWav(wav({ seconds: 2 })), { container: "wav", sampleRate: 16000, channels: 1, durationSeconds: 2 });
  const rejected = (input) => { try { inspectWav(input); return null; } catch (error) { return error.code; } };
  assert.equal(rejected(null), "audio_invalido");
  assert.equal(rejected(Buffer.alloc(10)), "audio_invalido");
  assert.equal(rejected(wav({ riff: "RIFX" })), "audio_formato_no_soportado");
  assert.equal(rejected(wav({ bits: 8 })), "audio_formato_no_soportado");
  assert.equal(rejected(wav({ tag: 3 })), "audio_formato_no_soportado");
  assert.equal(rejected(wav({ sampleRate: 4000 })), "audio_formato_no_soportado");
  assert.equal(rejected(wav({ seconds: 0.1 })), "audio_demasiado_corto");
  assert.equal(rejected(wav({ seconds: audioLimits.maxSeconds + 1, sampleRate: 8000 })), "audio_demasiado_largo");
  assert.equal(rejected(Buffer.alloc(audioLimits.maxBytes + 1)), "audio_demasiado_grande");
});

test("un motor disponible devuelve un resultado normalizado y marcado como simulado cuando corresponde", async () => {
  const calls = [];
  const adapter = new LocalTranscriptionAdapter({ engine: engine({ async transcribe(request) { calls.push(request); return { text: "  Texto sintético de prueba  " }; } }) });
  const result = await adapter.transcribe(wav({ seconds: 1.5 }));
  assert.deepEqual(result, { text: "Texto sintético de prueba", durationSeconds: 1.5, language: "es",
    provider: "local", engine: "motor-sintetico", simulated: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].language, "es");
  assert.equal(calls[0].sampleRate, 16000);
});

test("el audio inválido nunca llega al motor", async () => {
  let reached = 0;
  const adapter = new LocalTranscriptionAdapter({ engine: engine({ transcribe: async () => { reached++; return { text: "x" }; } }) });
  assert.equal(await code(adapter.transcribe(Buffer.from("no es audio"))), "audio_invalido");
  assert.equal(await code(adapter.transcribe(wav({ bits: 8 }))), "audio_formato_no_soportado");
  assert.equal(reached, 0);
});

test("la indisponibilidad, los fallos y las respuestas inválidas del motor se traducen sin filtrar detalles", async () => {
  const unavailable = new LocalTranscriptionAdapter({ engine: engine({ available: () => false }) });
  assert.equal(await code(unavailable.transcribe(wav())), "motor_local_de_voz_no_disponible");
  const throwsAvailability = new LocalTranscriptionAdapter({ engine: engine({ available: () => { throw new Error("ruta secreta C:/modelos"); } }) });
  assert.equal(await code(throwsAvailability.transcribe(wav())), "motor_local_de_voz_no_disponible");
  const crashes = new LocalTranscriptionAdapter({ engine: engine({ transcribe: async () => { throw new Error("ruta secreta C:/modelos"); } }) });
  const failure = await crashes.transcribe(wav()).catch(error => error);
  assert.equal(failure.code, "voz_indisponible");
  assert.doesNotMatch(failure.message, /secreta|modelos/);
  for (const bad of [null, {}, { text: "" }, { text: "   " }, { text: "a".repeat(audioLimits.maxTextLength + 1) }, { text: 5 }]) {
    const adapter = new LocalTranscriptionAdapter({ engine: engine({ transcribe: async () => bad }) });
    assert.equal(await code(adapter.transcribe(wav())), "voz_respuesta_invalida");
  }
});

test("un motor que no responde agota el tiempo en lugar de bloquear la petición", async () => {
  const hang = new Promise(() => {});
  const adapter = new LocalTranscriptionAdapter({ engine: engine({ available: () => hang }) });
  const started = performance.now();
  assert.equal(await code(adapter.transcribe(wav())), "motor_local_de_voz_no_disponible");
  assert.ok(performance.now() - started < audioLimits.availabilityTimeoutMs + 1000);
});

test("la salida del navegador es PCM16 y RIFF no admite tamaños ni alineación falsos", () => {
  const samples = new Float32Array(4800);
  samples.set([-1, 0.5, 1]);
  const buffer = Buffer.from(encodeVoiceWav(samples, 16000));
  assert.equal(inspectWav(buffer).durationSeconds, 0.3);
  assert.deepEqual([44, 46, 48].map(offset => buffer.readInt16LE(offset)), [-32768, 16384, 32767]);
  for (const [offset, value] of [[4, 1], [28, 16000], [40, 100000], [40, 9599]]) {
    const malformed = Buffer.from(buffer);
    malformed.writeUInt32LE(value, offset);
    assert.throws(() => inspectWav(malformed), { code: "audio_invalido" });
  }
  const junk = Buffer.from([0x4a, 0x55, 0x4e, 0x4b, 1, 0, 0, 0, 2, 0]);
  const padded = Buffer.concat([buffer.subarray(0, 12), junk, buffer.subarray(12)]);
  padded.writeUInt32LE(padded.length - 8, 4);
  assert.equal(inspectWav(padded).durationSeconds, 0.3);
  const repeated = Buffer.concat([buffer, buffer.subarray(36)]);
  repeated.writeUInt32LE(repeated.length - 8, 4);
  assert.throws(() => inspectWav(repeated), { code: "audio_invalido" });
});

test("Whisper descarta una salida que solo contiene etiquetas acústicas", async () => {
  for (const [text, expected] of [["(MÚSICA) [RÍE].", null], ["(MÚSICA) La biblioteca abre el lunes.", "(MÚSICA) La biblioteca abre el lunes."]]) {
    const whisper = new WhisperCppEngine({ binary: process.execPath, model: process.execPath,
      launch: (file, _args, options) => spawn(file,
        ["-e", "process.stdin.resume();process.stdin.once('end',()=>console.log(process.argv[1]))", text], options) });
    const transcription = new LocalTranscriptionAdapter({ engine: whisper });
    if (expected) assert.equal((await transcription.transcribe(wav())).text, expected);
    else await assert.rejects(transcription.transcribe(wav()), { code: "voz_respuesta_invalida" });
  }
});

test("el CLI recibe WAV por stdin y termina su proceso ante cancelación o timeout", async () => {
  const binary = process.execPath;
  const model = process.execPath;
  assert.equal((await configuredLocalTranscription({}).status()).available, false);
  assert.equal((await configuredLocalTranscription({ ASSISTANT_VOICE_ENABLED: "true" }).status()).available, false);
  const echo = new WhisperCppEngine({ binary, model, launch(file, args, options) {
    assert.equal(file, binary);
    assert.deepEqual(args, ["-m", model, "-f", "-", "-l", "es", "-t", "1", "-ng", "-np", "-nt", "-of", "farol"]);
    return spawn(file, ["-e", "const a=[];process.stdin.on('data',x=>a.push(x));process.stdin.on('end',()=>{if(Buffer.concat(a).subarray(0,4).toString()==='RIFF')console.log('Muestra sintética');else process.exitCode=2;});"], options);
  } });
  echo.simulated = true;
  assert.equal((await new LocalTranscriptionAdapter({ engine: echo }).transcribe(wav())).text, "Muestra sintética");
  for (const cancel of [true, false]) {
    const controller = new AbortController();
    let exited;
    let child;
    const hang = new WhisperCppEngine({ binary, model, launch(file, args, options) {
      child = spawn(file, ["-e", "process.stdin.resume();setInterval(()=>{},1000);"], options);
      exited = new Promise(resolve => child.once("close", resolve));
      if (cancel) child.once("spawn", () => controller.abort());
      return child;
    } });
    const adapter = new LocalTranscriptionAdapter({ engine: hang, engineTimeoutMs: 200 });
    assert.equal(await code(adapter.transcribe(wav(), { signal: controller.signal })), cancel ? "voz_cancelada" : "voz_tiempo_agotado");
    await exited;
    assert(child.killed);
  }
});

test("el plazo responde sin liberar el cupo hasta que el motor termina su limpieza", async () => {
  let close;
  const closing = new Promise(resolve => { close = resolve; });
  let launched = 0;
  const adapter = new LocalTranscriptionAdapter({ engine: engine({ async transcribe() {
    launched++;
    return closing;
  } }), engineTimeoutMs: 25 });
  assert.equal(await code(adapter.transcribe(wav())), "voz_tiempo_agotado");
  assert.equal(await code(adapter.transcribe(wav())), "voz_ocupada");
  assert.equal(launched, 1);
  close({ text: "Prueba de cierre" });
  assert.equal((await adapter.transcribe(wav())).text, "Prueba de cierre");
});

test("el endpoint limita la voz a sesiones vinculadas, WAV autorizado y errores seguros", { timeout: 10000 }, async t => {
  const app = express();
  let active = true;
  let reached = 0;
  let started;
  let release;
  let abortStarted;
  let abortObserved;
  const startedEngine = new Promise(resolve => { started = resolve; });
  const heldEngine = new Promise(resolve => { release = resolve; });
  const startedAbortableEngine = new Promise(resolve => { abortStarted = resolve; });
  const observedAbort = new Promise(resolve => { abortObserved = resolve; });
  app.use((req, res, next) => {
    const user = req.get("x-fixture-user");
    if (user) {
      req.user = { id: user, role: user === "a" ? "admin" : "graduate" };
      req.session = { userId: user };
    }
    next();
  });
  const web = {
    accepts: req => req.get("x-alumni-context") === "fixture-binding",
    actionSession: req => ({ principal: req.user, isCurrent: () => true }),
  };
  const transcription = new LocalTranscriptionAdapter({ engine: engine({ async transcribe({ audio, signal }) {
    reached++;
    if (audio.readInt16LE(44) === 1) throw new Error("DIRECTORIO SECRETO");
    if (audio.readInt16LE(44) === 2) {
      await new Promise(resolve => {
        signal.addEventListener("abort", resolve, { once: true });
        abortStarted();
      });
      abortObserved();
    }
    if (reached === 1) { started(); await heldEngine; }
    return { text: "Ejemplo sintético" };
  } }) });
  app.use(assistantRoutes({ service: {}, transcription }, web, async id => ({ isActive: active, role: id === "a" ? "admin" : "graduate" })));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const post = (segment, body, user, binding = "fixture-binding", type = "audio/wav", signal) => fetch(`${origin}/${segment}/transcribir`, {
    method: "POST", body, signal, headers: { "content-type": type, "x-alumni-context": binding, ...(user ? { "x-fixture-user": user } : {}) },
  });
  assert.equal((await post("publico", wav())).status, 404);
  assert.equal((await post("admin", wav())).status, 401);
  assert.equal((await post("admin", wav(), "g")).status, 403);
  assert.equal((await post("admin", wav(), "a", "incorrecta")).status, 409);
  assert.equal((await post("admin", wav(), "a", undefined, "audio/webm")).status, 415);
  assert.equal((await post("admin", Buffer.alloc(audioLimits.maxBytes + 1), "a")).status, 413);
  assert.equal((await post("admin", wav().subarray(0, 1400), "a")).status, 400);
  assert.equal((await post("graduado", wav({ silent: true }), "g")).status, 422);
  assert.equal(reached, 0);
  const pending = post("graduado", wav(), "g");
  await startedEngine;
  try {
    const busy = await post("admin", wav(), "a");
    assert.equal(busy.status, 429);
    assert.match((await busy.json()).error, /ocupado/);
  } finally { release(); }
  const good = await pending;
  assert.equal(good.status, 200);
  assert.equal(good.headers.get("cache-control"), "no-store");
  assert.equal((await good.json()).simulated, true);
  const badAudio = wav();
  badAudio.writeInt16LE(1, 44);
  const failed = await post("admin", badAudio, "a");
  assert.equal(failed.status, 503);
  assert.doesNotMatch(await failed.text(), /secreto/i);
  const controller = new AbortController();
  const abortableAudio = wav();
  abortableAudio.writeInt16LE(2, 44);
  const canceled = assert.rejects(post("graduado", abortableAudio, "g", undefined, undefined, controller.signal), { name: "AbortError" });
  await startedAbortableEngine;
  controller.abort();
  await canceled;
  await observedAbort;
  assert.equal((await post("graduado", wav(), "g")).status, 200);
  active = false;
  assert.equal((await post("graduado", wav(), "g")).status, 403);
  assert.equal(reached, 4);
});
