import { button, element } from "./assistant-render.js";

const maxSeconds = 20;

export function encodeVoiceWav(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const tag = (offset, name) => [...name].forEach((letter, index) => view.setUint8(offset + index, letter.charCodeAt(0)));
  tag(0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, index) => {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + index * 2, Math.round(clamped * (clamped < 0 ? 32768 : 32767)), true);
  });
  return buffer;
}

export function mountAssistantVoice(input, { notice, getTranscriber, onCapture, onState, onTranscript }) {
  let capture;
  const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.AudioContext && window.AudioWorkletNode);
  const control = button("Iniciar dictado", "ra-ai-icon-button", () => void record(), "mic");
  control.disabled = !supported;
  control.setAttribute("aria-controls", "ra-ai-dictation");
  control.setAttribute("aria-expanded", "false");
  const panel = element("div", "ra-ai-voice");
  panel.id = "ra-ai-dictation";
  panel.hidden = true;
  const cancel = button("Cancelar dictado", "ra-ai-icon-button", () => {
    const message = capture?.phase === "transcribing" ? "Transcripción cancelada." : "Dictado cancelado.";
    reset(message, true);
  }, "close");
  const confirm = button("Enviar dictado", "ra-ai-send ra-ai-voice-submit", () => {
    const job = capture;
    if (job?.phase === "recorded") void transcribe(job, job.samples, job.rate);
    else if (job?.phase === "recording") {
      job.phase = "flushing";
      confirm.disabled = true;
      job.node.port.postMessage("finish");
      job.flushTimer = setTimeout(() => reset("No se pudo completar la grabación.", true), 1000);
    }
  }, "check");
  const content = element("div", "ra-ai-voice-content");
  const status = element("p", "ra-ai-voice-status");
  status.setAttribute("role", "status");
  const meter = element("div", "ra-ai-voice-meter");
  const clock = element("time", "ra-ai-voice-time", "0:00");
  clock.setAttribute("aria-label", "Tiempo de grabación");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("ra-ai-wave");
  svg.setAttribute("viewBox", "0 0 240 36");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const curve = document.createElementNS(svg.namespaceURI, "path");
  svg.append(curve);
  meter.append(svg, clock);
  content.append(status, meter);
  panel.append(cancel, content, confirm);

  function state(text, phase, { timed = false, canSend = false } = {}) {
    status.textContent = text;
    meter.hidden = !timed;
    confirm.hidden = !timed;
    confirm.disabled = !canSend;
    panel.dataset.phase = phase;
  }

  function closeAudio(job) {
    clearInterval(job.timer);
    clearTimeout(job.flushTimer);
    job.source?.disconnect();
    job.analyser?.disconnect();
    job.node?.disconnect();
    job.node?.port.close();
    job.stream?.getTracks().forEach(track => track.stop());
    if (job.audio && job.audio.state !== "closed") void job.audio.close().catch(() => {});
    job.source = job.analyser = job.node = job.stream = job.audio = null;
  }

  function reset(message, focus = false) {
    const job = capture;
    if (!job) return;
    capture = null;
    job.controller.abort();
    closeAudio(job);
    panel.hidden = true;
    control.setAttribute("aria-expanded", "false");
    onState();
    if (message) notice(message);
    if (focus) control.focus({ preventScroll: true });
  }

  async function transcribe(job, samples, rate) {
    job.phase = "transcribing";
    state("Transcribiendo…", "processing");
    cancel.setAttribute("aria-label", "Cancelar transcripción");
    cancel.title = "Cancelar transcripción";
    cancel.focus({ preventScroll: true });
    onState("transcribiendo");
    if (samples.length / rate < 0.3 || !samples.some(sample => Math.abs(sample) >= 0.004)) {
      reset("No se oyó suficiente audio. Vuelve a intentarlo.", true);
      return;
    }
    try {
      const audio = new Blob([encodeVoiceWav(samples, rate)], { type: "audio/wav" });
      const timeout = AbortSignal.timeout(20000);
      const result = await job.send(audio, AbortSignal.any([job.controller.signal, timeout]));
      if (capture !== job) return;
      const text = typeof result?.text === "string" ? result.text.trim() : "";
      if (text.length < 2 || text.length > input.maxLength || result.simulated) {
        reset("No se obtuvo un dictado utilizable.", true);
        return;
      }
      reset(undefined, true);
      onTranscript(text);
    } catch (error) {
      if (capture === job) reset(error.name === "TimeoutError" ? "El dictado tardó demasiado."
        : error.status ? error.message : "No se pudo transcribir el dictado.", true);
    }
  }

  function received(job, samples, rate) {
    if (capture !== job) return;
    closeAudio(job);
    if (job.phase === "flushing") {
      void transcribe(job, samples, rate);
      return;
    }
    job.phase = "recorded";
    job.samples = samples;
    job.rate = rate;
    clock.textContent = "0:" + String(maxSeconds).padStart(2, "0");
    state("Grabación lista", "recorded", { timed: true, canSend: true });
  }

  async function record() {
    if (capture || input.maxLength !== 450 || !supported) return;
    const send = getTranscriber();
    if (!send) return;
    onCapture();
    window.speechSynthesis?.cancel();
    const job = { controller: new AbortController(), phase: "opening", send };
    capture = job;
    panel.hidden = false;
    control.setAttribute("aria-expanded", "true");
    cancel.setAttribute("aria-label", "Cancelar dictado");
    cancel.title = "Cancelar dictado";
    state("Abriendo el micrófono…", "opening");
    cancel.focus({ preventScroll: true });
    try {
      const audio = job.audio = new AudioContext({ sampleRate: 16000 });
      if (audio.sampleRate < 8000 || audio.sampleRate > 48000) throw new Error("Frecuencia incompatible");
      await Promise.all([audio.resume(), audio.audioWorklet.addModule(new URL("./assistant-pcm-worklet.js", import.meta.url)),
        navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false }).then(stream => {
          if (capture === job) job.stream = stream;
          else stream.getTracks().forEach(track => track.stop());
        })]);
      if (capture !== job) return;
      if (document.hidden) { reset(); return; }
      const node = job.node = new AudioWorkletNode(audio, "assistant-pcm-capture", {
        channelCount: 1, channelCountMode: "explicit", processorOptions: { seconds: maxSeconds },
      });
      node.port.onmessage = event => received(job, event.data, audio.sampleRate);
      node.onprocessorerror = () => {
        if (capture === job) reset("No se pudo grabar el audio.", true);
      };
      const source = job.source = audio.createMediaStreamSource(job.stream);
      const analyser = job.analyser = audio.createAnalyser();
      analyser.fftSize = 1024;
      const samples = new Float32Array(analyser.fftSize);
      source.connect(analyser).connect(node).connect(audio.destination);
      job.phase = "recording";
      onState("escuchando");
      state("Grabando", "recording", { timed: true, canSend: true });
      clock.textContent = "0:00";
      curve.setAttribute("d", "M0,18L240,18");
      const since = performance.now();
      job.timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let shape = "";
        for (let x = 0; x <= 240; x += 4) {
          const index = Math.floor(x * (samples.length - 1) / 240);
          const y = Math.max(2, Math.min(34, 18 - 36 * samples[index]));
          shape += (x ? "L" : "M") + x + "," + y.toFixed(2);
        }
        curve.setAttribute("d", shape);
        const elapsed = Math.min(maxSeconds, Math.floor((performance.now() - since) / 1000));
        if (clock.textContent !== "0:" + String(elapsed).padStart(2, "0")) {
          clock.textContent = "0:" + String(elapsed).padStart(2, "0");
        }
      }, 50);
    } catch {
      if (capture === job) reset("No se pudo abrir el micrófono. Revisa el permiso del navegador.", true);
    }
  }

  return { control, panel, supported, get active() { return Boolean(capture); }, close: () => reset() };
}


