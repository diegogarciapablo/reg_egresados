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
    case "abierto": return { label: "Inscripciones Abiertas", cls: "abierto" };
    case "coming_soon":
    case "proximo": return { label: "Próximo a Iniciar", cls: "proximo" };
    case "in_progress":
    case "en_curso": return { label: "En Curso", cls: "proximo" };
    case "closed":
    case "finalizado": return { label: "Concluido", cls: "finalizado" };
    default: return { label: status || "Activo", cls: "abierto" };
  }
}

function formatDate(dateStr) {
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
  const text = encodeURIComponent(`Hola, solicito información detallada sobre el programa: ${title}`);
  return `https://wa.me/${cleanNumber.replace(/^\+/, "")}?text=${text}`;
}

function buildDetailView(program, activeUser) {
  const container = document.getElementById("posgradoDetailContainer");
  if (!container) return;
  container.innerHTML = "";

  const layout = el("div", { class: "posgrado-detail-layout" });

  // === COLUMNA PRINCIPAL (IZQUIERDA) ===
  const mainCol = el("div", { class: "posgrado-detail-main" });

  // Banner Portada si existe
  const coverImage = program.images && program.images.find((img) => img.imageType === "cover");
  const coverSrc = coverImage?.imageUrl || (coverImage?.filename ? `/api/posgrados/images/${encodeURIComponent(coverImage.filename)}` : "");
  if (coverSrc) {
    const banner = el("div", { class: "posgrado-detail-hero-banner" }, [
      el("img", {
        src: coverSrc,
        alt: coverImage.caption || coverImage.title || program.title,
      }),
    ]);
    mainCol.appendChild(banner);
  }

  // Título y Badges
  const titleBlock = el("div", { class: "posgrado-detail-title-block" });
  const badgesWrap = el("div", { class: "posgrado-detail-badges" });
  badgesWrap.appendChild(
    el("span", { class: "posgrado-badge-type", text: formatProgramType(program.programType) })
  );
  const statusInfo = formatStatus(program.status);
  badgesWrap.appendChild(
    el("span", { class: `posgrado-badge-status ${statusInfo.cls}`, text: statusInfo.label })
  );
  titleBlock.appendChild(badgesWrap);

  titleBlock.appendChild(el("h1", { class: "posgrado-detail-h1", text: program.title }));
  mainCol.appendChild(titleBlock);

  // 1. Objetivo General
  if (program.objective) {
    const objSection = el("section", { class: "posgrado-detail-section" }, [
      el("h2", { html: `<span>🎯</span> Objetivo del Programa` }),
      el("p", { text: program.objective }),
    ]);
    mainCol.appendChild(objSection);
  }

  // 2. Descripción y Justificación
  if (program.description) {
    const descSection = el("section", { class: "posgrado-detail-section" }, [
      el("h2", { html: `<span>📖</span> Descripción General` }),
      el("p", { text: program.description }),
    ]);
    mainCol.appendChild(descSection);
  }

  // 3. Plan de Estudios / Galería de Módulos
  const moduleImages = (program.images || []).filter((img) => img.imageType === "module");
  if (moduleImages.length > 0) {
    const modulesSection = el("section", { class: "posgrado-detail-section" });
    modulesSection.appendChild(el("h2", { html: `<span>📚</span> Estructura y Módulos de Aprendizaje` }));
    modulesSection.appendChild(
      el("p", { class: "muted", text: "Infografías y contenidos de los módulos que integran el plan formativo:" })
    );

    const modulesGrid = el("div", { class: "posgrado-gallery-grid" });
    for (const modImg of moduleImages) {
      const src = modImg.imageUrl || (modImg.filename ? `/api/posgrados/images/${encodeURIComponent(modImg.filename)}` : "");
      const caption = modImg.title || modImg.caption || modImg.description || "Módulo formativo";
      const card = el("div", { class: "posgrado-gallery-card" }, [
        el("a", {
          href: src,
          target: "_blank",
          rel: "noopener noreferrer",
        }, [
          el("img", {
            src,
            alt: caption,
            loading: "lazy",
          }),
        ]),
        caption ? el("div", { class: "posgrado-gallery-card-caption", text: caption }) : null,
      ].filter(Boolean));
      modulesGrid.appendChild(card);
    }
    modulesSection.appendChild(modulesGrid);
    mainCol.appendChild(modulesSection);
  }

  // 4. Plantel Docente
  const teacherImages = (program.images || []).filter((img) => img.imageType === "teacher");
  if (teacherImages.length > 0) {
    const teachersSection = el("section", { class: "posgrado-detail-section" });
    teachersSection.appendChild(el("h2", { html: `<span>👨‍🏫</span> Plantel Docente y Facilitadores` }));
    teachersSection.appendChild(
      el("p", { class: "muted", text: "Especialistas y académicos de amplia trayectoria profesional a cargo de los módulos:" })
    );

    const teachersGrid = el("div", { class: "posgrado-gallery-grid" });
    for (const teachImg of teacherImages) {
      const src = teachImg.imageUrl || (teachImg.filename ? `/api/posgrados/images/${encodeURIComponent(teachImg.filename)}` : "");
      const caption = teachImg.title || teachImg.caption || teachImg.description || "Docente";
      const card = el("div", { class: "posgrado-gallery-card" }, [
        el("a", {
          href: src,
          target: "_blank",
          rel: "noopener noreferrer",
        }, [
          el("img", {
            src,
            alt: caption,
            loading: "lazy",
          }),
        ]),
        caption ? el("div", { class: "posgrado-gallery-card-caption", text: caption }) : null,
      ].filter(Boolean));
      teachersGrid.appendChild(card);
    }
    teachersSection.appendChild(teachersGrid);
    mainCol.appendChild(teachersSection);
  }

  // 5. Requisitos de Admisión
  if (program.requirements) {
    const reqSection = el("section", { class: "posgrado-detail-section" }, [
      el("h2", { html: `<span>📋</span> Requisitos de Admisión` }),
      el("p", { text: program.requirements, style: "white-space: pre-line;" }),
    ]);
    mainCol.appendChild(reqSection);
  }

  // 6. Afiches y Material Promocional Adicional
  const flyerImages = (program.images || []).filter((img) => img.imageType === "flyer");
  if (flyerImages.length > 0) {
    const flyersSection = el("section", { class: "posgrado-detail-section" });
    flyersSection.appendChild(el("h2", { html: `<span>🖼️</span> Afiches y Material Informativo` }));

    const flyersGrid = el("div", { class: "posgrado-gallery-grid" });
    for (const flyer of flyerImages) {
      const src = flyer.imageUrl || (flyer.filename ? `/api/posgrados/images/${encodeURIComponent(flyer.filename)}` : "");
      const caption = flyer.title || flyer.caption || flyer.description || "Afiche informativo";
      const card = el("div", { class: "posgrado-gallery-card" }, [
        el("a", {
          href: src,
          target: "_blank",
          rel: "noopener noreferrer",
        }, [
          el("img", {
            src,
            alt: caption,
            loading: "lazy",
          }),
        ]),
        caption ? el("div", { class: "posgrado-gallery-card-caption", text: caption }) : null,
      ].filter(Boolean));
      flyersGrid.appendChild(card);
    }
    flyersSection.appendChild(flyersGrid);
    mainCol.appendChild(flyersSection);
  }

  layout.appendChild(mainCol);

  // === COLUMNA LATERAL (STICKY SIDEBAR) ===
  const sidebar = el("aside", { class: "posgrado-detail-sidebar" });
  const stickyWrap = el("div", { class: "posgrado-sidebar-sticky" });

  // Ficha de Resumen
  const summaryCard = el("div", { class: "posgrado-summary-card" });
  summaryCard.appendChild(el("h3", { class: "posgrado-summary-title", text: "Ficha del Programa" }));

  const summaryItems = [
    ["Modalidad", program.modality],
    ["Duración", program.durationText],
    ["Carga Horaria", program.academicHours ? `${program.academicHours} horas académicas` : null],
    ["Créditos", program.credits ? `${program.credits} créditos` : null],
    ["Horarios de Clases", program.scheduleInfo],
    ["Inicio de Clases", formatDate(program.startDate)],
    ["Cierre Inscripciones", formatDate(program.enrollmentDeadline)],
    ["Contacto Directo", program.contactEmail],
  ];

  for (const [label, val] of summaryItems) {
    if (val) {
      summaryCard.appendChild(
        el("div", { class: "posgrado-summary-item" }, [
          el("span", { class: "posgrado-summary-label", text: label }),
          el("span", { class: "posgrado-summary-value", text: val }),
        ])
      );
    }
  }

  // Botones de Acción Destacados
  const ctaWrap = el("div", { class: "posgrado-cta-sidebar" });

  const waLink = createWhatsAppLink(program.whatsappNumber, program.title);
  if (waLink) {
    ctaWrap.appendChild(
      el("a", {
        class: "btn-whatsapp-action btn-sidebar-lg",
        href: waLink,
        target: "_blank",
        rel: "noopener noreferrer",
        html: `<span>💬</span> Consultar por WhatsApp`,
      })
    );
  }

  if (program.externalRegistrationUrl) {
    ctaWrap.appendChild(
      el("a", {
        class: "btn-preregister-action btn-sidebar-lg",
        href: program.externalRegistrationUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        html: `<span>✍️</span> Pre-registro en Línea`,
      })
    );
  }

  if (program.brochurePdfUrl) {
    ctaWrap.appendChild(
      el("a", {
        class: "btn btn-secondary btn-sidebar-lg",
        href: program.brochurePdfUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        style: "display: inline-flex; align-items: center; justify-content: center; gap: 8px;",
        html: `<span>📥</span> Descargar Brochure PDF`,
      })
    );
  }

  summaryCard.appendChild(ctaWrap);
  stickyWrap.appendChild(summaryCard);

  // Chips de Habilidades / Tecnologías vinculadas
  if (program.technologies && program.technologies.length > 0) {
    const techCard = el("div", { class: "card", style: "padding: 18px;" });
    techCard.appendChild(el("h4", { style: "margin: 0 0 10px; font-size: 0.95rem; color: var(--primary);", text: "Áreas y Tecnologías del Programa" }));
    const chipsWrap = el("div", { style: "display: flex; flex-wrap: wrap; gap: 6px;" });
    for (const tech of program.technologies) {
      chipsWrap.appendChild(el("span", { class: "posgrado-tag-chip", text: tech.name }));
    }
    techCard.appendChild(chipsWrap);
    stickyWrap.appendChild(techCard);
  }

  // Si es administrador, botón de acceso directo a gestión
  if (activeUser && activeUser.role === "admin") {
    const adminBox = el("div", { class: "card", style: "padding: 16px; border-left: 4px solid var(--secondary);" }, [
      el("div", { style: "font-weight: 700; font-size: 0.88rem; margin-bottom: 6px;", text: "Herramientas de Administrador" }),
      el("a", {
        href: `/admin.html?entity=posgrados&editId=${encodeURIComponent(program.id)}`,
        class: "btn btn-secondary",
        style: "display: block; text-align: center; font-size: 0.82rem; margin-bottom: 8px;",
        text: "✏️ Editar este Programa",
      }),
      el("button", {
        type: "button",
        class: "btn btn-primary",
        style: "width: 100%; font-size: 0.82rem;",
        text: "📢 Enviar Notificación a Graduados",
        onclick: async () => {
          if (!confirm(`¿Deseas enviar una notificación interna y por correo a todos los graduados sobre el programa "${program.title}"?`)) return;
          try {
            const res = await api.postgraduate.notify(program.id);
            alert(`Notificación enviada exitosamente a ${res.notifiedCount} graduados.`);
          } catch (err) {
            alert(err.message || "Error al enviar la notificación.");
          }
        },
      }),
    ]);
    stickyWrap.appendChild(adminBox);
  }

  sidebar.appendChild(stickyWrap);
  layout.appendChild(sidebar);
  container.appendChild(layout);
}

