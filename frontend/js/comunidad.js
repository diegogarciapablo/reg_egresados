// Lógica de cliente para Comunidad Alumni & Voz del Graduado

let currentUser = null;
let currentGraduate = null;
let activeQuestionId = null;
let catalogTechnologies = [];
const MAX_QUESTION_TECHS = 3;
const selectedQuestionTechs = new Map(); // id -> { id, name, specialty }
const TECH_SPECIALTY_LABELS = {
  software: "Software y Programación",
  hardware: "Hardware y Ensamblaje",
  networks: "Redes y Comunicaciones",
  documentation: "Documentación y Gestión",
};
let buzonWizard = null;

function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getTechSpecialtyLabel(specialty) {
  return TECH_SPECIALTY_LABELS[specialty] || specialty || "Otras Tecnologías";
}

function notifyCommunity(message, type = "info") {
  if (typeof showToast === "function") {
    showToast(message, type);
  } else {
    alert(message);
  }
}

function communityIcon(name, size = 16) {
  const common = `viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  switch (name) {
    case "building":
      return `<svg ${common}><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 9h1"/><path d="M14 9h1"/><path d="M9 13h1"/><path d="M14 13h1"/><path d="M10 21v-4h4v4"/></svg>`;
    case "chart":
      return `<svg ${common}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>`;
    case "briefcase":
      return `<svg ${common}><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`;
    case "tool":
      return `<svg ${common}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
    case "user":
      return `<svg ${common}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    case "mail":
      return `<svg ${common}><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`;
    case "check":
      return `<svg ${common}><polyline points="20 6 9 17 4 12"/></svg>`;
    case "lightbulb":
      return `<svg ${common}><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>`;
    case "rocket":
      return `<svg ${common}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`;
    case "message":
      return `<svg ${common}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    case "clock":
      return `<svg ${common}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
    case "inbox":
      return `<svg ${common}><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>`;
    default:
      return `<svg ${common}><circle cx="12" cy="12" r="9"/></svg>`;
  }
}

function renderEmptyState(iconName, title, description, actionHtml = "") {
  return `
    <div class="community-empty-state">
      <div class="community-empty-icon">${communityIcon(iconName, 24)}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(description)}</p>
      ${actionHtml}
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Inicializar cabecera con navegación
  await renderTopbar();

  // 2. Cargar usuario actual si existe sesión
  try {
    const meRes = await api.auth.me();
    currentUser = meRes.user;
    if (currentUser) {
      try {
        currentGraduate = await api.profile.get();
      } catch {
        currentGraduate = null;
      }
    }
  } catch {
    currentUser = null;
    currentGraduate = null;
  }

  // 3. Inicializar navegación de pestañas
  initTabs();

  // Si es administrador, mostrar la pestaña separada de gestión
  if (currentUser && currentUser.role === "admin") {
    const adminTabBtn = document.getElementById("tabBtnAdminGestion");
    if (adminTabBtn) adminTabBtn.style.display = "flex";
  }

  // 4. Inicializar selectores de estrellas y asistente del buzón
  initStarRatings();
  initBuzonWizard();

  // 5. Cargar catálogo de tecnologías para el modal de consulta
  loadCatalogTechnologies();

  // 6. Restaurar borrador del buzón si el usuario venía de login
  restoreBuzonDraft();

  // 7. Configurar eventos de formularios y modales
  initEventHandlers();

  // 8. Cargar datos de la pestaña inicial
  const urlParams = new URLSearchParams(window.location.search);
  const initialTab = urlParams.get("tab") || "propuestas";
  const questionIdParam = urlParams.get("id");

  switchTab(initialTab);

  if (initialTab === "ayuda" && questionIdParam) {
    openQuestionThread(questionIdParam);
  }
});

// ==========================================
// NAVEGACIÓN POR PESTAÑAS
// ==========================================
function initTabs() {
  const tabButtons = document.querySelectorAll(".community-tab-btn");
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tabName = btn.getAttribute("data-tab");
      switchTab(tabName);
      const url = new URL(window.location);
      url.searchParams.set("tab", tabName);
      if (tabName !== "ayuda") url.searchParams.delete("id");
      window.history.pushState({}, "", url);
    });
  });
}

function switchTab(tabName) {
  document.querySelectorAll(".community-tab-btn").forEach((btn) => {
    const isActive = btn.getAttribute("data-tab") === tabName;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
  });

  document.querySelectorAll(".community-tab-pane").forEach((pane) => {
    pane.classList.remove("active");
  });

  const activePane = document.getElementById(`pane-${tabName}`);
  if (activePane) {
    activePane.classList.add("active");
  }

  // Cargar datos según la pestaña activa
  if (tabName === "propuestas") {
    loadProposals();
  } else if (tabName === "ayuda") {
    if (!activeQuestionId) {
      loadQuestions();
    }
  } else if (tabName === "buzon") {
    loadCareerPulse();
  } else if (tabName === "radiografia") {
    loadRadiography();
  } else if (tabName === "gestion") {
    loadAdminSuggestions();
  }
}

// ==========================================
// 1. PESTAÑA: PROPUESTAS Y MEJORAS
// ==========================================
async function loadProposals() {
  const container = document.getElementById("proposalsList");
  if (!container) return;

  const statusFilter = document.getElementById("propuestasStatusFilter")?.value || "";

  container.innerHTML = '<div class="empty-state">Cargando propuestas comunitarias...</div>';

  try {
    const res = await api.voice.listProposals({ status: statusFilter });
    const proposals = res.proposals || [];

    if (proposals.length === 0) {
      container.innerHTML = renderEmptyState(
        "lightbulb",
        "No hay propuestas en esta categoría",
        "Las propuestas comunitarias nacen del buzón tras ser evaluadas y formuladas por la dirección de carrera."
      );
      return;
    }

    container.innerHTML = "";
    proposals.forEach((p) => {
      container.appendChild(renderProposalCard(p));
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error al cargar las propuestas: ${escapeHtml(err.message)}</div>`;
  }
}

