let selectedTechnologies = new Set();
let selectedSoftSkills = new Set();
let allTechnologies = [];
let allSoftSkills = [];
let allLanguages = [];

const CROP_VIEW_SIZE = 320;
const CROP_OUTPUT_SIZE = 512;
let cropImage = null;
let cropState = {
  scale: 1,
  minScale: 1,
  offsetX: 0,
  offsetY: 0,
  dragging: false,
  startX: 0,
  startY: 0,
};

function emitDashboardFormChanged() {
  window.dispatchEvent(new CustomEvent("dashboard:form-changed"));
}

function populateDashboardYearSelect(selectedYear) {
  const select = document.getElementById("graduationYear");
  if (!select) return;
  select.innerHTML = "";
  const currentYear = Math.max(new Date().getFullYear(), 2026);
  const startYear = 1980;

  for (let year = currentYear; year >= startYear; year -= 1) {
    select.appendChild(el("option", { value: String(year), text: String(year) }));
  }
  if (selectedYear) {
    select.value = String(selectedYear);
  }
}

function socialLinkRow(link = {}) {
  const row = el("div", { class: "card social-link-row", style: "margin-bottom:10px;" });

  const typeSelect = el("select", { style: "max-width: 200px;" }, [
    el("option", { value: "linkedin", text: "LinkedIn" }),
    el("option", { value: "github", text: "GitHub" }),
    el("option", { value: "portfolio", text: "Portafolio Personal" }),
    el("option", { value: "gitlab", text: "GitLab" }),
    el("option", { value: "kaggle", text: "Kaggle / Hugging Face" }),
    el("option", { value: "leetcode", text: "LeetCode / HackerRank" }),
    el("option", { value: "behance", text: "Behance / Dribbble" }),
    el("option", { value: "other", text: "Otra red / Enlace" }),
  ]);
  typeSelect.value = link.type || "linkedin";

  const urlInput = el("input", {
    type: "text",
    placeholder: "https://... o http://...",
    value: link.url || "",
    style: "flex: 1;",
  });

  const removeBtn = el("button", {
    type: "button",
    class: "btn btn-danger",
    text: "Eliminar",
    style: "padding: 6px 12px;",
  });
  removeBtn.addEventListener("click", () => {
    row.remove();
    emitDashboardFormChanged();
  });

  const flexBox = el("div", { style: "display: flex; gap: 10px; align-items: center; flex-wrap: wrap;" }, [
    typeSelect,
    urlInput,
    removeBtn,
  ]);
  row.appendChild(flexBox);

  row._getData = () => {
    const url = urlInput.value.trim();
    if (!url) return null;
    return {
      type: typeSelect.value,
      url,
    };
  };

  return row;
}

function languageRow(item = {}) {
  const row = el("div", { class: "card", style: "margin-bottom:10px;" });

  const langSelect = el("select", { style: "max-width: 240px;" }, [
    el("option", { value: "", text: "Selecciona un idioma..." }),
    ...allLanguages.map((l) => el("option", { value: l.id, text: l.name })),
  ]);
  const currentLangId = item.languageId || item.language_id;
  if (currentLangId) {
    langSelect.value = currentLangId;
  }

  const levelSelect = el("select", { style: "max-width: 220px;" }, [
    el("option", { value: "nativo", text: "Nativo / Bilingüe" }),
    el("option", { value: "avanzado", text: "Avanzado (C1 - C2)" }),
    el("option", { value: "intermedio", text: "Intermedio (B1 - B2)" }),
    el("option", { value: "basico", text: "Básico (A1 - A2)" }),
  ]);
  levelSelect.value = item.level || "intermedio";

  const removeBtn = el("button", {
    type: "button",
    class: "btn btn-danger",
    text: "Eliminar",
    style: "padding: 6px 12px;",
  });
  removeBtn.addEventListener("click", () => {
    row.remove();
    emitDashboardFormChanged();
  });

  const flexBox = el("div", { style: "display: flex; gap: 10px; align-items: center; flex-wrap: wrap;" }, [
    langSelect,
    levelSelect,
    removeBtn,
  ]);
  row.appendChild(flexBox);

  row._getData = () => {
    const languageId = langSelect.value;
    if (!languageId) return null;
    return {
      languageId,
      level: levelSelect.value,
    };
  };

  return row;
}

function fillProfileForm(graduate, sessionUser = {}) {
  document.getElementById("firstName").value = graduate.firstName || "";
  document.getElementById("lastName").value = graduate.lastName || "";
  populateDashboardYearSelect(graduate.graduationYear);
  const monthSelect = document.getElementById("graduationMonth");
  if (monthSelect) {
    monthSelect.value = graduate.graduationMonth ? String(graduate.graduationMonth) : "";
  }
  document.getElementById("currentRole").value = graduate.currentRole || "";
  document.getElementById("professionalSummary").value = graduate.professionalSummary || "";
  document.getElementById("contactPhone").value = graduate.phone || "";
  document.getElementById("personalEmail").value = graduate.personalEmail || sessionUser.email || "";
  document.getElementById("institutionalEmail").value = graduate.institutionalEmail || "";

  const socialContainer = document.getElementById("socialLinksList");
  socialContainer.innerHTML = "";
  const existingLinks = graduate.professionalLinks || [];
  if (existingLinks.length > 0) {
    for (const link of existingLinks) {
      socialContainer.appendChild(socialLinkRow(link));
    }
  } else {
    // Si tenía enlaces antiguos sueltos en columnas legacy
    if (graduate.linkedinUrl) socialContainer.appendChild(socialLinkRow({ type: "linkedin", url: graduate.linkedinUrl }));
    if (graduate.githubUrl) socialContainer.appendChild(socialLinkRow({ type: "github", url: graduate.githubUrl }));
    if (graduate.portfolioUrl) socialContainer.appendChild(socialLinkRow({ type: "portfolio", url: graduate.portfolioUrl }));
  }
}

function renderProfilePhoto(photoUrl) {
  const image = document.getElementById("profilePhoto");
  const placeholder = document.getElementById("profilePhotoPlaceholder");
  const selectButton = document.getElementById("photoSelectBtn");
  const frameExistingButton = document.getElementById("photoFrameExistingBtn");
  const removeButton = document.getElementById("photoRemoveBtn");
  const hasPhoto = Boolean(photoUrl);

  image.hidden = !hasPhoto;
  placeholder.hidden = hasPhoto;
  selectButton.textContent = hasPhoto ? "Cambiar" : "Subir foto";
  selectButton.setAttribute("aria-label", hasPhoto ? "Cambiar foto de perfil" : "Subir foto de perfil");
  selectButton.title = hasPhoto ? "Cambiar foto de perfil" : "Subir foto de perfil";
  if (frameExistingButton) frameExistingButton.hidden = !hasPhoto;
  removeButton.hidden = !hasPhoto;

  if (hasPhoto) {
    const separator = photoUrl.includes("?") ? "&" : "?";
    image.src = photoUrl.startsWith("/api/") ? `${photoUrl}${separator}v=${Date.now()}` : photoUrl;
  } else {
    image.removeAttribute("src");
  }
}

function clampCropOffsets() {
  if (!cropImage) return;
  const totalScale = cropState.minScale * cropState.scale;
  const drawWidth = cropImage.naturalWidth * totalScale;
  const drawHeight = cropImage.naturalHeight * totalScale;
  const maxOffsetX = Math.max(0, (drawWidth - CROP_VIEW_SIZE) / 2);
  const maxOffsetY = Math.max(0, (drawHeight - CROP_VIEW_SIZE) / 2);

  cropState.offsetX = Math.min(maxOffsetX, Math.max(-maxOffsetX, cropState.offsetX));
  cropState.offsetY = Math.min(maxOffsetY, Math.max(-maxOffsetY, cropState.offsetY));
}

function drawCropPreview() {
  const canvas = document.getElementById("photoCropCanvas");
  if (!canvas || !cropImage) return;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);

  const totalScale = cropState.minScale * cropState.scale;
  const drawWidth = cropImage.naturalWidth * totalScale;
  const drawHeight = cropImage.naturalHeight * totalScale;
  const x = (CROP_VIEW_SIZE - drawWidth) / 2 + cropState.offsetX;
  const y = (CROP_VIEW_SIZE - drawHeight) / 2 + cropState.offsetY;

  ctx.drawImage(cropImage, x, y, drawWidth, drawHeight);

  // Mascara circular guia para visualizar el avatar final
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
  ctx.beginPath();
  ctx.rect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
  ctx.arc(CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2 - 8, 0, Math.PI * 2, true);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2 - 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function resetCropPosition() {
  if (!cropImage) return;
  cropState.minScale = Math.max(
    CROP_VIEW_SIZE / cropImage.naturalWidth,
    CROP_VIEW_SIZE / cropImage.naturalHeight,
  );
  cropState.scale = 1;
  cropState.offsetX = 0;
  cropState.offsetY = 0;
  const zoomRange = document.getElementById("photoZoomRange");
  if (zoomRange) zoomRange.value = "1";
  clampCropOffsets();
  drawCropPreview();
}

function openCropDialogWithImage(imgElement) {
  cropImage = imgElement;
  resetCropPosition();
  document.getElementById("photoCropDialog").hidden = false;
}

function closeCropDialog() {
  document.getElementById("photoCropDialog").hidden = true;
  cropImage = null;
  cropState.dragging = false;
}

function loadImageForCrop(src, useCrossOrigin = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen para encuadrar."));
    img.src = src;
  });
}

function exportCroppedBlob() {
  return new Promise((resolve, reject) => {
    if (!cropImage) {
      reject(new Error("No hay imagen para recortar."));
      return;
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = CROP_OUTPUT_SIZE;
    outCanvas.height = CROP_OUTPUT_SIZE;
    const outCtx = outCanvas.getContext("2d");

    const ratio = CROP_OUTPUT_SIZE / CROP_VIEW_SIZE;
    const totalScale = cropState.minScale * cropState.scale * ratio;
    const drawWidth = cropImage.naturalWidth * totalScale;
    const drawHeight = cropImage.naturalHeight * totalScale;
    const x = (CROP_OUTPUT_SIZE - drawWidth) / 2 + cropState.offsetX * ratio;
    const y = (CROP_OUTPUT_SIZE - drawHeight) / 2 + cropState.offsetY * ratio;

    outCtx.fillStyle = "#ffffff";
    outCtx.fillRect(0, 0, CROP_OUTPUT_SIZE, CROP_OUTPUT_SIZE);
    outCtx.drawImage(cropImage, x, y, drawWidth, drawHeight);

    outCanvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("No se pudo procesar el recorte de la imagen."));
        else resolve(blob);
      },
      "image/jpeg",
      0.92,
    );
  });
}