async function initPosgradoDetalle() {
  const activeUser = await renderTopbar();

  // Extraer slug desde pathname (/posgrados/:slug) o query (?slug=... / ?id=...)
  const params = new URLSearchParams(window.location.search);
  let slugOrId = params.get("slug") || params.get("id");
  if (!slugOrId) {
    const pathMatch = window.location.pathname.match(/\/posgrados\/([^/?#]+)/);
    if (pathMatch && pathMatch[1] && pathMatch[1] !== "posgrado-detalle.html" && pathMatch[1] !== "posgrados.html") {
      slugOrId = decodeURIComponent(pathMatch[1]);
    }
  }

  const container = document.getElementById("posgradoDetailContainer");
  const breadcrumbCurrent = document.getElementById("breadcrumbCurrent");

  if (!slugOrId) {
    container.innerHTML = `
      <div class="card empty-state-box" style="text-align: center; padding: 48px 24px;">
        <div class="empty-state-icon-wrap">${typeof getSvgIcon === "function" ? getSvgIcon("info") : "⚠️"}</div>
        <h3 class="empty-state-title">No se especificó ningún programa</h3>
        <p class="empty-state-desc muted">Por favor selecciona un programa desde el catálogo de posgrados.</p>
        <a href="/posgrados" class="btn btn-primary" style="margin-top: 14px; display: inline-flex; align-items: center; gap: 6px;">
          ← Explorar Catálogo de Posgrados
        </a>
      </div>
    `;
    return;
  }

  try {
    const program = await api.postgraduate.getBySlug(slugOrId);
    if (breadcrumbCurrent) {
      breadcrumbCurrent.textContent = program.title;
    }

    // SEO y metadatos dinámicos
    document.title = `${program.title} | Posgrado Informática UAJMS`;
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement("meta");
      metaDesc.name = "description";
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = program.objective || program.description || `Programa de posgrado ${program.title} en Informática UAJMS.`;

    // Normalizar URL amigable si ingresó por ID
    if (program.slug) {
      const canonicalPath = `/posgrados/${encodeURIComponent(program.slug)}`;
      if (window.location.pathname !== canonicalPath) {
        window.history.replaceState(null, "", canonicalPath);
      }
    }

    buildDetailView(program, activeUser);
  } catch (err) {
    container.innerHTML = `
      <div class="card empty-state-box" style="text-align: center; padding: 48px 24px;">
        <div class="empty-state-icon-wrap">${typeof getSvgIcon === "function" ? getSvgIcon("info") : "⚠️"}</div>
        <h3 class="empty-state-title">Programa no disponible</h3>
        <p class="empty-state-desc muted">${err.message || "El programa solicitado no existe o actualmente no se encuentra publicado."}</p>
        <a href="/posgrados" class="btn btn-primary" style="margin-top: 14px; display: inline-flex; align-items: center; gap: 6px;">
          ← Volver a Posgrados
        </a>
      </div>
    `;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPosgradoDetalle);
} else {
  initPosgradoDetalle();
}
