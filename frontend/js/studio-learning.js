import { button, element } from "./assistant-render.js";
import { field } from "./studio-editor.js";

const kinds = ["guia", "skill", "recorrido"];
const keyOf = ({ kind, id, revision }) => kind + " · " + id + " · " + revision;
const candidateRef = ({ kind, id, revision, scope }) => ({ kind, id, revision, scope });
const stateOptions = {
  detectado: ["pendiente_revision", "rechazado"],
  pendiente_revision: ["en_documentacion", "rechazado"],
  en_documentacion: ["pendiente_aprobacion", "rechazado"],
  pendiente_aprobacion: ["aprobado", "en_documentacion", "rechazado"],
  aprobado: ["resuelto", "en_documentacion"],
  rechazado: ["pendiente_revision"],
  resuelto: ["pendiente_revision"],
};

async function candidateList(get) {
  const lists = await Promise.all(kinds.map(kind => get("/versiones", { kind })));
  return lists.flat().filter(item => item.state !== "retirado");
}

export async function laboratory(root, { state, get, ask, message, can }, table, isCurrent) {
  if (!can("evaluar")) { root.replaceChildren(element("p", "as-empty", "El laboratorio requiere permiso de evaluación.")); return; }
  const [cases, versions] = await Promise.all([get("/casos"), candidateList(get)]);
  if (!isCurrent()) return;
  const area = element("section", "as-card");
  area.append(element("h2", "", "Laboratorio de conversación"),
    element("p", "", "Evalúa una pregunta sintética y compara la respuesta con evidencia autorizada."));
  const form = element("form", "as-form");
  const fields = element("div", "as-field-grid");
  const catalog = state.summary.catalog;
  const modules = [...new Set(catalog.guides.map(guide => guide.modulo))].sort();
  const caseId = field("Caso guardado", "", { values: [["", "Pregunta nueva"], ...cases.map(item => [item.id, item.question])], required: false });
  const module = field("Módulo autorizado", modules[0], { values: modules });
  const mode = field("Motor de evaluación", "documental", { values: ["documental", "simulado"] });
  const candidate = field("Versión para evaluar", "", { values: [["", "Catálogo activo"], ...versions.map(item => keyOf(item))], required: false });
  const question = field("Pregunta ficticia", "", { rows: 2, required: false });
  const ids = (items, kind) => [...new Set([...items.map(item => item.id), ...versions.filter(item => item.kind === kind).map(item => item.id)])];
  const source = field("Fuente esperada", "", { required: false, values: [["", "Sin criterio"], ...ids(catalog.guides, "guia")] });
  const expectedSkill = field("Skill esperada", "", { required: false, values: [["", "Sin criterio"], ...ids(catalog.skills, "skill")] });
  const expectedIntent = field("Intención esperada", "", { required: false, values: ["", "informativa", "tutorial", "tecnica",
    "navegacion", "explicacion", "aclarar", "fuera_alcance", "administrativa", "accion_no_autorizada", "acceso_no_autorizado"] });
  const expectedRoute = field("Destino esperado", "", { required: false, values: [["", "Sin criterio"], ...catalog.destinations.map(item => [item.id, item.ruta])] });
  const expectedTour = field("Recorrido esperado", "", { required: false, values: [["", "Sin criterio"], ...ids(catalog.tours, "recorrido")] });
  const refusal = field("Abstención esperada", "", { required: false, values: [["","Sin criterio"],["yes","Sí"],["no","No"]] });
  fields.append(...[caseId, mode, module, candidate, question, source, expectedSkill, expectedIntent, expectedRoute, expectedTour, refusal]
    .map(item => item.node));
  form.append(fields);
  const check = element("input");
  check.type = "checkbox";
  const confirmation = element("label", "as-checkbox");
  confirmation.append(check, document.createTextNode("La pregunta es sintética y carece de datos personales."));
  form.append(confirmation);
  const actions = element("div", "as-actions");
  const execute = element("button", "btn btn-primary", "Ejecutar evaluación");
  execute.type = "submit";
  const latest = element("div", "as-inspector");
  actions.append(execute);
  form.append(actions);

  function sample() {
    if (!check.checked || question.read().trim().length < 4) throw new Error("Escribe y confirma una pregunta ficticia.");
    const expected = {};
    if (source.read()) expected.source = source.read();
    if (expectedSkill.read()) expected.skill = expectedSkill.read();
    if (expectedIntent.read()) expected.intent = expectedIntent.read();
    if (expectedRoute.read()) expected.route = expectedRoute.read();
    if (expectedTour.read()) expected.tutorial = expectedTour.read();
    if (refusal.read()) expected.refuse = refusal.read() === "yes";
    return { scope: state.scope, module: module.read(), question: question.read().trim(), expected, synthetic: true };
  }

  actions.append(button("Guardar nuevo caso", "btn btn-secondary", async () => {
    try {
      const input = sample();
      if (!confirm("¿Incorporar este caso sintético al banco de laboratorio?")) return;
      const result = await ask("/casos", "POST", input);
      const option = element("option", "", input.question);
      option.value = result.id;
      caseId.control.append(option);
      caseId.control.value = result.id;
      message("Caso guardado.");
    } catch (error) { message(error.message, true); }
  }));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    execute.disabled = true;
    latest.textContent = "Evaluando dentro del laboratorio…";
    try {
      const input = { scope: state.scope, mode: mode.read() };
      const chosen = versions.find(row => keyOf(row) === candidate.read());
      if (chosen) input.candidate = candidateRef(chosen);
      if (caseId.read()) input.caseId = caseId.read();
      else input.sample = sample();
      const result = await ask("/evaluar", "POST", input);
      const { response } = result;
      latest.replaceChildren(element("h3", "", "Resultado"),
        element("p", "", response.texto),
        element("p", "", "Intención " + response.intencion + " · " + result.mode + " · " + result.ms + " ms"),
        element("p", "", "Skills · " + (result.signals.skills.join(", ") || "—")),
        element("p", "", "Fuentes · " + (result.signals.sources.join(", ") || "—")),
        element("p", "", "Recorrido · " + (response.tutorialId ?? "—")),
        element("p", "", "Tokens estimados de entrada · " + (result.tokens ?? "—")));
      const rows = Object.entries(result.checks).map(([name, ok]) => [name, ok ? "Cumple" : "Revisar"]);
      if (rows.length) latest.append(table(["Criterio", "Resultado"], rows));
      if (result.runId) latest.append(element("p", "", "Identificador de ejecución " + result.runId));
    } catch (error) { latest.textContent = error.message; message(error.message, true); }
    finally { execute.disabled = false; }
  });
  area.append(form, latest, element("h3", "", "Casos del ámbito"));
  area.append(table(["Módulo", "Pregunta sintética", "Motor solicitado", "Último motor observado"], cases.map(item => [
    item.module, item.question, item.requested_mode, item.actual_mode,
  ])));
  root.replaceChildren(area);
}

