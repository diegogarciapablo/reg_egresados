let entityDefinitions = [];
let activeDefinition = null;
let editingRow = null;
let dialogMode = "edit"; // "edit" | "create"
let searchTimer = null;
let requestVersion = 0;
let editWizard = null;

const ADMIN_WIZARD_GROUPS = {
  graduates: [
    { id: "identity", shortLabel: "Identidad", label: "Identidad, promoción y estado", optional: false, keys: ["visibility", "is_faculty", "registration_code", "first_name", "last_name", "graduation_year"] },
    { id: "profile", shortLabel: "Contacto", label: "Perfil profesional y contacto", optional: true, keys: ["current_role", "personal_email", "institutional_email", "phone", "professional_summary"] },
    { id: "links", shortLabel: "Enlaces", label: "Redes y portafolio", optional: true, keys: ["linkedin_url", "github_url", "portfolio_url"] },
  ],
  experiences: [
    { id: "role", shortLabel: "Puesto", label: "Categoría, puesto y organización", optional: false, keys: ["category", "position", "organization", "display_order"] },
    { id: "dates", shortLabel: "Fechas", label: "Periodo y descripción", optional: true, keys: ["date_format", "start_date", "end_date", "is_current", "description"] },
  ],
  cover_letters: [
    { id: "sender", shortLabel: "Postulante", label: "Datos del postulante y envío", optional: false, keys: ["full_name", "email", "phone", "city_country", "sending_city", "sending_date"] },
    { id: "target", shortLabel: "Empresa", label: "Empresa, vacante y estado", optional: false, keys: ["company_name", "target_position", "recruiter_name", "recruiter_role", "job_source", "status"] },
    { id: "narrative", shortLabel: "Contenido", label: "Formación y narrativa", optional: true, keys: ["career", "university", "specialty", "relevant_experience", "motivation", "value_proposition"] },
  ],
};

function slugifyClient(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const LABEL_FIXES = {
  "Formacion Academica": "Formación académica",
  "formacion academica": "formación académica",
  "Cartas de presentacion": "Cartas de presentación",
  "carta de presentacion": "carta de presentación",
  "tecnologia": "tecnología",
  "Usuario estandar": "Usuario estándar",
  "Ultimo acceso": "Último acceso",
  "Descripcion": "Descripción",
  "Categoria": "Categoría",
  "Nivel / Categoria": "Nivel / Categoría",
  "Titulo o Programa": "Título o Programa",
  "Titulo o programa": "Título o programa",
  "Institucion": "Institución",
  "Titulo": "Título",
  "Organizacion": "Organización",
  "Codigo": "Código",
  "Telefono": "Teléfono",
  "Ciudad y pais": "Ciudad y país",
  "Ciudad de envio": "Ciudad de envío",
  "Fecha de envio": "Fecha de envío",
  "Motivacion": "Motivación",
  "Leida": "Leída",
  "No leida": "No leída",
  "Publico": "Público",
  "Experiencia academica": "Experiencia académica",
  "Dia/Mes/Año": "Día/Mes/Año",
  "Maestria": "Maestría",
  "notificacion": "notificación",
  "Notificacion": "Notificación",
};

function fixLabel(str) {
  if (!str) return str;
  return LABEL_FIXES[str] || str;
}

function formatCellValue(value, column) {
  if (value === null || value === undefined || value === "") return "-";
  if (column.optionLabels && column.optionLabels[value]) {
    return fixLabel(column.optionLabels[value]);
  }
  if (column.type === "date") return String(value).slice(0, 10);
  if (column.type === "datetime") {
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? String(value) : date.toLocaleString("es-BO");
  }
  if (column.type === "boolean") return value ? "Si" : "No";
  return String(value);
}

function getTableColumnsForActiveEntity() {
  if (!activeDefinition) return [];
  const rawCols = activeDefinition.columns || [];
  const visible = rawCols.filter((c) => !c.hiddenInTable);
  return visible.length > 0 ? visible : rawCols;
}

function renderCellContent(row, column) {
  let value = row[column.key];

  if (activeDefinition && activeDefinition.key === "graduates") {
    if (column.key === "full_name") {
      return row.full_name || [row.first_name, row.last_name].filter(Boolean).join(" ") || "-";
    }
    if (column.key === "account_email") {
      return row.account_email || row.personal_email || "-";
    }
    if (column.key === "registration_code" || column.key === "codigo") {
      if (value) {
        return el("a", {
          href: `/perfil.html?codigo=${encodeURIComponent(value)}&preview=true`,
          target: "_blank",
          rel: "noopener noreferrer",
          class: "certificate-file-link",
          style: "font-weight: 700; color: var(--secondary); text-decoration: underline;",
          text: `${value} ↗`,
          title: "Abrir ficha pública en nueva pestaña",
        });
      }
    }
    if (column.key === "preview_link") {
      value =
        row.preview_link ||
        (row.registration_code
          ? `/perfil.html?codigo=${encodeURIComponent(row.registration_code)}&preview=true`
          : "");
    }
    if (column.key === "visibility") {
      const isPublic = value === "public";
      const isLinkOnly = value === "link_only";
      let label = isPublic ? "🟢 Público" : (isLinkOnly ? "🔗 Solo enlace" : "🔒 Privado");
      let badgeStyle = isPublic
        ? "background: rgba(34, 197, 94, 0.12); color: #15803d; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;"
        : (isLinkOnly
          ? "background: rgba(59, 130, 246, 0.12); color: #1d4ed8; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;"
          : "background: rgba(107, 114, 128, 0.15); color: var(--muted); font-weight: 600; display: inline-flex; align-items: center; gap: 4px;");
      let badgeClass = isPublic ? "badge badge-public" : "badge badge-private";

      return el("span", {
        class: badgeClass,
        style: badgeStyle,
        title: isPublic
          ? "Perfil público: visible en el directorio para cualquier visitante"
          : (isLinkOnly
            ? "Perfil con enlace: accesible únicamente mediante link directo"
            : "Perfil privado: oculto del directorio público"),
        text: label,
      });
    }
    if (column.key === "is_faculty") {
      const isFaculty = Boolean(value);
      const switchBtn = el("button", {
        type: "button",
        class: "admin-status-switch",
        role: "switch",
        "aria-checked": String(isFaculty),
        title: isFaculty ? "Docente activo (clic para desactivar distintivo)" : "No es docente (clic para activar distintivo docente)",
      });
      switchBtn.appendChild(el("span", { class: "admin-switch-thumb" }));
      switchBtn.addEventListener("click", async () => {
        switchBtn.disabled = true;
        try {
          await api.admin.updateEntity("graduates", row.id, { isFaculty: !isFaculty });
          showAlert(document.getElementById("adminAlert"), "Distintivo docente actualizado correctamente.", "success");
          if (typeof showToast === "function") showToast("Estado docente actualizado.", "success");
          await loadEntityRows();
        } catch (err) {
          showAlert(document.getElementById("adminAlert"), err.message || "Error al actualizar distintivo docente.");
        } finally {
          switchBtn.disabled = false;
        }
      });

      const badge = isFaculty
        ? el("span", {
            class: "badge",
            style: "background: rgba(29, 78, 216, 0.12); color: #1D4ED8; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;",
            text: "🎓 Docente",
          })
        : el("span", {
            class: "badge badge-private",
            text: "No",
          });

      return el("div", { style: "display: inline-flex; align-items: center; gap: 8px;" }, [
        switchBtn,
        badge,
      ]);
    }
  }

  if (activeDefinition.key === "users" && column.key === "role") {
    const isAdmin = value === "admin";
    return el("span", {
      class: `badge ${isAdmin ? "badge-public" : "badge-private"}`,
      text: formatCellValue(value, column),
    });
  }
  if (column.type === "file_link" && value && String(value).startsWith("/api/graduates/certificates/")) {
    return el("a", {
      href: String(value),
      target: "_blank",
      rel: "noopener noreferrer",
      class: "certificate-file-link",
      text: "Ver documento",
    });
  }
  if (column.type === "url" && value && /^https?:\/\//i.test(String(value))) {
    return el("a", {
      href: String(value),
      target: "_blank",
      rel: "noopener noreferrer",
      class: "certificate-file-link",
      text: "Abrir enlace ↗",
    });
  }
  if (
    value &&
    (column.type === "link" ||
      column.key === "link" ||
      column.key === "enlace" ||
      column.key === "preview_link" ||
      (typeof value === "string" && (value.startsWith("/perfil") || value.startsWith("/dashboard") || value.startsWith("http"))))
  ) {
    const rawUrl = String(value);
    const safeHref = typeof normalizeInternalUrl === "function" ? normalizeInternalUrl(rawUrl) : rawUrl;
    const defaultLabel = column.key === "preview_link" ? "Revisar Ficha" : (rawUrl.length > 32 ? rawUrl.slice(0, 30) + "… ↗" : `${rawUrl} ↗`);
    const linkContent = column.key === "preview_link" && typeof getSvgIcon === "function"
      ? `${getSvgIcon("eye")} ${column.linkText || defaultLabel}`
      : (column.linkText || defaultLabel);
    return el("a", {
      href: safeHref,
      target: "_blank",
      rel: "noopener noreferrer",
      class: "certificate-file-link",
      style: "font-weight: 600; color: var(--secondary); text-decoration: underline; display: inline-flex; align-items: center; gap: 4px;",
      html: linkContent,
      title: `Abrir ${safeHref}`,
    });
  }
  return formatCellValue(value, column);
}

function entityFromUrl() {
  return new URLSearchParams(window.location.search).get("entity");
}

function renderEntityTabs() {
  const tabsContainer = document.getElementById("entityTabs");
  const selectMobile = document.getElementById("entitySelectMobile");
  if (tabsContainer) tabsContainer.replaceChildren();
  if (selectMobile) selectMobile.replaceChildren();

  for (const def of entityDefinitions) {
    const isSelected = activeDefinition && activeDefinition.key === def.key;
    const labelText = fixLabel(def.label);
    if (tabsContainer) {
      const chip = el("button", {
        type: "button",
        class: `chip ${isSelected ? "selected" : ""}`,
        text: labelText,
      });
      chip.addEventListener("click", () => {
        clearAlert(document.getElementById("adminAlert"));
        selectEntity(def.key);
      });
      tabsContainer.appendChild(chip);
    }

    if (selectMobile) {
      const opt = el("option", {
        value: def.key,
        text: labelText,
        selected: isSelected,
      });
      selectMobile.appendChild(opt);
    }
  }

  if (selectMobile && !selectMobile._hasListener) {
    selectMobile._hasListener = true;
    selectMobile.addEventListener("change", (e) => {
      clearAlert(document.getElementById("adminAlert"));
      selectEntity(e.target.value);
    });
  }
}

function selectEntity(entity) {
  const studio = document.getElementById("bannerStudioSection");
  const certificateStudio = document.getElementById("certificateStudioSection");
  const assistantStudio = document.getElementById("assistantStudioSection");
  const frame = studio?.querySelector("iframe");
  if (activeDefinition?.key === "banners" && entity !== "banners" && frame) {
    if (frame.contentWindow?.studioCanLeave && !frame.contentWindow.studioCanLeave()) {
      renderEntityTabs();
      return;
    }
    studio.replaceChildren();
  }
  const definition = entityDefinitions.find((item) => item.key === entity);
  activeDefinition = definition || entityDefinitions[0];
  if (!activeDefinition) return;

  const url = new URL(window.location.href);
  url.searchParams.set("entity", activeDefinition.key);
  window.history.replaceState({}, "", url);
  window.dispatchEvent(new Event("alumni:screen-change"));
  document.getElementById("entityTitle").textContent = `Sección actual: ${fixLabel(activeDefinition.label)}`;
  document.getElementById("tableTitle").textContent = fixLabel(activeDefinition.label);
  document.getElementById("entitySearch").value = "";

  const isStudio = activeDefinition.key === "banners";
  const isCertificateStudio = activeDefinition.key === "certificate-studio";
  const isAssistantStudio = activeDefinition.key === "assistant-studio";
  document.querySelector(".admin-table-card").hidden = isStudio || isCertificateStudio || isAssistantStudio;
  document.querySelector(".admin-page").classList.toggle("admin-page--studio", isStudio || isCertificateStudio || isAssistantStudio);
  studio.hidden = !isStudio;
  certificateStudio.hidden = !isCertificateStudio;
  assistantStudio.hidden = !isAssistantStudio;
  if (isAssistantStudio) {
    clearTimeout(searchTimer);
    requestVersion += 1;
    renderEntityTabs();
    if (activeDefinition.readOnly) {
      import("/js/assistant-studio-readonly.js").then(({ mountAssistantStudioReadOnly }) => mountAssistantStudioReadOnly(assistantStudio, api.assistant))
        .catch(() => { assistantStudio.textContent = "No se pudo abrir la vista de consulta de Assistant Studio."; });
    } else {
      import("/js/assistant-studio.js").then(({ mountAssistantStudio }) => mountAssistantStudio(assistantStudio, api.assistant))
        .catch(() => { assistantStudio.textContent = "No se pudo abrir Assistant Studio."; });
    }
    return;
  }
  if (isCertificateStudio) {
    clearTimeout(searchTimer);
    requestVersion += 1;
    renderEntityTabs();
    import("/certificate-studio/studio.js")
      .then(({ mountStudio }) => mountStudio(certificateStudio))
      .catch(() => {
        certificateStudio.textContent = "No se pudo abrir Certificate Studio.";
      });
    return;
  }
  if (isStudio) {
    clearTimeout(searchTimer);
    if (!studio.querySelector("iframe")) {
      const iframe = document.createElement("iframe");
      const draft = new URLSearchParams(location.search).get("draft");
      iframe.src = "/banner-studio/studio.html?v=20261201_fase4" +
        (/^farol-ai-[a-f0-9-]{36}$/.test(draft ?? "") ? "&draft=" + encodeURIComponent(draft) : "");
      iframe.title = "Banner Studio — Gestión de publicaciones";
      iframe.className = "banner-studio-frame";
      iframe.scrolling = "no";
      iframe.allowFullscreen = true;

      const syncFrameHeight = () => {
        try {
          const doc = iframe.contentDocument;
          if (!doc?.body) return;
          const isFullscreen = Boolean(doc.querySelector(".visual-editor-card.is-fullscreen"));
          // El alto de la raíz cambia con el iframe y no refleja el alto del contenido.
          const frameBorder = iframe.offsetHeight - iframe.clientHeight;
          const contentHeight = Math.ceil(doc.body.getBoundingClientRect().height) + frameBorder;
          const targetHeight = isFullscreen ? window.innerHeight - 104 : contentHeight;
          const height = `${Math.max(640, targetHeight)}px`;
          if (iframe.style.height !== height) iframe.style.height = height;
        } catch {
          // Ignorar si el documento aún está cargando
        }
      };

      iframe.addEventListener("load", () => {
        syncFrameHeight();
        try {
          const doc = iframe.contentDocument;
          if (!doc) return;
          if (typeof ResizeObserver !== "undefined" && doc.body) {
            const ro = new ResizeObserver(syncFrameHeight);
            ro.observe(doc.body);
          }
          if (typeof MutationObserver !== "undefined" && doc.body) {
            const mo = new MutationObserver(syncFrameHeight);
            mo.observe(doc.body, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ["hidden", "class", "style"],
            });
          }
          iframe.contentWindow?.addEventListener("resize", syncFrameHeight);
        } catch {
          // Ignorar errores de observadores
        }
      });

      window.addEventListener("resize", syncFrameHeight);
      studio.append(iframe);
    }
    renderEntityTabs();
    return;
  }
  const createBtn = document.getElementById("createEntityBtn");
  if (activeDefinition.creatable) {
    createBtn.hidden = false;
    createBtn.style.display = "inline-flex";
    createBtn.textContent = `+ Agregar ${activeDefinition.singularLabel || "registro"}`;
  } else {
    createBtn.hidden = true;
    createBtn.style.display = "none";
  }

  renderEntityTabs();
  const scrollContainer = document.querySelector(".admin-table-scroll");
  if (scrollContainer) scrollContainer.scrollLeft = 0;
  loadEntityRows();
}

