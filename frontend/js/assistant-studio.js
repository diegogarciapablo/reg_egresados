import { button, element, environmentLabel } from "./assistant-render.js";
import { draftForm, field, markdownPreview } from "./studio-editor.js";
import { laboratory, learningDesk } from "./studio-learning.js";
import { mountAgentDesk } from "./agent-studio.js";

const views = [
  ["resumen", "Centro de control"], ["guia", "Conocimiento"], ["skill", "Skills"],
  ["recorrido", "Recorridos"], ["preferencias", "Configuración"], ["laboratorio", "Laboratorio"], ["aprendizaje", "Aprendizaje"],
];
const scopes = [["publico", "Público"], ["graduados", "Graduados"], ["admin", "Gestión"]];
const asURL = (route, query) => route + "?" + new URLSearchParams(query);
const versionRef = ({ scope, kind, id, revision }) => ({ scope, kind, id, revision });
const toDate = value => value ? new Date(value).toLocaleString("es-BO") : "—";
const controllers = new WeakMap();

export function table(headers, data) {
  if (!data.length) return element("p", "as-empty", "Todavía no hay registros para esta vista.");
  const wrapper = element("div", "as-table-wrap");
  wrapper.tabIndex = 0;
  wrapper.setAttribute("aria-label", "Tabla de resultados");
  const grid = element("table", "as-table");
  const head = element("thead");
  const headings = element("tr");
  for (const title of headers) {
    const cell = element("th", "", title);
    cell.scope = "col";
    headings.append(cell);
  }
  head.append(headings);
  const body = element("tbody");
  for (const values of data) {
    const row = element("tr");
    for (const value of values) {
      const td = element("td");
      if (value instanceof Node) td.append(value);
      else td.textContent = String(value ?? "—");
      row.append(td);
    }
    body.append(row);
  }
  grid.append(head, body);
  wrapper.append(grid);
  return wrapper;
}

function metric(name, value) {
  const box = element("div", "as-metric");
  box.append(element("span", "", name), element("strong", "", String(value ?? "—")));
  return box;
}

function engineSummary(data) {
  const { preferences, circuit, catalogRevision } = data.catalog;
  return data.ambiente === "integrado"
    ? "Chat del portal: documental local. Motor de evaluación en Studio: " + preferences.engine + "."
    : "Motor " + preferences.engine + " · candidato " + preferences.model +
      " · circuito " + circuit + " · revisión " + catalogRevision.slice(0, 12) + ".";
}

function showOverview(state) {
  const section = element("section", "as-card");
  section.append(element("h2", "", "Resumen del ámbito"));
  const data = state.summary;
  const catalog = data.catalog;
  const counters = data.metrics.find(item => item.scope === state.scope) ?? {};
  const stats = element("div", "as-metrics");
  const skillCount = catalog.skills.filter(skill => ["habilitada", "deshabilitada"].includes(skill.estado)).length;
  stats.append(metric("Guías del catálogo", catalog.guides.length), metric("Aprobadas para consulta local", catalog.guides.filter(item => item.estado === "aprobada").length),
    metric("Guías pendientes", catalog.guides.filter(item => item.estado === "pendiente_aprobacion").length), metric("Skills utilizables", skillCount),
    metric("Skills con estado deshabilitado", catalog.skills.filter(item => item.estado === "deshabilitada").length),
    metric("Recorridos interactivos", catalog.interactive.length), metric("Consultas atendidas", counters.consultas ?? 0),
    metric("Consultas sin evidencia", counters.sin_respuesta ?? 0), metric("Útiles", counters.positivas ?? 0),
    metric("No fueron útiles", counters.negativas ?? 0), metric("Guías editoriales en índice", catalog.indexed));
  section.append(stats, element("p", "", engineSummary(data)));
  section.append(element("p", "", "La inferencia se mantiene en el entorno local."));
  section.append(element("p", "", "Credencial del proveedor en este proceso · " + (data.credencialConfigurada ? "configurada" : "ausente")));
  section.append(table(["Tipo", "Estado", "Activas", "Versiones editoriales"], data.versions.filter(item => item.scope === state.scope)
    .map(item => [item.kind, item.state, item.active ? "Sí" : "—", item.total])));
  section.append(element("h3", "", "Uso registrado por motor"));
  section.append(table(["Motor", "Peticiones", "Entrada", "Salida"], data.tokens.map(item => [
    item.bucket, item.peticiones, item.entrada, item.salida,
  ])));
  section.append(element("h3", "", "Cambios editoriales recientes"));
  section.append(table(["Ámbito", "Acción", "Registro", "Versión", "Fecha"], data.latest.map(entry => [
    entry.scope, entry.action, entry.id, entry.revision, toDate(entry.created_at),
  ])));
  return section;
}

