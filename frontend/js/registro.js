function populateGraduationYearSelect() {
  const select = document.getElementById("graduationYear");
  if (!select) return;
  const currentYear = Math.max(new Date().getFullYear(), 2026);
  const startYear = 1980;

  for (let year = currentYear; year >= startYear; year -= 1) {
    select.appendChild(el("option", { value: String(year), text: String(year) }));
  }
}

function initRegistro() {
  populateGraduationYearSelect();

  const form = document.getElementById("registerForm");
  const alertBox = document.getElementById("alertBox");
  const firstNameEl = document.getElementById("firstName");
  const lastNameEl = document.getElementById("lastName");
  const gradYearEl = document.getElementById("graduationYear");
  const emailEl = document.getElementById("email");
  const pwdInput = document.getElementById("password");
  const termsCheckbox = document.getElementById("termsAccepted");
  const reviewBox = document.getElementById("registroReviewBox");

  // Toggle de visualización de contraseña
  const toggleBtn = document.getElementById("togglePasswordBtn");
  if (toggleBtn && pwdInput) {
    toggleBtn.addEventListener("click", () => {
      const isPassword = pwdInput.type === "password";
      pwdInput.type = isPassword ? "text" : "password";
      toggleBtn.setAttribute("aria-label", isPassword ? "Ocultar contraseña" : "Mostrar contraseña");
      toggleBtn.setAttribute("title", isPassword ? "Ocultar contraseña" : "Mostrar contraseña");
      const eye = toggleBtn.querySelector(".icon-eye");
      const eyeOff = toggleBtn.querySelector(".icon-eye-off");
      if (eye && eyeOff) {
        eye.style.display = isPassword ? "none" : "block";
        eyeOff.style.display = isPassword ? "block" : "none";
      }
    });
  }

  const viewTermsLink = document.getElementById("viewTermsLink");
  if (viewTermsLink) {
    viewTermsLink.addEventListener("click", (e) => {
      e.preventDefault();
      showTermsModal({ canClose: true });
    });
  }

  function stepIssue(stepIndex) {
    if (stepIndex === 0) {
      if (!firstNameEl?.value.trim()) return [firstNameEl, "Ingresa tus nombres para continuar."];
      if (!lastNameEl?.value.trim()) return [lastNameEl, "Ingresa tus apellidos para continuar."];
      if (!gradYearEl?.value) return [gradYearEl, "Selecciona tu año de graduación para continuar."];
    }
    if (stepIndex === 1) {
      const em = emailEl?.value.trim() || "";
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        return [emailEl, "Ingresa un correo electrónico válido."];
      }
      const minimum = pwdInput?.minLength ?? 8;
      if ((pwdInput?.value.length ?? 0) < minimum) return [pwdInput, `La contraseña debe tener al menos ${minimum} caracteres.`];
    }
    if (stepIndex === 2 && !termsCheckbox?.checked) return [viewTermsLink, "Lee los términos. Si estás de acuerdo, marca la casilla en el formulario."];
    return null;
  }

  function validateStep(stepIndex, { silent = false } = {}) {
    const issue = stepIssue(stepIndex);
    if (!issue) return true;
    if (!silent && stepIndex < 2) {
      const [field, message] = issue;
      showAlert(alertBox, message);
      field?.focus();
    }
    return false;
  }

  let wizard = null;
  let lastField;
  form?.addEventListener("focusin", ({ target }) => { if (target.matches("input, select")) lastField = target; });

  // Only fixed labels and validation messages cross from the form to the chat.
  window.registrationAssistantHelp = query => {
    const phrase = query.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9 ]/gu, " ").replace(/\s+/g, " ").trim();
    const step = wizard?.getCurrentIndex() ?? 0;
    const panel = form?.querySelector(`[data-wizard-step="${step}"]`);
    if (!panel) return null;
    const reply = (label, text, control) => ({ label, text, control });
    if (/^(?:que documentos (?:necesito|debo presentar)|(?:necesito|me piden) (?:algun )?documento)(?: para registrarme)?$/.test(phrase)) {
      return reply("Documentos para el registro", "Este formulario pide tus nombres, apellidos, año de graduación, correo y una contraseña. Completa esos datos aquí mismo. En la última etapa podrás revisar los términos.", "firstName");
    }
    if (/^(?:para que|por que) (?:me )?pide(?:n)? (?:mi |el )?correo(?: electronico)?$/.test(phrase)) {
      return reply("Correo de acceso", "Ese correo sirve para iniciar sesión y recibir el enlace de verificación. Usa una dirección a la que puedas acceder.", "email");
    }
    if (/^que (?:sucede|pasa|hago) despues de (?:registrarme|crear (?:mi|la) cuenta)$/.test(phrase)) {
      return reply("Después del registro", "Una vez creada la cuenta, revisa tu correo y abre el enlace de verificación para confirmar tu dirección.");
    }
    if (/^(?:(?:me equivoque|cometi un error)(?: en (?:un dato|mis datos|el correo))?|como (?:corrijo|edito|cambio) (?:un dato|mis datos|el correo))$/.test(phrase)) {
      return reply("Corregir un dato", step === 0 ? "Puedes corregir el dato en el campo donde lo escribiste."
        : "Usa Anterior para volver al paso correspondiente. En la pantalla de revisión también puedes usar Editar.", step === 0 ? "firstName" : "registroPrevBtn");
    }
    const asksForProgress = /^(?:que (?:informacion|datos?) me (?:falta|faltan)|que me falta|no puedo (?:continuar|avanzar|seguir)|por que no (?:puedo|me deja) (?:continuar|avanzar|seguir)|como (?:termino|completo|finalizo)(?: el registro)?|que (?:hago|sigue)(?: ahora| despues)?)$/;
    const asksForField = /^(?:no (?:entiendo|entendi) (?:este campo|el campo|que poner)|que (?:pongo|escribo|significa)|donde (?:coloco|pongo|escribo) mis datos)(?: .*)?$/;
    const asksToStart = /^(?:quiero registrarme|como me registro|no se por donde (?:comenzar|empezar)|como (?:empiezo|inicio) el registro|que necesito para (?:comenzar|registrarme))$/;
    const asksAboutThisStep = /^(?:y )?(?:como (?:lleno|yeno|relleno|completo) (?:mis datos|(?:el|este) formulario|esto)|que (?:datos?|informacion) (?:necesito|pongo|debo (?:llenar|poner))(?: aqui)?|como (?:continuo|kontinuo|avanzo|sigo)(?: desde aqui)?|cual es el siguiente paso|ayudame a (?:completar|llenar|rellenar) (?:esto|mis datos|(?:el|este) formulario))(?: por favor)?$/;
    if (!asksForProgress.test(phrase) && !asksForField.test(phrase) && !asksToStart.test(phrase)
        && !asksAboutThisStep.test(phrase)) return null;
    if (asksForField.test(phrase) && step === 0 && (lastField === gradYearEl || /\b(?:ano|gestion|promocion)\b/.test(phrase))) {
      return reply("Año de graduación", "Selecciona el año en que te graduaste, tal como figura en tus antecedentes de egreso.", "graduationYear");
    }
    if (asksForField.test(phrase) && /\b(?:contrasena|clave)\b/.test(phrase) && step === 1) {
      return reply("Contraseña de acceso", `Crea una contraseña de al menos ${pwdInput.minLength} caracteres y escríbela directamente en el formulario.`, "password");
    }
    const guidance = ["Estás en Datos. Aquí van tus nombres, apellidos y año de graduación.",
      "Estás en Acceso. Usa un correo al que tengas acceso y crea tu contraseña directamente en el formulario.",
      "Estás en Confirmar. Revisa los datos antes de crear tu cuenta."];
    const issue = stepIssue(step);
    if (issue) return reply("Ayuda con este paso", `${guidance[step]} ${issue[1]}`, issue[0]?.id);
    return step < 2 ? reply("Siguiente paso del registro", `${guidance[step]} Puedes pulsar Continuar.`, "registroNextBtn")
      : reply("Siguiente paso del registro", `${guidance[step]} Cuando estés listo, pulsa Crear mi cuenta y revisa tu correo de verificación.`, "registerSubmitBtn");
  };

  function renderReviewSummary() {
    if (!reviewBox) return;
    const fullName = [firstNameEl?.value.trim(), lastNameEl?.value.trim()].filter(Boolean).join(" ") || "—";
    const year = gradYearEl?.value || "—";
    const email = emailEl?.value.trim() || "—";
    const pwdLen = (pwdInput?.value || "").length;

    reviewBox.replaceChildren(
      el("div", { class: "auth-review-item" }, [
        el("div", {}, [
          el("span", { class: "auth-review-label", text: "Graduado / Egresado" }),
          el("strong", { class: "auth-review-value", text: `${fullName} · Promoción ${year}` }),
        ]),
        el("button", {
          type: "button",
          class: "btn btn-secondary auth-review-edit",
          text: "Editar",
          onclick: () => wizard?.goTo(0, { bypassValidation: true }),
        }),
      ]),
      el("div", { class: "auth-review-item" }, [
        el("div", {}, [
          el("span", { class: "auth-review-label", text: "Cuenta y contraseña" }),
          el("strong", { class: "auth-review-value", text: `${email} · ${pwdLen >= 8 ? `${pwdLen} caracteres` : "Pendiente"}` }),
        ]),
        el("button", {
          type: "button",
          class: "btn btn-secondary auth-review-edit",
          text: "Editar",
          onclick: () => wizard?.goTo(1, { bypassValidation: true }),
        }),
      ])
    );
  }

  function refreshWizardStatus() {
    if (!wizard) return;
    const s0 = validateStep(0, { silent: true });
    const s1 = validateStep(1, { silent: true });
    const s2 = validateStep(2, { silent: true });

    wizard.setStepState(0, { completed: s0, statusText: s0 ? "Completo" : "Obligatorio" });
    wizard.setStepState(1, { completed: s1, statusText: s1 ? "Completo" : "Obligatorio" });
    wizard.setStepState(2, { completed: s0 && s1 && s2, statusText: s2 ? "Aceptado" : "Confirmar" });

    const done = [s0, s1, s2].filter(Boolean).length;
    wizard.updateProgress({
      completedCount: done,
      totalDataSteps: 3,
      completionText: `${done} de 3 pasos listos`,
      statusText: s0 && s1 && s2 ? "Listo para crear cuenta" : "Completa los pasos obligatorios",
      statusClass: s0 && s1 && s2 ? "is-saved" : "is-neutral",
    });
    renderReviewSummary();
  }

  if (typeof window.createWizardStepper === "function") {
    wizard = window.createWizardStepper({
      navContainer: document.getElementById("registroStepperNav"),
      progressContainer: document.getElementById("registroWizardProgress"),
      panels: document.querySelectorAll("#registerForm > .wizard-step-panel"),
      steps: [
        { id: "personal", shortLabel: "Datos", label: "Datos personales y promoción", optional: false },
        { id: "account", shortLabel: "Acceso", label: "Correo y contraseña", optional: false },
        { id: "review", shortLabel: "Confirmar", label: "Revisión y términos", optional: false },
      ],
      prevBtn: document.getElementById("registroPrevBtn"),
      nextBtn: document.getElementById("registroNextBtn"),
      allowFreeNavigation: false,
      compact: true,
      hideDirtyPill: false,
      scrollTarget: document.getElementById("registroWizardShell"),
      validateStep: (idx) => {
        clearAlert(alertBox);
        return validateStep(idx, { silent: false });
      },
      onStepChange: () => {
        clearAlert(alertBox);
        refreshWizardStatus();
      },
    });
    refreshWizardStatus();
  }

  form?.addEventListener("input", refreshWizardStatus);
  form?.addEventListener("change", refreshWizardStatus);

  let submitting = false;
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (submitting) return;
      clearAlert(alertBox);

      if (!validateStep(0, { silent: false })) {
        wizard?.goTo(0, { bypassValidation: true });
        return;
      }
      if (!validateStep(1, { silent: false })) {
        wizard?.goTo(1, { bypassValidation: true });
        return;
      }
      if (!termsCheckbox.checked) {
        showAlert(alertBox, "Debes marcar la casilla para confirmar que entendiste y aceptas los términos y condiciones antes de registrarte.");
        termsCheckbox.focus();
        return;
      }

      const submitBtn = document.getElementById("registerSubmitBtn") || form.querySelector("button[type=submit]");
      submitting = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        await api.auth.register({
          firstName: firstNameEl.value.trim(),
          lastName: lastNameEl.value.trim(),
          graduationYear: Number(gradYearEl.value),
          email: emailEl.value.trim(),
          password: pwdInput.value,
          termsAccepted: true,
        });
        if (typeof showToast === "function") {
          showToast("Cuenta creada correctamente. Revisa tu correo para verificarla.", "success");
        }
        window.location.href = "/fichapersonal";
      } catch (err) {
        showAlert(alertBox, err.message || "No se pudo crear la cuenta.");
        if (typeof showToast === "function") {
          showToast(err.message || "No se pudo crear la cuenta.", "error");
        }
      } finally {
        submitting = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  if (typeof renderTopbar === "function") {
    renderTopbar();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initRegistro);
} else {
  initRegistro();
}