function updateAdminScrollHint() {
  const scrollContainer = document.querySelector(".admin-table-scroll");
  const hint = document.querySelector(".admin-scroll-hint");
  if (!scrollContainer || !hint) return;
  const hasOverflow = scrollContainer.scrollWidth > scrollContainer.clientWidth + 2;
  hint.classList.toggle("is-visible", hasOverflow);
  hint.setAttribute("aria-hidden", hasOverflow ? "false" : "true");
}

function renderTable(rows) {
  const head = document.getElementById("entityTableHead");
  const body = document.getElementById("entityTableBody");
  const emptyState = document.getElementById("emptyState");
  const tableEl = document.querySelector(".admin-table");
  if (tableEl && activeDefinition) {
    tableEl.setAttribute("data-entity", activeDefinition.key);
  }
  head.replaceChildren();
  body.replaceChildren();

  const tableColumns = getTableColumnsForActiveEntity();

  for (const column of tableColumns) {
    head.appendChild(
      el("th", {
        scope: "col",
        "data-col": column.key,
        "data-type": column.type || "text",
        text: fixLabel(column.label),
      })
    );
  }
  head.appendChild(
    el("th", {
      scope: "col",
      class: "admin-actions-heading",
      "data-col": "actions",
      text: "Estado / Acciones",
    })
  );

  emptyState.hidden = rows.length > 0;
  emptyState.textContent = rows.length ? "" : "No se encontraron registros.";

  for (const row of rows) {
    const tableRow = el("tr", { class: row.is_active ? "" : "admin-inactive-row" });
    for (const column of tableColumns) {
      const cellContent = renderCellContent(row, column);
      tableRow.appendChild(el("td", { "data-col": column.key, "data-type": column.type || "text" }, [cellContent]));
    }

    const actionCell = el("td", { class: "admin-actions-cell", "data-col": "actions" });
    const actions = el("div", { class: "admin-row-actions" });

    if (activeDefinition.readOnly) {
      // Entidades de solo lectura (auditoria, notificaciones): sin switch ni edicion
      actions.appendChild(
        el("span", {
          class: "badge badge-public",
          style: "font-size:0.8rem;",
          text: activeDefinition.key === "audit_logs" ? "Auditado" : "Solo lectura",
        }),
      );
      actionCell.appendChild(actions);
      tableRow.appendChild(actionCell);
      body.appendChild(tableRow);
      continue;
    }

    const switchButton = el("button", {
      type: "button",
      class: "admin-status-switch",
      role: "switch",
      "aria-checked": String(Boolean(row.is_active)),
      "aria-label": `${row.is_active ? "Deshabilitar" : "Habilitar"} registro de ${activeDefinition.label}`,
      title: row.is_active ? "Activo (clic para desactivar)" : "Inactivo (clic para activar)",
    });
    switchButton.appendChild(el("span", { class: "admin-switch-thumb" }));
    switchButton.addEventListener("click", () => toggleEntityRow(row, switchButton));

    actions.appendChild(switchButton);

    if (activeDefinition.key === "users") {
      const isAdmin = row.role === "admin";
      const roleButton = el("button", {
        type: "button",
        class: "btn btn-secondary admin-edit-button",
        text: isAdmin ? "Pasar a estándar" : "Hacer admin",
        title: isAdmin
          ? "Cambiar rol a usuario estándar"
          : "Asignar como administrador",
      });
      roleButton.addEventListener("click", () => toggleUserRole(row, roleButton));
      actions.appendChild(roleButton);
    }

    const editButton = el("button", {
      type: "button",
      class: "btn btn-secondary admin-edit-button",
      text: "Editar",
    });
    editButton.addEventListener("click", () => openEditDialog(row));
    actions.appendChild(editButton);

    actionCell.appendChild(actions);
    tableRow.appendChild(actionCell);
    body.appendChild(tableRow);
  }

  updateAdminScrollHint();
  requestAnimationFrame(() => updateAdminScrollHint());
}

async function loadEntityRows() {
  if (!activeDefinition || activeDefinition.key === "banners") return;
  if (activeDefinition.key === "posgrados") {
    await loadPosgradosAdminRows(document.getElementById("entitySearch").value);
    return;
  }
  const version = ++requestVersion;
  const search = document.getElementById("entitySearch").value;
  const body = document.getElementById("entityTableBody");
  body.replaceChildren(el("tr", {}, [el("td", { colspan: String(activeDefinition.columns.length + 1), class: "muted", text: "Cargando..." })]));

  try {
    const rows = await api.admin.listEntity(activeDefinition.key, search);
    if (version !== requestVersion) return;
    renderTable(rows);
  } catch (error) {
    if (version !== requestVersion) return;
    body.replaceChildren();
    showAlert(document.getElementById("adminAlert"), error.message || "No se pudieron cargar los registros.");
  }
}

