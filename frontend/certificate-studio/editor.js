import { fitLayerGeometry, layerBounds, locksAspect, MAX_LAYER_MM, resizeLayer, resizeLayerGroup } from "./layer-geometry.js";
import { SYSTEM_FIELDS, systemField, VERIFICATION_CODE_FIELD } from "./system-fields.js";
import { assetUrl, studioRequest } from "./api.js";
import { icon, qrPreviewSvg, sampleValueForField } from "./icons.js";
import { CATEGORY_LABELS, FONT_CATALOG, FONT_CSS_MAP } from "./templates-demo.js";

const PAGE_SIZES = { a4: [297, 210], letter: [279.4, 215.9] };
const LAYER_LABELS = { text: "Texto", field: "Campo dinámico", image: "Imagen", shape: "Forma", qr: "Código QR" };
const IMAGE_ROLE_LABELS = {
  image: "Imagen", logo: "Logotipo", signature: "Firma", seal: "Sello",
  background: "Fondo", frame: "Marco", decorative: "Decorativo",
};
const BG_SWATCHES = ["#fdfcf8", "#ffffff", "#faf6f0", "#f4f7fb", "#eef2f7", "#14213D", "#7A1F2B"];
const DEFAULT_TYPOGRAPHY = {
  font: "montserrat", size: 20, bold: false, italic: false,
  color: "#14213D", align: "center", lineHeight: 1.2, letterSpacing: 0, autoFit: true,
};
const editors = new WeakMap();
const WORKSPACE_KEY = "cs_editor_workspace";

const round1 = (value) => Math.round(value * 10) / 10;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function defaultLayerName(item, fields = []) {
  if (item.name && item.name.trim()) return item.name.trim();
  if (item.type === "text") {
    const snippet = (item.text || "").replace(/\s+/g, " ").trim();
    return snippet ? snippet.slice(0, 28) + (snippet.length > 28 ? "…" : "") : "Texto";
  }
  if (item.type === "field") {
    const def = systemField(item.field) || fields.find((f) => f.key === item.field);
    return def ? `Campo: ${def.label}` : `Campo: ${item.field}`;
  }
  if (item.type === "shape") {
    const map = { rectangle: "Rectángulo", ellipse: "Elipse", line: "Línea", diamond: "Rombo", frame: "Marco doble" };
    return map[item.shape] || "Forma";
  }
  if (item.type === "image") return IMAGE_ROLE_LABELS[item.role] || "Imagen";
  return LAYER_LABELS[item.type] || "Capa";
}

function layerIconName(item) {
  if (item.type === "image") {
    if (item.role === "signature") return "signature";
    if (item.role === "seal") return "seal";
    return "image";
  }
  return item.type;
}

function makeControl(labelText, inputEl, { inline = false, title = "" } = {}) {
  const wrapper = document.createElement("label");
  wrapper.className = inline ? "cs-prop-inline" : "cs-prop-field";
  if (title) wrapper.title = title;
  const span = document.createElement("span");
  span.textContent = labelText;
  wrapper.append(inline ? inputEl : span, inline ? span : inputEl);
  return wrapper;
}

function makeSelect(items, selectedValue) {
  const select = document.createElement("select");
  for (const [value, label] of items) select.add(new Option(label, value, false, String(value) === String(selectedValue)));
  return select;
}

function normalizePage(raw) {
  const page = structuredClone(raw);
  if (page.backgroundAssetId === undefined) page.backgroundAssetId = null;
  if (page.backgroundOpacity === undefined) page.backgroundOpacity = 1;
  if (page.bleedMm === undefined) page.bleedMm = 0;
  return page;
}

function draftStorageKey(template) {
  return `cs_editor_draft_${template?.id || "new"}`;
}

