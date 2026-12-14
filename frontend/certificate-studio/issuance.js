import { studioRequest } from "./api.js";
import { icon } from "./icons.js";
import { CATEGORY_LABELS } from "./templates-demo.js";
import { renderDocumentThumbnail } from "./thumbnail.js";
import { issueDesign } from "./issue-design.js";
import { showStudioDialog } from "./studio-dialog.js";
import { systemField, VERIFICATION_CODE_FIELD } from "./system-fields.js";

const admin = "/api/certificate-studio/admin";
const dateFmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" });

function formatDocSummary(doc) {
  const w = Number(doc?.width || 297);
  const h = Number(doc?.height || 210);
  const orient = w >= h ? "Horizontal" : "Vertical";
  const isA4 = (Math.abs(w - 297) < 0.5 && Math.abs(h - 210) < 0.5) || (Math.abs(w - 210) < 0.5 && Math.abs(h - 297) < 0.5);
  const isLetter = (Math.abs(w - 279.4) < 0.5 && Math.abs(h - 215.9) < 0.5) || (Math.abs(w - 215.9) < 0.5 && Math.abs(h - 279.4) < 0.5);
  const fmt = isA4 ? "A4" : isLetter ? "Carta" : `${w}×${h} mm`;
  return `${fmt} · ${orient}`;
}

const BATCH_STATUS_LABELS = {
  issued: "Completado",
  completed: "Completado",
  queued: "En cola",
  processing: "Procesando",
  partial: "Con incidencias",
  failed: "Fallido",
  cancelled: "Cancelado",
};

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function actionLink(label, href, variant = "btn-secondary") {
  const element = document.createElement("a");
  element.className = `btn ${variant} cs-btn-sm`.trim();
  element.href = href;
  element.textContent = label;
  return element;
}

function estimateTextOverflowWarnings(doc, participant) {
  const warns = [];
  for (const l of doc.layers || []) {
    if (l.type !== "field" || l.visible === false) continue;
    const text = String(participant[l.field] || "");
    if (!text) continue;
    const charsPerLine = Math.max(4, Math.floor((l.width * 72 / 25.4) / Math.max(4, l.size * 0.52)));
    const maxLines = Math.max(1, Math.floor((l.height * 72 / 25.4) / (l.size * (l.lineHeight || 1.2))));
    if (text.length > charsPerLine * maxLines * 1.6 && l.autoFit === false) {
      warns.push(`El campo «${l.field}» podría desbordar sin ajuste automático.`);
    }
  }
  return warns;
}

function renderCustomPreview(doc, participant) {
  const clone = structuredClone(doc);
  for (const l of clone.layers) {
    if (l.type === "field") {
      l.type = "text";
      l.text = systemField(l.field)?.sample || String(participant[l.field] || `{${l.field}}`);
    }
  }
  return renderDocumentThumbnail(clone, { widthPx: 480, samplePreview: false });
}