async function toggleEntityRow(row, button) {
  const nextActive = button.getAttribute("aria-checked") !== "true";
  button.disabled = true;
  clearAlert(document.getElementById("adminAlert"));
  try {
    await api.admin.setEntityActive(activeDefinition.key, row.id, nextActive);
    const msg = nextActive ? "Registro habilitado." : "Registro deshabilitado.";
    showAlert(document.getElementById("adminAlert"), msg, "success");
    if (typeof showToast === "function") showToast(msg, "success");
    await loadEntityRows();
  } catch (error) {
    const errMsg = error.message || "No se pudo cambiar el estado.";
    showAlert(document.getElementById("adminAlert"), errMsg);
    if (typeof showToast === "function") showToast(errMsg, "error");
  } finally {
    button.disabled = false;
  }
}

async function toggleUserRole(row, button) {
  const nextRole = row.role === "admin" ? "graduate" : "admin";
  button.disabled = true;
  clearAlert(document.getElementById("adminAlert"));
  try {
    await api.admin.updateEntity("users", row.id, { role: nextRole });
    const msg =
      nextRole === "admin"
        ? `Se asignó el rol de Administrador a ${row.email}.`
        : `${row.email} ahora tiene rol de Usuario estándar.`;
    showAlert(document.getElementById("adminAlert"), msg, "success");
    if (typeof showToast === "function") showToast(msg, "success");
    await loadEntityRows();
  } catch (error) {
    const errMsg = error.message || "No se pudo cambiar el rol del usuario.";
    showAlert(document.getElementById("adminAlert"), errMsg);
    if (typeof showToast === "function") showToast(errMsg, "error");
  } finally {
    button.disabled = false;
  }
}

function createEditControl(field, value) {
  if (field.key === "graduation_year") {
    const select = el("select", { id: `edit-${field.key}`, name: field.key });
    const currentYear = Math.max(new Date().getFullYear(), 2026);
    for (let year = currentYear; year >= 1980; year -= 1) {
      select.appendChild(el("option", { value: String(year), text: String(year) }));
    }
    if (value) select.value = String(value);
    select.required = Boolean(field.required);
    return select;
  }

  const control = field.type === "boolean"
    ? el("input", { id: `edit-${field.key}`, name: field.key, type: "checkbox" })
    : field.type === "textarea"
      ? el("textarea", { id: `edit-${field.key}`, name: field.key, rows: "3" })
    : field.type === "select"
      ? el("select", { id: `edit-${field.key}`, name: field.key })
      : el("input", { id: `edit-${field.key}`, name: field.key, type: field.type === "number" ? "number" : field.type, ...(field.maxLength ? { maxlength: String(field.maxLength) } : {}) });

  if (field.type === "select") {
    if (field.nullable) control.appendChild(el("option", { value: "", text: "-" }));
    for (const option of field.options || []) {
      const label = (field.optionLabels && field.optionLabels[option]) || option;
      control.appendChild(el("option", { value: option, text: label }));
    }
  }

  if (field.type === "boolean") control.checked = Boolean(value);
  else control.value = field.type === "date" && value ? String(value).slice(0, 10) : (value ?? "");
  control.required = Boolean(field.required);
  return control;
}

function renderEntityDialogFields(fields, rowData = null) {
  const formFields = document.getElementById("editFields");
  const wizardShell = document.getElementById("editWizardShell");
  const wizardNavBtns = document.getElementById("editWizardNavBtns");
  const prevBtn = document.getElementById("editPrevBtn");
  const nextBtn = document.getElementById("editNextBtn");
  const navContainer = document.getElementById("editStepperNav");
  const progressContainer = document.getElementById("editWizardProgress");

  formFields.replaceChildren();
  editWizard = null;

  const groups = activeDefinition ? ADMIN_WIZARD_GROUPS[activeDefinition.key] : null;
  if (!groups || typeof window.createWizardStepper !== "function") {
    if (wizardShell) wizardShell.hidden = true;
    if (wizardNavBtns) wizardNavBtns.hidden = true;
    formFields.classList.remove("is-wizard-mode");

    for (const field of fields) {
      const value = rowData ? rowData[field.key] : "";
      const control = createEditControl(field, value);
      const label = el("label", { class: "admin-form-field", for: control.id }, [
        el("span", { text: field.label }),
        control,
      ]);
      formFields.appendChild(label);
    }
    return;
  }

  if (wizardShell) wizardShell.hidden = false;
  if (wizardNavBtns) wizardNavBtns.hidden = false;
  formFields.classList.add("is-wizard-mode");

  // Clonar botones para evitar listeners acumulados entre aperturas
  const freshPrev = prevBtn.cloneNode(true);
  const freshNext = nextBtn.cloneNode(true);
  prevBtn.replaceWith(freshPrev);
  nextBtn.replaceWith(freshNext);

  const usedKeys = new Set();
  const stepPanels = [];
  const stepDefs = groups.map((g, idx) => {
    const panel = el("div", {
      class: `wizard-step-panel admin-form-fields ${idx === 0 ? "is-active" : ""}`,
      "data-wizard-step": String(idx),
      hidden: idx !== 0,
    });
    for (const key of g.keys) {
      const field = fields.find((f) => f.key === key);
      if (!field) continue;
      usedKeys.add(key);
      const value = rowData ? rowData[field.key] : "";
      const control = createEditControl(field, value);
      panel.appendChild(
        el("label", { class: "admin-form-field", for: control.id }, [
          el("span", { text: field.label }),
          control,
        ])
      );
    }
    formFields.appendChild(panel);
    stepPanels.push(panel);
    return { id: g.id, shortLabel: g.shortLabel, label: g.label, optional: Boolean(g.optional) };
  });

  // Campos extra no listados explícitamente se añaden al último paso
  const extraFields = fields.filter((f) => !usedKeys.has(f.key));
  if (extraFields.length && stepPanels.length) {
    const lastPanel = stepPanels[stepPanels.length - 1];
    for (const field of extraFields) {
      const value = rowData ? rowData[field.key] : "";
      const control = createEditControl(field, value);
      lastPanel.appendChild(
        el("label", { class: "admin-form-field", for: control.id }, [
          el("span", { text: field.label }),
          control,
        ])
      );
    }
  }

  editWizard = window.createWizardStepper({
    navContainer,
    progressContainer,
    panels: stepPanels,
    steps: stepDefs,
    prevBtn: freshPrev,
    nextBtn: freshNext,
    allowFreeNavigation: true,
    compact: true,
    hideDirtyPill: true,
    scrollEnabled: false,
    onStepChange: () => syncEntityWizardProgress(),
  });

  function syncEntityWizardProgress() {
    if (!editWizard) return;
    let readyCount = 0;
    stepPanels.forEach((panel, idx) => {
      const inputs = [...panel.querySelectorAll("input, select, textarea")];
      const missingReq = inputs.some((inp) => inp.required && !String(inp.value || "").trim());
      const hasValue = inputs.some((inp) => (inp.type === "checkbox" ? inp.checked : String(inp.value || "").trim() !== ""));
      const completed = !missingReq && (hasValue || !stepDefs[idx].optional);
      if (completed) readyCount += 1;
      editWizard.setStepState(idx, {
        completed,
        invalid: missingReq,
        statusText: missingReq ? "Obligatorio" : (completed ? "Listo" : "Opcional"),
      });
    });
    editWizard.updateProgress({
      completedCount: readyCount,
      totalDataSteps: stepPanels.length,
      completionText: `${readyCount} de ${stepPanels.length} etapas listas`,
      statusText: "Navegación libre",
      statusClass: "is-neutral",
    });
  }

  formFields.addEventListener("input", syncEntityWizardProgress);
  formFields.addEventListener("change", syncEntityWizardProgress);
  syncEntityWizardProgress();
}

function openCreateDialog() {
  if (!activeDefinition || !activeDefinition.creatable) return;
  if (activeDefinition.key === "posgrados") {
    openPosgradoFormModal(null);
    return;
  }
  dialogMode = "create";
  editingRow = null;
  document.getElementById("editDialogTitle").textContent = `Agregar ${activeDefinition.singularLabel || activeDefinition.label.toLowerCase()}`;
  document.getElementById("saveEdit").textContent = "Crear registro";

  renderEntityDialogFields(activeDefinition.fields, null);

  const nameInput = document.getElementById("edit-name");
  const slugInput = document.getElementById("edit-slug");
  if (nameInput && slugInput) {
    let manualSlug = false;
    slugInput.addEventListener("input", () => {
      manualSlug = slugInput.value.trim().length > 0;
    });
    nameInput.addEventListener("input", () => {
      if (!manualSlug) {
        slugInput.value = slugifyClient(nameInput.value);
      }
    });
  }

  document.getElementById("editDialog").hidden = false;
  document.getElementById("editFields").querySelector("input, select, textarea")?.focus();
}

function openEditDialog(row) {
  dialogMode = "edit";
  editingRow = row;
  document.getElementById("editDialogTitle").textContent = `Editar ${activeDefinition.singularLabel || activeDefinition.label.toLowerCase()}`;
  document.getElementById("saveEdit").textContent = "Guardar cambios";

  renderEntityDialogFields(activeDefinition.fields, row);

  document.getElementById("editDialog").hidden = false;
  document.getElementById("editFields").querySelector("input, select, textarea")?.focus();
}

function closeEditDialog() {
  document.getElementById("editDialog").hidden = true;
  editingRow = null;
  editWizard = null;
}

/* ==========================================================================
   GESTIÓN DE PROGRAMAS DE POSGRADOS E INVESTIGACIÓN (PANEL ADMIN)
   ========================================================================== */

