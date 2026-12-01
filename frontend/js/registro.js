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

  function validateStep(stepIndex, { silent = false } = {}) {
    if (stepIndex === 0) {
      const fn = firstNameEl?.value.trim() || "";
      const ln = lastNameEl?.value.trim() || "";
      const yr = gradYearEl?.value || "";
      if (!fn) {
        if (!silent) {
          showAlert(alertBox, "Ingresa tus nombres para continuar.");
          firstNameEl?.focus();
        }
        return false;
      }
      if (!ln) {
        if (!silent) {
          showAlert(alertBox, "Ingresa tus apellidos para continuar.");
          lastNameEl?.focus();
        }
        return false;
      }
      if (!yr) {
        if (!silent) {
          showAlert(alertBox, "Selecciona tu año de graduación para continuar.");
          gradYearEl?.focus();
        }
        return false;
      }
      return true;
    }

    if (stepIndex === 1) {
      const em = emailEl?.value.trim() || "";
      const pw = pwdInput?.value || "";
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        if (!silent) {
          showAlert(alertBox, "Ingresa un correo electrónico válido.");
          emailEl?.focus();
        }
        return false;
      }
      if (pw.length < 8) {
        if (!silent) {
          showAlert(alertBox, "La contraseña debe tener al menos 8 caracteres.");
          pwdInput?.focus();
        }
        return false;
      }
      return true;
    }

    if (stepIndex === 2) {
      return Boolean(termsCheckbox?.checked);
    }

    return true;
  }

  let wizard = null;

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