export function mountEditor(panel, state, announce, setTemplate, { onExpandChange, fullscreenTarget } = {}) {
  const existing = editors.get(panel);
  if (existing?.template === state.template && existing?.versionToken === state.editorVersionToken) return;
  existing?.cleanup?.();

  let page = state.template
    ? normalizePage(state.template.document)
    : {
      width: 297,
      height: 210,
      background: "#ffffff",
      backgroundAssetId: null,
      backgroundOpacity: 1,
      bleedMm: 0,
      fields: [{ key: "nombre", label: "Nombre del participante", required: true }],
      layers: [],
    };
  let templateCategory = state.template?.category || "general";
  let templateIsDemo = Boolean(state.template?.isDemo);

  const history = [];
  const future = [];
  let selectedIds = new Set();
  let clipboard = [];
  let assets = [];
  let scale = 1;
  let zoomMode = "fit";
  let showGuides = true;
  let showRulers = true;
  let snapEnabled = true;
  let previewMode = false;
  let expandedMode = false;
  let activeDrawer = null;
  let mobileInspectorTab;
  let dragLayerId = null;
  let customGuides = { v: [], h: [] };
  let spacePressed = false;
  let dirty = false;
  let propsCollapsed = false;
  let layersCollapsed = false;
  const collapsedPropertyGroups = new Set();
  let showShortcuts = false;
  let contextMenuEl = null;
  let changeVersion = 0;
  let isSaving = false;
  let pointerCaptured = false;
  let wasFullscreen = false;
  let fullscreenPending = false;
  let layout = { toolsCollapsed: false, inspectorCollapsed: false, inspectorWidth: 308, propertiesShare: 56 };
  try {
    const saved = JSON.parse(localStorage.getItem(WORKSPACE_KEY));
    if (saved) layout = {
      toolsCollapsed: saved.toolsCollapsed === true,
      inspectorCollapsed: saved.inspectorCollapsed === true,
      inspectorWidth: clamp(Number(saved.inspectorWidth) || 308, 244, 440),
      propertiesShare: clamp(Number(saved.propertiesShare) || 56, 25, 75),
    };
  } catch {}

  panel.innerHTML = `
    <div class="cs-studio-shell">
      <div class="cs-draft-banner" data-draft-banner hidden>
        <span>Se encontró un borrador local sin guardar de esta plantilla.</span>
        <div class="cs-actions">
          <button type="button" class="btn btn-primary cs-btn-sm" data-recover-draft>Recuperar borrador</button>
          <button type="button" class="btn btn-secondary cs-btn-sm" data-discard-draft>Descartar</button>
        </div>
      </div>
      <form class="cs-editor-topbar" data-main-form>
        <div class="cs-topbar-group cs-topbar-title">
          <input name="name" class="cs-name-input" required maxlength="160" placeholder="Nombre de la plantilla" title="Nombre de la plantilla de certificado" aria-label="Nombre de la plantilla">
          <span class="cs-save-status" data-save-status role="status"></span>
        </div>
        <div class="cs-topbar-group">
          <button class="btn btn-primary cs-icon-btn cs-btn-save" data-tour-id="certificado.guardar" type="submit" title="Guardar plantilla (Ctrl+S)">
            ${icon("save", 16)}<span>Guardar</span>
          </button>
          <span class="cs-divider" aria-hidden="true"></span>
          <button class="cs-tool-btn" type="button" data-action="undo" title="Deshacer (Ctrl+Z)" aria-label="Deshacer">${icon("undo", 16)}</button>
          <button class="cs-tool-btn" type="button" data-action="redo" title="Rehacer (Ctrl+Y)" aria-label="Rehacer">${icon("redo", 16)}</button>
          <span class="cs-divider" aria-hidden="true"></span>
          <button class="cs-tool-btn cs-tool-btn--label" type="button" data-drawer-toggle="document" data-tour-id="certificado.formato" aria-label="Documento" title="Formato, sangrado, márgenes, reglas y exportación de prueba">
            ${icon("document", 16)}<span>Documento</span>
          </button>
          <button class="cs-tool-btn cs-tool-btn--label" type="button" data-action="preview" data-tour-id="certificado.previa" aria-pressed="false" aria-label="Vista previa" title="Alternar vista previa con datos ficticios">
            ${icon("eye", 16)}<span>Vista previa</span>
          </button>
        </div>
        <div class="cs-topbar-group cs-topbar-right">
          <button class="cs-tool-btn cs-tool-btn--label" type="button" data-action="fullscreen" aria-pressed="false" title="Pantalla completa del navegador">
            ${icon("fit", 16)}<span>Pantalla completa</span>
          </button>
          <button class="cs-tool-btn cs-expand-button" type="button" data-action="expand" aria-pressed="false" title="Expandir en esta ventana">
            ${icon("expand", 16)}<span>Expandir</span>
          </button>
        </div>
      </form>

      <div class="cs-editor-body">
        <aside class="cs-tool-rail" id="cs-editor-tools" aria-label="Herramientas de diseño">
          <span class="cs-rail-group-label">Diseño</span>
          <button type="button" class="cs-rail-btn" data-layer="text" title="Insertar texto (doble clic para editar en el lienzo)">
            ${icon("text", 18)}<span>Texto</span>
          </button>
          <button type="button" class="cs-rail-btn" data-drawer-toggle="fields" data-tour-id="certificado.campos" title="Administrar e insertar campos dinámicos">
            ${icon("field", 18)}<span>Campos</span>
          </button>
          <button type="button" class="cs-rail-btn" data-layer="shape" title="Insertar forma geométrica (rectángulo, marco, línea, rombo, elipse)">
            ${icon("shape", 18)}<span>Formas</span>
          </button>
          <span class="cs-rail-sep" aria-hidden="true"></span>
          <span class="cs-rail-group-label">Recursos</span>
          <button type="button" class="cs-rail-btn" data-drawer-toggle="images" data-tour-id="certificado.recursos" title="Imágenes, logos, marcos y elementos decorativos de la biblioteca">
            ${icon("image", 18)}<span>Imágenes</span>
          </button>
          <button type="button" class="cs-rail-btn" data-drawer-toggle="signatures" title="Firmas privadas protegidas">
            ${icon("signature", 18)}<span>Firmas</span>
          </button>
          <button type="button" class="cs-rail-btn" data-drawer-toggle="seals" title="Sellos institucionales protegidos">
            ${icon("seal", 18)}<span>Sellos</span>
          </button>
          <span class="cs-rail-sep" aria-hidden="true"></span>
          <span class="cs-rail-group-label">Hoja</span>
          <button type="button" class="cs-rail-btn" data-layer="qr" data-tour-id="certificado.qr" title="Insertar código QR de verificación pública">
            ${icon("qr", 18)}<span>QR</span>
          </button>
          <button type="button" class="cs-rail-btn" data-drawer-toggle="background" title="Color o imagen de fondo">
            ${icon("background", 18)}<span>Fondo</span>
          </button>
        </aside>

        <aside class="cs-tool-drawer" data-drawer-panel hidden aria-label="Panel de herramienta"></aside>

        <div class="cs-canvas-area">
          <div class="cs-canvas-bar" data-canvas-bar>
            <button type="button" class="cs-mini-btn cs-panel-toggle" data-tools-toggle aria-controls="cs-editor-tools" aria-expanded="true" aria-label="Herramientas" title="Mostrar u ocultar herramientas">${icon("grid", 16)}<span>Herramientas</span></button>
            <div class="cs-align-bar" data-align-bar hidden role="toolbar" aria-label="Alineación y distribución">
              <button type="button" class="cs-mini-btn" data-align="left" title="Alinear a la izquierda">${icon("alignLeft", 15)}</button>
              <button type="button" class="cs-mini-btn" data-align="center-h" title="Centrar horizontalmente">${icon("alignCenterH", 15)}</button>
              <button type="button" class="cs-mini-btn" data-align="right" title="Alinear a la derecha">${icon("alignRight", 15)}</button>
              <span class="cs-mini-sep" aria-hidden="true"></span>
              <button type="button" class="cs-mini-btn" data-align="top" title="Alinear arriba">${icon("alignTop", 15)}</button>
              <button type="button" class="cs-mini-btn" data-align="center-v" title="Centrar verticalmente">${icon("alignCenterV", 15)}</button>
              <button type="button" class="cs-mini-btn" data-align="bottom" title="Alinear abajo">${icon("alignBottom", 15)}</button>
              <span class="cs-mini-sep" aria-hidden="true"></span>
              <button type="button" class="cs-mini-btn" data-align="fit-margins" title="Ajustar al margen seguro de 10 mm">${icon("margins", 15)}</button>
              <button type="button" class="cs-mini-btn" data-align="dist-h" title="Distribuir horizontalmente (3+ capas)" hidden>${icon("distributeH", 15)}</button>
              <button type="button" class="cs-mini-btn" data-align="dist-v" title="Distribuir verticalmente (3+ capas)" hidden>${icon("distributeV", 15)}</button>
              <span class="cs-mini-sep" data-group-sep hidden aria-hidden="true"></span>
              <button type="button" class="cs-mini-btn" data-action="group" title="Agrupar capas seleccionadas (Ctrl+G)" hidden>${icon("group", 15)}</button>
              <button type="button" class="cs-mini-btn" data-action="ungroup" title="Desagrupar capas (Ctrl+Shift+G)" hidden>${icon("ungroup", 15)}</button>
            </div>
            <div class="cs-preview-pill" data-preview-pill hidden>Vista previa con datos ficticios</div>
            <button type="button" class="cs-mini-btn cs-panel-toggle" data-inspector-toggle aria-controls="cs-editor-inspector" aria-expanded="true" aria-label="Propiedades y capas" title="Mostrar u ocultar propiedades y capas">${icon("layers", 16)}<span>Inspector</span></button>
          </div>

          <div class="cs-workspace" data-workspace tabindex="0" aria-label="Área del lienzo">
            <div class="cs-stage-frame" data-stage-frame>
              <div class="cs-ruler cs-ruler--h" data-ruler-h title="Clic en la regla para añadir guía horizontal"></div>
              <div class="cs-ruler cs-ruler--v" data-ruler-v title="Clic en la regla para añadir guía vertical"></div>
              <div class="cs-paper" data-paper aria-label="Lienzo del certificado"></div>
              <div class="cs-selection-surface" data-selection-surface></div>
            </div>
          </div>
        </div>

        <div class="cs-inspector-resize" role="separator" tabindex="0" aria-label="Ancho del inspector" aria-orientation="vertical" aria-controls="cs-editor-inspector" aria-valuemin="244" aria-valuemax="440"></div>
        <aside class="cs-inspector" id="cs-editor-inspector" aria-label="Propiedades y capas">
          <div class="cs-inspector-mobile-tabs" role="tablist" aria-label="Panel derecho">
            <button type="button" role="tab" data-inspector-tab="properties" aria-selected="true">${icon("sliders", 14)} Propiedades</button>
            <button type="button" role="tab" data-inspector-tab="layers" aria-selected="false">${icon("layers", 14)} Capas <span data-layers-count>(0)</span></button>
          </div>
          <section class="cs-inspector-section cs-inspector-props" data-inspector-section="properties">
            <button type="button" class="cs-inspector-head cs-inspector-head--toggle" data-toggle-props aria-controls="cs-properties" aria-expanded="true">
              <span class="cs-inspector-head-left">${icon("sliders", 15)}<span>Propiedades</span></span>
              <span class="cs-inspector-chevron">${icon("chevronDown", 14)}</span>
            </button>
            <div class="cs-inspector-body" id="cs-properties" data-properties></div>
          </section>
          <div class="cs-inspector-split" data-inspector-split role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Altura de Propiedades" aria-controls="cs-properties" aria-valuemin="25" aria-valuemax="75" hidden></div>
          <section class="cs-inspector-section cs-inspector-layers" data-inspector-section="layers">
            <button type="button" class="cs-inspector-head cs-inspector-head--toggle" data-toggle-layers aria-controls="cs-layers" aria-expanded="true">
              <span class="cs-inspector-head-left">${icon("layers", 15)}<span>Capas <span class="cs-count-badge" data-layers-count-desk>0</span></span></span>
              <span class="cs-inspector-chevron">${icon("chevronDown", 14)}</span>
            </button>
            <div class="cs-inspector-body" id="cs-layers" data-layers-list></div>
          </section>
        </aside>
      </div>
      <footer class="cs-editor-statusbar">
        <div class="cs-doc-badge-wrap">
          <div class="cs-doc-badge" data-doc-badge></div>
          <div class="cs-preflight-badge" data-preflight-badge hidden></div>
        </div>
        <div class="cs-zoom-group" role="group" aria-label="Control de zoom">
          <button class="cs-tool-btn" type="button" data-action="zoom-out" title="Alejar zoom (Ctrl+Rueda)" aria-label="Alejar zoom">${icon("zoomOut", 15)}</button>
          <select class="cs-zoom-select" aria-label="Nivel de zoom">
            <option value="fit" selected>Ajustar</option>
            <option value="0.5">50 %</option>
            <option value="0.75">75 %</option>
            <option value="1">100 %</option>
            <option value="1.25">125 %</option>
            <option value="1.5">150 %</option>
            <option value="2">200 %</option>
          </select>
          <button class="cs-tool-btn" type="button" data-action="zoom-in" title="Acercar zoom (Ctrl+Rueda)" aria-label="Acercar zoom">${icon("zoomIn", 15)}</button>
        </div>
      </footer>
    </div>
  `;

  const $ = (selector) => panel.querySelector(selector);
  const mainForm = $("[data-main-form]");
  const shell = $(".cs-studio-shell");
  const saveStatus = $("[data-save-status]");
  const draftBanner = $("[data-draft-banner]");
  const nameInput = mainForm.elements.name;
  const zoomSelect = $(".cs-zoom-select");
  const workspace = $("[data-workspace]");
  const stageFrame = $("[data-stage-frame]");
  const rulerH = $("[data-ruler-h]");
  const rulerV = $("[data-ruler-v]");
  const paper = $("[data-paper]");
  const selectionSurface = $("[data-selection-surface]");
  const drawerPanel = $("[data-drawer-panel]");
  const propsBody = $("[data-properties]");
  const layersBody = $("[data-layers-list]");
  const alignBar = $("[data-align-bar]");
  const docBadge = $("[data-doc-badge]");
  const preflightBadge = $("[data-preflight-badge]");
  const previewPill = $("[data-preview-pill]");
  const fullscreenButton = $('[data-action="fullscreen"]');
  nameInput.value = state.template?.name || "";

  const getSelectedLayers = () => page.layers.filter((l) => selectedIds.has(l.id));

  function renderSaveStatus() {
    saveStatus.textContent = isSaving ? "Guardando…" : dirty ? "Cambios sin guardar" : instance.template?.id ? "Guardada" : "Plantilla nueva";
    saveStatus.classList.toggle("is-dirty", dirty);
    saveStatus.classList.toggle("is-saving", isSaving);
    nameInput.title = nameInput.value || "Nombre de la plantilla";
  }

  function setDirty(next) {
    dirty = Boolean(next);
    renderSaveStatus();
    if (dirty) {
      changeVersion += 1;
      try {
        localStorage.setItem(draftStorageKey(instance.template), JSON.stringify({
          name: nameInput.value,
          category: templateCategory,
          page,
          savedAt: Date.now(),
        }));
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  function clearLocalDraft() {
    try { localStorage.removeItem(draftStorageKey(instance.template)); } catch {}
    draftBanner.hidden = true;
  }

  function checkLocalDraft() {
    try {
      const raw = localStorage.getItem(draftStorageKey(state.template));
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed?.page || !Array.isArray(parsed.page.layers)) return;
      draftBanner.hidden = false;
      $("[data-recover-draft]").onclick = () => {
        remember(structuredClone(page));
        page = normalizePage(parsed.page);
        if (parsed.name) nameInput.value = parsed.name;
        if (parsed.category) templateCategory = parsed.category;
        setDirty(true);
        draftBanner.hidden = true;
        refresh({ renderDrawerToo: Boolean(activeDrawer) });
        announce("Borrador local recuperado.");
      };
      $("[data-discard-draft]").onclick = () => clearLocalDraft();
    } catch {}
  }

  function remember(previous) {
    history.push(previous);
    if (history.length > 60) history.shift();
    future.length = 0;
  }

  function edit(change, { renderDrawerToo = false } = {}) {
    remember(structuredClone(page));
    change();
    selectedIds = new Set([...selectedIds].filter((id) => page.layers.some((l) => l.id === id)));
    setDirty(true);
    refresh({ renderDrawerToo });
  }

  const fitLayer = (item) => fitLayerGeometry(item, page);

  function expandGroupSelection(layer, additive = false) {
    const groupMembers = layer.groupId
      ? page.layers.filter((l) => l.groupId === layer.groupId).map((l) => l.id)
      : [layer.id];
    if (additive) {
      const allSelected = groupMembers.every((id) => selectedIds.has(id));
      for (const id of groupMembers) {
        if (allSelected) selectedIds.delete(id);
        else selectedIds.add(id);
      }
    } else {
      selectedIds = new Set(groupMembers);
    }
  }

  function computeScale() {
    if (zoomMode !== "fit") return (96 / 25.4) * Number(zoomMode);
    const style = getComputedStyle(workspace);
    const rulers = showRulers && !previewMode;
    const availW = workspace.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - (rulers ? 22 : 0);
    const availH = workspace.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - (rulers ? 20 : 0);
    return Math.max(0.05, Math.min(availW / page.width, availH / page.height));
  }

  function computePrintWarnings() {
    const warnings = [];
    const safeMargin = 10;
    let outOfMargin = 0;
    let lowDpiCount = 0;
    const assetMap = new Map(assets.map((a) => [a.id, a]));

    if (page.backgroundAssetId) {
      const bg = assetMap.get(page.backgroundAssetId);
      if (bg?.width && bg?.height) {
        const dpi = Math.min(bg.width / (page.width / 25.4), bg.height / (page.height / 25.4));
        if (dpi < 150) lowDpiCount += 1;
      }
    }
    for (const l of page.layers) {
      if (l.visible === false) continue;
      if (["text", "field", "qr", "image"].includes(l.type)) {
        const { minX, minY, maxX, maxY } = layerBounds(l);
        if (minX < safeMargin - 0.1 || minY < safeMargin - 0.1 || maxX > page.width - safeMargin + 0.1 || maxY > page.height - safeMargin + 0.1) {
          outOfMargin += 1;
        }
      }
      if (l.type === "image") {
        const a = assetMap.get(l.assetId);
        if (a?.width && a?.height) {
          const dpi = Math.min(a.width / (l.width / 25.4), a.height / (l.height / 25.4));
          if (dpi < 150) lowDpiCount += 1;
        }
      }
    }
    if (!page.layers.some((l) => l.type === "qr" && l.visible !== false)) {
      warnings.push("Falta capa QR visible para emitir");
    }
    if (!page.layers.some((l) => l.type === "field" && l.field === VERIFICATION_CODE_FIELD && l.visible !== false)) {
      warnings.push("El código de verificación se imprimirá al pie");
    }
    if (outOfMargin) warnings.push(`${outOfMargin} elem. fuera de margen seguro 10 mm`);
    if (lowDpiCount) warnings.push(`${lowDpiCount} img. <150 DPI (recomendado 300 DPI)`);
    return warnings;
  }

  function renderRulers() {
    const visible = showRulers && !previewMode;
    rulerH.hidden = !visible;
    rulerV.hidden = !visible;
    stageFrame.classList.toggle("has-rulers", visible);
    if (!visible) return;

    const wPx = page.width * scale;
    const hPx = page.height * scale;
    rulerH.style.width = `${wPx}px`;
    rulerV.style.height = `${hPx}px`;
    rulerH.replaceChildren();
    rulerV.replaceChildren();

    const step = scale < 1.2 ? 50 : scale < 2.2 ? 20 : 10;
    for (let mm = 0; mm <= page.width; mm += step) {
      const tick = document.createElement("span");
      tick.className = "cs-ruler-tick-h";
      tick.style.left = `${mm * scale}px`;
      tick.textContent = String(mm);
      rulerH.append(tick);
    }
    for (let mm = 0; mm <= page.height; mm += step) {
      const tick = document.createElement("span");
      tick.className = "cs-ruler-tick-v";
      tick.style.top = `${mm * scale}px`;
      tick.textContent = String(mm);
      rulerV.append(tick);
    }
  }

  function applyLayerVisual(node, item) {
    node.style.left = `${item.x * scale}px`;
    node.style.top = `${item.y * scale}px`;
    node.style.width = `${item.width * scale}px`;
    node.style.height = `${item.height * scale}px`;
    node.style.transform = `rotate(${item.rotation || 0}deg)`;
    node.style.opacity = item.visible === false ? "0" : String(item.opacity ?? 1);
    node.classList.toggle("cs-layer--hidden", item.visible === false);
    node.dataset.locked = String(Boolean(item.locked));
    node.setAttribute("aria-pressed", String(selectedIds.has(item.id)));
  }

  function fitTextPreview(node, span, item) {
    const basePx = item.size * (25.4 / 72) * scale;
    node.style.fontSize = `${basePx}px`;
    if (item.autoFit === false) return;
    if (span.scrollHeight <= node.clientHeight + 1.5) return;
    let low = 6;
    let high = item.size;
    for (let i = 0; i < 8; i += 1) {
      const mid = (low + high) / 2;
      node.style.fontSize = `${mid * (25.4 / 72) * scale}px`;
      if (span.scrollHeight <= node.clientHeight + 1.5) low = mid;
      else high = mid;
    }
    node.style.fontSize = `${low * (25.4 / 72) * scale}px`;
  }

  function startInlineTextEdit(node, item) {
    if (item.type !== "text" || item.locked || previewMode) return;
    const editorBox = document.createElement("textarea");
    editorBox.className = "cs-inline-text-editor";
    editorBox.value = item.text;
    editorBox.maxLength = 500;
    editorBox.style.left = `${item.x * scale}px`;
    editorBox.style.top = `${item.y * scale}px`;
    editorBox.style.width = `${item.width * scale}px`;
    editorBox.style.height = `${Math.max(28, item.height * scale)}px`;
    editorBox.style.fontFamily = FONT_CSS_MAP[item.font] || FONT_CSS_MAP.sans;
    editorBox.style.fontSize = node.style.fontSize;
    editorBox.style.fontWeight = item.bold ? "700" : "400";
    editorBox.style.fontStyle = item.italic ? "italic" : "normal";
    editorBox.style.lineHeight = String(item.lineHeight ?? 1.2);
    editorBox.style.textAlign = item.align || "center";
    editorBox.style.color = item.color || "#14213D";

    const commit = () => {
      const next = editorBox.value;
      editorBox.remove();
      if (next !== item.text) edit(() => { item.text = next; });
      else renderPaper();
    };
    editorBox.addEventListener("blur", commit);
    editorBox.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); editorBox.removeEventListener("blur", commit); editorBox.remove(); renderPaper(); workspace.focus({ preventScroll: true }); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); editorBox.blur(); }
    });
    paper.append(editorBox);
    editorBox.focus();
    editorBox.select();
  }

  function renderPaper() {
    scale = computeScale();
    zoomSelect.options[0].textContent = zoomMode === "fit" ? `Ajustar · ${Math.round(scale * 25.4 / 96 * 100)} %` : "Ajustar";
    paper.style.width = `${page.width * scale}px`;
    paper.style.height = `${page.height * scale}px`;
    paper.style.background = page.background;
    paper.classList.toggle("cs-paper--preview", previewMode);
    paper.replaceChildren();
    selectionSurface.replaceChildren();
    renderRulers();

    if (page.backgroundAssetId) {
      const bgImg = document.createElement("img");
      bgImg.className = "cs-paper-bg-img";
      bgImg.alt = "";
      bgImg.src = assetUrl(page.backgroundAssetId);
      bgImg.style.opacity = String(page.backgroundOpacity ?? 1);
      paper.append(bgImg);
    }

    if (showGuides && !previewMode) {
      const guide = document.createElement("div");
      guide.className = "cs-safe-guide";
      guide.style.inset = `${10 * scale}px`;
      paper.append(guide);
    }

    if ((page.bleedMm || 0) > 0 && !previewMode) {
      const bleed = document.createElement("div");
      bleed.className = "cs-bleed-guide";
      bleed.style.inset = `${page.bleedMm * scale}px`;
      paper.append(bleed);
    }

    // Custom user guides
    if (!previewMode) {
      for (const xMm of customGuides.v) {
        const g = document.createElement("div");
        g.className = "cs-custom-guide cs-custom-guide--v";
        g.style.left = `${xMm * scale}px`;
        g.title = `Guía vertical ${xMm} mm (doble clic para eliminar)`;
        g.ondblclick = (e) => { e.stopPropagation(); customGuides.v = customGuides.v.filter((v) => v !== xMm); renderPaper(); };
        paper.append(g);
      }
      for (const yMm of customGuides.h) {
        const g = document.createElement("div");
        g.className = "cs-custom-guide cs-custom-guide--h";
        g.style.top = `${yMm * scale}px`;
        g.title = `Guía horizontal ${yMm} mm (doble clic para eliminar)`;
        g.ondblclick = (e) => { e.stopPropagation(); customGuides.h = customGuides.h.filter((v) => v !== yMm); renderPaper(); };
        paper.append(g);
      }
    }

    const textNodesToFit = [];
    for (const item of page.layers) {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "cs-layer";
      node.dataset.layerId = item.id;
      node.setAttribute("aria-label", defaultLayerName(item, page.fields));
      applyLayerVisual(node, item);

      if (item.type === "text" || item.type === "field") {
        const span = document.createElement("span");
        span.className = "cs-layer-text";
        span.textContent = item.type === "text"
          ? item.text
          : (previewMode ? sampleValueForField(item.field, page.fields) : `{${item.field}}`);
        node.append(span);
        node.style.fontFamily = FONT_CSS_MAP[item.font] || FONT_CSS_MAP.sans;
        node.style.fontWeight = item.bold ? "700" : "400";
        node.style.fontStyle = item.italic ? "italic" : "normal";
        node.style.lineHeight = String(item.lineHeight ?? 1.2);
        if (item.letterSpacing) node.style.letterSpacing = `${item.letterSpacing * (25.4 / 72) * scale}px`;
        node.style.textAlign = item.align || "center";
        node.style.color = item.color || "#14213D";
        if (item.type === "field" && !previewMode) node.classList.add("cs-layer--field");
        textNodesToFit.push([node, span, item]);
      } else if (item.type === "shape") {
        if (item.shape === "line") {
          const lineEl = document.createElement("span");
          lineEl.style.position = "absolute";
          lineEl.style.left = "0";
          lineEl.style.right = "0";
          lineEl.style.top = "50%";
          lineEl.style.transform = "translateY(-50%)";
          lineEl.style.height = `${Math.max(1, (item.strokeWidth || item.height) * scale)}px`;
          lineEl.style.background = item.strokeColor || item.color || "#14213D";
          node.append(lineEl);
        } else if (item.shape === "diamond") {
          node.style.background = item.fillEnabled !== false ? item.color : "transparent";
          node.style.clipPath = "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)";
        } else if (item.shape === "frame") {
          const sw = Math.max(1, (item.strokeWidth || 1.2) * scale);
          node.style.border = `${sw}px solid ${item.strokeColor || "#14213D"}`;
          const inner = document.createElement("span");
          const gap = Math.max(2, 3.2 * scale);
          inner.style.position = "absolute";
          inner.style.inset = `${gap}px`;
          inner.style.border = `${Math.max(0.8, sw * 0.4)}px solid ${item.color || item.strokeColor || "#7A1F2B"}`;
          inner.style.pointerEvents = "none";
          node.append(inner);
        } else {
          const fillOn = item.fillEnabled !== false;
          node.style.background = fillOn ? item.color : "transparent";
          const sw = (item.strokeWidth || 0) * scale;
          node.style.border = sw > 0 && item.strokeColor ? `${sw}px solid ${item.strokeColor}` : "none";
          node.style.borderRadius = item.shape === "ellipse" ? "50%" : `${(item.borderRadius || 0) * scale}px`;
        }
      } else if (item.type === "image") {
        const img = document.createElement("img");
        img.alt = item.role === "signature" ? item.name : "";
        if (item.role === "signature") {
          img.addEventListener("error", () => {
            if (img.isConnected) announce("No se pudo cargar la firma. Comprueba que el recurso siga disponible en Firmas.", true);
          }, { once: true });
        }
        img.src = assetUrl(item.assetId);
        img.style.objectFit = item.preserveAspect === false ? "fill" : "contain";
        node.append(img);
      } else if (item.type === "qr") {
        const holder = document.createElement("span");
        holder.className = "cs-qr-placeholder";
        holder.innerHTML = qrPreviewSvg(item.quietZone ?? 4);
        node.append(holder);
      }

      if (!previewMode) {
        node.addEventListener("click", (event) => {
          if (event.detail === 0) {
            expandGroupSelection(item, event.shiftKey || event.ctrlKey || event.metaKey);
            refresh();
          }
        });
        node.addEventListener("dblclick", (event) => {
          event.stopPropagation();
          startInlineTextEdit(node, item);
        });
        node.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!selectedIds.has(item.id)) {
            expandGroupSelection(item, false);
            refresh();
          }
          openContextMenu(event.clientX, event.clientY);
        });
        node.addEventListener("pointerdown", (event) => startMove(event, node, item));
      }
      paper.append(node);
    }

    for (const [node, span, item] of textNodesToFit) fitTextPreview(node, span, item);

    if (previewMode) {
      const folioBadge = document.createElement("div");
      folioBadge.className = "cs-preview-folio";
      folioBadge.textContent = "UAJMS-2026-0000001";
      folioBadge.style.fontSize = `${7 * (25.4 / 72) * scale}px`;
      folioBadge.style.right = `${5 * scale}px`;
      folioBadge.style.bottom = `${2.5 * scale}px`;
      paper.append(folioBadge);
    } else {
      renderSelectionOverlay();
    }
  }

  function renderSelectionOverlay() {
    selectionSurface.replaceChildren();
    const sel = getSelectedLayers().filter((l) => l.visible !== false);
    if (!sel.length) return;
    if (sel.length === 1) {
      const item = sel[0];
      const box = document.createElement("div");
      box.className = "cs-selection-box";
      box.dataset.locked = String(Boolean(item.locked));
      box.style.left = `${item.x * scale}px`;
      box.style.top = `${item.y * scale}px`;
      box.style.width = `${item.width * scale}px`;
      box.style.height = `${item.height * scale}px`;
      box.style.transform = `rotate(${item.rotation || 0}deg)`;

      if (!item.locked) {
        for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
          const handle = document.createElement("button");
          handle.type = "button";
          handle.className = `cs-handle cs-handle--${dir}`;
          handle.dataset.handle = dir;
          handle.setAttribute("aria-label", `Redimensionar ${dir}`);
          handle.addEventListener("pointerdown", (event) => startResize(event, item, dir));
          box.append(handle);
        }
        const stem = document.createElement("span");
        stem.className = "cs-rotate-stem";
        const rot = document.createElement("button");
        rot.type = "button";
        rot.className = "cs-rotate-handle";
        rot.setAttribute("aria-label", "Rotar capa");
        rot.title = "Arrastra para rotar (Shift: pasos de 15°)";
        rot.innerHTML = icon("rotate", 12);
        rot.addEventListener("pointerdown", (event) => startRotate(event, item));
        box.append(stem, rot);
      }
      selectionSurface.append(box);
    } else {
      const minX = Math.min(...sel.map((l) => l.x));
      const minY = Math.min(...sel.map((l) => l.y));
      const maxX = Math.max(...sel.map((l) => l.x + l.width));
      const maxY = Math.max(...sel.map((l) => l.y + l.height));
      const unlocked = sel.filter((l) => !l.locked);

      const multi = document.createElement("div");
      multi.className = "cs-selection-box cs-selection-box--multi";
      multi.style.left = `${minX * scale}px`;
      multi.style.top = `${minY * scale}px`;
      multi.style.width = `${(maxX - minX) * scale}px`;
      multi.style.height = `${(maxY - minY) * scale}px`;

      if (unlocked.length) {
        for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
          const handle = document.createElement("button");
          handle.type = "button";
          handle.className = `cs-handle cs-handle--${dir}`;
          handle.dataset.handle = dir;
          handle.setAttribute("aria-label", `Redimensionar grupo ${dir}`);
          handle.addEventListener("pointerdown", (event) => startGroupResize(event, unlocked, { minX, minY, maxX, maxY }, dir));
          multi.append(handle);
        }
        const stem = document.createElement("span");
        stem.className = "cs-rotate-stem";
        const rot = document.createElement("button");
        rot.type = "button";
        rot.className = "cs-rotate-handle";
        rot.setAttribute("aria-label", "Rotar grupo");
        rot.title = "Rotar grupo completo (Shift: 15°)";
        rot.innerHTML = icon("rotate", 12);
        rot.addEventListener("pointerdown", (event) => startGroupRotate(event, unlocked, { minX, minY, maxX, maxY }));
        multi.append(stem, rot);
      }
      selectionSurface.append(multi);
    }
  }

  function showSnapGuides(snapX, snapY) {
    paper.querySelectorAll(".cs-snap-guide").forEach((el) => el.remove());
    if (snapX !== null) {
      const line = document.createElement("div");
      line.className = "cs-snap-guide cs-snap-guide--v";
      line.style.left = `${snapX * scale}px`;
      paper.append(line);
    }
    if (snapY !== null) {
      const line = document.createElement("div");
      line.className = "cs-snap-guide cs-snap-guide--h";
      line.style.top = `${snapY * scale}px`;
      paper.append(line);
    }
  }

  function computeSnap(bounds, ignoreIds) {
    if (!snapEnabled) return { dx: 0, dy: 0, snapX: null, snapY: null };
    const threshold = Math.max(1.4, 6 / scale);
    const xTargets = [0, 10, page.width / 2, page.width - 10, page.width, ...customGuides.v];
    const yTargets = [0, 10, page.height / 2, page.height - 10, page.height, ...customGuides.h];
    for (const other of page.layers) {
      if (ignoreIds.has(other.id) || other.visible === false) continue;
      xTargets.push(other.x, other.x + other.width / 2, other.x + other.width);
      yTargets.push(other.y, other.y + other.height / 2, other.y + other.height);
    }
    const bxPoints = [bounds.minX, (bounds.minX + bounds.maxX) / 2, bounds.maxX];
    const byPoints = [bounds.minY, (bounds.minY + bounds.maxY) / 2, bounds.maxY];

    let bestDx = 0, bestDistX = threshold + 1, snapX = null;
    for (const ptVal of bxPoints) {
      for (const target of xTargets) {
        const dist = Math.abs(target - ptVal);
        if (dist < bestDistX) { bestDistX = dist; bestDx = target - ptVal; snapX = target; }
      }
    }
    let bestDy = 0, bestDistY = threshold + 1, snapY = null;
    for (const ptVal of byPoints) {
      for (const target of yTargets) {
        const dist = Math.abs(target - ptVal);
        if (dist < bestDistY) { bestDistY = dist; bestDy = target - ptVal; snapY = target; }
      }
    }
    return { dx: snapX !== null ? bestDx : 0, dy: snapY !== null ? bestDy : 0, snapX, snapY };
  }

  function startMove(event, node, item) {
    if (event.button !== 0 || previewMode || spacePressed) return;
    closeContextMenu();
    event.stopPropagation();
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    if (!selectedIds.has(item.id) || additive) {
      expandGroupSelection(item, additive);
      renderInspectorAndBars();
      paper.querySelectorAll(".cs-layer").forEach((el) => el.setAttribute("aria-pressed", String(selectedIds.has(el.dataset.layerId))));
      renderSelectionOverlay();
    }
    const moving = getSelectedLayers().filter((l) => !l.locked && l.visible !== false);
    if (!moving.length) return;

    const previous = structuredClone(page);
    const origins = moving.map((l) => ({ item: l, x: l.x, y: l.y }));
    const movingIds = new Set(moving.map((l) => l.id));
    const pointerScale = scale;
    let moved = false;
    node.setPointerCapture(event.pointerId);

    function onMove(ev) {
      let dx = (ev.clientX - event.clientX) / pointerScale;
      let dy = (ev.clientY - event.clientY) / pointerScale;
      const minX = Math.min(...origins.map((o) => o.x + dx));
      const minY = Math.min(...origins.map((o) => o.y + dy));
      const maxX = Math.max(...origins.map((o) => o.x + o.item.width + dx));
      const maxY = Math.max(...origins.map((o) => o.y + o.item.height + dy));
      const snap = computeSnap({ minX, minY, maxX, maxY }, movingIds);
      dx += snap.dx;
      dy += snap.dy;

      const clampDx = clamp(dx, -MAX_LAYER_MM - Math.min(...origins.map((o) => o.x)), MAX_LAYER_MM - Math.max(...origins.map((o) => o.x)));
      const clampDy = clamp(dy, -MAX_LAYER_MM - Math.min(...origins.map((o) => o.y)), MAX_LAYER_MM - Math.max(...origins.map((o) => o.y)));

      for (const o of origins) {
        o.item.x = round1(o.x + clampDx);
        o.item.y = round1(o.y + clampDy);
        fitLayer(o.item);
        const el = paper.querySelector(`.cs-layer[data-layer-id="${o.item.id}"]`);
        if (el) applyLayerVisual(el, o.item);
      }
      moved = origins.some((o) => o.item.x !== o.x || o.item.y !== o.y);
      renderSelectionOverlay();
      showSnapGuides(snap.snapX, snap.snapY);
    }

    function onEnd() {
      node.removeEventListener("pointermove", onMove);
      showSnapGuides(null, null);
      if (moved) { remember(previous); setDirty(true); refresh(); }
    }

    node.addEventListener("pointermove", onMove);
    node.addEventListener("lostpointercapture", onEnd, { once: true });
  }

  function syncLiveGeometryInputs(item) {
    const sizeInput = $("[data-layer-font-size]");
    if (sizeInput && item.size !== undefined) sizeInput.value = item.size;
    const trackInput = $("[data-layer-letter-spacing]");
    if (trackInput && item.letterSpacing !== undefined) trackInput.value = item.letterSpacing;
    for (const key of ["x", "y", "width", "height"]) {
      const inp = $(`[data-layer-prop="${key}"]`);
      if (inp && item[key] !== undefined) inp.value = item[key];
    }
  }

  function startResize(event, item, dir) {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0 || item.locked || previewMode) return;
    const handle = workspace;
    try { handle.setPointerCapture(event.pointerId); } catch {}
    const previous = structuredClone(page);
    const start = Object.freeze({ ...item });
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerScale = scale;
    let changed = false;
    let ended = false;

    function onMove(ev) {
      const dx = (ev.clientX - startX) / pointerScale;
      const dy = (ev.clientY - startY) / pointerScale;
      Object.assign(item, resizeLayer(start, dir, dx, dy, locksAspect(start) || ev.shiftKey, page));
      changed = ["x", "y", "width", "height", "size", "letterSpacing"].some((key) => item[key] !== start[key]);
      syncLiveGeometryInputs(item);
      renderPaper();
    }

    function onEnd() {
      if (ended) return;
      ended = true;
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onEnd);
      handle.removeEventListener("pointercancel", onEnd);
      handle.removeEventListener("lostpointercapture", onEnd);
      if (handle.hasPointerCapture?.(event.pointerId)) {
        try { handle.releasePointerCapture(event.pointerId); } catch {}
      }
      if (changed) { remember(previous); setDirty(true); }
      refresh();
    }

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onEnd);
    handle.addEventListener("pointercancel", onEnd);
    handle.addEventListener("lostpointercapture", onEnd, { once: true });
  }

  function startGroupResize(event, items, box, dir) {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0 || previewMode) return;
    const handle = workspace;
    try { handle.setPointerCapture(event.pointerId); } catch {}
    const previous = structuredClone(page);
    const starts = items.map((item) => Object.freeze({ ...item }));
    const startBox = Object.freeze({ ...box });
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerScale = scale;
    let changed = false;
    let ended = false;

    function onMove(ev) {
      const dx = (ev.clientX - startX) / pointerScale;
      const dy = (ev.clientY - startY) / pointerScale;
      const resized = resizeLayerGroup(starts, startBox, dir, dx, dy, ev.shiftKey, page);
      for (let i = 0; i < items.length; i += 1) {
        Object.assign(items[i], resized[i]);
      }
      changed = items.some((item, i) => ["x", "y", "width", "height", "size", "letterSpacing"].some((key) => item[key] !== starts[i][key]));
      renderPaper();
    }

    function onEnd() {
      if (ended) return;
      ended = true;
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onEnd);
      handle.removeEventListener("pointercancel", onEnd);
      handle.removeEventListener("lostpointercapture", onEnd);
      if (handle.hasPointerCapture?.(event.pointerId)) {
        try { handle.releasePointerCapture(event.pointerId); } catch {}
      }
      if (changed) { remember(previous); setDirty(true); }
      refresh();
    }

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onEnd);
    handle.addEventListener("pointercancel", onEnd);
    handle.addEventListener("lostpointercapture", onEnd, { once: true });
  }

  function startRotate(event, item) {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0 || item.locked || previewMode) return;
    const handle = workspace;
    handle.setPointerCapture(event.pointerId);
    const previous = structuredClone(page);
    const startRotation = item.rotation || 0;
    const startBox = { x: item.x, y: item.y, width: item.width, height: item.height };
    const rect = paper.getBoundingClientRect();
    const cx = rect.left + (item.x + item.width / 2) * scale;
    const cy = rect.top + (item.y + item.height / 2) * scale;
    let changed = false;

    function onMove(ev) {
      let deg = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90;
      if (deg > 180) deg -= 360;
      if (deg < -180) deg += 360;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      else {
        for (const snapAngle of [-180, -90, 0, 90, 180]) {
          if (Math.abs(deg - snapAngle) <= 3) { deg = snapAngle; break; }
        }
      }
      Object.assign(item, startBox, { rotation: round1(clamp(deg, -180, 180)) });
      fitLayer(item);
      changed = item.rotation !== startRotation;
      renderPaper();
    }

    function onEnd() {
      handle.removeEventListener("pointermove", onMove);
      if (changed) { remember(previous); setDirty(true); }
      refresh();
    }

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("lostpointercapture", onEnd, { once: true });
  }

  function startGroupRotate(event, items, box) {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0 || previewMode) return;
    const handle = workspace;
    handle.setPointerCapture(event.pointerId);
    const previous = structuredClone(page);
    const gcx = (box.minX + box.maxX) / 2;
    const gcy = (box.minY + box.maxY) / 2;
    const rect = paper.getBoundingClientRect();
    const screenCx = rect.left + gcx * scale;
    const screenCy = rect.top + gcy * scale;
    const startAngle = Math.atan2(event.clientY - screenCy, event.clientX - screenCx);
    const origins = items.map((l) => ({
      item: l,
      cx: l.x + l.width / 2,
      cy: l.y + l.height / 2,
      rotation: l.rotation || 0,
    }));
    let changed = false;

    function onMove(ev) {
      let deltaDeg = (Math.atan2(ev.clientY - screenCy, ev.clientX - screenCx) - startAngle) * 180 / Math.PI;
      if (ev.shiftKey) deltaDeg = Math.round(deltaDeg / 15) * 15;
      const rad = deltaDeg * Math.PI / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      for (const o of origins) {
        const rx = gcx + (o.cx - gcx) * cos - (o.cy - gcy) * sin;
        const ry = gcy + (o.cx - gcx) * sin + (o.cy - gcy) * cos;
        o.item.x = round1(rx - o.item.width / 2);
        o.item.y = round1(ry - o.item.height / 2);
        let rot = o.rotation + deltaDeg;
        while (rot > 180) rot -= 360;
        while (rot < -180) rot += 360;
        o.item.rotation = round1(rot);
        fitLayer(o.item);
      }
      changed = true;
      renderPaper();
    }

    function onEnd() {
      handle.removeEventListener("pointermove", onMove);
      if (changed) { remember(previous); setDirty(true); }
      refresh();
    }

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("lostpointercapture", onEnd, { once: true });
  }

  function closeContextMenu() {
    if (contextMenuEl) { contextMenuEl.remove(); contextMenuEl = null; }
  }

  function openContextMenu(clientX, clientY) {
    closeContextMenu();
    const sel = getSelectedLayers();
    const menu = document.createElement("div");
    menu.className = "cs-context-menu";
    menu.style.left = `${Math.min(window.innerWidth - 210, clientX)}px`;
    menu.style.top = `${Math.min(window.innerHeight - 280, clientY)}px`;

    const addItem = (label, shortcut, onClick, disabled = false) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.disabled = disabled;
      btn.innerHTML = `<span>${label}</span>${shortcut ? `<kbd>${shortcut}</kbd>` : ""}`;
      btn.onclick = () => { closeContextMenu(); onClick(); };
      menu.append(btn);
    };

    addItem("Copiar", "Ctrl+C", copySelected, !sel.length);
    addItem("Cortar", "Ctrl+X", cutSelected, !sel.some((l) => !l.locked));
    addItem("Pegar", "Ctrl+V", pasteClipboard, !clipboard.length);
    addItem("Duplicar", "Ctrl+D", duplicateSelected, !sel.length);
    if (sel.length === 1) {
      addItem("Traer al frente", "", () => moveLayerZ(sel[0], "front"), sel[0].locked);
      addItem("Enviar al fondo", "", () => moveLayerZ(sel[0], "back"), sel[0].locked);
    }
    if (sel.length >= 2) addItem("Agrupar", "Ctrl+G", groupSelected);
    if (sel.some((l) => l.groupId)) addItem("Desagrupar", "Ctrl+Shift+G", ungroupSelected);
    if (sel.length) {
      const allLocked = sel.every((l) => l.locked);
      addItem(allLocked ? "Desbloquear" : "Bloquear", "", () => edit(() => sel.forEach((l) => { l.locked = !allLocked; })));
      addItem("Eliminar", "Supr", deleteSelected, !sel.some((l) => !l.locked));
    }

    (fullscreenTarget || panel).append(menu);
    contextMenuEl = menu;
  }

  function moveLayerZ(item, where) {
    if (item.locked) return;
    edit(() => {
      const idx = page.layers.indexOf(item);
      if (idx < 0) return;
      page.layers.splice(idx, 1);
      if (where === "front") page.layers.push(item);
      else page.layers.unshift(item);
    });
  }

  function copySelected() {
    const sel = getSelectedLayers();
    if (!sel.length) return;
    clipboard = sel.map((l) => structuredClone(l));
    announce(`${clipboard.length} capa${clipboard.length > 1 ? "s" : ""} copiada${clipboard.length > 1 ? "s" : ""}.`);
  }

  function cutSelected() {
    const unlocked = getSelectedLayers().filter((l) => !l.locked);
    if (!unlocked.length) return;
    clipboard = unlocked.map((l) => structuredClone(l));
    deleteSelected();
  }

  function pasteClipboard() {
    if (!clipboard.length) return;
    if (page.layers.length + clipboard.length > 80) return announce("Se permiten hasta 80 capas por plantilla.", true);
    edit(() => {
      const nextSel = new Set();
      const groupMap = new Map();
      for (const src of clipboard) {
        const clone = structuredClone(src);
        clone.id = crypto.randomUUID();
        clone.locked = false;
        if (clone.groupId) {
          if (!groupMap.has(clone.groupId)) groupMap.set(clone.groupId, crypto.randomUUID());
          clone.groupId = groupMap.get(clone.groupId);
        }
        clone.x += 5;
        clone.y += 5;
        fitLayer(clone);
        page.layers.push(clone);
        nextSel.add(clone.id);
      }
      selectedIds = nextSel;
    });
  }

  function renderProperties() {
    propsBody.replaceChildren();
    propsBody.hidden = propsCollapsed;
    const sel = getSelectedLayers();

    if (!sel.length) {
      const empty = document.createElement("div");
      empty.className = "cs-empty-inspector";
      empty.innerHTML = `
        <p>Selecciona una capa en el lienzo o en la lista.</p>
        <details class="cs-shortcut-help" ${showShortcuts ? "open" : ""}>
          <summary>Atajos del editor</summary>
          <div class="cs-shortcuts-grid">
          <div><kbd>Doble clic</kbd><span>Editar texto</span></div>
          <div><kbd>Clic der.</kbd><span>Menú rápido</span></div>
          <div><kbd>Ctrl+Z / Y</kbd><span>Deshacer / Rehacer</span></div>
          <div><kbd>Ctrl+D</kbd><span>Duplicar capa</span></div>
          <div><kbd>Espacio</kbd><span>Mover lienzo</span></div>
          <div><kbd>Ctrl+Rueda</kbd><span>Zoom</span></div>
          </div>
        </details>
      `;
      const help = empty.querySelector("details");
      help.ontoggle = () => { if (help.isConnected) showShortcuts = help.open; };
      propsBody.append(empty);
      return;
    }

    if (sel.length > 1) {
      const summary = document.createElement("div");
      summary.className = "cs-multi-summary";
      const hasGroup = sel.some((l) => l.groupId);
      summary.innerHTML = `
        <p><strong>${sel.length} capas seleccionadas</strong></p>
        <p>Puedes mover, redimensionar desde las esquinas, rotar el grupo completo o usar la barra de alineación y distribución.</p>
        <div class="cs-prop-btn-row">
          <button type="button" class="btn btn-secondary cs-btn-sm" data-multi-group>${icon("group", 14)} Agrupar</button>
          ${hasGroup ? `<button type="button" class="btn btn-secondary cs-btn-sm" data-multi-ungroup>${icon("ungroup", 14)} Desagrupar</button>` : ""}
          <button type="button" class="btn btn-secondary cs-btn-sm" data-multi-dup>${icon("duplicate", 14)} Duplicar</button>
          <button type="button" class="btn btn-secondary cs-btn-sm cs-btn-danger" data-multi-del>${icon("trash", 14)} Eliminar</button>
        </div>
      `;
      summary.querySelector("[data-multi-group]")?.addEventListener("click", groupSelected);
      summary.querySelector("[data-multi-ungroup]")?.addEventListener("click", ungroupSelected);
      summary.querySelector("[data-multi-dup]")?.addEventListener("click", duplicateSelected);
      summary.querySelector("[data-multi-del]")?.addEventListener("click", deleteSelected);
      propsBody.append(summary);
      return;
    }

    const item = sel[0];
    const disabled = Boolean(item.locked);

    const section = (title) => {
      const group = document.createElement("details");
      group.className = "cs-prop-section";
      group.open = !collapsedPropertyGroups.has(title);
      const h = document.createElement("summary");
      h.className = "cs-prop-section-title";
      h.textContent = title;
      const fs = document.createElement("div");
      fs.className = "cs-prop-section-body";
      group.append(h, fs);
      group.ontoggle = () => {
        if (!group.isConnected) return;
        if (group.open) collapsedPropertyGroups.delete(title);
        else collapsedPropertyGroups.add(title);
      };
      propsBody.append(group);
      return fs;
    };

    const grid = (parent, cols = 2) => {
      const g = document.createElement("div");
      g.className = `cs-prop-grid cs-prop-grid--${cols}`;
      parent.append(g);
      return g;
    };

    const numInput = (key, label, { min, max, step = 0.5, onApply } = {}) => {
      const inp = document.createElement("input");
      inp.type = "number";
      inp.dataset.layerProp = key;
      inp.step = String(step);
      if (min !== undefined) inp.min = String(min);
      if (max !== undefined) inp.max = String(max);
      inp.value = String(item[key] ?? 0);
      inp.disabled = disabled;
      inp.onchange = () => {
        const val = Number(inp.value);
        if (!Number.isFinite(val)) return;
        edit(() => {
          if (onApply) onApply(val);
          else item[key] = val;
          fitLayer(item);
        });
      };
      return makeControl(label, inp);
    };

    const colorInput = (key, label, fallback = "#14213D") => {
      const inp = document.createElement("input");
      inp.type = "color";
      inp.value = item[key] || fallback;
      inp.disabled = disabled;
      inp.onchange = () => edit(() => { item[key] = inp.value; });
      return makeControl(label, inp);
    };

    const opacityControl = (parent) => {
      const pct = Math.round((item.opacity ?? 1) * 100);
      const wrap = document.createElement("div");
      wrap.className = "cs-range-wrap";
      const range = Object.assign(document.createElement("input"), { type: "range", min: 5, max: 100, step: 5, value: pct, disabled });
      const out = Object.assign(document.createElement("span"), { className: "cs-range-val", textContent: `${pct}%` });
      range.oninput = () => { out.textContent = `${range.value}%`; };
      range.onchange = () => edit(() => { item.opacity = Number(range.value) / 100; });
      wrap.append(range, out);
      parent.append(makeControl("Transparencia / Opacidad", wrap));
    };

    const headSec = section(LAYER_LABELS[item.type] || "Elemento");
    const nameEl = Object.assign(document.createElement("input"), {
      type: "text", maxLength: 120, value: item.name || "", placeholder: defaultLayerName(item, page.fields),
    });
    nameEl.onchange = () => edit(() => { item.name = nameEl.value.trim() || undefined; });
    headSec.append(makeControl("Nombre de capa", nameEl));

    if (item.type === "text" || item.type === "field") {
      const contentSec = section(item.type === "text" ? "Texto y tipografía" : "Campo y tipografía");
      if (item.type === "text") {
        const ta = Object.assign(document.createElement("textarea"), { rows: 3, maxLength: 500, value: item.text, disabled });
        ta.onchange = () => edit(() => { item.text = ta.value; });
        contentSec.append(makeControl("Texto (o doble clic en lienzo)", ta));
      } else {
        const selField = makeSelect([...page.fields, ...SYSTEM_FIELDS].map(({ key, label }) => [key, `${label} ({${key}})`]), item.field);
        selField.disabled = disabled;
        selField.onchange = () => edit(() => { item.field = selField.value; });
        contentSec.append(makeControl("Campo dinámico", selField));
      }

      // Selector visual de tipografías con previsualización en la propia fuente
      const selFont = document.createElement("select");
      selFont.className = "cs-font-select";
      selFont.disabled = disabled;
      for (const f of FONT_CATALOG) {
        const opt = new Option(`${f.label} · ${f.group}`, f.key, false, f.key === item.font);
        opt.style.fontFamily = f.css;
        selFont.add(opt);
      }
      selFont.style.fontFamily = FONT_CSS_MAP[item.font] || FONT_CSS_MAP.sans;
      selFont.onchange = () => edit(() => { item.font = selFont.value; });
      contentSec.append(makeControl("Tipografía (empaquetada PDF + Web)", selFont));

      const sizeTrackGrid = grid(contentSec, 2);
      const sizeInp = Object.assign(document.createElement("input"), { type: "number", min: 6, max: 120, step: 0.1, value: item.size, disabled });
      sizeInp.dataset.layerFontSize = "";
      sizeInp.onchange = () => {
        const val = Number(sizeInp.value);
        if (Number.isFinite(val)) edit(() => { item.size = clamp(val, 6, 120); });
      };
      sizeTrackGrid.append(makeControl("Tamaño (pt)", sizeInp));

      const trackInp = Object.assign(document.createElement("input"), { type: "number", min: -2, max: 20, step: 0.2, value: item.letterSpacing ?? 0, disabled });
      trackInp.dataset.layerLetterSpacing = "";
      trackInp.onchange = () => {
        const val = Number(trackInp.value);
        if (Number.isFinite(val)) edit(() => { item.letterSpacing = round1(clamp(val, -2, 20)); });
      };
      sizeTrackGrid.append(makeControl("Espaciado letras (pt)", trackInp));

      const styleRow = document.createElement("div");
      styleRow.className = "cs-seg-row";
      const toggleBtn = (ic, title, active, onClick) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cs-mini-btn";
        b.innerHTML = icon(ic, 15);
        b.title = title;
        b.disabled = disabled;
        b.setAttribute("aria-pressed", String(Boolean(active)));
        b.onclick = onClick;
        return b;
      };
      styleRow.append(
        toggleBtn("bold", "Negrita", item.bold, () => edit(() => { item.bold = !item.bold; })),
        toggleBtn("italic", "Cursiva", item.italic, () => edit(() => { item.italic = !item.italic; })),
        Object.assign(document.createElement("span"), { className: "cs-mini-sep" }),
        toggleBtn("alignTextLeft", "Alinear izquierda", item.align === "left", () => edit(() => { item.align = "left"; })),
        toggleBtn("alignTextCenter", "Centrar", item.align === "center", () => edit(() => { item.align = "center"; })),
        toggleBtn("alignTextRight", "Alinear derecha", item.align === "right", () => edit(() => { item.align = "right"; })),
      );
      contentSec.append(styleRow);

      const colorLineGrid = grid(contentSec, 2);
      colorLineGrid.append(colorInput("color", "Color"));
      const lhInp = Object.assign(document.createElement("input"), { type: "number", min: 0.8, max: 3, step: 0.05, value: item.lineHeight ?? 1.2, disabled });
      lhInp.onchange = () => {
        const val = Number(lhInp.value);
        if (Number.isFinite(val)) edit(() => { item.lineHeight = round1(clamp(val, 0.8, 3) * 10) / 10; });
      };
      colorLineGrid.append(makeControl("Interlineado", lhInp));

      const autoFitChk = Object.assign(document.createElement("input"), { type: "checkbox", checked: item.autoFit !== false, disabled });
      autoFitChk.onchange = () => edit(() => { item.autoFit = autoFitChk.checked; });
      contentSec.append(makeControl("Ajuste automático al cuadro", autoFitChk, { inline: true }));
      const cornerMode = makeSelect([
        ["scale", "Escalar texto y contenedor"],
        ["box", "Redimensionar solo el contenedor"],
      ], item.cornerResize || "scale");
      cornerMode.disabled = disabled;
      cornerMode.onchange = () => edit(() => { item.cornerResize = cornerMode.value; });
      contentSec.append(makeControl("Al arrastrar desde una esquina", cornerMode));
      opacityControl(contentSec);
    } else if (item.type === "image") {
      const imgSec = section("Imagen / Recurso");
      const currentAsset = assets.find((a) => a.id === item.assetId);
      if (currentAsset?.width && currentAsset?.height) {
        const effDpi = Math.round(Math.min(currentAsset.width / (item.width / 25.4), currentAsset.height / (item.height / 25.4)));
        const dpiInfo = document.createElement("p");
        dpiInfo.className = effDpi < 150 ? "cs-dpi-warn" : "cs-dpi-ok";
        dpiInfo.textContent = effDpi < 150
          ? `Resolución efectiva: ${effDpi} DPI (baja para impresión; se recomienda 300 DPI).`
          : `Resolución efectiva: ${effDpi} DPI (${currentAsset.width}×${currentAsset.height} px).`;
        imgSec.append(dpiInfo);
      }
      if (assets.length) {
        const selAsset = makeSelect(assets.map(({ id, name, kind }) => [id, `${name} (${IMAGE_ROLE_LABELS[kind] || kind})`]), item.assetId);
        selAsset.disabled = disabled;
        selAsset.onchange = () => edit(() => {
          item.assetId = selAsset.value;
          const found = assets.find((a) => a.id === selAsset.value);
          if (found) item.role = found.kind;
        });
        imgSec.append(makeControl("Recurso", selAsset));
      }
      opacityControl(imgSec);
    } else if (item.type === "shape") {
      const shpSec = section("Apariencia de forma");
      const selShape = makeSelect([
        ["rectangle", "Rectángulo"],
        ["ellipse", "Elipse"],
        ["line", "Línea divisoria"],
        ["diamond", "Rombo decorativo"],
        ["frame", "Marco institucional doble"],
      ], item.shape);
      selShape.disabled = disabled;
      selShape.onchange = () => edit(() => { item.shape = selShape.value; });
      shpSec.append(makeControl("Tipo de forma", selShape));

      if (item.shape !== "line" && item.shape !== "frame") {
        const fillChk = Object.assign(document.createElement("input"), { type: "checkbox", checked: item.fillEnabled !== false, disabled });
        fillChk.onchange = () => edit(() => { item.fillEnabled = fillChk.checked; });
        shpSec.append(makeControl("Activar relleno", fillChk, { inline: true }));
      }

      const fillGrid = grid(shpSec, 2);
      if (item.shape !== "line" && (item.fillEnabled !== false || item.shape === "frame")) {
        fillGrid.append(colorInput("color", item.shape === "frame" ? "Marco interior" : "Relleno", "#14213D"));
      }
      fillGrid.append(colorInput("strokeColor", item.shape === "line" ? "Color línea" : "Borde", "#14213D"));

      const borderGrid = grid(shpSec, 2);
      const swInp = Object.assign(document.createElement("input"), { type: "number", min: 0, max: 20, step: 0.2, value: item.strokeWidth ?? 0, disabled });
      swInp.onchange = () => {
        const val = Number(swInp.value);
        if (Number.isFinite(val)) edit(() => {
          item.strokeWidth = clamp(val, 0, 20);
          if (item.strokeWidth > 0 && !item.strokeColor) item.strokeColor = "#14213D";
        });
      };
      borderGrid.append(makeControl("Grosor (mm)", swInp));

      if (item.shape === "rectangle") {
        const radInp = Object.assign(document.createElement("input"), { type: "number", min: 0, max: 100, step: 0.5, value: item.borderRadius ?? 0, disabled });
        radInp.onchange = () => {
          const val = Number(radInp.value);
          if (Number.isFinite(val)) edit(() => { item.borderRadius = clamp(val, 0, 100); });
        };
        borderGrid.append(makeControl("Radio esquina (mm)", radInp));
      }
      opacityControl(shpSec);
    } else if (item.type === "qr") {
      const qrSec = section("Código QR de verificación");
      const qGrid = grid(qrSec, 2);
      qGrid.append(numInput("width", "Tamaño (mm)", {
        min: 20, max: Math.min(page.width, page.height), step: 1,
        onApply: (v) => { item.width = v; item.height = v; },
      }));
      const qzInp = Object.assign(document.createElement("input"), { type: "number", min: 4, max: 8, step: 1, value: Math.max(4, item.quietZone ?? 4), disabled });
      qzInp.onchange = () => {
        const val = Number(qzInp.value);
        if (Number.isFinite(val)) edit(() => { item.quietZone = Math.round(clamp(val, 4, 8)); });
      };
      qGrid.append(makeControl("Zona silencio (mód.)", qzInp, { title: "Mínimo 4 módulos recomendados para lectura fiable" }));
    }

    const geoSec = section("Posición y dimensiones (mm)");
    const g = grid(geoSec, 2);
    g.append(numInput("x", "X (mm)", { min: -MAX_LAYER_MM, max: MAX_LAYER_MM }));
    g.append(numInput("y", "Y (mm)", { min: -MAX_LAYER_MM, max: MAX_LAYER_MM }));
    if (item.type !== "qr") {
      const aspectKey = item.type === "image" ? "preserveAspect" : "lockAspect";
      const aspect = Object.assign(document.createElement("input"), { type: "checkbox", checked: locksAspect(item), disabled });
      aspect.onchange = () => edit(() => { item[aspectKey] = aspect.checked; });
      geoSec.append(makeControl("Bloquear proporciones", aspect, { inline: true }));
      function applySize(key, value) {
        if (!locksAspect(item)) { item[key] = value; return; }
        const factor = clamp(value / item[key], 0.4 / Math.min(item.width, item.height), MAX_LAYER_MM / Math.max(item.width, item.height));
        item.width *= factor;
        item.height *= factor;
      }
      g.append(numInput("width", "Ancho (mm)", { min: 0.4, max: MAX_LAYER_MM, onApply: (value) => applySize("width", value) }));
      g.append(numInput("height", "Alto (mm)", { min: 0.4, max: MAX_LAYER_MM, onApply: (value) => applySize("height", value) }));
    }
    g.append(numInput("rotation", "Rotación (°)", { min: -180, max: 180, step: 1 }));
  }

  function renderLayersList() {
    layersBody.replaceChildren();
    layersBody.hidden = layersCollapsed;
    const count = page.layers.length;
    panel.querySelectorAll("[data-layers-count]").forEach((el) => { el.textContent = `(${count})`; });
    const deskCount = $("[data-layers-count-desk]");
    if (deskCount) deskCount.textContent = String(count);

    if (!count) {
      const empty = document.createElement("p");
      empty.className = "cs-empty-layers";
      empty.textContent = "Sin capas todavía. Usa la barra izquierda para añadir elementos.";
      layersBody.append(empty);
      return;
    }

    const list = document.createElement("ul");
    list.className = "cs-layer-list";

    for (let idx = page.layers.length - 1; idx >= 0; idx -= 1) {
      const item = page.layers[idx];
      const isSelected = selectedIds.has(item.id);
      const li = document.createElement("li");
      li.className = "cs-layer-row";
      if (isSelected) li.classList.add("is-selected");
      if (item.visible === false) li.classList.add("is-hidden");
      if (item.locked) li.classList.add("is-locked");
      li.dataset.layerId = item.id;
      li.draggable = !item.locked;

      const grip = document.createElement("span");
      grip.className = "cs-layer-grip";
      grip.innerHTML = icon("grip", 13);
      grip.title = "Arrastra para reordenar capa";

      const typeIc = document.createElement("span");
      typeIc.className = "cs-layer-type-ic";
      typeIc.innerHTML = icon(layerIconName(item), 14);

      const labelBtn = document.createElement("button");
      labelBtn.type = "button";
      labelBtn.className = "cs-layer-name-btn";
      labelBtn.textContent = defaultLayerName(item, page.fields);
      labelBtn.title = "Clic seleccionar · Shift/Ctrl+Clic múltiple · Doble clic renombrar";
      labelBtn.onclick = (event) => {
        expandGroupSelection(item, event.shiftKey || event.ctrlKey || event.metaKey);
        refresh();
      };
      labelBtn.ondblclick = (event) => {
        event.stopPropagation();
        const input = Object.assign(document.createElement("input"), {
          type: "text", className: "cs-layer-rename", maxLength: 120,
          value: item.name || defaultLayerName(item, page.fields),
        });
        const commit = () => edit(() => { item.name = input.value.trim() || undefined; });
        input.onblur = commit;
        input.onkeydown = (e) => {
          if (e.key === "Enter") { e.preventDefault(); input.blur(); }
          if (e.key === "Escape") { e.preventDefault(); refresh(); }
        };
        labelBtn.replaceWith(input);
        input.focus();
        input.select();
      };

      const actions = document.createElement("div");
      actions.className = "cs-layer-row-actions";
      if (item.groupId) {
        const gBadge = document.createElement("span");
        gBadge.className = "cs-group-pill";
        gBadge.innerHTML = icon("group", 11);
        gBadge.title = "Capa agrupada";
        actions.append(gBadge);
      }

      const mkBtn = (ic, title, active, onClick, disabledBtn = false) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cs-row-btn";
        b.innerHTML = icon(ic, 13);
        b.title = title;
        b.setAttribute("aria-label", `${title}: ${defaultLayerName(item, page.fields)}`);
        b.disabled = disabledBtn;
        if (active) b.classList.add("is-active");
        b.onclick = (ev) => { ev.stopPropagation(); onClick(); };
        return b;
      };

      actions.append(
        mkBtn(item.visible === false ? "eyeOff" : "eye", item.visible === false ? "Mostrar capa" : "Ocultar capa", item.visible === false, () => {
          edit(() => { item.visible = item.visible === false ? true : false; });
        }),
        mkBtn(item.locked ? "lock" : "unlock", item.locked ? "Desbloquear capa" : "Bloquear capa", item.locked, () => {
          edit(() => { item.locked = !item.locked; });
        }),
        mkBtn("duplicate", "Duplicar capa", false, () => { selectedIds = new Set([item.id]); duplicateSelected(); }),
        mkBtn("trash", "Eliminar capa", false, () => {
          if (item.locked) return;
          edit(() => { page.layers.splice(page.layers.indexOf(item), 1); selectedIds.delete(item.id); });
        }, item.locked),
      );

      li.addEventListener("dragstart", (ev) => { dragLayerId = item.id; ev.dataTransfer.effectAllowed = "move"; li.classList.add("is-dragging"); });
      li.addEventListener("dragend", () => { dragLayerId = null; li.classList.remove("is-dragging"); list.querySelectorAll(".is-drop-over").forEach((el) => el.classList.remove("is-drop-over")); });
      li.addEventListener("dragover", (ev) => { if (!dragLayerId || dragLayerId === item.id) return; ev.preventDefault(); li.classList.add("is-drop-over"); });
      li.addEventListener("dragleave", () => li.classList.remove("is-drop-over"));
      li.addEventListener("drop", (ev) => {
        ev.preventDefault();
        li.classList.remove("is-drop-over");
        if (!dragLayerId || dragLayerId === item.id) return;
        const fromIdx = page.layers.findIndex((l) => l.id === dragLayerId);
        const toIdx = page.layers.findIndex((l) => l.id === item.id);
        if (fromIdx < 0 || toIdx < 0) return;
        edit(() => { const [movedItem] = page.layers.splice(fromIdx, 1); page.layers.splice(toIdx, 0, movedItem); });
      });

      li.append(grip, typeIc, labelBtn, actions);
      list.append(li);
    }
    layersBody.append(list);
  }

  function renderAlignAndDocBar() {
    const presetName = Object.keys(PAGE_SIZES).find((name) => {
      const [w, h] = PAGE_SIZES[name];
      return (w === page.width && h === page.height) || (h === page.width && w === page.height);
    });
    const presetLabel = presetName === "a4" ? "A4" : presetName === "letter" ? "Carta" : "Personalizado";
    docBadge.textContent = `${page.width} × ${page.height} mm · ${presetLabel}`;
    previewPill.hidden = !previewMode;

    const warnings = computePrintWarnings();
    if (warnings.length && !previewMode) {
      preflightBadge.hidden = false;
      preflightBadge.textContent = warnings[0];
      preflightBadge.title = warnings.join(" · ");
    } else {
      preflightBadge.hidden = true;
    }

    const sel = getSelectedLayers();
    alignBar.hidden = previewMode || !sel.length;
    if (!alignBar.hidden) {
      const showDist = sel.length >= 3;
      const showGroup = sel.length >= 2;
      const hasGrouped = sel.some((l) => l.groupId);
      $('[data-align="dist-h"]').hidden = !showDist;
      $('[data-align="dist-v"]').hidden = !showDist;
      $("[data-group-sep]").hidden = !showGroup && !hasGrouped;
      $('[data-action="group"]').hidden = !showGroup;
      $('[data-action="ungroup"]').hidden = !hasGrouped;
    }
  }

  async function downloadPreviewFile(format) {
    try {
      const sampleParticipant = Object.fromEntries(page.fields.map((f) => [f.key, sampleValueForField(f.key, page.fields)]));
      const res = await fetch(`/api/certificate-studio/admin/preview/${format}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Certificate-Studio": "1" },
        body: JSON.stringify({
          name: nameInput.value || "Vista previa",
          document: page,
          participant: sampleParticipant,
          dpi: 300,
          watermark: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "No se pudo generar la prueba.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `prueba-certificado.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      announce(`Prueba ${format.toUpperCase()} generada sin consumir folios oficiales.`);
    } catch (error) {
      announce(error.message, true);
    }
  }

  function renderDrawer() {
    panel.querySelectorAll("[data-drawer-toggle]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.drawerToggle === activeDrawer);
      btn.setAttribute("aria-pressed", String(btn.dataset.drawerToggle === activeDrawer));
    });
    if (!activeDrawer) {
      drawerPanel.hidden = true;
      drawerPanel.replaceChildren();
      return;
    }
    drawerPanel.hidden = false;
    drawerPanel.replaceChildren();

    const titles = {
      document: "Documento e impresión",
      fields: "Campos dinámicos",
      images: "Imágenes, logos y marcos",
      signatures: "Firmas protegidas",
      seals: "Sellos institucionales",
      background: "Fondo del certificado",
    };

    const head = document.createElement("header");
    head.className = "cs-drawer-head";
    head.innerHTML = `<h3>${titles[activeDrawer]}</h3>`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "cs-row-btn";
    closeBtn.innerHTML = icon("close", 15);
    closeBtn.title = "Cerrar panel";
    closeBtn.onclick = () => {
      const opener = $(`[data-drawer-toggle="${activeDrawer}"]`);
      activeDrawer = null;
      renderDrawer();
      renderPaper();
      opener?.focus({ preventScroll: true });
    };
    head.append(closeBtn);

    const body = document.createElement("div");
    body.className = "cs-drawer-body";
    drawerPanel.append(head, body);

    if (activeDrawer === "document") {
      const currentPreset = Object.keys(PAGE_SIZES).find((name) => {
        const [w, h] = PAGE_SIZES[name];
        return (w === page.width && h === page.height) || (h === page.width && w === page.height);
      }) || "custom";
      const orientation = page.width >= page.height ? "landscape" : "portrait";

      const catSel = makeSelect(Object.entries(CATEGORY_LABELS), templateCategory);
      catSel.onchange = () => { templateCategory = catSel.value; setDirty(true); };
      const presetSel = makeSelect([["a4", "A4 (297 × 210 mm)"], ["letter", "Carta (279.4 × 215.9 mm)"], ["custom", "Personalizado"]], currentPreset);
      const orientSel = makeSelect([["landscape", "Horizontal"], ["portrait", "Vertical"]], orientation);
      const widthInp = Object.assign(document.createElement("input"), { type: "number", min: 70, max: 600, step: 0.1, value: page.width });
      const heightInp = Object.assign(document.createElement("input"), { type: "number", min: 70, max: 600, step: 0.1, value: page.height });
      const bleedSel = makeSelect([["0", "Sin sangrado"], ["3", "3 mm (imprenta)"], ["5", "5 mm"]], String(page.bleedMm || 0));
      bleedSel.onchange = () => edit(() => { page.bleedMm = Number(bleedSel.value); }, { renderDrawerToo: true });

      const resizeDoc = (w, h) => edit(() => {
        page.width = round1(clamp(w, 70, 600));
        page.height = round1(clamp(h, 70, 600));
        for (const item of page.layers) fitLayer(item);
      }, { renderDrawerToo: true });

      presetSel.onchange = () => {
        const sz = PAGE_SIZES[presetSel.value];
        if (sz) resizeDoc(...(orientSel.value === "portrait" ? [...sz].reverse() : sz));
        else widthInp.focus();
      };
      orientSel.onchange = () => {
        if ((page.width < page.height) !== (orientSel.value === "portrait")) resizeDoc(page.height, page.width);
      };
      widthInp.onchange = () => resizeDoc(Number(widthInp.value) || page.width, page.height);
      heightInp.onchange = () => resizeDoc(page.width, Number(heightInp.value) || page.height);

      const guidesChk = Object.assign(document.createElement("input"), { type: "checkbox", checked: showGuides });
      guidesChk.onchange = () => { showGuides = guidesChk.checked; renderPaper(); };
      const rulersChk = Object.assign(document.createElement("input"), { type: "checkbox", checked: showRulers });
      rulersChk.onchange = () => { showRulers = rulersChk.checked; renderPaper(); };
      const snapChk = Object.assign(document.createElement("input"), { type: "checkbox", checked: snapEnabled });
      snapChk.onchange = () => { snapEnabled = snapChk.checked; };

      const dimGrid = document.createElement("div");
      dimGrid.className = "cs-prop-grid cs-prop-grid--2";
      dimGrid.append(makeControl("Ancho (mm)", widthInp), makeControl("Alto (mm)", heightInp));

      const exportBox = document.createElement("div");
      exportBox.className = "cs-drawer-subbox";
      exportBox.innerHTML = `<h4>Prueba de impresión (sin folio)</h4><p class="cs-drawer-hint">Genera un archivo con marca de prueba para verificar fidelidad antes de emitir.</p>`;
      const expBtns = document.createElement("div");
      expBtns.className = "cs-actions";
      const pdfBtn = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-secondary cs-btn-sm", textContent: "Exportar PDF prueba" });
      pdfBtn.onclick = () => downloadPreviewFile("pdf");
      const pngBtn = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-secondary cs-btn-sm", textContent: "Exportar PNG 300 DPI" });
      pngBtn.onclick = () => downloadPreviewFile("png");
      expBtns.append(pdfBtn, pngBtn);
      exportBox.append(expBtns);

      body.append(
        makeControl("Categoría de plantilla", catSel),
        makeControl("Formato físico", presetSel),
        makeControl("Orientación", orientSel),
        dimGrid,
        makeControl("Guías de sangrado", bleedSel),
        makeControl("Margen de seguridad (10 mm)", guidesChk, { inline: true }),
        makeControl("Reglas horizontales y verticales", rulersChk, { inline: true }),
        makeControl("Ajuste magnético", snapChk, { inline: true }),
        exportBox,
      );
    } else if (activeDrawer === "fields") {
      const hint = document.createElement("p");
      hint.className = "cs-drawer-hint";
      hint.textContent = "Arrastra un campo al lienzo o pulsa + para insertarlo en el certificado.";
      body.append(hint);

      const list = document.createElement("ul");
      list.className = "cs-field-cards";
      for (const f of [...page.fields, ...SYSTEM_FIELDS]) {
        const automatic = Boolean(systemField(f.key));
        const li = document.createElement("li");
        li.className = "cs-field-card";
        li.draggable = true;
        li.title = `Arrastra «${f.label}» al lienzo`;
        li.addEventListener("dragstart", (ev) => {
          ev.dataTransfer.setData("application/x-cs-field", f.key);
          ev.dataTransfer.effectAllowed = "copy";
        });

        const meta = document.createElement("div");
        meta.className = "cs-field-card-meta";
        const label = Object.assign(document.createElement("strong"), { textContent: `${f.label}${f.required ? " *" : ""}` });
        const key = Object.assign(document.createElement("span"), {
          textContent: automatic ? `{${f.key}} · Automático` : `{${f.key}}`,
        });
        meta.append(label, key);

        const btns = document.createElement("div");
        btns.className = "cs-field-card-btns";
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "cs-row-btn";
        addBtn.innerHTML = icon("plus", 14);
        addBtn.title = `Insertar {${f.key}}`;
        addBtn.onclick = () => addFieldLayer(f.key);
        btns.append(addBtn);

        if (f.key !== "nombre" && !automatic) {
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "cs-row-btn";
          delBtn.innerHTML = icon("trash", 14);
          delBtn.title = "Quitar campo dinámico";
          delBtn.onclick = () => {
            if (page.layers.some((item) => item.type === "field" && item.field === f.key)) {
              announce("Quita primero las capas que usan ese campo.", true);
              return;
            }
            edit(() => page.fields.splice(page.fields.indexOf(f), 1), { renderDrawerToo: true });
          };
          btns.append(delBtn);
        }
        li.append(meta, btns);
        list.append(li);
      }
      body.append(list);

      const addBox = document.createElement("div");
      addBox.className = "cs-drawer-subbox";
      addBox.innerHTML = `<h4>Nuevo campo dinámico</h4>`;
      const keyInp = Object.assign(document.createElement("input"), { maxLength: 40, placeholder: "ej. curso, horas, fecha" });
      const labelInp = Object.assign(document.createElement("input"), { maxLength: 80, placeholder: "ej. Nombre del curso" });
      const reqChk = Object.assign(document.createElement("input"), { type: "checkbox", checked: true });
      const addFieldBtn = document.createElement("button");
      addFieldBtn.type = "button";
      addFieldBtn.className = "btn btn-secondary";
      addFieldBtn.innerHTML = `${icon("plus", 15)} Añadir campo`;
      addFieldBtn.onclick = () => {
        const k = keyInp.value.trim().toLowerCase();
        const l = labelInp.value.trim();
        if (systemField(k)) return announce("Esa clave se completa automáticamente al emitir.", true);
        if (!/^[a-z][a-z0-9_]{0,39}$/.test(k) || !l || page.fields.some((f) => f.key === k) || page.fields.length >= 20) {
          announce("Usa una clave minúscula sin espacios (a-z, 0-9, _), una etiqueta y máximo 20 campos.", true);
          return;
        }
        edit(() => page.fields.push({ key: k, label: l, required: reqChk.checked }), { renderDrawerToo: true });
      };
      addBox.append(makeControl("Clave interna", keyInp), makeControl("Etiqueta visible", labelInp), makeControl("Obligatorio", reqChk, { inline: true }), addFieldBtn);
      body.append(addBox);
    } else if (activeDrawer === "background") {
      const swatches = document.createElement("div");
      swatches.className = "cs-swatches";
      for (const hex of BG_SWATCHES) {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "cs-swatch";
        sw.style.background = hex;
        sw.title = hex;
        sw.setAttribute("aria-pressed", String(page.background.toLowerCase() === hex.toLowerCase()));
        sw.onclick = () => edit(() => { page.background = hex; }, { renderDrawerToo: true });
        swatches.append(sw);
      }
      const bgPicker = Object.assign(document.createElement("input"), { type: "color", value: page.background });
      bgPicker.onchange = () => edit(() => { page.background = bgPicker.value; }, { renderDrawerToo: true });
      body.append(makeControl("Paleta institucional", swatches), makeControl("Color personalizado", bgPicker));

      const bgImgBox = document.createElement("div");
      bgImgBox.className = "cs-drawer-subbox";
      bgImgBox.innerHTML = `<h4>Imagen de fondo</h4><p class="cs-drawer-hint">Admite PNG, JPEG o WebP hasta 8 MB. Para imprimir en A4 a 300 DPI, usa 3508 × 2480 px.</p>`;

      if (page.backgroundAssetId) {
        const opPct = Math.round((page.backgroundOpacity ?? 1) * 100);
        const opWrap = document.createElement("div");
        opWrap.className = "cs-range-wrap";
        const opRange = Object.assign(document.createElement("input"), { type: "range", min: 5, max: 100, step: 5, value: opPct });
        const opOut = Object.assign(document.createElement("span"), { className: "cs-range-val", textContent: `${opPct}%` });
        opRange.oninput = () => { opOut.textContent = `${opRange.value}%`; };
        opRange.onchange = () => edit(() => { page.backgroundOpacity = Number(opRange.value) / 100; });
        opWrap.append(opRange, opOut);

        const removeBgBtn = document.createElement("button");
        removeBgBtn.type = "button";
        removeBgBtn.className = "btn btn-secondary cs-btn-danger";
        removeBgBtn.innerHTML = `${icon("trash", 14)} Quitar imagen de fondo`;
        removeBgBtn.onclick = () => edit(() => { page.backgroundAssetId = null; page.backgroundOpacity = 1; }, { renderDrawerToo: true });
        bgImgBox.append(makeControl("Opacidad del fondo", opWrap), removeBgBtn);
      }

      bgImgBox.append(buildUploadForm("background", "Subir imagen de fondo", (asset) => {
        edit(() => { page.backgroundAssetId = asset.id; page.backgroundOpacity = 1; }, { renderDrawerToo: true });
      }));

      const bgAssets = assets.filter((a) => ["background", "image", "frame"].includes(a.kind));
      if (bgAssets.length) {
        const gallery = document.createElement("div");
        gallery.className = "cs-asset-grid";
        for (const a of bgAssets) {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "cs-asset-card";
          if (page.backgroundAssetId === a.id) card.classList.add("is-selected");
          card.title = `Usar «${a.name}» como fondo completo`;
          card.innerHTML = `<img src="${assetUrl(a.id)}" alt=""><span>${a.name}</span>`;
          card.onclick = () => edit(() => { page.backgroundAssetId = a.id; }, { renderDrawerToo: true });
          gallery.append(card);
        }
        bgImgBox.append(gallery);
      }
      body.append(bgImgBox);
    } else if (["images", "signatures", "seals"].includes(activeDrawer)) {
      const kindMap = { images: ["image", "logo", "frame", "decorative"], signatures: ["signature"], seals: ["seal"] };
      const defaultKind = activeDrawer === "signatures" ? "signature" : activeDrawer === "seals" ? "seal" : "image";
      const filtered = assets.filter((a) => kindMap[activeDrawer].includes(a.kind));

      if (activeDrawer === "signatures") {
        const help = document.createElement("p");
        help.className = "cs-drawer-hint";
        help.textContent = "Selecciona el archivo y pulsa Subir e insertar firma. Luego guarda la plantilla.";
        body.append(help);
      }
      const submitLabel = activeDrawer === "signatures" ? "Subir e insertar firma" : "Subir a biblioteca";
      body.append(buildUploadForm(defaultKind, submitLabel, (asset) => {
        addImageLayer(asset);
        renderDrawer();
      }, activeDrawer === "images"));

      const listHead = document.createElement("p");
      listHead.className = "cs-drawer-hint";
      listHead.textContent = filtered.length ? "Haz clic en un recurso de la biblioteca para insertarlo." : "Todavía no hay recursos en esta categoría.";
      body.append(listHead);

      if (filtered.length) {
        const gallery = document.createElement("div");
        gallery.className = "cs-asset-grid";
        for (const a of filtered) {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "cs-asset-card";
          card.title = `Insertar «${a.name}» (${a.width || "?"}×${a.height || "?"} px)`;
          card.innerHTML = `<img src="${assetUrl(a.id)}" alt=""><span>${a.name}</span>`;
          card.onclick = () => addImageLayer(a);
          gallery.append(card);
        }
        body.append(gallery);
      }
    }
  }

  function buildUploadForm(defaultKind, submitLabel, onUploaded, allowCategoryChoice = false) {
    const f = document.createElement("form");
    f.className = "cs-upload-form";
    const nameEl = Object.assign(document.createElement("input"), { name: "name", required: true, maxLength: 160, placeholder: "Nombre del recurso" });
    const fileEl = Object.assign(document.createElement("input"), { name: "file", type: "file", accept: "image/png,image/jpeg,image/webp", required: true });
    if (defaultKind === "signature") {
      let suggestedName = "";
      fileEl.addEventListener("change", () => {
        if (nameEl.value && nameEl.value !== suggestedName) return;
        suggestedName = (fileEl.files[0]?.name ?? "").replace(/\.[^.]+$/, "").trim().slice(0, 160);
        nameEl.value = suggestedName;
      });
    }
    const kindEl = allowCategoryChoice
      ? Object.assign(makeSelect([["image", "Imagen"], ["logo", "Logotipo"], ["frame", "Marco"], ["decorative", "Decorativo"]], defaultKind), { name: "kind" })
      : Object.assign(document.createElement("input"), { name: "kind", type: "hidden", value: defaultKind });
    const submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = "btn btn-secondary";
    submitBtn.innerHTML = `${icon("upload", 15)} ${submitLabel}`;

    f.append(makeControl("Nombre", nameEl));
    if (allowCategoryChoice) f.append(makeControl("Categoría", kindEl));
    else f.append(kindEl);
    f.append(makeControl("Imagen PNG / JPEG / WebP", fileEl), submitBtn);

    f.onsubmit = async (ev) => {
      ev.preventDefault();
      submitBtn.disabled = true;
      try {
        const asset = await studioRequest("/assets", { method: "POST", body: new FormData(f) });
        assets.unshift(asset);
        f.reset();
        onUploaded(asset);
        if (defaultKind !== "signature" || page.layers.some((layer) => layer.assetId === asset.id)) {
          announce(defaultKind === "signature" ? `Firma «${asset.name}» insertada. Guarda la plantilla para conservarla.`
            : `Recurso «${asset.name}» guardado en la biblioteca.`);
        }
      } catch (error) {
        announce(error.message, true);
      } finally {
        submitBtn.disabled = false;
      }
    };
    return f;
  }

  function renderInspectorAndBars() {
    renderAlignAndDocBar();
    renderProperties();
    renderLayersList();
    $('[data-action="undo"]').disabled = !history.length;
    $('[data-action="redo"]').disabled = !future.length;
    const selected = getSelectedLayers().length > 0;
    const inspectorTab = mobileInspectorTab || (selected ? "properties" : "layers");
    shell.classList.toggle("cs-editor-has-selection", selected);
    $("[data-toggle-props]").setAttribute("aria-expanded", String(!propsCollapsed));
    $("[data-toggle-layers]").setAttribute("aria-expanded", String(!layersCollapsed));
    $("[data-inspector-split]").hidden = !selected || propsCollapsed || layersCollapsed;
    panel.querySelectorAll("[data-inspector-tab]").forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.inspectorTab === inspectorTab));
    });
    panel.querySelectorAll("[data-inspector-section]").forEach((sec) => {
      sec.classList.toggle("is-mobile-active", sec.dataset.inspectorSection === inspectorTab);
    });
  }

  function refresh({ renderDrawerToo = false } = {}) {
    renderPaper();
    renderInspectorAndBars();
    if (renderDrawerToo || activeDrawer === "document") renderDrawer();
  }

  function addLayer(type, overrides = {}) {
    if (page.layers.length >= 80) return announce("Se permiten hasta 80 capas por plantilla.", true);
    if (type === "image" && !assets.length && !overrides.assetId) {
      activeDrawer = "images";
      renderDrawer();
      return announce("Sube un recurso a la biblioteca primero.", true);
    }
    const defaults = {
      text: { name: "Texto", text: "Texto del certificado", width: 110, height: 18, ...DEFAULT_TYPOGRAPHY },
      field: { name: "Campo dinámico", field: "nombre", width: 140, height: 18, ...DEFAULT_TYPOGRAPHY, size: 26, bold: true },
      shape: { name: "Rectángulo", shape: "rectangle", width: 70, height: 30, color: "#dceafa", fillEnabled: true, strokeColor: "#14213D", strokeWidth: 0, borderRadius: 0 },
      image: { name: "Imagen", assetId: assets[0]?.id, width: 45, height: 35, preserveAspect: true, role: "image" },
      qr: { name: "Código QR", width: 28, height: 28, quietZone: 4 },
    };
    const base = defaults[type];
    const width = overrides.width ?? base.width;
    const height = overrides.height ?? base.height;
    const cx = round1(Math.max(10, (page.width - width) / 2));
    const cy = round1(Math.max(10, (page.height - height) / 2));
    edit(() => {
      const item = {
        id: crypto.randomUUID(),
        type,
        x: overrides.x ?? cx,
        y: overrides.y ?? cy,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1,
        ...base,
        ...overrides,
      };
      fitLayer(item);
      page.layers.push(item);
      selectedIds = new Set([item.id]);
    });
  }

  function addFieldLayer(fieldKey, pos = {}) {
    const def = systemField(fieldKey) || page.fields.find((f) => f.key === fieldKey);
    addLayer("field", {
      field: fieldKey,
      name: def ? def.label : fieldKey,
      size: fieldKey === "nombre" ? 28 : 16,
      bold: fieldKey === "nombre",
      ...pos,
    });
  }

  function addImageLayer(asset) {
    const sizes = { signature: [52, 22], seal: [30, 30], logo: [34, 34], frame: [page.width - 20, page.height - 20], decorative: [40, 40], image: [60, 45] };
    const [width, height] = sizes[asset.kind] || sizes.image;
    addLayer("image", {
      assetId: asset.id,
      name: asset.name,
      role: asset.kind,
      width,
      height,
      preserveAspect: true,
    });
  }

  function duplicateSelected() {
    const sel = getSelectedLayers();
    if (!sel.length) return;
    if (page.layers.length + sel.length > 80) return announce("Se permiten hasta 80 capas por plantilla.", true);
    edit(() => {
      const nextSel = new Set();
      const groupMap = new Map();
      for (const item of sel) {
        const clone = structuredClone(item);
        clone.id = crypto.randomUUID();
        clone.locked = false;
        if (clone.groupId) {
          if (!groupMap.has(clone.groupId)) groupMap.set(clone.groupId, crypto.randomUUID());
          clone.groupId = groupMap.get(clone.groupId);
        }
        clone.x += 5;
        clone.y += 5;
        fitLayer(clone);
        page.layers.push(clone);
        nextSel.add(clone.id);
      }
      selectedIds = nextSel;
    });
  }

  function deleteSelected() {
    const removable = getSelectedLayers().filter((l) => !l.locked);
    if (!removable.length) return;
    const ids = new Set(removable.map((l) => l.id));
    edit(() => {
      page.layers = page.layers.filter((l) => !ids.has(l.id));
      selectedIds.clear();
    });
  }

  function groupSelected() {
    const sel = getSelectedLayers().filter((l) => !l.locked);
    if (sel.length < 2) return;
    const gid = crypto.randomUUID();
    edit(() => { for (const l of sel) l.groupId = gid; });
    announce(`${sel.length} capas agrupadas.`);
  }

  function ungroupSelected() {
    const sel = getSelectedLayers().filter((l) => l.groupId && !l.locked);
    if (!sel.length) return;
    edit(() => { for (const l of sel) l.groupId = null; });
    announce("Capas desagrupadas.");
  }

  function alignSelected(mode) {
    const sel = getSelectedLayers().filter((l) => !l.locked);
    if (!sel.length) return;
    const ref = sel.length === 1
      ? { minX: 0, minY: 0, maxX: page.width, maxY: page.height }
      : {
        minX: Math.min(...sel.map((l) => l.x)),
        minY: Math.min(...sel.map((l) => l.y)),
        maxX: Math.max(...sel.map((l) => l.x + l.width)),
        maxY: Math.max(...sel.map((l) => l.y + l.height)),
      };
    edit(() => {
      if (mode === "left") sel.forEach((l) => { l.x = ref.minX; fitLayer(l); });
      else if (mode === "center-h") sel.forEach((l) => { l.x = (ref.minX + ref.maxX - l.width) / 2; fitLayer(l); });
      else if (mode === "right") sel.forEach((l) => { l.x = ref.maxX - l.width; fitLayer(l); });
      else if (mode === "top") sel.forEach((l) => { l.y = ref.minY; fitLayer(l); });
      else if (mode === "center-v") sel.forEach((l) => { l.y = (ref.minY + ref.maxY - l.height) / 2; fitLayer(l); });
      else if (mode === "bottom") sel.forEach((l) => { l.y = ref.maxY - l.height; fitLayer(l); });
      else if (mode === "fit-margins") {
        const margin = 10;
        const innerW = Math.max(20, page.width - margin * 2);
        const innerH = Math.max(20, page.height - margin * 2);
        sel.forEach((l) => {
          l.width = Math.min(l.width, innerW);
          l.height = Math.min(l.height, innerH);
          l.x = clamp(l.x, margin, page.width - margin - l.width);
          l.y = clamp(l.y, margin, page.height - margin - l.height);
          fitLayer(l);
        });
      } else if (mode === "dist-h" && sel.length >= 3) {
        const sorted = [...sel].sort((a, b) => a.x - b.x);
        const first = sorted[0], last = sorted[sorted.length - 1];
        const totalW = sorted.reduce((acc, l) => acc + l.width, 0);
        const gap = ((last.x + last.width) - first.x - totalW) / (sorted.length - 1);
        let cursor = first.x;
        for (const l of sorted) { l.x = cursor; fitLayer(l); cursor += l.width + gap; }
      } else if (mode === "dist-v" && sel.length >= 3) {
        const sorted = [...sel].sort((a, b) => a.y - b.y);
        const first = sorted[0], last = sorted[sorted.length - 1];
        const totalH = sorted.reduce((acc, l) => acc + l.height, 0);
        const gap = ((last.y + last.height) - first.y - totalH) / (sorted.length - 1);
        let cursor = first.y;
        for (const l of sorted) { l.y = cursor; fitLayer(l); cursor += l.height + gap; }
      }
    });
  }

  function undo() {
    if (!history.length) return;
    future.push(page);
    page = history.pop();
    selectedIds = new Set([...selectedIds].filter((id) => page.layers.some((l) => l.id === id)));
    setDirty(true);
    refresh({ renderDrawerToo: Boolean(activeDrawer) });
  }

  function redo() {
    if (!future.length) return;
    history.push(page);
    page = future.pop();
    selectedIds = new Set([...selectedIds].filter((id) => page.layers.some((l) => l.id === id)));
    setDirty(true);
    refresh({ renderDrawerToo: Boolean(activeDrawer) });
  }

  function setExpanded(next) {
    if (expandedMode === next) return;
    expandedMode = next;
    const btn = $('[data-action="expand"]');
    btn.setAttribute("aria-pressed", String(expandedMode));
    const label = expandedMode ? "Volver a Gestión" : "Expandir";
    btn.title = expandedMode ? label : "Expandir en esta ventana";
    btn.innerHTML = `${icon(expandedMode ? "collapse" : "expand", 16)}<span>${label}</span>`;
    closeContextMenu();
    onExpandChange?.(expandedMode);
    btn.focus({ preventScroll: true });
  }

  function onFullscreenChange() {
    const fullscreen = document.fullscreenElement === fullscreenTarget;
    fullscreenButton.setAttribute("aria-pressed", String(fullscreen));
    const label = fullscreen ? "Salir de pantalla completa" : "Pantalla completa";
    fullscreenButton.title = label;
    fullscreenButton.setAttribute("aria-label", label);
    fullscreenButton.querySelector("span").textContent = label;
    if (wasFullscreen && !fullscreen && expandedMode && !panel.contains(document.activeElement)) {
      fullscreenButton.focus({ preventScroll: true });
    }
    wasFullscreen = fullscreen;
  }

  async function toggleFullscreen() {
    if (fullscreenPending) return;
    fullscreenPending = true;
    try {
      if (document.fullscreenElement === fullscreenTarget) {
        await document.exitFullscreen();
      } else {
        setExpanded(true);
        fullscreenButton.focus({ preventScroll: true });
        if (!document.fullscreenEnabled || !fullscreenTarget?.requestFullscreen) {
          announce("El navegador permite ampliar el editor dentro de la ventana.", true);
          return;
        }
        await fullscreenTarget.requestFullscreen();
      }
    } catch {
      announce("No se pudo cambiar la pantalla completa del navegador.", true);
    } finally {
      fullscreenPending = false;
    }
  }

  async function returnToManagement() {
    if (fullscreenPending) return;
    if (document.fullscreenElement === fullscreenTarget) {
      await toggleFullscreen();
      if (document.fullscreenElement === fullscreenTarget) return;
    }
    setExpanded(false);
  }

  const toolsToggle = $("[data-tools-toggle]");
  const inspectorToggle = $("[data-inspector-toggle]");
  const divider = $(".cs-inspector-resize");
  const inspectorSplit = $("[data-inspector-split]");

  function renderLayout() {
    $(".cs-tool-rail").hidden = layout.toolsCollapsed;
    $(".cs-inspector").hidden = layout.inspectorCollapsed;
    divider.hidden = layout.inspectorCollapsed;
    toolsToggle.setAttribute("aria-expanded", String(!layout.toolsCollapsed));
    inspectorToggle.setAttribute("aria-expanded", String(!layout.inspectorCollapsed));
    shell.style.setProperty("--cs-inspector-width", `${layout.inspectorWidth}px`);
    divider.setAttribute("aria-valuenow", String(layout.inspectorWidth));
    divider.setAttribute("aria-valuetext", `${layout.inspectorWidth} píxeles`);
    shell.style.setProperty("--cs-properties-share", layout.propertiesShare);
    inspectorSplit.setAttribute("aria-valuenow", String(layout.propertiesShare));
    inspectorSplit.setAttribute("aria-valuetext", `${layout.propertiesShare} % para Propiedades`);
  }

  function saveLayout() {
    try { localStorage.setItem(WORKSPACE_KEY, JSON.stringify(layout)); } catch {}
  }

  toolsToggle.onclick = () => {
    layout.toolsCollapsed = !layout.toolsCollapsed;
    if (layout.toolsCollapsed && activeDrawer !== "document") { activeDrawer = null; renderDrawer(); }
    renderLayout();
    saveLayout();
  };
  inspectorToggle.onclick = () => {
    layout.inspectorCollapsed = !layout.inspectorCollapsed;
    renderLayout();
    saveLayout();
  };
  divider.onpointerdown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    divider.focus({ preventScroll: true });
    divider.setPointerCapture(event.pointerId);
    const before = $(".cs-inspector").getBoundingClientRect().width;
    divider.onpointermove = (move) => {
      layout.inspectorWidth = clamp(Math.round(before + event.clientX - move.clientX), 244, 440);
      renderLayout();
    };
    divider.addEventListener("lostpointercapture", () => {
      divider.onpointermove = null;
      saveLayout();
    }, { once: true });
  };
  divider.onkeydown = (event) => {
    const widths = { ArrowLeft: layout.inspectorWidth + 16, ArrowRight: layout.inspectorWidth - 16, Home: 244, End: 440 };
    if (widths[event.key] === undefined) return;
    event.preventDefault();
    layout.inspectorWidth = clamp(widths[event.key], 244, 440);
    renderLayout();
    saveLayout();
  };
  inspectorSplit.onpointerdown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    inspectorSplit.focus({ preventScroll: true });
    inspectorSplit.setPointerCapture(event.pointerId);
    const height = $(".cs-inspector").clientHeight;
    const before = layout.propertiesShare;
    inspectorSplit.onpointermove = (move) => {
      layout.propertiesShare = clamp(Math.round(before + 100 * (move.clientY - event.clientY) / height), 25, 75);
      renderLayout();
    };
    inspectorSplit.addEventListener("lostpointercapture", () => {
      inspectorSplit.onpointermove = null;
      saveLayout();
    }, { once: true });
  };
  inspectorSplit.onkeydown = (event) => {
    const shares = { ArrowUp: layout.propertiesShare - 5, ArrowDown: layout.propertiesShare + 5, Home: 25, End: 75 };
    if (shares[event.key] === undefined) return;
    event.preventDefault();
    layout.propertiesShare = clamp(shares[event.key], 25, 75);
    renderLayout();
    saveLayout();
  };

  // Click rulers to add custom guides
  rulerH.onclick = (ev) => {
    const r = rulerH.getBoundingClientRect();
    const xMm = round1(clamp((ev.clientX - r.left) / scale, 1, page.width - 1));
    customGuides.v.push(xMm);
    renderPaper();
  };
  rulerV.onclick = (ev) => {
    const r = rulerV.getBoundingClientRect();
    const yMm = round1(clamp((ev.clientY - r.top) / scale, 1, page.height - 1));
    customGuides.h.push(yMm);
    renderPaper();
  };

  // Collapsible right panels
  $("[data-toggle-props]").onclick = () => { propsCollapsed = !propsCollapsed; renderInspectorAndBars(); };
  $("[data-toggle-layers]").onclick = () => { layersCollapsed = !layersCollapsed; renderInspectorAndBars(); };

  // Event bindings
  panel.querySelectorAll("[data-layer]").forEach((btn) => { btn.onclick = () => addLayer(btn.dataset.layer); });
  panel.querySelectorAll("[data-drawer-toggle]").forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.drawerToggle;
      activeDrawer = activeDrawer === target ? null : target;
      renderDrawer();
      requestAnimationFrame(renderPaper);
    };
  });
  panel.querySelectorAll("[data-align]").forEach((btn) => { btn.onclick = () => alignSelected(btn.dataset.align); });

  $('[data-action="undo"]').onclick = undo;
  $('[data-action="redo"]').onclick = redo;
  $('[data-action="group"]').onclick = groupSelected;
  $('[data-action="ungroup"]').onclick = ungroupSelected;
  $('[data-action="preview"]').onclick = (ev) => {
    previewMode = !previewMode;
    ev.currentTarget.setAttribute("aria-pressed", String(previewMode));
    ev.currentTarget.classList.toggle("is-active", previewMode);
    refresh();
  };
  $('[data-action="expand"]').onclick = () => expandedMode ? returnToManagement() : setExpanded(true);
  fullscreenButton.onclick = toggleFullscreen;
  onFullscreenChange();
  document.addEventListener("fullscreenchange", onFullscreenChange);

  const zoomSteps = ["fit", "0.5", "0.75", "1", "1.25", "1.5", "2"];
  const stepZoom = (delta) => {
    const idx = zoomSteps.indexOf(zoomMode);
    zoomMode = zoomSteps[clamp((idx < 0 ? 3 : idx) + delta, 0, zoomSteps.length - 1)];
    zoomSelect.value = zoomMode;
    renderPaper();
  };
  zoomSelect.onchange = () => { zoomMode = zoomSelect.value; renderPaper(); };
  $('[data-action="zoom-in"]').onclick = () => stepZoom(1);
  $('[data-action="zoom-out"]').onclick = () => stepZoom(-1);

  // Ctrl+Wheel zoom on canvas
  workspace.addEventListener("wheel", (ev) => {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    stepZoom(ev.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  panel.querySelectorAll("[data-inspector-tab]").forEach((btn) => {
    btn.onclick = () => {
      mobileInspectorTab = btn.dataset.inspectorTab;
      if (mobileInspectorTab === "properties") propsCollapsed = false;
      else layersCollapsed = false;
      renderInspectorAndBars();
    };
  });

  // Spacebar pan OR marquee rubber-band drag selection on workspace/paper
  workspace.addEventListener("pointerdown", (ev) => {
    closeContextMenu();
    if (ev.button !== 0 || previewMode) return;
    if (spacePressed) {
      ev.preventDefault();
      workspace.classList.add("is-panning");
      const startX = ev.clientX, startY = ev.clientY;
      const startScrollL = workspace.scrollLeft, startScrollT = workspace.scrollTop;
      const onPan = (e) => {
        workspace.scrollLeft = startScrollL - (e.clientX - startX);
        workspace.scrollTop = startScrollT - (e.clientY - startY);
      };
      const onEndPan = () => {
        workspace.classList.remove("is-panning");
        window.removeEventListener("pointermove", onPan);
        window.removeEventListener("pointerup", onEndPan);
      };
      window.addEventListener("pointermove", onPan);
      window.addEventListener("pointerup", onEndPan);
      return;
    }

    if (ev.target === workspace || ev.target === paper || ev.target.classList.contains("cs-paper-bg-img")) {
      const pRect = paper.getBoundingClientRect();
      const startX = ev.clientX;
      const startY = ev.clientY;
      let marquee = null;

      const onMove = (e) => {
        const dx = Math.abs(e.clientX - startX);
        const dy = Math.abs(e.clientY - startY);
        if (!marquee && (dx > 5 || dy > 5)) {
          marquee = document.createElement("div");
          marquee.className = "cs-marquee";
          paper.append(marquee);
        }
        if (!marquee) return;
        const x1 = Math.min(startX, e.clientX) - pRect.left;
        const y1 = Math.min(startY, e.clientY) - pRect.top;
        const x2 = Math.max(startX, e.clientX) - pRect.left;
        const y2 = Math.max(startY, e.clientY) - pRect.top;
        marquee.style.left = `${x1}px`;
        marquee.style.top = `${y1}px`;
        marquee.style.width = `${x2 - x1}px`;
        marquee.style.height = `${y2 - y1}px`;
      };

      const onUp = (e) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (marquee) {
          const x1 = (Math.min(startX, e.clientX) - pRect.left) / scale;
          const y1 = (Math.min(startY, e.clientY) - pRect.top) / scale;
          const x2 = (Math.max(startX, e.clientX) - pRect.left) / scale;
          const y2 = (Math.max(startY, e.clientY) - pRect.top) / scale;
          marquee.remove();
          const hits = page.layers.filter((l) =>
            l.visible !== false && !l.locked &&
            l.x < x2 && l.x + l.width > x1 && l.y < y2 && l.y + l.height > y1
          );
          selectedIds = new Set(hits.map((l) => l.id));
          refresh();
        } else if (selectedIds.size) {
          selectedIds.clear();
          refresh();
        }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    }
  });

  // Drag & drop dynamic fields onto canvas
  paper.addEventListener("dragover", (ev) => {
    if (ev.dataTransfer.types.includes("application/x-cs-field")) {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "copy";
    }
  });
  paper.addEventListener("drop", (ev) => {
    const fieldKey = ev.dataTransfer.getData("application/x-cs-field");
    if (!fieldKey) return;
    ev.preventDefault();
    const rect = paper.getBoundingClientRect();
    const dropX = (ev.clientX - rect.left) / scale;
    const dropY = (ev.clientY - rect.top) / scale;
    addFieldLayer(fieldKey, {
      x: round1(clamp(dropX - 70, 0, Math.max(0, page.width - 140))),
      y: round1(clamp(dropY - 9, 0, Math.max(0, page.height - 18))),
    });
  });

  const onGlobalClick = () => closeContextMenu();
  document.addEventListener("click", onGlobalClick);

  function onKeyDown(ev) {
    if (panel.hidden || panel.closest("[hidden]") || ev.defaultPrevented) return;
    if (ev.key === "Escape" && !ev.repeat && document.fullscreenElement === fullscreenTarget) {
      ev.preventDefault();
      toggleFullscreen();
      return;
    }
    const tag = document.activeElement?.tagName;
    const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    const ctrl = ev.ctrlKey || ev.metaKey;

    if (ctrl && ev.key.toLowerCase() === "s") {
      ev.preventDefault();
      mainForm.requestSubmit();
      return;
    }
    if (inField) return;
    if (document.activeElement !== document.body && !panel.contains(document.activeElement)) return;

    if (ev.code === "Space") {
      if (document.activeElement?.closest("button, a, summary")) return;
      ev.preventDefault();
      spacePressed = true;
      workspace.classList.add("is-space-pan");
      return;
    }
    if (ctrl && ev.key.toLowerCase() === "z") { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
    else if (ctrl && ev.key.toLowerCase() === "y") { ev.preventDefault(); redo(); }
    else if (ctrl && ev.key.toLowerCase() === "c") { ev.preventDefault(); copySelected(); }
    else if (ctrl && ev.key.toLowerCase() === "x") { ev.preventDefault(); cutSelected(); }
    else if (ctrl && ev.key.toLowerCase() === "v") { ev.preventDefault(); pasteClipboard(); }
    else if (ctrl && ev.key.toLowerCase() === "d") { ev.preventDefault(); duplicateSelected(); }
    else if (ctrl && ev.key.toLowerCase() === "g") { ev.preventDefault(); if (ev.shiftKey) ungroupSelected(); else groupSelected(); }
    else if (ev.key === "Delete" || ev.key === "Backspace") { if (selectedIds.size) { ev.preventDefault(); deleteSelected(); } }
    else if (ev.key === "Escape") {
      if (ev.repeat) return;
      const hadContextMenu = Boolean(contextMenuEl);
      closeContextMenu();
      if (hadContextMenu) return;
      if (selectedIds.size) { selectedIds.clear(); refresh(); }
      else if (activeDrawer) { activeDrawer = null; renderDrawer(); }
      else if (expandedMode) returnToManagement();
    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key) && selectedIds.size) {
      const movable = getSelectedLayers().filter((l) => !l.locked);
      if (!movable.length) return;
      ev.preventDefault();
      const step = ev.shiftKey ? 5 : 0.5;
      const dx = ev.key === "ArrowLeft" ? -step : ev.key === "ArrowRight" ? step : 0;
      const dy = ev.key === "ArrowUp" ? -step : ev.key === "ArrowDown" ? step : 0;
      edit(() => { for (const l of movable) { l.x = round1(l.x + dx); l.y = round1(l.y + dy); fitLayer(l); } });
    }
  }
  function onKeyUp(ev) {
    if (ev.code === "Space") {
      spacePressed = false;
      workspace.classList.remove("is-space-pan", "is-panning");
    }
  }
  function onBeforeUnload(ev) {
    if (!dirty || panel.hidden) return;
    ev.preventDefault();
    ev.returnValue = "";
  }
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  window.addEventListener("beforeunload", onBeforeUnload);

  nameInput.addEventListener("input", () => setDirty(true));

  mainForm.onsubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    const submit = mainForm.querySelector("[type=submit]");
    submit.disabled = true;
    const version = changeVersion;
    isSaving = true;
    renderSaveStatus();
    const original = instance.template;
    try {
      const previous = original?.id ? original : null;
      const body = {
        name: nameInput.value,
        category: templateCategory,
        isDemo: templateIsDemo,
        document: page,
      };
      if (previous) body.revision = previous.revision;
      const saved = await studioRequest(previous ? `/templates/${previous.id}` : "/templates", {
        method: previous ? "PUT" : "POST",
        body,
      });
      clearLocalDraft();
      instance.template = saved;
      setDirty(changeVersion !== version);
      if (state.template === original && instance.versionToken === state.editorVersionToken) setTemplate(saved);
      announce(`Plantilla guardada. Revisión ${saved.revision}.`);
    } catch (error) {
      announce(error.message, true);
    } finally {
      submit.disabled = false;
      isSaving = false;
      renderSaveStatus();
    }
  };

  function updateFit() {
    if (!workspace.clientWidth || pointerCaptured || paper.querySelector(".cs-inline-text-editor")) return;
    if (Math.abs(computeScale() - scale) > 0.001) renderPaper();
  }
  workspace.addEventListener("gotpointercapture", () => { pointerCaptured = true; });
  workspace.addEventListener("lostpointercapture", () => {
    pointerCaptured = false;
    updateFit();
  });
  const observer = new ResizeObserver(updateFit);
  observer.observe(workspace);

  const instance = {
    template: state.template,
    versionToken: state.editorVersionToken,
    isDirty: () => dirty,
    cleanup() {
      observer.disconnect();
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("click", onGlobalClick);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("beforeunload", onBeforeUnload);
      closeContextMenu();
      if (expandedMode) onExpandChange?.(false);
    },
  };
  editors.set(panel, instance);

  renderLayout();
  renderSaveStatus();
  checkLocalDraft();
  refresh();
  studioRequest("/assets")
    .then((items) => {
      if (editors.get(panel) !== instance) return;
      assets = items;
      renderInspectorAndBars();
      if (activeDrawer) renderDrawer();
    })
    .catch((error) => { if (editors.get(panel) === instance) announce(error.message, true); });
}