async function loadPosgradosAdminRows(search = "") {
  const head = document.getElementById("entityTableHead");
  const body = document.getElementById("entityTableBody");
  const emptyState = document.getElementById("emptyState");

  head.replaceChildren();
  body.replaceChildren();

  const columns = [
    { key: "title", label: "Programa / Slug" },
    { key: "programType", label: "Tipo" },
    { key: "modality", label: "Modalidad" },
    { key: "status", label: "Estado" },
    { key: "startDate", label: "Fecha de Inicio" },
    { key: "externalRegistrationUrl", label: "Pre-registro Ext." },
    { key: "notificationSentAt", label: "Notificado" },
  ];

  for (const col of columns) {
    head.appendChild(el("th", { scope: "col", text: col.label }));
  }
  head.appendChild(el("th", { scope: "col", class: "admin-actions-heading", text: "Estado / Acciones" }));

  try {
    const res = await api.postgraduate.list({ search, includeInactive: true, limit: 100 });
    const items = res?.items || [];

    emptyState.hidden = items.length > 0;
    emptyState.textContent = items.length ? "" : "No se encontraron programas de posgrado.";

    for (const prog of items) {
      const tr = el("tr", { class: prog.isActive ? "" : "admin-inactive-row" });

      // Título y link al slug
      const titleTd = el("td", {}, [
        el("div", { style: "font-weight: 700; color: var(--primary);" }, [
          el("a", {
            href: `/posgrados/${encodeURIComponent(prog.slug || prog.id)}`,
            target: "_blank",
            rel: "noopener noreferrer",
            text: prog.title,
            style: "text-decoration: underline; color: inherit;",
            title: "Ver en vivo",
          }),
        ]),
        el("div", { class: "muted", style: "font-size: 0.75rem;", text: `/posgrados/${prog.slug}` }),
      ]);
      tr.appendChild(titleTd);

      // Tipo de programa
      const formatTypeBadge = (t) => {
        if (!t) return "Diplomado";
        const map = {
          diploma: "Diplomado",
          diplomado: "Diplomado",
          master: "Maestría",
          maestria: "Maestría",
          specialty: "Especialidad",
          especialidad: "Especialidad",
          curso_corto: "Curso Corto",
          cursos_cortos: "Curso Corto",
          short_course: "Curso Corto",
          course: "Curso de Actualización",
          curso: "Curso de Actualización",
        };
        return map[t] || t;
      };
      tr.appendChild(el("td", {}, [
        el("span", { class: "badge badge-public", text: formatTypeBadge(prog.programType) })
      ]));

      // Modalidad
      tr.appendChild(el("td", { text: prog.modality || "Virtual" }));

      // Estado
      const statusLabel = prog.status === "abierto" || prog.status === "open" ? "Abierto" :
                          prog.status === "proximo" || prog.status === "coming_soon" ? "Próximo" :
                          prog.status === "en_curso" || prog.status === "in_progress" ? "En Curso" : "Concluido";
      tr.appendChild(el("td", {}, [
        el("span", { class: `badge ${prog.status === "abierto" || prog.status === "open" ? "badge-public" : "badge-private"}`, text: statusLabel })
      ]));

      // Fecha de inicio
      tr.appendChild(el("td", { text: prog.startDate ? String(prog.startDate).slice(0, 10) : "Por definir" }));

      // Pre-registro externo
      if (prog.externalRegistrationUrl) {
        tr.appendChild(el("td", {}, [
          el("a", {
            href: prog.externalRegistrationUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            class: "certificate-file-link",
            text: "Ver enlace ↗",
          }),
        ]));
      } else {
        tr.appendChild(el("td", { class: "muted", text: "No asignado" }));
      }

      // Notificado a egresados
      tr.appendChild(el("td", {
        class: prog.notificationSentAt ? "" : "muted",
        style: "font-size: 0.82rem;",
        text: prog.notificationSentAt ? new Date(prog.notificationSentAt).toLocaleDateString() : "Pendiente",
      }));

      // Acciones
      const actionCell = el("td", { class: "admin-actions-cell" });
      const actions = el("div", { class: "admin-row-actions", style: "flex-wrap: wrap; gap: 6px;" });

      // Switch activo
      const switchBtn = el("button", {
        type: "button",
        class: "admin-status-switch",
        role: "switch",
        "aria-checked": String(Boolean(prog.isActive)),
        title: prog.isActive ? "Activo (clic para ocultar)" : "Inactivo (clic para publicar)",
      });
      switchBtn.appendChild(el("span", { class: "admin-switch-thumb" }));
      switchBtn.addEventListener("click", async () => {
        switchBtn.disabled = true;
        try {
          await api.postgraduate.update(prog.id, { isActive: !prog.isActive });
          showAlert(document.getElementById("adminAlert"), "Estado actualizado.", "success");
          if (typeof showToast === "function") showToast("Estado del programa actualizado.", "success");
          await loadEntityRows();
        } catch (err) {
          showAlert(document.getElementById("adminAlert"), err.message || "Error al actualizar estado.");
        } finally {
          switchBtn.disabled = false;
        }
      });
      actions.appendChild(switchBtn);

      // Botón Editar
      const editBtn = el("button", {
        type: "button",
        class: "btn btn-secondary admin-edit-button",
        text: "Editar",
        onclick: () => openPosgradoFormModal(prog),
      });
      actions.appendChild(editBtn);

      // Botón Imágenes
      const imgCount = (prog.images && prog.images.length) || 0;
      const imagesBtn = el("button", {
        type: "button",
        class: "btn btn-secondary admin-edit-button",
        style: imgCount > 0
          ? "background: rgba(122, 31, 43, 0.08); color: var(--secondary); font-weight: 600; border-color: rgba(122, 31, 43, 0.3);"
          : "color: var(--muted); border-style: dashed;",
        text: `🖼️ Imágenes (${imgCount})`,
        title: "Subir o gestionar imágenes (Portada, módulos, docentes, afiches)",
        onclick: () => openPosgradoImagesModal(prog),
      });
      actions.appendChild(imagesBtn);

      // Botón Notificar Masivamente a Graduados
      const notifyBtn = el("button", {
        type: "button",
        class: "btn btn-primary admin-edit-button",
        style: "background: var(--primary); color: #fff;",
        text: "📢 Notificar",
        title: "Enviar notificación interna y correo a todos los graduados",
        onclick: async () => {
          if (!confirm(`¿Deseas enviar una notificación interna y por correo a todos los graduados sobre el programa "${prog.title}"?`)) return;
          notifyBtn.disabled = true;
          try {
            const result = await api.postgraduate.notify(prog.id);
            const msg = `Se notificó exitosamente a ${result.notifiedCount} egresados registrados.`;
            showAlert(document.getElementById("adminAlert"), msg, "success");
            if (typeof showToast === "function") showToast(msg, "success");
            await loadEntityRows();
          } catch (err) {
            showAlert(document.getElementById("adminAlert"), err.message || "Error al notificar a graduados.");
          } finally {
            notifyBtn.disabled = false;
          }
        },
      });
      actions.appendChild(notifyBtn);

      actionCell.appendChild(actions);
      tr.appendChild(actionCell);
      body.appendChild(tr);
    }
  } catch (err) {
    showAlert(document.getElementById("adminAlert"), err.message || "No se pudieron cargar los programas de posgrado.");
  }

  updateAdminScrollHint();
}