export function mountAssistantPlayback(notice, onState = () => {}, restoreFocus = () => {}) {
  const audio = new Audio();
  let job;
  const controls = element("div", "ra-ai-playback");
  controls.hidden = true;
  const state = element("span");
  state.setAttribute("role", "status");
  const preference = element("label", "ra-ai-auto-reading");
  const auto = element("input");
  auto.type = "checkbox";
  preference.append(auto, document.createTextNode("Lectura automática"));
  const stop = button("Detener lectura", "ra-ai-icon-button", () => { clear(); restoreFocus(); }, "stop");
  controls.append(state, stop);

  const autoEnabled = () => auto.checked;
  function clear() {
    if (!job) return;
    const previous = job;
    job = null;
    previous.controller.abort();
    audio.pause();
    audio.removeAttribute("src");
    if (previous.url) {
      audio.load();
      URL.revokeObjectURL(previous.url);
    }
    state.textContent = "";
    controls.hidden = true;
    onState();
  }

  async function play(current) {
    try {
      await audio.play();
      if (job === current) {
        state.textContent = "Reproduciendo…";
        onState("reproduciendo");
      }
    } catch (error) {
      if (job !== current) return;
      if (error.name === "NotAllowedError") {
        onState();
        state.textContent = "Pulsa Escuchar respuesta para reproducir.";
      }
      else { clear(); notice("No se pudo reproducir el audio local."); }
    }
  }

  async function listen(id, load) {
    if (job?.id === id) {
      if (job.url) await play(job);
      return;
    }
    clear();
    const current = { id, controller: new AbortController() };
    job = current;
    controls.hidden = false;
    state.textContent = "Preparando audio…";
    onState("preparando_audio");
    try {
      const wav = await load(AbortSignal.any([current.controller.signal, AbortSignal.timeout(22000)]));
      if (job !== current) return;
      if (wav.type !== "audio/wav" || !wav.size || wav.size > 2_000_000) throw new Error("Audio inválido");
      current.url = URL.createObjectURL(wav);
      audio.src = current.url;
      await play(current);
    } catch (error) {
      if (job !== current) return;
      clear();
      notice(error.status ? error.message : "No se pudo preparar el audio local.");
    }
  }

  audio.addEventListener("ended", () => { if (audio.ended) clear(); });
  return { controls, preference, listen, autoEnabled, stop: clear, reset() { clear(); auto.checked = false; } };
}

