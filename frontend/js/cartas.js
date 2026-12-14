let letterTechSelected = new Set();
let letterSkillSelected = new Set();
let catalogTechnologies = [];
let catalogSoftSkills = [];
let profileDefaults = {};
let letterWizard = null;
let draftStorageKey = "alumni_cover_letter_draft";

const MAX_TOTAL = 5;

function unirLista(lista) {
  if (lista.length === 0) return "";
  if (lista.length === 1) return lista[0];
  return lista.slice(0, -1).join(", ") + " y " + lista[lista.length - 1];
}

function valorOPlaceholder(id, placeholder) {
  const valor = document.getElementById(id).value.trim();
  return valor || `[${placeholder}]`;
}

function formatearFecha(value) {
  if (!value) return "[FECHA]";
  const [year, month, day] = value.split("-").map(Number);
  const meses = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];
  return `${day} de ${meses[month - 1]} de ${year}`;
}

function readDraftData() {
  return {
    fullName: document.getElementById("fullName")?.value || "",
    cityCountry: document.getElementById("cityCountry")?.value || "",
    sendingCity: document.getElementById("sendingCity")?.value || "",
    sendingDate: document.getElementById("sendingDate")?.value || "",
    phone: document.getElementById("phone")?.value || "",
    email: document.getElementById("letterEmail")?.value || "",
    companyName: document.getElementById("companyName")?.value || "",
    targetPosition: document.getElementById("targetPosition")?.value || "",
    recruiterName: document.getElementById("recruiterName")?.value || "",
    recruiterRole: document.getElementById("recruiterRole")?.value || "",
    jobSource: document.getElementById("jobSource")?.value || "",
    career: document.getElementById("career")?.value || "",
    university: document.getElementById("university")?.value || "",
    specialty: document.getElementById("specialty")?.value || "",
    relevantExperience: document.getElementById("relevantExperience")?.value || "",
    motivation: document.getElementById("motivation")?.value || "",
    valueProposition: document.getElementById("valueProposition")?.value || "",
    technologyIds: [...letterTechSelected],
    softSkillIds: [...letterSkillSelected],
  };
}

