import { bindHistory, clearHistory, maxTurns, restoreHistory, saveHistory } from "./assistant-history.js";
import { answerCard, button, element, environmentLabel, icon, robotIcon, safeDestination } from "./assistant-render.js";
import { actionCard, bannerControls, certificateBatchControls, workflowCard } from "./assistant-actions.js";
import { mountTourEngine } from "./assistant-tour.js";
import { mountAssistantVoice, mountAssistantPlayback, localSpeechAvailable, speakLocal, stopLocalSpeech } from "./assistant-voice.js";

const protectedScopes = new Set(["graduados", "admin"]);
const profileSections = new Set(["general", "skills", "languages", "experiences", "projects", "certificates", "review"]);
const socialIntents = new Set(["saludo", "identidad", "capacidades", "agradecimiento", "confirmacion_conversacional", "comentario", "despedida"]);
const scopeLabels = { publico: "Orientación pública", graduados: "Ayuda para graduados", admin: "Capacitación en Gestión" };
const publicPaths = {
  "/": "portada", "/portada": "portada", "/directorio": "directorio", "/index": "directorio",
  "/registro": "cuenta:registro", "/login": "login", "/recuperar-password": "cuenta:recuperacion",
  "/restablecer-password": "cuenta:restablecer", "/verificar-correo": "cuenta:verificar",
  "/posgrados": "posgrados", "/posgrado-detalle": "posgrados:detalle",
  "/perfil": "perfil", "/verificar-certificado": "verificacion",
};
const certificateSections = new Set(["dashboard", "templates", "editor", "import", "generate", "history", "media"]);
const assistantStudioSections = new Set(["resumen", "guia", "skill", "recorrido", "preferencias", "laboratorio", "aprendizaje", "agentes"]);
const registrationSections = new Set(["personal", "account", "review"]);
const letterSections = new Set(["sender", "target", "narrative", "skills"]);
const mailboxSections = new Set(["pulso", "opinion"]);
const programSections = new Set(["identity", "dates", "content", "media"]);

const cleanPath = value => value.replace(/\.html$/, "").replace(/\/$/, "") || "/";

function selectedSection(selector, prefix, sections) {
  const selected = document.querySelector(selector + ' [aria-selected="true"]');
  const section = selected?.id.startsWith(prefix) ? selected.id.slice(prefix.length) : null;
  return sections.has(section) && selected.getClientRects().length ? section : null;
}

function onSection(page, selector, prefix, sections) {
  const section = selectedSection(selector, prefix, sections);
  return section ? page + ":" + section : page;
}

function screen() {
  const path = cleanPath(location.pathname);
  const params = new URLSearchParams(location.search);
  if (path === "/admin") {
    const entity = params.get("entity") || "gestion";
    if (entity === "certificate-studio") return onSection("admin:certificate-studio", ".cs-tabs", "cs-tab-", certificateSections);
    if (entity === "posgrados") return onSection("admin:posgrados", "#posgradoStepperNav", "wizardTab-", programSections);
    if (entity === "assistant-studio") {
      const activeTab = document.querySelector('#assistantStudioSection .as-studio > .as-nav [aria-pressed="true"]');
      const section = activeTab?.dataset.section;
      return section && assistantStudioSections.has(section) && activeTab.getClientRects().length
        ? "admin:assistant-studio:" + section
        : "admin:assistant-studio";
    }
    return "admin:" + entity;
  }
  if (path === "/fichapersonal" || path === "/dashboard") {
    return onSection("graduado:ficha", "#dashboardStepperNav", "wizardTab-", profileSections);
  }
  if (path === "/cartas") return onSection("graduado:cartas", "#letterStepperNav", "wizardTab-", letterSections);
  if (path === "/registro") return onSection("publico:cuenta:registro", "#registroStepperNav", "wizardTab-", registrationSections);
  if (path === "/comunidad" || path.startsWith("/comunidad/")) {
    const tab = params.get("tab") ?? document.querySelector('.community-tab-btn[aria-selected="true"]')?.dataset.tab;
    if (tab === "gestion") return "admin:comunidad";
    if (tab === "radiografia") return "publico:radiografia";
    if (tab === "ayuda") return "publico:comunidad:ayuda";
    if (tab === "buzon") return onSection("publico:comunidad:buzon", "#buzonWizardNav", "wizardTab-", mailboxSections);
    return "publico:comunidad";
  }
  if (path.startsWith("/perfil/")) return "publico:perfil";
  if (path.startsWith("/posgrados/")) return "publico:posgrados:detalle";
  return publicPaths[path] ? "publico:" + publicPaths[path] : null;
}

function pagePosition(page = screen()) {
  return page && [location.pathname, location.search, page].join("\n");
}

function activeProfileSection(scope) {
  return scope === "graduados" ? selectedSection("#dashboardStepperNav", "wizardTab-", profileSections) : undefined;
}