let reading;

function localSpanishVoice(speech) {
  return speech?.getVoices?.().find(voice => voice.localService === true && /^es(?:[-_]|$)/i.test(voice.lang));
}

export function localSpeechAvailable(speech = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance) {
  return Boolean(typeof Utterance === "function" && localSpanishVoice(speech));
}

export function stopLocalSpeech() {
  const current = reading;
  reading = null;
  current?.speech.cancel();
}

export function speakLocal(text, speech = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance) {
  const voice = localSpanishVoice(speech);
  if (!voice || typeof Utterance !== "function" || typeof text !== "string") return false;
  const spoken = text.replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)/g, " ").replace(/\x60[^\x60\n]*\x60/g, " ")
    .replace(/!?\[([^\]\n]+)\]\([^\s)]+\)/g, "$1").replace(/(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/<[^>]+>|(?:^|\s)[#>*_-]+(?=\s)|[*_~]/g, " ").replace(/\s+/g, " ").trim().slice(0, 700);
  if (!spoken) return false;
  try {
    stopLocalSpeech();
    const utterance = new Utterance(spoken);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onend = utterance.onerror = () => { if (reading?.utterance === utterance) reading = null; };
    reading = { utterance, speech };
    speech.speak(utterance);
    return true;
  } catch {
    reading = null;
    return false;
  }
}
