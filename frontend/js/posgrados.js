let currentPosgradosPage = 1;
const POSGRADOS_LIMIT = 9;
let searchTimeout = null;

function formatProgramType(type) {
  switch (type) {
    case "diploma":
    case "diplomado": return "Diplomado";
    case "master":
    case "maestria": return "Maestría";
    case "specialty":
    case "especialidad": return "Especialidad";
    case "doctorado": return "Doctorado";
    case "curso":
    case "course": return "Curso de Actualización";
    case "curso_corto":
    case "cursos_cortos":
    case "short_course": return "Curso Corto";
    default: return type ? type.charAt(0).toUpperCase() + type.slice(1) : "Posgrado";
  }
}

function formatStatus(status) {
  switch (status) {
    case "open":
    case "abierto":
      return { label: "Inscripciones Abiertas", cls: "abierto" };
    case "coming_soon":
    case "proximo":
      return { label: "Próximo Inicio", cls: "proximo" };
    case "in_progress":
    case "en_curso":
      return { label: "En Curso", cls: "proximo" };
    case "closed":
    case "finalizado":
      return { label: "Concluido", cls: "finalizado" };
    default:
      return { label: status || "Activo", cls: "abierto" };
  }
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString("es-BO", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return dateStr;
  }
}

function createWhatsAppLink(number, title) {
  if (!number) return null;
  const cleanNumber = String(number).replace(/[^\d+]/g, "");
  const text = encodeURIComponent(`Hola, solicito información sobre el programa de posgrado: ${title}`);
  return `https://wa.me/${cleanNumber.replace(/^\+/, "")}?text=${text}`;
}

function renderProgramCard(program) {
  const card = el("article", { class: "posgrado-card" });

  // 1. Imagen de cabecera / Portada
  const imgWrap = el("div", { class: "posgrado-card-img-wrap" });
  const coverImage = program.images && program.images.find((img) => img.imageType === "cover");
  const coverSrc = coverImage?.imageUrl || (coverImage?.filename ? `/api/posgrados/images/${encodeURIComponent(coverImage.filename)}` : "");
  if (coverSrc) {
    const imgEl = el("img", {
      class: "posgrado-card-img",
      src: coverSrc,
      alt: coverImage.caption || coverImage.title || program.title,
      loading: "lazy",
    });
    imgWrap.appendChild(imgEl);
  }

  // Badges sobre la imagen
  const badgesWrap = el("div", { class: "posgrado-card-badges" });
  const typeBadge = el("span", {
    class: "posgrado-badge-type",
    text: formatProgramType(program.programType),
  });
  badgesWrap.appendChild(typeBadge);

  const statusInfo = formatStatus(program.status);
  const statusBadge = el("span", {
    class: `posgrado-badge-status ${statusInfo.cls}`,
    text: statusInfo.label,
  });
  badgesWrap.appendChild(statusBadge);
  imgWrap.appendChild(badgesWrap);
  card.appendChild(imgWrap);

  // 2. Cuerpo de la tarjeta
  const body = el("div", { class: "posgrado-card-body" });

  const detailUrl = `/posgrados/${encodeURIComponent(program.slug || program.id)}`;
  const title = el("h3", { class: "posgrado-card-title" }, [
    el("a", { href: detailUrl, text: program.title }),
  ]);
  body.appendChild(title);

  if (program.description) {
    body.appendChild(el("p", { class: "posgrado-card-desc", text: program.description }));
  }

  // Metadatos destacados
  const metaList = el("div", { class: "posgrado-card-meta-list" });

  if (program.modality) {
    metaList.appendChild(
      el("div", { class: "posgrado-card-meta-item", html: `<span>📍</span> <span>Modalidad: <strong>${program.modality}</strong></span>` })
    );
  }

  if (program.durationText || program.academicHours) {
    const durationLabel = [program.durationText, program.academicHours ? `${program.academicHours} hrs académicas` : ""]
      .filter(Boolean)
      .join(" · ");
    metaList.appendChild(
      el("div", { class: "posgrado-card-meta-item", html: `<span>⏱️</span> <span>Duración: <strong>${durationLabel}</strong></span>` })
    );
  }

  const startDateFormatted = formatDateDisplay(program.startDate);
  if (startDateFormatted) {
    metaList.appendChild(
      el("div", { class: "posgrado-card-meta-item", html: `<span>🗓️</span> <span>Inicio: <strong>${startDateFormatted}</strong></span>` })
    );
  }

  body.appendChild(metaList);

  // Tags / Tecnologías afines
  if (program.technologies && program.technologies.length > 0) {
    const tagsWrap = el("div", { class: "posgrado-card-tags" });
    for (const tech of program.technologies) {
      tagsWrap.appendChild(el("span", { class: "posgrado-tag-chip", text: tech.name }));
    }
    body.appendChild(tagsWrap);
  }

  // 3. Botones de Acción
  const actionsWrap = el("div", { class: "posgrado-card-actions" });

  const waLink = createWhatsAppLink(program.whatsappNumber, program.title);
  if (waLink) {
    actionsWrap.appendChild(
      el("a", {
        class: "btn-whatsapp-action",
        href: waLink,
        target: "_blank",
        rel: "noopener noreferrer",
        html: `<span>💬</span> WhatsApp`,
      })
    );
  }

  if (program.externalRegistrationUrl) {
    actionsWrap.appendChild(
      el("a", {
        class: "btn-preregister-action",
        href: program.externalRegistrationUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        html: `<span>✍️</span> Pre-registro`,
      })
    );
  }

  const detailBtn = el("a", {
    class: "btn-detail-action",
    href: detailUrl,
    text: "Ver información completa →",
  });
  actionsWrap.appendChild(detailBtn);

  body.appendChild(actionsWrap);
  card.appendChild(body);

  return card;
}

