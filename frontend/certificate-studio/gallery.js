import { studioRequest } from "./api.js";
import { icon } from "./icons.js";
import { CATEGORY_LABELS, INSTITUTIONAL_TEMPLATE_IDS } from "./templates-demo.js";
import { renderDocumentThumbnail } from "./thumbnail.js";

const institutionalIds = Object.fromEntries(Object.entries(INSTITUTIONAL_TEMPLATE_IDS).map(([key, id]) => [id, key]));

function formatSummary({ width = 297, height = 210 } = {}) {
  const w = Math.max(width, height);
  const h = Math.min(width, height);
  if (Math.abs(w - 297) < 0.5 && Math.abs(h - 210) < 0.5) return "A4";
  if (Math.abs(w - 279.4) < 0.5 && Math.abs(h - 215.9) < 0.5) return "Carta";
  return `${width} × ${height} mm`;
}

function openPreviewModal(title, metadata, doc) {
  const dialog = document.createElement("dialog");
  dialog.className = "cs-modal";
  dialog.setAttribute("aria-labelledby", "cs-gallery-preview-title");
  dialog.innerHTML = `
    <header class="cs-modal-head">
      <div><h3 id="cs-gallery-preview-title"></h3><p class="cs-modal-sub"></p></div>
      <button type="button" class="cs-row-btn" aria-label="Cerrar">${icon("close", 16)}</button>
    </header>
    <div class="cs-modal-body"></div>
  `;
  dialog.querySelector("h3").textContent = title;
  dialog.querySelector("p").textContent = metadata;
  dialog.querySelector(".cs-modal-body").append(renderDocumentThumbnail(doc, {
    widthPx: 720, maxHeightPx: Math.max(120, window.innerHeight - 175),
  }));
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.getElementById("certificateStudioSection").append(dialog);
  dialog.showModal();
}

function createCard(item, { title = item.name, metadata, onEdit, demoKey }) {
  const card = document.createElement("li");
  card.className = "cs-tpl-card";
  const archived = item.status === "archived";
  card.classList.toggle("cs-tpl-card--archived", archived);
  const status = [archived && "Archivada", (demoKey || item.isDemo) && "Demostración"].filter(Boolean).join(" · ");
  card.innerHTML = `
    <div class="cs-tpl-thumb"></div>
    <div class="cs-tpl-body"><h4 class="cs-tpl-name"></h4><div class="cs-tpl-meta"></div>${status ? `<span class="cs-tpl-status">${status}</span>` : ""}</div>
    <div class="cs-tpl-actions">
      <button type="button" class="btn btn-primary cs-btn-sm cs-icon-btn cs-tpl-edit-btn">${icon("edit", 14)} Editar</button>
      <details class="cs-tpl-menu">
        <summary><span aria-hidden="true">•••</span></summary>
        <div class="cs-tpl-menu-actions"></div>
      </details>
    </div>
  `;
  card.querySelector(".cs-tpl-thumb").append(renderDocumentThumbnail(item.document, { widthPx: 290, maxHeightPx: 163 }));
  const heading = card.querySelector("h4");
  heading.textContent = title;
  heading.title = title;
  card.querySelector(".cs-tpl-meta").textContent = metadata;
  const edit = card.querySelector("button");
  edit.setAttribute("aria-label", `Editar ${title}`);
  edit.title = `Editar ${title}`;
  edit.onclick = () => onEdit(edit);
  if (demoKey) edit.dataset.demoTemplate = demoKey;

  const details = card.querySelector("details");
  const summary = details.querySelector("summary");
  const actions = details.querySelector("div");
  summary.setAttribute("aria-label", `Acciones para ${title}`);
  summary.title = "Acciones de plantilla";
  details.addEventListener("toggle", () => {
    if (!details.open || !details.isConnected) return;
    for (const other of details.closest("#cs-panel-templates").querySelectorAll("details[open]")) {
      if (other !== details) other.open = false;
    }
  });
  details.onfocusout = (event) => {
    if (event.relatedTarget && !details.contains(event.relatedTarget)) details.open = false;
  };
  details.onkeydown = (event) => {
    if (event.key === "Escape" && details.open) {
      event.preventDefault();
      details.open = false;
      summary.focus();
    }
  };

  function addAction(ic, label, handler, danger = false) {
    const button = document.createElement("button");
    button.type = "button";
    if (danger) button.className = "cs-menu-danger";
    button.innerHTML = `${icon(ic, 15)}<span>${label}</span>`;
    button.onclick = () => {
      details.open = false;
      summary.focus();
      return handler();
    };
    actions.append(button);
  }

  addAction("eye", "Vista previa", () => openPreviewModal(title, metadata, item.document));
  return { card, addAction };
}

