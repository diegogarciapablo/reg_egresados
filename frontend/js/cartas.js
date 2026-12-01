let currentLetterId = null;
let letterTechSelected = new Set();
let letterSkillSelected = new Set();
let catalogTechnologies = [];
let catalogSoftSkills = [];
let profileDefaults = {};
let letterWizard = null;
let letterSavedSnapshot = "";

const MAX_POR_CATEGORIA = 2;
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
      });

      container.appendChild(chip);
    }
  };

  renderGroup(techContainer, catalogTechnologies, letterTechSelected, letterSkillSelected);
  renderGroup(skillContainer, catalogSoftSkills, letterSkillSelected, letterTechSelected);
}

function letterCard(letter) {
  const card = el("div", { class: "graduate-card" });
  card.appendChild(el("h3", { text: `${letter.companyName} - ${letter.targetPosition}` }));
  card.appendChild(el("div", { class: "muted", text: letter.fullName }));
  const editBtn = el("button", { class: "btn btn-secondary", text: "Editar" });
  editBtn.addEventListener("click", async () => {
    editBtn.disabled = true;
    try {
      openEditor(await api.coverLetters.get(letter.id));
    } catch (err) {
      showAlert(document.getElementById("alertBox"), err.message || "No se pudo abrir la carta.");
    } finally {
      editBtn.disabled = false;
    }
  });
  card.appendChild(editBtn);
  return card;
}