function setupPhotoCropEvents(graduate, generalAlert) {
  const canvas = document.getElementById("photoCropCanvas");
  const zoomRange = document.getElementById("photoZoomRange");
  const resetBtn = document.getElementById("photoCenterResetBtn");
  const cancelBtn = document.getElementById("cancelCropBtn");
  const closeBtn = document.getElementById("closeCropDialogBtn");
  const saveBtn = document.getElementById("saveCropBtn");
  const dialog = document.getElementById("photoCropDialog");

  const startDrag = (clientX, clientY) => {
    if (!cropImage) return;
    cropState.dragging = true;
    cropState.startX = clientX - cropState.offsetX;
    cropState.startY = clientY - cropState.offsetY;
  };

  const moveDrag = (clientX, clientY) => {
    if (!cropState.dragging || !cropImage) return;
    cropState.offsetX = clientX - cropState.startX;
    cropState.offsetY = clientY - cropState.startY;
    clampCropOffsets();
    drawCropPreview();
  };

  const endDrag = () => {
    cropState.dragging = false;
  };

  canvas.addEventListener("mousedown", (e) => startDrag(e.clientX, e.clientY));
  window.addEventListener("mousemove", (e) => moveDrag(e.clientX, e.clientY));
  window.addEventListener("mouseup", endDrag);

  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 1) {
        e.preventDefault();
        startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: false },
  );
  window.addEventListener(
    "touchmove",
    (e) => {
      if (cropState.dragging && e.touches.length === 1) {
        e.preventDefault();
        moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: false },
  );
  window.addEventListener("touchend", endDrag);

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!cropImage) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      cropState.scale = Math.min(3, Math.max(1, cropState.scale + delta));
      zoomRange.value = String(cropState.scale);
      clampCropOffsets();
      drawCropPreview();
    },
    { passive: false },
  );

  zoomRange.addEventListener("input", () => {
    cropState.scale = Number(zoomRange.value) || 1;
    clampCropOffsets();
    drawCropPreview();
  });

  resetBtn.addEventListener("click", resetCropPosition);
  cancelBtn.addEventListener("click", closeCropDialog);
  closeBtn.addEventListener("click", closeCropDialog);
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeCropDialog();
  });

  saveBtn.addEventListener("click", async () => {
    saveBtn.disabled = true;
    clearAlert(generalAlert);
    try {
      const blob = await exportCroppedBlob();
      const formData = new FormData();
      formData.append("photo", blob, "avatar.jpg");
      const result = await api.profile.updatePhoto(formData);
      graduate.photoUrl = result.photoUrl;
      graduate.visibility = "private";
      graduate.moderationStatus = "draft";
      renderProfilePhoto(graduate.photoUrl);
      renderVisibilityToggle(graduate);
      closeCropDialog();
      showAlert(generalAlert, "Foto de perfil encuadrada y guardada.", "success");
      showToast("Foto de perfil encuadrada y guardada.", "success");
    } catch (err) {
      showAlert(generalAlert, err.message || "No se pudo guardar la foto.");
    } finally {
      saveBtn.disabled = false;
    }
  });
}

function renderVisibilityToggle(graduate) {
  const box = document.getElementById("visibilityBox");
  box.innerHTML = "";

  const moderationAlertBox = document.getElementById("moderationAlertBox");
  if (moderationAlertBox) {
    moderationAlertBox.innerHTML = "";
    if (graduate.moderationStatus !== "approved" && graduate.moderationObservations) {
      moderationAlertBox.appendChild(
        el("div", { class: "alert alert-warning", style: "margin-bottom: 20px; border-left: 4px solid #f59e0b;" }, [
          el("strong", { text: "Observaciones del Administrador: " }),
          el("p", { style: "margin: 6px 0 0 0; white-space: pre-line;", text: graduate.moderationObservations })
        ])
      );
    }
  }

  // Estado de visibilidad y moderación
  let statusText = "Borrador privado";
  let badgeClass = "badge-private";

  if (graduate.visibility === "public") {
    statusText = "Ficha pública";
    badgeClass = "badge-public";
  } else if (graduate.moderationStatus === "pending_review") {
    statusText = "En revisión";
    badgeClass = "badge-pending";
  } else if (graduate.moderationStatus === "observed") {
    statusText = "Con observaciones";
    badgeClass = "badge-observed";
  }

  const badge = el("span", {
    class: `badge ${badgeClass}`,
    text: statusText,
  });
  box.appendChild(badge);

  const previewProfileBtnText = document.getElementById("previewProfileBtnText");
  if (previewProfileBtnText) {
    previewProfileBtnText.textContent = graduate.visibility === "public" ? "Ver ficha pública" : "Previsualizar ficha";
  }

  // Botón "Solicitar publicar ficha"
  const isPending = graduate.moderationStatus === "pending_review";
  const isPublic = graduate.visibility === "public";
  const isObserved = graduate.moderationStatus === "observed";

  let btnText = "Solicitar publicar ficha";
  if (isPublic) {
    btnText = "Ocultar ficha del directorio";
  } else if (isObserved) {
    btnText = "Re-enviar para revisión";
  }

  // Importante: aunque la ficha esté en revisión, el egresado puede volver a
  // solicitar la publicación si realizó nuevos cambios. Solo se bloquea
  // temporalmente mientras la petición está en curso.
  const toggleBtn = el("button", {
    class: `btn ${isPublic ? "btn-secondary" : "btn-primary"}`,
    style: "margin-left:10px;",
    text: btnText,
    title: isPending
      ? "Tu ficha está en revisión. Si hiciste cambios, puedes volver a enviarla."
      : "",
  });
  toggleBtn.disabled = false;

  toggleBtn.addEventListener("click", async () => {
    if (isPublic) {
      toggleBtn.disabled = true;
      try {
        const updated = await api.profile.setVisibility("private");
        graduate.visibility = updated.visibility;
        graduate.moderationStatus = "draft";
        renderVisibilityToggle(graduate);
        showToast("Ficha oculta y participación en Comunidad suspendida hasta aprobar la ficha.", "info");
      } catch (err) {
        showAlert(document.getElementById("generalAlert"), err.message || "Error al cambiar visibilidad.");
      } finally {
        toggleBtn.disabled = false;
      }
      return;
    }

    // Solicitar publicación
    toggleBtn.disabled = true;
    try {
      showToast("Solicitando revisión de publicación al administrador...", "info", 5000);
      const res = await api.profile.requestPublish();
      graduate.moderationStatus = "pending_review";
      renderVisibilityToggle(graduate);
      showToast(res.message || "Solicitud de publicación enviada con éxito.", "success", 6000);
    } catch (err) {
      showAlert(document.getElementById("generalAlert"), err.message || "No se pudo solicitar la publicación.");
      toggleBtn.disabled = false;
    }
  });

  box.appendChild(toggleBtn);
}

function renderSpecializedTechChips(container, items, selectedSet) {
  container.innerHTML = "";
  const specialtyNames = {
    software: "💻 Software y Programación",
    hardware: "🔌 Hardware y Ensamblaje",
    networks: "🌐 Redes y Comunicaciones",
    documentation: "📄 Documentación y Gestión",
  };

  const groups = {
    software: [],
    hardware: [],
    networks: [],
    documentation: [],
  };

  for (const item of items) {
    const spec = item.specialty || "software";
    if (!groups[spec]) groups[spec] = [];
    groups[spec].push(item);
  }

  for (const [key, list] of Object.entries(groups)) {
    if (!list.length) continue;
    const available = list.filter((item) => !selectedSet.has(item.id));
    const selected = list.filter((item) => selectedSet.has(item.id));

    const groupBlock = el("div", { class: "tech-specialty-group", style: "margin-bottom: 18px;" });
    groupBlock.appendChild(el("h4", { class: "tech-specialty-title", text: specialtyNames[key] || key }));

    const select = el("select", { class: "category-skill-select" });
    select.appendChild(
      el("option", {
        value: "",
        text:
          available.length > 0
            ? `+ Agregar habilidad de ${specialtyNames[key].replace(/^[^\s]+\s/, "")}...`
            : "Todas las habilidades de esta categoría fueron agregadas",
      })
    );
    for (const item of available) {
      select.appendChild(el("option", { value: item.id, text: item.name }));
    }
    select.disabled = available.length === 0;

    select.addEventListener("change", () => {
      if (select.value) {
        selectedSet.add(select.value);
        clearAlert(document.getElementById("generalAlert"));
        renderSpecializedTechChips(container, items, selectedSet);
        emitDashboardFormChanged();
      }
    });

    groupBlock.appendChild(select);

    const chipsWrap = el("div", { class: "chip-group", style: "margin-top: 10px;" });
    if (selected.length === 0) {
      chipsWrap.appendChild(
        el("span", {
          class: "hint",
          style: "font-size: 0.84rem;",
          text: "Ninguna habilidad seleccionada en esta categoría.",
        })
      );
    } else {
      for (const item of selected) {
        const chip = el(
          "button",
          {
            type: "button",
            class: "chip selected skill-chip-removable",
            title: `Quitar ${item.name}`,
          },
          [
            el("span", { text: item.name }),
            el("span", { class: "chip-remove-icon", text: "✕" }),
          ]
        );
        chip.addEventListener("click", () => {
          selectedSet.delete(item.id);
          clearAlert(document.getElementById("generalAlert"));
          renderSpecializedTechChips(container, items, selectedSet);
          emitDashboardFormChanged();
        });
        chipsWrap.appendChild(chip);
      }
    }

    groupBlock.appendChild(chipsWrap);
    container.appendChild(groupBlock);
  }
}

function renderChips(container, items, selectedSet) {
  container.innerHTML = "";
  const available = items.filter((item) => !selectedSet.has(item.id));
  const selected = items.filter((item) => selectedSet.has(item.id));

  const select = el("select", { class: "category-skill-select" });
  select.appendChild(
    el("option", {
      value: "",
      text:
        available.length > 0
          ? "+ Agregar habilidad personal..."
          : "Todas las habilidades personales fueron agregadas",
    })
  );
  for (const item of available) {
    select.appendChild(el("option", { value: item.id, text: item.name }));
  }
  select.disabled = available.length === 0;

  select.addEventListener("change", () => {
    if (select.value) {
      selectedSet.add(select.value);
      clearAlert(document.getElementById("generalAlert"));
      renderChips(container, items, selectedSet);
      emitDashboardFormChanged();
    }
  });

  container.appendChild(select);

  const chipsWrap = el("div", { class: "chip-group", style: "margin-top: 10px;" });
  if (selected.length === 0) {
    chipsWrap.appendChild(
      el("span", {
        class: "hint",
        style: "font-size: 0.84rem;",
        text: "Ninguna habilidad personal seleccionada aún.",
      })
    );
  } else {
    for (const item of selected) {
      const chip = el(
        "button",
        {
          type: "button",
          class: "chip selected skill-chip-removable",
          title: `Quitar ${item.name}`,
        },
        [
          el("span", { text: item.name }),
          el("span", { class: "chip-remove-icon", text: "✕" }),
        ]
      );
      chip.addEventListener("click", () => {
        selectedSet.delete(item.id);
        clearAlert(document.getElementById("generalAlert"));
        renderChips(container, items, selectedSet);
        emitDashboardFormChanged();
      });
      chipsWrap.appendChild(chip);
    }
  }
  container.appendChild(chipsWrap);
}

const EXPERIENCE_MONTHS = [
  { value: "01", label: "01 - Enero" },
  { value: "02", label: "02 - Febrero" },
  { value: "03", label: "03 - Marzo" },
  { value: "04", label: "04 - Abril" },
  { value: "05", label: "05 - Mayo" },
  { value: "06", label: "06 - Junio" },
  { value: "07", label: "07 - Julio" },
  { value: "08", label: "08 - Agosto" },
  { value: "09", label: "09 - Septiembre" },
  { value: "10", label: "10 - Octubre" },
  { value: "11", label: "11 - Noviembre" },
  { value: "12", label: "12 - Diciembre" },
];

