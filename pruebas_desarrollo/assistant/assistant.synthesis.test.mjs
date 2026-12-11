import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { LocalSynthesisAdapter, PiperEngine, speechText } from "../../backend/src/application/assistant/agents/synthesis.js";
import { LocalTranscriptionAdapter } from "../../backend/src/application/assistant/agents/transcription.js";
import { assistantRoutes } from "../../backend/src/adapters/http/routes/assistantRoutes.js";
import { encodeVoiceWav } from "../../frontend/js/assistant-voice.js";

const wav = Buffer.from(encodeVoiceWav(Float32Array.from({ length: 8000 }, (_, index) => 0.2 * Math.sin(index * 0.08)), 16000));
const owner = { scope: "admin", binding: "signed-session-a" };

test("el texto leído conserva tildes, números y signos y omite código y URLs", () => {
  assert.equal(speechText("# Atención\n1. ¡Revisa **Gestión**!\n~~~\ncódigo\n~~~\n[Guía](https://example.test/ruta) por Bs 12,50. `dato` www.example.test"), "Atención ¡Revisa Gestión! Guía por Bs 12,50.");
  assert(speechText("Árbol. ".repeat(250)).length <= 700);
  assert.equal(speechText("- Abre el `CV` en PDF\n- UAJMS: CSV\nIngeniería Informática, PostgreSQL, Yacuiba y Tarija. 2026-12-11; 23,5."),
    "Abre el ce uve en pe de efe. u a jota eme ese: ce ese uve. Ingeniería Informática, Postgre ese cu ele, Yacuiba y Tarija. 11 de diciembre de 2026; 23,5.");
  assert.equal(speechText("Código 2026-02-30"), "Código 2026-02-30");
  assert.equal(speechText("| Módulo | Cobertura |\n| :--- | ---: |\n| MCP | 12,5 % |\nRed Alumni IA en Tarija."),
    "Módulo, Cobertura. eme ce pe, 12,5 por ciento. Red Alumni i a en Tarija.");
});

test("el cupo se comparte con Whisper y sigue ocupado mientras termina el motor cancelado", async () => {
  const slot = { busy: false };
  let finish;
  let started;
  const held = new Promise(resolve => { finish = resolve; });
  const active = new Promise(resolve => { started = resolve; });
  const synthesis = new LocalSynthesisAdapter({ slot, engine: { available: () => true, synthesize(text) {
    assert.equal(text, "¡Buenos días!");
    started();
    return held;
  } } });
  const transcription = new LocalTranscriptionAdapter({ slot, engine: { available: () => true,
    transcribe: async () => ({ text: "Muestra" }) } });
  const id = synthesis.remember("¡Buenos días!", owner);
  assert.equal(synthesis.remember("Público", { ...owner, scope: "publico" }), undefined);
  await assert.rejects(synthesis.synthesize(id, { ...owner, scope: "graduados" }), { code: "respuesta_no_disponible" });
  const controller = new AbortController();
  const canceled = assert.rejects(synthesis.synthesize(id, owner, controller.signal), { code: "voz_cancelada" });
  await active;
  await assert.rejects(transcription.transcribe(wav), { code: "voz_ocupada" });
  controller.abort();
  await canceled;
  await assert.rejects(transcription.transcribe(wav), { code: "voz_ocupada" });
  finish(wav);
  assert.equal((await transcription.transcribe(wav)).text, "Muestra");
});

test("Piper entrega WAV por el canal y un timeout termina el hijo de prueba", async () => {
  let exited;
  const engine = new PiperEngine("/fixture", (_file, _args, options) => {
    const child = spawn(process.execPath, ["-e", "process.stdin.resume();setInterval(()=>{},1000)"], options);
    exited = new Promise(resolve => child.once("close", (_code, signal) => resolve({ killed: child.killed, signal })));
    return child;
  });
  engine.available = () => true;
  const adapter = new LocalSynthesisAdapter({ engine, timeoutMs: 150 });
  const id = adapter.remember("Audio breve", owner);
  await assert.rejects(adapter.synthesize(id, owner), { code: "voz_tiempo_agotado" });
  assert.equal((await exited).killed, true);
  const sample = new PiperEngine("/fixture", (_file, _args, options) => spawn(process.execPath,
    ["-e", "process.stdin.resume();process.stdin.once('end',()=>process.stdout.write(Buffer.from(process.argv[1],'base64')))",
      wav.toString("base64")], options));
  assert.deepEqual(await sample.synthesize("Texto de prueba"), wav);
});

test("el endpoint autoriza únicamente la respuesta emitida para la sesión y ámbito actuales", async t => {
  const app = express();
  let active = true;
  app.use((req, _res, next) => {
    const id = req.get("x-actor");
    if (id) {
      req.user = { id, role: id === "g" ? "graduate" : "admin" };
      req.session = { userId: id };
    }
    next();
  });
  const web = {
    accepts: req => req.get("x-alumni-context") === req.get("x-actor") && Boolean(req.user),
    actionSession: req => ({ binding: req.get("x-actor"), principal: req.user, isCurrent: () => active }),
  };
  const adapter = new LocalSynthesisAdapter({ engine: { available: () => true, synthesize: async () => wav } });
  app.use(assistantRoutes({ synthesis: adapter, service: { ask: async () => ({ response: { texto: "Información de muestra." } }) } },
    web, async id => ({ role: id === "g" ? "graduate" : "admin", isActive: active })));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = (route, id, body) => fetch("http://127.0.0.1:" + server.address().port + route, {
    method: "POST", body, headers: { "content-type": "application/json", ...(id ? { "x-actor": id, "x-alumni-context": id } : {}) },
  });
  const reply = await post("/admin", "a", JSON.stringify({ consulta: "Consulta de prueba" }));
  assert.equal(reply.status, 200);
  const id = (await reply.json()).vozId;
  assert(id);
  assert.equal((await post("/publico/escuchar/" + id, "a")).status, 404);
  assert.equal((await post("/admin/escuchar/" + id)).status, 401);
  assert.equal((await post("/admin/escuchar/" + id, "g")).status, 403);
  assert.equal((await post("/admin/escuchar/" + id, "b")).status, 404);
  assert.equal((await post("/admin/escuchar/" + id, "a", JSON.stringify({ texto: "Texto arbitrario" }))).status, 400);
  const allowed = await post("/admin/escuchar/" + id, "a");
  assert.equal(allowed.headers.get("cache-control"), "no-store");
  assert.match(allowed.headers.get("content-type"), /^audio\/wav/);
  assert.deepEqual(Buffer.from(await allowed.arrayBuffer()), wav);
  active = false;
  assert.equal((await post("/admin/escuchar/" + id, "a")).status, 403);
});