export async function mountGallery(panel, { onCreateNew, onOpenTemplate, notify }) {
  let statusFilter = "active";

  panel.innerHTML = `
    <section class="cs-gallery-section cs-gallery-section--saved">
      <div class="cs-gallery-header">
        <div>
          <h2>Mis plantillas <span class="cs-count-badge" data-saved-count>0</span></h2>
        </div>
        <div class="cs-actions">
          <button type="button" class="btn btn-primary cs-icon-btn" data-new-template data-tour-id="certificado.crear">${icon("plus", 15)}<span>Nueva plantilla</span></button>
        </div>
      </div>

      <div class="cs-filter-dock">
        <div class="cs-search-field">
          ${icon("search", 15)}
          <input type="search" data-search placeholder="Buscar plantilla por nombre…" aria-label="Buscar plantilla">
        </div>
        <div class="cs-seg-pills" role="group" aria-label="Filtrar por estado">
          <button type="button" class="cs-seg-pill is-active" data-status-pill="active">Activas</button>
          <button type="button" class="cs-seg-pill" data-status-pill="archived">Archivadas</button>
          <button type="button" class="cs-seg-pill" data-status-pill="all">Todas</button>
        </div>
        <label class="cs-filter-field"><span>Categoría</span><select data-filter-category aria-label="Filtrar por categoría">
          <option value="">Todas las categorías</option>
          ${Object.entries(CATEGORY_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}
        </select></label>
        <label class="cs-filter-field"><span>Orden</span><select data-sort aria-label="Ordenar plantillas">
          <option value="updated_desc" selected>Más recientes</option>
          <option value="name_asc">Nombre (A–Z)</option>
          <option value="revision_desc">Mayor revisión</option>
        </select></label>
      </div>

      <ul class="cs-gallery-grid" data-saved-grid></ul>
    </section>

  `;

  const $ = (s) => panel.querySelector(s);
  $("[data-new-template]").onclick = onCreateNew;
  panel.onclick = (event) => {
    if (!event.target.closest(".cs-tpl-menu")) $(".cs-tpl-menu[open]")?.removeAttribute("open");
  };

  let allTemplates = [];
  const savedGrid = $("[data-saved-grid]");

  async function fetchTemplates() {
    savedGrid.innerHTML = `<li class="cs-loading-card">Cargando galería de plantillas…</li>`;
    allTemplates = await studioRequest("/templates?status=all");
    if (savedGrid.isConnected) renderSaved();
  }

  function renderSaved() {
    const q = $("[data-search]").value.trim().toLowerCase();
    const cat = $("[data-filter-category]").value;
    const sort = $("[data-sort]").value;

    let items = allTemplates.filter((t) => {
      if (statusFilter !== "all" && (t.status || "active") !== statusFilter) return false;
      if (cat && (t.category || "general") !== cat) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sort === "name_asc") items.sort((a, b) => a.name.localeCompare(b.name, "es"));
    else if (sort === "revision_desc") items.sort((a, b) => b.revision - a.revision);
    else items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    $("[data-saved-count]").textContent = String(items.length);
    const grid = $("[data-saved-grid]");
    grid.replaceChildren();

    if (!items.length) {
      const li = document.createElement("li");
      li.className = "cs-empty-state cs-empty-state--rich cs-empty-span";
      li.innerHTML = `
        <span class="cs-empty-ic">${icon("grid", 22)}</span>
        <strong>${allTemplates.length ? "Sin coincidencias para este filtro" : "Todavía no tienes plantillas guardadas"}</strong>
        <p>${allTemplates.length ? "Ajusta el término de búsqueda, el estado o la categoría para ver otras plantillas." : "Crea una plantilla en blanco para empezar."}</p>
      `;
      grid.append(li);
      return;
    }

    for (const item of items) {
      const archived = item.status === "archived";
      const metadata = [
        CATEGORY_LABELS[item.category] || "General",
        formatSummary(item.document),
        institutionalIds[item.id] && "Diseño institucional",
        `Rev. ${item.revision}`,
      ].filter(Boolean).join(" · ");
      const { card, addAction } = createCard(item, {
        metadata,
        demoKey: institutionalIds[item.id],
        async onEdit(button) {
          button.disabled = true;
          try {
            const full = await studioRequest(`/templates/${item.id}`);
            if (!panel.hidden && card.isConnected) onOpenTemplate(full);
          } catch (error) {
            notify(error.message, true);
          } finally {
            button.disabled = false;
          }
        },
      });

      const update = async (route, options, message) => {
        try {
          await studioRequest(route, options);
          notify(message);
          await fetchTemplates();
        } catch (error) {
          notify(error.message, true);
        }
      };

      addAction("duplicate", "Duplicar", () => update(
        `/templates/${item.id}/duplicate`, { method: "POST" }, `Plantilla «${item.name}» duplicada.`,
      ));
      addAction("text", "Renombrar", () => {
        const name = window.prompt("Nuevo nombre de la plantilla", item.name)?.trim();
        if (name && name !== item.name) update(`/templates/${item.id}`, { method: "PATCH", body: { name } }, "Plantilla renombrada.");
      });
      addAction("archive", archived ? "Restaurar" : "Archivar", () => update(
        `/templates/${item.id}`,
        { method: "PATCH", body: { status: archived ? "active" : "archived" } },
        archived ? "Plantilla restaurada." : "Plantilla archivada.",
      ));
      if (!item.batchCount) {
        addAction("trash", "Eliminar plantilla", () => {
          if (window.confirm(`¿Eliminar permanentemente la plantilla «${item.name}»?`)) {
            update(`/templates/${item.id}`, { method: "DELETE" }, "Plantilla eliminada.");
          }
        }, true);
      }
      grid.append(card);
    }
  }

  panel.querySelectorAll("[data-status-pill]").forEach((btn) => {
    btn.onclick = () => {
      statusFilter = btn.dataset.statusPill;
      panel.querySelectorAll("[data-status-pill]").forEach((b) => b.classList.toggle("is-active", b === btn));
      if (savedGrid.isConnected) renderSaved();
    };
  });
  $("[data-search]").oninput = renderSaved;
  $("[data-filter-category]").onchange = renderSaved;
  $("[data-sort]").onchange = renderSaved;

  await fetchTemplates();
}