async function openPosgradoFormModal(program = null) {
  const existing = document.getElementById("posgradoModal");
  if (existing) existing.remove();

  const isEdit = Boolean(program && program.id);
  let currentProg = program;
  if (isEdit) {
    try {
      currentProg = await api.postgraduate.getBySlug(program.id || program.slug);
    } catch {}
  }

  let allTechs = [];
  try {
    allTechs = (await api.catalogs.technologies()) || [];
  } catch {}

  const currentTechIds = new Set((currentProg?.technologies || []).map((t) => t.id));

  const modal = el("div", { id: "posgradoModal", class: "admin-dialog" });
  const panel = el("section", {
    class: "admin-dialog-panel",
    style: "width: min(100%, 860px); max-height: min(94vh, 920px);",
    role: "dialog",
    "aria-modal": "true",
  });

  const heading = el("div", { class: "flex-between admin-dialog-heading" }, [
    el("h2", { text: isEdit ? `Editar Programa de Posgrado: ${currentProg.title}` : "Agregar Programa de Posgrado" }),
    el("button", {
      class: "admin-icon-button",
      type: "button",
      text: "✕",
      onclick: () => modal.remove(),
    }),
  ]);
  panel.appendChild(heading);

  const form = el("form", { id: "posgradoForm", novalidate: true });
  const pgWizardShell = el("div", { class: "wizard-shell wizard-shell--modal", id: "posgradoWizardShell" });
  const pgProgress = el("div", { id: "posgradoWizardProgress" });
  const pgStepperNav = el("nav", { id: "posgradoStepperNav", "aria-label": "Pasos de programa de posgrado" });
  pgWizardShell.append(pgProgress, pgStepperNav);

  const pgStep1Grid = el("div", { class: "posgrado-wizard-grid" });
  const pgStep2Grid = el("div", { class: "posgrado-wizard-grid" });
  const pgStep3Grid = el("div", { class: "posgrado-wizard-grid" });

  const pgStep1 = el("div", { class: "wizard-step-panel is-active", "data-wizard-step": "0" }, [pgStep1Grid]);
  const pgStep2 = el("div", { class: "wizard-step-panel", "data-wizard-step": "1", hidden: true }, [pgStep2Grid]);
  const pgStep3 = el("div", { class: "wizard-step-panel", "data-wizard-step": "2", hidden: true }, [pgStep3Grid]);
  const pgStep4 = el("div", { class: "wizard-step-panel", "data-wizard-step": "3", hidden: true });
  const pgSummaryBox = el("div", { id: "pg-summary-box", class: "posgrado-summary-box" });
  pgStep4.appendChild(pgSummaryBox);

  let grid = pgStep1Grid;

  // Título
  const titleField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Título del programa *" }),
    el("input", {
      id: "pg-title",
      type: "text",
      required: true,
      value: currentProg?.title || "",
      placeholder: "Ej. Diplomado en Redes y Ciberseguridad de Datos 2026",
    }),
  ]);
  grid.appendChild(titleField);

  // Tipo de programa
  const typeField = el("div", {}, [
    el("label", { class: "form-label", text: "Tipo de programa *" }),
    el("select", { id: "pg-programType", required: true }, [
      el("option", { value: "diploma", text: "Diplomado", selected: currentProg?.programType === "diploma" || currentProg?.programType === "diplomado" }),
      el("option", { value: "master", text: "Maestría", selected: currentProg?.programType === "master" || currentProg?.programType === "maestria" }),
      el("option", { value: "specialty", text: "Especialidad", selected: currentProg?.programType === "specialty" || currentProg?.programType === "especialidad" }),
      el("option", { value: "curso_corto", text: "Curso Corto", selected: currentProg?.programType === "curso_corto" || currentProg?.programType === "cursos_cortos" || currentProg?.programType === "short_course" }),
      el("option", { value: "course", text: "Curso de Actualización", selected: currentProg?.programType === "course" || currentProg?.programType === "curso" }),
    ]),
  ]);
  grid.appendChild(typeField);

  // Modalidad
  const modalityField = el("div", {}, [
    el("label", { class: "form-label", text: "Modalidad *" }),
    el("input", {
      id: "pg-modality",
      type: "text",
      required: true,
      value: currentProg?.modality || "100% Virtual",
      placeholder: "Ej. 100% Virtual, Presencial, Semipresencial",
    }),
  ]);
  grid.appendChild(modalityField);

  // Estado
  const statusField = el("div", {}, [
    el("label", { class: "form-label", text: "Estado de la convocatoria *" }),
    el("select", { id: "pg-status", required: true }, [
      el("option", { value: "open", text: "Inscripciones Abiertas", selected: currentProg?.status === "open" || currentProg?.status === "abierto" }),
      el("option", { value: "coming_soon", text: "Próximo a iniciar", selected: currentProg?.status === "coming_soon" || currentProg?.status === "proximo" }),
      el("option", { value: "in_progress", text: "En curso", selected: currentProg?.status === "in_progress" || currentProg?.status === "en_curso" }),
      el("option", { value: "closed", text: "Concluido", selected: currentProg?.status === "closed" || currentProg?.status === "finalizado" }),
    ]),
  ]);
  grid.appendChild(statusField);

  // Duración texto
  const durationField = el("div", {}, [
    el("label", { class: "form-label", text: "Duración en texto" }),
    el("input", {
      id: "pg-durationText",
      type: "text",
      value: currentProg?.durationText || "6 Meses",
      placeholder: "Ej. 6 Meses, 1 Año",
    }),
  ]);
  grid.appendChild(durationField);

  // Horas académicas
  const hoursField = el("div", {}, [
    el("label", { class: "form-label", text: "Horas Académicas" }),
    el("input", {
      id: "pg-academicHours",
      type: "number",
      min: "1",
      value: currentProg?.academicHours ?? 800,
    }),
  ]);
  grid.appendChild(hoursField);

  // Créditos
  const creditsField = el("div", {}, [
    el("label", { class: "form-label", text: "Créditos" }),
    el("input", {
      id: "pg-credits",
      type: "number",
      min: "1",
      value: currentProg?.credits ?? 20,
    }),
  ]);
  grid.appendChild(creditsField);

  // Horarios de clases (Etapa 2: Fechas y contacto)
  grid = pgStep2Grid;
  const scheduleField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Horarios de clases" }),
    el("input", {
      id: "pg-scheduleInfo",
      type: "text",
      value: currentProg?.scheduleInfo || "",
      placeholder: "Ej. Viernes de 19:00 a 22:00 y Sábados de 08:30 a 12:30",
    }),
  ]);
  grid.appendChild(scheduleField);

  // Fechas (Inicio y Límite)
  const startField = el("div", {}, [
    el("label", { class: "form-label", text: "Fecha de inicio" }),
    el("input", {
      id: "pg-startDate",
      type: "date",
      value: currentProg?.startDate ? String(currentProg.startDate).slice(0, 10) : "",
    }),
  ]);
  grid.appendChild(startField);

  const deadlineField = el("div", {}, [
    el("label", { class: "form-label", text: "Cierre de inscripciones" }),
    el("input", {
      id: "pg-enrollmentDeadline",
      type: "date",
      value: currentProg?.enrollmentDeadline ? String(currentProg.enrollmentDeadline).slice(0, 10) : "",
    }),
  ]);
  grid.appendChild(deadlineField);

  // WhatsApp consultas
  const waField = el("div", {}, [
    el("label", { class: "form-label", text: "WhatsApp de consultas" }),
    el("input", {
      id: "pg-whatsappNumber",
      type: "text",
      value: currentProg?.whatsappNumber || "+591",
      placeholder: "Ej. +591 71234567",
    }),
  ]);
  grid.appendChild(waField);

  // Enlace externo de pre-registro
  const extRegField = el("div", {}, [
    el("label", { class: "form-label", text: "URL externa de pre-registro *" }),
    el("input", {
      id: "pg-externalRegistrationUrl",
      type: "url",
      value: currentProg?.externalRegistrationUrl || "",
      placeholder: "https://docs.google.com/forms/...",
    }),
  ]);
  grid.appendChild(extRegField);

  // Email de contacto y Brochure PDF
  const emailField = el("div", {}, [
    el("label", { class: "form-label", text: "Email de contacto" }),
    el("input", {
      id: "pg-contactEmail",
      type: "email",
      value: currentProg?.contactEmail || "",
      placeholder: "posgrado.informatica@uajms.edu.bo",
    }),
  ]);
  grid.appendChild(emailField);

  const brochureField = el("div", {}, [
    el("label", { class: "form-label", text: "URL del Brochure PDF" }),
    el("input", {
      id: "pg-brochurePdfUrl",
      type: "url",
      value: currentProg?.brochurePdfUrl || "",
      placeholder: "https://...",
    }),
  ]);
  grid.appendChild(brochureField);

  // Objetivo (Etapa 3: Contenido y áreas)
  grid = pgStep3Grid;
  const objField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Objetivo del programa" }),
    el("textarea", {
      id: "pg-objective",
      rows: "2",
      placeholder: "Formar profesionales altamente capacitados en...",
      text: currentProg?.objective || "",
    }),
  ]);
  grid.appendChild(objField);

  // Descripción
  const descField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Descripción general *" }),
    el("textarea", {
      id: "pg-description",
      rows: "3",
      required: true,
      placeholder: "Detalla la propuesta académica y justificación del programa...",
      text: currentProg?.description || "",
    }),
  ]);
  grid.appendChild(descField);

  // Requisitos
  const reqField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Requisitos de admisión" }),
    el("textarea", {
      id: "pg-requirements",
      rows: "2",
      placeholder: "- Fotocopia legalizada de Título en Provisión Nacional\n- Currículum Vitae\n- Cédula de Identidad",
      text: currentProg?.requirements || "",
    }),
  ]);
  grid.appendChild(reqField);

  // Tags / Tecnologías vinculadas con Combobox buscador categorizado y chips laterales
  const selectedTechIds = new Set(currentTechIds);

  const specialtyConfig = {
    networks: { label: "Redes, Ciberseguridad e Infraestructura", icon: "🌐" },
    software: { label: "Desarrollo de Software y Cloud", icon: "💻" },
    hardware: { label: "Hardware, IoT y Sistemas Embebidos", icon: "⚡" },
    documentation: { label: "Gestión, Metodologías y Calidad", icon: "📋" },
    other: { label: "Otras Áreas Técnicas", icon: "🏷️" },
  };

  const comboboxWrapper = el("div", { class: "combobox-skills-wrapper" });

  // Columna Izquierda: Buscador & Lista de selección categorizada
  const searchCol = el("div", { class: "combobox-search-column" });
  searchCol.appendChild(el("label", {
    class: "form-label",
    text: "Áreas y Habilidades vinculadas (Buscador categorizado)",
    title: "Escribe el nombre de la habilidad o categoría para filtrar",
  }));

  const searchInput = el("input", {
    type: "text",
    class: "combobox-search-input",
    placeholder: "🔍 Buscar por habilidad o categoría (ej. Redes, Python, Docker, Seguridad)...",
    autocomplete: "off",
  });
  searchCol.appendChild(searchInput);

  const dropdownList = el("div", { class: "combobox-dropdown-list" });
  searchCol.appendChild(dropdownList);
  comboboxWrapper.appendChild(searchCol);

  // Columna Derecha: Chips seleccionados ("a un costado")
  const chipsCol = el("div", { class: "combobox-chips-column" });
  const chipsHeading = el("div", { class: "combobox-chips-heading" });
  const chipsCountSpan = el("span", { text: `Habilidades asignadas (${selectedTechIds.size})` });
  chipsHeading.appendChild(chipsCountSpan);

  const clearAllBtn = el("button", {
    type: "button",
    style: "background: none; border: none; font-size: 0.75rem; color: var(--muted); cursor: pointer; text-decoration: underline;",
    text: "Quitar todas",
    onclick: () => {
      selectedTechIds.clear();
      renderChips();
      renderDropdown();
    },
  });
  chipsHeading.appendChild(clearAllBtn);
  chipsCol.appendChild(chipsHeading);

  const chipsContainer = el("div", { class: "combobox-chips-container" });
  chipsCol.appendChild(chipsContainer);
  comboboxWrapper.appendChild(chipsCol);

  grid.appendChild(comboboxWrapper);

  const renderChips = () => {
    chipsContainer.replaceChildren();
    chipsCountSpan.textContent = `Habilidades asignadas (${selectedTechIds.size})`;
    clearAllBtn.style.display = selectedTechIds.size > 0 ? "inline" : "none";

    if (selectedTechIds.size === 0) {
      chipsContainer.appendChild(el("div", {
        class: "combobox-chips-empty",
        text: "Ninguna habilidad vinculada aún. Escribe en el buscador o haz clic en las opciones disponibles a la izquierda.",
      }));
      return;
    }

    for (const techId of selectedTechIds) {
      const tech = allTechs.find((t) => t.id === techId);
      if (!tech) continue;

      const chip = el("span", { class: "combobox-chip" }, [
        el("span", { class: "combobox-chip-dot" }),
        document.createTextNode(tech.name),
        el("button", {
          type: "button",
          class: "combobox-chip-remove",
          title: `Quitar ${tech.name}`,
          text: "✕",
          onclick: (e) => {
            e.stopPropagation();
            selectedTechIds.delete(tech.id);
            renderChips();
            renderDropdown();
          },
        }),
      ]);
      chipsContainer.appendChild(chip);
    }
  };

  const renderDropdown = () => {
    dropdownList.replaceChildren();
    const query = searchInput.value.trim().toLowerCase();

    // Filtramos las que NO están seleccionadas
    const availableTechs = allTechs.filter((t) => !selectedTechIds.has(t.id));

    // Filtramos según la query (match en name o en nombre de categoría/specialty)
    const matchingTechs = availableTechs.filter((t) => {
      if (!query) return true;
      const specInfo = specialtyConfig[t.specialty] || specialtyConfig.other;
      const specLabel = specInfo.label.toLowerCase();
      const specKey = (t.specialty || "").toLowerCase();
      const name = t.name.toLowerCase();
      return name.includes(query) || specLabel.includes(query) || specKey.includes(query);
    });

    if (matchingTechs.length === 0) {
      const emptyMsg = availableTechs.length === 0 && allTechs.length > 0
        ? "Todas las habilidades disponibles han sido seleccionadas."
        : `No se encontraron habilidades para "${query}".`;
      dropdownList.appendChild(el("div", {
        class: "combobox-empty-message",
        text: emptyMsg,
      }));
      return;
    }

    // Agrupar por categoría
    const groups = {};
    for (const t of matchingTechs) {
      const spec = t.specialty && specialtyConfig[t.specialty] ? t.specialty : "other";
      if (!groups[spec]) groups[spec] = [];
      groups[spec].push(t);
    }

    // Orden de visualización de categorías
    const categoryOrder = ["networks", "software", "hardware", "documentation", "other"];
    for (const spec of categoryOrder) {
      const items = groups[spec];
      if (!items || items.length === 0) continue;

      const conf = specialtyConfig[spec] || specialtyConfig.other;
      const header = el("div", { class: "combobox-category-header" }, [
        el("span", { text: conf.icon }),
        document.createTextNode(conf.label),
        el("span", { style: "margin-left: auto; font-size: 0.7rem; font-weight: normal; opacity: 0.8;", text: `(${items.length})` }),
      ]);
      dropdownList.appendChild(header);

      for (const t of items) {
        const itemEl = el("div", {
          class: "combobox-item",
          title: `Haz clic para agregar ${t.name}`,
          onclick: () => {
            selectedTechIds.add(t.id);
            renderChips();
            renderDropdown();
          },
        }, [
          el("span", { text: t.name }),
          el("span", { class: "combobox-item-add", text: "+ Agregar" }),
        ]);
        dropdownList.appendChild(itemEl);
      }
    }
  };

  searchInput.addEventListener("input", renderDropdown);
  renderChips();
  renderDropdown();

  // Sección Integrada de Imágenes (edición) o Aviso de Carga (creación)
  if (isEdit && currentProg?.id) {
    const imagesSection = el("div", { class: "posgrado-modal-images-box" });

    const imagesHeading = el("div", { class: "posgrado-modal-images-heading" }, [
      el("h3", {}, [
        document.createTextNode("🖼️ Galería e Imágenes del Programa"),
      ]),
      el("span", {
        id: "modal-img-count-badge",
        class: "badge badge-public",
        text: `${(currentProg?.images || []).length} imágenes cargadas`,
      }),
    ]);
    imagesSection.appendChild(imagesHeading);

    imagesSection.appendChild(el("p", {
      style: "font-size: 0.82rem; color: var(--muted); margin: -4px 0 14px 0;",
      text: "Sube imágenes individuales categorizadas: Portada principal (Banner), Módulos temáticos, Docentes facilitadores o Afiches promocionales.",
    }));

    const uploaderPanel = el("div", { class: "posgrado-uploader-panel" });
    const uploaderGrid = el("div", {
      style: "display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;",
    });

    const imgTypeField = el("div", {}, [
      el("label", { class: "form-label", text: "Categoría de imagen *" }),
      el("select", { id: "modal-img-type" }, [
        el("option", { value: "cover", text: "🖼️ Portada / Banner Principal" }),
        el("option", { value: "module", text: "📚 Módulo formativo / Plan de estudios", selected: true }),
        el("option", { value: "teacher", text: "👨‍🏫 Docente / Facilitador" }),
        el("option", { value: "flyer", text: "📢 Afiche / Material promocional" }),
      ]),
    ]);
    uploaderGrid.appendChild(imgTypeField);

    const imgOrderField = el("div", {}, [
      el("label", { class: "form-label", text: "Orden numérico" }),
      el("input", { id: "modal-img-order", type: "number", value: "0" }),
    ]);
    uploaderGrid.appendChild(imgOrderField);

    const imgCaptionField = el("div", { style: "grid-column: span 2;" }, [
      el("label", { class: "form-label", text: "Título o Pie de foto (Caption)" }),
      el("input", { id: "modal-img-caption", type: "text", placeholder: "Ej. Módulo 1: Ciberseguridad Defensiva / Ing. Carlos Mendoza" }),
    ]);
    uploaderGrid.appendChild(imgCaptionField);

    const imgFileField = el("div", { style: "grid-column: span 2;" }, [
      el("label", { class: "form-label", text: "Archivo de Imagen (JPEG, PNG, WebP máx. 8 MB) *" }),
      el("input", { id: "modal-img-file", type: "file", accept: "image/jpeg,image/png,image/webp" }),
    ]);
    uploaderGrid.appendChild(imgFileField);

    uploaderPanel.appendChild(uploaderGrid);

    const uploadBtn = el("button", {
      type: "button",
      class: "btn btn-primary",
      style: "font-size: 0.85rem; padding: 6px 14px;",
      text: "⬆️ Subir Imagen al Programa",
    });
    uploaderPanel.appendChild(uploadBtn);
    imagesSection.appendChild(uploaderPanel);

    const galleryContainer = el("div", { class: "posgrado-images-preview-grid" });
    imagesSection.appendChild(galleryContainer);

    const renderModalImages = () => {
      galleryContainer.replaceChildren();
      const images = currentProg?.images || [];
      const badge = document.getElementById("modal-img-count-badge");
      if (badge) badge.textContent = `${images.length} imágenes cargadas`;

      if (images.length === 0) {
        galleryContainer.appendChild(el("div", {
          style: "grid-column: 1 / -1; text-align: center; padding: 18px; color: var(--muted); font-size: 0.85rem; font-style: italic;",
          text: "Aún no se han cargado imágenes para este programa. Usa el formulario de arriba para agregar portadas o fotos de módulos.",
        }));
        return;
      }

      for (const img of images) {
        const typeLabel = img.imageType === "cover" ? "Portada" :
                          img.imageType === "module" ? "Módulo" :
                          img.imageType === "teacher" ? "Docente" : "Afiche";

        const card = el("div", {
          style: "border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--panel); display: flex; flex-direction: column;",
        }, [
          el("div", { style: "height: 100px; background: #eee; overflow: hidden;" }, [
            el("img", {
              src: img.imageUrl || (img.filename ? `/api/posgrados/images/${encodeURIComponent(img.filename)}` : ""),
              style: "width: 100%; height: 100%; object-fit: cover;",
              alt: img.caption || img.title || "Imagen",
            }),
          ]),
          el("div", { style: "padding: 6px 8px; flex-grow: 1;" }, [
            el("span", {
              class: "badge badge-public",
              style: "font-size: 0.68rem; margin-bottom: 2px; display: inline-block;",
              text: typeLabel,
            }),
            el("div", {
              style: "font-size: 0.78rem; font-weight: 600; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
              title: img.caption || img.title || "",
              text: img.caption || img.title || "(Sin título)",
            }),
          ]),
          el("button", {
            type: "button",
            class: "btn btn-secondary",
            style: "margin: 4px; font-size: 0.72rem; color: #dc2626; border-color: #fee2e2; padding: 3px 6px;",
            text: "🗑️ Eliminar",
            onclick: async () => {
              if (!confirm("¿Deseas eliminar esta imagen?")) return;
              try {
                await api.postgraduate.deleteImage(img.id);
                currentProg = await api.postgraduate.getBySlug(program.id || program.slug);
                renderModalImages();
                if (typeof showToast === "function") showToast("Imagen eliminada.", "info");
              } catch (err) {
                alert(err.message || "Error al eliminar imagen.");
              }
            },
          }),
        ]);
        galleryContainer.appendChild(card);
      }
    };

    renderModalImages();

    uploadBtn.addEventListener("click", async () => {
      const fileInput = document.getElementById("modal-img-file");
      if (!fileInput.files || !fileInput.files[0]) {
        alert("Selecciona un archivo de imagen antes de subir.");
        return;
      }
      const formData = new FormData();
      formData.append("image", fileInput.files[0]);
      formData.append("imageType", document.getElementById("modal-img-type").value);
      formData.append("caption", document.getElementById("modal-img-caption").value.trim());
      formData.append("displayOrder", document.getElementById("modal-img-order").value);

      uploadBtn.disabled = true;
      uploadBtn.textContent = "Subiendo imagen...";
      try {
        await api.postgraduate.uploadImage(currentProg.id, formData);
        fileInput.value = "";
        document.getElementById("modal-img-caption").value = "";
        currentProg = await api.postgraduate.getBySlug(program.id || program.slug);
        renderModalImages();
        if (typeof showToast === "function") showToast("¡Imagen subida con éxito!", "success");
      } catch (err) {
        alert(err.message || "Error al subir imagen.");
      } finally {
        uploadBtn.disabled = false;
        uploadBtn.textContent = "⬆️ Subir Imagen al Programa";
      }
    });

    pgStep4.appendChild(imagesSection);
  } else {
    // Modo creación: información explicativa destacada
    const newImagesNotice = el("div", {
      class: "posgrado-modal-images-box",
      style: "border-style: dashed; background: var(--panel-soft); text-align: center; padding: 18px;",
    }, [
      el("div", { style: "font-size: 1.6rem; margin-bottom: 6px;", text: "📸" }),
      el("div", { style: "font-weight: 700; color: var(--primary); margin-bottom: 4px; font-size: 0.95rem;", text: "Imágenes del Programa (Portada, Módulos, Docentes y Afiches)" }),
      el("p", {
        class: "muted",
        style: "font-size: 0.83rem; max-width: 520px; margin: 0 auto 8px auto; line-height: 1.4;",
        text: "Guarda primero los datos del programa para generar su ficha oficial. Inmediatamente el sistema abrirá la subida de imágenes para que agregues la portada, plan de estudios y docentes.",
      }),
      el("span", { class: "badge badge-private", text: "Disponible inmediatamente tras Crear Programa" }),
    ]);
    pgStep4.appendChild(newImagesNotice);
  }

  pgWizardShell.append(pgStep1, pgStep2, pgStep3, pgStep4);
  form.appendChild(pgWizardShell);

  // Botones de acción + navegación del asistente
  const actions = el("div", { class: "admin-dialog-actions admin-dialog-actions--wizard" });
  const pgPrevBtn = el("button", { type: "button", class: "btn btn-secondary", text: "← Anterior" });
  const pgNextBtn = el("button", { type: "button", class: "btn btn-secondary", text: "Continuar →" });
  const navBtnsWrap = el("div", { class: "admin-wizard-nav-btns" }, [pgPrevBtn, pgNextBtn]);

  const cancelBtn = el("button", {
    type: "button",
    class: "btn btn-secondary",
    text: "Cancelar",
    onclick: () => modal.remove(),
  });
  const submitBtn = el("button", {
    type: "submit",
    class: "btn btn-primary",
    text: isEdit ? "Guardar Cambios" : "Crear Programa",
  });
  const submitBtnsWrap = el("div", { class: "admin-dialog-submit-btns" }, [cancelBtn, submitBtn]);
  actions.append(navBtnsWrap, submitBtnsWrap);
  form.appendChild(actions);

  let pgWizard = null;
  function syncPosgradoWizardState() {
    const titleVal = document.getElementById("pg-title")?.value.trim() || "";
    const modalityVal = document.getElementById("pg-modality")?.value.trim() || "";
    const descVal = document.getElementById("pg-description")?.value.trim() || "";
    const typeSelect = document.getElementById("pg-programType");
    const statusSelect = document.getElementById("pg-status");
    const hoursVal = document.getElementById("pg-academicHours")?.value || "800";
    const creditsVal = document.getElementById("pg-credits")?.value || "20";
    const imgCount = (currentProg?.images || []).length;

    pgSummaryBox.replaceChildren(
      el("div", { class: "posgrado-summary-row" }, [
        el("strong", { text: titleVal || "Programa sin título aún" }),
        el("span", {
          class: "badge badge-public",
          text: statusSelect?.selectedOptions?.[0]?.textContent || "Estado",
        }),
      ]),
      el("div", { class: "muted", style: "font-size: 0.84rem;" }, [
        `${typeSelect?.selectedOptions?.[0]?.textContent || ""} · ${modalityVal || "Sin modalidad"} · ${hoursVal} h / ${creditsVal} créditos · ${selectedTechIds.size} tecnología(s) · ${imgCount} imagen(es)`,
      ])
    );

    if (!pgWizard) return;
    const step0Ok = Boolean(titleVal && modalityVal);
    const step1HasData = Boolean(
      document.getElementById("pg-scheduleInfo")?.value.trim() ||
      document.getElementById("pg-startDate")?.value ||
      document.getElementById("pg-externalRegistrationUrl")?.value.trim() ||
      document.getElementById("pg-contactEmail")?.value.trim()
    );
    const step2Ok = Boolean(descVal);
    const step3Ok = isEdit ? imgCount > 0 : true;

    pgWizard.setStepState(0, { completed: step0Ok, invalid: !step0Ok, statusText: step0Ok ? "Listo" : "Obligatorio" });
    pgWizard.setStepState(1, { completed: step1HasData, statusText: step1HasData ? "Con datos" : "Opcional" });
    pgWizard.setStepState(2, { completed: step2Ok, invalid: !step2Ok, statusText: step2Ok ? "Listo" : "Obligatorio" });
    pgWizard.setStepState(3, { completed: step3Ok, statusText: isEdit ? `${imgCount} img` : "Guardar" });

    const doneCount = [step0Ok, step1HasData, step2Ok, step3Ok].filter(Boolean).length;
    pgWizard.updateProgress({
      completedCount: doneCount,
      totalDataSteps: 4,
      completionText: `${doneCount} de 4 etapas listas`,
      statusText: isEdit ? "Edición de programa" : "Nuevo programa",
      statusClass: "is-neutral",
    });
  }

  if (typeof window.createWizardStepper === "function") {
    pgWizard = window.createWizardStepper({
      navContainer: pgStepperNav,
      progressContainer: pgProgress,
      panels: [pgStep1, pgStep2, pgStep3, pgStep4],
      steps: [
        { id: "identity", shortLabel: "Identidad", label: "Identidad y carga académica", optional: false },
        { id: "dates", shortLabel: "Fechas y contacto", label: "Horarios, fechas y contacto", optional: true },
        { id: "content", shortLabel: "Contenido", label: "Objetivos, descripción y áreas", optional: false },
        { id: "media", shortLabel: "Imágenes", label: isEdit ? "Galería de imágenes y guardado" : "Revisión y creación", optional: true },
      ],
      prevBtn: pgPrevBtn,
      nextBtn: pgNextBtn,
      allowFreeNavigation: true,
      compact: true,
      hideDirtyPill: true,
      scrollEnabled: false,
      onStepChange: () => syncPosgradoWizardState(),
    });
  }
  form.addEventListener("input", syncPosgradoWizardState);
  form.addEventListener("change", syncPosgradoWizardState);
  syncPosgradoWizardState();

  let submittingPg = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submittingPg) return;

    const titleEl = document.getElementById("pg-title");
    const modalityEl = document.getElementById("pg-modality");
    const descEl = document.getElementById("pg-description");
    const extUrlEl = document.getElementById("pg-externalRegistrationUrl");
    const emailEl = document.getElementById("pg-contactEmail");
    const brochureEl = document.getElementById("pg-brochurePdfUrl");

    if (!titleEl.value.trim()) {
      pgWizard?.goTo(0);
      titleEl.focus();
      if (typeof showToast === "function") showToast("El título del programa es obligatorio.", "error");
      return;
    }
    if (!modalityEl.value.trim()) {
      pgWizard?.goTo(0);
      modalityEl.focus();
      if (typeof showToast === "function") showToast("La modalidad es obligatoria.", "error");
      return;
    }
    for (const [elField, msg] of [
      [extUrlEl, "La URL externa de pre-registro debe ser una URL válida (https://...)."],
      [emailEl, "El correo de contacto no tiene un formato válido."],
      [brochureEl, "La URL del Brochure PDF debe ser una URL válida."],
    ]) {
      if (elField && elField.value.trim() && !elField.checkValidity()) {
        pgWizard?.goTo(1);
        elField.focus();
        if (typeof showToast === "function") showToast(msg, "error");
        return;
      }
    }
    if (!descEl.value.trim()) {
      pgWizard?.goTo(2);
      descEl.focus();
      if (typeof showToast === "function") showToast("La descripción general del programa es obligatoria.", "error");
      return;
    }

    submittingPg = true;
    submitBtn.disabled = true;

    const payload = {
      title: titleEl.value.trim(),
      programType: document.getElementById("pg-programType").value,
      modality: modalityEl.value.trim(),
      status: document.getElementById("pg-status").value,
      description: descEl.value.trim(),
      objective: document.getElementById("pg-objective").value.trim() || null,
      durationText: document.getElementById("pg-durationText").value.trim() || null,
      academicHours: Number(document.getElementById("pg-academicHours").value) || 800,
      credits: Number(document.getElementById("pg-credits").value) || 20,
      scheduleInfo: document.getElementById("pg-scheduleInfo").value.trim() || null,
      startDate: document.getElementById("pg-startDate").value || null,
      enrollmentDeadline: document.getElementById("pg-enrollmentDeadline").value || null,
      requirements: document.getElementById("pg-requirements").value.trim() || null,
      whatsappNumber: document.getElementById("pg-whatsappNumber").value.trim() || null,
      externalRegistrationUrl: extUrlEl.value.trim() || null,
      contactEmail: emailEl.value.trim() || null,
      brochurePdfUrl: brochureEl.value.trim() || null,
      technologyIds: Array.from(selectedTechIds),
    };

    try {
      if (isEdit) {
        await api.postgraduate.update(currentProg?.id || program?.id, payload);
        showAlert(document.getElementById("adminAlert"), "Programa de posgrado actualizado correctamente.", "success");
        if (typeof showToast === "function") showToast("Programa actualizado correctamente.", "success");
        modal.remove();
        await loadEntityRows();
      } else {
        const created = await api.postgraduate.create(payload);
        showAlert(document.getElementById("adminAlert"), "Programa de posgrado creado correctamente.", "success");
        if (typeof showToast === "function") showToast("Programa creado con éxito. Ahora puedes subir sus imágenes.", "info");
        modal.remove();
        await loadEntityRows();
        if (created && (created.id || created.slug)) {
          const fullCreated = await api.postgraduate.getBySlug(created.id || created.slug).catch(() => created);
          openPosgradoFormModal(fullCreated || created);
        }
      }
    } catch (err) {
      const msg = err.message || "Error al guardar el programa de posgrado.";
      if (typeof showToast === "function") showToast(msg, "error");
      else alert(msg);
    } finally {
      submittingPg = false;
      submitBtn.disabled = false;
    }
  });

  panel.appendChild(form);
  modal.appendChild(panel);
  document.body.appendChild(modal);
}