function createMonthYearControl(initialIsoDate = "") {
  const monthSelect = el("select", { "aria-label": "Mes" }, [
    el("option", { value: "", text: "Mes..." }),
    ...EXPERIENCE_MONTHS.map((m) => el("option", { value: m.value, text: m.label })),
  ]);

  const currentYear = Math.max(new Date().getFullYear(), 2026);
  const yearOptions = [el("option", { value: "", text: "Año..." })];
  for (let year = currentYear; year >= 1980; year -= 1) {
    yearOptions.push(el("option", { value: String(year), text: String(year) }));
  }
  const yearSelect = el("select", { "aria-label": "Año" }, yearOptions);

  if (initialIsoDate && initialIsoDate.length >= 7) {
    yearSelect.value = initialIsoDate.slice(0, 4);
    monthSelect.value = initialIsoDate.slice(5, 7);
  }

  const wrapper = el("div", { class: "month-year-picker" }, [monthSelect, yearSelect]);

  return {
    wrapper,
    monthSelect,
    yearSelect,
    setFromIso(isoDate) {
      if (isoDate && isoDate.length >= 7) {
        yearSelect.value = isoDate.slice(0, 4);
        monthSelect.value = isoDate.slice(5, 7);
      } else {
        yearSelect.value = "";
        monthSelect.value = "";
      }
    },
    getIsoDate() {
      if (!yearSelect.value || !monthSelect.value) return null;
      return `${yearSelect.value}-${monthSelect.value}-01`;
    },
    isIncomplete() {
      return Boolean(yearSelect.value) !== Boolean(monthSelect.value);
    },
  };
}

function experienceRow(exp = {}, defaultCategory = "work") {
  const row = el("div", { class: "card", style: "margin-bottom:10px;" });

  const currentCategory = exp.category || defaultCategory;
  const initialFormat = exp.date_format === "month" || exp.dateFormat === "month" ? "month" : "day";
  const initialStart = exp.start_date ? String(exp.start_date).slice(0, 10) : exp.startDate ? String(exp.startDate).slice(0, 10) : "";
  const initialEnd = exp.end_date ? String(exp.end_date).slice(0, 10) : exp.endDate ? String(exp.endDate).slice(0, 10) : "";

  const categorySelect = el("select", {}, [
    el("option", { value: "work", text: "Experiencia laboral" }),
    el("option", { value: "academic", text: "Experiencia académica" }),
    el("option", { value: "pre_graduate", text: "Experiencia pre-graduación (vida universitaria)" }),
  ]);
  categorySelect.value = currentCategory;

  const positionInput = el("input", { type: "text", placeholder: "Puesto o Rol desempeñado", value: exp.position || "" });
  const orgInput = el("input", { type: "text", placeholder: "Organización, Empresa o Institución", value: exp.organization || "" });

  const formatSelect = el("select", {}, [
    el("option", { value: "day", text: "Día / Mes / Año" }),
    el("option", { value: "month", text: "Mes / Año" }),
  ]);
  formatSelect.value = initialFormat;

  const startDateInput = el("input", { type: "date", value: initialStart });
  const endDateInput = el("input", { type: "date", value: initialEnd });

  const startMonthYear = createMonthYearControl(initialStart);
  const endMonthYear = createMonthYearControl(initialEnd);

  function updateDateMinConstraint() {
    if (startDateInput.value) {
      endDateInput.min = startDateInput.value;
      if (endDateInput.value && endDateInput.value < startDateInput.value) {
        endDateInput.value = "";
      }
    } else {
      endDateInput.removeAttribute("min");
    }
  }

  function updateEndMonthYearLimits() {
    const startY = Number(startMonthYear.yearSelect.value);
    const startM = Number(startMonthYear.monthSelect.value);
    const currentEndY = Number(endMonthYear.yearSelect.value);

    // 1. Ocultar años menores al año de inicio en el selector de fin
    for (const opt of endMonthYear.yearSelect.options) {
      if (!opt.value) continue;
      const optY = Number(opt.value);
      if (startY && optY < startY) {
        opt.hidden = true;
        opt.disabled = true;
      } else {
        opt.hidden = false;
        opt.disabled = false;
      }
    }
    if (startY && currentEndY && currentEndY < startY) {
      endMonthYear.yearSelect.value = "";
    }

    // 2. Ocultar meses menores si el año de fin es igual al año de inicio
    const endY = Number(endMonthYear.yearSelect.value);
    for (const opt of endMonthYear.monthSelect.options) {
      if (!opt.value) continue;
      const optM = Number(opt.value);
      if (startY && endY && endY === startY && startM && optM < startM) {
        opt.hidden = true;
        opt.disabled = true;
      } else {
        opt.hidden = false;
        opt.disabled = false;
      }
    }
    if (startY && endY && endY === startY && startM && Number(endMonthYear.monthSelect.value) < startM) {
      endMonthYear.monthSelect.value = "";
    }
  }

  startDateInput.addEventListener("change", updateDateMinConstraint);
  startDateInput.addEventListener("input", updateDateMinConstraint);

  startMonthYear.yearSelect.addEventListener("change", updateEndMonthYearLimits);
  startMonthYear.monthSelect.addEventListener("change", updateEndMonthYearLimits);
  endMonthYear.yearSelect.addEventListener("change", updateEndMonthYearLimits);

  updateDateMinConstraint();
  updateEndMonthYearLimits();

  function syncVisibility(mode, syncValues = false) {
    if (mode === "month") {
      if (syncValues) {
        if (startDateInput.value) startMonthYear.setFromIso(startDateInput.value);
        if (endDateInput.value) endMonthYear.setFromIso(endDateInput.value);
      }
      startDateInput.hidden = true;
      endDateInput.hidden = true;
      startMonthYear.wrapper.hidden = false;
      endMonthYear.wrapper.hidden = false;
    } else {
      if (syncValues) {
        const startIso = startMonthYear.getIsoDate();
        if (startIso && (!startDateInput.value || startDateInput.value.slice(0, 7) !== startIso.slice(0, 7))) {
          startDateInput.value = startIso;
        }
        const endIso = endMonthYear.getIsoDate();
        if (endIso && (!endDateInput.value || endDateInput.value.slice(0, 7) !== endIso.slice(0, 7))) {
          endDateInput.value = endIso;
        }
      }
      startDateInput.hidden = false;
      endDateInput.hidden = false;
      startMonthYear.wrapper.hidden = true;
      endMonthYear.wrapper.hidden = true;
    }
    updateDateMinConstraint();
    updateEndMonthYearLimits();
  }

  syncVisibility(initialFormat, false);

  formatSelect.addEventListener("change", () => {
    syncVisibility(formatSelect.value, true);
  });

  const descInput = el("textarea", { placeholder: "Descripción de actividades, logros y responsabilidades..." });
  descInput.value = exp.description || "";

  // Relación con el área de informática (Trayectoria laboral pasiva)
  const itRelation = exp.it_relation || exp.itRelation || "software_it";
  const itRelationSelect = el("select", {}, [
    el("option", { value: "software_it", text: "💻 Informática / Desarrollo de Software / Redes / IT", selected: itRelation === "software_it" }),
    el("option", { value: "related", text: "⚙️ Rol técnico en otro rubro (Área relacionada)", selected: itRelation === "related" }),
    el("option", { value: "other", text: "🏢 Otro sector o área diferente a informática", selected: itRelation === "other" }),
  ]);

  const nonItReasonVal = exp.non_it_reason || exp.nonItReason || "";
  const nonItReasonSelect = el("select", {}, [
    el("option", { value: "", text: "Selecciona el motivo principal (opcional)..." }),
    el("option", { value: "few_local_jobs", text: "Pocas ofertas locales en Yacuiba / Región", selected: nonItReasonVal === "few_local_jobs" }),
    el("option", { value: "better_salary", text: "Mejor remuneración en otro sector", selected: nonItReasonVal === "better_salary" }),
    el("option", { value: "other_interests", text: "Cambio de interés profesional o vocación", selected: nonItReasonVal === "other_interests" }),
    el("option", { value: "migration", text: "Proceso de migración / reubicación", selected: nonItReasonVal === "migration" }),
    el("option", { value: "other", text: "Otro motivo particular", selected: nonItReasonVal === "other" }),
  ]);

  const reasonGroup = el("div", { class: "form-group", style: itRelation === "other" ? "" : "display: none;" }, [
    el("label", { text: "¿Por qué trabajas fuera del área informática? (Opcional)" }),
    nonItReasonSelect,
  ]);

  itRelationSelect.addEventListener("change", () => {
    if (itRelationSelect.value === "other") {
      reasonGroup.style.display = "";
    } else {
      reasonGroup.style.display = "none";
      nonItReasonSelect.value = "";
    }
  });

  const removeBtn = el("button", { type: "button", class: "btn btn-danger", text: "Eliminar" });
  removeBtn.addEventListener("click", () => {
    row.remove();
    emitDashboardFormChanged();
  });

  row.appendChild(
    el("div", { class: "form-columns" }, [
      el("div", { class: "form-group" }, [el("label", { text: "Tipo de experiencia" }), categorySelect]),
      el("div", { class: "form-group" }, [el("label", { text: "Área de desempeño profesional" }), itRelationSelect]),
    ])
  );
  row.appendChild(reasonGroup);
  row.appendChild(
    el("div", { class: "form-columns" }, [
      el("div", { class: "form-group" }, [el("label", { text: "Puesto o Rol *" }), positionInput]),
      el("div", { class: "form-group" }, [el("label", { text: "Organización o Empresa *" }), orgInput]),
    ])
  );
  row.appendChild(
    el("div", { class: "experience-dates-grid" }, [
      el("div", { class: "form-group" }, [el("label", { text: "Formato de fecha" }), formatSelect]),
      el("div", { class: "form-group" }, [
        el("label", { text: "Inicio" }),
        startDateInput,
        startMonthYear.wrapper,
      ]),
      el("div", { class: "form-group" }, [
        el("label", { text: "Fin (vacío si es actual)" }),
        endDateInput,
        endMonthYear.wrapper,
      ]),
    ])
  );
  row.appendChild(el("div", { class: "form-group" }, [el("label", { text: "Descripción" }), descInput]));
  row.appendChild(el("div", { class: "dashboard-row-footer" }, [removeBtn]));

  row._getData = () => {
    const mode = formatSelect.value === "month" ? "month" : "day";
    const startDate = mode === "month" ? startMonthYear.getIsoDate() : startDateInput.value || null;
    const endDate = mode === "month" ? endMonthYear.getIsoDate() : endDateInput.value || null;
    const incompleteDate =
      mode === "month" && (startMonthYear.isIncomplete() || endMonthYear.isIncomplete());

    return {
      category: categorySelect.value,
      position: positionInput.value.trim(),
      organization: orgInput.value.trim(),
      itRelation: itRelationSelect.value,
      nonItReason: itRelationSelect.value === "other" && nonItReasonSelect.value ? nonItReasonSelect.value : null,
      dateFormat: mode,
      startDate,
      endDate,
      isCurrent: !endDate,
      description: descInput.value.trim() || null,
      _incompleteDate: incompleteDate,
    };
  };

  return row;
}