async function loadLetters() {
  const list = document.getElementById("lettersList");
  list.innerHTML = '<p class="muted">Cargando...</p>';
  try {
    const letters = await api.coverLetters.list();
    list.innerHTML = "";
    if (letters.length === 0) {
      list.appendChild(el("div", { class: "empty-state" }, [el("p", { text: "Aun no tienes cartas creadas." })]));
      return letters;
    }
    for (const letter of letters) {
      list.appendChild(letterCard(letter));
    }
    return letters;
  } catch (err) {
    list.innerHTML = "";
    showAlert(document.getElementById("alertBox"), err.message || "No se pudieron cargar tus cartas.");
    return [];
  }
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

function getLetterSnapshot() {
  return JSON.stringify({
    fullName: document.getElementById("fullName")?.value.trim() || "",
    cityCountry: document.getElementById("cityCountry")?.value.trim() || "",
    sendingCity: document.getElementById("sendingCity")?.value.trim() || "",
    sendingDate: document.getElementById("sendingDate")?.value || "",
    phone: document.getElementById("phone")?.value.trim() || "",
    email: document.getElementById("letterEmail")?.value.trim() || "",
    companyName: document.getElementById("companyName")?.value.trim() || "",
    targetPosition: document.getElementById("targetPosition")?.value.trim() || "",
    recruiterName: document.getElementById("recruiterName")?.value.trim() || "",
    recruiterRole: document.getElementById("recruiterRole")?.value.trim() || "",
    jobSource: document.getElementById("jobSource")?.value.trim() || "",
    career: document.getElementById("career")?.value.trim() || "",
    university: document.getElementById("university")?.value.trim() || "",
    specialty: document.getElementById("specialty")?.value.trim() || "",
    relevantExperience: document.getElementById("relevantExperience")?.value.trim() || "",
    motivation: document.getElementById("motivation")?.value.trim() || "",
    valueProposition: document.getElementById("valueProposition")?.value.trim() || "",
    tech: [...letterTechSelected].sort(),
    skills: [...letterSkillSelected].sort(),
  });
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
  const dirty = letterSavedSnapshot !== "" && getLetterSnapshot() !== letterSavedSnapshot;

  const reviewEl = document.getElementById("letterReviewSummary");
  if (reviewEl) {
    reviewEl.innerHTML = "";
    reviewEl.appendChild(el("div", {}, [
      el("strong", { text: "Resumen: " }),
      `${fullName || "Sin nombre"} → ${targetPosition || "Puesto pendiente"} en ${companyName || "Empresa pendiente"}`,
    ]));
    reviewEl.appendChild(el("div", { class: "muted" }, [
      `${letterTechSelected.size} técnica(s) y ${letterSkillSelected.size} personal(es) seleccionadas · `,
      dirty ? "Cambios pendientes de guardar" : (currentLetterId ? "Guardada en servidor" : "Nueva carta"),
    ]));
  }

  if (!letterWizard) return;
  const states = [
    { completed: step0Ok, invalid: !step0Ok, statusText: step0Ok ? "Listo" : "Falta nombre" },
    { completed: step1Ok, invalid: !step1Ok, statusText: step1Ok ? "Listo" : "Obligatorio" },
    { completed: step2Filled, invalid: false, statusText: step2Filled ? "Con datos" : "Opcional" },
    { completed: step3Filled, dirty, invalid: false, statusText: dirty ? "Sin guardar" : (step3Filled ? `${totalSelected}/5` : "Opcional") },
  ];

  states.forEach((st, idx) => {
    letterWizard.setStepState(idx, st);
    const badge = document.getElementById(`letterStepBadge${idx}`);
    if (badge) {
      if (idx === 3 && dirty) {
        badge.className = "wizard-step-badge is-dirty";
        badge.textContent = "Cambios sin guardar";
      } else if (st.invalid) {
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
    statusText: dirty ? "Cambios sin guardar" : (currentLetterId ? "Carta guardada" : "Borrador nuevo"),
    statusClass: dirty ? "is-dirty" : "is-saved",
  });

  const hintEl = document.getElementById("letterFooterHint");
  if (hintEl) {
    const idx = letterWizard.getCurrentIndex();
    if (idx === 2) hintEl.textContent = "Etapa opcional: puedes continuar sin completar todos los campos.";
    else if (idx === 3) hintEl.textContent = "Revisa la vista previa y pulsa Guardar carta para confirmar.";
    else hintEl.textContent = "Los campos con * son obligatorios antes de guardar.";
  }
}

function openEditor(letter) {
  currentLetterId = letter?.id || null;
  fillLetterForm(letter || profileDefaults);
  letterTechSelected = new Set(letter?.technologyIds || []);
  letterSkillSelected = new Set(letter?.softSkillIds || []);
  renderLetterChips();
  document.getElementById("saveLetterBtn").textContent = currentLetterId ? "Guardar cambios" : "Guardar carta";
  document.getElementById("editorSection").style.display = "block";
  letterSavedSnapshot = getLetterSnapshot();
  letterWizard?.goTo(0, { scroll: false });
  refreshLetterWizardState();
  document.getElementById("editorSection").scrollIntoView({ behavior: "smooth", block: "start" });
  actualizarVistaPrevia();
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireSession();
  if (!user) return;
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
      email: user.email || "",
      career: "Ingeniería Informática",
      university: "Universidad Autónoma Juan Misael Saracho",
    };
  } catch {
    profileDefaults = {
      fullName: "",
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
        { id: "skills", shortLabel: "Guardar", label: "Competencias y guardado", optional: true },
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

  const letters = await loadLetters();
  if (letters.length) {
    try {
      openEditor(await api.coverLetters.get(letters[0].id));
    } catch (err) {
      showAlert(alertBox, err.message || "No se pudo abrir tu carta mas reciente.");
      openEditor(null);
    }
  } else {
    openEditor(null);
  }

  document.getElementById("newLetterBtn").addEventListener("click", () => {
    clearAlert(alertBox);
    openEditor(null);
  });

  letterForm.addEventListener("input", () => {
    actualizarVistaPrevia();
    refreshLetterWizardState();
  });
  letterForm.addEventListener("change", () => {
    actualizarVistaPrevia();
    refreshLetterWizardState();
  });

  let isSavingLetter = false;
  letterForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSavingLetter) return;
    clearAlert(alertBox);

    const fullNameEl = document.getElementById("fullName");
    const companyNameEl = document.getElementById("companyName");
    const targetPositionEl = document.getElementById("targetPosition");

    if (!fullNameEl.value.trim()) {
      letterWizard?.goTo(0);
      fullNameEl.focus();
      const msg = "El nombre completo es obligatorio para guardar la carta.";
      showAlert(alertBox, msg);
      if (typeof showToast === "function") showToast(msg, "error");
      return;
    }
    if (!companyNameEl.value.trim()) {
      letterWizard?.goTo(1);
      companyNameEl.focus();
      const msg = "La empresa destino es obligatoria para guardar la carta.";
      showAlert(alertBox, msg);
      if (typeof showToast === "function") showToast(msg, "error");
      return;
    }
    if (!targetPositionEl.value.trim()) {
      letterWizard?.goTo(1);
      targetPositionEl.focus();
      const msg = "El puesto al que aplicas es obligatorio para guardar la carta.";
      showAlert(alertBox, msg);
      if (typeof showToast === "function") showToast(msg, "error");
      return;
    }

    const saveBtn = document.getElementById("saveLetterBtn");
    isSavingLetter = true;
    if (saveBtn) saveBtn.disabled = true;

    const payload = {
      fullName: fullNameEl.value.trim(),
      cityCountry: document.getElementById("cityCountry").value || null,
      sendingCity: document.getElementById("sendingCity").value || null,
      sendingDate: document.getElementById("sendingDate").value || null,
      phone: document.getElementById("phone").value || null,
      email: document.getElementById("letterEmail").value || null,
      companyName: companyNameEl.value.trim(),
      targetPosition: targetPositionEl.value.trim(),
      recruiterName: document.getElementById("recruiterName").value || null,
      recruiterRole: document.getElementById("recruiterRole").value || null,
      jobSource: document.getElementById("jobSource").value || null,
      career: document.getElementById("career").value || null,
      university: document.getElementById("university").value || null,
      specialty: document.getElementById("specialty").value || null,
      relevantExperience: document.getElementById("relevantExperience").value || null,
      motivation: document.getElementById("motivation").value || null,
      valueProposition: document.getElementById("valueProposition").value || null,
    };

    try {
      if (currentLetterId) {
        await api.coverLetters.update(currentLetterId, payload);
      } else {
        const created = await api.coverLetters.create(payload);
        currentLetterId = created.id;
      }
      await api.coverLetters.setSelections(currentLetterId, [...letterTechSelected], [...letterSkillSelected]);
      if (saveBtn) saveBtn.textContent = "Guardar cambios";
      letterSavedSnapshot = getLetterSnapshot();
      refreshLetterWizardState();
      showAlert(alertBox, "Carta guardada correctamente.", "success");
      if (typeof showToast === "function") showToast("Carta guardada correctamente.", "success");
      await loadLetters();
    } catch (err) {
      const errMsg = err.message || "No se pudo guardar la carta.";
      showAlert(alertBox, errMsg);
      if (typeof showToast === "function") showToast(errMsg, "error");
    } finally {
      isSavingLetter = false;
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  document.getElementById("printBtn").addEventListener("click", () => {
    document.getElementById("printModal").classList.remove("hidden");
  });

  document.getElementById("cancelPrintBtn").addEventListener("click", () => {
    document.getElementById("printModal").classList.add("hidden");
  });

  document.getElementById("confirmPrintBtn").addEventListener("click", () => {
    document.getElementById("printModal").classList.add("hidden");
    window.print();
  });
});