export async function mountGenerate(panel, state, announce, openHistory, onSelectTemplate, onOpenTemplates) {
  panel.innerHTML = `<div class="cs-loading-card">Preparando asistente de emisión…</div>`;

  let templates = [];
  try {
    templates = await studioRequest("/templates?status=active");
  } catch (err) {
    panel.innerHTML = `<div class="cs-error-card">${icon("alertTriangle", 16)} ${escapeHtml(err.message)}</div>`;
    return;
  }

  if ((!state.template || !state.template.id) && templates.length) {
    state.template = await studioRequest(`/templates/${templates[0].id}`).catch(() => null);
  }
  if (!state.template || !state.template.id) {
    panel.innerHTML = `
      <div class="cs-empty-state cs-empty-state--rich">
        <div class="cs-empty-ic">${icon("award", 24)}</div>
        <strong>No hay una plantilla activa seleccionada</strong>
        <p>Guarda una plantilla activa con capa QR desde el editor antes de generar certificados.</p>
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
  const hasQr = template.document.layers.some((l) => l.type === "qr" && l.visible !== false);
  const codeLayers = template.document.layers.filter((l) => l.type === "field" && l.field === VERIFICATION_CODE_FIELD);
  const hasExplicitCode = codeLayers.length > 0;
  const codeLegible = !hasExplicitCode || codeLayers.some((l) => l.visible !== false && (l.opacity ?? 1) >= 0.8 && (l.size ?? 0) >= 8);
  const canIssue = hasQr && codeLegible;
  const pageInfo = formatDocSummary(template.document);
  const fieldCount = (template.document.fields || []).length;

  panel.innerHTML = `
    <div class="cs-section-head">
      <div>
        <h2>Emitir certificados</h2>
        <p class="cs-templates-subtitle">Revisa la composición, descarga una prueba o registra una emisión.</p>
      </div>
      <div class="cs-gen-status-pills">
        ${hasQr
          ? `<span class="cs-qr-status-pill is-ready">${icon("shieldCheck", 14)} QR verificable listo</span>`
          : `<span class="cs-qr-status-pill is-missing">${icon("alertTriangle", 14)} Falta capa QR visible</span>`}
        ${codeLegible
          ? `<span class="cs-qr-status-pill is-ready">${icon("check", 14)} ${hasExplicitCode ? "Código UAJ en diseño" : "Código UAJ automático al pie"}</span>`
          : `<span class="cs-qr-status-pill is-missing">${icon("alertTriangle", 14)} Código UAJ oculto o ilegible</span>`}
      </div>
    </div>

    <div class="cs-tpl-selector-card">
      <div class="cs-tpl-selector-thumb" data-tpl-mini-thumb></div>
      <div class="cs-tpl-selector-main">
        <div class="cs-tpl-selector-top">
          <label class="cs-prop-field cs-tpl-selector-field">
            <span>Plantilla activa para la emisión</span>
            <select data-tpl-picker aria-label="Seleccionar plantilla activa">
              ${pickerTemplates.map((t) => `<option value="${t.id}" ${t.id === template.id ? "selected" : ""}>${escapeHtml(t.name)} (rev. ${t.revision})</option>`).join("")}
            </select>
          </label>
        </div>
        <div class="cs-tpl-selector-meta">
          <span class="cs-badge cs-badge--cat">${escapeHtml(CATEGORY_LABELS[template.category] || "General")}</span>
          <span class="cs-inline-pill">${escapeHtml(pageInfo)} · rev. ${template.revision}</span>
          <span class="cs-inline-pill">${fieldCount} campo${fieldCount === 1 ? "" : "s"} dinámico${fieldCount === 1 ? "" : "s"}</span>
          ${template.isDemo ? '<span class="cs-badge cs-badge--demo">Diseño de demostración</span>' : ""}
        </div>
      </div>
    </div>

    <div class="cs-generate-layout">
      <div class="cs-generate-left">
        <div class="cs-issue-card">
          <div class="cs-issue-card-head">
            <div>
              <h3>Datos de la emisión</h3>
            </div>
          </div>
          <div class="cs-issue-choice">
            <label class="cs-issue-switch">
              <input type="checkbox" role="switch" data-official-switch aria-describedby="cs-issue-mode-hint">
              <span>Emisión oficial</span>
            </label>
            <span data-issue-mode class="cs-issue-mode-badge">Prueba</span>
            <p id="cs-issue-mode-hint">La prueba agrega una marca de agua y no genera folios oficiales.</p>
          </div>
          <div class="cs-prop-grid cs-prop-grid--2 cs-issue-settings">
            <label class="cs-prop-field"><span>Participantes</span>
              <select data-mode>
                <option value="single">Individual (1 certificado)</option>
                ${state.participants.length ? `<option value="batch" selected>Lote importado (${state.participants.length})</option>` : ""}
              </select>
            </label>
            <label class="cs-prop-field cs-issue-event"><span>Nombre del evento o cohorte</span>
              <input type="text" data-event-name maxlength="200" placeholder="ej. Diplomado 2026 · Cohorte I">
            </label>
            <label class="cs-prop-field"><span>Patrón de nombres de archivo</span>
              <select data-filename-pattern>
                <option value="{folio}_{nombre}" selected>{folio}_{nombre}.pdf (recomendado)</option>
                <option value="{folio}">{folio}.pdf</option>
                <option value="{nombre}_{folio}">{nombre}_{folio}.pdf</option>
                <option value="{evento}_{nombre}_{folio}">{evento}_{nombre}_{folio}.pdf</option>
              </select>
            </label>
          </div>
        </div>

        ${!hasQr ? `<div class="cs-error-card">${icon("alertTriangle", 16)} Añade una capa QR visible en el editor y guarda la plantilla antes de emitir certificados oficiales.</div>` : ""}
        ${!codeLegible ? `<div class="cs-error-card">${icon("alertTriangle", 16)} La capa de código de verificación está oculta o tiene menos de 8 pt / 80 % de opacidad. Corrígela en el editor antes de emitir.</div>` : ""}

        <form data-issue-form>
          <div class="cs-issue-card" data-single-fields>
            <div class="cs-issue-card-head">
              <div>
                <h3>Datos del participante</h3>
              </div>
            </div>
            <div class="cs-form-grid" data-fields-inputs></div>
          </div>

          <div class="cs-issue-card" data-batch-nav hidden>
            <div class="cs-issue-card-head">
              <div>
                <h3>Revisión del lote importado</h3>
                <p>Recorre los participantes confirmados para inspeccionar cómo encaja cada nombre antes de emitir.</p>
              </div>
            </div>
            <div class="cs-batch-nav-bar">
              <button type="button" class="btn btn-secondary cs-btn-sm" data-part-prev>← Anterior</button>
              <span class="cs-part-counter" data-part-counter></span>
              <button type="button" class="btn btn-secondary cs-btn-sm" data-part-next>Siguiente →</button>
            </div>
          </div>

          <div class="cs-warn-box" data-overflow-warns hidden></div>

          <div class="cs-issue-card cs-issue-card--commit">
            <div class="cs-test-strip">
              <div>
                <h3>Descargas de prueba</h3>
                <span class="cs-test-hint">Muestras con marca de agua, fuera del historial.</span>
              </div>
              <div class="cs-actions">
                <button type="button" class="btn btn-secondary cs-btn-sm" data-test-pdf ${!hasQr ? "disabled" : ""}>${icon("download", 14)} PDF de prueba</button>
                <button type="button" class="btn btn-secondary cs-btn-sm" data-test-png ${!hasQr ? "disabled" : ""}>${icon("download", 14)} PNG 300 DPI</button>
              </div>
            </div>

            <div class="cs-official-commit">
              <h3 data-commit-title>Registro de prueba</h3>
              <p class="cs-official-summary" data-summary aria-live="polite"></p>
              <p class="cs-issue-event-summary" data-issue-event-summary hidden></p>
              <div class="cs-issue-submit-row">
                <button class="btn btn-primary cs-btn-issue" type="submit" ${!canIssue ? "disabled" : ""}>Emitir certificado</button>
              </div>
            </div>
          </div>
        </form>

        <div class="cs-progress-card" data-live-progress hidden></div>
      </div>

      <div class="cs-generate-right">
        <div class="cs-preview-studio-card">
          <div class="cs-preview-studio-head">
            <span class="cs-preview-studio-title">${icon("eye", 14)} Vista previa con datos reales</span>
            <span class="cs-preview-studio-badge" data-preview-who>Individual</span>
          </div>
          <div class="cs-live-preview-stage" data-preview-stage data-tour-id="excel.previa"></div>
          <p class="cs-preview-studio-note">El PDF conserva los elementos vectoriales. La exportación PNG se rasteriza a 300 DPI.</p>
        </div>
      </div>
    </div>
  `;

  const $ = (s) => panel.querySelector(s);
  const miniThumb = $("[data-tpl-mini-thumb]");
  if (miniThumb) miniThumb.append(renderDocumentThumbnail(template.document, { widthPx: 112, maxHeightPx: 74, samplePreview: true }));
  const modeSel = $("[data-mode]");
  const tplPicker = $("[data-tpl-picker]");
  const form = $("[data-issue-form]");
  const fieldsBox = $("[data-fields-inputs]");
  const singleSec = $("[data-single-fields]");
  const batchNav = $("[data-batch-nav]");
  const summary = $("[data-summary]");
  const eventInput = $("[data-event-name]");
  const officialSwitch = $("[data-official-switch]");
  const issueMode = $("[data-issue-mode]");
  const issueModeHint = $("#cs-issue-mode-hint");
  const eventSummary = $("[data-issue-event-summary]");
  eventInput.oninput = () => {
    const event = eventInput.value.trim();
    eventSummary.hidden = !event;
    eventSummary.textContent = `Evento: ${event}`;
  };
  const submit = form.querySelector("[type=submit]");
  const previewStage = $("[data-preview-stage]");
  const previewWho = $("[data-preview-who]");
  const warnBox = $("[data-overflow-warns]");
  let batchPreviewIndex = 0;

  tplPicker.onchange = async () => {
    tplPicker.disabled = true;
    try {
      const full = await studioRequest(`/templates/${tplPicker.value}`);
      onSelectTemplate?.(full);
      await mountGenerate(panel, state, announce, openHistory, onSelectTemplate, onOpenTemplates);
    } catch (err) {
      announce(err.message, true);
      tplPicker.disabled = false;
    }
  };

  for (const field of template.document.fields) {
    const input = document.createElement("input");
    input.name = field.key;
    input.required = field.required;
    input.maxLength = field.key === "nombre" ? 160 : 500;
    input.placeholder = field.label;
    input.oninput = updatePreview;
    const control = document.createElement("label");
    control.className = "cs-prop-field";
    if (field.key === "nombre") control.classList.add("cs-participant-name");
    const sp = document.createElement("span");
    sp.textContent = `${field.label}${field.required ? " *" : ""}`;
    control.append(sp, input);
    fieldsBox.append(control);
  }

  function currentParticipant() {
    if (modeSel.value === "batch" && state.participants.length) {
      return state.participants[batchPreviewIndex] || state.participants[0];
    }
    return Object.fromEntries(new FormData(form));
  }

  function updatePreview() {
    const p = currentParticipant();
    previewStage.replaceChildren(renderCustomPreview(issueDesign(template, { official: officialSwitch.checked }), p));
    if (modeSel.value === "batch") {
      $("[data-part-counter]").textContent = `Participante ${batchPreviewIndex + 1} de ${state.participants.length}: ${p.nombre || ""}`;
      $("[data-part-prev]").disabled = batchPreviewIndex <= 0;
      $("[data-part-next]").disabled = batchPreviewIndex >= state.participants.length - 1;
      previewWho.textContent = `${batchPreviewIndex + 1} / ${state.participants.length}`;
      previewWho.title = p.nombre || "";
    } else {
      previewWho.textContent = p.nombre || "Vista individual";
      previewWho.title = p.nombre || "";
    }
    const warns = estimateTextOverflowWarnings(template.document, p);
    warnBox.hidden = !warns.length;
    warnBox.textContent = warns.join(" ");
  }

  $("[data-part-prev]").onclick = () => { if (batchPreviewIndex > 0) { batchPreviewIndex -= 1; updatePreview(); } };
  $("[data-part-next]").onclick = () => { if (batchPreviewIndex < state.participants.length - 1) { batchPreviewIndex += 1; updatePreview(); } };

  function setMode() {
    const isBatch = modeSel.value === "batch";
    singleSec.hidden = isBatch;
    batchNav.hidden = !isBatch;
    for (const input of fieldsBox.querySelectorAll("input")) input.disabled = isBatch;
    const count = isBatch ? state.participants.length : 1;
    const official = officialSwitch.checked;
    $("[data-commit-title]").textContent = official ? "Emisión oficial" : "Registro de prueba";
    issueMode.textContent = official ? "Oficial" : "Prueba";
    issueMode.classList.toggle("is-official", official);
    issueModeHint.textContent = official
      ? "Los certificados tendrán folios institucionales y podrán verificarse públicamente."
      : "La prueba agrega una marca de agua y no genera folios oficiales.";
    summary.textContent = !official
      ? `${count === 1 ? "1 demostración" : `${count} demostraciones`} en el historial, con referencias de prueba y sin validez oficial.`
      : isBatch
      ? `Lote de ${count} certificados oficiales con folios y QR verificables.${count > 25 ? " El lote se procesará en segundo plano." : ""}`
      : "1 certificado oficial con folio y QR verificable. Quedará registrado en el historial.";
    submit.textContent = !official
      ? (count > 1 ? `Registrar ${count} pruebas` : "Registrar prueba")
      : (count > 1 ? `Emitir ${count} certificados` : "Emitir certificado");
    updatePreview();
  }
  modeSel.onchange = setMode;
  officialSwitch.onchange = setMode;
  setMode();

  async function downloadTest(fmt) {
    try {
      const res = await fetch(`${admin}/preview/${fmt}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Certificate-Studio": "1" },
        body: JSON.stringify({
          templateId: template.id,
          revision: template.revision,
          participant: currentParticipant(),
          dpi: 300,
          watermark: true,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Error generando prueba");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `prueba-sin-folio.${fmt}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      announce(`Archivo ${fmt.toUpperCase()} de prueba descargado (sin consumir folios).`);
    } catch (err) {
      announce(err.message, true);
    }
  }
  $("[data-test-pdf]").onclick = () => downloadTest("pdf");
  $("[data-test-png]").onclick = () => downloadTest("png");

  async function pollBatchProgress(batchId) {
    const card = $("[data-live-progress]");
    card.hidden = false;
    while (card.isConnected && !panel.hidden) {
      const prog = await studioRequest(`/batches/${batchId}/progress`);
      if (!card.isConnected || panel.hidden) return;
      const sec = (prog.elapsedMs / 1000).toFixed(1);
      const active = prog.status === "queued" || prog.status === "processing";
      card.innerHTML = `
        <div class="cs-progress-head">
          <strong>Procesamiento masivo · ${BATCH_STATUS_LABELS[prog.status] || prog.status}</strong>
          <span>${prog.percent}% (${sec} s)</span>
        </div>
        <div class="cs-progress-track" role="progressbar" aria-label="Progreso de emisión" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${prog.percent}"><div class="cs-progress-fill" style="width:${prog.percent}%"></div></div>
        <div class="cs-progress-stats">
          <span>Pendientes: <strong>${prog.pendingCount}</strong></span>
          <span>Procesados: <strong>${prog.processedCount}</strong></span>
          <span>Exitosos: <strong>${prog.successCount}</strong></span>
          <span>Fallidos: <strong>${prog.failedCount}</strong></span>
        </div>
        <div class="cs-actions">
          ${active ? '<button type="button" class="btn btn-secondary cs-btn-sm cs-btn-danger" data-cancel-batch>Cancelar pendientes</button>' : ""}
          ${prog.failedCount > 0 && !active ? '<button type="button" class="btn btn-secondary cs-btn-sm" data-retry-batch>Reintentar fallidos</button>' : ""}
          ${!active ? '<button type="button" class="btn btn-primary cs-btn-sm" data-go-history>Abrir en historial</button>' : ""}
        </div>
      `;
      card.querySelector("[data-cancel-batch]")?.addEventListener("click", async () => {
        try {
          await studioRequest(`/batches/${batchId}/cancel`, { method: "POST" });
          announce("Cancelación solicitada. Los certificados ya emitidos se conservan.");
        } catch (error) { announce(error.message, true); }
      });
      card.querySelector("[data-retry-batch]")?.addEventListener("click", async () => {
        try {
          await studioRequest(`/batches/${batchId}/retry`, { method: "POST" });
          await pollBatchProgress(batchId);
        } catch (error) { announce(error.message, true); }
      });
      card.querySelector("[data-go-history]")?.addEventListener("click", () => {
        openHistory(batchId, `Lote procesado (${prog.successCount} exitosos, ${prog.failedCount} fallidos).`);
      });
      if (!active) {
        if (prog.status === "issued") {
          openHistory(batchId, `Emisión masiva completada. ${prog.successCount} PDF disponibles.`);
        }
        break;
      }
      await new Promise((r) => setTimeout(r, 900));
    }
  }

  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    if (state.template !== template) return announce("La revisión cambió. Vuelve a seleccionar la plantilla.", true);
    const participants = modeSel.value === "batch" ? state.participants : [Object.fromEntries(new FormData(form))];
    const official = officialSwitch.checked;
    const count = participants.length;
    const eventName = eventInput.value.trim();
    const filenamePattern = $("[data-filename-pattern]").value;
    const quantity = count === 1 ? "1 certificado" : `${count} certificados`;
    const details = official
      ? "Se registrarán con valor oficial, folio institucional y QR verificable. Confirma que los datos son definitivos."
      : "Llevarán una marca de agua de prueba y quedarán registrados sin validez oficial.";
    submit.disabled = true;
    try {
      const confirmed = await showStudioDialog(panel, {
        title: official ? "Confirmar emisión oficial" : "Confirmar emisión de prueba",
        content: `${quantity} con la plantilla «${template.name}» (revisión ${template.revision}). ${details}`,
        acceptLabel: official ? "Confirmar emisión oficial" : "Generar prueba",
        cancelLabel: "Cancelar",
      });
      if (!confirmed || !panel.isConnected || panel.hidden || state.template !== template) return;
      const batch = await studioRequest("/batches", {
        method: "POST",
        body: {
          templateId: template.id,
          revision: template.revision,
          eventName,
          filenamePattern,
          issuanceMode: official ? "official" : "test",
          participants,
        },
      });
      if (batch.status === "queued" || batch.status === "processing") {
        announce(`Lote encolado (${participants.length} participantes). Puedes recargar el navegador sin perder el progreso.`);
        await pollBatchProgress(batch.id);
      } else {
        const code = batch.certificates?.length === 1 ? batch.certificates[0].verificationCode : null;
        const message = batch.reused ? "La solicitud ya estaba registrada." : `Emisión completada. ${batch.count} PDF disponibles.`;
        openHistory(batch.id, code ? `${message} Código de verificación: ${code}.` : message);
      }
    } catch (error) {
      announce(error.message, true);
    } finally {
      submit.disabled = false;
      if (submit.isConnected && !panel.hidden) submit.focus({ preventScroll: true });
    }
  };
}

