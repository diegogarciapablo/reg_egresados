import { icon } from "./icons.js";
import { normalizeVerificationCode } from "./verification-code.js";

const statusEl = document.querySelector("#verification-status");
const detailEl = document.querySelector("#verification-detail");
const badgeEl = document.querySelector("#verification-badge");
const emblemEl = document.querySelector("#verification-emblem");
const heroEl = document.querySelector("#verification-state-hero");
const resultEl = document.querySelector("#verification-result");
const codeForm = document.querySelector("#verification-code-form");
const codeInput = document.querySelector("#verification-code-input");
let activeRequest;

const dateFmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeZone: "America/La_Paz" });

const TONE_ICONS = {
  idle: "qr",
  loading: "clock",
  valid: "shieldCheck",
  revoked: "alertTriangle",
  demo: "award",
  notfound: "search",
  invalid: "alertTriangle",
  error: "alertTriangle",
};

const TONE_LABELS = {
  idle: "Verificación oficial",
  loading: "Consultando…",
  valid: "Autenticidad confirmada",
  revoked: "Documento revocado",
  demo: "Demostración · Sin validez oficial",
  notfound: "Sin registro",
  invalid: "Formato inválido",
  error: "Servicio temporalmente no disponible",
};

function setState(tone, headline, detail = "") {
  statusEl.textContent = headline;
  codeInput?.setAttribute("aria-invalid", String(tone === "invalid"));
  if (detailEl) detailEl.textContent = detail;
  if (heroEl) heroEl.dataset.tone = tone;
  if (emblemEl) {
    emblemEl.dataset.tone = tone;
    emblemEl.innerHTML = icon(TONE_ICONS[tone] || "qr", 26);
  }
  if (badgeEl) {
    badgeEl.dataset.tone = tone;
    badgeEl.textContent = TONE_LABELS[tone] || "";
  }
}

async function runVerification({ token = "", code = "" }) {
  activeRequest?.abort();
  activeRequest = new AbortController();
  const { signal } = activeRequest;
  resultEl.replaceChildren();
  resultEl.hidden = true;

  if (!token && !code) {
    setState("idle", "Escanea el código QR del certificado para verificarlo.", "También puedes escribir el código UAJ impreso.");
    return;
  }

  const payload = {};
  if (token) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setState("invalid", "El enlace de verificación está incompleto.", "Vuelve a escanear el QR del certificado.");
      return;
    }
    payload.token = token;
  } else {
    const clean = normalizeVerificationCode(code);
    if (!clean) {
      setState("invalid", "Escribe el código de verificación UAJ.", "Usa el formato UAJ-XXXX-XXXX-XXXX o escanea el QR. El folio UAJMS o DEMO identifica el documento.");
      return;
    }
    payload.code = clean;
  }

  setState("loading", "Consultando el certificado…", "");
  let certificate;
  try {
    const response = await fetch("/api/certificate-studio/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "omit",
      signal,
    });
    if (response.status === 404) {
      if (!signal.aborted) {
        setState("notfound", "No se encontró un certificado para este código.", "Verifica que el QR o código corresponda a una emisión registrada en la UAJMS.");
      }
      return;
    }
    if (response.status === 429) {
      if (!signal.aborted) {
        setState("error", "Demasiadas consultas en poco tiempo.", "Espera un momento antes de volver a consultar.");
      }
      return;
    }
    if (!response.ok) throw new Error("Error de verificación");
    certificate = await response.json();
  } catch {
    if (!signal.aborted) {
      setState("error", "La verificación no está disponible en este momento.", "Error temporal de conexión. Intenta nuevamente en unos segundos.");
    }
    return;
  }

  if (signal.aborted) return;

  if (certificate.status === "revoked") {
    setState("revoked", "Certificado revocado", "Este documento fue emitido por la institución pero posteriormente fue anulado o revocado.");
  } else if (certificate.isDemo) {
    setState("demo", "Certificado de demostración", "Documento generado únicamente con fines de prueba o demostración. No posee validez oficial.");
  } else {
    setState("valid", "Certificado válido", "La autenticidad de este certificado fue confirmada en los registros oficiales de la carrera.");
  }

  const fields = [
    [certificate.isDemo ? "Referencia de demostración" : "Folio institucional", certificate.folio],
    ["Participante", certificate.participantName],
    ["Certificado / Emisión", certificate.name],
    ["Fecha de emisión", dateFmt.format(new Date(certificate.issuedAt))],
    ["Estado", certificate.status === "revoked" ? "Revocado" : (certificate.isDemo ? "Demostración (sin validez oficial)" : "Válido")],
  ];
  for (const [label, value] of fields) {
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    resultEl.append(term, detail);
  }
  resultEl.hidden = false;
}

function checkLocation() {
  const hashToken = location.hash.slice(1);
  const queryCode = new URLSearchParams(location.search).get("code") || "";
  if (queryCode && codeInput) codeInput.value = queryCode;
  if (hashToken) runVerification({ token: hashToken });
  else if (queryCode) runVerification({ code: queryCode });
  else runVerification({});
}

codeForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  runVerification({ code: codeInput.value });
});

window.addEventListener("hashchange", checkLocation);
window.renderTopbar();
checkLocation();