function projectRow(project = {}) {
  const row = el("div", { class: "card", style: "margin-bottom:10px;" });

  const titleInput = el("input", { type: "text", placeholder: "Título del proyecto", value: project.title || "" });
  const descInput = el("textarea", { placeholder: "Descripción de lo realizado en el proyecto" });
  descInput.value = project.description || "";
  const urlInput = el("input", {
    type: "text",
    placeholder: "http://... o https://... (admite URLs sin certificación SSL)",
    value: project.url || "",
  });
  const repoInput = el("input", {
    type: "text",
    placeholder: "http://... o https://github.com/...",
    value: project.repository_url || project.repositoryUrl || "",
  });

  const removeBtn = el("button", { type: "button", class: "btn btn-danger", text: "Eliminar" });
  removeBtn.addEventListener("click", () => {
    row.remove();
    emitDashboardFormChanged();
  });

  row.appendChild(
    el("div", { class: "form-columns" }, [
      el("div", { class: "form-group" }, [el("label", { text: "Título *" }), titleInput]),
      el("div", { class: "form-group" }, [el("label", { text: "Repositorio de código" }), repoInput]),
    ])
  );
  row.appendChild(el("div", { class: "form-group" }, [
    el("label", { text: "URL del proyecto (demo / sitio web)" }),
    urlInput,
    el("small", {
      class: "hint",
      style: "font-size: 0.76rem; color: #64748b; display: block; margin-top: 3px;",
      text: "ℹ️ Admite enlaces con http:// (sin certificado SSL), https:// o dominios directos.",
    }),
  ]));
  row.appendChild(el("div", { class: "form-group" }, [el("label", { text: "Descripción" }), descInput]));
  row.appendChild(el("div", { class: "dashboard-row-footer" }, [removeBtn]));

  row._getData = () => ({
    title: titleInput.value.trim(),
    description: descInput.value.trim() || null,
    url: urlInput.value.trim() || null,
    repositoryUrl: repoInput.value.trim() || null,
  });

  return row;
}