function renderProposalCard(proposal) {
  const card = document.createElement("div");
  card.className = "proposal-card";

  // Formatear Viabilidad
  const viabilityMap = {
    carrera: "Alcance: Carrera",
    facultad: "Alcance: Facultad",
    universidad: "Alcance: Universidad",
    externo: "Alcance: Externo / Alianzas",
  };
  const viabilityLabel = viabilityMap[proposal.viability_tag] || proposal.viability_tag;

  // Formatear Estado
  const statusLabels = {
    open: "Abierta a votación",
    in_review: "En revisión de viabilidad",
    planned: "Planificada",
    in_progress: "En ejecución",
    implemented: "✓ Implementada",
    discarded: "Desestimada",
  };
  const statusLabel = statusLabels[proposal.status] || proposal.status;

  const hasVoted = Boolean(proposal.has_voted_this_week);
  const isOpen = proposal.status === "open";

  card.innerHTML = `
    <div class="proposal-vote-box">
      <div class="proposal-vote-count" id="votesCount-${proposal.id}">${proposal.votes_count || 0}</div>
      <div class="proposal-vote-label">Apoyos</div>
      <button type="button" class="btn-vote-weekly ${hasVoted ? 'voted' : ''}" data-id="${proposal.id}" ${!isOpen || hasVoted ? 'disabled' : ''}>
        ${!isOpen ? 'Votación cerrada' : hasVoted ? '✓ Apoyaste' : '▲ Apoyar'}
      </button>
    </div>
    <div class="proposal-content">
      <div class="proposal-header">
        <h3 class="proposal-title">${escapeHtml(proposal.title)}</h3>
      </div>
      <div class="proposal-badges">
        <span class="badge-viability">${escapeHtml(viabilityLabel)}</span>
        <span class="badge-proposal-status status-${proposal.status}">${escapeHtml(statusLabel)}</span>
      </div>
      <p class="proposal-description">${escapeHtml(proposal.description)}</p>

      ${proposal.official_response ? `
        <div class="proposal-official-box">
          <div class="proposal-official-header">
            ${communityIcon("building", 15)}
            <span>Respuesta oficial de la Dirección</span>
          </div>
          <p class="proposal-official-text">${escapeHtml(proposal.official_response)}</p>
        </div>
      ` : ""}
    </div>
  `;

  // Asignar evento al botón de votar
  const voteBtn = card.querySelector(".btn-vote-weekly");
  if (voteBtn && !hasVoted) {
    voteBtn.addEventListener("click", async () => {
      await handleVoteProposal(proposal.id, voteBtn);
    });
  }

  return card;
}

async function handleVoteProposal(proposalId, buttonEl) {
  if (!currentUser) {
    showEligibilityModal({
      title: "Iniciar sesión requerido",
      message: "Para apoyar iniciativas debes iniciar sesión con tu cuenta de graduado.",
      buttonText: "Iniciar sesión",
      buttonHref: `/login.html?returnUrl=/comunidad?tab=propuestas`,
    });
    return;
  }

  buttonEl.disabled = true;
  buttonEl.textContent = "Apoyando...";

  try {
    const res = await api.voice.voteProposal(proposalId);
    buttonEl.classList.add("voted");
    buttonEl.textContent = "✓ Apoyaste";
    const countEl = document.getElementById(`votesCount-${proposalId}`);
    if (countEl) countEl.textContent = res.votesCount;
    notifyCommunity("Tu apoyo semanal fue registrado.", "success");
  } catch (err) {
    buttonEl.disabled = false;
    buttonEl.textContent = "▲ Apoyar";

    if (err.status === 403) {
      showEligibilityModal({
        title: "Completa tu perfil al 40%",
        message: err.message,
        buttonText: "Completar mi perfil",
        buttonHref: "/fichapersonal",
      });
    } else {
      notifyCommunity(err.message || "No se pudo registrar tu apoyo.", "error");
    }
  }
}

