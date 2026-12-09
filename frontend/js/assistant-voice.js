import { button, element } from "./assistant-render.js";

const syntheticText = "Muéstrame los datos pendientes de la campaña ficticia.";
const maxSeconds = 20;

export function mountAssistantVoice(input, notice) {
  let capture;
  let timer;
  let generation = 0;
  const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const control = button("Micrófono", "ra-ai-icon-button", null, "mic");
  control.setAttribute("aria-expanded", "false");
  const panel = element("div", "ra-ai-voice");
  panel.hidden = true;
  const state = element("p", "ra-ai-tutorial-meta", "Grabación temporal en este dispositivo. La transcripción del laboratorio usa una frase sintética.");
  const duration = element("output", "ra-ai-tutorial-meta", "0 s");
  const start = button("Iniciar grabación", "ra-ai-link", () => void record());
  const stop = button("Detener grabación", "ra-ai-link", () => release(false));
  const cancel = button("Cancelar grabación", "ra-ai-link", () => release(true));
  const fixture = button("Transcribir ejemplo sintético", "ra-ai-link", () => {
    if (capture) return;
    input.value = syntheticText;
    input.focus();
    notice("Transcripción simulada. Puedes editarla antes de enviar la consulta.");
  });
  start.disabled = !supported;
  stop.disabled = true;
  cancel.disabled = true;
  panel.append(state, duration, start, stop, cancel, fixture);
  control.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    control.setAttribute("aria-expanded", String(!panel.hidden));
    if (panel.hidden) release(true, false);
  });

  function release(discard, announce = true) {
    generation++;
    clearInterval(timer);
    if (capture) {
      if (capture.recorder.state !== "inactive") capture.recorder.stop();
      capture.stream.getTracks().forEach(track => track.stop());
      capture = null;
    }
    start.disabled = !supported;
    stop.disabled = true;
    cancel.disabled = true;
    fixture.disabled = false;
    if (discard) duration.textContent = "0 s";
    if (announce) notice(discard ? "Grabación cancelada." : "Grabación detenida y descartada. Puedes probar la transcripción sintética.");
  }

  async function record() {
    const id = ++generation;
    start.disabled = true;
    cancel.disabled = false;
    fixture.disabled = true;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (generation !== id || document.hidden || panel.hidden) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      capture = { recorder, stream };
      const since = performance.now();
      recorder.start();
      stop.disabled = false;
      duration.textContent = "0 s";
      timer = setInterval(() => {
        const seconds = Math.min(maxSeconds, Math.floor((performance.now() - since) / 1000));
        duration.textContent = seconds + " s";
        if (seconds === maxSeconds) release(false);
      }, 200);
    } catch {
      stream?.getTracks().forEach(track => track.stop());
      if (generation === id) { release(true, false); notice("El micrófono no está disponible en este navegador o sesión."); }
    }
  }

  return { control, panel, close() {
    release(true, false);
    panel.hidden = true;
    control.setAttribute("aria-expanded", "false");
    window.speechSynthesis?.cancel();
  } };
}

export function speakLocal(text) {
  const voice = window.speechSynthesis?.getVoices().find(item => item.localService && /^es\b/i.test(item.lang));
  if (!voice || typeof text !== "string" || !text) return false;
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 700));
  utterance.voice = voice;
  utterance.lang = voice.lang;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}
