import { element, button } from "./assistant-render.js";
import { allowsAnchor } from "./tour-targets.js";

const storageKey = "red-alumni.tour";
const scopeKeys = new Set(["publico", "graduados", "admin"]);
const canon = route => {
  const value = new URL(route, location.origin);
  return value.pathname.replace(/\.html$/, "").replace(/\/$/, "") + value.search;
};

function validRoute(route) {
  return typeof route === "string" && /^\/(?!\/)[a-z0-9/_-]*(?:\.html)?(?:\?(?:tab|entity)=[a-z0-9_-]+)?$/i.test(route);
}

function resolve(step, anchor, scope) {
  if (!allowsAnchor(anchor, scope, step.surface)) return null;
  if (step.surface === "documento") return document.querySelector(`[data-tour-id="${anchor}"]`);
  const frame = document.querySelector("#bannerStudioSection iframe.banner-studio-frame");
  try {
    const url = new URL(frame?.src ?? "", location.origin);
    if (url.origin === location.origin && url.pathname === "/banner-studio/studio.html") {
      return frame?.contentDocument?.querySelector(`[data-tour-id="${anchor}"]`) ?? null;
    }
  } catch { /* El iframe puede estar transitando a otro documento. */ }
  return null;
}

function visible(node) {
  return Boolean(node?.getClientRects().length && node.checkVisibility?.({ visibilityProperty: true }) !== false);
}

function viewportRect(target) {
  const rect = target.getBoundingClientRect();
  const iframe = target.ownerDocument.defaultView.frameElement?.getBoundingClientRect();
  const left = Math.max(4, rect.left + (iframe?.left ?? 0));
  const top = Math.max(4, rect.top + (iframe?.top ?? 0));
  return { left, top, width: Math.min(innerWidth - left - 4, rect.width),
    height: Math.min(innerHeight - top - 4, rect.height) };
}

