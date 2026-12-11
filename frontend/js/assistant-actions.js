import { button, element, environmentLabel, safeDestination } from "./assistant-render.js";

const states = {
  pending: "Esperando confirmación", executing: "Ejecutando", verifying: "Verificando",
  completed: "Completado", cancelled: "Cancelado", expired: "Confirmación vencida", failed: "Fallido",
};

function bannerPreview(value, saved) {
  const frame = element("iframe", "ra-ai-action-preview");
  frame.title = "Vista previa de Banner Studio";
  frame.src = "/banner-studio/preview.html";
  const preview = !saved && value.attachment?.preview;
  const images = preview ? { desktopImage: preview, tabletImage: preview, mobileImage: preview } : {};
  frame.addEventListener("load", () => {
    frame.contentWindow?.updatePreview?.({ ...value, ...images, active: true }, { cleanView: true, assistantPreview: true });
  }, { once: true });
  return frame;
}

export function bannerControls(turn, actions) {
  const { banner } = turn.answer;
  if (banner.cancelled || turn.actionResult) return null;
  const ready = banner.missing.length === 0;
  const panel = element("section", "ra-ai-action");
  const form = element("form", "ra-ai-proposal-editor");
  form.hidden = ready;
  const status = element("p", "ra-ai-action-status");
  status.setAttribute("role", "status");
  const controls = element("div", "ra-ai-action-controls");
  const inputs = {};
  for (const [field, label, tag, maxLength] of [
    ["title", "Título", "input", 120], ["description", "Descripción", "textarea", 1500],
  ]) {
    if (!ready && !banner.missing.includes(label.toLowerCase())) continue;
    const wrapper = element("label", "", label);
    const input = element(tag);
    input.value = banner[field] ?? "";
    input.maxLength = maxLength;
    wrapper.append(input);
    form.append(wrapper);
    inputs[field] = input;
  }
  if (ready || banner.missing.includes("imagen")) {
    const wrapper = element("label", "", ready ? "Reemplazar imagen (opcional)" : "Imagen PNG o WebP");
    const input = element("input");
    input.type = "file";
    input.accept = "image/png,image/webp";
    wrapper.append(input);
    form.append(wrapper);
    inputs.image = input;
  }
  const submit = button("Actualizar borrador", "ra-ai-link ra-ai-action-primary");
  submit.type = "submit";
  form.append(submit, status);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const fields = { id: banner.id };
    for (const field of ["title", "description"]) {
      const value = inputs[field]?.value.trim();
      if (value && value !== banner[field]) fields[field] = value;
    }
    void actions.updateBanner(fields, inputs.image?.files[0], status, submit);
  });
  if (ready) {
    const edit = button("Corregir datos", "ra-ai-link", () => {
      form.hidden = !form.hidden;
      edit.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) form.querySelector("input")?.focus();
    });
    edit.setAttribute("aria-expanded", "false");
    controls.append(edit);
  } else {
    controls.append(button("Cancelar borrador", "ra-ai-link", () => actions.cancelBanner(banner.id)));
  }
  panel.append(controls, form);
  return panel;
}

function detailsList(entries) {
  const list = element("dl", "ra-ai-action-changes");
  for (const [label, value] of entries) {
    list.append(element("dt", "", label), element("dd", "", value || "Sin datos"));
  }
  return list;
}

function certificatePreview(result) {
  const preview = element("div", "ra-ai-certificate-preview");
  if (!document.querySelector('link[href="/certificate-studio/studio.css"]')) {
    const styles = element("link");
    styles.rel = "stylesheet";
    styles.href = "/certificate-studio/studio.css";
    document.head.append(styles);
  }
  import("/certificate-studio/thumbnail.js").then(({ renderDocumentThumbnail }) =>
    preview.append(renderDocumentThumbnail(result.document, { samplePreview: false })))
    .catch(() => { preview.textContent = "No se pudo mostrar la vista previa."; });
  return preview;
}