// ==========================================
// 2. PESTAÑA: FORO DE AYUDA TÉCNICA (Q&A)
// ==========================================
async function loadQuestions() {
  const container = document.getElementById("qaList");
  if (!container) return;

  const resolvedFilter = document.getElementById("qaResolvedFilter")?.value || "";
  const search = document.getElementById("qaSearchInput")?.value || "";

  container.innerHTML = '<div class="empty-state">Cargando consultas comunitarias...</div>';

  try {
    const res = await api.communityHelp.listRequests({
      isResolved: resolvedFilter,
      search: search,
    });
    const requests = res.requests || [];

    if (requests.length === 0) {
      container.innerHTML = renderEmptyState(
        "message",
        "No se encontraron consultas",
        "Sé el primero en plantear una duda técnica o solicitar orientación a la comunidad."
      );
      return;
    }

    container.innerHTML = "";
    requests.forEach((req) => {
      container.appendChild(renderQuestionCard(req));
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error al cargar consultas: ${escapeHtml(err.message)}</div>`;
  }
}

function prependCommunityAvatar(badge, photoUrl) {
  const placeholder = el("span", {
    class: "qa-author-avatar-placeholder",
    "aria-hidden": "true",
    html: communityIcon("user"),
  });
  if (!photoUrl) {
    badge.prepend(placeholder);
    return;
  }
  const image = el("img", { alt: "" });
  image.addEventListener("error", () => image.replaceWith(placeholder), { once: true });
  image.src = photoUrl;
  badge.prepend(image);
}

function renderQuestionCard(req) {
  const card = document.createElement("div");
  card.className = "qa-card";
  if (req.disabled) {
    card.append(el("p", { text: req.description }));
    return card;
  }

  const isResolved = Boolean(req.is_resolved);
  const techChips = Array.isArray(req.technologies)
    ? req.technologies.map((t) => `<span class="qa-tech-chip">${escapeHtml(t.name)}</span>`).join("")
    : "";

  const authorName = `${req.first_name || ""} ${req.last_name || ""}`.trim() || "Graduado";

  card.innerHTML = `
    <div class="qa-stats-box">
      <div class="qa-badge-answers ${isResolved ? 'resolved' : ''}">
        <span class="qa-badge-num">${req.answers_count || 0}</span>
        <span class="qa-badge-sub">${isResolved ? '✓ Resuelta' : 'respuestas'}</span>
      </div>
      <div class="qa-views-stat">${req.views_count || 0} vistas</div>
    </div>
    <div class="qa-info">
      <h3 class="qa-title">${escapeHtml(req.title)}</h3>
      <p class="qa-description-preview">${escapeHtml(req.description)}</p>
      <div class="qa-footer-meta">
        <div class="qa-tech-chips">${techChips}</div>
        <div class="qa-author-badge">
          <span>${escapeHtml(authorName)}</span>
          <span class="author-badges-inline" id="authorBadges-${req.id}"></span>
        </div>
      </div>
    </div>
  `;
  prependCommunityAvatar(card.querySelector(".qa-author-badge"), req.photo_url);

  // Añadir insignias (verificado y docente) de forma segura
  const badgesInline = card.querySelector(`#authorBadges-${req.id}`);
  if (badgesInline) {
    if (req.email_verified) badgesInline.appendChild(createVerifiedBadge());
    if (req.is_faculty) badgesInline.appendChild(createFacultyBadge());
  }

  // Clic para abrir el hilo detallado
  card.addEventListener("click", () => {
    openQuestionThread(req.id);
  });

  return card;
}

async function openQuestionThread(requestId) {
  activeQuestionId = requestId;
  const listView = document.getElementById("qaListView");
  const threadView = document.getElementById("qaThreadView");

  listView.style.display = "none";
  threadView.style.display = "block";

  // Actualizar URL
  const url = new URL(window.location);
  url.searchParams.set("tab", "ayuda");
  url.searchParams.set("id", requestId);
  window.history.pushState({}, "", url);

  const titleEl = document.getElementById("threadTitle");
  const metaEl = document.getElementById("threadMeta");
  const bodyEl = document.getElementById("threadBody");
  const techsEl = document.getElementById("threadTechs");
  const answersListEl = document.getElementById("answersList");
  const answersCountText = document.getElementById("answersCountText");

  titleEl.textContent = "Cargando...";
  metaEl.innerHTML = "";
  bodyEl.textContent = "";
  techsEl.innerHTML = "";
  answersListEl.innerHTML = '<div class="empty-state">Cargando respuestas...</div>';

  const replyInput = document.getElementById("replyContent");
  const replyButton = document.getElementById("btnSubmitReply");
  replyInput.disabled = true;
  replyButton.disabled = true;
  const replyForm = replyInput.closest(".reply-form-card");
  const replyStatus = document.getElementById("threadReplyStatus");
  replyStatus.hidden = true;
  replyStatus.replaceChildren();
  replyForm.hidden = true;
  try {
    const res = await api.communityHelp.getRequest(requestId);
    const req = res.request;
    const answers = res.answers || [];

    titleEl.textContent = req.title;
    bodyEl.textContent = req.description;
    if (req.disabled) {
      answersCountText.textContent = "";
      answersListEl.replaceChildren();
      return;
    }
    const eligibility = currentUser
      ? await api.voice.getMyEligibility().catch(() => null)
      : { eligible: true };
    const canReply = Boolean(eligibility?.eligible);
    replyForm.hidden = !canReply;
    if (!canReply) {
      replyStatus.textContent = eligibility?.reason || "No se pudo comprobar si puedes participar. Vuelve a cargar el hilo.";
      if (eligibility?.reason) replyStatus.append(" ", el("a", { href: "/fichapersonal", text: "Ir a Mi ficha" }));
      replyStatus.hidden = false;
    }
    replyInput.disabled = !canReply;
    replyButton.disabled = !canReply;

    const authorName = `${req.first_name || ""} ${req.last_name || ""}`.trim() || "Graduado";
    const dateFormatted = new Date(req.created_at).toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    metaEl.innerHTML = `
      <span>Publicado por <strong>${escapeHtml(authorName)}</strong></span>
      <span id="threadAuthorBadges"></span>
      <span>· ${dateFormatted}</span>
      <span>· ${req.views_count || 0} vistas</span>
      ${req.is_resolved ? '<span class="badge-proposal-status status-implemented">✓ Consulta Solucionada</span>' : ''}
    `;

    const threadAuthorBadges = metaEl.querySelector("#threadAuthorBadges");
    if (threadAuthorBadges) {
      if (req.email_verified) threadAuthorBadges.appendChild(createVerifiedBadge());
      if (req.is_faculty) threadAuthorBadges.appendChild(createFacultyBadge());
    }

    // Chips de tecnologías
    if (Array.isArray(req.technologies) && req.technologies.length > 0) {
      techsEl.innerHTML = req.technologies
        .map((t) => `<span class="qa-tech-chip">${escapeHtml(t.name)}</span>`)
        .join("");
    }

    // Renderizar respuestas
    answersCountText.textContent = `${answers.length} ${answers.length === 1 ? 'Respuesta' : 'Respuestas'}`;

    if (answers.length === 0) {
      answersListEl.innerHTML = renderEmptyState(
        "message",
        "Todavía no hay respuestas",
        "Sé el primero en compartir orientación o experiencia técnica para esta consulta."
      );
    } else {
      answersListEl.innerHTML = "";
      const isQuestionAuthor = req.is_own && canReply;

      answers.forEach((ans) => {
        answersListEl.appendChild(renderAnswerCard(ans, req, isQuestionAuthor));
      });
    }
  } catch (err) {
    answersListEl.innerHTML = `<div class="alert alert-error">Error al cargar el hilo de consulta: ${escapeHtml(err.message)}</div>`;
  }
}

function renderAnswerCard(answer, request, isQuestionAuthor) {
  const card = document.createElement("div");
  card.className = `answer-card ${answer.is_accepted ? 'accepted-solution' : ''}`;
  if (answer.disabled) {
    card.append(el("p", { text: answer.content }));
    return card;
  }

  const authorName = `${answer.first_name || ""} ${answer.last_name || ""}`.trim() || "Graduado";
  const dateFormatted = new Date(answer.created_at).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  card.innerHTML = `
    ${answer.is_accepted ? `
      <div class="accepted-badge-banner">
        <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
        Solución útil aceptada por el autor
      </div>
    ` : ""}
    <div class="answer-author-header">
      <div class="qa-author-badge">
        <div>
          <span style="font-weight: 700; color: var(--comm-navy);">${escapeHtml(authorName)}</span>
          <span id="answerAuthorBadges-${answer.id}"></span>
          <div class="qa-answer-date">${dateFormatted}</div>
        </div>
      </div>
      <div>
        ${isQuestionAuthor && !answer.is_accepted ? `
          <button type="button" class="btn-accept-solution" data-answer-id="${answer.id}">
            ✓ Marcar como solución útil
          </button>
        ` : ""}
      </div>
    </div>
    <div class="answer-content">${escapeHtml(answer.content)}</div>
  `;
  prependCommunityAvatar(card.querySelector(".qa-author-badge"), answer.photo_url);

  // Insignias del autor de la respuesta
  const badgeWrap = card.querySelector(`#answerAuthorBadges-${answer.id}`);
  if (badgeWrap) {
    if (answer.email_verified) badgeWrap.appendChild(createVerifiedBadge());
    if (answer.is_faculty) badgeWrap.appendChild(createFacultyBadge());
  }

  // Evento botón aceptar respuesta
  const acceptBtn = card.querySelector(".btn-accept-solution");
  if (acceptBtn) {
    acceptBtn.addEventListener("click", async () => {
      await handleAcceptAnswer(request.id, answer.id);
    });
  }

  return card;
}

async function handleAcceptAnswer(requestId, answerId) {
  if (!confirm("¿Deseas marcar esta respuesta como la solución útil a tu consulta?")) return;

  try {
    await api.communityHelp.acceptAnswer(requestId, answerId);
    notifyCommunity("Respuesta marcada como solución útil.", "success");
    await openQuestionThread(requestId);
  } catch (err) {
    notifyCommunity(err.message || "No se pudo marcar la solución.", "error");
  }
}

// ==========================================
// 3. PESTAÑA: BUZÓN Y PULSO DE LA CARRERA
// ==========================================
async function loadCareerPulse() {
  try {
    const stats = await api.voice.getPulse();

    const formatVal = (v) => (v !== null && v !== undefined ? Number(v).toFixed(1) : "-");

    document.getElementById("pulseValCurriculum").textContent = formatVal(stats.avg_curriculum);
    document.getElementById("pulseValFaculty").textContent = formatVal(stats.avg_faculty);
    document.getElementById("pulseValInternships").textContent = formatVal(stats.avg_internships);
    document.getElementById("pulseValFacilities").textContent = formatVal(stats.avg_facilities);
    document.getElementById("pulseValAdmin").textContent = formatVal(stats.avg_admin_processes);
  } catch (err) {
    console.error("Error al cargar pulso de la carrera:", err);
  }
}

function initStarRatings() {
  document.querySelectorAll(".star-rating-selector").forEach((container) => {
    const labels = container.querySelectorAll("label");
    const hiddenInput = container.querySelector("input[type='hidden']");

    labels.forEach((lbl) => {
      lbl.addEventListener("click", () => {
        const val = Number(lbl.getAttribute("data-val"));
        hiddenInput.value = val;

        labels.forEach((l) => {
          const lVal = Number(l.getAttribute("data-val"));
          l.classList.toggle("active", lVal <= val);
        });

        updateBuzonWizardState();
      });
    });
  });
}

function initBuzonWizard() {
  if (typeof window.createWizardStepper !== "function") return;
  const form = document.getElementById("suggestionForm");
  const navContainer = document.getElementById("buzonWizardNav");
  const progressContainer = document.getElementById("buzonWizardProgress");
  if (!form || !navContainer) return;

  const panels = form.querySelectorAll(".buzon-wizard-panel");
  const prevBtn = document.getElementById("btnBuzonPrev");
  const nextBtn = document.getElementById("btnBuzonNext");
  const submitBtn = document.getElementById("btnSubmitSuggestion");

  const syncSubmitVisibility = (stepIdx) => {
    if (submitBtn) submitBtn.hidden = stepIdx !== panels.length - 1;
  };

  buzonWizard = window.createWizardStepper({
    navContainer,
    progressContainer,
    panels,
    prevBtn,
    nextBtn,
    allowFreeNavigation: true,
    compact: true,
    hideDirtyPill: true,
    scrollEnabled: false,
    steps: [
      { id: "pulso", label: "Pulso de la carrera", shortLabel: "1. Pulso (opcional)", optional: true },
      { id: "opinion", label: "Opinión y envío", shortLabel: "2. Opinión y envío", optional: false },
    ],
    onStepChange: (nextIdx) => {
      syncSubmitVisibility(nextIdx);
      updateBuzonWizardState();
    },
  });

  syncSubmitVisibility(buzonWizard.getCurrentIndex());
  updateBuzonWizardState();

  ["whatToKeep", "whatToChange", "suggestionCategory", "suggestionIsAnonymous", "suggestionWantsResponse"].forEach((id) => {
    const field = document.getElementById(id);
    if (field) {
      field.addEventListener("input", updateBuzonWizardState);
      field.addEventListener("change", updateBuzonWizardState);
    }
  });
}

function updateBuzonWizardState() {
  if (!buzonWizard) return;

  const ratingIds = ["ratingCurriculum", "ratingFaculty", "ratingInternships", "ratingFacilities", "ratingAdmin"];
  const hasAnyRating = ratingIds.some((id) => Boolean(document.getElementById(id)?.value));
  const categoryVal = document.getElementById("suggestionCategory")?.value || "general";
  const step0Ready = hasAnyRating || categoryVal !== "general";

  const keepVal = document.getElementById("whatToKeep")?.value?.trim() || "";
  const changeVal = document.getElementById("whatToChange")?.value?.trim() || "";
  const step1Complete = Boolean(keepVal && changeVal);

  buzonWizard.setStepState(0, {
    completed: step0Ready,
    invalid: false,
    statusText: step0Ready ? "Calificación lista" : "Opcional",
  });

  buzonWizard.setStepState(1, {
    completed: step1Complete,
    invalid: false,
    statusText: step1Complete ? "Listo para enviar" : "Requerido",
  });

  const completedCount = (step0Ready ? 1 : 0) + (step1Complete ? 1 : 0);
  buzonWizard.updateProgress({
    completedCount,
    totalDataSteps: 2,
    completionText: step1Complete ? "Listo para enviar" : `${completedCount} de 2 etapas con datos`,
  });
}

function restoreBuzonDraft() {
  try {
    const raw = sessionStorage.getItem("buzon_draft");
    if (!raw) return;
    const draft = JSON.parse(raw);

    if (draft.whatToKeep) document.getElementById("whatToKeep").value = draft.whatToKeep;
    if (draft.whatToChange) document.getElementById("whatToChange").value = draft.whatToChange;
    if (draft.category) document.getElementById("suggestionCategory").value = draft.category;
    if (draft.wantsResponse) document.getElementById("suggestionWantsResponse").checked = true;

    sessionStorage.removeItem("buzon_draft");

    if (buzonWizard) {
      updateBuzonWizardState();
      buzonWizard.goTo(1, { scroll: false, bypassValidation: true });
    }
  } catch {
    // Ignorar error al parsear borrador
  }
}

// ==========================================
// 4. PESTAÑA: RADIOGRAFÍA LABORAL PASIVA
// ==========================================
async function loadRadiography() {
  const container = document.getElementById("radiographyContainer");
  if (!container) return;

  container.innerHTML = '<div class="empty-state">Generando radiografía laboral...</div>';

  try {
    const data = await api.voice.getRadiography();

    if (data.insufficientData) {
      container.innerHTML = renderEmptyState(
        "chart",
        "Datos en fase de consolidación",
        `Por respeto al principio de k-anonimato, las métricas de inserción y trayectoria laboral requieren al menos 5 perfiles con experiencia laboral registrada (actualmente hay ${data.graduatesWithExperiences || 0} de 5 requeridos).`,
        `<a href="/fichapersonal" class="btn btn-primary community-empty-action">Registrar mi experiencia en la ficha</a>`
      );
      return;
    }

    // Calcular distribución porcentual de relación IT
    const itTotal = (data.itRelation.software_it || 0) + (data.itRelation.related || 0) + (data.itRelation.other || 0);
    const itPercent = itTotal > 0 ? Math.round((data.itRelation.software_it / itTotal) * 100) : 0;
    const relPercent = itTotal > 0 ? Math.round((data.itRelation.related / itTotal) * 100) : 0;
    const othPercent = itTotal > 0 ? Math.round((data.itRelation.other / itTotal) * 100) : 0;

    // Calcular desglose de primer empleo
    const jobTimes = data.timeToFirstJob || {};
    const totalJobTimes = Object.values(jobTimes).reduce((a, b) => a + b, 0);

    const calcTimePct = (val) => (totalJobTimes > 0 ? Math.round((val / totalJobTimes) * 100) : 0);

    const noPublishedFigure = "Sin cifra publicable";
    const areaLabel = (count, percent) => count > 0 ? percent + "%" : noPublishedFigure;
    const timeLabel = (count) => count > 0 ? calcTimePct(count) + "% (" + count + ")" : noPublishedFigure;
    const earlyJobs = (jobTimes.before_graduation || 0) + (jobTimes.under_3_months || 0);
    const lateJobs = (jobTimes['6_to_12_months'] || 0) + (jobTimes.over_12_months || 0);

    // Listado de top roles y tecnologías
    const rolesList = (data.topRoles || [])
      .map((r) => `<li class="radiography-rank-item"><span>${escapeHtml(r.role)}</span><strong class="radiography-rank-count">${r.count}</strong></li>`)
      .join("") || '<li class="radiography-rank-empty">Sin datos suficientes</li>';

    const techList = (data.topTechnologies || [])
      .map((t) => `<li class="radiography-rank-item"><span>${escapeHtml(t.name)}</span><strong class="radiography-rank-count">${t.count}</strong></li>`)
      .join("") || '<li class="radiography-rank-empty">Sin datos suficientes</li>';

    const pctBefore = calcTimePct(jobTimes.before_graduation || 0);
    const pctUnder3 = calcTimePct(jobTimes.under_3_months || 0);
    const pct3to6 = calcTimePct(jobTimes['3_to_6_months'] || 0);
    const pctOver6 = calcTimePct(lateJobs);

    container.innerHTML = `
      <p class="muted">Las cifras por categoría requieren al menos cinco personas. Los porcentajes se calculan sobre las categorías publicadas.</p>
      <div class="radiography-overview-grid">
        <div class="kpi-card">
          <div class="kpi-card-title">Cobertura de la Muestra</div>
          <div class="kpi-card-number">${data.coveragePercentage}%</div>
          <div class="kpi-card-sub">${data.graduatesWithExperiences} de ${data.totalGraduates} graduados con trayectoria declarada</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card-title">Inserción en Informática / TI</div>
          <div class="kpi-card-number is-emerald">${areaLabel(data.itRelation.software_it, itPercent)}</div>
          <div class="kpi-card-sub">Participación de informática y TI en los conteos publicados por área</div>
          <div class="metrics-progress-bar">
            <div class="metrics-progress-fill-it" style="width: ${itPercent}%;"></div>
            <div class="metrics-progress-fill-rel" style="width: ${relPercent}%;"></div>
            <div class="metrics-progress-fill-oth" style="width: ${othPercent}%;"></div>
          </div>
          <div class="radiography-legend">
            <span class="legend-swatch"><i class="legend-dot is-it"></i> TI (${areaLabel(data.itRelation.software_it, itPercent)})</span>
            <span class="legend-swatch"><i class="legend-dot is-rel"></i> Relacionado (${areaLabel(data.itRelation.related, relPercent)})</span>
            <span class="legend-swatch"><i class="legend-dot is-oth"></i> Otro (${areaLabel(data.itRelation.other, othPercent)})</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card-title">Inserción Temprana</div>
          <div class="kpi-card-number is-burgundy">
            ${areaLabel(earlyJobs, calcTimePct(earlyJobs))}
          </div>
          <div class="kpi-card-sub">Primer empleo antes o dentro de los 3 meses de graduación</div>
        </div>
      </div>

      <!-- Desglose de Tiempo hasta el Primer Empleo -->
      <div class="radiography-panel">
        <h4 class="radiography-panel-title">
          ${communityIcon("clock", 18)}
          <span>Tiempo transcurrido hasta el primer empleo</span>
        </h4>
        <div class="radiography-bars-stack">
          <div>
            <div class="radiography-bar-head">
              <span>Antes de graduarse (experiencia previa)</span>
              <strong>${timeLabel(jobTimes.before_graduation)}</strong>
            </div>
            <div class="radiography-bar-track">
              <div class="radiography-bar-fill is-before" style="width:${pctBefore}%;"></div>
            </div>
          </div>
          <div>
            <div class="radiography-bar-head">
              <span>Menos de 3 meses tras graduarse</span>
              <strong>${timeLabel(jobTimes.under_3_months)}</strong>
            </div>
            <div class="radiography-bar-track">
              <div class="radiography-bar-fill is-fast" style="width:${pctUnder3}%;"></div>
            </div>
          </div>
          <div>
            <div class="radiography-bar-head">
              <span>De 3 a 6 meses</span>
              <strong>${timeLabel(jobTimes['3_to_6_months'])}</strong>
            </div>
            <div class="radiography-bar-track">
              <div class="radiography-bar-fill is-mid" style="width:${pct3to6}%;"></div>
            </div>
          </div>
          <div>
            <div class="radiography-bar-head">
              <span>Más de 6 meses</span>
              <strong>${timeLabel(lateJobs)}</strong>
            </div>
            <div class="radiography-bar-track">
              <div class="radiography-bar-fill is-long" style="width:${pctOver6}%;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Top Roles y Habilidades Más Demandadas -->
      <div class="radiography-columns-2">
        <div class="radiography-panel radiography-panel-compact">
          <h4 class="radiography-panel-title">
            ${communityIcon("briefcase", 18)}
            <span>Cargos más frecuentes declarados</span>
          </h4>
          <ul class="radiography-rank-list">
            ${rolesList}
          </ul>
        </div>
        <div class="radiography-panel radiography-panel-compact">
          <h4 class="radiography-panel-title">
            ${communityIcon("tool", 18)}
            <span>Tecnologías más utilizadas en el trabajo</span>
          </h4>
          <ul class="radiography-rank-list">
            ${techList}
          </ul>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error al cargar radiografía: ${escapeHtml(err.message)}</div>`;
  }
}

// ==========================================
// CATALOGOS & MODALES
// ==========================================
function renderSelectedQuestionTechs() {
  const selectedBox = document.getElementById("newQuestionSelectedTechs");
  const countBadge = document.getElementById("newQuestionTechsCount");

  if (countBadge) {
    countBadge.textContent = `${selectedQuestionTechs.size}/${MAX_QUESTION_TECHS}`;
    countBadge.classList.toggle("is-full", selectedQuestionTechs.size >= MAX_QUESTION_TECHS);
  }

  if (!selectedBox) return;

  if (selectedQuestionTechs.size === 0) {
    selectedBox.innerHTML = '<span class="question-techs-placeholder">Sin tecnologías seleccionadas. Busca y elige hasta 3 opciones.</span>';
    return;
  }

  const chips = Array.from(selectedQuestionTechs.values())
    .map(
      (tech) => `
      <span class="question-tech-chip">
        <span>${escapeHtml(tech.name)}</span>
        <button type="button" class="question-tech-chip-remove" data-remove-tech-id="${escapeHtml(tech.id)}" aria-label="Quitar ${escapeHtml(tech.name)}">&times;</button>
      </span>
    `
    )
    .join("");

  selectedBox.innerHTML = `
    ${chips}
    <button type="button" class="question-techs-clear-btn" id="btnClearQuestionTechs">Limpiar</button>
  `;

  selectedBox.querySelectorAll("[data-remove-tech-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedQuestionTechs.delete(btn.dataset.removeTechId);
      renderQuestionTechPicker();
    });
  });

  document.getElementById("btnClearQuestionTechs")?.addEventListener("click", () => {
    selectedQuestionTechs.clear();
    renderQuestionTechPicker();
  });
}