export async function mountAssistantStudio(root, api) {
  controllers.get(root)?.abort();
  const life = new AbortController();
  controllers.set(root, life);
  const signal = life.signal;
  const stylesheet = document.querySelector('link[href="/css/assistant-studio.css"]') ?? element("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "/css/assistant-studio.css";
  if (!stylesheet.isConnected) document.head.append(stylesheet);
  const layout = element("div", "as-studio");
  const header = element("header", "as-header");
  const environment = element("p", "as-environment");
  header.append(element("h2", "", "Assistant Studio"), environment);
  const nav = element("nav", "as-nav");
  nav.setAttribute("aria-label", "Secciones de Assistant Studio");
  const scopeInput = field("Ámbito de trabajo", "publico", { values: scopes });
  const status = element("p", "as-status");
  status.setAttribute("role", "status");
  const content = element("div", "as-content");
  layout.append(header, nav, scopeInput.node, status, content);
  root.replaceChildren(layout);
  const state = { scope: "publico", view: "resumen", context: null, summary: null, sequence: 0 };
  const params = new URLSearchParams(location.search);
  const proposal = params.get("proposal");
  let agentView = params.get("agentView");
  let draftDirty = false;

  function message(value, error = false) {
    status.textContent = value;
    if (typeof window.showToast === "function") window.showToast(value, error ? "error" : "success");
    else if (typeof showToast === "function") showToast(value, error ? "error" : "success");
  }

  const get = (route, query = {}) => ask(asURL(route, { scope: state.scope, ...query }));
  async function ask(route, method = "GET", body) {
    try {
      return await api.studio(route, { context: state.context.identidad, method, body, signal });
    } catch (error) {
      if ([401, 403, 409].includes(error.status) && (method === "GET" || error.status === 401)) checkSession();
      throw error;
    }
  }

  function blocked() {
    if (signal.aborted) return;
    life.abort();
    root.replaceChildren(element("p", "as-empty", "La sesión ya no tiene acceso a Assistant Studio."));
  }
  async function checkSession() {
    if (signal.aborted || root.hidden) return;
    try {
      const next = await api.context("admin:assistant-studio", signal);
      if (!next?.studio || state.context && next.identidad !== state.context.identidad) blocked();
    } catch { blocked(); }
  }
  window.addEventListener("alumni:session-change", blocked, { signal });
  window.addEventListener("focus", checkSession, { signal });
  const poll = setInterval(checkSession, 18000);
  signal.addEventListener("abort", () => clearInterval(poll), { once: true });
  window.addEventListener("alumni:screen-change", () => {
    if (new URLSearchParams(location.search).get("entity") !== "assistant-studio") {
      life.abort();
      root.replaceChildren();
    }
  }, { signal });

  const can = permission => state.summary?.permisos.includes(permission);
  const tools = { state, get, ask, message, can };
  function select(next, scope = state.scope) {
    if (draftDirty && !confirm("Hay cambios sin guardar. ¿Cambiar de sección?")) {
      scopeInput.control.value = state.scope;
      return;
    }
    draftDirty = false;
    state.scope = scope;
    state.view = next;
    scopeInput.control.value = scope;
    void render();
  }
  for (const [id, name] of views) {
    const control = button(name, "as-tab", () => select(id));
    control.dataset.section = id;
    nav.append(control);
  }
  const agentTab = button("Alumni Agent Studio", "as-tab", () => select("agentes", "admin"));
  agentTab.dataset.section = "agentes";
  agentTab.hidden = true;
  nav.append(agentTab);
  scopeInput.control.addEventListener("change", () => select(state.view, scopeInput.read()));

  async function render() {
    const number = ++state.sequence;
    for (const node of nav.children) node.setAttribute("aria-pressed", String(node.dataset.section === state.view));
    window.dispatchEvent(new Event("alumni:screen-change"));
    content.replaceChildren(element("p", "as-empty", "Cargando datos autorizados…"));
    try {
      const data = await get("/resumen");
      if (signal.aborted || number !== state.sequence) return;
      state.summary = data;
      agentTab.hidden = !state.context?.acciones;
      if (state.view === "agentes") {
        const inventory = await api.agentInventory(state.context.identidad, signal);
        if (signal.aborted || number !== state.sequence) return;
        mountAgentDesk(content, {
          inventory, api, identity: state.context.identidad, signal, table, initial: agentView,
          portal: state.context.entorno === "integrado",
          openProposal: proposal && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(proposal) ? proposal : null,
          edit: (id, agent) => {
            state.agentBase = { id, payload: { instructions: agent.instructions, alternatives: [], skills: agent.skills } };
            agentView = "agentes";
            select("agente", "admin");
          },
        });
      } else if (state.view === "resumen") content.replaceChildren(showOverview(state));
      else if (state.view === "laboratorio") await laboratory(content, tools, table, () => number === state.sequence && !signal.aborted);
      else if (state.view === "aprendizaje") await learningDesk(content, tools, table, () => number === state.sequence && !signal.aborted);
      else await collection(number);
    } catch (error) {
      if (!signal.aborted && number === state.sequence) content.replaceChildren(element("p", "as-empty", error.message));
    }
  }

  async function collection(number) {
    const kind = state.view;
    const catalog = state.summary.catalog;
    const autoPublish = state.summary?.ambiente === "integrado";
    const registered = await get("/versiones", { kind });
    const packages = kind === "skill" && catalog.packagePublication ? await get("/paquetes-skill") : [];
    const byPackage = new Map(packages.map(item => [item.id, item]));
    if (signal.aborted || number !== state.sequence) return;
    const section = element("section", "as-card");
    section.append(element("h2", "", kind === "agente" ? "Versiones de " + state.agentBase.id : views.find(([id]) => id === kind)[1]));
    const filtering = field("Buscar por ID, título o módulo", "", { required: false });
    const editorial = element("div");
    const registeredList = element("div");
    const baseList = element("div");
    const inspector = element("section", "as-inspector");
    const acting = element("div", "as-actions");
    const filters = field("Estado editorial", "", { required: false,
      values: [["", "Todos"], "borrador", "revision", "aprobado_local", "retirado"] });
    acting.append(filtering.node, filters.node);
    if (kind === "agente") {
      acting.append(button("Volver al inventario", "btn btn-secondary", () => select("agentes", "admin")));
      if (can("configurar") && can("editar")) acting.append(button("Nuevo borrador", "btn btn-primary", () =>
        editor(state.agentBase, latest(state.agentBase.id))));
    } else if (can("editar") && kind !== "preferencias") acting.append(button("Nuevo borrador", "btn btn-primary", () => editor(null, 0)));
    if (can("editar") && can("configurar") && kind === "preferencias") acting.append(button("Editar configuración", "btn btn-primary",
      () => editor({ id: "preferencias", payload: catalog.preferences }, latest("preferencias"))));
    if (can("publicar") && kind === "guia") acting.append(button("Reindexar", "btn btn-secondary", async () => {
      if (!confirm("¿Reconstruir el índice de búsqueda de Assistant Studio?")) return;
      try {
        const result = await ask("/reindexar", "POST", { scope: state.scope });
        message("Índice disponible. Guías editoriales " + result.indexed + " · destinos sin archivo " + result.stale.length + ".");
      }
      catch (error) { message(error.message, true); }
    }));
    section.append(acting, inspector, baseList, editorial, registeredList);
    content.replaceChildren(section);

    function latest(id) { return Math.max(0, ...registered.filter(item => item.id === id).map(item => item.revision)); }
    function editor(item, base) {
      if (draftDirty && !confirm("¿Cerrar el formulario actual?")) return;
      draftDirty = false;
      const form = draftForm({ kind, item, scope: state.scope, catalog, latest: base, message, autoPublish,
        save: async body => { await ask("/version", "POST", body); draftDirty = false; message(autoPublish ? "Revisión publicada." : "Borrador guardado."); await render(); },
        validate: body => ask("/validar", "POST", body),
      });
      form.addEventListener("input", () => { draftDirty = true; });
      inspector.replaceChildren(form);
      inspector.scrollIntoView({ block: "nearest" });
    }
    function inspectTitle(title, node) {
      if (draftDirty && !confirm("¿Cerrar el borrador sin guardar?")) return false;
      draftDirty = false;
      inspector.replaceChildren(element("h3", "", title), node);
      return true;
    }
    function inspectPackage(item) {
      const block = element("div");
      const props = element("dl");
      for (const [label, value] of [
        ["Versión", item.version], ["Ámbito", item.scope], ["Estado editorial", item.active ? "Habilitada" : item.state],
        ["Procedencia del paquete", item.provenance?.candidate ?? item.provenance?.url ?? "Pendiente"],
        ["Evidencia de procedencia", item.terms?.origin ?? "Pendiente"],
        ["Evidencia de derechos de uso", item.terms?.rights ?? "Pendiente"],
        ["Licencia o términos", item.terms?.license ?? item.license ?? "Pendiente"],
        ["Permisos", item.declaredPermissions.join(", ")],
        ["Verificación funcional", item.verification ? item.verification.case + " · " + toDate(item.verification.checkedAt)
          : item.trial ? "Ensayo previo · verificación de publicación pendiente" : "Pendiente"],
        ["Huella revisada", item.fingerprint ?? "Pendiente"],
      ]) props.append(element("dt", "", label), element("dd", "as-package-value", value));
      block.append(element("p", "", item.description), props);
      if (item.blockers.length) {
        const reasons = element("ul");
        reasons.append(...item.blockers.map(reason => element("li", "", reason)));
        block.append(reasons);
      }
      const actions = element("div", "as-actions");
      const labels = { verificar: "Verificar paquete", enviar: "Enviar a revisión", aprobar: "Aprobar versión y huella",
        habilitar: "Habilitar", deshabilitar: "Deshabilitar", revocar: "Revocar versión" };
      const origin = field("Referencia de procedencia");
      const rights = field("Referencia de autorización de uso");
      const license = field("Términos documentados", "", { values: [["", "Selecciona una opción"],
        ["uso-interno-documentado", "Uso interno documentado"], "MIT", "Apache-2.0", "BSD-3-Clause"] });
      if (item.actions.includes("enviar")) block.append(origin.node, rights.node, license.node);
      for (const action of item.actions) {
        const control = button(labels[action], "btn btn-secondary", async () => {
          const request = { scope: item.scope, id: item.id, action };
          if (action !== "verificar") request.revision = item.revision;
          if (action === "enviar") {
            if (origin.read().trim().length < 10 || rights.read().trim().length < 10 || !license.read()) {
              message("Completa las dos referencias y selecciona los términos de uso.", true);
              return;
            }
            request.terms = { origin: origin.read(), rights: rights.read(), license: license.read() };
          }
          if (action !== "verificar" && !confirm("¿" + labels[action] + "?")) return;
          control.disabled = true;
          try {
            await ask("/paquetes-skill", "POST", request);
            message("Cambio editorial registrado.");
            await render();
          } catch (error) { message(error.message, true); }
          finally { control.disabled = false; }
        });
        actions.append(control);
      }
      block.append(actions);
      inspectTitle(item.name, block);
    }
    async function openVersion(meta) {
      try {
        const row = await ask(asURL("/version", versionRef(meta)));
        const inner = element("div");
        inner.append(element("p", "", row.state + (row.active ? " · visible en su ámbito" : "") +
          " · usuarios reales " + (row.users_authorized ? "sí" : "pendiente") +
          " · procesamiento externo " + (row.external_authorized ? "autorizado" : "deshabilitado")));
        inner.append(kind === "guia" ? markdownPreview(row.payload.content) :
          element("pre", "as-raw", JSON.stringify(row.payload, null, 2)));
        const options = element("div", "as-actions");
        if (can("editar")) options.append(button("Editar como nueva revisión", "btn btn-secondary", () => editor(row, latest(row.id))));
        if (kind === "agente" && can("evaluar")) options.append(button("Evaluar borrador de agente", "btn btn-secondary", async () => {
          try {
            const result = await ask("/agentes/evaluar", "POST", versionRef(row));
            inner.querySelector(".agent-evaluation")?.remove();
            inner.append(element("pre", "as-raw agent-evaluation", JSON.stringify(result, null, 2)));
          } catch (error) { message(error.message, true); }
        }));
        const neighbours = registered.filter(item => item.id === row.id && item.revision !== row.revision);
        if (neighbours.length) {
          const other = field("Comparar con revisión", String(neighbours[0].revision),
            { values: neighbours.map(item => String(item.revision)) });
          options.append(other.node, button("Comparar versiones", "btn btn-secondary", async () => {
            try {
              const compared = await ask(asURL("/version", versionRef({ ...row, revision: other.read() })));
              const comparison = element("div", "as-diff");
              for (const v of [row, compared]) {
                const part = element("section");
                part.append(element("h4", "", "Revisión " + v.revision), element("pre", "as-raw",
                  kind === "guia" ? v.payload.content : JSON.stringify(v.payload, null, 2)));
                comparison.append(part);
              }
              inner.querySelector(".as-diff")?.remove();
              inner.append(comparison);
            } catch (error) { message(error.message, true); }
          }));
        }
        const optionsByState = [
          ["Enviar a revisión", "enviar", can("editar") && row.state === "borrador"],
          ["Aprobar revisión", "aprobar", can("aprobar") && row.state === "revision"],
          ["Activar versión local", "activar", can("publicar") && row.state === "aprobado_local" && !row.active],
          ["Retirar versión", "retirar", can("publicar") && row.state !== "retirado"],
          ["Restaurar como borrador", "restaurar", can("editar") && row.state !== "borrador"],
        ];
        for (const [label, action, allowed] of optionsByState) {
          if (!allowed) continue;
          const control = button(label, "btn btn-secondary", async () => {
            if (!confirm("¿" + label + "?")) return;
            control.disabled = true;
            try { await ask("/transicion", "POST", { action, version: versionRef(row) }); message("Cambio editorial registrado."); await render(); }
            catch (error) { message(error.message, true); } finally { control.disabled = false; }
          });
          options.append(control);
        }
        inner.append(options);
        inspectTitle(row.id + " · revisión " + row.revision, inner);
      } catch (error) { message(error.message, true); }
    }

    const included = (...values) => values.join(" ").toLowerCase().includes(filtering.read().trim().toLowerCase());
    function renderLists() {
      editorial.replaceChildren(element("h3", "", "Versiones de Assistant Studio"));
      registeredList.replaceChildren(table(["Identificador", "Revisión", "Estado", "Activa", "Actualizada", "Acción"],
        registered.filter(row => (kind !== "agente" || row.id === state.agentBase.id) &&
          included(row.id, row.state) && (!filters.read() || row.state === filters.read())).map(row =>
          [row.id, row.revision, row.state, row.active ? "Sí" : "—", toDate(row.changed_at),
            button("Consultar revisión", "btn btn-secondary", () => void openVersion(row))])));
      if (kind === "agente") return;
      if (kind === "preferencias") {
        baseList.replaceChildren(element("p", "", engineSummary(state.summary)));
        return;
      }
      baseList.replaceChildren(element("h3", "", "Biblioteca del ámbito"));
      if (kind === "guia") baseList.append(table(["Guía", "Módulo", "Estado", "Acción"], catalog.guides
        .filter(guide => included(guide.id, guide.modulo) && (!filters.read() || guide.estado === filters.read()))
        .map(guide => [guide.id, guide.modulo, guide.estado, button("Consultar guía", "btn btn-secondary", async () => {
          try {
            const data = await get("/guia", { id: guide.id });
            const preview = markdownPreview(data.content);
            if (can("editar")) preview.append(button("Proponer revisión", "btn btn-secondary", () => editor({
              id: guide.id, payload: { title: guide.id, module: guide.modulo, destination: guide.destino, content: data.content.replace(/^---[\s\S]*?---\r?\n/, "") },
            }, latest(guide.id))));
            inspectTitle(guide.id, preview);
          } catch (error) { message(error.message, true); }
        })])));
      if (kind === "skill") baseList.append(table(["Skill", "Categoría", "Estado", "Dependencias", "Acción"], catalog.skills
        .filter(skill => included(skill.id, skill.nombre, skill.categoria, ...skill.modulos))
        .map(skill => [skill.nombre, skill.categoria, byPackage.get(skill.id)?.active ? "habilitada" : byPackage.get(skill.id)?.state ?? skill.estado,
          skill.dependeDe.join(", ") || "—",
          button("Consultar Skill", "btn btn-secondary", () => {
            if (byPackage.has(skill.id)) return inspectPackage(byPackage.get(skill.id));
            const block = element("div");
            block.append(element("p", "", skill.descripcion), element("pre", "as-raw", JSON.stringify(skill, null, 2)));
            if (can("editar")) block.append(button("Proponer revisión", "btn btn-secondary", () =>
              editor({ id: skill.id, payload: skill }, latest(skill.id))));
            inspectTitle(skill.nombre, block);
          })])));
      if (kind === "recorrido") baseList.append(table(["Recorrido", "Módulo", "Pasos", "Acción"],
        catalog.tours.filter(tour => included(tour.titulo, tour.modulo, tour.id)).map(tour => [
          tour.titulo, tour.modulo, tour.pasos.length,
          button("Consultar recorrido", "btn btn-secondary", () => {
            const block = markdownPreview(tour.pasos.map(step => "## " + step.titulo + "\n" + step.instrucciones).join("\n"));
            block.prepend(element("p", "", "Permisos · " + tour.permisos.join(", ")));
            if (catalog.interactive.some(item => item.id === tour.id)) block.append(button("Probar recorrido", "btn btn-primary", () => {
              window.dispatchEvent(new CustomEvent("alumni:start-tour", { detail: { id: tour.id, scope: state.scope } }));
            }));
            if (can("editar")) block.append(button("Proponer revisión", "btn btn-secondary", () =>
              editor({ id: tour.id, payload: tour }, latest(tour.id))));
            inspectTitle(tour.titulo, block);
          }),
        ])));
    }
    filtering.control.addEventListener("input", renderLists);
    filters.control.addEventListener("change", renderLists);
    renderLists();
  }

  try {
    state.context = await api.context("admin:assistant-studio", signal);
    if (!state.context.studio) return blocked();
    environment.textContent = environmentLabel(state.context);
    if (agentView && state.context.acciones) { select("agentes", "admin"); return; }
    await render();
  } catch { blocked(); }
}