async function loadPosgrados(page = 1) {
  currentPosgradosPage = page;
  const container = document.getElementById("posgradosContainer");
  const paginationContainer = document.getElementById("posgradosPagination");
  if (!container) return;

  container.innerHTML = `
    <div class="card empty-state-loading" style="grid-column: 1 / -1; text-align: center; padding: 48px 24px;">
      <span class="spinner-institutional" aria-hidden="true"></span>
      <p class="muted" style="margin-top: 14px; font-weight: 500;">Buscando programas disponibles...</p>
    </div>
  `;

  const search = document.getElementById("posgradoSearch")?.value?.trim() || "";
  const type = document.getElementById("filterType")?.value || "";
  const status = document.getElementById("filterStatus")?.value || "";
  const technology = document.getElementById("filterTech")?.value || "";

  try {
    const data = await api.postgraduate.list({
      search,
      type,
      status,
      technology,
      page,
      limit: POSGRADOS_LIMIT,
    });

    container.innerHTML = "";

    if (!data.items || data.items.length === 0) {
      container.innerHTML = `
        <div class="card empty-state-box" style="grid-column: 1 / -1; text-align: center; padding: 48px 24px;">
          <div class="empty-state-icon-wrap">${typeof getSvgIcon === "function" ? getSvgIcon("academic") : "🎓"}</div>
          <h3 class="empty-state-title">No se encontraron programas</h3>
          <p class="empty-state-desc muted">No hay programas de posgrado registrados que coincidan con los filtros seleccionados.</p>
        </div>
      `;
      if (paginationContainer) paginationContainer.innerHTML = "";
      return;
    }

    for (const program of data.items) {
      container.appendChild(renderProgramCard(program));
    }

    renderPosgradosPagination(data.total, data.page, data.limit);
  } catch (err) {
    container.innerHTML = `
      <div class="card empty-state-box" style="grid-column: 1 / -1; text-align: center; padding: 48px 24px;">
        <div class="empty-state-icon-wrap">${typeof getSvgIcon === "function" ? getSvgIcon("info") : "⚠️"}</div>
        <h3 class="empty-state-title">Error al cargar programas</h3>
        <p class="empty-state-desc muted">${err.message || "No se pudo conectar con el catálogo de posgrados."}</p>
      </div>
    `;
    if (paginationContainer) paginationContainer.innerHTML = "";
  }
}

function renderPosgradosPagination(total, page, limit) {
  const container = document.getElementById("posgradosPagination");
  if (!container) return;
  container.innerHTML = "";

  const totalPages = Math.ceil(total / limit);
  if (totalPages <= 1) return;

  const wrapper = el("div", { class: "pagination-wrapper" });

  const prevBtn = el("button", {
    type: "button",
    class: "btn btn-secondary btn-pagination",
    disabled: page <= 1,
    text: "← Anterior",
    onclick: () => {
      loadPosgrados(page - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
  });
  wrapper.appendChild(prevBtn);

  const info = el("span", {
    class: "pagination-info",
    text: `Página ${page} de ${totalPages} (${total} programas)`,
  });
  wrapper.appendChild(info);

  const nextBtn = el("button", {
    type: "button",
    class: "btn btn-secondary btn-pagination",
    disabled: page >= totalPages,
    text: "Siguiente →",
    onclick: () => {
      loadPosgrados(page + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
  });
  wrapper.appendChild(nextBtn);

  container.appendChild(wrapper);
}

async function initPosgradosPage() {
  await renderTopbar();

  // Cargar tecnologías para el filtro
  const filterTech = document.getElementById("filterTech");
  if (filterTech) {
    try {
      const techs = await api.catalogs.technologies();
      for (const t of techs) {
        filterTech.appendChild(el("option", { value: t.slug, text: t.name }));
      }
    } catch {
      // Ignorar error al cargar catálogo
    }
  }

  // Eventos de filtrado
  const searchInput = document.getElementById("posgradoSearch");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => loadPosgrados(1), 320);
    });
  }

  const selects = ["filterType", "filterStatus", "filterTech"];
  for (const id of selects) {
    const sel = document.getElementById(id);
    if (sel) {
      sel.addEventListener("change", () => loadPosgrados(1));
    }
  }

  loadPosgrados(1);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPosgradosPage);
} else {
  initPosgradosPage();
}