export function mountTourEngine(client, { onOpen, onClose }) {
  const stylesheet = element("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "/css/assistant-tour.css";
  document.head.append(stylesheet);
  const ring = element("div", "ra-tour-ring");
  ring.hidden = true;
  ring.setAttribute("aria-hidden", "true");
  const card = element("section", "ra-tour-card");
  card.hidden = true;
  card.setAttribute("role", "region");
  card.setAttribute("aria-label", "Recorrido interactivo");
  const label = element("p", "ra-tour-progress");
  const title = element("h2");
  title.tabIndex = -1;
  const text = element("p");
  const hint = element("p", "ra-tour-hint");
  hint.setAttribute("role", "status");
  const controls = element("div", "ra-tour-controls");
  const go = button("Abrir módulo", "ra-tour-primary", () => openModule());
  const prev = button("Anterior", "", () => move(index - 1));
  const next = button("Siguiente", "ra-tour-primary", () => move(index + 1));
  const retry = button("Reintentar elemento", "", () => show(false));
  const pause = button("Pausar", "", () => togglePause());
  const restart = button("Reiniciar", "", () => { paused = false; move(0); });
  const close = button("Cancelar recorrido", "", () => cancel());
  controls.append(go, prev, next, retry, pause, restart, close);
  card.append(label, title, text, hint, controls);
  document.body.append(ring, card);

  let context;
  let tour;
  let index = 0;
  let paused = false;
  let deadline = 0;
  let previousFocus;
  let scrolled;
  let pending;
  const reported = new Set();

  function signal(category) {
    if (!tour || !inModule() || !client.tourSignal || context?.entorno === "original-local") return;
    const event = tour.id + "." + index + "." + category;
    if (reported.has(event)) return;
    reported.add(event);
    void client.tourSignal(tour.scope, context.identidad, tour.id, category).catch(() => {});
  }

  function forget() {
    try { sessionStorage.removeItem(storageKey); } catch { /* Navegación privada. */ }
  }
  function save() {
    if (!tour || index >= tour.steps.length) return forget();
    try { sessionStorage.setItem(storageKey, JSON.stringify({
      id: tour.id, scope: tour.scope, version: tour.version, index, paused,
      identity: context?.identidad ?? null, until: Math.min(context?.expiracion ?? Infinity, Date.now() + 20 * 60 * 1000),
    })); } catch { /* El recorrido permanece en memoria. */ }
  }
  function cancel(focus = true) {
    if (focus && tour && index < tour.steps.length) signal("recorrido_incompleto");
    pending?.abort();
    pending = null;
    forget();
    tour = null;
    ring.hidden = true;
    card.hidden = true;
    onClose();
    if (focus && previousFocus?.isConnected && visible(previousFocus)) previousFocus.focus();
    previousFocus = null;
  }
  function inModule() { return canon(tour.route) === canon(location.href); }
  function openModule() {
    const frame = document.querySelector("#bannerStudioSection iframe.banner-studio-frame");
    if (frame?.contentDocument && frame.contentWindow?.studioCanLeave?.() === false) return;
    if (context?.ambito !== "publico" &&
        !window.confirm("Si tienes cambios sin guardar, puedes volver para guardarlos. ¿Abrir el módulo?")) return;
    save();
    location.assign(tour.route);
  }
  function place(rect, position) {
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const spare = 12;
    const below = rect.top + rect.height + spare;
    const above = rect.top - height - spare;
    let left = rect.left;
    let top = below + height <= innerHeight ? below : above;
    if (position === "superior" && above >= spare) top = above;
    if (position === "derecha" && rect.left + rect.width + width + spare < innerWidth) {
      left = rect.left + rect.width + spare;
      top = rect.top;
    } else if (position === "izquierda" && rect.left - width - spare > 0) {
      left = rect.left - width - spare;
      top = rect.top;
    }
    if (top < spare && below + height > innerHeight) {
      left = rect.left > innerWidth / 2 ? spare : innerWidth - width - spare;
      top = innerHeight - height - spare;
    }
    card.style.left = Math.max(spare, Math.min(innerWidth - width - spare, left)) + "px";
    card.style.top = Math.max(spare, Math.min(innerHeight - height - spare, top)) + "px";
  }
  function update() {
    if (!tour || card.hidden || paused || index >= tour.steps.length || !inModule()) return;
    const step = tour.steps[index];
    const target = resolve(step, step.anchor, tour.scope);
    const observed = step.observed && visible(resolve(step, step.observed, tour.scope));
    const available = visible(target);
    const missing = !available && Date.now() >= deadline;
    if (missing) signal("ancla_faltante");
    const obscured = document.fullscreenElement || document.querySelector("#certificateStudioSection.cs-studio-expanded, #topbarNav.is-open, #editDialog:not([hidden]), dialog[open]")
      || target?.ownerDocument.querySelector(".visual-editor-card.is-fullscreen, .admin-modal-overlay.is-open");
    card.classList.toggle("ra-tour-obscured", Boolean(obscured));
    if (obscured) { ring.hidden = true; return; }
    if (available && scrolled !== target) {
      scrolled = target;
      target.scrollIntoView({ block: "center", inline: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
    const rect = available && viewportRect(target);
    ring.hidden = !rect || rect.width <= 0 || rect.height <= 0;
    if (!ring.hidden) {
      Object.assign(ring.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
      place(rect, step.position);
    } else {
      card.style.left = "";
      card.style.top = "";
    }
    const message = available ? (observed ? "La pantalla requerida está visible."
      : step.observed ? "Realiza la acción indicada. El avance se habilita cuando la pantalla requerida esté visible."
        : step.sensitive ? "Paso manual. Usa únicamente datos ficticios en el laboratorio." : "")
      : missing ? (step.sensitive ? "El control no está disponible. Reintenta o cancela este paso de práctica."
        : "El elemento no está visible. Puedes seguir la explicación textual o reintentar.")
        : "Buscando el elemento en el módulo…";
    if (hint.textContent !== message) hint.textContent = message;
    next.disabled = available ? Boolean(step.observed && !observed) : !(missing && !step.sensitive);
    retry.hidden = !missing;
  }
  function show(focus = true) {
    card.hidden = false;
    card.classList.remove("ra-tour-obscured");
    ring.hidden = true;
    card.style.left = "";
    card.style.top = "";
    const step = tour.steps[index];
    deadline = Date.now() + (step?.waitMs ?? 5500);
    scrolled = null;
    const ready = inModule();
    label.textContent = paused ? "Recorrido pausado" : step ? `Paso ${index + 1} de ${tour.steps.length}` : "Recorrido finalizado";
    title.textContent = paused || !step || !ready ? tour.title : step.title;
    text.textContent = paused ? "Puedes reanudar la guía cuando quieras." : !step ? tour.expected
      : ready ? step.text : "Abre el módulo para continuar desde este paso.";
    if (step && ready && !paused) {
      if (step.warning) text.append(element("span", "ra-tour-note", step.warning));
      if (step.expected) text.append(element("span", "ra-tour-note", "Resultado esperado. " + step.expected));
    }
    hint.textContent = tour.practice ? "Práctica de laboratorio con datos ficticios." : "";
    go.hidden = ready || paused || !step;
    prev.hidden = !ready || paused || !step;
    prev.disabled = index === 0;
    next.hidden = paused || !ready;
    next.disabled = false;
    next.textContent = !step ? "Cerrar recorrido" : index === tour.steps.length - 1 ? "Finalizar" : "Siguiente";
    pause.hidden = !step;
    pause.textContent = paused ? "Reanudar" : "Pausar";
    retry.hidden = true;
    update();
    if (focus) title.focus({ preventScroll: true });
    save();
  }
  function move(value) {
    if (index >= tour.steps.length) return cancel();
    index = Math.min(tour.steps.length, Math.max(0, value));
    show();
  }
  function togglePause() { paused = !paused; show(); }

  async function start(id, scope = context?.ambito, saved = null) {
    if (!context || !scopeKeys.has(scope) || typeof id !== "string" || !/^[a-z0-9-]{3,85}$/.test(id)) return;
    pending?.abort();
    const request = new AbortController();
    pending = request;
    try {
      const data = await client.tour(scope, context.identidad, id, request.signal);
      if (pending !== request || data.scope !== scope || !validRoute(data.route) || !data.steps?.length) return;
      if (saved && data.version !== saved.version) { forget(); return; }
      previousFocus = document.activeElement;
      tour = data;
      reported.clear();
      paused = saved?.paused === true;
      index = Math.min(data.steps.length - 1, Math.max(0, saved?.index ?? 0));
      onOpen();
      show();
    } catch (error) {
      if (pending === request) {
        forget();
        window.dispatchEvent(new CustomEvent("alumni:tour-unavailable", {
          detail: error?.status === 403 ? "La sesión no autoriza ese recorrido." : "El recorrido no está disponible.",
        }));
      }
    } finally { if (pending === request) pending = null; }
  }

  setInterval(update, 220);
  window.addEventListener("resize", update);
  window.addEventListener("scroll", update, { passive: true });
  card.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.stopPropagation(); cancel(); }
  });
  window.addEventListener("alumni:start-tour", event => void start(event.detail?.id, event.detail?.scope));
  return {
    start, clear: () => cancel(false),
    sync(data) {
      const previous = context;
      context = data;
      if (previous && previous.identidad !== data.identidad) return cancel(false);
      if (tour) {
        if (canon(location.href) === canon(tour.route) && data.ambito !== tour.scope) cancel(false);
        else update();
        return;
      }
      if (previous) return;
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
        if (saved && saved.until > Date.now() && saved.identity === (data.identidad ?? null)) void start(saved.id, saved.scope, saved);
        else forget();
      } catch { forget(); }
    },
  };
}