export async function learningDesk(root, { state, get, ask, message, can }, table, isCurrent) {
  if (!can("auditar")) { root.replaceChildren(element("p", "as-empty", "El análisis requiere permiso de auditoría.")); return; }
  const [signals, versions] = await Promise.all([get("/aprendizaje"), candidateList(get)]);
  if (!isCurrent()) return;
  const area = element("section", "as-card");
  const detail = element("section", "as-inspector");
  const list = element("div");
  area.append(element("h2", "", "Bandeja de aprendizaje"), element("p", "", "Señales agregadas de consultas, valoraciones y recorridos. Cada cambio requiere revisión humana."),
    detail, list);
  function renderSignals() {
    list.replaceChildren(table(["Módulo", "Categoría", "Eventos recientes", "Estado", "Revisión"], signals.map(item => [
      item.module, item.category.replaceAll("_", " "), item.total, item.state.replaceAll("_", " "),
      button("Revisar señal", "btn btn-secondary", () => inspect(item)),
    ])));
  }
  function inspect(item) {
    const allowed = stateOptions[item.state].filter(value => !["aprobado","rechazado","resuelto"].includes(value) || can("aprobar"));
    detail.replaceChildren(element("h3", "", item.module + " · " + item.category.replaceAll("_", " ")),
      element("p", "", "Estado actual " + item.state.replaceAll("_", " ")));
    if (!allowed.length) return;
    const next = field("Estado siguiente", allowed[0], { values: allowed.map(value => [value, value.replaceAll("_", " ")]) });
    const candidate = field("Versión vinculada", item.candidate ? keyOf(item.candidate) : "",
      { values: [["", "Sin nueva asociación"], ...versions.map(row => keyOf(row))], required: false });
    const run = field("Identificador de reevaluación aprobada", item.run_id ?? "", { required: false });
    const save = button("Registrar decisión", "btn btn-primary", async () => {
      if (!confirm("¿Registrar esta decisión de aprendizaje?")) return;
      const row = { scope: state.scope, module: item.module, category: item.category, state: next.read() };
      const chosen = versions.find(value => keyOf(value) === candidate.read());
      if (chosen) row.candidate = candidateRef(chosen);
      if (run.read()) row.runId = run.read().trim();
      save.disabled = true;
      try {
        await ask("/aprendizaje", "POST", row);
        item.state = row.state;
        item.candidate = row.candidate ?? item.candidate;
        item.run_id = row.runId ?? item.run_id;
        message("Decisión registrada.");
        renderSignals();
        inspect(item);
      } catch (error) { message(error.message, true); }
      finally { save.disabled = false; }
    });
    detail.append(next.node, candidate.node, run.node, save);
  }
  renderSignals();
  root.replaceChildren(area);
}
