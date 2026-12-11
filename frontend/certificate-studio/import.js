import { studioRequest } from "./api.js";
import { icon } from "./icons.js";
import { CATEGORY_LABELS } from "./templates-demo.js";
import { renderDocumentThumbnail } from "./thumbnail.js";

const stepLabels = ["Cargar archivo", "Asignar columnas", "Revisar datos", "Confirmar emisión"];
const normalize = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const PAGE_SIZE = 25;

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function formatDocSummary(doc) {
  const w = Number(doc?.width || 297);
  const h = Number(doc?.height || 210);
  const orient = w >= h ? "Horizontal" : "Vertical";
  const isA4 = (Math.abs(w - 297) < 0.5 && Math.abs(h - 210) < 0.5) || (Math.abs(w - 210) < 0.5 && Math.abs(h - 297) < 0.5);
  const isLetter = (Math.abs(w - 279.4) < 0.5 && Math.abs(h - 215.9) < 0.5) || (Math.abs(w - 215.9) < 0.5 && Math.abs(h - 279.4) < 0.5);
  const fmt = isA4 ? "A4" : isLetter ? "Carta" : `${w}×${h} mm`;
  return `${fmt} · ${orient}`;
}

export async function mountImport(panel, state, announce, openGenerate, onSelectTemplate, onOpenTemplates) {
  panel.innerHTML = `<div class="cs-loading-card">Preparando asistente de importación…</div>`;

  let templates = [];
  try {
    templates = await studioRequest("/templates?status=active");
  } catch (err) {
    panel.innerHTML = `<div class="cs-error-card">${icon("alertTriangle", 16)} ${escapeHtml(err.message)}</div>`;
    return;
  }

  if ((!state.template || !state.template.id) && templates.length) {
    const firstFull = await studioRequest(`/templates/${templates[0].id}`).catch(() => null);
    if (firstFull) {
      if (onSelectTemplate) onSelectTemplate(firstFull);
      else state.template = firstFull;
    }
  }

  if (!state.template || !state.template.id) {
    panel.innerHTML = `
      <div class="cs-empty-state cs-empty-state--rich">
        <div class="cs-empty-ic">${icon("upload", 24)}</div>
        <strong>No hay plantillas activas disponibles para importar</strong>
        <p>Crea y guarda una plantilla desde <em>Mis plantillas</em> o el editor visual para habilitar el asistente de importación de participantes.</p>
        ${onOpenTemplates ? `<button type="button" class="btn btn-primary cs-btn-sm cs-icon-btn" data-go-templates>${icon("grid", 14)}<span>Ir a Mis plantillas</span></button>` : ""}
      </div>
    `;
    panel.querySelector("[data-go-templates]")?.addEventListener("click", onOpenTemplates);
    return;
  }

  const template = state.template;
  const pickerTemplates = templates.some((t) => t.id === template.id)
    ? templates
    : [template, ...templates];
  const { fields } = template.document;
  const hasQr = (template.document.layers || []).some((l) => l.type === "qr" && l.visible !== false);
  const pageInfo = formatDocSummary(template.document);
  const revision = { templateId: template.id, revision: template.revision };
  let headers = [];
  let rawRows = [];
  let sheets = [];
  let selectedSheet = null;
  let detectedDelimiter = null;
  let uploadedFile = null;
  let validated = [];
  let selectedRows = new Set();
  let current = 0;
  let tableSearch = "";
  let rowFilter = "all"; // all | errors | duplicates
  let sortField = "";
  let sortDir = 1;
  let tablePage = 1;
  let activeDraftId = null;

  panel.innerHTML = `
    <div class="cs-section-head">
      <div>
        <h2>Importar participantes</h2>
        <p class="cs-templates-subtitle">
          Carga hasta 1.000 participantes en un archivo CSV o Excel de hasta 5 MB.
        </p>
      </div>
    </div>

    <div class="cs-tpl-selector-card">
      <div class="cs-tpl-selector-thumb" data-tpl-mini-thumb></div>
      <div class="cs-tpl-selector-main">
        <div class="cs-tpl-selector-top">
          <label class="cs-prop-field cs-tpl-selector-field">
            <span>Plantilla de destino para la importación</span>
            <select data-tpl-picker aria-label="Seleccionar plantilla para importar">
              ${pickerTemplates.map((t) => `<option value="${t.id}" ${t.id === template.id ? "selected" : ""}>${escapeHtml(t.name)} (rev. ${t.revision})</option>`).join("")}
            </select>
          </label>
        </div>
        <div class="cs-tpl-selector-meta">
          <span class="cs-badge cs-badge--cat">${escapeHtml(CATEGORY_LABELS[template.category] || "General")}</span>
          <span class="cs-inline-pill">${escapeHtml(pageInfo)} · rev. ${template.revision}</span>
          <span class="cs-inline-pill">${fields.length} campo${fields.length === 1 ? "" : "s"} dinámico${fields.length === 1 ? "" : "s"}</span>
          ${hasQr
            ? `<span class="cs-qr-status-pill is-ready">${icon("shieldCheck", 13)} QR verificable listo</span>`
            : `<span class="cs-qr-status-pill is-missing">${icon("alertTriangle", 13)} Falta capa QR visible</span>`}
        </div>
        <div class="cs-import-models" data-tour-id="excel.modelo" aria-label="Descargar modelos para la plantilla seleccionada">
          <a class="cs-text-action" href="/api/certificate-studio/admin/templates/${template.id}/sample-csv">${icon("download", 14)} Modelo CSV</a>
          <a class="cs-text-action" href="/api/certificate-studio/admin/templates/${template.id}/sample-xlsx">${icon("download", 14)} Modelo Excel</a>
        </div>
      </div>
    </div>

    <div class="cs-draft-banner" data-import-draft-banner hidden>
      <div class="cs-draft-banner-text">
        <span class="cs-draft-ic">${icon("clock", 16)}</span>
        <span data-import-draft-label>Tienes un borrador de importación guardado para esta plantilla.</span>
      </div>
      <div class="cs-actions">
        <button type="button" class="btn btn-primary cs-btn-sm" data-load-draft>Recuperar borrador</button>
        <button type="button" class="btn btn-secondary cs-btn-sm" data-delete-draft>Descartar</button>
      </div>
    </div>

    <nav data-nav class="cs-import-stepper" aria-label="Pasos de importación"></nav>

    <section data-step class="cs-step-panel">
      <div class="cs-dropzone cs-import-dropzone" data-file-drop>
        <div class="cs-upload-emblem">${icon("upload", 24)}</div>
        <h3 class="cs-dropzone-title">Arrastra tu archivo aquí</h3>
        <label class="cs-file-label" data-tour-id="excel.archivo">
          ${icon("upload", 15)} Seleccionar CSV o Excel
          <input type="file" accept=".csv,.xlsx">
        </label>
        <p class="cs-dropzone-sub">CSV en UTF-8 o Excel .xlsx con una o varias hojas.</p>
        <div data-sheet-picker hidden class="cs-sheet-picker"></div>
        <div class="cs-file-meta" data-file-meta></div>
      </div>
    </section>

    <section data-step hidden class="cs-step-panel" data-tour-id="excel.estado-mapeo">
      <div class="cs-step-intro">
        <h3>Asignación de columnas a campos del certificado</h3>
        <p class="cs-templates-subtitle">Vincula cada campo dinámico con una columna del archivo o establece un valor constante aplicable a todo el lote.</p>
      </div>
      <div class="cs-mapping-grid" data-mapping data-tour-id="excel.mapeo"></div>
    </section>

    <section data-step hidden class="cs-step-panel" data-tour-id="excel.estado-validacion">
      <div class="cs-import-stats-strip" data-import-stats></div>
      <div class="cs-filter-dock cs-filter-dock--tight">
        <div class="cs-search-field">
          <span class="cs-search-ic">${icon("search", 15)}</span>
          <input type="search" class="cs-filter-search" data-sheet-search placeholder="Buscar participante, fila o valor…" aria-label="Buscar en tabla">
        </div>
        <div class="cs-seg-pills" data-row-filter role="group" aria-label="Filtrar filas">
          <button type="button" class="cs-seg-pill is-active" data-rf="all">Todas</button>
          <button type="button" class="cs-seg-pill" data-rf="errors">Con errores</button>
          <button type="button" class="cs-seg-pill" data-rf="duplicates">Duplicados</button>
        </div>
        <div class="cs-actions">
          <button type="button" class="btn btn-secondary cs-btn-sm" data-trim-all>Limpiar espacios</button>
          <button type="button" class="btn btn-secondary cs-btn-sm" data-add-row>${icon("plus", 14)} Añadir fila</button>
          <button type="button" class="btn btn-secondary cs-btn-sm" data-revalidate data-tour-id="excel.validar">${icon("check", 14)} Revalidar</button>
        </div>
      </div>
      <div data-validation></div>
      <div class="cs-pagination" data-pagination></div>
    </section>

    <section data-step hidden class="cs-step-panel" data-tour-id="excel.estado-resumen">
      <div class="cs-step-intro">
        <h3>Resumen previo a la emisión</h3>
        <p class="cs-templates-subtitle">Verifica los indicadores finales y confirma la lista para pasar al módulo de generación de certificados.</p>
      </div>
      <div class="cs-kpi-grid cs-kpi-grid--compact" data-summary-kpis></div>
      <div data-preview></div>
    </section>

    <div class="cs-step-footer">
      <button class="btn btn-secondary" type="button" data-prev>Anterior</button>
      <button type="button" class="btn btn-secondary cs-btn-sm cs-icon-btn" data-save-draft hidden>${icon("save", 14)}<span>Guardar borrador</span></button>
      <button class="btn btn-primary" type="button" data-next data-tour-id="excel.confirmar">Continuar</button>
    </div>
  `;

  const $ = (selector) => panel.querySelector(selector);
  const miniThumb = $("[data-tpl-mini-thumb]");
  if (miniThumb) miniThumb.append(renderDocumentThumbnail(template.document, { widthPx: 112, maxHeightPx: 74, samplePreview: true }));
  const tplPicker = $("[data-tpl-picker]");
  if (tplPicker) {
    tplPicker.onchange = async () => {
      tplPicker.disabled = true;
      try {
        const full = await studioRequest(`/templates/${tplPicker.value}`);
        if (onSelectTemplate) onSelectTemplate(full);
        else state.template = full;
        await mountImport(panel, state, announce, openGenerate, onSelectTemplate, onOpenTemplates);
      } catch (err) {
        announce(err.message, true);
        tplPicker.disabled = false;
      }
    };
  }
  const previous = $("[data-prev]");
  const next = $("[data-next]");
  const fileInput = $('input[type="file"]');
  const dropzone = $("[data-file-drop]");
  const saveDraftBtn = $("[data-save-draft]");
  const stepNav = $("[data-nav]");

  const wizard = window.createWizardStepper({
    navContainer: stepNav,
    panels: panel.querySelectorAll("[data-step]"),
    steps: stepLabels.map((label) => ({ label, shortLabel: label })),
    allowFreeNavigation: false,
    scrollEnabled: false,
    compact: true,
    hideDirtyPill: true,
    validateStep: () => false,
    onStepChange(index) {
      current = index;
      previous.disabled = index === 0;
      next.textContent = index === 3 ? "Confirmar participantes" : "Continuar";
      saveDraftBtn.hidden = index < 2 || !validated.length;
      stepNav.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
      if (stepNav.getBoundingClientRect().top < (document.getElementById("topbar")?.getBoundingClientRect().bottom || 0)) {
        stepNav.scrollIntoView({ block: "start", behavior: "instant" });
      }
    },
  });
  previous.disabled = true;
  previous.onclick = () => wizard.prev();

  // Check existing server draft for this admin + template
  studioRequest(`/import-drafts?templateId=${template.id}`).then((draft) => {
    if (!draft?.payload?.participants?.length) return;
    activeDraftId = draft.id;
    const banner = $("[data-import-draft-banner]");
    banner.hidden = false;
    $("[data-import-draft-label]").textContent = `Borrador guardado: ${draft.payload.participants.length} participantes (${draft.payload.fileName || "lista"}).`;
    $("[data-load-draft]").onclick = async () => {
      try {
        const checked = await studioRequest("/imports/validate", {
          method: "POST",
          body: { ...revision, participants: draft.payload.participants },
        });
        validated = checked;
        selectedRows = new Set(validated.map((_, i) => i));
        banner.hidden = true;
        renderValidationTable();
        wizard.goTo(2, { bypassValidation: true, scroll: false });
        announce(`Borrador recuperado (${validated.length} participantes).`);
      } catch (err) {
        announce(err.message, true);
      }
    };
    $("[data-delete-draft]").onclick = async () => {
      await studioRequest(`/import-drafts/${draft.id}`, { method: "DELETE" }).catch(() => {});
      activeDraftId = null;
      banner.hidden = true;
    };
  }).catch(() => {});

  saveDraftBtn.onclick = async () => {
    saveDraftBtn.disabled = true;
    try {
      const participants = validated.filter((_, i) => selectedRows.has(i)).map(({ values }) => values);
      const saved = await studioRequest("/import-drafts", {
        method: "PUT",
        body: {
          templateId: template.id,
          revision: template.revision,
          payload: {
            step: current,
            fileName: uploadedFile?.name || "borrador",
            participants,
          },
        },
      });
      activeDraftId = saved.id;
      announce("Borrador de importación guardado temporalmente (expira en 7 días).");
    } catch (err) {
      announce(err.message, true);
    } finally {
      saveDraftBtn.disabled = false;
    }
  };

  function showFileMeta(text) {
    const el = $("[data-file-meta]");
    if (!text) {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = `<span class="cs-file-pill">${icon("check", 14)} ${escapeHtml(text)}</span>`;
  }

  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("is-dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
    if (e.dataTransfer.files?.length) {
      fileInput.files = e.dataTransfer.files;
      uploadedFile = e.dataTransfer.files[0];
      showFileMeta(`Archivo listo: ${uploadedFile.name} (${(uploadedFile.size / 1024).toFixed(1)} KB)`);
    }
  });
  fileInput.onchange = () => {
    uploadedFile = fileInput.files[0] || null;
    showFileMeta(uploadedFile ? `Archivo listo: ${uploadedFile.name} (${(uploadedFile.size / 1024).toFixed(1)} KB)` : "");
  };

  async function parseUploadedFile(sheetName = null) {
    const f = uploadedFile || fileInput.files[0];
    if (!f) throw new Error("Selecciona un archivo CSV o Excel (.xlsx).");
    const body = new FormData();
    body.append("file", f);
    if (sheetName) body.append("sheet", sheetName);
    const res = await studioRequest("/imports", { method: "POST", body });
    headers = res.headers;
    rawRows = res.rows;
    sheets = res.sheets || [];
    selectedSheet = res.selectedSheet || null;
    detectedDelimiter = res.delimiter || null;

    const picker = $("[data-sheet-picker]");
    if (sheets.length > 1) {
      picker.hidden = false;
      picker.innerHTML = `<label class="cs-sheet-picker-label"><span>Hoja de Excel</span><select data-sheet-select>${sheets.map((s) => `<option value="${escapeHtml(s)}" ${s === selectedSheet ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}</select></label>`;
      picker.querySelector("[data-sheet-select]").onchange = async (ev) => {
        try {
          await parseUploadedFile(ev.target.value);
          setMapping();
          announce(`Hoja «${ev.target.value}» cargada (${rawRows.length} filas).`);
        } catch (err) {
          announce(err.message, true);
        }
      };
    } else {
      picker.hidden = true;
    }

    const delimLabel = detectedDelimiter === ";" ? "punto y coma (;)" : detectedDelimiter === "\t" ? "tabulación" : detectedDelimiter === "," ? "coma (,)" : "Excel";
    showFileMeta(`${f.name} · ${rawRows.length} filas · ${headers.length} columnas · ${delimLabel}${selectedSheet ? ` · Hoja: ${selectedSheet}` : ""}`);
  }

  function setMapping() {
    const mappingEl = $("[data-mapping]");
    mappingEl.replaceChildren();
    for (const field of fields) {
      const card = document.createElement("div");
      card.className = "cs-map-card";

      const head = document.createElement("div");
      head.className = "cs-map-card-head";
      const titleWrap = document.createElement("div");
      titleWrap.className = "cs-map-card-title";
      titleWrap.innerHTML = `<strong>${escapeHtml(field.label)}</strong><code class="cs-field-key">{${escapeHtml(field.key)}}</code>`;
      const reqBadge = document.createElement("span");
      reqBadge.className = `cs-badge ${field.required ? "cs-badge--burgundy" : "cs-badge--archived"}`;
      reqBadge.textContent = field.required ? "Obligatorio" : "Opcional";
      head.append(titleWrap, reqBadge);

      const select = document.createElement("select");
      select.dataset.field = field.key;
      select.add(new Option("Sin asignar (o usar constante)", ""));
      const candidates = new Set([normalize(field.key), normalize(field.label)]);
      if (field.key === "nombre") { candidates.add("nombrecompleto"); candidates.add("participante"); candidates.add("estudiante"); }
      const match = headers.findIndex((name) => candidates.has(normalize(name)));
      headers.forEach((name, i) => select.add(new Option(`${i + 1}. ${name}`, String(i), false, match === i)));

      const constInp = document.createElement("input");
      constInp.type = "text";
      constInp.dataset.constant = field.key;
      constInp.maxLength = 500;
      constInp.placeholder = "Valor constante opcional para todos";

      const sampleBox = document.createElement("div");
      sampleBox.className = "cs-map-samples";
      const updateSamples = () => {
        if (select.value !== "") {
          const idx = Number(select.value);
          const examples = rawRows.slice(0, 3).map((r) => r[idx]).filter(Boolean);
          card.classList.add("is-mapped");
          sampleBox.innerHTML = examples.length
            ? `<span class="cs-map-sample-lbl">Muestra:</span> ${examples.map((ex) => `<span class="cs-sample-chip">${escapeHtml(ex)}</span>`).join("")}`
            : `<span class="cs-map-sample-lbl">Sin valores de muestra en las primeras filas.</span>`;
        } else if (constInp.value.trim()) {
          card.classList.add("is-mapped");
          sampleBox.innerHTML = `<span class="cs-map-sample-lbl">Constante:</span> <span class="cs-sample-chip">${escapeHtml(constInp.value.trim())}</span>`;
        } else {
          card.classList.remove("is-mapped");
          sampleBox.innerHTML = `<span class="cs-map-sample-lbl">Sin asignar</span>`;
        }
      };
      select.onchange = updateSamples;
      constInp.oninput = updateSamples;
      updateSamples();

      const lbl1 = document.createElement("label");
      lbl1.className = "cs-prop-field";
      const sp1 = document.createElement("span");
      sp1.textContent = "Columna del archivo";
      lbl1.append(sp1, select);

      const lbl2 = document.createElement("label");
      lbl2.className = "cs-prop-field";
      const sp2 = document.createElement("span");
      sp2.textContent = "Valor constante (opcional)";
      lbl2.append(sp2, constInp);

      card.append(head, lbl1, lbl2, sampleBox);
      mappingEl.append(card);
    }
  }

  function renderImportStats() {
    const total = validated.length;
    const errCount = validated.filter((i) => i.errors.length > 0).length;
    const dupCount = validated.filter((i) => i.errors.some((e) => e.includes("Duplicado"))).length;
    const okCount = total - errCount;
    const selCount = selectedRows.size;
    $("[data-import-stats]").innerHTML = `
      <span class="cs-stat-pill">Total: <strong>${total}</strong></span>
      <span class="cs-stat-pill cs-stat-pill--ok">Correctas: <strong>${okCount}</strong></span>
      <span class="cs-stat-pill ${errCount ? "cs-stat-pill--err" : ""}">Con errores: <strong>${errCount}</strong></span>
      <span class="cs-stat-pill ${dupCount ? "cs-stat-pill--warn" : ""}">Duplicados: <strong>${dupCount}</strong></span>
      <span class="cs-stat-pill cs-stat-pill--navy">Seleccionadas: <strong>${selCount}</strong></span>
    `;
  }

  function renderValidationTable() {
    renderImportStats();
    const container = $("[data-validation]");
    const pagBox = $("[data-pagination]");
    const q = tableSearch.trim().toLowerCase();

    let indexed = validated.map((item, idx) => ({ item, idx }));
    if (rowFilter === "errors") {
      indexed = indexed.filter(({ item }) => item.errors.length > 0);
    } else if (rowFilter === "duplicates") {
      indexed = indexed.filter(({ item }) => item.errors.some((e) => e.includes("Duplicado")));
    }
    if (q) {
      indexed = indexed.filter(({ item }) =>
        Object.values(item.values).some((v) => String(v).toLowerCase().includes(q)) ||
        String(item.row).includes(q)
      );
    }
    if (sortField) {
      indexed.sort((a, b) => String(a.item.values[sortField] || "").localeCompare(String(b.item.values[sortField] || ""), "es") * sortDir);
    }

    const totalPages = Math.max(1, Math.ceil(indexed.length / PAGE_SIZE));
    tablePage = Math.min(tablePage, totalPages);
    const slice = indexed.slice((tablePage - 1) * PAGE_SIZE, tablePage * PAGE_SIZE);

    const wrapper = document.createElement("div");
    wrapper.className = "cs-table";
    const table = document.createElement("table");
    table.className = "cs-rows";
    const thead = table.createTHead().insertRow();

    const chkAll = Object.assign(document.createElement("input"), {
      type: "checkbox",
      checked: validated.length > 0 && selectedRows.size === validated.length,
      title: "Seleccionar o deseleccionar todas las filas",
    });
    chkAll.onchange = () => {
      if (chkAll.checked) selectedRows = new Set(validated.map((_, i) => i));
      else selectedRows.clear();
      renderValidationTable();
    };
    const thChk = document.createElement("th");
    thChk.append(chkAll);
    thead.append(thChk);

    const thRow = document.createElement("th");
    thRow.textContent = "Fila";
    thead.append(thRow);

    for (const f of fields) {
      const th = document.createElement("th");
      const sortBtn = document.createElement("button");
      sortBtn.type = "button";
      sortBtn.className = "cs-th-sort";
      sortBtn.textContent = f.label + (sortField === f.key ? (sortDir > 0 ? " ↑" : " ↓") : "");
      sortBtn.onclick = () => {
        if (sortField === f.key) sortDir *= -1;
        else { sortField = f.key; sortDir = 1; }
        renderValidationTable();
      };
      th.append(sortBtn);
      thead.append(th);
    }
    for (const label of ["Estado", "Acción"]) {
      const th = document.createElement("th");
      th.textContent = label;
      thead.append(th);
    }

    const tbody = table.createTBody();
    for (const { item, idx } of slice) {
      const tr = tbody.insertRow();
      const hasErr = item.errors.length > 0;
      const isDup = item.errors.some((e) => e.includes("Duplicado"));
      if (hasErr) tr.classList.add(isDup ? "cs-row-dup" : "cs-row-err");
      if (!selectedRows.has(idx)) tr.classList.add("cs-row-excluded");

      const cChk = tr.insertCell();
      const cb = Object.assign(document.createElement("input"), { type: "checkbox", checked: selectedRows.has(idx) });
      cb.onchange = () => {
        if (cb.checked) selectedRows.add(idx);
        else selectedRows.delete(idx);
        tr.classList.toggle("cs-row-excluded", !cb.checked);
        renderImportStats();
      };
      cChk.append(cb);
      tr.insertCell().textContent = item.row;

      for (const f of fields) {
        const td = tr.insertCell();
        const inp = document.createElement("input");
        inp.value = item.values[f.key] ?? "";
        inp.maxLength = f.key === "nombre" ? 160 : 500;
        inp.setAttribute("aria-label", `Fila ${item.row}, ${f.label}`);
        inp.oninput = () => { item.values[f.key] = inp.value; };
        td.append(inp);
      }

      const statusCell = tr.insertCell();
      statusCell.innerHTML = hasErr
        ? `<span class="cs-badge ${isDup ? "cs-badge--amber" : "cs-badge--revoked"}">${escapeHtml(item.errors.join(" "))}</span>`
        : `<span class="cs-badge cs-badge--active">Correcta</span>`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-secondary cs-btn-sm";
      delBtn.textContent = "Descartar";
      delBtn.onclick = () => {
        validated.splice(idx, 1);
        selectedRows = new Set(validated.map((_, i) => i));
        renderValidationTable();
      };
      tr.insertCell().append(delBtn);
    }

    wrapper.append(table);
    container.replaceChildren(wrapper);

    pagBox.replaceChildren();
    if (totalPages > 1) {
      const prevP = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-secondary cs-btn-sm", textContent: "Anterior", disabled: tablePage <= 1 });
      const info = Object.assign(document.createElement("span"), { textContent: `Página ${tablePage} de ${totalPages} (${indexed.length} filas)` });
      const nextP = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-secondary cs-btn-sm", textContent: "Siguiente", disabled: tablePage >= totalPages });
      prevP.onclick = () => { tablePage -= 1; renderValidationTable(); };
      nextP.onclick = () => { tablePage += 1; renderValidationTable(); };
      pagBox.append(prevP, info, nextP);
    }
  }

  function renderPreviewStep(activeList) {
    const total = validated.length;
    const excluded = total - activeList.length;
    const invalidCount = activeList.filter((i) => i.errors.length).length;
    const dupCount = activeList.filter((i) => i.errors.some((e) => e.includes("Duplicado"))).length;
    const readyCount = activeList.length - invalidCount;

    $("[data-summary-kpis]").innerHTML = `
      <article class="cs-kpi-card cs-kpi-card--navy">
        <div class="cs-kpi-top"><span class="cs-kpi-label">Registros cargados</span><span class="cs-kpi-ic">${icon("upload", 15)}</span></div>
        <strong class="cs-kpi-value">${total}</strong>
        <span class="cs-kpi-sub">${excluded} excluidos de la selección</span>
      </article>
      <article class="cs-kpi-card cs-kpi-card--emerald">
        <div class="cs-kpi-top"><span class="cs-kpi-label">Listos para emitir</span><span class="cs-kpi-ic">${icon("shieldCheck", 15)}</span></div>
        <strong class="cs-kpi-value">${readyCount}</strong>
        <span class="cs-kpi-sub">Validados sin errores</span>
      </article>
      <article class="cs-kpi-card cs-kpi-card--amber">
        <div class="cs-kpi-top"><span class="cs-kpi-label">Duplicados</span><span class="cs-kpi-ic">${icon("alertTriangle", 15)}</span></div>
        <strong class="cs-kpi-value">${dupCount}</strong>
        <span class="cs-kpi-sub">Detectados en la selección</span>
      </article>
      <article class="cs-kpi-card cs-kpi-card--burgundy">
        <div class="cs-kpi-top"><span class="cs-kpi-label">Inválidos</span><span class="cs-kpi-ic">${icon("close", 15)}</span></div>
        <strong class="cs-kpi-value">${invalidCount}</strong>
        <span class="cs-kpi-sub">Requieren corrección</span>
      </article>
    `;

    const container = $("[data-preview]");
    const wrapper = document.createElement("div");
    wrapper.className = "cs-table";
    const table = document.createElement("table");
    table.className = "cs-rows";
    const thead = table.createTHead().insertRow();
    for (const text of ["Fila", ...fields.map((f) => f.label)]) {
      const th = document.createElement("th");
      th.textContent = text;
      thead.append(th);
    }
    const tbody = table.createTBody();
    for (const item of activeList.slice(0, 50)) {
      const tr = tbody.insertRow();
      tr.insertCell().textContent = item.row;
      for (const f of fields) tr.insertCell().textContent = item.values[f.key] ?? "";
    }
    wrapper.append(table);
    if (activeList.length > 50) {
      const note = document.createElement("p");
      note.className = "cs-templates-subtitle";
      note.textContent = `Mostrando los primeros 50 de ${activeList.length} participantes confirmados.`;
      container.replaceChildren(wrapper, note);
    } else {
      container.replaceChildren(wrapper);
    }
  }

  $("[data-sheet-search]").oninput = (ev) => { tableSearch = ev.target.value; tablePage = 1; renderValidationTable(); };
  $("[data-row-filter]").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-rf]");
    if (!btn) return;
    rowFilter = btn.dataset.rf;
    for (const b of panel.querySelectorAll("[data-rf]")) b.classList.toggle("is-active", b === btn);
    tablePage = 1;
    renderValidationTable();
  });
  $("[data-trim-all]").onclick = () => {
    for (const item of validated) {
      for (const f of fields) item.values[f.key] = String(item.values[f.key] ?? "").replace(/\s+/gu, " ").trim();
    }
    renderValidationTable();
    announce("Espacios innecesarios limpiados en todas las celdas.");
  };
  $("[data-add-row]").onclick = () => {
    const nextRow = (validated.reduce((m, r) => Math.max(m, r.row), 1) || 1) + 1;
    validated.push({ row: nextRow, values: Object.fromEntries(fields.map((f) => [f.key, ""])), errors: [] });
    selectedRows.add(validated.length - 1);
    renderValidationTable();
  };
  $("[data-revalidate]").onclick = async () => {
    try {
      const checked = await studioRequest("/imports/validate", {
        method: "POST",
        body: { ...revision, participants: validated.map(({ values }) => values) },
      });
      validated = checked.map((item, i) => ({ ...item, row: validated[i].row }));
      renderValidationTable();
      announce("Validación actualizada.");
    } catch (err) {
      announce(err.message, true);
    }
  };

  const advance = () => wizard.goTo(current + 1, { bypassValidation: true, scroll: false });
  const received = state.farolBatch;
  if (received) {
    state.farolBatch = null;
    if (received.template.id === revision.templateId && received.template.revision === revision.revision) {
      headers = received.headers;
      rawRows = received.rows;
      showFileMeta(`CSV recibido de Farol · ${rawRows.length} filas`);
      setMapping();
      advance();
      announce("Lote recibido de Farol. Revisa la asignación de columnas para continuar.");
    }
  }
  next.onclick = async () => {
    next.disabled = true;
    previous.disabled = true;
    announce("");
    try {
      if (current === 0) {
        await parseUploadedFile();
        setMapping();
      } else if (current === 1) {
        const mapping = Object.fromEntries([...panel.querySelectorAll("[data-field]")]
          .filter((select) => select.value !== "").map((select) => [select.dataset.field, Number(select.value)]));
        const constants = Object.fromEntries([...panel.querySelectorAll("[data-constant]")]
          .filter((inp) => inp.value.trim() !== "").map((inp) => [inp.dataset.constant, inp.value.trim()]));
        const missing = fields.filter((field) => field.required && !Object.hasOwn(mapping, field.key) && !Object.hasOwn(constants, field.key));
        if (missing.length) throw new Error(`Asigna o define constante para: ${missing.map(({ label }) => label).join(", ")}.`);
        validated = await studioRequest("/imports/map", { method: "POST", body: { ...revision, rows: rawRows, mapping, constants } });
        selectedRows = new Set(validated.map((_, i) => i));
        rowFilter = "all";
        for (const b of panel.querySelectorAll("[data-rf]")) b.classList.toggle("is-active", b.dataset.rf === "all");
        tablePage = 1;
        renderValidationTable();
      } else if (current === 2) {
        const activeList = validated.filter((_, i) => selectedRows.has(i));
        if (!activeList.length) throw new Error("Selecciona al menos un participante para continuar.");
        const checked = await studioRequest("/imports/validate", {
          method: "POST",
          body: { ...revision, participants: activeList.map(({ values }) => values) },
        });
        const merged = checked.map((item, idx) => ({ ...item, row: activeList[idx].row }));
        let cursor = 0;
        validated = validated.map((orig, idx) => (selectedRows.has(idx) ? merged[cursor++] : orig));
        renderValidationTable();
        if (merged.some(({ errors }) => errors.length)) throw new Error("Corrige o excluye las filas con errores antes de continuar.");
        renderPreviewStep(merged);
      } else {
        if (state.template !== template) throw new Error("La revisión cambió. Vuelve a importar los participantes.");
        const activeList = validated.filter((_, i) => selectedRows.has(i));
        state.participants = activeList.map(({ values }) => values);
        if (activeDraftId) {
          studioRequest(`/import-drafts/${activeDraftId}`, { method: "DELETE" }).catch(() => {});
        }
        openGenerate();
        return;
      }
      advance();
    } catch (error) {
      announce(error.message, true);
    } finally {
      next.disabled = false;
      previous.disabled = current === 0;
    }
  };
}
