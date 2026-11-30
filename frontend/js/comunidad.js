// Lógica de cliente para Comunidad Alumni & Voz del Egresado

let currentUser = null;
let currentGraduate = null;
let activeQuestionId = null;
let catalogTechnologies = [];

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Inicializar cabecera con navegación
  await renderTopbar();

  // 2. Cargar usuario actual si existe sesión
  try {
    const meRes = await api.auth.me();
    currentUser = meRes.user;
    if (currentUser) {
      try {
        const profRes = await api.profile.get();
        currentGraduate = profRes.graduate;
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

  // Si es administrador, mostrar la pestaña de gestión
  if (currentUser && currentUser.role === "admin") {
    const adminTabBtn = document.getElementById("tabBtnAdminGestion");
    if (adminTabBtn) adminTabBtn.style.display = "inline-flex";
  }

  // 4. Inicializar selectores de estrellas del pulso
  initStarRatings();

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
      container.innerHTML = `
        <div class="empty-state">
          <p style="font-size: 1.1rem; font-weight: 600; color: #475569; margin-bottom: 6px;">No hay propuestas en esta categoría</p>
          <p style="color: #94a3b8; font-size: 0.9rem;">Las propuestas nacen del buzón tras ser revisadas y reformuladas por la dirección de la carrera.</p>
        </div>
      `;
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

  card.innerHTML = `
    <div class="proposal-vote-box">
      <div class="proposal-vote-count" id="votesCount-${proposal.id}">${proposal.votes_count || 0}</div>
      <div class="proposal-vote-label">Apoyos</div>
      <button type="button" class="btn-vote-weekly ${hasVoted ? 'voted' : ''}" data-id="${proposal.id}" ${hasVoted ? 'disabled' : ''}>
        ${hasVoted ? '✓ Apoyaste' : '▲ Apoyar'}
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
            🏛️ Respuesta oficial de la Dirección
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
      message: "Para apoyar iniciativas debes iniciar sesión con tu cuenta de egresado.",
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
      alert(err.message || "No se pudo registrar tu apoyo.");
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
      container.innerHTML = `
        <div class="empty-state">
          <p style="font-size: 1.1rem; font-weight: 600; color: #475569; margin-bottom: 6px;">No se encontraron consultas</p>
          <p style="color: #94a3b8; font-size: 0.9rem;">Sé el primero en plantear una duda técnica o necesidad de orientación.</p>
        </div>
      `;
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

function renderQuestionCard(req) {
  const card = document.createElement("div");
  card.className = "qa-card";

  const isResolved = Boolean(req.is_resolved);
  const techChips = Array.isArray(req.technologies)
    ? req.technologies.map((t) => `<span class="qa-tech-chip">${escapeHtml(t.name)}</span>`).join("")
    : "";

  const authorPhoto = req.photo_url || "/assets/default-avatar.png";
  const authorName = `${req.first_name || ""} ${req.last_name || ""}`.trim() || "Egresado";

  card.innerHTML = `
    <div class="qa-stats-box">
      <div class="qa-badge-answers ${isResolved ? 'resolved' : ''}">
        <span style="font-size: 1.15rem; line-height: 1;">${req.answers_count || 0}</span>
        <span style="font-size: 0.72rem; text-transform: uppercase;">${isResolved ? '✓ Resuelta' : 'respuestas'}</span>
      </div>
      <div class="qa-views-stat">${req.views_count || 0} vistas</div>
    </div>
    <div class="qa-info">
      <h3 class="qa-title">${escapeHtml(req.title)}</h3>
      <p class="qa-description-preview">${escapeHtml(req.description)}</p>
      <div class="qa-footer-meta">
        <div class="qa-tech-chips">${techChips}</div>
        <div class="qa-author-badge">
          <img src="${escapeHtml(authorPhoto)}" alt="${escapeHtml(authorName)}" onerror="this.src='/assets/default-avatar.png'">
          <span>${escapeHtml(authorName)}</span>
          <span class="author-badges-inline" id="authorBadges-${req.id}"></span>
        </div>
      </div>
    </div>
  `;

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

  try {
    const res = await api.communityHelp.getRequest(requestId);
    const req = res.request;
    const answers = res.answers || [];

    titleEl.textContent = req.title;
    bodyEl.textContent = req.description;

    const authorName = `${req.first_name || ""} ${req.last_name || ""}`.trim() || "Egresado";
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
      answersListEl.innerHTML = `
        <div class="empty-state" style="padding: 24px;">
          <p style="color: #64748b; margin: 0;">Todavía no hay respuestas a esta consulta. ¡Sé el primero en colaborar!</p>
        </div>
      `;
    } else {
      answersListEl.innerHTML = "";
      const isQuestionAuthor = currentGraduate && currentGraduate.id === req.graduate_id;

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

  const authorPhoto = answer.photo_url || "/assets/default-avatar.png";
  const authorName = `${answer.first_name || ""} ${answer.last_name || ""}`.trim() || "Egresado";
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
        <img src="${escapeHtml(authorPhoto)}" alt="${escapeHtml(authorName)}" onerror="this.src='/assets/default-avatar.png'">
        <div>
          <span style="font-weight: 700; color: var(--primary);">${escapeHtml(authorName)}</span>
          <span id="answerAuthorBadges-${answer.id}"></span>
          <div style="font-size: 0.78rem; color: #94a3b8;">${dateFormatted}</div>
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
    await openQuestionThread(requestId);
  } catch (err) {
    alert(err.message || "No se pudo marcar la solución.");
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
      });
    });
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
      container.innerHTML = `
        <div class="empty-state" style="padding: 40px 20px;">
          <div style="font-size: 2.2rem; margin-bottom: 12px;">📊</div>
          <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--primary); margin: 0 0 8px 0;">
            Datos en fase de consolidación
          </h3>
          <p style="color: #64748b; max-width: 520px; margin: 0 auto 16px; line-height: 1.5;">
            Por respeto al principio de k-anonimato, las métricas de inserción y trayectoria laboral requieren al menos 5 perfiles con experiencia laboral registrada (actualmente hay ${data.graduatesWithExperiences || 0} de 5 requeridos).
          </p>
          <a href="/fichapersonal" class="btn btn-primary" style="display: inline-flex;">Registrar mi experiencia en la ficha</a>
        </div>
      `;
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

    // Listado de top roles y tecnologías
    const rolesList = (data.topRoles || [])
      .map((r) => `<li style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f1f5f9;"><span>${escapeHtml(r.role)}</span><strong>${r.count}</strong></li>`)
      .join("") || "<li style=\"color:#94a3b8;\">Sin datos suficientes</li>";

    const techList = (data.topTechnologies || [])
      .map((t) => `<li style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #f1f5f9;"><span>${escapeHtml(t.name)}</span><strong>${t.count}</strong></li>`)
      .join("") || "<li style=\"color:#94a3b8;\">Sin datos suficientes</li>";

    container.innerHTML = `
      <div class="radiography-overview-grid">
        <div class="kpi-card">
          <div class="kpi-card-title">Cobertura de la Muestra</div>
          <div class="kpi-card-number">${data.coveragePercentage}%</div>
          <div class="kpi-card-sub">${data.graduatesWithExperiences} de ${data.totalGraduates} egresados con trayectoria declarada</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card-title">Inserción en Informática / TI</div>
          <div class="kpi-card-number" style="color: #10b981;">${itPercent}%</div>
          <div class="kpi-card-sub">${data.itRelation.software_it} perfiles en desarrollo de software o TI pura</div>
          <div class="metrics-progress-bar">
            <div class="metrics-progress-fill-it" style="width: ${itPercent}%;" title="Software / TI: ${itPercent}%"></div>
            <div class="metrics-progress-fill-rel" style="width: ${relPercent}%;" title="Rol Relacionado: ${relPercent}%"></div>
            <div class="metrics-progress-fill-oth" style="width: ${othPercent}%;" title="Otro rubro: ${othPercent}%"></div>
          </div>
          <div style="display: flex; gap: 12px; margin-top: 8px; font-size: 0.76rem; color: #64748b;">
            <span>■ TI (${itPercent}%)</span>
            <span>■ Relacionado (${relPercent}%)</span>
            <span>■ Otro (${othPercent}%)</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-card-title">Inserción Temprana</div>
          <div class="kpi-card-number" style="color: #3b82f6;">
            ${calcTimePct((jobTimes.before_graduation || 0) + (jobTimes.under_3_months || 0))}%
          </div>
          <div class="kpi-card-sub">Primer empleo antes o dentro de los 3 meses de graduación</div>
        </div>
      </div>

      <!-- Desglose de Tiempo hasta el Primer Empleo -->
      <div style="background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 24px; margin-bottom: 24px;">
        <h4 style="font-size: 1.15rem; font-weight: 700; color: var(--primary); margin: 0 0 16px 0;">
          Tiempo transcurrido hasta el primer empleo
        </h4>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div>
            <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
              <span>Antes de graduarse (experiencia previa):</span>
              <strong>${calcTimePct(jobTimes.before_graduation || 0)}% (${jobTimes.before_graduation || 0})</strong>
            </div>
            <div style="height:8px; background:#f1f5f9; border-radius:4px; overflow:hidden;">
              <div style="width:${calcTimePct(jobTimes.before_graduation || 0)}%; background:#10b981; height:100%;"></div>
            </div>
          </div>
          <div>
            <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
              <span>Menos de 3 meses tras graduarse:</span>
              <strong>${calcTimePct(jobTimes.under_3_months || 0)}% (${jobTimes.under_3_months || 0})</strong>
            </div>
            <div style="height:8px; background:#f1f5f9; border-radius:4px; overflow:hidden;">
              <div style="width:${calcTimePct(jobTimes.under_3_months || 0)}%; background:#3b82f6; height:100%;"></div>
            </div>
          </div>
          <div>
            <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
              <span>De 3 a 6 meses:</span>
              <strong>${calcTimePct(jobTimes['3_to_6_months'] || 0)}% (${jobTimes['3_to_6_months'] || 0})</strong>
            </div>
            <div style="height:8px; background:#f1f5f9; border-radius:4px; overflow:hidden;">
              <div style="width:${calcTimePct(jobTimes['3_to_6_months'] || 0)}%; background:#f59e0b; height:100%;"></div>
            </div>
          </div>
          <div>
            <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:4px;">
              <span>Más de 6 meses:</span>
              <strong>${calcTimePct((jobTimes['6_to_12_months'] || 0) + (jobTimes.over_12_months || 0))}%</strong>
            </div>
            <div style="height:8px; background:#f1f5f9; border-radius:4px; overflow:hidden;">
              <div style="width:${calcTimePct((jobTimes['6_to_12_months'] || 0) + (jobTimes.over_12_months || 0))}%; background:#94a3b8; height:100%;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Top Roles y Habilidades Más Demandadas -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
        <div style="background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 22px;">
          <h4 style="font-size: 1.05rem; font-weight: 700; color: var(--primary); margin: 0 0 12px 0;">
            💼 Cargos más frecuentes declarados
          </h4>
          <ul style="list-style:none; padding:0; margin:0;">
            ${rolesList}
          </ul>
        </div>
        <div style="background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 22px;">
          <h4 style="font-size: 1.05rem; font-weight: 700; color: var(--primary); margin: 0 0 12px 0;">
            🛠️ Tecnologías más utilizadas en el trabajo
          </h4>
          <ul style="list-style:none; padding:0; margin:0;">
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
async function loadCatalogTechnologies() {
  try {
    const res = await api.catalogs.technologies();
    catalogTechnologies = res.technologies || [];

    const container = document.getElementById("newQuestionTechsContainer");
    if (container && catalogTechnologies.length > 0) {
      container.innerHTML = catalogTechnologies
        .map(
          (t) => `
          <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.82rem; background:#f1f5f9; padding:4px 8px; border-radius:6px; cursor:pointer;">
            <input type="checkbox" name="questionTech" value="${t.id}">
            <span>${escapeHtml(t.name)}</span>
          </label>
        `
        )
        .join("");
    }
  } catch {
    catalogTechnologies = [];
  }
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
        message: "Para responder a una consulta debes iniciar sesión con tu cuenta de egresado.",
        buttonText: "Iniciar sesión",
        buttonHref: `/login.html?returnUrl=/comunidad?tab=ayuda&id=${activeQuestionId}`,
      });
      return;
    }

    const contentInput = document.getElementById("replyContent");
    const content = contentInput?.value?.trim();
    if (!content) {
      alert("Debes escribir una respuesta antes de publicar.");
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
      await openQuestionThread(activeQuestionId);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Publicar Respuesta";
      alert(err.message || "Error al publicar la respuesta.");
    }
  });

  // Modal Nueva Consulta
  const modalNewQuestion = document.getElementById("modalNewQuestion");
  document.getElementById("btnOpenNewQuestion")?.addEventListener("click", () => {
    if (!currentUser) {
      showEligibilityModal({
        title: "Iniciar sesión requerido",
        message: "Para publicar una consulta técnica en el foro debes iniciar sesión.",
        buttonText: "Iniciar sesión",
        buttonHref: `/login.html?returnUrl=/comunidad?tab=ayuda`,
      });
      return;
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

    const techCheckboxes = document.querySelectorAll("input[name='questionTech']:checked");
    const technologyIds = Array.from(techCheckboxes).map((cb) => cb.value);

    if (!title) {
      alert("El título de la consulta es obligatorio.");
      return;
    }
    if (!description) {
      alert("Debes detallar la consulta.");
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
      techCheckboxes.forEach((cb) => { cb.checked = false; });

      btn.disabled = false;
      btn.textContent = "Publicar Consulta";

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
        alert(err.message || "Error al publicar la consulta.");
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

      const whatToKeep = document.getElementById("whatToKeep")?.value?.trim();
      const whatToChange = document.getElementById("whatToChange")?.value?.trim();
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
          message: "Para que la dirección de carrera pueda responderte formalmente, debes iniciar sesión con tu cuenta de egresado. Hemos guardado tu texto.",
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

        alert(res.message || "¡Tu aporte ha sido recibido en el buzón con éxito!");

        // Resetear formulario
        suggestionForm.reset();
        document.querySelectorAll(".star-rating-selector input[type='hidden']").forEach((inp) => {
          inp.value = "";
        });
        document.querySelectorAll(".star-rating-selector label").forEach((l) => {
          l.classList.remove("active");
        });

        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar al Buzón";

        await loadCareerPulse();
      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar al Buzón";
        alert(err.message || "No se pudo enviar la sugerencia. Verifica los límites diarios.");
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
      alert("El título de la propuesta es obligatorio.");
      return;
    }
    if (!description) {
      alert("La descripción de la propuesta es obligatoria.");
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

      alert("¡La sugerencia ha sido promovida a propuesta comunitaria abierta a votación exitosamente!");
      closePromoteModal();
      btn.disabled = false;
      btn.textContent = "Publicar Propuesta para Votación";

      await loadAdminSuggestions();
      await loadProposals();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Publicar Propuesta para Votación";
      alert(err.message || "Error al promover la propuesta.");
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

      alert("Sugerencia actualizada correctamente.");
      closeManageModal();
      btn.disabled = false;
      btn.textContent = "Guardar Cambios";

      await loadAdminSuggestions();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Guardar Cambios";
      alert(err.message || "Error al actualizar la sugerencia.");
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
      container.innerHTML = `
        <div class="empty-state">
          <p style="font-size: 1.1rem; font-weight: 600; color: #475569; margin-bottom: 6px;">No hay sugerencias en este estado</p>
          <p style="color: #94a3b8; font-size: 0.9rem;">Las opiniones recibidas desde el buzón aparecerán aquí para su triaje institucional.</p>
        </div>
      `;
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
    scaled_proposal: "✓ Escalada a propuesta",
    not_viable: "Desestimada",
  };
  const statusLabel = statusMap[s.status] || s.status;

  const authorName = s.is_anonymous
    ? "👤 Anónimo (autor no identificado)"
    : `👤 ${s.first_name || ""} ${s.last_name || ""} (${s.user_email || "Registrado"})`.trim();

  card.innerHTML = `
    <div class="admin-sugg-header">
      <div class="admin-sugg-user">
        <span>${escapeHtml(authorName)}</span>
        ${s.wants_response ? `<span style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; font-size:0.78rem; font-weight:700; padding:2px 8px; border-radius:9999px;">📩 Solicita respuesta: ${escapeHtml(s.contact_email || "correo del perfil")}</span>` : ""}
      </div>
      <div class="admin-sugg-badges">
        <span style="font-size:0.82rem; color:#64748b;">${dateFormatted}</span>
        <span class="status-${s.status}">${escapeHtml(statusLabel)}</span>
      </div>
    </div>

    <!-- Puntuaciones del Pulso -->
    <div class="admin-pulse-scores">
      <span><strong>Malla:</strong> ${s.aspect_curriculum ? s.aspect_curriculum + "★" : "-"}</span>
      <span><strong>Docentes:</strong> ${s.aspect_faculty ? s.aspect_faculty + "★" : "-"}</span>
      <span><strong>Prácticas:</strong> ${s.aspect_internships ? s.aspect_internships + "★" : "-"}</span>
      <span><strong>Infraestructura:</strong> ${s.aspect_facilities ? s.aspect_facilities + "★" : "-"}</span>
      <span><strong>Trámites:</strong> ${s.aspect_admin_processes ? s.aspect_admin_processes + "★" : "-"}</span>
      <span style="margin-left:auto; text-transform:uppercase; font-size:0.75rem; font-weight:700; color:#1e293b;">Cat: ${escapeHtml(s.category)}</span>
    </div>

    <!-- Contenido -->
    <div class="admin-sugg-qa-block">
      <span class="label-keep">✓ ¿Qué mantendría de la carrera?</span>
      <div class="admin-sugg-text-box">${escapeHtml(s.what_to_keep)}</div>

      <span class="label-change">💡 ¿Qué propone cambiar o mejorar?</span>
      <div class="admin-sugg-text-box">${escapeHtml(s.what_to_change)}</div>
    </div>

    ${s.admin_notes ? `
      <div style="background:#f1f5f9; border-left:3px solid #64748b; padding:10px 14px; border-radius:0 8px 8px 0; margin-bottom:12px; font-size:0.9rem;">
        <strong>Notas administrativas / Respuesta registrada:</strong>
        <p style="margin:4px 0 0 0; color:#334155;">${escapeHtml(s.admin_notes)}</p>
      </div>
    ` : ""}

    ${s.rejection_reason ? `
      <div style="background:#fef2f2; border-left:3px solid #ef4444; padding:10px 14px; border-radius:0 8px 8px 0; margin-bottom:12px; font-size:0.9rem; color:#991b1b;">
        <strong>Motivo de no viabilidad:</strong>
        <p style="margin:4px 0 0 0;">${escapeHtml(s.rejection_reason)}</p>
      </div>
    ` : ""}

    <!-- Botones de Acción -->
    <div class="admin-sugg-actions">
      ${s.status !== "scaled_proposal" ? `
        <button type="button" class="btn-promote btn-promote-sugg" data-id="${s.id}">
          🚀 Promover a Propuesta Votable
        </button>
      ` : ""}
      <button type="button" class="btn-manage-notes btn-manage-sugg" data-id="${s.id}">
        💬 Gestionar / Responder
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
  document.getElementById("manageStatusSelect").value = s.status || "received";
  document.getElementById("manageAdminNotes").value = s.admin_notes || "";
  document.getElementById("manageRejectionReason").value = s.rejection_reason || "";

  const rejGroup = document.getElementById("manageRejectionGroup");
  if (rejGroup) rejGroup.style.display = (s.status === "not_viable") ? "block" : "none";

  modal.removeAttribute("hidden");
  modal.style.display = "flex";
}