function batchDetail(container, batch, announce, reload) {
  let certSearch = "";
  let certPage = 0;
  const perPage = 25;
  const certs = batch.certificates || [];
  const validCount = certs.filter((c) => c.status !== "revoked").length;
  const revokedCount = certs.length - validCount;

  container.innerHTML = `
    <div class="cs-batch-detail-card">
      <div class="cs-batch-detail-head">
        <div>
          <div class="cs-batch-detail-eyebrow">
            <span class="cs-badge cs-badge--${batch.status}">${BATCH_STATUS_LABELS[batch.status] || batch.status}</span>
            ${batch.isDemo ? '<span class="cs-badge cs-badge--demo">Demostración · sin validez oficial</span>' : ""}
            <code class="cs-code-pill">Lote ${escapeHtml(batch.id.slice(0, 8))}</code>
          </div>
          <h3>${escapeHtml(batch.eventName || batch.name)}</h3>
          <p class="cs-templates-subtitle">
            Plantilla <strong>${escapeHtml(batch.name)}</strong> (rev. ${batch.revision}) ·
            Responsable <strong>${escapeHtml(batch.createdByEmail || "admin")}</strong> ·
            ${dateFmt.format(new Date(batch.issuedAt || batch.createdAt))} ·
            ${batch.isDemo ? `<strong>${validCount} de demostración</strong>` : `<strong class="cs-valid-txt">${validCount} vigentes</strong>`}${revokedCount ? ` · <strong class="cs-rev-txt">${revokedCount} revocados</strong>` : ""}
          </p>
        </div>
        <div class="cs-actions" data-batch-actions></div>
      </div>

      <div class="cs-batch-search-bar">
        <div class="cs-search-field">
          <span class="cs-search-ic">${icon("search", 15)}</span>
          <input type="search" class="cs-filter-search" data-cert-search placeholder="Filtrar por participante, folio o código UAJ…" aria-label="Buscar certificado">
        </div>
        <span class="cs-batch-count-label" data-cert-count>${certs.length} certificados en este lote</span>
      </div>
      <div data-cert-table></div>
      <nav data-cert-pages class="cs-history-pagination" aria-label="Páginas de certificados" hidden></nav>
    </div>
  `;

  const acts = container.querySelector("[data-batch-actions]");
  const zipLink = actionLink("Descargar ZIP", `${admin}/batches/${batch.id}/zip`, "btn-primary");
  acts.append(
    zipLink,
    actionLink("Informe CSV", `${admin}/batches/${batch.id}/report.csv`),
  );

  if (batch.status === "queued" || batch.status === "processing") {
    const cancelBtn = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-secondary cs-btn-sm cs-btn-danger", textContent: "Cancelar pendientes" });
    cancelBtn.onclick = async () => {
      await studioRequest(`/batches/${batch.id}/cancel`, { method: "POST" });
      await reload(batch.id);
      announce("Registros pendientes cancelados.");
    };
    acts.append(cancelBtn);
  }
  if ((batch.failedCount || 0) > 0) {
    const retryBtn = Object.assign(document.createElement("button"), { type: "button", className: "btn btn-secondary cs-btn-sm", textContent: "Reintentar fallidos" });
    retryBtn.onclick = async () => {
      await studioRequest(`/batches/${batch.id}/retry`, { method: "POST" });
      await reload(batch.id);
      announce("Reintento de fallidos encolado.");
    };
    acts.append(retryBtn);
  }

  function renderTable() {
    const q = certSearch.trim().toLowerCase();
    const listItems = certs.filter((c) =>
      !q || c.participantName.toLowerCase().includes(q) || c.folio.toLowerCase().includes(q) || (c.verificationCode || "").toLowerCase().includes(q)
    );
    const countEl = container.querySelector("[data-cert-count]");
    if (countEl) countEl.textContent = q ? `${listItems.length} de ${certs.length} certificados` : `${certs.length} certificados en este lote`;
    const tableSlot = container.querySelector("[data-cert-table]");
    const pages = container.querySelector("[data-cert-pages]");
    const start = certPage * perPage;
    showPagination(pages, certPage, start + perPage < listItems.length, (page) => { certPage = page; renderTable(); });
    if (!listItems.length) {
      const empty = document.createElement("p");
      empty.className = "cs-overview-empty";
      empty.textContent = q ? "No hay certificados que coincidan con esta búsqueda." : "Este lote todavía no tiene certificados disponibles.";
      tableSlot.replaceChildren(empty);
      return;
    }

    const wrap = document.createElement("div");
    wrap.className = "cs-table";
    const table = document.createElement("table");
    table.className = "cs-rows";
    const thead = table.createTHead().insertRow();
    for (const label of ["Folio y código", "Participante", "Estado", "Descargas y verificación", "Revocación"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      thead.append(th);
    }
    const rows = table.createTBody();
    for (const issue of listItems.slice(start, start + perPage)) {
      const row = rows.insertRow();
      const fCell = row.insertCell();
      fCell.innerHTML = `<strong class="cs-folio-txt">${escapeHtml(issue.folio)}</strong>${issue.verificationCode ? `<div><code class="cs-code-pill">${escapeHtml(issue.verificationCode)}</code></div>` : ""}`;
      const nameCell = row.insertCell();
      nameCell.className = "cs-cert-participant";
      nameCell.textContent = issue.participantName;

      const stCell = row.insertCell();
      const isDemo = batch.isDemo || issue.isDemo;
      stCell.innerHTML = `<span class="cs-badge ${issue.status === "revoked" ? "cs-badge--revoked" : (isDemo ? "cs-badge--demo" : "cs-badge--active")}">${issue.status === "revoked" ? "Revocado" : (isDemo ? "Demostración" : "Vigente")}</span>`;

      const dlCell = row.insertCell();
      const dlWrap = document.createElement("div");
      dlWrap.className = "cs-actions cs-dl-pills";
      dlWrap.append(
        actionLink("PDF", `${admin}/certificates/${issue.id}/pdf`),
        actionLink("PNG", `${admin}/certificates/${issue.id}/png`),
      );
      if (issue.verificationCode) {
        const verificationUrl = issue.verificationUrl || new URL(`/verificar-certificado?code=${encodeURIComponent(issue.verificationCode)}`, location.origin).href;
        const copy = (label, value) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "btn btn-secondary cs-btn-sm";
          button.textContent = label;
          button.onclick = async () => {
            try {
              await navigator.clipboard.writeText(value);
              announce("Copiado al portapapeles.");
            } catch {
              window.prompt("Selecciona y copia este valor.", value);
            }
          };
          return button;
        };
        dlWrap.append(
          actionLink("QR", `${admin}/certificates/${issue.id}/qr`),
          Object.assign(actionLink("Verificar", verificationUrl), { target: "_blank", rel: "noopener" }),
          copy("Copiar código", issue.verificationCode),
          copy("Copiar enlace", verificationUrl),
        );
      }
      dlCell.append(dlWrap);

      const action = row.insertCell();
      if (issue.status === "revoked") {
        action.innerHTML = `<span class="cs-revoked-note">${dateFmt.format(new Date(issue.revokedAt))}${issue.revocationReason ? ` · ${escapeHtml(issue.revocationReason)}` : ""}</span>`;
        continue;
      }
      const details = document.createElement("details");
      details.className = "cs-revoke-details";
      const toggle = document.createElement("summary");
      toggle.textContent = "Revocar";
      const revoke = document.createElement("form");
      revoke.className = "cs-revoke-form";
      const input = Object.assign(document.createElement("input"), { required: true, minLength: 4, maxLength: 300, placeholder: "Motivo obligatorio" });
      const submit = Object.assign(document.createElement("button"), { type: "submit", className: "btn btn-secondary cs-btn-sm cs-btn-danger", textContent: "Confirmar" });
      revoke.append(input, submit);
      details.append(toggle, revoke);
      action.append(details);
      revoke.onsubmit = async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          await studioRequest(`/certificates/${issue.id}/revoke`, { method: "POST", body: { reason: input.value } });
          await reload(batch.id);
          announce(`Certificado ${issue.folio} revocado.`);
        } catch (error) {
          announce(error.message, true);
        } finally {
          submit.disabled = false;
        }
      };
    }
    wrap.append(table);
    tableSlot.replaceChildren(wrap);
  }

  container.querySelector("[data-cert-search]").oninput = (e) => { certSearch = e.target.value; certPage = 0; renderTable(); };
  renderTable();
}

