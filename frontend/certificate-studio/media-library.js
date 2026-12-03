import { assetUrl, studioRequest } from "./api.js";
import { icon } from "./icons.js";

export const ASSET_CATEGORY_LABELS = {
  background: "Fondos",
  logo: "Logos",
  signature: "Firmas",
  seal: "Sellos",
  frame: "Marcos",
  decorative: "Decorativos",
  image: "Imágenes",
};

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function openAssetModal(asset) {
  const dialog = document.createElement("dialog");
  dialog.className = "cs-modal cs-modal--media";
  dialog.setAttribute("aria-labelledby", "cs-media-preview-title");
  const dims = asset.width && asset.height ? `${asset.width} × ${asset.height} px` : "Dimensiones n/d";
  dialog.innerHTML = `
    <header class="cs-modal-head">
      <div>
        <h3 id="cs-media-preview-title"></h3>
        <p class="cs-modal-sub">${ASSET_CATEGORY_LABELS[asset.kind] || asset.kind} · ${(asset.mimeType || "image/png").replace("image/", "").toUpperCase()} · ${dims} · ${formatBytes(asset.byteSize)}</p>
      </div>
      <button type="button" class="cs-row-btn" data-close aria-label="Cerrar">${icon("close", 16)}</button>
    </header>
    <div class="cs-modal-body cs-modal-body--checker">
      <img class="cs-modal-asset-img" src="${assetUrl(asset.id)}" alt="">
    </div>
  `;
  dialog.querySelector("h3").textContent = asset.name;
  dialog.querySelector("img").alt = asset.name;
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.getElementById("certificateStudioSection").append(dialog);
  dialog.showModal();
}