function persistSessionDraft() {
  try {
    sessionStorage.setItem(draftStorageKey, JSON.stringify(readDraftData()));
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

function loadSessionDraft() {
  try {
    const raw = sessionStorage.getItem(draftStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function clearSessionDraft() {
  try {
    sessionStorage.removeItem(draftStorageKey);
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

function generarCarta() {
  const nombre = valorOPlaceholder("fullName", "TU NOMBRE COMPLETO");
  const ciudadPais = valorOPlaceholder("cityCountry", "CIUDAD, PAÍS");
  const telefono = valorOPlaceholder("phone", "TELÉFONO");
  const correo = valorOPlaceholder("letterEmail", "CORREO");

  const empresa = valorOPlaceholder("companyName", "NOMBRE DE LA EMPRESA");
  const puesto = valorOPlaceholder("targetPosition", "PUESTO");
  const fuente = valorOPlaceholder("jobSource", "FUENTE DEL ANUNCIO");

  const sendingCity = valorOPlaceholder("sendingCity", "CIUDAD");
  const sendingDate = formatearFecha(document.getElementById("sendingDate").value);
  const recruiterName = document.getElementById("recruiterName").value.trim();
  const recruiterRole = document.getElementById("recruiterRole").value.trim();
  const saludo = recruiterName ? `Estimado/a ${recruiterName}:` : "Estimado/a responsable de Recursos Humanos:";

  const carrera = valorOPlaceholder("career", "CARRERA");
  const universidad = valorOPlaceholder("university", "UNIVERSIDAD");
  const specialty = document.getElementById("specialty").value.trim();
  const specialtyPhrase = specialty ? `, con especialización en ${specialty},` : "";

  const tecnicas = catalogTechnologies
    .filter((t) => letterTechSelected.has(t.id))
    .map((t) => t.name);
  const blandas = catalogSoftSkills
    .filter((s) => letterSkillSelected.has(s.id))
    .map((s) => s.name);

  const listaTecnicas = tecnicas.length ? unirLista(tecnicas) : "[TECNOLOGÍAS/HERRAMIENTAS]";
  const listaBlandas = blandas.length ? unirLista(blandas) : "[HABILIDADES PERSONALES]";

  const experiencia = valorOPlaceholder("relevantExperience", "EXPERIENCIA/PROYECTO RELEVANTE");
  const motivacion = valorOPlaceholder("motivation", "QUÉ TE MOTIVA DE LA EMPRESA");
  const valor = valorOPlaceholder("valueProposition", "VALOR QUE OFRECES");

  return `${nombre}
${ciudadPais} | ${telefono} | ${correo}

${recruiterName ? `${recruiterName}\n${recruiterRole ? recruiterRole + "\n" : ""}${empresa}\n\n` : ""}${sendingCity}, ${sendingDate}

${saludo}

Me dirijo a usted para postular al puesto de ${puesto}, publicado en ${fuente}. Como graduado/a de ${carrera} en ${universidad}${specialtyPhrase} me interesa iniciar mi trayectoria profesional aportando mis conocimientos al equipo de ${empresa}.

Durante mi formación desarrollé conocimientos en ${listaTecnicas}, que reforcé a través de ${experiencia}. Entre mis habilidades personales destacan ${listaBlandas}.

Me motiva especialmente ${motivacion} y considero que puedo aportar ${valor} a su equipo.

Adjunto mi currículum con más detalle sobre mi formación y habilidades. Quedo a su disposición para una entrevista donde pueda ampliar esta información.

Atentamente,
${nombre}`;
}

function actualizarVistaPrevia() {
  const preview = document.getElementById("letterPreview");
  if (preview) preview.textContent = generarCarta();
}

function contarSeleccionados() {
  return letterTechSelected.size + letterSkillSelected.size;
}

function renderLetterChips() {
  const techContainer = document.getElementById("letterTechChips");
  const skillContainer = document.getElementById("letterSkillChips");

  const renderGroup = (container, items, selectedSet, otherSet) => {
    container.innerHTML = "";
    for (const item of items) {
      const isSelected = selectedSet.has(item.id);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `chip ${isSelected ? "selected" : ""}`;
      chip.textContent = item.name;

      chip.addEventListener("click", (e) => {
        e.preventDefault();
        const total = selectedSet.size + otherSet.size;

        if (!selectedSet.has(item.id)) {
          if (total >= MAX_TOTAL) {
            showAlert(document.getElementById("alertBox"), `Máximo ${MAX_TOTAL} selecciones en total.`);
            return;
          }
          selectedSet.add(item.id);
        } else {
          selectedSet.delete(item.id);
        }
        clearAlert(document.getElementById("alertBox"));
        renderLetterChips();
        actualizarVistaPrevia();
        refreshLetterWizardState();
        persistSessionDraft();
      });

      container.appendChild(chip);
    }
  };

  renderGroup(techContainer, catalogTechnologies, letterTechSelected, letterSkillSelected);
  renderGroup(skillContainer, catalogSoftSkills, letterSkillSelected, letterTechSelected);
}

function fillLetterForm(letter) {
  document.getElementById("fullName").value = letter?.fullName || "";
  document.getElementById("cityCountry").value = letter?.cityCountry || "";
  document.getElementById("sendingCity").value = letter?.sendingCity || "";
  document.getElementById("sendingDate").value = letter?.sendingDate ? letter.sendingDate.slice(0, 10) : "";
  document.getElementById("phone").value = letter?.phone || "";
  document.getElementById("letterEmail").value = letter?.email || "";
  document.getElementById("companyName").value = letter?.companyName || "";
  document.getElementById("targetPosition").value = letter?.targetPosition || "";
  document.getElementById("recruiterName").value = letter?.recruiterName || "";
  document.getElementById("recruiterRole").value = letter?.recruiterRole || "";
  document.getElementById("relevantExperience").value = letter?.relevantExperience || "";
  document.getElementById("motivation").value = letter?.motivation || "";
  document.getElementById("valueProposition").value = letter?.valueProposition || "";
  document.getElementById("career").value = letter?.career || "";
  document.getElementById("university").value = letter?.university || "";
  document.getElementById("specialty").value = letter?.specialty || "";
  document.getElementById("jobSource").value = letter?.jobSource || "";
}

function refreshLetterWizardState() {
  const counterEl = document.getElementById("letterSkillsCounter");
  const totalSelected = contarSeleccionados();
  if (counterEl) {
    counterEl.textContent = `${totalSelected} / ${MAX_TOTAL}`;
  }

  const fullName = document.getElementById("fullName")?.value.trim() || "";
  const companyName = document.getElementById("companyName")?.value.trim() || "";
  const targetPosition = document.getElementById("targetPosition")?.value.trim() || "";
  const step0Ok = Boolean(fullName);
  const step1Ok = Boolean(companyName && targetPosition);
  const step2Filled = Boolean(
    document.getElementById("career")?.value.trim() ||
    document.getElementById("university")?.value.trim() ||
    document.getElementById("specialty")?.value.trim() ||
    document.getElementById("relevantExperience")?.value.trim() ||
    document.getElementById("motivation")?.value.trim() ||
    document.getElementById("valueProposition")?.value.trim()
  );
  const step3Filled = totalSelected > 0;

  const reviewEl = document.getElementById("letterReviewSummary");
  if (reviewEl) {
    reviewEl.innerHTML = "";
    reviewEl.appendChild(el("div", {}, [
      el("strong", { text: "Resumen: " }),
      `${fullName || "Sin nombre"} → ${targetPosition || "Puesto pendiente"} en ${companyName || "Empresa pendiente"}`,
    ]));
    reviewEl.appendChild(el("div", { class: "muted" }, [
      `${letterTechSelected.size} técnica(s) y ${letterSkillSelected.size} personal(es) seleccionadas · Borrador temporal de sesión`,
    ]));
  }

  if (!letterWizard) return;
  const states = [
    { completed: step0Ok, invalid: !step0Ok, statusText: step0Ok ? "Listo" : "Falta nombre" },
    { completed: step1Ok, invalid: !step1Ok, statusText: step1Ok ? "Listo" : "Obligatorio" },
    { completed: step2Filled, invalid: false, statusText: step2Filled ? "Con datos" : "Opcional" },
    { completed: step3Filled, invalid: false, statusText: step3Filled ? `${totalSelected}/5` : "Opcional" },
  ];

  states.forEach((st, idx) => {
    letterWizard.setStepState(idx, st);
    const badge = document.getElementById(`letterStepBadge${idx}`);
    if (badge) {
      if (st.invalid) {
        badge.className = "wizard-step-badge is-invalid";
        badge.textContent = "Faltan obligatorios";
      } else if (st.completed) {
        badge.className = "wizard-step-badge is-saved";
        badge.textContent = "Completo";
      } else {
        badge.className = "wizard-step-badge";
        badge.textContent = "Opcional";
      }
    }
  });

  const completedCount = states.filter((s) => s.completed).length;
  letterWizard.updateProgress({
    completedCount,
    totalDataSteps: 4,
    completionText: `${completedCount} de 4 etapas completas`,
    statusText: "Borrador activo en sesión",
    statusClass: "is-saved",
  });

  const hintEl = document.getElementById("letterFooterHint");
  if (hintEl) {
    const idx = letterWizard.getCurrentIndex();
    if (idx === 2) hintEl.textContent = "Etapa opcional: puedes continuar sin completar todos los campos.";
    else if (idx === 3) hintEl.textContent = "Revisa la vista previa e imprime o guarda en PDF.";
    else hintEl.textContent = "Los campos con * ayudan a completar la carta.";
  }
}

function openEditor(letter) {
  fillLetterForm(letter || profileDefaults);
  const validTechIds = new Set(catalogTechnologies.map((t) => t.id));
  const validSkillIds = new Set(catalogSoftSkills.map((s) => s.id));
  letterTechSelected = new Set((letter?.technologyIds || []).filter((id) => validTechIds.has(id)));
  letterSkillSelected = new Set((letter?.softSkillIds || []).filter((id) => validSkillIds.has(id)));
  renderLetterChips();
  document.getElementById("editorSection").style.display = "block";
  letterWizard?.goTo(0, { scroll: false });
  refreshLetterWizardState();
  actualizarVistaPrevia();
}

function openPrintDialog() {
  const alertBox = document.getElementById("alertBox");
  const fullNameEl = document.getElementById("fullName");
  const companyNameEl = document.getElementById("companyName");
  const targetPositionEl = document.getElementById("targetPosition");

  clearAlert(alertBox);
  if (!fullNameEl.value.trim()) {
    letterWizard?.goTo(0);
    fullNameEl.focus();
    const msg = "Completa tu nombre completo antes de imprimir la carta.";
    showAlert(alertBox, msg);
    if (typeof showToast === "function") showToast(msg, "error");
    return;
  }
  if (!companyNameEl.value.trim()) {
    letterWizard?.goTo(1);
    companyNameEl.focus();
    const msg = "Indica la empresa destino antes de imprimir la carta.";
    showAlert(alertBox, msg);
    if (typeof showToast === "function") showToast(msg, "error");
    return;
  }
  if (!targetPositionEl.value.trim()) {
    letterWizard?.goTo(1);
    targetPositionEl.focus();
    const msg = "Indica el puesto al que aplicas antes de imprimir la carta.";
    showAlert(alertBox, msg);
    if (typeof showToast === "function") showToast(msg, "error");
    return;
  }
  document.getElementById("printModal").classList.remove("hidden");
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireSession();
  if (!user) return;
  draftStorageKey = `alumni_cover_letter_draft_${user.id}`;
  await renderTopbar(user);

  const alertBox = document.getElementById("alertBox");
  const letterForm = document.getElementById("letterForm");

  try {
    [catalogTechnologies, catalogSoftSkills] = await Promise.all([
      api.catalogs.technologies(),
      api.catalogs.softSkills(),
    ]);
  } catch {
    catalogTechnologies = [];
    catalogSoftSkills = [];
  }

  try {
    const graduate = await api.profile.get();
    profileDefaults = {
      fullName: [graduate.firstName, graduate.lastName].filter(Boolean).join(" "),
      phone: graduate.phone || "",
      email: graduate.personalEmail || graduate.institutionalEmail || user.email || "",
      career: "Ingeniería Informática",
      university: "Universidad Autónoma Juan Misael Saracho",
    };
  } catch {
    profileDefaults = {
      fullName: "",
      phone: "",
      email: user.email || "",
      career: "Ingeniería Informática",
      university: "Universidad Autónoma Juan Misael Saracho",
    };
  }

  if (typeof window.createWizardStepper === "function") {
    letterWizard = window.createWizardStepper({
      navContainer: document.getElementById("letterStepperNav"),
      progressContainer: document.getElementById("letterWizardProgress"),
      panels: document.querySelectorAll("#letterForm > .wizard-step-panel"),
      steps: [
        { id: "sender", shortLabel: "Remitente", label: "Datos del remitente y envío", optional: false },
        { id: "target", shortLabel: "Empresa", label: "Empresa destino y vacante", optional: false },
        { id: "narrative", shortLabel: "Motivación", label: "Formación y motivación", optional: true },
        { id: "skills", shortLabel: "Competencias", label: "Competencias y vista previa", optional: true },
      ],
      prevBtn: document.getElementById("letterPrevBtn"),
      nextBtn: document.getElementById("letterNextBtn"),
      skipToReviewBtn: document.getElementById("letterSkipToSaveBtn"),
      reviewStepIndex: 3,
      allowFreeNavigation: true,
      compact: true,
      scrollTarget: document.getElementById("letterWizardShell"),
      onStepChange: () => refreshLetterWizardState(),
    });
  }

  const savedDraft = loadSessionDraft();
  openEditor(savedDraft || null);

  document.getElementById("newLetterBtn").addEventListener("click", () => {
    clearAlert(alertBox);
    clearSessionDraft();
    openEditor(null);
    if (typeof showToast === "function") showToast("Borrador reiniciado.", "info");
  });

  letterForm.addEventListener("input", () => {
    actualizarVistaPrevia();
    refreshLetterWizardState();
    persistSessionDraft();
  });
  letterForm.addEventListener("change", () => {
    actualizarVistaPrevia();
    refreshLetterWizardState();
    persistSessionDraft();
  });
  letterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    openPrintDialog();
  });

  document.getElementById("printStepBtn")?.addEventListener("click", openPrintDialog);
  document.getElementById("printBtn")?.addEventListener("click", openPrintDialog);

  document.getElementById("copyLetterBtn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(generarCarta());
      if (typeof showToast === "function") showToast("Carta copiada al portapapeles.", "success");
    } catch {
      showAlert(alertBox, "No se pudo copiar automáticamente; selecciona el texto de la vista previa.");
    }
  });

  document.getElementById("cancelPrintBtn").addEventListener("click", () => {
    document.getElementById("printModal").classList.add("hidden");
  });

  document.getElementById("confirmPrintBtn").addEventListener("click", () => {
    document.getElementById("printModal").classList.add("hidden");
    window.print();
  });
});
