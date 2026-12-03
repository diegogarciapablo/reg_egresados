import { studioRequest } from "./api.js";
import { icon } from "./icons.js";

const dateFmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" });

const STATUS_LABELS = {
  issued: "Completado",
  completed: "Completado",
  queued: "En cola",
  processing: "Procesando",
  partial: "Con incidencias",
  failed: "Fallido",
  cancelled: "Cancelado",
};

export function showToast(root, message, { type = "info", duration = 4200 } = {}) {
  if (!message) return;
  let stack = root.querySelector(".cs-toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "cs-toast-stack";
    stack.setAttribute("aria-live", "polite");
    root.append(stack);
  }
  const toast = document.createElement("div");
  toast.className = `cs-toast cs-toast--${type}`;
  const ic = type === "error" ? "alertTriangle" : type === "success" ? "check" : "sparkle";
  toast.innerHTML = `<span class="cs-toast-ic">${icon(ic, 15)}</span><span></span>`;
  toast.querySelector("span:last-child").textContent = message;
  stack.append(toast);
  setTimeout(() => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 220);
  }, duration);
}

export async function mountDashboard(container, { onOpenBatch, onOpenHistory, onNewTemplate }) {
  container.innerHTML = `
    <header class="cs-overview-header">
      <div>
        <h2>Centro de control</h2>
        <p>Emisiones y verificaciones de Ingeniería Informática.</p>
      </div>
      <div class="cs-overview-actions">
        <a href="/verificar-certificado" target="_blank" rel="noopener" title="Abrir el portal público en otra pestaña">${icon("shieldCheck", 15)} Portal de verificación</a>
        <button type="button" class="btn btn-primary cs-icon-btn" data-new-template>
          ${icon("plus", 16)} Nueva plantilla
        </button>
      </div>
    </header>
    <div data-overview-content aria-busy="true">
      <p class="cs-overview-loading" role="status">Cargando resumen de emisiones…</p>
    </div>
  `;
  container.querySelector("[data-new-template]").onclick = onNewTemplate;
  const content = container.querySelector("[data-overview-content]");
  const format = new Intl.NumberFormat("es-BO");
  const percent = new Intl.NumberFormat("es-BO", { style: "percent", maximumFractionDigits: 2 });
  const number = (value) => format.format(value);

  try {
    const stats = await studioRequest("/dashboard");
    const { certificatesTotal: total, certificatesValid: valid, certificatesRevoked: revoked } = stats;
    const recent = stats.recentBatches.slice(0, 5);
    const share = (count) => total ? percent.format(count / total) : "—";
    const metrics = [
      ["templatesActive", "Plantillas activas"],
      ["batchesProcessed", "Lotes procesados"],
      ["verificationsTotal", "Verificaciones públicas"],
    ];
    if (stats.batchesInProgress > 0) metrics.push(["batchesInProgress", "Trabajos pendientes"]);

    content.innerHTML = `
      <section class="cs-overview-ledger" aria-label="Resumen de emisiones">
        <div class="cs-overview-total">
          <strong data-metric="certificatesTotal">${number(total)}</strong>
          <span>Certificados oficiales emitidos</span>
        </div>
        <div class="cs-overview-distribution">
          <dl class="cs-overview-legend">
            <div><dt>Vigentes</dt><dd><span data-metric="certificatesValid">${number(valid)}</span><small>${share(valid)}</small></dd></div>
            <div><dt>Revocados</dt><dd><span data-metric="certificatesRevoked">${number(revoked)}</span><small>${share(revoked)}</small></dd></div>
          </dl>
          <div class="cs-overview-track" aria-hidden="true"></div>
          ${total ? "" : '<p class="cs-overview-empty">Aún no hay emisiones oficiales.</p>'}
        </div>
        <dl class="cs-overview-metrics">
          ${metrics.map(([key, label]) => `<div><dt>${label}</dt><dd data-metric="${key}">${number(stats[key])}</dd></div>`).join("")}
        </dl>
      </section>
      <section class="cs-overview-activity" aria-labelledby="cs-overview-activity-title">
        <header class="cs-overview-activity-head">
          <h3 id="cs-overview-activity-title">Actividad reciente</h3>
          <button type="button" class="cs-text-action" data-open-history>Ver historial</button>
        </header>
        ${recent.length ? `
          <table class="cs-overview-table">
            <thead><tr><th scope="col">Evento</th><th scope="col">Fecha</th><th scope="col">Certificados</th><th scope="col">Estado</th><th scope="col">Lote</th></tr></thead>
            <tbody></tbody>
          </table>
        ` : '<p class="cs-overview-empty">Cuando registres una emisión, su lote aparecerá aquí.</p>'}
      </section>
    `;

    if (total > 0) {
      const track = content.querySelector(".cs-overview-track");
      for (const count of [valid, revoked]) {
        const segment = document.createElement("span");
        segment.style.flexGrow = count;
        track.append(segment);
      }
    }
    content.querySelector("[data-open-history]").onclick = onOpenHistory;

    const rows = content.querySelector("tbody");
    for (const batch of recent) {
      const row = rows.insertRow();
      const event = row.insertCell();
      event.className = "cs-overview-event";
      const title = document.createElement("strong");
      title.textContent = batch.eventName || batch.templateName || "Emisión de certificados";
      event.append(title);
      if (batch.isDemo) {
        const label = document.createElement("small");
        label.textContent = "Demostración · sin validez oficial";
        event.append(label);
      }
      const time = document.createElement("time");
      time.dateTime = batch.issuedAt;
      time.textContent = dateFmt.format(new Date(batch.issuedAt));
      row.insertCell().append(time);
      row.insertCell().textContent = number(batch.successCount ?? batch.count);
      row.insertCell().textContent = STATUS_LABELS[batch.status] || batch.status;
      const action = document.createElement("button");
      action.type = "button";
      action.className = "btn btn-secondary cs-btn-sm";
      action.textContent = "Ver lote";
      action.setAttribute("aria-label", `Ver lote de ${title.textContent}`);
      action.onclick = () => onOpenBatch(batch.id);
      row.insertCell().append(action);
    }
  } catch (error) {
    const message = document.createElement("p");
    message.className = "cs-overview-loading";
    message.setAttribute("role", "alert");
    message.textContent = `No se pudo cargar el resumen. ${error.message}`;
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-secondary cs-btn-sm";
    retry.textContent = "Reintentar";
    retry.onclick = () => mountDashboard(container, { onOpenBatch, onOpenHistory, onNewTemplate });
    content.replaceChildren(message, retry);
  } finally {
    content.removeAttribute("aria-busy");
  }
}