export async function mountMediaLibrary(panel, { notify }) {
  let activeKind = "";

  panel.innerHTML = `
    <div class="cs-gallery-header">
      <div>
        <h2>Biblioteca multimedia <span class="cs-count-badge" data-media-total>0</span></h2>
        <p class="cs-templates-subtitle">Imágenes y recursos reutilizables en las plantillas.</p>
      </div>
      <div class="cs-security-pill">
        ${icon("shieldCheck", 15)}<span>Firmas y sellos protegidos · Acceso exclusivo de administración</span>
      </div>
    </div>

    <div class="cs-media-upload-card" data-dropzone>
      <div class="cs-dropzone-lead">
        <span class="cs-upload-emblem">${icon("upload", 20)}</span>
        <div>
          <strong>Subir imágenes</strong>
          <p class="cs-dropzone-hint">Arrastra archivos PNG, JPEG o WebP de hasta 8 MB, o selecciónalos abajo.</p>
        </div>
      </div>
      <div class="cs-media-upload-controls">
        <label class="cs-prop-field"><span>Categoría de destino</span>
          <select data-upload-kind>
            ${Object.entries(ASSET_CATEGORY_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}
          </select>
        </label>
        <label class="cs-prop-field cs-media-file-picker"><span>Archivos de imagen</span>
          <input type="file" data-upload-input accept="image/png,image/jpeg,image/webp" multiple>
        </label>
        <button type="button" class="btn btn-primary cs-icon-btn" data-upload-btn>${icon("upload", 15)}<span>Subir recursos</span></button>
      </div>
      <p class="cs-media-selection" data-file-selection role="status" hidden></p>
    </div>

    <div class="cs-filter-dock">
      <div class="cs-search-field">
        ${icon("search", 15)}
        <input type="search" data-search placeholder="Buscar recurso por nombre…" aria-label="Buscar recurso">
      </div>
      <div class="cs-seg-pills cs-seg-pills--wrap" data-kind-pills role="group" aria-label="Filtrar por categoría"></div>
    </div>

    <div class="cs-media-grid" data-media-grid></div>
  `;

  const $ = (s) => panel.querySelector(s);
  const dropzone = $("[data-dropzone]");
  const fileInput = $("[data-upload-input]");
  const kindSelect = $("[data-upload-kind]");
  const uploadBtn = $("[data-upload-btn]");
  const selection = $("[data-file-selection]");
  const grid = $("[data-media-grid]");
  const pillsBox = $("[data-kind-pills]");

  let allAssets = [];

  async function loadAssets() {
    grid.innerHTML = `<div class="cs-loading-card cs-empty-span">Cargando biblioteca multimedia…</div>`;
    allAssets = await studioRequest("/assets");
    $("[data-media-total]").textContent = String(allAssets.length);
    renderCategoryPills();
    renderGrid();
  }

  function renderCategoryPills() {
    pillsBox.replaceChildren();
    const counts = new Map();
    for (const a of allAssets) counts.set(a.kind, (counts.get(a.kind) || 0) + 1);
    const items = [["", `Todos (${allAssets.length})`], ...Object.entries(ASSET_CATEGORY_LABELS).map(([k, label]) => [k, `${label} (${counts.get(k) || 0})`])];
    for (const [key, label] of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cs-seg-pill";
      if (activeKind === key) btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", String(activeKind === key));
      btn.dataset.assetFilter = key;
      btn.textContent = label;
      btn.onclick = () => {
        activeKind = key;
        renderCategoryPills();
        renderGrid();
        pillsBox.querySelector(`[data-asset-filter="${key}"]`).focus({ preventScroll: true });
      };
      pillsBox.append(btn);
    }
  }

  async function uploadFiles(fileList) {
    if (uploadBtn.disabled) return;
    const files = Array.from(fileList || []);
    if (!files.length) return notify("Selecciona o arrastra al menos una imagen.", true);
    uploadBtn.disabled = true;
    uploadBtn.querySelector("span").textContent = "Subiendo…";
    try {
      const form = new FormData();
      form.set("kind", kindSelect.value);
      for (const f of files) form.append("files", f);
      const res = await studioRequest("/assets", { method: "POST", body: form });
      const count = res.items ? res.items.length : 1;
      fileInput.value = "";
      fileInput.onchange();
      notify(`${count} recurso${count > 1 ? "s" : ""} subido${count > 1 ? "s" : ""} a la biblioteca.`);
      await loadAssets();
    } catch (err) {
      notify(err.message, true);
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.querySelector("span").textContent = "Subir recursos";
    }
  }

  fileInput.onchange = () => {
    const count = fileInput.files.length;
    selection.hidden = count === 0;
    selection.textContent = count === 1 ? "1 archivo listo para subir" : `${count} archivos listos para subir`;
  };
  uploadBtn.onclick = () => uploadFiles(fileInput.files);
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("is-dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
    uploadFiles(e.dataTransfer.files);
  });

  function renderGrid() {
    const q = $("[data-search]").value.trim().toLowerCase();
    const filtered = allAssets.filter((a) => {
      if (activeKind && a.kind !== activeKind) return false;
      if (q && !a.name.toLowerCase().includes(q)) return false;
      return true;
    });

    grid.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "cs-empty-state cs-empty-state--rich cs-empty-span";
      empty.innerHTML = `
        <span class="cs-empty-ic">${icon("image", 22)}</span>
        <strong>${allAssets.length ? "Sin recursos en esta categoría" : "Biblioteca multimedia vacía"}</strong>
        <p>${allAssets.length ? "Cambia el filtro o sube nuevos archivos arriba para esta categoría." : "Sube fondos, logotipos, firmas o sellos para reutilizarlos desde el editor de plantillas."}</p>
      `;
      grid.append(empty);
      return;
    }

    for (const a of filtered) {
      const card = document.createElement("article");
      card.className = "cs-media-card";
      const dims = a.width && a.height ? `${a.width} × ${a.height} px` : "Dimensiones n/d";
      const isPrivate = a.kind === "signature" || a.kind === "seal";
      card.innerHTML = `
        <div class="cs-media-preview">
          <img src="${assetUrl(a.id)}" alt="" loading="lazy">
          ${isPrivate ? `<span class="cs-media-lock" title="Recurso protegido: solo administradores">${icon("lock", 12)}</span>` : ""}
          <button type="button" class="cs-thumb-hover-btn" data-zoom>${icon("eye", 13)}<span>Ampliar</span></button>
        </div>
        <div class="cs-media-info">
          <strong></strong>
          <div class="cs-media-meta">
            <span>${ASSET_CATEGORY_LABELS[a.kind] || a.kind} · ${(a.mimeType || "image/png").replace("image/", "").toUpperCase()}</span>
            <span>${dims} · ${formatBytes(a.byteSize)}</span>
            <span>${a.usageCount ? `En ${a.usageCount} ${a.usageCount === 1 ? "plantilla" : "plantillas"}` : "Sin usos registrados"}</span>
          </div>
        </div>
        <div class="cs-media-actions">
          <button type="button" class="btn btn-secondary cs-btn-sm cs-icon-btn" data-rename>${icon("edit", 13)}<span>Renombrar</span></button>
          <button type="button" class="cs-card-icon-btn cs-card-icon-btn--danger" data-delete ${a.usageCount > 0 ? "disabled" : ""} title="${a.usageCount > 0 ? "En uso en plantillas o revisiones; no puede eliminarse" : "Eliminar recurso"}">${icon("trash", 14)}</button>
        </div>
      `;

      const name = card.querySelector("strong");
      name.textContent = a.name;
      name.title = a.name;
      card.querySelector("[data-zoom]").setAttribute("aria-label", `Ampliar ${a.name}`);
      card.querySelector("[data-zoom]").onclick = () => openAssetModal(a);

      card.querySelector("[data-rename]").onclick = async () => {
        const nextName = window.prompt("Nuevo nombre del recurso:", a.name);
        if (!nextName || nextName.trim() === a.name) return;
        try {
          await studioRequest(`/assets/${a.id}`, { method: "PATCH", body: { name: nextName.trim() } });
          notify("Recurso renombrado.");
          await loadAssets();
        } catch (err) {
          notify(err.message, true);
        }
      };

      const delBtn = card.querySelector("[data-delete]");
      if (!delBtn.disabled) {
        delBtn.onclick = async () => {
          if (!window.confirm(`¿Eliminar el recurso «${a.name}» de la biblioteca?`)) return;
          try {
            await studioRequest(`/assets/${a.id}`, { method: "DELETE" });
            notify("Recurso eliminado.");
            await loadAssets();
          } catch (err) {
            notify(err.message, true);
          }
        };
      }

      grid.append(card);
    }
  }

  $("[data-search]").oninput = renderGrid;
  await loadAssets();
}
