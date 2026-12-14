import { icon } from "./icons.js";
import { mountDashboard, showToast } from "./dashboard.js";
import { mountGallery } from "./gallery.js";
import { mountMediaLibrary } from "./media-library.js";
import { mountImport } from "./import.js";
import { mountGenerate, mountHistory } from "./issuance.js";
import { studioRequest } from "./api.js";
import { showStudioDialog } from "./studio-dialog.js";

const tabs = [
  ["dashboard", "Centro de control", "shieldCheck"],
  ["templates", "Mis plantillas", "grid"],
  ["editor", "Editor", "edit"],
  ["import", "Importar participantes", "upload"],
  ["generate", "Emitir certificados", "award"],
  ["history", "Historial", "clock"],
  ["media", "Biblioteca multimedia", "image"],
];

const mounted = new WeakSet();

export function mountStudio(root) {
  if (mounted.has(root)) return;
  mounted.add(root);

  const frame = document.createElement("div");
  frame.className = "cs-studio-frame";

  const studioBar = document.createElement("div");
  studioBar.className = "cs-studio-chrome";

  const brand = document.createElement("div");
  brand.className = "cs-studio-brand";
  brand.innerHTML = `
    <span class="cs-studio-emblem">${icon("award", 18)}</span>
    <div class="cs-studio-brand-copy">
      <strong>Certificate Studio</strong>
      <span>Ingeniería Informática · UAJMS</span>
    </div>
  `;

  const nav = document.createElement("div");
  nav.className = "cs-tabs";
  nav.setAttribute("role", "tablist");
  nav.setAttribute("aria-label", "Certificate Studio");

  studioBar.append(brand, nav);

  const status = document.createElement("p");
  status.className = "cs-message";
  status.setAttribute("role", "status");

  const panels = new Map();
  const state = { template: null, participants: [], batchId: null, editorVersionToken: 0 };
  const topbar = document.getElementById("topbar");
  if (topbar) new ResizeObserver(() => {
    root.style.setProperty("--cs-sticky-offset", `${topbar.offsetHeight + 12}px`);
  }).observe(topbar);
  let managementScroll = null;
  let activeSection;
  let sectionVersion = 0;

  function setExpanded(expanded) {
    if (root.classList.contains("cs-studio-expanded") === expanded) return;
    if (expanded) managementScroll = { left: window.scrollX, top: window.scrollY };
    root.classList.toggle("cs-studio-expanded", expanded);
    document.documentElement.classList.toggle("cs-management-immersive", expanded);
    if (!expanded && managementScroll) {
      window.scrollTo({ ...managementScroll, behavior: "instant" });
      managementScroll = null;
    }
  }

  function announce(message, error = false) {
    status.textContent = message;
    status.dataset.error = error;
    if (message) showToast(root, message, { type: error ? "error" : "success" });
  }

  function setTemplate(template) {
    state.template = template;
    state.participants = [];
  }

  function select(id, { focus = false } = {}) {
    const visibleTop = (topbar?.getBoundingClientRect().bottom || 0) + 12;
    const revealNavigation = activeSection && activeSection !== id && studioBar.getBoundingClientRect().top < visibleTop;
    const entering = activeSection !== id;
    const version = ++sectionVersion;
    activeSection = id;

    for (const [key, { button, panel }] of panels) {
      const current = key === id;
      button.setAttribute("aria-selected", current);
      button.tabIndex = current ? 0 : -1;
      panel.hidden = !current;
      if (current && focus) button.focus({ preventScroll: true });
    }
    status.textContent = "";
    status.dataset.error = "false";

    const loaders = {
      templates: () => renderTemplates(entering, version),
      dashboard: renderDashboardPanel,
      media: renderMediaPanel,
      editor: renderEditor,
      import: renderImport,
      generate: renderGenerate,
      history: renderHistory,
    };
    Promise.resolve(loaders[id]()).catch((error) => announce(error.message, true));
    if (revealNavigation) {
      const above = studioBar.getBoundingClientRect().top - visibleTop;
      if (above < 0) window.scrollBy({ top: above, behavior: "instant" });
    }
  }

  for (const [id, label, ic] of tabs) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cs-nav-tab";
    button.id = `cs-tab-${id}`;
    const tourTab = { templates: "certificado.galeria", import: "excel.importar", history: "excel.historial" };
    if (tourTab[id]) button.dataset.tourId = tourTab[id];
    button.innerHTML = `${icon(ic, 15)}<span>${label}</span>`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", `cs-panel-${id}`);
    button.addEventListener("click", () => select(id));
    button.addEventListener("keydown", (event) => {
      const index = tabs.findIndex(([key]) => key === id);
      const destinations = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
      const next = destinations[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(tabs[next][0], { focus: true });
    });
    const panel = document.createElement("section");
    panel.id = `cs-panel-${id}`;
    const tourPanel = { templates: "certificado.estado-galeria", editor: "certificado.estado-editor",
      import: "excel.estado-importar", generate: "excel.estado-emision" };
    if (tourPanel[id]) panel.dataset.tourId = tourPanel[id];
    panel.hidden = true;
    panel.className = id === "editor" ? "cs-panel cs-panel--editor" : "cs-panel";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", button.id);
    nav.append(button);
    panels.set(id, { button, panel });
  }

  const bodyWrap = document.createElement("div");
  bodyWrap.className = "cs-studio-content";
  bodyWrap.append(status, ...Array.from(panels.values(), ({ panel }) => panel));
  frame.append(studioBar, bodyWrap);
  root.replaceChildren(frame);

  async function renderDashboardPanel() {
    const panel = panels.get("dashboard").panel;
    await mountDashboard(panel, {
      onOpenBatch: (batchId) => { state.batchId = batchId; select("history", { focus: true }); },
      onOpenHistory: () => { state.batchId = null; select("history", { focus: true }); },
      onNewTemplate: () => { setTemplate(null); state.editorVersionToken += 1; select("editor", { focus: true }); },
    });
  }

  async function renderTemplates(entering, version) {
    const panel = panels.get("templates").panel;
    await mountGallery(panel, {
      onCreateNew: () => { setTemplate(null); state.editorVersionToken += 1; select("editor", { focus: true }); },
      onOpenTemplate: (full) => { setTemplate(full); state.editorVersionToken += 1; select("editor", { focus: true }); },
      notify: announce,
    });
    if (!entering || version !== sectionVersion || !panel.isConnected || panel.hidden) return;
    const edit = document.createElement("strong");
    edit.className = "cs-guide-edit";
    edit.textContent = "editar";
    const start = document.createElement("strong");
    start.className = "cs-guide-start";
    start.textContent = "iniciar el proceso";
    await showStudioDialog(panel, {
      title: "Mis plantillas",
      content: ["Selecciona ", edit, " en una de las plantillas para ", start],
      acceptLabel: "Entendido",
      returnFocus: panels.get("templates").button,
    });
  }

  async function renderMediaPanel() {
    await mountMediaLibrary(panels.get("media").panel, { notify: announce });
  }

  async function renderEditor() {
    const panel = panels.get("editor").panel;
    const { mountEditor } = await import("./editor.js");
    if (activeSection !== "editor") return;
    mountEditor(panel, state, announce, setTemplate, {
      onExpandChange: setExpanded,
      fullscreenTarget: root,
    });
  }

  function renderImport() {
    return mountImport(
      panels.get("import").panel,
      state,
      announce,
      () => select("generate", { focus: true }),
      (tpl) => setTemplate(tpl),
      () => select("templates", { focus: true }),
    );
  }

  function renderGenerate() {
    return mountGenerate(
      panels.get("generate").panel,
      state,
      announce,
      (id, message) => {
        state.batchId = id;
        select("history", { focus: true });
        announce(message);
      },
      (tpl) => setTemplate(tpl),
      () => select("templates", { focus: true }),
    );
  }

  function renderHistory() {
    return mountHistory(panels.get("history").panel, state.batchId, announce);
  }

  async function receiveFarolBatch() {
    const ticket = new URLSearchParams(location.hash.slice(1)).get("farol-csv");
    if (!/^[a-f0-9-]{36}$/i.test(ticket ?? "")) return false;
    history.replaceState(history.state, "", location.pathname + location.search);
    try {
      const assistant = api.assistant;
      const { identidad } = await assistant.context("admin:certificate-studio", AbortSignal.timeout(8000));
      const batch = await assistant.certificateBatch(identidad, ticket, "recibir", undefined, AbortSignal.timeout(8000));
      const template = await studioRequest("/templates/" + encodeURIComponent(batch.template.id));
      if (template.status !== "active" || template.revision !== batch.template.revision) throw new Error("La plantilla cambió. Vuelve a preparar el lote en Farol.");
      setTemplate(template);
      state.farolBatch = batch;
      select("import", { focus: true });
    } catch (error) {
      select("dashboard");
      announce(error.message, true);
    }
    return true;
  }

  window.addEventListener("hashchange", () => { if (root.isConnected && !root.hidden) void receiveFarolBatch(); });
  const draft = new URLSearchParams(location.search).get("templateDraft");
  if (new URLSearchParams(location.hash.slice(1)).has("farol-csv")) {
    select("dashboard");
    void receiveFarolBatch();
  } else if (/^[a-f0-9-]{36}$/i.test(draft ?? "")) {
    studioRequest("/templates/" + encodeURIComponent(draft)).then(template => {
      setTemplate(template);
      state.editorVersionToken += 1;
      select("editor", { focus: true });
    }).catch(error => { select("dashboard"); announce(error.message, true); });
  } else select("dashboard");
}