function buildView() {
  const css = element("link");
  css.rel = "stylesheet";
  css.href = "/css/assistant.css";
  document.head.append(css);
  const root = element("aside", "ra-ai");
  root.hidden = true;
  const launcher = button("Abrir Red Alumni AI", "ra-ai-launcher");
  launcher.setAttribute("aria-label", "Abrir Red Alumni AI");
  launcher.title = "Abrir Red Alumni AI";
  launcher.setAttribute("aria-controls", "ra-ai-panel");
  launcher.setAttribute("aria-expanded", "false");
  launcher.replaceChildren(robotIcon());

  const panel = element("section", "ra-ai-panel");
  panel.id = "ra-ai-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "ra-ai-title");
  panel.setAttribute("aria-describedby", "ra-ai-environment");
  const header = element("header", "ra-ai-header");
  const mark = element("span", "ra-ai-mark");
  mark.append(robotIcon());
  const heading = element("div", "ra-ai-heading");
  const title = element("h2", "", "Red Alumni AI");
  title.id = "ra-ai-title";
  const scope = element("p", "ra-ai-scope");
  heading.append(title, scope);
  const tools = element("div", "ra-ai-tools");
  const settings = element("details", "ra-ai-settings");
  const settingsToggle = element("summary", "ra-ai-icon-button");
  settingsToggle.setAttribute("aria-label", "Configuración de Farol");
  settingsToggle.title = "Configuración";
  settingsToggle.append(icon("settings"));
  const options = element("div", "ra-ai-settings-menu");
  settings.append(settingsToggle, options);
  const expand = button("Ampliar conversación", "ra-ai-icon-button", null, "expand");
  const minimize = button("Minimizar conversación", "ra-ai-icon-button", null, "minimize");
  const close = button("Cerrar conversación", "ra-ai-icon-button", null, "close");
  tools.append(settings, minimize, expand, close);
  header.append(mark, heading, tools);

  const environment = element("p", "ra-ai-environment");
  environment.id = "ra-ai-environment";
  const transcript = element("div", "ra-ai-transcript");
  transcript.tabIndex = 0;
  transcript.setAttribute("aria-label", "Mensajes de la conversación");
  const welcome = element("div", "ra-ai-welcome");
  const welcomeTitle = element("h3");
  const welcomeText = element("p");
  welcome.append(welcomeTitle, welcomeText);
  const suggestions = element("div", "ra-ai-suggestions");
  suggestions.setAttribute("aria-label", "Preguntas sugeridas");
  const messages = element("div", "ra-ai-messages");
  transcript.append(welcome, suggestions, messages);
  const live = element("p", "ra-ai-status");
  live.setAttribute("role", "status");
  live.setAttribute("aria-atomic", "true");
  const retry = button("Reintentar consulta", "ra-ai-quiet");
  retry.hidden = true;
  const state = element("div", "ra-ai-state");
  state.append(live, retry);

  const footer = element("footer", "ra-ai-footer");
  const form = element("form", "ra-ai-form");
  const input = element("textarea", "ra-ai-input");
  input.id = "ra-ai-query";
  input.rows = 1;
  input.maxLength = 450;
  input.placeholder = "Escribe tu pregunta…";
  input.setAttribute("aria-label", "Pregunta para Red Alumni AI");
  const send = button("Enviar consulta", "ra-ai-send", null, "send");
  send.type = "submit";
  const cancel = button("Cancelar consulta", "ra-ai-send", null, "stop");
  cancel.hidden = true;
  form.append(input, send, cancel);
  const notes = element("div", "ra-ai-notes");
  const clear = button("Limpiar conversación", "ra-ai-quiet ra-ai-clear-btn");
  const tasks = button("Tareas", "ra-ai-quiet");
  tasks.hidden = true;
  const taskList = element("div", "ra-ai-task-list");
  taskList.hidden = true;
  const note = element("span", "", "Usa guías del laboratorio. Evita incluir datos personales.");
  const footerActions = element("div", "ra-ai-notes-actions");
  footerActions.append(tasks, clear);
  notes.append(note, footerActions);
  footer.append(state, form, notes, taskList);
  panel.append(header, environment, transcript, footer);
  root.append(panel, launcher);
  document.body.append(root);
  return { root, launcher, panel, scope, settings, settingsToggle, options, minimize, expand, close, environment, transcript,
    welcome, welcomeTitle, welcomeText, suggestions, messages, live, retry, form, input, send, cancel, clear, tasks,
    taskList, note, title };
}

function welcomeCopy(scope) {
  if (scope === "admin") return "Te acompaño paso a paso con los procedimientos de esta pantalla.";
  if (scope === "graduados") return "Te ayudo a usar tu ficha y las herramientas de la comunidad.";
  return "Te ayudo a encontrar un trámite, una sección o una guía de Red Alumni.";
}