export function certificateBatchControls(batch, actions) {
  const panel = element("section", "ra-ai-action");
  const toolbar = element("div", "ra-ai-action-controls");
  const status = element("p", "ra-ai-action-status");
  status.setAttribute("role", "status");
  const picker = element("select");
  picker.setAttribute("aria-label", "Plantilla de certificados");
  const placeholder = element("option", "", "Selecciona una plantilla");
  placeholder.value = "";
  placeholder.disabled = true;
  picker.append(placeholder);
  for (const template of batch.templates) {
    const option = element("option", "", `${template.name} (rev. ${template.revision})`);
    option.value = template.id;
    picker.append(option);
  }
  picker.value = batch.template?.id ?? "";
  picker.onchange = () => void actions.selectCertificateTemplate(batch.id, picker.value);
  panel.append(picker);
  const run = async (operation, text) => {
    const controls = [...panel.querySelectorAll("button, select, input")];
    controls.forEach(control => { control.disabled = true; });
    status.textContent = text;
    try { await operation(); }
    catch (error) { status.textContent = error.name === "TimeoutError" ? "La revisión tardó demasiado. Vuelve a intentarlo." : error.message; }
    finally { controls.forEach(control => { control.disabled = false; }); }
  };
  if (batch.template) {
    const preview = element("details", "ra-ai-details");
    preview.append(element("summary", "", "Vista previa de plantilla"), certificatePreview(batch.template));
    panel.append(preview);
    const required = batch.template.document.fields.filter(field => field.required).map(field => field.label);
    if (required.length) panel.append(detailsList([["Campos obligatorios", required.join(", ")]]));
    const label = element("label", "", batch.summary ? "Reemplazar CSV" : "CSV de participantes");
    const file = element("input");
    file.type = "file";
    file.accept = ".csv,text/csv";
    label.append(file);
    panel.append(label);
    file.onchange = () => {
      const selected = file.files[0];
      file.value = "";
      if (selected) void run(() => actions.attachCertificateCsv(batch.id, selected), "Revisando archivo…");
    };
  }
  const summary = batch.summary;
  if (summary) {
    panel.append(detailsList([["Filas válidas", `${summary.valid} de ${summary.total}`], ["Columnas", summary.headers.join(", ")],
      ...(summary.valid !== summary.total ? [["Filas con errores", String(summary.total - summary.valid)], ["Duplicadas", String(summary.duplicates)]] : []),
      ...(summary.missing.length ? [["Campos sin asignar", summary.missing.join(", ")]] : [])]));
    if (summary.issues.length) {
      const issues = element("details");
      const list = element("ul");
      for (const issue of summary.issues) list.append(element("li", "", issue));
      issues.append(element("summary", "", "Ver observaciones"), list);
      panel.append(issues);
    }
    panel.append(element("p", "", "La confirmación traslada el lote al importador para revisarlo. La emisión se decide por separado en Certificate Studio."));
    const confirm = button("Confirmar y abrir importador", "ra-ai-link ra-ai-action-primary", () => void run(
      () => actions.openCertificateImport(batch.id, batch.version), "Abriendo Certificate Studio…"));
    confirm.dataset.certificateConfirm = "";
    toolbar.append(confirm);
  }
  toolbar.append(button("Cancelar lote", "ra-ai-link", () => void actions.cancelCertificateBatch(batch.id)));
  panel.append(toolbar, status);
  return panel;
}

function proposalEditor(result, turn, actions, status) {
  const panel = element("div", "ra-ai-proposal-editor");
  panel.hidden = true;
  const inputs = new Map();
  const fields = [
    ["professionalSummary", "Resumen profesional", result.changes.professionalSummary],
    ["currentRole", "Cargo actual", result.changes.currentRole],
    ["skills", "Tecnologías separadas por comas", result.changes.skills?.join(", ")],
    ["position", "Cargo de la experiencia", result.changes.experience?.position],
    ["organization", "Organización", result.changes.experience?.organization],
    ["startDate", "Inicio (AAAA-MM)", result.changes.experience?.startDate],
    ["endDate", "Fin (AAAA-MM)", result.changes.experience?.endDate],
  ];
  const additions = [
    ["language", [["name", "Idioma"], ["level", "Nivel"]]],
    ["project", [["title", "Título del proyecto"], ["description", "Descripción del proyecto"]]],
    ["education", [["title", "Título de la formación"], ["issuer", "Institución"], ["issueDate", "Fecha de formación"]]],
  ];
  for (const [group, descriptors] of additions) {
    if (!result.changes[group]) continue;
    for (const [key, title] of descriptors) fields.push([group + "." + key, title, result.changes[group][key]]);
  }
  for (const [key, title, value] of fields) {
    const label = element("label", "", title);
    let input;
    if (key === "language.level") {
      input = element("select");
      for (const [level, name] of [["nativo", "Nativo"], ["basico", "Básico"], ["intermedio", "Intermedio"], ["avanzado", "Avanzado"]]) {
        const option = element("option", "", name);
        option.value = level;
        input.append(option);
      }
    } else {
      input = element(["professionalSummary", "project.description"].includes(key) ? "textarea" : "input");
      if (key === "education.issueDate") input.type = "date";
      input.maxLength = ({ professionalSummary: 1000, "project.description": 650, "language.name": 55 })[key] ?? 150;
    }
    input.value = value ?? "";
    label.append(input);
    panel.append(label);
    inputs.set(key, input);
  }
  const submit = button("Actualizar propuesta", "ra-ai-link", () => {
    const read = key => inputs.get(key).value.trim();
    const changes = {};
    for (const key of ["professionalSummary", "currentRole"]) if (read(key)) changes[key] = read(key);
    if (read("skills")) changes.skills = read("skills").split(",").map(value => value.trim()).filter(Boolean);
    if (read("position")) {
      changes.experience = { position: read("position") };
      for (const key of ["organization", "startDate", "endDate"]) if (read(key)) changes.experience[key] = read(key);
      if (result.changes.experience?.description) changes.experience.description = result.changes.experience.description;
    }
    for (const [group, descriptors] of additions) {
      if (!result.changes[group] || !read(group + "." + descriptors[0][0])) continue;
      changes[group] = Object.fromEntries(descriptors.map(([key]) => [key, read(group + "." + key)]).filter(([, value]) => value));
      if (group === "education" && result.changes.education.formationType) changes.education.formationType = result.changes.education.formationType;
    }
    void actions.replan(turn, "graduate.apply_confirmed_changes", { changes }, status, submit);
  });
  panel.append(submit);
  return panel;
}