function certificateRow(cert = {}, generalAlert) {
  const row = el("div", { class: "card certificate-row", style: "margin-bottom:10px;" });

  let currentFileUrl = cert.file_url || cert.fileUrl || null;
  let currentFileName = cert.file_name || cert.fileName || null;

  const formationSelect = el("select", {}, [
    el("option", { value: "doctorate", text: "Doctorado" }),
    el("option", { value: "master", text: "Maestría" }),
    el("option", { value: "specialty", text: "Especialidad" }),
    el("option", { value: "diploma", text: "Diplomado" }),
    el("option", { value: "bachelor", text: "Licenciatura" }),
    el("option", { value: "courses", text: "Cursos / Certificaciones" }),
    el("option", { value: "other", text: "Otros" }),
  ]);
  formationSelect.value = cert.formation_type || cert.formationType || "courses";

  const titleInput = el("input", {
    type: "text",
    placeholder: "Ej: Licenciatura en Informática / Maestría en Software",
    value: cert.title || "",
  });
  const issuerInput = el("input", {
    type: "text",
    placeholder: "Ej: Universidad Autónoma Juan Misael Saracho / Coursera",
    value: cert.issuer || "",
  });
  const issueDateValue = cert.issue_date ? String(cert.issue_date).slice(0, 10) : cert.issueDate || "";
  const issueDateInput = el("input", { type: "date", value: issueDateValue });
  const credentialUrlInput = el("input", {
    type: "text",
    placeholder: "http://... o https://...",
    value: cert.credential_url || cert.credentialUrl || "",
  });

  const fileInput = el("input", {
    type: "file",
    accept: "application/pdf,image/jpeg,image/png,image/webp",
    hidden: "hidden",
  });
  const uploadBtn = el("button", {
    type: "button",
    class: "btn btn-secondary",
    text: currentFileUrl ? "Cambiar archivo digital" : "Subir certificado digital (PDF o imagen)",
  });
  const fileStatus = el("div", { class: "certificate-file-status" });

  function renderFileStatus() {
    fileStatus.innerHTML = "";
    uploadBtn.textContent = currentFileUrl ? "Cambiar archivo digital" : "Subir certificado digital (PDF o imagen)";
    if (currentFileUrl) {
      const badge = el("a", {
        href: currentFileUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        class: "certificate-file-link",
        text: `Archivo adjunto: ${currentFileName || "Ver certificado digital"}`,
      });
      const clearFileBtn = el("button", {
        type: "button",
        class: "photo-remove-button",
        text: "Quitar archivo",
      });
      clearFileBtn.addEventListener("click", () => {
        currentFileUrl = null;
        currentFileName = null;
        renderFileStatus();
        emitDashboardFormChanged();
      });
      fileStatus.appendChild(badge);
      fileStatus.appendChild(clearFileBtn);
    } else {
      fileStatus.appendChild(el("span", { class: "muted", text: "Sin archivo digital adjunto." }));
    }
  }

  renderFileStatus();

  uploadBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      if (generalAlert) showAlert(generalAlert, "El certificado digital debe ser PDF, JPEG, PNG o WebP.");
      fileInput.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      if (generalAlert) showAlert(generalAlert, "El certificado digital no puede superar los 10 MB.");
      fileInput.value = "";
      return;
    }

    uploadBtn.disabled = true;
    uploadBtn.textContent = "Subiendo archivo...";
    if (generalAlert) clearAlert(generalAlert);

    try {
      const formData = new FormData();
      formData.append("certificate", file);
      const uploaded = await api.profile.uploadCertificateFile(formData);
      currentFileUrl = uploaded.fileUrl;
      currentFileName = uploaded.fileName || file.name;
      if (!titleInput.value.trim() && currentFileName) {
        titleInput.value = currentFileName.replace(/\.[^/.]+$/, "");
      }
      renderFileStatus();
      emitDashboardFormChanged();
      if (generalAlert) {
        showAlert(
          generalAlert,
          "Archivo digital cargado. Recuerda hacer clic en 'Guardar formación académica' al finalizar.",
          "success"
        );
      }
    } catch (err) {
      renderFileStatus();
      if (generalAlert) showAlert(generalAlert, err.message || "No se pudo subir el certificado digital.");
    } finally {
      uploadBtn.disabled = false;
      fileInput.value = "";
    }
  });

  const removeBtn = el("button", { type: "button", class: "btn btn-danger", text: "Eliminar" });
  removeBtn.addEventListener("click", () => {
    row.remove();
    emitDashboardFormChanged();
  });

  row.appendChild(
    el("div", { class: "certificate-row-grid" }, [
      el("div", { class: "form-group" }, [el("label", { text: "Nivel / Categoría académica *" }), formationSelect]),
      el("div", { class: "form-group" }, [el("label", { text: "Título, Grado o Certificado *" }), titleInput]),
      el("div", { class: "form-group" }, [el("label", { text: "Institución emisora" }), issuerInput]),
      el("div", { class: "form-group" }, [
        el("label", { text: "Fecha de emisión / obtención (Opcional)" }),
        issueDateInput,
        el("small", {
          class: "hint",
          style: "font-size: 0.76rem; color: #005596; display: block; margin-top: 3px;",
          text: "ℹ️ Si no ingresas fecha, se mostrará con la etiqueta (En curso) en tu perfil.",
        }),
      ]),
      el("div", { class: "form-group" }, [el("label", { text: "URL de credencial (opcional)" }), credentialUrlInput]),
    ])
  );

  row.appendChild(
    el("div", { class: "form-group certificate-upload-box" }, [
      el("label", { text: "Certificado o Título en digital (PDF o imagen) - Opcional" }),
      el("div", { class: "certificate-upload-controls" }, [uploadBtn, fileStatus, fileInput]),
    ])
  );

  row.appendChild(el("div", { class: "certificate-row-footer" }, [removeBtn]));

  row._getData = () => ({
    formationType: formationSelect.value,
    title: titleInput.value.trim(),
    issuer: issuerInput.value.trim() || null,
    issueDate: issueDateInput.value || null,
    credentialUrl: credentialUrlInput.value.trim() || null,
    fileUrl: currentFileUrl || null,
    fileName: currentFileName || null,
  });

  return row;
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireSession();
  if (!user) return;
  await renderTopbar(user);

  const generalAlert = document.getElementById("generalAlert");
  let graduate;

  try {
    graduate = await api.profile.get();
  } catch (err) {
    showAlert(generalAlert, err.message || "No se pudo cargar tu ficha.");
    return;
  }

  function markProfileAsDraft() {
    if (!graduate) return;
    graduate.visibility = "private";
    graduate.moderationStatus = "draft";
    renderVisibilityToggle(graduate);
  }

  function notifySaveSuccess(message) {
    showAlert(generalAlert, message, "success");
    showToast(message, "success", 4500);
  }

  function notifySaveError(err, fallbackMessage = "No se pudieron guardar los cambios.") {
    const message = (err && err.message) ? err.message : fallbackMessage;
    showAlert(generalAlert, message, "danger");
    showToast(message, "error", 6500);
  }

  fillProfileForm(graduate, user);
  renderProfilePhoto(graduate.photoUrl);
  renderVisibilityToggle(graduate);
  setupPhotoCropEvents(graduate, generalAlert);

  const photoFileInput = document.getElementById("photoFileInput");
  const photoSelectBtn = document.getElementById("photoSelectBtn");
  const photoFrameExistingBtn = document.getElementById("photoFrameExistingBtn");
  const photoRemoveBtn = document.getElementById("photoRemoveBtn");

  photoSelectBtn.addEventListener("click", () => photoFileInput.click());
  photoFileInput.addEventListener("change", async () => {
    const file = photoFileInput.files[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showAlert(generalAlert, "Selecciona una imagen JPEG, PNG o WebP.");
      photoFileInput.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showAlert(generalAlert, "La foto no puede superar los 5 MB.");
      photoFileInput.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageForCrop(objectUrl, false);
      openCropDialogWithImage(img);
    } catch (err) {
      showAlert(generalAlert, err.message || "No se pudo abrir la imagen.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      photoFileInput.value = "";
    }
  });

  if (photoFrameExistingBtn) {
    photoFrameExistingBtn.addEventListener("click", async () => {
      if (!graduate.photoUrl) return;
      photoFrameExistingBtn.disabled = true;
      clearAlert(generalAlert);
      try {
        const isExternal = /^https?:\/\//i.test(graduate.photoUrl);
        const img = await loadImageForCrop(graduate.photoUrl, isExternal);
        openCropDialogWithImage(img);
      } catch (err) {
        showAlert(generalAlert, err.message || "No se pudo cargar la foto actual para encuadrar.");
      } finally {
        photoFrameExistingBtn.disabled = false;
      }
    });
  }

  photoRemoveBtn.addEventListener("click", async () => {
    photoRemoveBtn.disabled = true;
    try {
      await api.profile.removePhoto();
      graduate.photoUrl = null;
      graduate.visibility = "private";
      graduate.moderationStatus = "draft";
      renderProfilePhoto(null);
      renderVisibilityToggle(graduate);
      notifySaveSuccess("Foto de perfil quitada.");
    } catch (err) {
      notifySaveError(err, "No se pudo quitar la foto.");
    } finally {
      photoRemoveBtn.disabled = false;
    }
  });

  selectedTechnologies = new Set((graduate.technologies || []).map((t) => t.id));
  selectedSoftSkills = new Set((graduate.softSkills || []).map((s) => s.id));

  try {
    [allTechnologies, allSoftSkills, allLanguages] = await Promise.all([
      api.catalogs.technologies(),
      api.catalogs.softSkills(),
      api.catalogs.languages(),
    ]);
  } catch {
    allTechnologies = [];
    allSoftSkills = [];
    allLanguages = [];
  }

  renderSpecializedTechChips(document.getElementById("technologiesChips"), allTechnologies, selectedTechnologies);
  renderChips(document.getElementById("softSkillsChips"), allSoftSkills, selectedSoftSkills);

  // --- Redes profesionales dinámicas ---
  const addSocialBtn = document.getElementById("addSocialLinkBtn");
  const addSocialBottomBtn = document.getElementById("addSocialLinkBottomBtn");
  const socialList = document.getElementById("socialLinksList");
  const appendSocialRow = () => {
    if (socialList) {
      socialList.appendChild(socialLinkRow({ type: "linkedin", url: "" }));
      emitDashboardFormChanged();
    }
  };
  addSocialBtn?.addEventListener("click", appendSocialRow);
  addSocialBottomBtn?.addEventListener("click", appendSocialRow);

  // --- Informacion general ---
  document.getElementById("profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(generalAlert);

    const firstName = document.getElementById("firstName").value.trim();
    const lastName = document.getElementById("lastName").value.trim();
    const phone = document.getElementById("contactPhone").value.trim() || null;
    const personalEmail = document.getElementById("personalEmail").value.trim();
    const institutionalEmail = document.getElementById("institutionalEmail").value.trim() || null;

    if (!firstName || !lastName) {
      notifySaveError(new Error("Campo con error: Nombres y apellidos son obligatorios."));
      (!firstName ? document.getElementById("firstName") : document.getElementById("lastName"))?.focus();
      return;
    }

    if (!personalEmail) {
      notifySaveError(new Error("Campo con error: Correo personal: El correo personal / profesional es obligatorio."));
      document.getElementById("personalEmail")?.focus();
      return;
    }

    const socialRows = [...socialList.children].map((row) => row._getData && row._getData()).filter(Boolean);
    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      await api.profile.update({
        firstName,
        lastName,
        graduationYear: Number(document.getElementById("graduationYear").value) || undefined,
        graduationMonth: document.getElementById("graduationMonth")?.value ? Number(document.getElementById("graduationMonth").value) : null,
        currentRole: document.getElementById("currentRole").value || null,
        professionalSummary: document.getElementById("professionalSummary").value || null,
        phone,
        personalEmail,
        institutionalEmail,
        professionalLinks: socialRows,
        technologyIds: [...selectedTechnologies],
        softSkillIds: [...selectedSoftSkills],
      });
      markProfileAsDraft();
      markStepSaved(0);
      notifySaveSuccess("Información general y canales de contacto guardados.");
    } catch (err) {
      notifySaveError(err, "No se pudo guardar la información.");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // --- Habilidades tecnicas / habilidades personales ---
  document.getElementById("saveTechnologiesBtn").addEventListener("click", async () => {
    try {
      await api.profile.setTechnologies([...selectedTechnologies]);
      markProfileAsDraft();
      markStepSaved("tech");
      notifySaveSuccess("Habilidades técnicas guardadas.");
    } catch (err) {
      notifySaveError(err, "No se pudieron guardar las habilidades técnicas.");
    }
  });

  document.getElementById("saveSoftSkillsBtn").addEventListener("click", async () => {
    try {
      await api.profile.setSoftSkills([...selectedSoftSkills]);
      markProfileAsDraft();
      markStepSaved("soft");
      notifySaveSuccess("Habilidades personales guardadas.");
    } catch (err) {
      notifySaveError(err, "No se pudieron guardar las habilidades personales.");
    }
  });

  // --- Idiomas ---
  const languagesList = document.getElementById("languagesList");
  const addLanguageBtn = document.getElementById("addLanguageBtn");
  const saveLanguagesBtn = document.getElementById("saveLanguagesBtn");

  if (languagesList) {
    const existingLangs = graduate.languages || [];
    if (existingLangs.length > 0) {
      for (const lang of existingLangs) {
        languagesList.appendChild(languageRow(lang));
      }
    } else {
      languagesList.appendChild(languageRow({}));
    }

    const appendLangRow = () => {
      languagesList.appendChild(languageRow({}));
      emitDashboardFormChanged();
    };
    addLanguageBtn?.addEventListener("click", appendLangRow);
    document.getElementById("addLanguageBottomBtn")?.addEventListener("click", appendLangRow);

    saveLanguagesBtn?.addEventListener("click", async () => {
      clearAlert(generalAlert);
      const rowsData = [...languagesList.children].map((row) => row._getData()).filter(Boolean);
      const uniqueLangs = new Set();
      for (const item of rowsData) {
        if (uniqueLangs.has(item.languageId)) {
          notifySaveError(new Error("Campo con error: Idiomas: No puedes agregar el mismo idioma más de una vez."));
          return;
        }
        uniqueLangs.add(item.languageId);
      }

      try {
        await api.profile.setLanguages(rowsData);
        markProfileAsDraft();
        markStepSaved(2);
        notifySaveSuccess("Idiomas guardados exitosamente.");
      } catch (err) {
        notifySaveError(err, "No se pudieron guardar los idiomas.");
      }
    });
  }

  // --- Experiencias (Laboral, Académica y Pre-egreso) ---
  const workList = document.getElementById("experiencesWorkList");
  const academicList = document.getElementById("experiencesAcademicList");
  const preGraduateList = document.getElementById("experiencesPreGraduateList");
  const expTabButtons = [...document.querySelectorAll(".dashboard-exp-tab")];
  const expTabPanels = [...document.querySelectorAll("[data-exp-panel]")];

  function activateExperienceTab(tabName) {
    expTabButtons.forEach((btn) => {
      const isTarget = btn.dataset.expTab === tabName;
      btn.classList.toggle("is-active", isTarget);
      btn.setAttribute("aria-selected", isTarget ? "true" : "false");
    });
    expTabPanels.forEach((panel) => {
      panel.hidden = panel.dataset.expPanel !== tabName;
    });
  }

  function updateExperienceTabCounts() {
    const counts = {
      work: workList ? workList.children.length : 0,
      academic: academicList ? academicList.children.length : 0,
      pre_graduate: preGraduateList ? preGraduateList.children.length : 0,
    };
    Object.entries(counts).forEach(([key, count]) => {
      const elCount = document.getElementById(`expTabCount-${key}`);
      if (elCount) elCount.textContent = String(count);
    });
  }

  expTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => activateExperienceTab(btn.dataset.expTab));
  });

  for (const exp of graduate.experiences || []) {
    const cat = exp.category || "work";
    if (cat === "academic") {
      academicList.appendChild(experienceRow(exp, "academic"));
    } else if (cat === "pre_graduate") {
      preGraduateList.appendChild(experienceRow(exp, "pre_graduate"));
    } else {
      workList.appendChild(experienceRow(exp, "work"));
    }
  }
  updateExperienceTabCounts();

  const addWorkExp = () => {
    activateExperienceTab("work");
    workList.appendChild(experienceRow({}, "work"));
    emitDashboardFormChanged();
  };
  const addAcademicExp = () => {
    activateExperienceTab("academic");
    academicList.appendChild(experienceRow({}, "academic"));
    emitDashboardFormChanged();
  };
  const addPreGraduateExp = () => {
    activateExperienceTab("pre_graduate");
    preGraduateList.appendChild(experienceRow({}, "pre_graduate"));
    emitDashboardFormChanged();
  };

  document.getElementById("addWorkExpBtn")?.addEventListener("click", addWorkExp);
  document.getElementById("addWorkExpBottomBtn")?.addEventListener("click", addWorkExp);
  document.getElementById("addAcademicExpBtn")?.addEventListener("click", addAcademicExp);
  document.getElementById("addAcademicExpBottomBtn")?.addEventListener("click", addAcademicExp);
  document.getElementById("addPreGraduateExpBtn")?.addEventListener("click", addPreGraduateExp);
  document.getElementById("addPreGraduateExpBottomBtn")?.addEventListener("click", addPreGraduateExp);

  document.getElementById("saveExperiencesBtn").addEventListener("click", async () => {
    clearAlert(generalAlert);
    const allRows = [
      ...workList.children,
      ...academicList.children,
      ...preGraduateList.children,
    ];
    const rawRows = allRows.map((row) => ({
      tab: row.closest("[data-exp-panel]")?.dataset.expPanel || "work",
      data: row._getData(),
    }));
    const nonEmptyRows = rawRows.filter(
      ({ data: exp }) => exp.position || exp.organization || exp.startDate || exp.endDate || exp.description || exp._incompleteDate
    );

    for (let i = 0; i < nonEmptyRows.length; i++) {
      const { tab, data: exp } = nonEmptyRows[i];
      const indexNum = i + 1;
      if (!exp.position || !exp.organization) {
        activateExperienceTab(tab);
        notifySaveError(new Error(`Campo con error: Experiencia #${indexNum}: Debes indicar tanto el puesto o rol como la organización.`));
        return;
      }
      if (exp._incompleteDate) {
        activateExperienceTab(tab);
        notifySaveError(new Error(`Campo con error: Experiencia #${indexNum}: Si usas el formato Mes / Año, debes seleccionar tanto el mes como el año.`));
        return;
      }
      if (exp.startDate && exp.endDate && exp.endDate < exp.startDate) {
        activateExperienceTab(tab);
        notifySaveError(new Error(`Campo con error: Experiencia #${indexNum} (Fecha de fin): La fecha de fin no puede ser anterior a la fecha de inicio.`));
        return;
      }
    }

    const experiences = nonEmptyRows.map(({ data: { _incompleteDate, ...rest } }) => rest);
    try {
      await api.profile.setExperiences(experiences);
      markProfileAsDraft();
      markStepSaved(3);
      notifySaveSuccess("Experiencias guardadas correctamente.");
    } catch (err) {
      notifySaveError(err, "No se pudieron guardar las experiencias.");
    }
  });

  // --- Proyectos ---
  const projectsList = document.getElementById("projectsList");
  for (const project of graduate.projects || []) {
    projectsList.appendChild(projectRow(project));
  }
  const appendProject = () => {
    projectsList.appendChild(projectRow());
    emitDashboardFormChanged();
  };
  document.getElementById("addProjectBtn")?.addEventListener("click", appendProject);
  document.getElementById("addProjectBottomBtn")?.addEventListener("click", appendProject);

  document.getElementById("saveProjectsBtn").addEventListener("click", async () => {
    clearAlert(generalAlert);
    const projects = [...projectsList.children].map((row) => row._getData());
    for (let i = 0; i < projects.length; i++) {
      const p = projects[i];
      if (!p.title) {
        notifySaveError(new Error(`Campo con error: Proyectos #${i + 1} (Título): El título del proyecto es obligatorio.`));
        return;
      }
    }
    try {
      await api.profile.setProjects(projects);
      markProfileAsDraft();
      markStepSaved(4);
      notifySaveSuccess("Proyectos guardados.");
    } catch (err) {
      notifySaveError(err, "No se pudieron guardar los proyectos.");
    }
  });

  // --- Certificados ---
  const certificatesList = document.getElementById("certificatesList");
  const existingCertificates = graduate.certificates || [];
  if (existingCertificates.length > 0) {
    for (const cert of existingCertificates) {
      certificatesList.appendChild(certificateRow(cert, generalAlert));
    }
  } else {
    certificatesList.appendChild(certificateRow({}, generalAlert));
  }

  const appendCertificate = () => {
    certificatesList.appendChild(certificateRow({}, generalAlert));
    emitDashboardFormChanged();
  };
  document.getElementById("addCertificateBtn")?.addEventListener("click", appendCertificate);
  document.getElementById("addCertificateTopBtn")?.addEventListener("click", appendCertificate);

  document.getElementById("saveCertificatesBtn").addEventListener("click", async () => {
    clearAlert(generalAlert);
    const rowsData = [...certificatesList.children].map((row) => row._getData());
    const nonEmptyRows = rowsData.filter(
      (c) => c.title || c.issuer || c.issueDate || c.credentialUrl || c.fileUrl
    );
    for (let i = 0; i < nonEmptyRows.length; i++) {
      const c = nonEmptyRows[i];
      if (!c.title) {
        notifySaveError(new Error(`Campo con error: Formación académica #${i + 1} (Título): Cada certificado o grado debe tener un nombre o título.`));
        return;
      }
    }

    try {
      await api.profile.setCertificates(nonEmptyRows);
      markProfileAsDraft();
      markStepSaved(5);
      notifySaveSuccess("Formación académica guardada.");
    } catch (err) {
      notifySaveError(err, "No se pudo guardar la formación académica.");
    }
  });

  // --- Modal y Guardado Global de Todas las Modificaciones ---
  const saveAllSectionsBtn = document.getElementById("saveAllSectionsBtn");
  const saveAllSectionsBtnLabel = document.getElementById("saveAllSectionsBtnLabel");
  const saveOptionsModal = document.getElementById("saveOptionsModal");
  const closeSaveOptionsModalBtn = document.getElementById("closeSaveOptionsModalBtn");
  const cancelSaveOptionsBtn = document.getElementById("cancelSaveOptionsBtn");
  const confirmSaveAndPublishBtn = document.getElementById("confirmSaveAndPublishBtn");
  const confirmSavePrivateBtn = document.getElementById("confirmSavePrivateBtn");

  const closeSaveModal = () => {
    if (!saveOptionsModal || saveOptionsModal.hidden) return;
    saveOptionsModal.hidden = true;
    saveAllSectionsBtn?.focus();
  };

  if (saveAllSectionsBtn && saveOptionsModal) {
    saveAllSectionsBtn.addEventListener("click", () => {
      saveOptionsModal.hidden = false;
      confirmSavePrivateBtn?.focus();
    });
    saveOptionsModal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSaveModal();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = [...saveOptionsModal.querySelectorAll("button:not([disabled])")];
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    });
    closeSaveOptionsModalBtn?.addEventListener("click", closeSaveModal);
    cancelSaveOptionsBtn?.addEventListener("click", closeSaveModal);
    saveOptionsModal.addEventListener("click", (e) => {
      if (e.target === saveOptionsModal) closeSaveModal();
    });
  }

  async function executeGlobalSave({ requestReview = false } = {}) {
    closeSaveModal();
    clearAlert(generalAlert);
    if (saveAllSectionsBtn) saveAllSectionsBtn.disabled = true;
    const originalText = saveAllSectionsBtnLabel ? saveAllSectionsBtnLabel.textContent : "";
    if (saveAllSectionsBtnLabel) {
      saveAllSectionsBtnLabel.textContent = requestReview
        ? "⏳ Guardando y solicitando revisión..."
        : "⏳ Guardando toda la ficha...";
    }

    try {
      // 1. Datos generales y canales de contacto
      const firstNameVal = document.getElementById("firstName").value.trim();
      const lastNameVal = document.getElementById("lastName").value.trim();
      const phone = document.getElementById("contactPhone").value.trim() || null;
      const personalEmail = document.getElementById("personalEmail").value.trim();
      const institutionalEmail = document.getElementById("institutionalEmail").value.trim() || null;

      if (!firstNameVal || !lastNameVal) {
        wizard?.goTo(0);
        throw new Error("Campo con error: Nombres y apellidos son obligatorios en Información General.");
      }

      if (!personalEmail) {
        wizard?.goTo(0);
        throw new Error("Campo con error: Correo personal: El correo personal / profesional es obligatorio en Información General.");
      }

      const socialRows = [...socialList.children].map((row) => row._getData && row._getData()).filter(Boolean);

      const profileChanges = {
        firstName: firstNameVal,
        lastName: lastNameVal,
        graduationYear: Number(document.getElementById("graduationYear").value) || undefined,
        graduationMonth: document.getElementById("graduationMonth")?.value ? Number(document.getElementById("graduationMonth").value) : null,
        currentRole: document.getElementById("currentRole").value || null,
        professionalSummary: document.getElementById("professionalSummary").value || null,
        phone,
        personalEmail,
        institutionalEmail,
        professionalLinks: socialRows,
        technologyIds: [...selectedTechnologies],
        softSkillIds: [...selectedSoftSkills],
      };

      // 3. Idiomas
      if (languagesList) {
        const langRows = [...languagesList.children].map((row) => row._getData && row._getData()).filter(Boolean);
        const uniqueLangs = new Set();
        for (const item of langRows) {
          if (uniqueLangs.has(item.languageId)) {
            wizard?.goTo(2);
            throw new Error("Campo con error: Idiomas: No puedes agregar el mismo idioma más de una vez.");
          }
          uniqueLangs.add(item.languageId);
        }
        profileChanges.languages = langRows;
      }

      // 4. Experiencias
      const allExpRows = [
        ...workList.children,
        ...academicList.children,
        ...preGraduateList.children,
      ];
      const rawExpRows = allExpRows.map((row) => ({
        tab: row.closest("[data-exp-panel]")?.dataset.expPanel || "work",
        data: row._getData && row._getData(),
      })).filter((entry) => Boolean(entry.data));
      const nonEmptyExpRows = rawExpRows.filter(
        ({ data: exp }) => exp.position || exp.organization || exp.startDate || exp.endDate || exp.description || exp._incompleteDate
      );
      for (let i = 0; i < nonEmptyExpRows.length; i++) {
        const { tab, data: exp } = nonEmptyExpRows[i];
        const indexNum = i + 1;
        if (!exp.position || !exp.organization) {
          wizard?.goTo(3);
          activateExperienceTab(tab);
          throw new Error(`Campo con error: Experiencia #${indexNum}: Debes indicar tanto el puesto o rol como la organización.`);
        }
        if (exp._incompleteDate) {
          wizard?.goTo(3);
          activateExperienceTab(tab);
          throw new Error(`Campo con error: Experiencia #${indexNum}: Si usas el formato Mes / Año en experiencia, debes seleccionar tanto el mes como el año.`);
        }
        if (exp.startDate && exp.endDate && exp.endDate < exp.startDate) {
          wizard?.goTo(3);
          activateExperienceTab(tab);
          throw new Error(`Campo con error: Experiencia #${indexNum} (Fecha de fin): La fecha de fin no puede ser anterior a la fecha de inicio.`);
        }
      }
      const experiencesToSave = nonEmptyExpRows.map(({ data: { _incompleteDate, ...rest } }) => rest);
      profileChanges.experiences = experiencesToSave;

      // 5. Proyectos
      const projectRows = [...projectsList.children].map((row) => row._getData && row._getData()).filter(Boolean);
      for (let i = 0; i < projectRows.length; i++) {
        if (!projectRows[i].title) {
          wizard?.goTo(4);
          throw new Error(`Campo con error: Proyectos #${i + 1} (Título): El título del proyecto es obligatorio.`);
        }
      }
      profileChanges.projects = projectRows;

      // 6. Certificados
      const certRows = [...certificatesList.children].map((row) => row._getData && row._getData()).filter(Boolean);
      const nonEmptyCertRows = certRows.filter(
        (c) => c.title || c.issuer || c.issueDate || c.credentialUrl || c.fileUrl
      );
      for (let i = 0; i < nonEmptyCertRows.length; i++) {
        if (!nonEmptyCertRows[i].title) {
          wizard?.goTo(5);
          throw new Error(`Campo con error: Formación académica #${i + 1} (Título): Cada certificado de Formación Académica debe tener un título o nombre.`);
        }
      }
      profileChanges.certificates = nonEmptyCertRows;
      const updated = await api.profile.update(profileChanges);
      Object.assign(graduate, updated);
      renderVisibilityToggle(graduate);

      markAllStepsSaved();

      // 7. Si eligió solicitar revisión para publicar, disparar requestPublish()
      if (requestReview) {
        let res;
        try {
          res = await api.profile.requestPublish();
        } catch {
          const message = "La ficha se guardó como privada. No se pudo solicitar revisión. Vuelve a solicitarla desde el estado de la ficha.";
          showAlert(generalAlert, message, "error");
          showToast(message, "error");
          document.getElementById("visibilityBox")?.querySelector("button")?.focus();
          return;
        }
        graduate.visibility = "private";
        graduate.moderationStatus = "pending_review";
        renderVisibilityToggle(graduate);
        const msg =
          res.message ||
          "¡Ficha guardada por completo y enviada a revisión del administrador para su publicación!";
        showAlert(generalAlert, msg, "success");
        showToast(msg, "success", 6000);
      } else {
        markProfileAsDraft();
        const msg = "¡Ficha guardada exitosamente y mantenida como privada!";
        showAlert(generalAlert, msg, "success");
        showToast(msg, "success", 5000);
      }

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      notifySaveError(err, "Error al guardar todas las secciones.");
    } finally {
      if (saveAllSectionsBtn) saveAllSectionsBtn.disabled = false;
      if (saveAllSectionsBtnLabel) saveAllSectionsBtnLabel.textContent = originalText;
    }
  }

  confirmSaveAndPublishBtn?.addEventListener("click", () => executeGlobalSave({ requestReview: true }));
  confirmSavePrivateBtn?.addEventListener("click", () => executeGlobalSave({ requestReview: false }));

  // --- Asistente Multipaso (Stepper + Estado Guardado / Pendiente + Revisión) ---
  function getSnapshot(key) {
    if (key === 0) {
      const socialRows = [...socialList.children].map((row) => row._getData && row._getData()).filter(Boolean);
      return JSON.stringify({
        firstName: document.getElementById("firstName")?.value.trim() || "",
        lastName: document.getElementById("lastName")?.value.trim() || "",
        graduationYear: document.getElementById("graduationYear")?.value || "",
        graduationMonth: document.getElementById("graduationMonth")?.value || "",
        currentRole: document.getElementById("currentRole")?.value.trim() || "",
        professionalSummary: document.getElementById("professionalSummary")?.value.trim() || "",
        personalEmail: document.getElementById("personalEmail")?.value.trim() || "",
        contactPhone: document.getElementById("contactPhone")?.value.trim() || "",
        institutionalEmail: document.getElementById("institutionalEmail")?.value.trim() || "",
        socialRows,
      });
    }
    if (key === "tech") {
      return JSON.stringify([...selectedTechnologies].sort());
    }
    if (key === "soft") {
      return JSON.stringify([...selectedSoftSkills].sort());
    }
    if (key === 2) {
      const langRows = languagesList ? [...languagesList.children].map((row) => row._getData && row._getData()).filter(Boolean) : [];
      return JSON.stringify(langRows);
    }
    if (key === 3) {
      const expRows = [
        ...(workList ? workList.children : []),
        ...(academicList ? academicList.children : []),
        ...(preGraduateList ? preGraduateList.children : []),
      ]
        .map((row) => row._getData && row._getData())
        .filter((exp) => exp && (exp.position || exp.organization || exp.startDate || exp.endDate || exp.description || exp._incompleteDate));
      return JSON.stringify(expRows);
    }
    if (key === 4) {
      const projRows = projectsList ? [...projectsList.children].map((row) => row._getData && row._getData()).filter(Boolean) : [];
      return JSON.stringify(projRows);
    }
    if (key === 5) {
      const certRows = certificatesList
        ? [...certificatesList.children]
            .map((row) => row._getData && row._getData())
            .filter((c) => c && (c.title || c.issuer || c.issueDate || c.credentialUrl || c.fileUrl))
        : [];
      return JSON.stringify(certRows);
    }
    return "";
  }

  const savedSnapshots = {
    0: getSnapshot(0),
    tech: getSnapshot("tech"),
    soft: getSnapshot("soft"),
    2: getSnapshot(2),
    3: getSnapshot(3),
    4: getSnapshot(4),
    5: getSnapshot(5),
  };

  function markStepSaved(key) {
    savedSnapshots[key] = getSnapshot(key);
    refreshWizardState();
  }

  function markAllStepsSaved() {
    Object.keys(savedSnapshots).forEach((k) => {
      const parsedKey = /^\d+$/.test(k) ? Number(k) : k;
      savedSnapshots[parsedKey] = getSnapshot(parsedKey);
    });
    refreshWizardState();
  }

  function getStepMetadata(index) {
    if (index === 0) {
      const firstName = document.getElementById("firstName")?.value.trim() || "";
      const lastName = document.getElementById("lastName")?.value.trim() || "";
      const personalEmail = document.getElementById("personalEmail")?.value.trim() || "";
      const socialCount = [...socialList.children].map((r) => r._getData && r._getData()).filter(Boolean).length;
      const invalid = !firstName || !lastName || !personalEmail;
      const dirty = getSnapshot(0) !== savedSnapshots[0];
      const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Sin nombre completo";
      const summary = `${fullName} · ${socialCount} enlace${socialCount === 1 ? "" : "s"}`;
      return { completed: !invalid, dirty, invalid, summary };
    }
    if (index === 1) {
      const techDirty = getSnapshot("tech") !== savedSnapshots.tech;
      const softDirty = getSnapshot("soft") !== savedSnapshots.soft;
      const dirty = techDirty || softDirty;
      const count = selectedTechnologies.size + selectedSoftSkills.size;
      const summary = `${selectedTechnologies.size} técnicas · ${selectedSoftSkills.size} personales`;
      return { completed: count > 0, dirty, invalid: false, summary, techDirty, softDirty };
    }
    if (index === 2) {
      const dirty = getSnapshot(2) !== savedSnapshots[2];
      const langCount = languagesList ? [...languagesList.children].map((r) => r._getData && r._getData()).filter(Boolean).length : 0;
      const summary = langCount > 0 ? `${langCount} idioma${langCount === 1 ? "" : "s"} registrado${langCount === 1 ? "" : "s"}` : "Sin idiomas registrados";
      return { completed: langCount > 0, dirty, invalid: false, summary };
    }
    if (index === 3) {
      const dirty = getSnapshot(3) !== savedSnapshots[3];
      const w = workList ? workList.children.length : 0;
      const a = academicList ? academicList.children.length : 0;
      const p = preGraduateList ? preGraduateList.children.length : 0;
      const total = w + a + p;
      const summary = total > 0 ? `${w} laboral · ${a} académica · ${p} pre-grad.` : "Sin experiencias registradas";
      return { completed: total > 0, dirty, invalid: false, summary };
    }
    if (index === 4) {
      const dirty = getSnapshot(4) !== savedSnapshots[4];
      const count = projectsList ? projectsList.children.length : 0;
      const summary = count > 0 ? `${count} proyecto${count === 1 ? "" : "s"}` : "Sin proyectos registrados";
      return { completed: count > 0, dirty, invalid: false, summary };
    }
    if (index === 5) {
      const dirty = getSnapshot(5) !== savedSnapshots[5];
      const count = certificatesList
        ? [...certificatesList.children]
            .map((r) => r._getData && r._getData())
            .filter((c) => c && (c.title || c.issuer || c.issueDate || c.credentialUrl || c.fileUrl)).length
        : 0;
      const summary = count > 0 ? `${count} registro${count === 1 ? "" : "s"} de formación` : "Sin certificaciones registradas";
      return { completed: count > 0, dirty, invalid: false, summary };
    }
    return { completed: false, dirty: false, invalid: false, summary: "" };
  }

  function applyStepBadge(badgeEl, meta, optional = true) {
    if (!badgeEl) return;
    if (meta.dirty) {
      badgeEl.className = "wizard-step-badge is-dirty";
      badgeEl.textContent = "Cambios sin guardar";
    } else if (meta.invalid) {
      badgeEl.className = "wizard-step-badge is-invalid";
      badgeEl.textContent = "Faltan datos obligatorios";
    } else if (meta.completed) {
      badgeEl.className = "wizard-step-badge is-saved";
      badgeEl.textContent = "Guardado";
    } else {
      badgeEl.className = "wizard-step-badge is-optional";
      badgeEl.textContent = optional ? "Opcional · Sin datos" : "Pendiente";
    }
  }

  const wizardStepDefinitions = [
    { id: "general", shortLabel: "General", label: "Información general, fotografía, contacto y redes", optional: false },
    { id: "skills", shortLabel: "Habilidades", label: "Habilidades técnicas y personales", optional: true },
    { id: "languages", shortLabel: "Idiomas", label: "Idiomas", optional: true },
    { id: "experiences", shortLabel: "Experiencias", label: "Experiencia laboral, académica y pre-graduación", optional: true },
    { id: "projects", shortLabel: "Proyectos", label: "Proyectos realizados", optional: true },
    { id: "certificates", shortLabel: "Formación", label: "Formación académica y certificaciones", optional: true },
    { id: "review", shortLabel: "Revisión", label: "Revisión y guardado completo", optional: false },
  ];

  const wizard = window.createWizardStepper
    ? window.createWizardStepper({
        navContainer: document.getElementById("dashboardStepperNav"),
        progressContainer: document.getElementById("dashboardWizardProgress"),
        panels: document.querySelectorAll("#dashboardWizardPanels > .wizard-step-panel"),
        steps: wizardStepDefinitions,
        prevBtn: document.getElementById("wizardPrevBtn"),
        nextBtn: document.getElementById("wizardNextBtn"),
        skipToReviewBtn: document.getElementById("wizardSkipToReviewBtn"),
        reviewStepIndex: 6,
        allowFreeNavigation: true,
        scrollTarget: document.getElementById("dashboardWizardShell"),
        onStepChange: () => {
          refreshWizardState();
        },
      })
    : null;
  const alumniSection = new URLSearchParams(location.search).get("assistantSection");
  const stepBySection = { resumen: 0, tecnologias: 1, experiencia: 3, formacion: 5 };
  if (Object.hasOwn(stepBySection, alumniSection)) wizard?.goTo(stepBySection[alumniSection], { scroll: true });

  function renderReviewSummaryGrid(metas, dirtyCount) {
    const grid = document.getElementById("reviewSummaryGrid");
    if (!grid) return;
    grid.innerHTML = "";
    const stepLabels = [
      "1. Información general y contacto",
      "2. Habilidades técnicas y personales",
      "3. Idiomas",
      "4. Experiencias",
      "5. Proyectos",
      "6. Formación y certificaciones",
    ];

    metas.forEach((meta, idx) => {
      const statusText = meta.dirty
        ? "Cambios sin guardar"
        : meta.invalid
        ? "Faltan obligatorios"
        : meta.completed
        ? "Guardado"
        : "Opcional sin datos";
      const statusClass = meta.dirty
        ? "is-dirty"
        : meta.invalid
        ? "is-invalid"
        : meta.completed
        ? "is-saved"
        : "is-optional";

      const editBtn = el("button", {
        type: "button",
        class: "btn btn-secondary dashboard-review-edit-btn",
        text: "Editar",
      });
      editBtn.addEventListener("click", () => wizard?.goTo(idx, { scroll: true }));

      const card = el("div", { class: `dashboard-review-card ${statusClass}` }, [
        el("div", { class: "dashboard-review-card-top" }, [
          el("strong", { class: "dashboard-review-title", text: stepLabels[idx] }),
          el("span", { class: `wizard-step-badge ${statusClass}`, text: statusText }),
        ]),
        el("p", { class: "dashboard-review-summary", text: meta.summary }),
        el("div", { class: "dashboard-review-actions" }, [editBtn]),
      ]);
      grid.appendChild(card);
    });

    const step7Badge = document.getElementById("stepBadge7");
    if (step7Badge) {
      if (dirtyCount > 0) {
        step7Badge.className = "wizard-step-badge is-dirty";
        step7Badge.textContent = `${dirtyCount} sección(es) sin guardar`;
      } else {
        step7Badge.className = "wizard-step-badge is-saved";
        step7Badge.textContent = "Todo guardado";
      }
    }
  }

  function updateEmptyListHints() {
    const pairs = [
      [socialList, "socialEmptyHint"],
      [languagesList, "languagesEmptyHint"],
      [workList, "expWorkEmptyHint"],
      [academicList, "expAcademicEmptyHint"],
      [preGraduateList, "expPreGraduateEmptyHint"],
      [projectsList, "projectsEmptyHint"],
      [certificatesList, "certificatesEmptyHint"],
    ];
    pairs.forEach(([listEl, hintId]) => {
      const hint = document.getElementById(hintId);
      if (hint && listEl) {
        hint.hidden = listEl.children.length > 0;
      }
    });
  }

  function refreshWizardState() {
    updateExperienceTabCounts();
    updateEmptyListHints();
    const metas = [0, 1, 2, 3, 4, 5].map((i) => getStepMetadata(i));
    let completedCount = 0;
    let dirtyCount = 0;

    metas.forEach((meta, idx) => {
      if (meta.completed) completedCount += 1;
      if (meta.dirty) dirtyCount += 1;

      const badgeEl = document.getElementById(`stepBadge${idx + 1}`);
      applyStepBadge(badgeEl, meta, wizardStepDefinitions[idx].optional);

      if (wizard) {
        let statusText = wizardStepDefinitions[idx].optional ? "Opcional" : "Pendiente";
        if (meta.dirty) statusText = "Sin guardar";
        else if (meta.invalid) statusText = "Faltan datos";
        else if (meta.completed) statusText = "Guardado";

        wizard.setStepState(idx, {
          completed: meta.completed,
          dirty: meta.dirty,
          invalid: meta.invalid,
          statusText,
        });
      }
    });

    const techDirtyBadge = document.getElementById("techDirtyBadge");
    if (techDirtyBadge && metas[1]) {
      techDirtyBadge.className = `wizard-mini-badge ${metas[1].techDirty ? "is-dirty" : "is-saved"}`;
      techDirtyBadge.textContent = metas[1].techDirty ? "Sin guardar" : "Guardado";
    }
    const softDirtyBadge = document.getElementById("softDirtyBadge");
    if (softDirtyBadge && metas[1]) {
      softDirtyBadge.className = `wizard-mini-badge ${metas[1].softDirty ? "is-dirty" : "is-saved"}`;
      softDirtyBadge.textContent = metas[1].softDirty ? "Sin guardar" : "Guardado";
    }

    if (wizard) {
      wizard.setStepState(6, {
        completed: dirtyCount === 0 && !metas[0].invalid,
        dirty: dirtyCount > 0,
        invalid: metas[0].invalid,
        statusText: dirtyCount > 0 ? `${dirtyCount} pendiente(s)` : "Listo",
      });
      wizard.updateProgress({
        completedCount,
        totalDataSteps: 6,
        dirtyCount,
      });

      const currentIdx = wizard.getCurrentIndex();
      const hintEl = document.getElementById("wizardStepStatusHint");
      if (hintEl) {
        if (currentIdx === 6) {
          hintEl.textContent =
            dirtyCount > 0
              ? `Tienes ${dirtyCount} sección(es) con cambios sin guardar. Pulsa el botón de guardado completo para consolidarlos.`
              : "Toda tu información está guardada en el servidor.";
        } else {
          const curMeta = metas[currentIdx];
          if (curMeta?.dirty) {
            hintEl.textContent = "Tienes cambios sin guardar en esta etapa. Puedes guardar aquí o continuar.";
          } else if (wizardStepDefinitions[currentIdx]?.optional) {
            hintEl.textContent = "Etapa opcional: puedes avanzar o saltar a revisión sin completar.";
          } else {
            hintEl.textContent = "Los campos con * son obligatorios para guardar tu ficha.";
          }
        }
      }
    }

    renderReviewSummaryGrid(metas, dirtyCount);
  }

  const wizardPanelsRoot = document.getElementById("dashboardWizardPanels");
  let wizardRefreshQueued = false;
  const scheduleWizardRefresh = () => {
    if (wizardRefreshQueued) return;
    wizardRefreshQueued = true;
    requestAnimationFrame(() => {
      wizardRefreshQueued = false;
      refreshWizardState();
    });
  };
  wizardPanelsRoot?.addEventListener("input", scheduleWizardRefresh);
  wizardPanelsRoot?.addEventListener("change", scheduleWizardRefresh);
  window.addEventListener("dashboard:form-changed", scheduleWizardRefresh);
  refreshWizardState();

  // --- Modal de Cambio de Contraseña ---
  const changePasswordModal = document.getElementById("changePasswordModal");
  const openPasswordModalBtn = document.getElementById("openPasswordModalBtn");
  const closePasswordModalBtn = document.getElementById("closePasswordModalBtn");
  const cancelPasswordBtn = document.getElementById("cancelPasswordBtn");
  const passwordForm = document.getElementById("changePasswordForm");
  const passwordAlert = document.getElementById("passwordAlert");
  const changePasswordBtn = document.getElementById("changePasswordBtn");

  const closePasswordModal = () => {
    if (changePasswordModal) {
      changePasswordModal.hidden = true;
      clearAlert(passwordAlert);
      passwordForm?.reset();
    }
  };

  openPasswordModalBtn?.addEventListener("click", () => {
    clearAlert(passwordAlert);
    passwordForm?.reset();
    if (changePasswordModal) changePasswordModal.hidden = false;
  });

  closePasswordModalBtn?.addEventListener("click", closePasswordModal);
  cancelPasswordBtn?.addEventListener("click", closePasswordModal);

  changePasswordModal?.addEventListener("click", (e) => {
    if (e.target === changePasswordModal) closePasswordModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && changePasswordModal && !changePasswordModal.hidden) {
      closePasswordModal();
    }
  });

  if (passwordForm) {
    passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert(passwordAlert);

      const currentPassword = document.getElementById("currentPassword").value;
      const newPassword = document.getElementById("newPassword").value;
      const confirmNewPassword = document.getElementById("confirmNewPassword").value;

      if (newPassword !== confirmNewPassword) {
        showAlert(passwordAlert, "La nueva contraseña y su confirmación no coinciden.");
        return;
      }

      if (newPassword.length < 8) {
        showAlert(passwordAlert, "La nueva contraseña debe tener al menos 8 caracteres.");
        return;
      }

      changePasswordBtn.disabled = true;
      changePasswordBtn.textContent = "Actualizando...";

      try {
        await api.auth.changePassword({ currentPassword, newPassword });
        showAlert(passwordAlert, "Contraseña actualizada exitosamente.", "success");
        passwordForm.reset();
        setTimeout(() => {
          closePasswordModal();
          showAlert(generalAlert, "Contraseña actualizada exitosamente.", "success");
        }, 1500);
      } catch (err) {
        showAlert(passwordAlert, err.message || "No se pudo actualizar la contraseña.");
      } finally {
        changePasswordBtn.disabled = false;
        changePasswordBtn.textContent = "Actualizar contraseña";
      }
    });
  }

  // --- Modal y Exportación de CV en PDF ---
  const cvPreviewModal = document.getElementById("cvPreviewModal");
  const closeCvModalBtn = document.getElementById("closeCvModalBtn");
  const printCvBtn = document.getElementById("printCvBtn");
  const cvSheetContainer = document.getElementById("cvSheetContainer");
  const exportCvBtn = document.getElementById("exportCvBtn");

  if (exportCvBtn && cvPreviewModal) {
    const closeCv = () => {
      cvPreviewModal.hidden = true;
    };

    const showCv = async () => {
      const originalText = exportCvBtn.textContent;
      try {
        exportCvBtn.disabled = true;
        exportCvBtn.textContent = "Cargando CV...";
        clearAlert(generalAlert);
        const freshGraduate = await api.profile.get();
        cvPreviewModal.hidden = false;
        if (window.renderFormalCv) {
          window.renderFormalCv(cvSheetContainer, freshGraduate);
        } else if (window.buildFormalCvHtml) {
          cvSheetContainer.innerHTML = window.buildFormalCvHtml(freshGraduate);
        } else {
          cvSheetContainer.innerHTML = "<p>No se pudo inicializar el generador de CV.</p>";
        }
      } catch (err) {
        showAlert(generalAlert, "Error al generar vista de CV: " + (err.message || err));
      } finally {
        exportCvBtn.disabled = false;
        exportCvBtn.textContent = originalText;
      }
    };
    exportCvBtn.addEventListener("click", showCv);
    if (alumniSection === "cv") void showCv();

    closeCvModalBtn?.addEventListener("click", closeCv);

    cvPreviewModal.addEventListener("click", (e) => {
      if (e.target === cvPreviewModal) closeCv();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !cvPreviewModal.hidden) closeCv();
    });

    printCvBtn?.addEventListener("click", () => {
      document.body.classList.add("cv-printing");
      window.print();
    });
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("cv-printing");
    });
  }

  const previewProfileBtn = document.getElementById("previewProfileBtn");
  if (previewProfileBtn) {
    previewProfileBtn.addEventListener("click", () => {
      if (graduate && graduate.registrationCode) {
        const slugOrCode = graduate.slug || graduate.registrationCode;
        window.location.href = `/perfil/${encodeURIComponent(slugOrCode)}?preview=true`;
      } else {
        showAlert(generalAlert, "Aún no tienes código de graduado para previsualizar.");
      }
    });
  }

  // --- Estado de Verificación de Correo ---
  const emailVerificationStatusBox = document.getElementById("emailVerificationStatusBox");
  const emailVerifiedBadge = document.getElementById("emailVerifiedBadge");
  if (user.emailVerified) {
    if (emailVerifiedBadge) {
      emailVerifiedBadge.innerHTML = `
        <span class="email-verified-pill" title="Tu correo electrónico está verificado">
          <svg viewBox="0 0 20 20" fill="none" class="verified-icon" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;">
            <path d="M10 0C4.477 0 0 4.477 0 10s4.477 10 10 10 10-4.477 10-10S15.523 0 10 0z" fill="#10b981"/>
            <path d="M6 10.2l2.6 2.6L14.2 7" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Correo verificado
        </span>
      `;
    }
    if (emailVerificationStatusBox) {
      emailVerificationStatusBox.innerHTML = "";
    }
  } else {
    if (emailVerifiedBadge) {
      emailVerifiedBadge.innerHTML = "";
    }
    if (emailVerificationStatusBox) {
      const verifyBtn = el("button", {
        type: "button",
        class: "btn btn-secondary dashboard-quick-btn",
        html: `${typeof getSvgIcon === 'function' ? getSvgIcon("mail") : ''} <span>Verificar correo</span>`,
      });
      verifyBtn.addEventListener("click", async () => {
        try {
          verifyBtn.disabled = true;
          verifyBtn.textContent = "Enviando...";
          clearAlert(generalAlert);
          const res = await api.auth.requestEmailVerification();
          showAlert(generalAlert, res.message || "Se envió el correo de verificación.", "success");
        } catch (err) {
          showAlert(generalAlert, "Error al solicitar verificación: " + (err.message || err));
        } finally {
          verifyBtn.disabled = false;
          verifyBtn.innerHTML = `${typeof getSvgIcon === 'function' ? getSvgIcon("mail") : ''} <span>Reenviar verificación</span>`;
        }
      });
      emailVerificationStatusBox.innerHTML = "";
      emailVerificationStatusBox.appendChild(verifyBtn);
    }
  }

  // Aviso proactivo para egresados con información parcial
  if (!graduate.graduationMonth) {
    const alertBox = document.getElementById("generalAlert");
    if (alertBox && !alertBox.innerHTML.trim()) {
      alertBox.innerHTML = `
        <div class="alert alert-info" style="display:flex; align-items:center; justify-content:space-between; gap:12px; background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; border-radius:10px; padding:12px 18px; margin-bottom:20px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-size:1.4rem;">📊</span>
            <div style="font-size:0.92rem; line-height:1.45;">
              <strong>Impulsa la Radiografía Laboral de la carrera:</strong>
              Selecciona tu <em>mes de graduación</em> y el <em>área de tus experiencias</em> en esta pantalla para participar en la nueva <strong>Comunidad Alumni</strong>.
            </div>
          </div>
          <button type="button" class="btn-close-modal" style="font-size:1.2rem; color:#60a5fa; cursor:pointer;" onclick="this.parentElement.remove()">&times;</button>
        </div>
      `;
    }
  }
});