function observeImmersion(root, onChange) {
  let frame;
  let frameObserver;
  const update = () => {
    const current = document.querySelector("iframe.banner-studio-frame");
    if (current !== frame) {
      frame?.removeEventListener("load", observeFrame);
      frame = current;
      frame?.addEventListener("load", observeFrame);
      observeFrame();
    }
    let bannerExpanded = false;
    let bannerEditor = false;
    try {
      const url = frame && new URL(frame.src, location.href);
      if (url?.origin === location.origin && url.pathname === "/banner-studio/studio.html") {
        bannerExpanded = Boolean(frame.contentDocument?.querySelector(".visual-editor-card.is-fullscreen, .admin-modal-overlay.is-open, dialog[open]"));
        bannerEditor = Boolean(frame.contentDocument?.querySelector("#panel-wizard:not([hidden]) #step-panel-5:not([hidden])"));
      }
    } catch { /* El documento del iframe puede haber cambiado de origen. */ }
    const editor = bannerEditor || Boolean(document.querySelector("#certificateStudioSection:not([hidden]) #cs-panel-editor:not([hidden])"));
    const enteredEditor = editor && !root.classList.contains("ra-ai-editor");
    root.classList.toggle("ra-ai-editor", editor);
    const suspended = Boolean(document.fullscreenElement || bannerExpanded || document.querySelector(
      "#certificateStudioSection.cs-studio-expanded, #editDialog:not([hidden]), #printModal:not(.hidden), #cvPreviewModal:not([hidden]), " +
      "#topbarNav.is-open, .admin-navigation.is-open, .notif-dropdown:not([hidden]), dialog[open], .modal-overlay.active, " +
      "#creditsModal, #termsModal"
    ));
    root.classList.toggle("ra-ai-suspended", suspended);
    onChange(enteredEditor);
  };
  const observeFrame = () => {
    frameObserver?.disconnect();
    try {
      const url = frame && new URL(frame.src, location.href);
      const body = url?.origin === location.origin && url.pathname === "/banner-studio/studio.html"
        ? frame.contentDocument?.body : null;
      if (body) {
        frameObserver = new MutationObserver(update);
        frameObserver.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open", "hidden"] });
      }
    } catch { /* Solo se observa la vista local del editor. */ }
  };
  const observer = new MutationObserver(records => {
    if (records.some(record => !root.contains(record.target))) update();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open", "hidden"] });
  document.addEventListener("fullscreenchange", update);
  update();
}

export async function mountAssistant(client) {
  const initialPage = screen();
  if (!initialPage || !client) return;
  let view;
  let context;
  let turns = [];
  let opened = false;
  let expanded = false;
  let pending;
  let failed;
  let refreshing;
  let displayedPage;
  let refreshingPage;
  let expiryTimer;
  let unsaved = false;
  let panelAnimation;
  let moduleHelp;
  let activeTask;
  let activeBanner;
  let activeCertificate;
  let skillContinuation;
  let voice;
  let retryTransient = false;
  let playback;
  const activity = { request: null, capture: null, playback: null };
  const tours = mountTourEngine(client, {
    onOpen() {
      if (!view) return;
      toggle(false, false);
      view.root.classList.add("ra-ai-tour-running");
    },
    onClose() { view?.root.classList.remove("ra-ai-tour-running"); },
  });

  const notice = (text, quiet = false) => {
    if (!view) return;
    view.live.classList.toggle("ra-ai-announcement", quiet);
    view.live.textContent = text;
  };
  function setActivity(source, state = null) {
    activity[source] = state;
    view.root.dataset.activity = activity.capture ?? activity.playback ?? activity.request ?? "disponible";
  }
  function showWorkflowStatus(workflow, action) {
    const status = workflow?.status;
    if (status === "cancelado") {
      setActivity("request", "cancelado");
      notice("Operaciones pendientes canceladas.");
    } else if (status === "fallido") {
      setActivity("request", "error");
      notice("No se pudo completar el flujo.");
    } else if (status === "parcialmente_completado" || workflow?.failed_steps?.length) {
      setActivity("request", "parcial");
      notice("Algunos pasos quedaron sin completar. Revisa los resultados disponibles.");
    } else if (status === "esperando_confirmacion" || action?.confirmation) {
      setActivity("request", "aprobacion");
      notice("Revisa las propuestas pendientes antes de confirmar.");
    } else {
      setActivity("request");
      notice("Respuesta disponible.", true);
    }
  }
  const scrollToEnd = () => { view.transcript.scrollTop = view.transcript.scrollHeight; };
  function setSkillInput(token) {
    skillContinuation = token;
    if (!view) return;
    view.input.value = "";
    view.input.maxLength = token ? 6144 : 450;
    view.input.rows = token ? 3 : 1;
    view.input.placeholder = token ? 'Pega un objeto JSON, por ejemplo {"campo": "valor"}' : "Escribe tu pregunta…";
    view.input.setAttribute("aria-label", token ? "Datos JSON de la habilidad" : "Pregunta para " + (context?.farol ?? "Red Alumni AI"));
    if (voice) voice.control.hidden = Boolean(token || !context?.vozLocal);
  }
  const resetConversation = () => {
    voice?.close();
    playback?.stop();
    stopLocalSpeech();
    pending?.controller.abort();
    pending = null;
    failed = null;
    activeTask = null;
    activeBanner = null;
    activeCertificate = null;
    setSkillInput(null);
    if (view) {
      setBusy(false);
      setActivity("request");
      notice("");
    }
  };
  const clear = () => {
    resetConversation();
    turns = [];
  };
  const clearSession = () => {
    playback?.reset();
    moduleHelp?.remove();
    tours.clear();
    bindHistory(null);
    clear();
    context = null;
    if (view) {
      toggle(false, false);
      view.root.hidden = true;
      view.messages.replaceChildren();
      view.taskList.replaceChildren();
      view.taskList.hidden = true;
      view.input.value = "";
    }
  };

  function syncVisualViewport() {
    if (!view) return;
    const viewport = window.visualViewport;
    if (!opened || !viewport || viewport.scale !== 1) {
      view.root.style.removeProperty("--ai-visible-height");
      view.root.style.removeProperty("--ai-keyboard-inset");
      return;
    }
    view.root.style.setProperty("--ai-visible-height", `${viewport.height}px`);
    view.root.style.setProperty("--ai-keyboard-inset", `${Math.max(0, innerHeight - viewport.height - viewport.offsetTop)}px`);
  }

  function toggle(open, focus = true) {
    opened = open;
    syncVisualViewport();
    view.launcher.setAttribute("aria-expanded", String(open));
    panelAnimation?.cancel();
    if (open) {
      window.dispatchEvent(new CustomEvent("alumni:dock-open", { detail: { source: "farol" } }));
      view.panel.hidden = false;
      view.launcher.hidden = true;
      if (focus) view.input.focus({ preventScroll: true });
      if (context?.entorno === "integrado") view.transcript.scrollTop = 0;
      else scrollToEnd();
      return;
    }
    voice?.close();
    playback?.stop();
    stopLocalSpeech();
    view.settings.open = false;
    const hidePanel = () => {
      view.panel.hidden = true;
      view.launcher.hidden = false;
      if (focus) view.launcher.focus({ preventScroll: true });
    };
    if (focus && !matchMedia("(prefers-reduced-motion: reduce)").matches && !view.panel.hidden) {
      panelAnimation = view.panel.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(6px)" }], 140);
      panelAnimation.onfinish = hidePanel;
    } else hidePanel();
  }

  function setBusy(busy) {
    view.send.hidden = busy;
    view.cancel.hidden = !busy;
    view.retry.hidden = !failed;
    view.live.classList.toggle("is-busy", busy);
    if (voice) voice.control.disabled = busy || !voice.supported;
  }

  function renderContext() {
    view.tasks.hidden = !(context.acciones && context.ambito === "admin");
    if (voice) voice.control.hidden = Boolean(skillContinuation || !context.vozLocal);
    if (playback) playback.preference.hidden = !context.lecturaLocal;
    view.environment.textContent = environmentLabel(context);
    view.environment.classList.toggle("ra-ai-environment--lab", context.entorno === "laboratorio");
    view.note.textContent = "Evita incluir datos personales.";
    const farol = context.farol;
    view.root.classList.toggle("ra-ai-farol", Boolean(farol));
    const launchLabel = "Abrir " + (farol ?? "Red Alumni AI");
    view.launcher.setAttribute("aria-label", launchLabel);
    view.launcher.title = launchLabel;
    if (!skillContinuation) view.input.setAttribute("aria-label", "Pregunta para " + (farol ?? "Red Alumni AI"));
    view.title.textContent = farol ?? context.presentacion?.nombre ?? "Red Alumni AI";
    view.scope.textContent = context.titulo;
    view.welcomeTitle.textContent = context.modulo === "portada"
      ? (farol ? "¿Qué quieres hacer hoy?" : context.presentacion?.bienvenida ?? "¿En qué puedo ayudarte?") : context.titulo;
    view.welcomeText.textContent = context.resumenPantalla ?? welcomeCopy(context.ambito);
    view.suggestions.replaceChildren(...context.sugerencias.map(value =>
      button(value, "ra-ai-suggestion", () => void ask(value, value))));
    const quickLink = context.accesoPantalla;
    if (quickLink && safeDestination(context, quickLink.ruta, quickLink.id)) {
      view.suggestions.append(button(quickLink.titulo, "ra-ai-suggestion", () => void navigate(quickLink.ruta, quickLink.id)));
    }
    const matches = (context.recorridos ?? []).filter(item => cleanPath(new URL(item.route, location.origin).pathname) === cleanPath(location.pathname)
        && new URL(item.route, location.origin).search === location.search);
    for (const item of matches) {
      view.suggestions.append(button("Guía interactiva · " + item.title, "ra-ai-suggestion", () => void tours.start(item.id)));
    }
    moduleHelp?.remove();
    const heading = document.querySelector("main h1");
    if (heading && matches.length) {
      moduleHelp = element("div", "ra-tour-help");
      for (const item of matches) moduleHelp.append(button("Guía · " + item.title, "btn btn-secondary", () => void tours.start(item.id)));
      heading.after(moduleHelp);
    }
  }

  async function navigate(route, id) {
    const existing = context;
    if (!existing || !safeDestination(existing, route, id)) return;
    if (protectedScopes.has(existing.ambito) || existing.accesoPantalla?.id === id) {
      const fresh = await refresh(true);
      if (!fresh || fresh.identidad !== existing.identidad || fresh.ambito !== existing.ambito || !safeDestination(fresh, route, id)) return;
    }
    const target = new URL(route, location.origin);
    if (cleanPath(target.pathname) === cleanPath(location.pathname) && target.search === location.search) {
      toggle(false);
      return;
    }
    const frame = existing.modulo === "banners" ? document.querySelector("iframe.banner-studio-frame") : null;
    if (frame?.contentDocument && new URL(frame.src, location.href).origin === location.origin
        && frame.contentWindow?.studioCanLeave?.() === false) return;
    if (unsaved && !window.confirm("Si tienes cambios sin guardar, quédate para guardarlos. ¿Abrir el destino?")) return;
    location.assign(route);
  }

  const actions = {
    hasLocalVoice: localSpeechAvailable,
    stopSpeech: stopLocalSpeech,
    listen(turn) {
      if (voice?.active) notice("Termina el dictado antes de escuchar.");
      else void listenToAnswer(turn);
    },
    speak(text) {
      if (voice?.active) return notice("Termina el dictado antes de escuchar.");
      if (!speakLocal(text)) notice("Este dispositivo no tiene una voz local en español disponible.");
    },
    async updateBanner(fields, file, status, control) {
      const identity = context?.identidad;
      if (!identity || pending || fields.id !== activeBanner) return;
      if (file?.size > 3 * 1024 * 1024) {
        status.textContent = "La imagen supera los 3 MB permitidos.";
        return;
      }
      control.disabled = true;
      try {
        if (file) await client.attachBanner(identity, fields.id, file, AbortSignal.timeout(8000));
        if (context?.identidad === identity) await ask("Revisar banner", null, null, fields);
      } catch (error) {
        status.textContent = error.status ? error.message : "No se pudo validar la imagen.";
      } finally {
        control.disabled = false;
      }
    },
    cancelBanner(id) {
      return ask("Cancelar banner", null, null, { id, cancel: true });
    },
    selectCertificateTemplate(id, templateId) {
      return ask("Elegir plantilla", null, null, null, { id, templateId });
    },
    cancelCertificateBatch(id) {
      return ask("Cancelar lote", null, null, null, { id, cancel: true });
    },
    async attachCertificateCsv(id, file) {
      const existing = context;
      if (pending || activeCertificate !== id || !existing?.identidad) return;
      if (!/\.csv$/i.test(file.name) || !file.size || file.size > 512 * 1024) {
        throw new Error("Elige un CSV de hasta 512 KB.");
      }
      const answer = await client.certificateBatch(existing.identidad, id, "archivo", file.slice(0, file.size, "text/csv"), AbortSignal.timeout(9000));
      if (context !== existing || activeCertificate !== id) return;
      const turn = { question: "Revisar CSV de participantes", answer };
      turns = [...turns.filter(item => item.answer?.certificados?.id !== id), turn].slice(-maxTurns);
      renderMessages(true);
      view.messages.querySelector("[data-certificate-confirm]")?.focus({ preventScroll: true });
    },
    async openCertificateImport(id, version) {
      const existing = context;
      if (pending || activeCertificate !== id || !existing?.identidad) return;
      if (document.querySelector("#certificateStudioSection #cs-panel-editor:not([hidden])")
          && !window.confirm("Si tienes cambios en el editor, guárdalos antes de abrir el importador. ¿Continuar?")) return;
      const { ticket } = await client.certificateBatch(existing.identidad, id, "confirmar", { version }, AbortSignal.timeout(9000));
      if (context !== existing || activeCertificate !== id || !/^[a-f0-9-]{36}$/i.test(ticket)) return;
      toggle(false, false);
      activeCertificate = null;
      location.assign("/admin?entity=certificate-studio#farol-csv=" + encodeURIComponent(ticket));
    },
    skillInput(token) {
      if (pending) return;
      setSkillInput(token);
      view.input.focus();
    },
    cancelSkill(token) {
      void ask("Cancelar habilidad", null, { continuacion: token });
    },
    async downloadSkill(file) {
      const existing = context;
      if (existing?.ambito !== "admin" || !existing.identidad || !/^[a-f0-9-]{36}$/i.test(file.downloadId)
          || !/^farol\.(?:pdf|csv|docx|xlsx|pptx)$/.test(file.filename)) return;
      try {
        const blob = await client.skillFile(existing.identidad, file.downloadId, AbortSignal.timeout(8000));
        if (context?.identidad !== existing.identidad) return;
        if (blob.size !== file.bytes || blob.type.split(";")[0] !== file.mimeType) throw new Error();
        const link = element("a");
        link.href = URL.createObjectURL(blob);
        link.download = file.filename;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
        notice("Archivo descargado.");
      } catch { notice("El archivo ya no está disponible para esta sesión."); }
    },
    navigate,
    tour: id => void tours.start(id),
    async openDraft(id) {
      if (!/^farol-ai-[a-f0-9-]{36}$/.test(id)) return;
      const existing = context;
      const fresh = await refresh(true);
      if (!fresh || fresh.identidad !== existing?.identidad || fresh.ambito !== "admin" || !fresh.acciones) return;
      const frame = document.querySelector("iframe.banner-studio-frame");
      if (frame?.contentWindow?.studioCanLeave?.() === false) return;
      if (unsaved && !window.confirm("Hay cambios sin guardar. ¿Abrir el borrador?")) return;
      location.assign("/admin.html?entity=banners&draft=" + encodeURIComponent(id));
    },
    async openCertificate(id) {
      const existing = context;
      if (existing?.ambito !== "admin" || !/^[a-f0-9-]{36}$/i.test(id)) return;
      const fresh = await refresh(true);
      if (fresh?.identidad !== existing.identidad || !fresh?.acciones) return;
      if (unsaved && !window.confirm("Hay cambios sin guardar. ¿Abrir la plantilla?")) return;
      location.assign("/admin?entity=certificate-studio&templateDraft=" + encodeURIComponent(id));
    },
    async openInstitutional(id) {
      const existing = context;
      if (existing?.ambito !== "admin" || !/^[a-f0-9-]{36}$/i.test(id)) return;
      const fresh = await refresh(true);
      if (fresh?.identidad !== existing.identidad || !fresh?.acciones) return;
      if (unsaved && !window.confirm("Hay cambios sin guardar. ¿Abrir el borrador institucional?")) return;
      location.assign("/admin?entity=assistant-studio&agentView=flujos&proposal=" + encodeURIComponent(id));
    },
    async openVisual(target) {
      const existing = context;
      const entity = target === "banner" ? "banners" : target === "certificate" ? "certificate-studio" : null;
      if (!entity || existing?.ambito !== "admin") return;
      const fresh = await refresh(true);
      if (fresh?.identidad !== existing.identidad || !fresh.acciones) return;
      if (unsaved && !window.confirm("Hay cambios sin guardar. ¿Abrir el Studio?")) return;
      location.assign("/admin?entity=" + entity);
    },
    async refreshWorkflow(turn, cancel = false, redraw = true) {
      const identity = context?.identidad;
      if (!identity || !turn.answer?.workflow || turn.workflowBusy) return;
      turn.workflowBusy = true;
      try {
        const current = await client.workflow(identity, turn.answer.workflow.id, cancel, AbortSignal.timeout(8000));
        if (context?.identidad === identity) {
          turn.workflowState = current;
          if (activeTask?.id === current.id) activeTask = current.closed ? null : current;
          if (context.farol && !pending && (cancel || activeTask?.id === current.id)) showWorkflowStatus(current);
          if (redraw) renderMessages();
        }
      } catch {
        if (context?.identidad === identity) notice("No se pudo actualizar el estado del flujo.");
      } finally { turn.workflowBusy = false; }
    },
    async reviseTask(turn, command, step) {
      const identity = context?.identidad;
      const current = turn.workflowState ?? turn.answer.workflow;
      if (!identity || !current.revision || turn.workflowBusy) return;
      turn.workflowBusy = true;
      try {
        const updated = await client.reviseTask(identity, current.id, { command, revision: current.revision, ...(step ? { step } : {}) }, AbortSignal.timeout(8000));
        if (context?.identidad !== identity) return;
        turn.workflowState = updated;
        activeTask = updated;
        renderMessages();
      } catch (error) { if (context?.identidad === identity) notice(error.message); }
      finally { turn.workflowBusy = false; }
    },
    async openSection(section) {
      const existing = context;
      if (existing?.ambito !== "graduados" || !["resumen", "tecnologias", "experiencia", "formacion", "cv"].includes(section)) return;
      const fresh = await refresh(true);
      if (fresh?.identidad !== existing.identidad || !fresh?.acciones) return;
      if (unsaved && !window.confirm("Hay cambios sin guardar. ¿Abrir Mi ficha?")) return;
      location.assign("/fichapersonal?assistantSection=" + encodeURIComponent(section));
    },
    async replan(turn, tool, args, status, control) {
      const identity = context?.identidad;
      if (!identity || turn.settling) return;
      const old = turn.answer.accion.confirmation?.id;
      control.disabled = true;
      turn.settling = true;
      status.textContent = "Validando propuesta…";
      try {
        const next = await client.planAction(identity, { tool, args }, AbortSignal.timeout(8500));
        if (!next.confirmation) throw new Error("La propuesta no requiere cambios.");
        if (old) await client.settle(identity, { id: old, decision: "cancel" }, AbortSignal.timeout(5000));
        if (context?.identidad !== identity) return;
        turn.answer.accion = next;
        turn.actionResult = null;
        renderMessages();
      } catch (error) {
        status.textContent = error.details?.action ? error.message : "No se pudo actualizar la propuesta.";
      } finally {
        turn.settling = false;
        control.disabled = false;
      }
    },
    async prepareImport(turn, id, file, status, control) {
      const identity = context?.identidad;
      if (!identity || file.size > 45000) {
        status.textContent = "Selecciona un CSV o XLSX de hasta 45 KB para el ensayo.";
        return;
      }
      control.disabled = true;
      status.textContent = "Validando participantes localmente…";
      try {
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const proposal = await client.planAction(identity, { tool: "certificate.preview_batch",
          args: { id, file: { fileName: file.name, base64 } } }, AbortSignal.timeout(8500));
        if (context?.identidad !== identity) return;
        turn.imported = proposal.result;
        renderMessages();
      } catch (error) {
        status.textContent = error.details?.action ? error.message : "No se pudo preparar la importación.";
      } finally { control.disabled = false; }
    },
    async settle(turn, decision, status, row) {
      if (turn.settling || !turn.answer?.accion?.confirmation || !context?.identidad) return;
      const identity = context.identidad;
      turn.settling = true;
      turn.actionRetry = null;
      for (const control of row.querySelectorAll("button")) control.disabled = true;
      status.textContent = decision === "cancel" ? "Cancelando…" : "Ejecutando y verificando el guardado…";
      status.dataset.activity = decision === "confirm" ? "ejecutando" : "cancelando";
      try {
        turn.actionResult = await client.settle(identity, { id: turn.answer.accion.confirmation.id, decision },
          AbortSignal.timeout(8500));
        if (turn.answer.banner && ["cancelled", "completed"].includes(turn.actionResult.status)) activeBanner = null;
        if (context?.identidad === identity && turn.actionResult.status === "completed" && decision === "confirm") {
          notice("Guardado verificado en Farol.");
          if (typeof window.showToast === "function") window.showToast("Guardado verificado en Farol.", "success");
        }
        if (context?.identidad === identity && turn.workflowParent) await actions.refreshWorkflow(turn.workflowParent, false, false);
      } catch (error) {
        turn.actionResult = { status: "failed" };
        if (!error.status || error.status >= 500 || error.status === 429) turn.actionRetry = decision;
      } finally {
        turn.settling = false;
        delete status.dataset.activity;
        if (context?.farol && context.identidad === identity && !pending && !turn.workflowParent) {
          const result = turn.actionResult?.status;
          setActivity("request", result === "cancelled" ? "cancelado" : result === "failed" ? "error" : null);
          if (result === "cancelled") notice("Propuesta cancelada.");
          if (result === "failed") notice("No se pudo verificar el resultado.");
        }
        if (context?.identidad === identity) renderMessages();
      }
    },
    async copy(answer, steps) {
      const content = [answer.texto, answer.aclaracion, ...steps.map((step, index) => `${index + 1}. ${step.texto}`)]
        .filter(Boolean).join("\n\n");
      try {
        await navigator.clipboard.writeText(content);
        notice("Respuesta copiada.");
      } catch { notice("Selecciona el texto de la respuesta para copiarlo."); }
    },
    async rate(turn, rating, controls) {
      const existing = context;
      for (const item of controls.querySelectorAll("button")) item.disabled = true;
      try {
        await client.rate(existing.ambito, existing.identidad, { ticket: turn.answer.feedbackTicket, valoracion: rating },
          AbortSignal.timeout(9000));
        if (existing.identidad !== context?.identidad || existing.ambito !== context?.ambito) return;
        turn.rating = rating;
        controls.querySelectorAll("button").forEach((item, index) => { if (index) item.remove(); });
        controls.append(element("span", "ra-ai-rating", "Valoración enviada"));
        notice("Gracias por tu valoración.");
      } catch (error) {
        if ([401, 403, 409].includes(error.status)) {
          clearSession();
          void refresh(true);
        } else notice("La valoración no se pudo enviar. Inténtalo de nuevo.");
      } finally {
        for (const item of controls.querySelectorAll("button")) item.disabled = false;
      }
    },
  };

  function listenToAnswer(turn) {
    if (!context?.lecturaLocal || !turn.answer?.vozId || !opened || document.hidden || voice?.active) return;
    const { ambito, identidad } = context;
    return playback.listen(turn.answer.vozId, signal => client.listen(ambito, identidad, turn.answer.vozId, signal));
  }

  function renderMessages(forceScroll = false) {
    const log = view.transcript;
    const previous = log.scrollTop;
    const nearBottom = log.scrollHeight - previous - log.clientHeight < 88;
    const fragment = document.createDocumentFragment();
    view.welcome.hidden = view.suggestions.hidden = Boolean(context.entorno !== "integrado" && context.farol && turns.length);
    for (const turn of turns) {
      fragment.append(element("p", "ra-ai-user", turn.question));
      if (turn.answer?.workflow) fragment.append(workflowCard(turn.answer.workflow, context, turn, actions));
      else if (turn.workflowPreview && !turn.answer) {
        fragment.append(workflowCard(turn.workflowPreview, context, turn, actions, true));
      } else if (turn.answer?.accion) fragment.append(actionCard(turn.answer.accion, context, turn, actions));
      else if (turn.answer) fragment.append(answerCard(turn.answer, context, turn, actions));
      if (turn.answer?.banner && turn.answer.banner.id === activeBanner) {
        const controls = bannerControls(turn, actions);
        if (controls) fragment.append(controls);
      }
      if (turn.answer?.certificados?.id === activeCertificate && activeCertificate) {
        fragment.append(certificateBatchControls(turn.answer.certificados, actions));
      }
      if (turn.registration) {
        const field = document.getElementById(turn.registration);
        if (field && !field.closest("[hidden]")) {
          fragment.append(button("Ir al formulario", "ra-ai-link", () => {
            toggle(false, false);
            field.focus();
          }));
        }
      }
    }
    view.messages.replaceChildren(fragment);
    if (forceScroll || nearBottom) scrollToEnd();
    else log.scrollTop = previous;
  }

  async function followProgress(job, identity, id, signal) {
    let last = 0;
    let workflow;
    const current = () => pending === job && !job.turn.answer && context === identity && !signal.aborted;
    const labels = {
      documentacion: { consultando: "Consultando documentación…", recuperada: "Evidencia documental recuperada.",
        sin_evidencia: "No se encontró evidencia documental suficiente." },
      plan: { ejecutando: "Preparando los pasos del flujo…" },
      revision: { ejecutando: "Revisando resultados…", parcial: "La revisión encontró resultados parciales.",
        cancelado: "Revisión cancelada.", verificado: "Resultados revisados." },
    };
    while (current()) {
      try {
        const trace = await client.progress(identity.ambito, identity.identidad, id,
          AbortSignal.any([signal, AbortSignal.timeout(1600)]));
        if (!current()) return;
        for (const event of trace.events) {
          if (event.sequence <= last) continue;
          last = event.sequence;
          const label = labels[event.type]?.[event.state];
          if (typeof label === "string") notice(label);
          if (event.workflow) workflow = event.workflow;
        }
        if (workflow) {
          const snapshot = await client.workflow(identity.identidad, workflow, false, AbortSignal.any([signal, AbortSignal.timeout(1600)]));
          if (!current()) return;
          if (JSON.stringify(snapshot.progress?.tasks) !== JSON.stringify(job.turn.workflowPreview?.progress?.tasks)
              || snapshot.status !== job.turn.workflowPreview?.status) {
            job.turn.workflowPreview = snapshot;
            renderMessages();
          }
        }
        if (trace.done) return;
      } catch (error) {
        if ([401, 403, 409, 429].includes(error.status)) return;
      }
      await new Promise(resolve => setTimeout(resolve, 700));
    }
  }

  async function ask(value, suggestion, skill, banner, certificates) {
    const query = value.trim();
    if (!context || pagePosition() !== displayedPage || pending || voice?.active || query.length < 2 || query.length > 450) return;
    const existing = context;
    const registration = !skill && existing.ambito === "publico" && cleanPath(location.pathname) === "/registro"
      ? window.registrationAssistantHelp?.(query) : null;
    if (registration) {
      view.input.value = "";
      turns = [...turns, { question: registration.label, registration: registration.control,
        answer: { texto: registration.text, estado: "respondida", fuentes: [], enlaces: [] } }].slice(-maxTurns);
      notice("Respuesta disponible.");
      renderMessages(true);
      return;
    }
    const history = turns.filter(turn => turn.answer && turn.followUp && turn.page === displayedPage)
      .slice(-3).map(turn => turn.followUp);
    failed = null;
    const turn = { question: skill?.datos ? "Datos de la habilidad" : query, followUp: skill ? null : query,
      page: displayedPage, suggestion };
    const controller = new AbortController();
    const progressController = new AbortController();
    const job = { controller, turn };
    const timeout = setTimeout(() => controller.abort("timeout"), 9000);
    pending = job;
    turns = [...turns, turn].slice(-maxTurns);
    view.input.value = "";
    const moveFocus = document.activeElement === view.send;
    setBusy(true);
    if (moveFocus) view.cancel.focus({ preventScroll: true });
    setActivity("request", "procesando");
    notice(skill ? "Procesando la habilidad…" : "Procesando consulta…");
    renderMessages(true);
    try {
      const tracking = existing.progresoTurno === true && client.progress && globalThis.crypto?.randomUUID?.();
      const draftId = existing.acciones && existing.modulo === "banners" ? new URLSearchParams(location.search).get("draft") : null;
      const section = activeProfileSection(existing.ambito);
      const page = screen();
      const response = client.ask(existing.ambito, existing.identidad, {
        consulta: query, modulo: existing.modulo, historial: history,
        ...(existing.entorno === "integrado" && page ? { pantalla: page } : {}),
        ...(section ? { seccionFicha: section } : {}),
        ...(tracking ? { seguimiento: tracking } : {}),
        ...(skill ? { habilidad: skill } : {}),
        ...(existing.bannerConversacional && !skill ? { banner: banner ?? (activeBanner ? { id: activeBanner,
          ...(!activeCertificate && /^cancela eso[.!]?$/i.test(query) ? { cancel: true } : {}) } : {}) } : {}),
        ...(existing.certificadosConversacional && !skill && (certificates || activeCertificate)
          ? { certificados: certificates ?? { id: activeCertificate } } : {}),
        ...(activeTask?.revision ? { tarea: { id: activeTask.id, revision: activeTask.revision } } : {}),
        ...(/^farol-ai-[a-f0-9-]{36}$/.test(draftId ?? "") ? { recurso: draftId } : {}),
        preferencias: { nivel: existing.presentacion?.nivel ?? "principiante",
          ...(existing.presentacion?.formato === "breve" ? { formato: "breve" } : {}),
          dispositivo: matchMedia("(max-width: 600px)").matches ? "movil" : "escritorio" },
      }, controller.signal);
      if (tracking) void followProgress(job, existing, tracking, AbortSignal.any([controller.signal, progressController.signal]));
      const answer = await response;
      if (pending !== job) return;
      if (typeof answer?.texto !== "string") throw new Error("Respuesta inválida");
      turn.answer = answer;
      if (socialIntents.has(answer.intencion)) turn.followUp = null;
      if (answer.intencion === "cambio_tema") {
        for (const old of turns) old.followUp = null;
      }
      if (answer.banner) {
        activeBanner = answer.banner.cancelled ? null : answer.banner.id;
        turns = turns.filter(item => item === turn || item.answer?.banner?.id !== answer.banner.id);
      }
      if (answer.certificados) {
        activeCertificate = answer.certificados.cancelled ? null : answer.certificados.id;
        turn.followUp = null;
        turns = turns.filter(item => item === turn || item.answer?.certificados?.id !== answer.certificados.id);
      }
      if (answer.habilidad) {
        turn.followUp = null;
        if (skill && answer.habilidad.estado !== "denegada") {
          for (const item of turns) if (item.answer?.habilidad?.continuacion === skill.continuacion) {
            delete item.answer.habilidad.continuacion;
          }
        }
        if (skill && skillContinuation === skill.continuacion) setSkillInput(null);
      }
      if (answer.workflow) {
        activeTask = answer.workflow;
        turns = turns.filter(item => item === turn || item.answer?.workflow?.id !== activeTask.id);
      }
      if (context.entorno === "integrado") {
        saveHistory(context, turns.filter(({ question, answer }) => question && answer
          && !answer.accion && !answer.workflow && !answer.habilidad && !answer.banner && !answer.certificados
          && answer.estado !== "denegada" && answer.intencion !== "fuera_alcance"));
      } else if (answer.evaluacionLocal === true) {
        saveHistory(context, turns.filter(item => item.answer?.evaluacionLocal === true || item.restored));
      }
      showWorkflowStatus(answer.workflow, answer.accion);
      if (answer.habilidad) notice(answer.texto);
      renderMessages();
      if (playback?.autoEnabled()) void listenToAnswer(turn);
    } catch (error) {
      if (pending !== job) return;
      turns = turns.filter(item => item !== turn);
      if (error.details?.action) {
        setActivity("request", "error");
        turn.answer = { texto: error.message, estado: "denegada", enlaces: [], fuentes: [] };
        turns = [...turns, turn].slice(-maxTurns);
        notice(error.message);
        renderMessages();
        return;
      }
      if ([401, 403, 409].includes(error.status)) {
        clearSession();
        void refresh(true);
        return;
      }
      const cancelled = controller.signal.aborted && controller.signal.reason !== "timeout";
      failed = cancelled ? null : { query, suggestion, skill };
      setActivity("request", cancelled ? "cancelado" : "error");
      if (cancelled) {
        if (!view.input.value) view.input.value = skill?.datos ? JSON.stringify(skill.datos) : skill ? "" : query;
        notice("Consulta cancelada.");
      } else if (controller.signal.aborted) notice("La consulta tardó demasiado. Puedes reintentar.");
      else if (error.status === 429) notice("El asistente alcanzó su límite de consultas. Inténtalo en un momento.");
      else notice("No se pudo conectar con el asistente. Puedes reintentar.");
      renderMessages();
    } finally {
      progressController.abort();
      clearTimeout(timeout);
      if (pending === job) {
        pending = null;
        const restoreFocus = document.activeElement === view.cancel;
        setBusy(false);
        if (restoreFocus && opened) view.input.focus({ preventScroll: true });
      }
    }
  }

  function connectView() {
    view = buildView();
    setActivity("request");
    if (context.entorno !== "integrado") {
      playback = mountAssistantPlayback(notice, state => setActivity("playback", state),
        () => view.input.focus({ preventScroll: true }));
      voice = mountAssistantVoice(view.input, {
        notice,
        getTranscriber() {
          const current = context;
          if (!current?.vozLocal || !current.identidad || pending || skillContinuation) return null;
          const authorized = () => context?.identidad === current.identidad && context.ambito === current.ambito
            && context.modulo === current.modulo && !pending && opened;
          return async (audio, signal) => {
            if (!authorized()) return null;
            const result = await client.transcribe(current.ambito, current.identidad, audio, signal);
            return authorized() ? result : null;
          };
        },
        onCapture() { playback.stop(); notice(""); },
        onState: state => setActivity("capture", state),
        onTranscript(text) {
          const draft = view.input.value;
          void ask(text);
          if (draft) view.input.value = draft;
          if (pending) view.cancel.focus({ preventScroll: true });
        },
      });
      view.form.insertBefore(voice.control, view.send);
      view.form.after(voice.panel, playback.controls);
      view.options.prepend(playback.preference);
    } else {
      window.speechSynthesis?.addEventListener?.("voiceschanged", () => { if (opened) renderMessages(); });
    }
    view.launcher.addEventListener("click", () => toggle(true));
    view.minimize.addEventListener("click", () => toggle(false));
    view.close.addEventListener("click", () => { if (expanded) resize(); toggle(false); });
    function resize() {
      expanded = !expanded;
      view.panel.classList.toggle("ra-ai-expanded", expanded);
      const label = expanded ? "Restaurar tamaño" : "Ampliar conversación";
      view.expand.setAttribute("aria-label", label);
      view.expand.title = label;
      view.expand.replaceChildren(icon(expanded ? "contract" : "expand"));
    }
    view.expand.addEventListener("click", resize);
    view.form.addEventListener("submit", event => {
      event.preventDefault();
      if (!skillContinuation) { void ask(view.input.value); return; }
      try {
        const data = JSON.parse(view.input.value);
        if (!data || typeof data !== "object" || Array.isArray(data)
            || new TextEncoder().encode(JSON.stringify(data)).length > 6144) throw new Error();
        void ask("Continuar habilidad", null, { continuacion: skillContinuation, datos: data });
      } catch { notice("Introduce un objeto JSON válido de hasta 6 KiB."); }
    });
    view.input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        view.form.requestSubmit();
      }
    });
    view.cancel.addEventListener("click", () => pending?.controller.abort());
    view.retry.addEventListener("click", () => { if (failed) void ask(failed.query, failed.suggestion, failed.skill); });
    view.clear.addEventListener("click", () => {
      if (context) clearHistory(context.ambito);
      clear();
      view.settings.open = false;
      view.input.value = "";
      renderMessages();
      notice("Conversación limpiada.");
      view.input.focus();
    });
    view.tasks.addEventListener("click", async () => {
      const identity = context?.identidad;
      if (!view.taskList.hidden) { view.taskList.hidden = true; return; }
      try {
        const tasks = await client.tasks(identity, AbortSignal.timeout(5000));
        if (context?.identidad !== identity) return;
        view.taskList.hidden = false;
        view.taskList.replaceChildren(...tasks.map(task => button(task.topic + " · " + task.status.replaceAll("_", " "),
          "ra-ai-link", async () => {
            try {
              const workflow = await client.workflow(identity, task.id, false, AbortSignal.timeout(5000));
              if (context?.identidad !== identity) return;
              activeTask = workflow.closed ? null : workflow;
              view.taskList.hidden = true;
              const turn = { question: workflow.topic ?? task.topic, answer: { workflow } };
              turns = [...turns.filter(item => item.answer?.workflow?.id !== task.id), turn].slice(-maxTurns);
              renderMessages(true);
            } catch (error) { if (context?.identidad === identity) notice(error.message); }
          })));
        if (!tasks.length) view.taskList.textContent = "Todavía no hay tareas en esta sesión.";
      } catch (error) { if (context?.identidad === identity) notice(error.message); }
    });
    view.panel.addEventListener("click", event => {
      if (!view.settings.contains(event.target)) view.settings.open = false;
    });
    view.root.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !opened) return;
      event.stopPropagation();
      if (view.settings.open) {
        view.settings.open = false;
        view.settingsToggle.focus();
      } else if (voice?.active) {
        voice.close();
        voice.control.focus();
        notice("Dictado cancelado.");
      } else toggle(false);
    });
    observeImmersion(view.root, enteredEditor => {
      if (opened && (enteredEditor || view.root.classList.contains("ra-ai-suspended"))) toggle(false, false);
    });
  }

  async function refresh(force = false) {
    const page = screen();
    if (!page) return null;
    const position = pagePosition(page);
    if (!force && position === displayedPage) return context;
    if (!force && refreshing && position === refreshingPage) return null;
    refreshing?.abort();
    const controller = new AbortController();
    refreshing = controller;
    refreshingPage = position;
    try {
      const data = await client.context(page, AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]));
      if (refreshing !== controller || position !== pagePosition() || !scopeLabels[data?.ambito] || !Array.isArray(data.destinos) || !Array.isArray(data.sugerencias)) return null;
      const switched = !context || context.ambito !== data.ambito || context.identidad !== data.identidad;
      if (switched) {
        clear();
        bindHistory(data.identidad);
        turns = restoreHistory(data).map(turn => ({ ...turn, restored: true }));
        if (view) view.input.value = "";
      }
      const relocated = position !== displayedPage;
      const changed = switched || relocated || data.modulo !== context?.modulo
        || data.vozLocal !== context?.vozLocal || data.lecturaLocal !== context?.lecturaLocal
        || data.resumenPantalla !== context?.resumenPantalla || data.titulo !== context?.titulo
        || data.accesoPantalla?.ruta !== context?.accesoPantalla?.ruta
        || JSON.stringify(data.sugerencias) !== JSON.stringify(context?.sugerencias);
      if (!switched && relocated) {
        resetConversation();
        turns = turns.filter(turn => turn.answer).map(turn => ({ ...turn, followUp: null }));
      }
      context = data;
      retryTransient = false;
      displayedPage = position;
      if (!view) connectView();
      view.root.hidden = false;
      if (changed) renderContext();
      if (switched || relocated) {
        renderMessages();
        if (data.entorno === "integrado") view.transcript.scrollTop = 0;
      }
      tours.sync(data);
      clearTimeout(expiryTimer);
      if (data.expiracion) expiryTimer = setTimeout(() => {
        clearSession();
        void refresh(true);
      }, Math.max(0, data.expiracion - Date.now()) + 20);
      return context;
    } catch (error) {
      if (refreshing !== controller) return null;
      if ([401, 403, 404, 409].includes(error.status)) {
        retryTransient = false;
        clearSession();
        displayedPage = position;
      } else {
        retryTransient = true;
        if (context && protectedScopes.has(context.ambito) && view) view.root.hidden = true;
      }
      return null;
    } finally {
      if (refreshing === controller) refreshing = null;
    }
  }

  const changed = () => {
    if (pagePosition() === displayedPage) return;
    pending?.controller.abort();
    voice?.close();
    playback?.stop();
    stopLocalSpeech();
    if (view && context && protectedScopes.has(context.ambito)) view.root.hidden = true;
    void refresh();
  };
  const sessionChanged = () => { stopLocalSpeech(); clearSession(); void refresh(true); };
  window.addEventListener("alumni:screen-change", changed);
  window.addEventListener("popstate", changed);
  window.addEventListener("hashchange", changed);
  window.visualViewport?.addEventListener("resize", syncVisualViewport);
  window.visualViewport?.addEventListener("scroll", syncVisualViewport);
  window.addEventListener("focus", () => void refresh(true));
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    if (context?.identidad && view) view.root.hidden = true;
    void refresh(true);
  });
  window.addEventListener("alumni:session-change", sessionChanged);
  window.addEventListener("alumni:dock-open", event => {
    if (event.detail?.source !== "farol" && opened && view) toggle(false, false);
  });
  window.addEventListener("alumni:tour-unavailable", event => notice(event.detail));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("alumni:session");
    channel.onmessage = event => { if (event.data === "changed") sessionChanged(); };
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { voice?.close(); playback?.stop(); stopLocalSpeech(); }
    if (view && context && protectedScopes.has(context.ambito)) view.root.hidden = true;
    if (!document.hidden) void refresh(true);
  });
  window.addEventListener("pagehide", () => { voice?.close(); playback?.stop(); stopLocalSpeech(); });
  document.addEventListener("input", event => {
    if (context && protectedScopes.has(context.ambito) && !view?.root.contains(event.target)) unsaved = true;
  }, true);
  document.addEventListener("click", () => setTimeout(() => {
    changed();
  }, 0), true);
  const screensObserver = new MutationObserver(records => {
    if (records.some(record => !view?.root.contains(record.target))) changed();
  });
  screensObserver.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["aria-selected", "hidden"] });
  setInterval(() => { if ((context || retryTransient) && !document.hidden) void refresh(true); }, 15_000);
  await refresh(true);
}