async function openPosgradoImagesModal(program) {
  const existing = document.getElementById("posgradoImagesModal");
  if (existing) existing.remove();

  let currentProg = await api.postgraduate.getBySlug(program.id || program.slug);

  const modal = el("div", { id: "posgradoImagesModal", class: "admin-dialog" });
  const panel = el("section", {
    class: "admin-dialog-panel",
    style: "width: min(100%, 750px); max-height: min(92vh, 850px);",
    role: "dialog",
    "aria-modal": "true",
  });

  const heading = el("div", { class: "flex-between admin-dialog-heading" }, [
    el("div", {}, [
      el("h2", { text: `Imágenes del Programa: ${currentProg.title}` }),
      el("p", { class: "muted", style: "font-size: 0.85rem; margin: 4px 0 0 0;", text: "Sube imágenes separadas por categoría: Portada, Módulos, Docentes o Afiches." }),
    ]),
    el("button", {
      class: "admin-icon-button",
      type: "button",
      text: "✕",
      onclick: () => {
        modal.remove();
        loadEntityRows();
      },
    }),
  ]);
  panel.appendChild(heading);

  // Formulario para subir nueva imagen
  const uploadCard = el("div", {
    style: "background: var(--panel-soft); border: 1px solid var(--border); border-radius: 10px; padding: 16px; margin-bottom: 24px;",
  });
  uploadCard.appendChild(el("h3", { style: "font-size: 0.95rem; margin: 0 0 12px 0; color: var(--primary);", text: "Subir nueva imagen al programa" }));

  const form = el("form", { id: "uploadImageForm" });
  const formGrid = el("div", { style: "display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;" });

  // Tipo de imagen
  const typeField = el("div", {}, [
    el("label", { class: "form-label", text: "Categoría de imagen *" }),
    el("select", { id: "img-type", required: true }, [
      el("option", { value: "cover", text: "🖼️ Portada / Banner Principal" }),
      el("option", { value: "module", text: "📚 Módulo formativo / Plan de estudios", selected: true }),
      el("option", { value: "teacher", text: "👨‍🏫 Docente / Facilitador" }),
      el("option", { value: "flyer", text: "📢 Afiche / Material promocional" }),
    ]),
  ]);
  formGrid.appendChild(typeField);

  // Orden
  const orderField = el("div", {}, [
    el("label", { class: "form-label", text: "Orden de visualización" }),
    el("input", { id: "img-order", type: "number", value: "0" }),
  ]);
  formGrid.appendChild(orderField);

  // Leyenda / Título
  const captionField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Título o Pie de foto (Caption)" }),
    el("input", { id: "img-caption", type: "text", placeholder: "Ej. Módulo 1: Ciberseguridad Defensiva / Ing. Carlos Mendoza" }),
  ]);
  formGrid.appendChild(captionField);

  // Archivo
  const fileField = el("div", { style: "grid-column: span 2;" }, [
    el("label", { class: "form-label", text: "Archivo de Imagen (JPEG, PNG, WebP máx. 8 MB) *" }),
    el("input", { id: "img-file", type: "file", accept: "image/jpeg,image/png,image/webp", required: true }),
  ]);
  formGrid.appendChild(fileField);

  form.appendChild(formGrid);

  const uploadBtn = el("button", {
    type: "submit",
    class: "btn btn-primary",
    style: "display: inline-flex; align-items: center; gap: 6px;",
    text: "Subir Imagen",
  });
  form.appendChild(uploadBtn);
  uploadCard.appendChild(form);
  panel.appendChild(uploadCard);

  // Lista de imágenes actuales
  const listContainer = el("div", { id: "imagesGalleryContainer" });
  panel.appendChild(listContainer);

  const renderImagesList = () => {
    listContainer.replaceChildren();
    const images = currentProg.images || [];

    if (images.length === 0) {
      listContainer.appendChild(
        el("div", { class: "empty-state-box", style: "text-align: center; padding: 24px;" }, [
          el("p", { class: "muted", text: "Aún no se han cargado imágenes para este programa." }),
        ])
      );
      return;
    }

    const grid = el("div", {
      style: "display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px;",
    });

    for (const img of images) {
      const typeLabel = img.imageType === "cover" ? "Portada" :
                        img.imageType === "module" ? "Módulo" :
                        img.imageType === "teacher" ? "Docente" : "Afiche";

      const card = el("div", {
        style: "border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--panel); position: relative; display: flex; flex-direction: column;",
      }, [
        el("div", { style: "height: 120px; background: #eee; overflow: hidden;" }, [
          el("img", {
            src: img.imageUrl || (img.filename ? `/api/posgrados/images/${encodeURIComponent(img.filename)}` : ""),
            style: "width: 100%; height: 100%; object-fit: cover;",
            alt: img.caption || img.title || "Imagen",
          }),
        ]),
        el("div", { style: "padding: 8px; flex-grow: 1;" }, [
          el("span", {
            class: "badge badge-public",
            style: "font-size: 0.7rem; margin-bottom: 4px; display: inline-block;",
            text: typeLabel,
          }),
          el("div", { style: "font-size: 0.8rem; font-weight: 600; line-height: 1.3;", text: img.caption || img.title || "(Sin leyenda)" }),
        ]),
        el("button", {
          type: "button",
          class: "btn btn-secondary",
          style: "margin: 6px; font-size: 0.75rem; color: #dc2626; border-color: #fee2e2;",
          text: "🗑️ Eliminar",
          onclick: async () => {
            if (!confirm("¿Deseas eliminar esta imagen?")) return;
            try {
              await api.postgraduate.deleteImage(img.id);
              currentProg = await api.postgraduate.getBySlug(program.id || program.slug);
              renderImagesList();
            } catch (err) {
              alert(err.message || "Error al eliminar imagen.");
            }
          },
        }),
      ]);
      grid.appendChild(card);
    }

    listContainer.appendChild(grid);
  };

  renderImagesList();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById("img-file");
    if (!fileInput.files || !fileInput.files[0]) {
      alert("Selecciona un archivo de imagen.");
      return;
    }

    const formData = new FormData();
    formData.append("image", fileInput.files[0]);
    formData.append("imageType", document.getElementById("img-type").value);
    formData.append("caption", document.getElementById("img-caption").value.trim());
    formData.append("displayOrder", document.getElementById("img-order").value);

    uploadBtn.disabled = true;
    try {
      await api.postgraduate.uploadImage(currentProg.id, formData);
      form.reset();
      currentProg = await api.postgraduate.getBySlug(program.id || program.slug);
      renderImagesList();
      if (typeof showToast === "function") showToast("Imagen subida con éxito.", "success");
    } catch (err) {
      alert(err.message || "Error al subir la imagen.");
    } finally {
      uploadBtn.disabled = false;
    }
  });

  modal.appendChild(panel);
  document.body.appendChild(modal);
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireSession();
  if (!user) return;
  if (user.role !== "admin") {
    window.location.replace("/index.html");
    return;
  }
  await renderTopbar(user);

  try {
    entityDefinitions = await api.admin.entities();
  } catch (error) {
    showAlert(document.getElementById("adminAlert"), error.message || "No se pudo cargar la administracion.");
    return;
  }

  if (!entityDefinitions.length) {
    showAlert(document.getElementById("adminAlert"), "No hay entidades configuradas.");
    return;
  }

  const hasPosgrados = entityDefinitions.some((def) => def.key === "posgrados");
  if (!hasPosgrados) {
    entityDefinitions.splice(4, 0, {
      key: "posgrados",
      label: "Programas de Posgrado",
      singularLabel: "programa de posgrado",
      creatable: true,
      columns: [
        { key: "title", label: "Programa / Slug", type: "text" },
        { key: "programType", label: "Tipo", type: "text" },
        { key: "modality", label: "Modalidad", type: "text" },
        { key: "status", label: "Estado", type: "text" },
        { key: "startDate", label: "Inicio", type: "date" },
        { key: "externalRegistrationUrl", label: "Pre-registro", type: "url" },
      ],
      fields: [],
    });
  }

  entityDefinitions.push({key: "banners", label: "Banner Studio", columns: [], fields: [], creatable: false});
  entityDefinitions.push({key: "certificate-studio", label: "Certificate Studio", columns: [], fields: [], creatable: false});
  if (location.hostname === "127.0.0.1" && ["8081", "8091", "8092", "8093"].includes(location.port)) {
    const access = await api.assistant.context("admin:assistant-studio").catch(() => null);
    if (access?.studio) entityDefinitions.push({ key: "assistant-studio", label: "Assistant Studio", columns: [], fields: [], creatable: false });
    else if (access?.studioConsulta) entityDefinitions.push({ key: "assistant-studio", label: "Assistant Studio (consulta)", columns: [], fields: [], creatable: false, readOnly: true });
  }

  const gradDef = entityDefinitions.find((def) => def.key === "graduates");
  if (gradDef && !gradDef.columns.some((c) => c.key === "visibility")) {
    const previewIdx = gradDef.columns.findIndex((c) => c.key === "preview_link");
    const visCol = {
      key: "visibility",
      label: "Visibilidad",
      type: "select",
      options: ["public", "link_only", "private"],
      optionLabels: {
        public: "Público",
        link_only: "Solo con enlace",
        private: "Privado",
      },
    };
    if (previewIdx !== -1) {
      gradDef.columns.splice(previewIdx + 1, 0, visCol);
    } else {
      gradDef.columns.push(visCol);
    }
  }

  selectEntity(entityFromUrl());

  const editId = new URLSearchParams(window.location.search).get("editId");
  if (activeDefinition && activeDefinition.key === "posgrados" && editId) {
    api.postgraduate.getBySlug(editId).then((prog) => {
      if (prog) openPosgradoFormModal(prog);
    }).catch(() => {});
  }
  window.addEventListener("resize", updateAdminScrollHint);
  if (typeof ResizeObserver !== "undefined") {
    const scrollEl = document.querySelector(".admin-table-scroll");
    const tableEl = document.querySelector(".admin-table");
    const ro = new ResizeObserver(() => updateAdminScrollHint());
    if (scrollEl) ro.observe(scrollEl);
    if (tableEl) ro.observe(tableEl);
  }
  document.getElementById("createEntityBtn").addEventListener("click", openCreateDialog);
  document.getElementById("entitySearch").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadEntityRows, 180);
  });

  document.getElementById("editForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (dialogMode === "edit" && !editingRow) return;

    for (const field of activeDefinition.fields) {
      const control = document.getElementById(`edit-${field.key}`);
      if (!control) continue;
      const isInvalidReq = field.required && field.type !== "boolean" && !String(control.value || "").trim();
      const isInvalidFormat = !isInvalidReq && !control.checkValidity();
      if (isInvalidReq || isInvalidFormat) {
        const panel = control.closest("[data-wizard-step]");
        if (panel && editWizard) {
          editWizard.goTo(Number(panel.dataset.wizardStep), { scroll: false });
        }
        control.focus();
        const msg = isInvalidReq
          ? `El campo "${field.label}" es obligatorio.`
          : `Revisa el formato del campo "${field.label}".`;
        showAlert(document.getElementById("adminAlert"), msg);
        if (typeof showToast === "function") showToast(msg, "error");
        return;
      }
    }

    const payload = {};
    for (const field of activeDefinition.fields) {
      const control = document.getElementById(`edit-${field.key}`);
      if (field.type === "boolean") payload[field.key] = control.checked;
      else if (field.type === "number") payload[field.key] = control.value === "" ? null : Number(control.value);
      else payload[field.key] = control.value === "" && field.nullable ? null : control.value;
    }

    const saveButton = document.getElementById("saveEdit");
    saveButton.disabled = true;
    try {
      if (dialogMode === "create") {
        await api.admin.createEntity(activeDefinition.key, payload);
        closeEditDialog();
        showAlert(document.getElementById("adminAlert"), "Registro agregado correctamente.", "success");
        if (typeof showToast === "function") showToast("Registro agregado correctamente.", "success");
      } else {
        await api.admin.updateEntity(activeDefinition.key, editingRow.id, payload);
        closeEditDialog();
        showAlert(document.getElementById("adminAlert"), "Registro actualizado.", "success");
        if (typeof showToast === "function") showToast("Registro actualizado.", "success");
      }
      await loadEntityRows();
    } catch (error) {
      const errMsg =
        error.message || (dialogMode === "create" ? "No se pudo agregar el registro." : "No se pudo actualizar el registro.");
      showAlert(document.getElementById("adminAlert"), errMsg);
      if (typeof showToast === "function") showToast(errMsg, "error");
    } finally {
      saveButton.disabled = false;
    }
  });

  document.getElementById("cancelEdit").addEventListener("click", closeEditDialog);
  document.getElementById("closeEditDialog").addEventListener("click", closeEditDialog);
  document.getElementById("editDialog").addEventListener("click", (event) => {
    if (event.target.id === "editDialog") closeEditDialog();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.getElementById("editDialog").hidden) closeEditDialog();
  });
});
