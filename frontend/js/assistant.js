import { bindHistory, clearHistory, maxTurns, restoreHistory, saveHistory } from "./assistant-history.js";
import { answerCard, button, element, environmentLabel, icon, robotIcon, safeDestination } from "./assistant-render.js";
import { actionCard, workflowCard } from "./assistant-actions.js";
import { mountTourEngine } from "./assistant-tour.js";
import { mountAssistantVoice, speakLocal } from "./assistant-voice.js";

const protectedScopes = new Set(["graduados", "admin"]);
const scopeLabels = { publico: "Orientación pública", graduados: "Ayuda para graduados", admin: "Capacitación en Gestión" };
const publicPaths = {
  "/": "portada", "/portada": "portada", "/directorio": "directorio", "/index": "directorio",
  "/registro": "cuenta", "/login": "cuenta", "/recuperar-password": "cuenta",
  "/restablecer-password": "cuenta", "/verificar-correo": "cuenta",
  "/posgrados": "posgrados", "/posgrado-detalle": "posgrados",
  "/perfil": "perfil", "/verificar-certificado": "verificacion",
};

const cleanPath = value => value.replace(/\/$/, "").replace(/\.html$/, "") || "/";

function screen() {
  const path = cleanPath(location.pathname);
  const params = new URLSearchParams(location.search);
  if (path === "/admin") return "admin:" + (params.get("entity") || "gestion");
  if (path === "/fichapersonal" || path === "/dashboard") return "graduado:ficha";
  if (path === "/cartas") return "graduado:cartas";
  if (path === "/comunidad" || path.startsWith("/comunidad/")) {
    if (params.get("tab") === "gestion") return "admin:comunidad";
    return params.get("tab") === "radiografia" ? "publico:radiografia" : "publico:comunidad";
  }
  if (path.startsWith("/perfil/")) return "publico:perfil";
  if (path.startsWith("/posgrados/")) return "publico:posgrados";
  return publicPaths[path] ? "publico:" + publicPaths[path] : null;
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
  launcher.replaceChildren(robotIcon(), element("span", "ra-ai-online"));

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
  const minimize = button("Minimizar conversación", "ra-ai-icon-button", null, "minimize");
  const expand = button("Ampliar conversación", "ra-ai-icon-button", null, "expand");
  const close = button("Cerrar conversación", "ra-ai-icon-button", null, "close");
  tools.append(minimize, expand, close);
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
  const clear = button("Limpiar conversación", "ra-ai-quiet");
  const tasks = button("Tareas", "ra-ai-quiet");
  tasks.hidden = true;
  const taskList = element("div", "ra-ai-task-list");
  taskList.hidden = true;
  const note = element("span", "", "Usa guías del laboratorio. Evita incluir datos personales.");
  notes.append(note, tasks, clear);
  footer.append(state, form, notes, taskList);
  panel.append(header, environment, transcript, footer);
  root.append(panel, launcher);
  document.body.append(root);
  return { root, launcher, panel, scope, minimize, expand, close, environment, transcript, welcomeTitle, welcomeText,
    suggestions, messages, live, retry, form, input, send, cancel, clear, tasks, taskList, note };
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
      "#topbarNav.is-open, .admin-nav-menu[open], .notif-dropdown:not([hidden]), dialog[open], .modal-overlay.active, " +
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
  let expiryTimer;
  let unsaved = false;
  let panelAnimation;
  let moduleHelp;
  let activeTask;
  let voice;
  const tours = mountTourEngine(client, {
    onOpen() {
      if (!view) return;
      toggle(false, false);
      view.root.classList.add("ra-ai-tour-running");
    },
    onClose() { view?.root.classList.remove("ra-ai-tour-running"); },
  });

  const notice = text => { if (view) view.live.textContent = text; };
  const scrollToEnd = () => { view.transcript.scrollTop = view.transcript.scrollHeight; };
  const clear = () => {
    pending?.controller.abort();
    pending = null;
    failed = null;
    turns = [];
    activeTask = null;
    if (view) setBusy(false);
  };
  const clearSession = () => {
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

  function toggle(open, focus = true) {
    opened = open;
    view.launcher.setAttribute("aria-expanded", String(open));
    panelAnimation?.cancel();
    if (open) {
      view.panel.hidden = false;
      view.launcher.hidden = true;
      if (focus) view.input.focus({ preventScroll: true });
      scrollToEnd();
      return;
    }
    voice?.close();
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
  }

  function renderContext() {
    view.tasks.hidden = !(context.acciones && context.ambito === "admin");
    if (voice) voice.control.hidden = !context.acciones;
    const originalEval = context.entorno === "original-local" && context.evaluacionLocal === true;
    view.environment.textContent = environmentLabel(context) + (originalEval ? " · Guías en evaluación" : "");
    view.environment.classList.toggle("ra-ai-environment--lab", context.entorno === "laboratorio");
    view.note.textContent = originalEval
      ? "Evaluación documental local (sin guardar conversaciones). Evita datos personales."
      : context.entorno === "original-local"
        ? "Orientación local. Evita incluir datos personales."
        : "Usa guías del laboratorio. Evita incluir datos personales.";
    view.panel.querySelector("#ra-ai-title").textContent = context.presentacion?.nombre ?? "Red Alumni AI";
    view.scope.textContent = `${scopeLabels[context.ambito]} · ${context.titulo}`;
    view.welcomeTitle.textContent = context.modulo === "portada" ? (context.presentacion?.bienvenida ?? "¿En qué puedo ayudarte?") : context.titulo;
    view.welcomeText.textContent = welcomeCopy(context.ambito);
    view.suggestions.replaceChildren(...context.sugerencias.map(value =>
      button(value, "ra-ai-suggestion", () => void ask(value, value))));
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
    if (protectedScopes.has(existing.ambito)) {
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
      try {
        turn.actionResult = await client.settle(identity, { id: turn.answer.accion.confirmation.id, decision },
          AbortSignal.timeout(8500));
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

  function renderMessages(forceScroll = false) {
    const log = view.transcript;
    const previous = log.scrollTop;
    const nearBottom = log.scrollHeight - previous - log.clientHeight < 88;
    const fragment = document.createDocumentFragment();
    for (const turn of turns) {
      fragment.append(element("p", "ra-ai-user", turn.question));
      if (turn.answer?.workflow) fragment.append(workflowCard(turn.answer.workflow, context, turn, actions));
      else if (turn.answer?.accion) fragment.append(actionCard(turn.answer.accion, context, turn, actions));
      else if (turn.answer) {
        const answer = answerCard(turn.answer, context, turn, actions);
        if (context.acciones && context.ambito === "publico" && turn.answer.fuentes?.length && window.speechSynthesis) {
          answer.append(button("Leer con voz local", "ra-ai-link", () => {
            if (!speakLocal(turn.answer.texto)) notice("Este dispositivo no tiene una voz local en español disponible.");
          }));
        }
        fragment.append(answer);
      }
    }
    view.messages.replaceChildren(fragment);
    if (forceScroll || nearBottom) scrollToEnd();
    else log.scrollTop = previous;
  }

  async function ask(value, suggestion) {
    const query = value.trim();
    if (!context || pending || query.length < 2 || query.length > 450) return;
    const existing = context;
    const history = turns.filter(turn => turn.answer && turn.followUp).slice(-3).map(turn => turn.followUp);
    failed = null;
    const turn = { question: query, followUp: query, suggestion };
    const controller = new AbortController();
    const job = { controller, turn };
    const timeout = setTimeout(() => controller.abort("timeout"), 9000);
    pending = job;
    turns = [...turns, turn].slice(-maxTurns);
    view.input.value = "";
    setBusy(true);
    notice(existing.acciones ? "Analizando solicitud…" : "Consultando las guías…");
    renderMessages(true);
    try {
      const draftId = existing.acciones && existing.modulo === "banners" ? new URLSearchParams(location.search).get("draft") : null;
      const answer = await client.ask(existing.ambito, existing.identidad, {
        consulta: query, modulo: existing.modulo, historial: history,
        ...(activeTask?.revision ? { tarea: { id: activeTask.id, revision: activeTask.revision } } : {}),
        ...(/^farol-ai-[a-f0-9-]{36}$/.test(draftId ?? "") ? { recurso: draftId } : {}),
        preferencias: { nivel: existing.presentacion?.nivel ?? "principiante",
          ...(existing.presentacion?.formato === "breve" ? { formato: "breve" } : {}),
          dispositivo: matchMedia("(max-width: 600px)").matches ? "movil" : "escritorio" },
      }, controller.signal);
      if (pending !== job) return;
      if (typeof answer?.texto !== "string") throw new Error("Respuesta inválida");
      turn.answer = answer;
      if (answer.workflow) {
        activeTask = answer.workflow;
        turns = turns.filter(item => item === turn || item.answer?.workflow?.id !== activeTask.id);
      }
      if (answer.evaluacionLocal === true && context.entorno !== "original-local") {
        saveHistory(context, turns.filter(item => item.answer?.evaluacionLocal === true || item.restored));
      }
      notice(answer.workflow ? "Revisa cada resultado de la campaña y confirma por separado."
        : answer.accion?.confirmation ? "Propuesta lista. Revisa los cambios antes de confirmar." : "Respuesta disponible en la conversación.");
      renderMessages();
    } catch (error) {
      if (pending !== job) return;
      turns = turns.filter(item => item !== turn);
      if (error.details?.action) {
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
      failed = cancelled ? null : { query, suggestion };
      if (cancelled) {
        view.input.value = query;
        notice("Consulta cancelada.");
      } else if (controller.signal.aborted) notice("La consulta tardó demasiado. Puedes reintentar.");
      else if (error.status === 429) notice("El asistente alcanzó su límite de consultas. Inténtalo en un momento.");
      else notice("No se pudo conectar con el asistente. Puedes reintentar.");
      renderMessages();
    } finally {
      clearTimeout(timeout);
      if (pending === job) {
        pending = null;
        setBusy(false);
      }
    }
  }

  function connectView() {
    view = buildView();
    voice = mountAssistantVoice(view.input, notice);
    view.form.insertBefore(voice.control, view.send);
    view.form.after(voice.panel);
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
    view.form.addEventListener("submit", event => { event.preventDefault(); void ask(view.input.value); });
    view.input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        view.form.requestSubmit();
      }
    });
    view.cancel.addEventListener("click", () => pending?.controller.abort());
    view.retry.addEventListener("click", () => { if (failed) void ask(failed.query, failed.suggestion); });
    view.clear.addEventListener("click", () => {
      if (context) clearHistory(context.ambito);
      clear();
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
    view.root.addEventListener("keydown", event => {
      if (event.key === "Escape" && opened) { event.stopPropagation(); toggle(false); }
    });
    observeImmersion(view.root, enteredEditor => {
      if (opened && (enteredEditor || view.root.classList.contains("ra-ai-suspended"))) toggle(false, false);
    });
  }

  async function refresh(force = false) {
    const page = screen();
    if (!page) return null;
    if (!force && page === displayedPage) return context;
    refreshing?.abort();
    const controller = new AbortController();
    refreshing = controller;
    try {
      const data = await client.context(page, AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]));
      if (refreshing !== controller || !scopeLabels[data?.ambito] || !Array.isArray(data.destinos) || !Array.isArray(data.sugerencias)) return null;
      const switched = !context || context.ambito !== data.ambito || context.identidad !== data.identidad;
      if (switched) {
        clear();
        bindHistory(data.identidad);
        turns = restoreHistory(data).map(turn => ({ ...turn, restored: true }));
        if (view) view.input.value = "";
      }
      const changed = switched || page !== displayedPage || data.modulo !== context?.modulo;
      context = data;
      displayedPage = page;
      if (!view) connectView();
      view.root.hidden = false;
      if (changed) renderContext();
      if (switched) renderMessages();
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
        clearSession();
        displayedPage = page;
      } else if (context && protectedScopes.has(context.ambito) && view) {
        view.root.hidden = true;
      }
      return null;
    }
  }

  const changed = () => {
    if (screen() === displayedPage) return;
    voice?.close();
    if (view && context && protectedScopes.has(context.ambito)) view.root.hidden = true;
    void refresh();
  };
  const sessionChanged = () => { clearSession(); void refresh(true); };
  window.addEventListener("alumni:screen-change", changed);
  window.addEventListener("popstate", changed);
  window.addEventListener("hashchange", changed);
  window.addEventListener("focus", () => void refresh(true));
  window.addEventListener("pageshow", event => { if (event.persisted) sessionChanged(); });
  window.addEventListener("alumni:session-change", sessionChanged);
  window.addEventListener("alumni:tour-unavailable", event => notice(event.detail));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("alumni:session");
    channel.onmessage = event => { if (event.data === "changed") sessionChanged(); };
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) voice?.close();
    if (view && context && protectedScopes.has(context.ambito)) view.root.hidden = true;
    if (!document.hidden) void refresh(true);
  });
  window.addEventListener("pagehide", () => voice?.close());
  document.addEventListener("input", event => {
    if (context && protectedScopes.has(context.ambito) && !view?.root.contains(event.target)) unsaved = true;
  }, true);
  document.addEventListener("click", () => setTimeout(() => {
    if (screen() !== displayedPage) changed();
  }, 0), true);
  setInterval(() => { if (!document.hidden) void refresh(true); }, 15_000);
  await refresh(true);
}