function importControls(result, turn, actions, status) {
  const row = element("div", "ra-ai-proposal-editor");
  const label = element("label", "", "Archivo de participantes CSV o XLSX");
  const file = element("input");
  file.type = "file";
  file.accept = ".xlsx,.csv";
  label.append(file);
  const preview = button("Preparar importación", "ra-ai-link", () => {
    if (!file.files?.length) { status.textContent = "Selecciona el archivo de participantes."; return; }
    void actions.prepareImport(turn, result.id, file.files[0], status, preview);
  });
  row.append(label, preview);
  return row;
}

function institutionalEditor(result, turn, actions, status) {
  const editor = element("div", "ra-ai-proposal-editor");
  const values = new Map();
  for (const [key, title, type] of [
    ["topic", "Tema", "text"], ["purpose", "Propósito", "text"], ["date", "Fecha", "date"], ["time", "Hora", "time"],
    ["venue", "Lugar o modalidad", "text"], ["audience", "Público", "text"], ["registration", "Enlace de inscripción", "url"],
    ["message", "Texto del comunicado", "textarea"],
  ]) {
    const label = element("label", "", title);
    const control = element(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") control.type = type;
    else control.rows = 3;
    control.value = result.fields[key] ?? (key === "message" ? result.body.split("\n")[0] : "");
    label.append(control);
    editor.append(label);
    values.set(key, control);
  }
  const propose = button(result.revision ? "Preparar revisión" : "Preparar borrador para guardar", "ra-ai-link", () => {
    const args = Object.fromEntries([...values].map(([key, control]) => [key, control.value.trim()]).filter(([, value]) => value));
    args.category = result.category;
    if (result.revision) args.draftId = result.id;
    void actions.replan(turn, "institutional.create_authorized_draft", args, status, propose);
  });
  editor.append(propose);
  return editor;
}

const workflowLabels = {
  pendiente: "Pendiente", preparando: "Preparando", esperando_informacion: "Esperando información",
  esperando_confirmacion: "Esperando confirmaciones", ejecutando: "Ejecutando", completado: "Completado",
  parcialmente_completado: "Parcialmente completado", cancelado: "Cancelado", fallido: "Fallido",
  pausado: "Pausado", interrumpido: "Interrumpido",
};

const supervisedLabels = {
  pendiente: "Pendiente", ejecutando: "Ejecutando", verificado: "Verificado",
  requiere_aprobacion_humana: "Esperando aprobación", parcial: "Resultado parcial",
  requiere_correccion: "Requiere corrección", bloqueado: "Bloqueado",
  no_verificable: "Sin verificación", cancelado: "Cancelado",
};
const supervisedReasons = {
  dependencia: "Dependencia sin completar", presupuesto: "Límite alcanzado", plazo: "Plazo agotado",
  revocacion: "Acceso revocado", interrupcion: "Resultado anterior incierto", confirmacion: "Confirmación sin completar",
  revision: "La revisión encontró observaciones",
};
const taskName = value => value.replace(/[-_]/g, " ");

function supervisedTasks(current) {
  const list = element("ul", "ra-ai-agent-list");
  list.setAttribute("aria-label", "Agentes y tareas del plan");
  for (const task of current.progress.tasks) {
    const item = element("li", "ra-ai-agent-task");
    const heading = element("div", "ra-ai-agent-task-head");
    const label = task.state === "ejecutando" && task.reviewOf ? "Revisando resultados" : supervisedLabels[task.state];
    const state = element("span", "ra-ai-agent-task-state", label);
    state.dataset.activity = task.state === "ejecutando" ? "ejecutando" : "";
    heading.append(element("strong", "", taskName(task.id)), state);
    item.append(heading, element("p", "", taskName(task.agent)));
    if (task.after.length) item.append(element("p", "", "Depende de " + task.after.map(taskName).join(", ")));
    if (Object.hasOwn(supervisedReasons, task.reason)) item.append(element("p", "", supervisedReasons[task.reason]));
    list.append(item);
  }
  return list;
}

export function workflowCard(workflow, context, turn, actions, preview = false) {
  const card = element("section", "ra-ai-workflow");
  const current = turn.workflowState ?? workflow;
  const supervised = context.farol && current.progress?.tasks?.length;
  const coordinating = supervised && current.status === "ejecutando"
    && new Set(current.progress.tasks.filter(task => task.state === "ejecutando").map(task => task.agent)).size > 1;
  const label = coordinating ? "Coordinando agentes" : workflowLabels[current.status] ?? current.status;
  const status = element("p", "ra-ai-action-status", label);
  status.setAttribute("role", "status");
  card.append(element("h3", "", current.title ?? "Tarea en preparación"), status);
  if (current.topic) card.append(element("p", "ra-ai-tutorial-meta", current.topic + " · revisión " + current.revision));
  if (preview && !supervised) return card;
  if (supervised) {
    card.append(supervisedTasks(current));
    if (!preview && !current.closed && ["ejecutando", "pausado", "interrumpido", "esperando_confirmacion"].includes(current.status)) {
      card.append(button("Consultar estado", "ra-ai-link", () => actions.refreshWorkflow(turn)));
      card.append(button("Cancelar operaciones pendientes", "ra-ai-link", () => actions.refreshWorkflow(turn, true)));
      if (["pausado", "interrumpido"].includes(current.status)) {
        card.append(button("Reanudar tarea", "ra-ai-link", () => actions.reviseTask(turn, "resume")));
      }
    }
    return card;
  }
  if (current.missingFields?.length) card.append(element("p", "", "Datos pendientes · " + current.missingFields.join(", ")));
  if (!current.steps?.length && !current.closed) card.append(button("Consultar estado", "ra-ai-link", () => actions.refreshWorkflow(turn)));
  if (current.failed_steps.length) card.append(element("p", "", "Pasos sin completar · " + current.failed_steps.join(", ")));
  if (!current.closed && (current.phase === "preparando" || current.operations.some(operation => operation.state === "pending"))) {
    card.append(button("Cancelar operaciones pendientes", "ra-ai-link", () => actions.refreshWorkflow(turn, true)));
  }
  if (current.revision && !current.closed && current.phase !== "preparando") card.append(button(current.paused ? "Reanudar tarea" : "Pausar tarea", "ra-ai-link",
    () => actions.reviseTask(turn, current.paused ? "resume" : "pause")));
  if (turn.answer.focusStep === "banner") card.append(element("p", "", "Confirma únicamente el banner en su tarjeta."));
  const revision = current.revision ?? workflow.revision ?? 0;
  if (!turn.workflowChildren || turn.childRevision !== revision || turn.workflowChildren.length !== current.steps?.length) {
    turn.childRevision = revision;
    turn.workflowChildren = (current.steps ?? workflow.steps ?? []).map(step => ({
      answer: { accion: step.action }, workflowParent: turn, stepId: step.id,
    }));
  }
  for (const child of turn.workflowChildren) {
    const operation = current.operations.find(item => item.confirmation === child.answer.accion.confirmation?.id);
    if (operation && operation.state !== "pending" && operation.state !== "executing") {
      child.actionResult = operation.result ?? { status: operation.state };
    }
    const result = actionCard(child.answer.accion, context, child, actions);
    if (current.paused) for (const control of result.querySelectorAll("button.ra-ai-action-primary")) control.disabled = true;
    if (revision && !current.closed && !current.paused && ["expired", "failed"].includes(operation?.state)) {
      result.append(button("Preparar nueva confirmación", "ra-ai-link", () => actions.reviseTask(turn, "renew", child.stepId)));
    }
    card.append(result);
  }
  return card;
}

export function actionCard(action, context, turn, actions) {
  const card = element("section", "ra-ai-action");
  const result = action.result;
  const state = turn.actionResult?.status ?? action.status;
  card.dataset.status = state;
  const status = element("p", "ra-ai-action-status", states[state]);
  status.setAttribute("role", "status");
  card.append(element("p", "ra-ai-action-agent", `${action.agent} · ${action.provider}`), status);
  if (action.editorial) card.append(element("p", "ra-ai-tutorial-meta", action.editorial.text + " · revisión " + action.editorial.revision));
  const row = element("div", "ra-ai-action-controls");
  const graduate = action.tool.startsWith("graduate.");
  const certificate = action.tool.startsWith("certificate.");
  const institutional = action.tool.startsWith("institutional.");
  const visual = action.tool.startsWith("visual.");
  const banner = result?.banner ?? (Array.isArray(result?.title) ? result : null);

  if (banner) card.append(element("h3", "", banner.title.join(" ")), bannerPreview(banner, state === "completed"));
  if (visual && typeof result?.image === "string" && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(result.image)) {
    const image = element("img", "ra-ai-visual-preview");
    image.src = result.image;
    image.alt = "Vista previa de un fondo geométrico azul simulado";
    card.append(element("h3", "", result.title), image, element("p", "ra-ai-tutorial-meta", result.width + " × " + result.height + " px · recurso local simulado"));
    if (!action.confirmation) row.append(button("Preparar incorporación a la biblioteca", "ra-ai-link", () =>
      actions.replan(turn, "visual.save_fixture", { target: result.target }, status, row.querySelector("button"))));
  }
  if (result?.document) {
    card.append(element("h3", "", result.name), certificatePreview(result), detailsList([
      ["Campos dinámicos", result.document.fields.map(field => field.label).join(" · ")],
    ]));
  }
  if (result?.differences) {
    const grid = element("div", "ra-ai-profile-differences");
    for (const diff of result.differences) {
      grid.append(element("h3", "", diff.field), detailsList([["Anterior", diff.before], ["Propuesto", diff.after]]));
    }
    if (grid.children.length) card.append(grid);
  }
  if (institutional && result?.fields) {
    card.append(element("h3", "", result.title), element("p", "ra-ai-institutional-copy", result.body));
    if (result.missing.length) card.append(element("p", "ra-ai-tutorial-meta", "Datos pendientes · " + result.missing.join(", ")));
  }
  if (institutional && Object.hasOwn(result ?? {}, "totalGraduates")) {
    card.append(detailsList([
      ["Graduados activos", String(result.totalGraduates)], ["Programas visibles", String(result.activePostgraduates)],
      ["Perfiles con trayectoria", result.trajectory == null ? "Muestra inferior a " + result.threshold : String(result.trajectory)],
      ["Cobertura", result.coverage == null ? "Sin muestra suficiente" : result.coverage + " %"],
    ]));
  }
  if (action.tool === "institutional.get_available_modules" && Array.isArray(result)) {
    const list = element("ul", "ra-ai-steps");
    for (const module of result) list.append(element("li", "", module.name + " · " + module.path));
    card.append(list);
  }
  if (action.tool === "review.check_campaign") {
    card.append(element("p", "", result.consistent ? "Los materiales conservan el tema del taller." : "Hay títulos que requieren revisión."),
      element("p", "ra-ai-tutorial-meta", result.warning));
  }
  for (const message of result?.warnings ?? []) card.append(element("p", "ra-ai-tutorial-meta", message));

  if (action.confirmation) {
    const label = graduate ? "Confirmar cambios" : certificate ? "Guardar plantilla" : visual ? "Confirmar fondo"
      : result?.attachment ? "Confirmar y guardar borrador" : "Confirmar borrador";
    card.append(detailsList([
      ["Entorno", environmentLabel(context)],
      ["Estado anterior", action.confirmation.before], ["Estado nuevo", action.confirmation.after],
      ["Registros afectados", String(action.confirmation.affected)],
    ]), element("p", "ra-ai-tutorial-meta", action.confirmation.warning));
    if (state === "pending") {
      row.append(button(label, "ra-ai-link ra-ai-action-primary", () => actions.settle(turn, "confirm", status, row)),
        button("Cancelar", "ra-ai-link", () => actions.settle(turn, "cancel", status, row)));
      if (graduate) {
        const editor = proposalEditor(result, turn, actions, status);
        const modify = button("Modificar propuesta", "ra-ai-link", () => {
          editor.hidden = !editor.hidden;
          modify.setAttribute("aria-expanded", String(!editor.hidden));
          if (!editor.hidden) editor.querySelector("textarea").focus();
        });
        modify.setAttribute("aria-expanded", "false");
        row.append(modify);
        card.append(editor);
      }
    } else if (state === "completed" && turn.actionResult?.id) {
      const saved = turn.actionResult;
      if (graduate) {
        row.append(button("Abrir ficha actualizada", "ra-ai-link", () => actions.openSection(saved.section)),
          button("Generar CV formal", "ra-ai-link", () => actions.openSection("cv")));
      } else if (certificate) {
        row.append(button("Abrir plantilla en Certificate Studio", "ra-ai-link", () => actions.openCertificate(saved.id)));
        card.append(importControls(saved, turn, actions, status));
      } else if (institutional) row.append(button("Abrir borrador institucional", "ra-ai-link", () => actions.openInstitutional(saved.id)));
      else if (visual) row.append(button("Abrir Studio", "ra-ai-link", () => actions.openVisual(result.target)));
      else row.append(button("Abrir borrador en el editor", "ra-ai-link", () => actions.openDraft(saved.id)));
    } else if (state === "failed" && turn.actionRetry) {
      row.append(button("Comprobar el resultado", "ra-ai-link", () => actions.settle(turn, turn.actionRetry, status, row)));
    }
  } else {
    if (institutional && result?.fields && !turn.workflowParent) card.append(institutionalEditor(result, turn, actions, status));
    if (action.draft) card.append(element("p", "ra-ai-copy", action.draft));
    for (const value of result?.suggested ?? []) card.append(element("p", "ra-ai-copy", value));
    for (const section of result?.sections ?? []) {
      if (!section.entries.length) continue;
      card.append(element("h3", "", section.title));
      const list = element("ul", "ra-ai-steps");
      for (const entry of section.entries) if (entry) list.append(element("li", "", entry));
      card.append(list);
    }
    if (action.tool === "banner.prepare_variants" && result.length) {
      const frame = element("div", "ra-ai-variant");
      frame.append(bannerPreview(result[0].design));
      card.append(frame);
      let selection = result[0];
      for (const item of result) {
        const { style, design } = item;
        const styleName = { cinematic: "Cinematográfica", institutional: "Institucional", poster: "Cartel" }[style];
        row.append(button(styleName, "ra-ai-link", () => {
          selection = item;
          frame.replaceChildren(bannerPreview(design));
        }));
      }
      const propose = button("Preparar variante para guardar", "ra-ai-link",
        () => actions.replan(turn, "banner.create_draft", selection.args, status, propose));
      row.append(propose);
    }
    if (result?.section) row.append(button(result.section === "cv" ? "Generar CV formal" : "Abrir sección",
      "ra-ai-link", () => actions.openSection(result.section)));
    const target = result?.route ?? result;
    if (action.tool === "navigation.start_tour" && context.recorridos.some(tour => tour.id === result?.id)) {
      row.append(button("Iniciar recorrido", "ra-ai-link", () => actions.tour(result.id)));
    }
    if (!result?.section && typeof target?.ruta === "string" && safeDestination(context, target.ruta, target.id)) {
      row.append(button("Abrir módulo", "ra-ai-link", () => actions.navigate(target.ruta, target.id)));
    }
  }
  if (turn.imported) {
    const imported = turn.imported;
    card.append(element("p", "ra-ai-copy", `${imported.accepted} de ${imported.total} filas válidas. Lote en preparación.`));
    card.append(detailsList(Object.entries(imported.mapping).map(([key, index]) => [key, imported.headers[index]])));
    for (const sample of imported.preview) card.append(element("p", "ra-ai-tutorial-meta", Object.values(sample).join(" · ")));
    for (const warning of imported.warnings) card.append(element("p", "ra-ai-tutorial-meta", warning));
  }
  if (action.usage?.requests === 0) card.append(element("p", "ra-ai-tutorial-meta", "Consumo externo · 0 solicitudes"));
  if (row.children.length) card.append(row);
  return card;
}
