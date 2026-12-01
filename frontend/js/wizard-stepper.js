/**
 * Componente reutilizable de asistente multipaso (Stepper) para Registro de Graduados UAJMS.
 * Mantiene los paneles en el DOM para conservar el estado de inputs, chips, filas y adjuntos.
 */
(function (global) {
  function createWizardStepper(options = {}) {
    const {
      navContainer,
      progressContainer = null,
      panels = [],
      steps = [],
      prevBtn = null,
      nextBtn = null,
      skipToReviewBtn = null,
      reviewStepIndex = null,
      allowFreeNavigation = true,
      initialStep = 0,
      validateStep = null,
      onStepChange = null,
      scrollTarget = null,
      scrollEnabled = true,
      compact = false,
      hideDirtyPill = false,
    } = options;

    const panelList = Array.from(panels);
    const totalSteps = Math.min(steps.length, panelList.length);
    if (!navContainer || totalSteps === 0) return null;

    let currentIndex = Math.max(0, Math.min(initialStep, totalSteps - 1));
    const stepButtons = [];
    const stepStates = steps.slice(0, totalSteps).map((s) => ({
      completed: Boolean(s.completed),
      dirty: false,
      invalid: false,
      optional: Boolean(s.optional),
      statusText: "",
    }));

    // Renderizar barra de progreso si existe contenedor
    let progressElements = null;
    if (progressContainer) {
      progressContainer.innerHTML = "";
      progressContainer.classList.add("wizard-progress-header");
      if (compact) progressContainer.classList.add("is-compact");

      const topRow = document.createElement("div");
      topRow.className = "wizard-progress-top";

      const stepCounter = document.createElement("div");
      stepCounter.className = "wizard-progress-counter";

      const stepKicker = document.createElement("span");
      stepKicker.className = "wizard-progress-kicker";
      const stepNameEl = document.createElement("strong");
      stepNameEl.className = "wizard-progress-title";
      stepCounter.append(stepKicker, stepNameEl);

      const metaRow = document.createElement("div");
      metaRow.className = "wizard-progress-meta";

      const completionPill = document.createElement("span");
      completionPill.className = "wizard-status-pill is-neutral";

      const dirtyPill = document.createElement("span");
      dirtyPill.className = "wizard-status-pill is-saved";
      dirtyPill.setAttribute("aria-live", "polite");
      if (hideDirtyPill) dirtyPill.hidden = true;

      metaRow.append(completionPill, dirtyPill);
      topRow.append(stepCounter, metaRow);

      const track = document.createElement("div");
      track.className = "wizard-progress-track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");

      const fill = document.createElement("div");
      fill.className = "wizard-progress-fill";
      track.appendChild(fill);

      progressContainer.append(topRow, track);
      progressElements = { stepKicker, stepNameEl, completionPill, dirtyPill, track, fill };
    }

    // Construir barra stepper accesible (role="tablist")
    navContainer.innerHTML = "";
    navContainer.classList.add("wizard-stepper-nav");
    if (compact) navContainer.classList.add("is-compact");
    navContainer.setAttribute("role", "tablist");
    if (!navContainer.getAttribute("aria-label")) {
      navContainer.setAttribute("aria-label", "Pasos del formulario");
    }

    steps.slice(0, totalSteps).forEach((step, index) => {
      const btnId = step.tabId || `wizardTab-${step.id || index + 1}`;
      const panel = panelList[index];
      const panelId = panel.id || `wizardPanel-${step.id || index + 1}`;
      panel.id = panelId;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", btnId);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = btnId;
      btn.className = "wizard-step-btn";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-controls", panelId);
      btn.dataset.stepIndex = String(index);

      const numSpan = document.createElement("span");
      numSpan.className = "wizard-step-num";
      numSpan.textContent = String(index + 1);

      const textWrap = document.createElement("span");
      textWrap.className = "wizard-step-text";

      const labelSpan = document.createElement("span");
      labelSpan.className = "wizard-step-label";
      labelSpan.textContent = step.shortLabel || step.label || `Paso ${index + 1}`;

      const subSpan = document.createElement("span");
      subSpan.className = "wizard-step-sub";
      subSpan.textContent = step.optional ? "Opcional" : "Requerido";

      textWrap.append(labelSpan, subSpan);

      const dotSpan = document.createElement("span");
      dotSpan.className = "wizard-step-dot";
      dotSpan.setAttribute("aria-hidden", "true");

      btn.append(numSpan, textWrap, dotSpan);

      btn.addEventListener("click", () => {
        goTo(index, { scroll: true, focus: false });
      });

      btn.addEventListener("keydown", (e) => {
        let target = null;
        if (e.key === "ArrowRight") target = (index + 1) % totalSteps;
        else if (e.key === "ArrowLeft") target = (index - 1 + totalSteps) % totalSteps;
        else if (e.key === "Home") target = 0;
        else if (e.key === "End") target = totalSteps - 1;
        if (target !== null) {
          e.preventDefault();
          goTo(target, { scroll: false, focus: true });
        }
      });

      navContainer.appendChild(btn);
      stepButtons.push({ btn, numSpan, subSpan, dotSpan, step });

      if (index < totalSteps - 1) {
        const line = document.createElement("div");
        line.className = "wizard-step-line";
        line.setAttribute("aria-hidden", "true");
        navContainer.appendChild(line);
      }
    });

    function syncStepButtonVisual(index) {
      const item = stepButtons[index];
      const st = stepStates[index];
      if (!item || !st) return;

      const isActive = index === currentIndex;
      item.btn.classList.toggle("is-active", isActive);
      item.btn.classList.toggle("is-completed", st.completed && !st.dirty && !st.invalid);
      item.btn.classList.toggle("is-dirty", st.dirty);
      item.btn.classList.toggle("is-invalid", st.invalid && !st.dirty);

      item.btn.setAttribute("aria-selected", isActive ? "true" : "false");
      item.btn.setAttribute("tabindex", isActive ? "0" : "-1");
      if (isActive) item.btn.setAttribute("aria-current", "step");
      else item.btn.removeAttribute("aria-current");

      if (st.dirty) {
        item.numSpan.textContent = String(index + 1);
        item.subSpan.textContent = st.statusText || "Sin guardar";
      } else if (st.invalid) {
        item.numSpan.textContent = "!";
        item.subSpan.textContent = st.statusText || "Faltan datos";
      } else if (st.completed) {
        item.numSpan.textContent = "✓";
        item.subSpan.textContent = st.statusText || "Guardado";
      } else {
        item.numSpan.textContent = String(index + 1);
        item.subSpan.textContent = st.statusText || (st.optional ? "Opcional" : "Pendiente");
      }
    }

    function syncPanelsAndFooter() {
      panelList.forEach((panel, idx) => {
        const isTarget = idx === currentIndex;
        panel.hidden = !isTarget;
        panel.classList.toggle("is-active", isTarget);
      });

      stepButtons.forEach((_, idx) => syncStepButtonVisual(idx));

      if (prevBtn) {
        prevBtn.disabled = currentIndex === 0;
      }
      if (nextBtn) {
        const isLast = currentIndex >= totalSteps - 1;
        nextBtn.hidden = isLast;
        nextBtn.disabled = isLast;
      }
      if (skipToReviewBtn && reviewStepIndex !== null) {
        skipToReviewBtn.hidden = currentIndex >= reviewStepIndex;
      }

      if (progressElements) {
        const currentStep = steps[currentIndex] || {};
        progressElements.stepKicker.textContent = `Paso ${currentIndex + 1} de ${totalSteps}`;
        progressElements.stepNameEl.textContent = currentStep.label || currentStep.shortLabel || "";
      }
    }

    function goTo(targetIndex, { scroll = true, focus = false, bypassValidation = false } = {}) {
      const nextIdx = Number(targetIndex);
      if (!Number.isInteger(nextIdx) || nextIdx < 0 || nextIdx >= totalSteps) return false;

      if (
        !bypassValidation &&
        !allowFreeNavigation &&
        nextIdx > currentIndex &&
        typeof validateStep === "function"
      ) {
        for (let i = currentIndex; i < nextIdx; i += 1) {
          if (validateStep(i) === false) return false;
        }
      }

      const prevIdx = currentIndex;
      currentIndex = nextIdx;
      syncPanelsAndFooter();

      if (focus && stepButtons[currentIndex]) {
        stepButtons[currentIndex].btn.focus();
      } else if (scroll && scrollEnabled) {
        const target = scrollTarget || progressContainer || navContainer;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      if (typeof onStepChange === "function" && prevIdx !== currentIndex) {
        onStepChange(currentIndex, prevIdx);
      }
      return true;
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", () => goTo(currentIndex - 1, { scroll: true }));
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => goTo(currentIndex + 1, { scroll: true }));
    }
    if (skipToReviewBtn && reviewStepIndex !== null) {
      skipToReviewBtn.addEventListener("click", () => goTo(reviewStepIndex, { scroll: true }));
    }

    syncPanelsAndFooter();

    return {
      goTo,
      next: () => goTo(currentIndex + 1, { scroll: true }),
      prev: () => goTo(currentIndex - 1, { scroll: true }),
      getCurrentIndex: () => currentIndex,
      setStepState(index, patch = {}) {
        if (!stepStates[index]) return;
        Object.assign(stepStates[index], patch);
        syncStepButtonVisual(index);
      },
      updateProgress({
        completedCount = 0,
        totalDataSteps = totalSteps,
        dirtyCount = 0,
        completionText = null,
        statusText = null,
        statusClass = null,
      } = {}) {
        if (!progressElements) return;
        const pct = totalDataSteps > 0 ? Math.round((completedCount / totalDataSteps) * 100) : 0;
        progressElements.fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
        progressElements.track.setAttribute("aria-valuenow", String(pct));
        progressElements.completionPill.textContent =
          completionText !== null
            ? completionText
            : `${completedCount} de ${totalDataSteps} secciones con datos`;

        if (statusText !== null) {
          progressElements.dirtyPill.className = `wizard-status-pill ${statusClass || "is-neutral"}`;
          progressElements.dirtyPill.textContent = statusText;
        } else if (dirtyCount > 0) {
          progressElements.dirtyPill.className = "wizard-status-pill is-dirty";
          progressElements.dirtyPill.textContent =
            dirtyCount === 1
              ? "1 sección con cambios sin guardar"
              : `${dirtyCount} secciones con cambios sin guardar`;
        } else {
          progressElements.dirtyPill.className = "wizard-status-pill is-saved";
          progressElements.dirtyPill.textContent = "Cambios al día";
        }
      },
    };
  }

  global.createWizardStepper = createWizardStepper;
})(window);