function renderQuestionTechPicker() {
  renderSelectedQuestionTechs();

  const container = document.getElementById("newQuestionTechsContainer");
  const searchInput = document.getElementById("newQuestionTechSearch");
  if (!container) return;

  if (!catalogTechnologies.length) {
    container.innerHTML = '<div class="question-techs-empty">Cargando catálogo de tecnologías...</div>';
    return;
  }

  const query = normalizeSearchText(searchInput?.value || "");
  const filtered = catalogTechnologies.filter((t) => {
    if (!query) return true;
    const specialtyLabel = getTechSpecialtyLabel(t.specialty);
    const haystack = normalizeSearchText(`${t.name} ${t.slug || ""} ${t.specialty || ""} ${specialtyLabel}`);
    return haystack.includes(query);
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="question-techs-empty">No se encontraron tecnologías ni categorías para "${escapeHtml(searchInput?.value?.trim() || "")}".</div>`;
    return;
  }

  const visibleItems = filtered.slice(0, 30);
  container.innerHTML = visibleItems
    .map((t) => {
      const isSelected = selectedQuestionTechs.has(t.id);
      const specialtyLabel = getTechSpecialtyLabel(t.specialty);
      return `
        <button
          type="button"
          class="question-tech-option ${isSelected ? "is-selected" : ""}"
          data-tech-id="${escapeHtml(t.id)}"
          role="option"
          aria-selected="${isSelected ? "true" : "false"}"
        >
          <span class="question-tech-option-name">${isSelected ? "✓ " : ""}${escapeHtml(t.name)}</span>
          <span class="question-tech-option-cat">${escapeHtml(specialtyLabel)}</span>
        </button>
      `;
    })
    .join("");

  container.querySelectorAll("[data-tech-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.techId;
      if (selectedQuestionTechs.has(id)) {
        selectedQuestionTechs.delete(id);
        renderQuestionTechPicker();
        return;
      }

      if (selectedQuestionTechs.size >= MAX_QUESTION_TECHS) {
        notifyCommunity(
          "Solo puedes seleccionar un máximo de 3 tecnologías. Quita una seleccionada para elegir otra.",
          "warning"
        );
        return;
      }

      const tech = catalogTechnologies.find((t) => t.id === id);
      if (tech) {
        selectedQuestionTechs.set(tech.id, tech);
        if (searchInput && searchInput.value) {
          searchInput.value = "";
        }
        renderQuestionTechPicker();
        searchInput?.focus();
      }
    });
  });
}

async function loadCatalogTechnologies() {
  try {
    const res = await api.catalogs.technologies();
    catalogTechnologies = Array.isArray(res) ? res : res?.technologies || [];
  } catch {
    catalogTechnologies = [];
  }
  renderQuestionTechPicker();
}

function showEligibilityModal({ title, message, buttonText, buttonHref }) {
  const modal = document.getElementById("modalEligibilityNotice");
  if (!modal) return;

  const titleEl = document.getElementById("eligibilityModalTitle");
  const msgEl = document.getElementById("eligibilityModalMessage");
  const actBtn = document.getElementById("btnEligibilityAction");

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;
  if (actBtn) {
    actBtn.textContent = buttonText || "Completar mi perfil";
    actBtn.href = buttonHref || "/fichapersonal";
  }

  modal.removeAttribute("hidden");
  modal.style.display = "flex";
}

function hideEligibilityModal() {
  const modal = document.getElementById("modalEligibilityNotice");
  if (modal) {
    modal.setAttribute("hidden", "");
    modal.style.display = "none";
  }
}

// ==========================================
// EVENT LISTENERS DE FORMULARIOS Y BOTONES
// ==========================================
function initEventHandlers() {
  // Filtros de propuestas
  document.getElementById("propuestasStatusFilter")?.addEventListener("change", () => {
    loadProposals();
  });

  // Filtros y búsqueda de consultas
  document.getElementById("qaResolvedFilter")?.addEventListener("change", () => {
    loadQuestions();
  });

  const searchInput = document.getElementById("qaSearchInput");
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadQuestions();
      }, 350);
    });
  }

  // Volver de la vista de hilo a la lista
  document.getElementById("btnBackToQaList")?.addEventListener("click", () => {
    activeQuestionId = null;
    document.getElementById("qaThreadView").style.display = "none";
    document.getElementById("qaListView").style.display = "block";
    const url = new URL(window.location);
    url.searchParams.delete("id");
    window.history.pushState({}, "", url);
    loadQuestions();
  });

  // Publicar respuesta a una consulta
  document.getElementById("btnSubmitReply")?.addEventListener("click", async () => {
    if (!currentUser) {
      showEligibilityModal({
        title: "Iniciar sesión requerido",
        message: "Para responder a una consulta debes iniciar sesión con tu cuenta de graduado.",
        buttonText: "Iniciar sesión",
        buttonHref: `/login.html?returnUrl=/comunidad?tab=ayuda&id=${activeQuestionId}`,
      });
      return;
    }

    const contentInput = document.getElementById("replyContent");
    const content = contentInput?.value?.trim();
    if (!content) {
      notifyCommunity("Debes escribir una respuesta antes de publicar.", "error");
      return;
    }

    const btn = document.getElementById("btnSubmitReply");
    btn.disabled = true;
    btn.textContent = "Publicando...";

    try {
      await api.communityHelp.createAnswer(activeQuestionId, { content });
      contentInput.value = "";
      btn.disabled = false;
      btn.textContent = "Publicar Respuesta";
      notifyCommunity("Respuesta publicada correctamente.", "success");
      await openQuestionThread(activeQuestionId);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Publicar Respuesta";
      notifyCommunity(err.message || "Error al publicar la respuesta.", "error");
    }
  });

  // Modal Nueva Consulta
  const modalNewQuestion = document.getElementById("modalNewQuestion");
  document.getElementById("newQuestionTechSearch")?.addEventListener("input", () => {
    renderQuestionTechPicker();
  });

  document.getElementById("btnOpenNewQuestion")?.addEventListener("click", async () => {
    if (!currentUser) {
      showEligibilityModal({
        title: "Iniciar sesión requerido",
        message: "Para publicar una consulta técnica en el foro debes iniciar sesión.",
        buttonText: "Iniciar sesión",
        buttonHref: `/login.html?returnUrl=/comunidad?tab=ayuda`,
      });
      return;
    }

    if (!catalogTechnologies.length) {
      await loadCatalogTechnologies();
    } else {
      renderQuestionTechPicker();
    }

    modalNewQuestion.removeAttribute("hidden");
    modalNewQuestion.style.display = "flex";
  });

  const closeQuestionModal = () => {
    modalNewQuestion.setAttribute("hidden", "");
    modalNewQuestion.style.display = "none";
  };

  document.getElementById("btnCloseNewQuestionModal")?.addEventListener("click", closeQuestionModal);
  document.getElementById("btnCancelNewQuestion")?.addEventListener("click", closeQuestionModal);

  // Enviar Nueva Consulta
  document.getElementById("btnPublishQuestion")?.addEventListener("click", async () => {
    const title = document.getElementById("newQuestionTitle")?.value?.trim();
    const description = document.getElementById("newQuestionDesc")?.value?.trim();
    const category = document.getElementById("newQuestionCategory")?.value || "tecnico";

    const technologyIds = Array.from(selectedQuestionTechs.keys()).slice(0, MAX_QUESTION_TECHS);

    if (!title) {
      notifyCommunity("El título de la consulta es obligatorio.", "error");
      return;
    }
    if (!description) {
      notifyCommunity("Debes detallar la consulta.", "error");
      return;
    }

    const btn = document.getElementById("btnPublishQuestion");
    btn.disabled = true;
    btn.textContent = "Publicando...";

    try {
      await api.communityHelp.createRequest({
        title,
        description,
        category,
        technologyIds,
      });

      closeQuestionModal();
      document.getElementById("newQuestionTitle").value = "";
      document.getElementById("newQuestionDesc").value = "";
      const techSearchInput = document.getElementById("newQuestionTechSearch");
      if (techSearchInput) techSearchInput.value = "";
      selectedQuestionTechs.clear();
      renderQuestionTechPicker();

      btn.disabled = false;
      btn.textContent = "Publicar Consulta";
      notifyCommunity("Consulta publicada en el foro.", "success");

      await loadQuestions();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Publicar Consulta";

      if (err.status === 403) {
        closeQuestionModal();
        showEligibilityModal({
          title: "Completa tu perfil al 40%",
          message: err.message,
          buttonText: "Completar mi perfil",
          buttonHref: "/fichapersonal",
        });
      } else {
        notifyCommunity(err.message || "Error al publicar la consulta.", "error");
      }
    }
  });

  // Modal Elegibilidad
  document.getElementById("btnCloseEligibilityModal")?.addEventListener("click", hideEligibilityModal);

  // Envío del Buzón de Sugerencias
  const suggestionForm = document.getElementById("suggestionForm");
  if (suggestionForm) {
    suggestionForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const keepInput = document.getElementById("whatToKeep");
      const changeInput = document.getElementById("whatToChange");
      const whatToKeep = keepInput?.value?.trim() || "";
      const whatToChange = changeInput?.value?.trim() || "";

      if (!whatToKeep || !whatToChange) {
        if (buzonWizard) {
          buzonWizard.goTo(1, { scroll: false, bypassValidation: true });
          buzonWizard.setStepState(1, { invalid: true, statusText: "Campos requeridos" });
        }
        notifyCommunity("Completa ambos campos de opinión antes de enviar al buzón.", "error");
        (!whatToKeep ? keepInput : changeInput)?.focus();
        return;
      }

      const category = document.getElementById("suggestionCategory")?.value || "general";
      const isAnonymous = document.getElementById("suggestionIsAnonymous")?.checked || false;
      const wantsResponse = document.getElementById("suggestionWantsResponse")?.checked || false;

      const aspectCurriculum = document.getElementById("ratingCurriculum")?.value || null;
      const aspectFaculty = document.getElementById("ratingFaculty")?.value || null;
      const aspectInternships = document.getElementById("ratingInternships")?.value || null;
      const aspectFacilities = document.getElementById("ratingFacilities")?.value || null;
      const aspectAdminProcesses = document.getElementById("ratingAdmin")?.value || null;

      // REGLA: Si marca "Quiero respuesta" y no está logueado, guardar estado y modal de login
      if (wantsResponse && !currentUser) {
        sessionStorage.setItem(
          "buzon_draft",
          JSON.stringify({
            whatToKeep,
            whatToChange,
            category,
            wantsResponse: true,
          })
        );

        showEligibilityModal({
          title: "Inicio de sesión requerido para respuesta",
          message: "Para que la dirección de carrera pueda responderte formalmente, debes iniciar sesión con tu cuenta de graduado. Hemos guardado tu texto.",
          buttonText: "Iniciar sesión",
          buttonHref: "/login.html?returnUrl=/comunidad?tab=buzon",
        });
        return;
      }

      const submitBtn = document.getElementById("btnSubmitSuggestion");
      submitBtn.disabled = true;
      submitBtn.textContent = "Enviando al buzón...";

      try {
        const res = await api.voice.submitSuggestion({
          isAnonymous,
          category,
          aspectCurriculum,
          aspectFaculty,
          aspectInternships,
          aspectFacilities,
          aspectAdminProcesses,
          whatToKeep,
          whatToChange,
          wantsResponse,
        });

        notifyCommunity(res.message || "¡Tu aporte ha sido recibido en el buzón con éxito!", "success");

        // Resetear formulario y asistente
        suggestionForm.reset();
        document.querySelectorAll(".star-rating-selector input[type='hidden']").forEach((inp) => {
          inp.value = "";
        });
        document.querySelectorAll(".star-rating-selector label").forEach((l) => {
          l.classList.remove("active");
        });
        if (buzonWizard) {
          buzonWizard.goTo(0, { scroll: false, bypassValidation: true });
          updateBuzonWizardState();
        }

        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar al Buzón";

        await loadCareerPulse();
      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar al Buzón";
        notifyCommunity(err.message || "No se pudo enviar la sugerencia. Verifica los límites diarios.", "error");
      }
    });
  }

  // Filtros y modales de Gestión Administrativa
  document.getElementById("adminSuggStatusFilter")?.addEventListener("change", () => {
    loadAdminSuggestions();
  });

  // Modal Promover Sugerencia a Propuesta
  const modalPromote = document.getElementById("modalPromoteToProposal");
  const closePromoteModal = () => {
    if (modalPromote) {
      modalPromote.setAttribute("hidden", "");
      modalPromote.style.display = "none";
    }
  };
  document.getElementById("btnClosePromoteModal")?.addEventListener("click", closePromoteModal);
  document.getElementById("btnCancelPromote")?.addEventListener("click", closePromoteModal);

  document.getElementById("btnConfirmPromote")?.addEventListener("click", async () => {
    const originSuggestionId = document.getElementById("promoteOriginSuggestionId")?.value;
    const title = document.getElementById("promoteTitle")?.value?.trim();
    const description = document.getElementById("promoteDescription")?.value?.trim();
    const category = document.getElementById("promoteCategory")?.value || "academico";
    const viabilityTag = document.getElementById("promoteViability")?.value || "carrera";

    if (!title) {
      notifyCommunity("El título de la propuesta es obligatorio.", "error");
      return;
    }
    if (!description) {
      notifyCommunity("La descripción de la propuesta es obligatoria.", "error");
      return;
    }

    const btn = document.getElementById("btnConfirmPromote");
    btn.disabled = true;
    btn.textContent = "Publicando...";

    try {
      await api.voice.createProposal({
        originSuggestionId,
        title,
        description,
        category,
        viabilityTag,
        status: "open",
      });

      notifyCommunity("Sugerencia promovida a propuesta comunitaria abierta a votación.", "success");
      closePromoteModal();
      btn.disabled = false;
      btn.textContent = "Publicar Propuesta para Votación";

      await loadAdminSuggestions();
      await loadProposals();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Publicar Propuesta para Votación";
      notifyCommunity(err.message || "Error al promover la propuesta.", "error");
    }
  });

  // Modal Gestionar Sugerencia / Responder
  const modalManage = document.getElementById("modalManageSuggestion");
  const closeManageModal = () => {
    if (modalManage) {
      modalManage.setAttribute("hidden", "");
      modalManage.style.display = "none";
    }
  };
  document.getElementById("btnCloseManageModal")?.addEventListener("click", closeManageModal);
  document.getElementById("btnCancelManage")?.addEventListener("click", closeManageModal);

  document.getElementById("manageStatusSelect")?.addEventListener("change", (e) => {
    const isNotViable = e.target.value === "not_viable";
    const rejGroup = document.getElementById("manageRejectionGroup");
    if (rejGroup) rejGroup.style.display = isNotViable ? "block" : "none";
  });

  document.getElementById("btnSendSuggestionReply")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const input = document.getElementById("manageReply");
    if (!input.value.trim()) {
      input.focus();
      return notifyCommunity("Escribe una respuesta antes de enviarla.", "error");
    }
    button.disabled = true;
    try {
      const id = document.getElementById("manageSuggestionId").value;
      await api.voice.replyToSuggestion(id, input.value.trim());
      input.value = "";
      notifyCommunity("Respuesta enviada.", "success");
    } catch (err) {
      notifyCommunity(err.message || "No se pudo enviar la respuesta.", "error");
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("btnSaveManage")?.addEventListener("click", async () => {
    const id = document.getElementById("manageSuggestionId")?.value;
    const status = document.getElementById("manageStatusSelect")?.value;
    const adminNotes = document.getElementById("manageAdminNotes")?.value?.trim() || null;
    const rejectionReason = (status === "not_viable")
      ? document.getElementById("manageRejectionReason")?.value?.trim() || null
      : null;

    const btn = document.getElementById("btnSaveManage");
    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      await api.voice.updateSuggestion(id, {
        status,
        adminNotes,
        rejectionReason,
      });

      notifyCommunity("Sugerencia actualizada correctamente.", "success");
      closeManageModal();
      btn.disabled = false;
      btn.textContent = "Guardar Cambios";

      await loadAdminSuggestions();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Guardar Cambios";
      notifyCommunity(err.message || "Error al actualizar la sugerencia.", "error");
    }
  });
}

// ==========================================
// 5. PESTAÑA: GESTIÓN ADMINISTRATIVA (TRIAJE)
// ==========================================
async function loadAdminSuggestions() {
  const container = document.getElementById("adminSuggestionsList");
  if (!container) return;

  const statusFilter = document.getElementById("adminSuggStatusFilter")?.value || "";

  container.innerHTML = '<div class="empty-state">Cargando sugerencias del buzón...</div>';

  try {
    const res = await api.voice.listSuggestions({ status: statusFilter });
    const suggestions = res.suggestions || [];

    if (suggestions.length === 0) {
      container.innerHTML = renderEmptyState(
        "inbox",
        "No hay sugerencias en este estado",
        "Las opiniones recibidas desde el buzón aparecerán aquí para su triaje institucional."
      );
      return;
    }

    container.innerHTML = "";
    suggestions.forEach((s) => {
      container.appendChild(renderAdminSuggestionCard(s));
    });
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error al cargar sugerencias: ${escapeHtml(err.message)}</div>`;
  }
}

function renderAdminSuggestionCard(s) {
  const card = document.createElement("div");
  card.className = "admin-suggestion-card";

  const dateFormatted = new Date(s.created_at).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const statusMap = {
    received: "Recibida",
    in_review: "En evaluación",
    scaled_proposal: "Escalada a propuesta",
    not_viable: "Desestimada",
  };
  const statusLabel = statusMap[s.status] || s.status;

  const authorName = s.is_anonymous
    ? "Anónimo"
    : `${s.first_name || ""} ${s.last_name || ""} (${s.user_email || "Registrado"})`.trim();

  card.innerHTML = `
    <div class="admin-sugg-header">
      <div class="admin-sugg-user">
        <span class="admin-sugg-author">${communityIcon("user", 15)} ${escapeHtml(authorName)}</span>
        ${s.wants_response ? `<span class="admin-sugg-response-pill">${communityIcon("mail", 13)} Solicita respuesta</span>` : ""}
      </div>
      <div class="admin-sugg-badges">
        <span class="admin-sugg-date">${dateFormatted}</span>
        <span class="admin-sugg-status-pill status-${s.status}">${escapeHtml(statusLabel)}</span>
      </div>
    </div>

    <!-- Puntuaciones del Pulso -->
    <div class="admin-pulse-scores">
      <span><strong>Malla:</strong> ${s.aspect_curriculum ? s.aspect_curriculum + "★" : "-"}</span>
      <span><strong>Docentes:</strong> ${s.aspect_faculty ? s.aspect_faculty + "★" : "-"}</span>
      <span><strong>Prácticas:</strong> ${s.aspect_internships ? s.aspect_internships + "★" : "-"}</span>
      <span><strong>Infraestructura:</strong> ${s.aspect_facilities ? s.aspect_facilities + "★" : "-"}</span>
      <span><strong>Trámites:</strong> ${s.aspect_admin_processes ? s.aspect_admin_processes + "★" : "-"}</span>
      <span class="admin-sugg-cat-badge">Cat: ${escapeHtml(s.category)}</span>
    </div>

    <!-- Contenido -->
    <div class="admin-sugg-qa-block">
      <span class="label-keep">${communityIcon("check", 14)} ¿Qué mantendría de la carrera?</span>
      <div class="admin-sugg-text-box">${escapeHtml(s.what_to_keep)}</div>

      <span class="label-change">${communityIcon("lightbulb", 14)} ¿Qué propone cambiar o mejorar?</span>
      <div class="admin-sugg-text-box">${escapeHtml(s.what_to_change)}</div>
    </div>

    ${s.admin_notes ? `
      <div class="admin-sugg-note-box">
        <strong>Notas administrativas:</strong>
        <p>${escapeHtml(s.admin_notes)}</p>
      </div>
    ` : ""}

    ${s.rejection_reason ? `
      <div class="admin-sugg-reject-box">
        <strong>Motivo de no viabilidad:</strong>
        <p>${escapeHtml(s.rejection_reason)}</p>
      </div>
    ` : ""}

    <!-- Botones de Acción -->
    <div class="admin-sugg-actions">
      ${s.status !== "scaled_proposal" ? `
        <button type="button" class="btn-promote btn-promote-sugg" data-id="${s.id}">
          ${communityIcon("rocket", 15)}
          <span>Promover a Propuesta Votable</span>
        </button>
      ` : ""}
      <button type="button" class="btn-manage-notes btn-manage-sugg" data-id="${s.id}">
        ${communityIcon("message", 15)}
        <span>Gestionar / Responder</span>
      </button>
    </div>
  `;

  // Asignar eventos a botones
  const promoteBtn = card.querySelector(".btn-promote-sugg");
  if (promoteBtn) {
    promoteBtn.addEventListener("click", () => {
      openPromoteModal(s);
    });
  }

  const manageBtn = card.querySelector(".btn-manage-sugg");
  if (manageBtn) {
    manageBtn.addEventListener("click", () => {
      openManageModal(s);
    });
  }

  return card;
}

function openPromoteModal(s) {
  const modal = document.getElementById("modalPromoteToProposal");
  if (!modal) return;

  document.getElementById("promoteOriginSuggestionId").value = s.id;
  document.getElementById("promoteTitle").value = s.what_to_change.length > 70 
    ? s.what_to_change.substring(0, 67).trim() + "..."
    : s.what_to_change;
  document.getElementById("promoteDescription").value = s.what_to_change;
  document.getElementById("promoteCategory").value = s.category || "academico";
  document.getElementById("promoteViability").value = "carrera";

  modal.removeAttribute("hidden");
  modal.style.display = "flex";
}

function openManageModal(s) {
  const modal = document.getElementById("modalManageSuggestion");
  if (!modal) return;

  document.getElementById("manageSuggestionId").value = s.id;
  document.getElementById("manageReplyGroup").hidden = !s.wants_response;
  document.getElementById("manageReply").value = "";
  document.getElementById("manageStatusSelect").value = s.status || "received";
  document.getElementById("manageAdminNotes").value = s.admin_notes || "";
  document.getElementById("manageRejectionReason").value = s.rejection_reason || "";

  const rejGroup = document.getElementById("manageRejectionGroup");
  if (rejGroup) rejGroup.style.display = (s.status === "not_viable") ? "block" : "none";

  modal.removeAttribute("hidden");
  modal.style.display = "flex";
}