function showPagination(nav, page, hasNext, onPage) {
  nav.hidden = page === 0 && !hasNext;
  if (!nav.firstChild) nav.innerHTML = `
    <button type="button" class="btn btn-secondary cs-btn-sm" data-previous>Anterior</button>
    <span role="status"></span>
    <button type="button" class="btn btn-secondary cs-btn-sm" data-following>Siguiente</button>
  `;
  const previous = nav.querySelector("[data-previous]");
  const next = nav.querySelector("[data-following]");
  const focused = document.activeElement;
  nav.querySelector("span").textContent = `Página ${page + 1}`;
  previous.disabled = page === 0;
  next.disabled = !hasNext;
  if (focused === previous && previous.disabled && !next.disabled) next.focus({ preventScroll: true });
  if (focused === next && next.disabled && !previous.disabled) previous.focus({ preventScroll: true });
  previous.onclick = () => onPage(page - 1);
  next.onclick = () => onPage(page + 1);
}

export async function mountHistory(panel, initialId, announce) {
  panel.innerHTML = `
    <div class="cs-section-head">
      <div>
        <h2>Historial de emisiones</h2>
        <p class="cs-templates-subtitle">Consulta los lotes y sus certificados, descargas y revocaciones.</p>
      </div>
      <div class="cs-history-kpis" data-history-kpis></div>
    </div>

    <form class="cs-filter-dock cs-filter-dock--history" data-history-filters>
      <div class="cs-search-field">
        <span class="cs-search-ic">${icon("search", 15)}</span>
        <input type="search" class="cs-filter-search" data-h-search placeholder="Buscar por evento, plantilla o ID…" aria-label="Buscar lote">
      </div>
      <label class="cs-filter-field"><span>Estado</span><select data-h-status>
        <option value="">Todos los estados</option>
        <option value="issued">Completado</option>
        <option value="processing">Procesando</option>
        <option value="queued">En cola</option>
        <option value="partial">Con incidencias</option>
        <option value="cancelled">Cancelado</option>
      </select></label>
      <label class="cs-filter-field"><span>Tipo de lote</span><select data-h-kind>
        <option value="">Todos</option><option value="official">Oficial</option><option value="demo">Demostración</option>
      </select></label>
      <input type="text" data-h-actor placeholder="Responsable (correo)…" aria-label="Filtrar responsable">
      <label class="cs-filter-field"><span>Desde</span><input type="date" data-h-from></label>
      <label class="cs-filter-field"><span>Hasta</span><input type="date" data-h-to></label>
      <button type="submit" class="btn btn-primary cs-btn-sm" data-h-apply>Filtrar</button>
    </form>

    <div class="cs-history-card">
      <div class="cs-history-head" aria-hidden="true">
        <span>Evento / Lote</span><span>Plantilla</span><span>Fecha</span><span>Responsable</span><span>Cant.</span><span>Válidos / Rev.</span><span>Estado</span><span>Acción</span>
      </div>
      <ul class="cs-history-list" data-history-list></ul>
    </div>
    <nav data-history-pages class="cs-history-pagination" aria-label="Páginas de lotes" hidden></nav>
    <div data-batch></div>
  `;

  const $ = (s) => panel.querySelector(s);
  const listEl = $("[data-history-list]");
  const detail = $("[data-batch]");
  const kpiStrip = $("[data-history-kpis]");
  const pager = $("[data-history-pages]");
  const perPage = 15;
  let filters = new URLSearchParams();
  let version = 0;
  let listVersion = 0;
  let activeBatchId = initialId || null;

  function highlightActive() {
    for (const row of listEl.querySelectorAll(".cs-history-row")) {
      row.classList.toggle("is-selected", row.dataset.batchId === activeBatchId);
    }
  }

  async function loadDetail(id) {
    activeBatchId = id;
    highlightActive();
    const req = ++version;
    const batch = await studioRequest(`/batches/${id}`);
    if (req === version) {
      batchDetail(detail, batch, announce, loadDetail);
      if (!panel.hidden && detail.isConnected) detail.scrollIntoView({ block: "nearest" });
    }
  }

  function readFilters() {
    const qs = new URLSearchParams();
    if ($("[data-h-search]").value.trim()) qs.set("search", $("[data-h-search]").value.trim());
    if ($("[data-h-status]").value) qs.set("status", $("[data-h-status]").value);
    if ($("[data-h-kind]").value) qs.set("kind", $("[data-h-kind]").value);
    if ($("[data-h-actor]").value.trim()) qs.set("actor", $("[data-h-actor]").value.trim());
    if ($("[data-h-from]").value) qs.set("from", `${$("[data-h-from]").value}T00:00:00-04:00`);
    if ($("[data-h-to]").value) qs.set("to", `${$("[data-h-to]").value}T23:59:59.999-04:00`);
    return qs;
  }

  async function loadBatches(page = 0) {
    const request = ++listVersion;
    const qs = new URLSearchParams(filters);
    qs.set("limit", String(perPage + 1));
    qs.set("offset", String(page * perPage));
    if (!listEl.childElementCount) listEl.innerHTML = `<li class="cs-loading-card">Cargando historial de lotes…</li>`;
    const response = await studioRequest(`/batches?${qs.toString()}`);
    if (request !== listVersion || !listEl.isConnected) return;
    const batches = response.slice(0, perPage);
    showPagination(pager, page, response.length > perPage, (next) => { loadBatches(next).catch((err) => announce(err.message, true)); });

    const official = batches.filter((b) => !b.isDemo);
    const totalCerts = official.reduce((acc, b) => acc + Number(b.successCount ?? b.count ?? 0), 0);
    const totalValid = official.reduce((acc, b) => acc + Number(b.validCount ?? b.successCount ?? 0), 0);
    const totalRevoked = official.reduce((acc, b) => acc + Number(b.revokedCount ?? 0), 0);
    kpiStrip.innerHTML = `
      <span class="cs-stat-pill">Lotes en esta página: <strong>${batches.length}</strong></span>
      <span class="cs-stat-pill cs-stat-pill--navy">Emisiones oficiales: <strong>${totalCerts}</strong></span>
      <span class="cs-stat-pill cs-stat-pill--ok">Válidos: <strong>${totalValid}</strong></span>
      <span class="cs-stat-pill ${totalRevoked ? "cs-stat-pill--err" : ""}">Revocados: <strong>${totalRevoked}</strong></span>
    `;

    listEl.replaceChildren();
    if (!batches.length) {
      const li = document.createElement("li");
      li.className = "cs-empty-state cs-empty-state--rich";
      li.innerHTML = `
        <div class="cs-empty-ic">${icon("clock", 22)}</div>
        <strong>No hay lotes registrados con estos filtros</strong>
        <p>${filters.size ? "Ajusta los criterios de búsqueda para ver otros lotes." : "Los lotes se registran desde Emitir certificados."}</p>
      `;
      listEl.append(li);
      return;
    }

    for (const b of batches) {
      const li = document.createElement("li");
      li.className = "cs-history-row";
      li.dataset.batchId = b.id;
      li.innerHTML = `
        <div class="cs-h-cell cs-h-event"><strong>${escapeHtml(b.eventName || b.name)}</strong><code class="cs-code-sub">${escapeHtml(b.id.slice(0, 8))}</code></div>
        <div class="cs-h-cell" data-cell-label="Plantilla">${b.eventName && b.eventName !== b.name ? escapeHtml(b.name) : ""} <span class="cs-rev-pill">rev. ${b.revision}</span></div>
        <div class="cs-h-cell cs-h-date" data-cell-label="Fecha">${dateFmt.format(new Date(b.issuedAt || b.createdAt))}</div>
        <div class="cs-h-cell cs-h-actor" data-cell-label="Responsable">${escapeHtml(b.createdByEmail || "admin")}</div>
        <div class="cs-h-cell cs-h-num" data-cell-label="Emitidos"><strong>${b.successCount ?? b.count}</strong></div>
        <div class="cs-h-cell cs-h-num" data-cell-label="Vigentes / Revocados">${b.isDemo ? "—" : `<span class="cs-valid-txt">${b.validCount ?? b.successCount}</span> <span class="cs-muted-sep">/</span> <span class="cs-rev-txt">${b.revokedCount ?? 0}</span>`}</div>
        <div class="cs-h-cell"><span class="cs-badge cs-badge--${b.status}">${BATCH_STATUS_LABELS[b.status] || b.status}</span>${b.isDemo ? '<small class="cs-history-demo">Demostración</small>' : ""}</div>
        <div class="cs-h-cell"><button type="button" class="btn btn-secondary cs-btn-sm">Ver lote</button></div>
      `;
      li.querySelector("button").onclick = () => loadDetail(b.id).catch((err) => announce(err.message, true));
      listEl.append(li);
    }
    highlightActive();
  }

  $("[data-history-filters]").onsubmit = (event) => {
    event.preventDefault();
    const from = $("[data-h-from]").value;
    const to = $("[data-h-to]").value;
    if (from && to && to < from) return announce("La fecha Hasta debe coincidir con Desde o ser posterior.", true);
    filters = readFilters();
    loadBatches().catch((err) => announce(err.message, true));
  };
  await loadBatches();
  if (initialId) await loadDetail(initialId);
}
