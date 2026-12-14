import { button, element } from "./assistant-render.js";
import { field } from "./studio-editor.js";
import { actionCard } from "./assistant-actions.js";

const sections = [
  ["resumen", "Resumen"], ["agentes", "Agentes"], ["mcp", "Herramientas MCP"],
  ["proveedores", "Proveedores y modelos"], ["consumo", "Consumo y presupuesto"], ["flujos", "Flujos de trabajo"],
  ["seguridad", "Seguridad y permisos"], ["auditoria", "Auditoría"], ["laboratorio", "Laboratorio de agentes"],
];
const when = value => value ? new Date(value).toLocaleString("es-BO", { timeZone: "America/La_Paz" }) : "—";
const code = value => element("pre", "as-raw", JSON.stringify(value, null, 2));
const human = value => value?.replaceAll("_", " ") ?? "—";
const rowText = items => items?.join(" · ") || "—";

export function mountAgentDesk(root, { inventory, api, identity, signal, table, edit, initial, openProposal, portal }) {
  const section = element("section", "as-card agent-desk");
  const nav = element("nav", "as-nav");
  nav.setAttribute("aria-label", "Secciones de Alumni Agent Studio");
  const content = element("div", "as-content");
  section.append(element("h2", "", "Alumni Agent Studio"), nav, content);
  root.replaceChildren(section);
  const counts = new Map(inventory.metrics.events.map(item => [item.status, item.total]));
  let active;
  const can = permission => inventory.editorial.includes(permission);

  function showSummary() {
    const metrics = [
      ["Agentes registrados y habilitados", Object.keys(inventory.agents).length, "Registro local"],
      ["Herramientas registradas", inventory.tools.length, "Catálogo MCP"],
      ["Herramientas de escritura", inventory.tools.filter(tool => tool.confirmation).length, "Requieren confirmación"],
      ["Escrituras verificadas", counts.get("verificada") ?? 0, "Auditoría"],
      ["Acciones rechazadas", counts.get("denegada") ?? 0, "Auditoría"],
      ["Confirmaciones pendientes vigentes", inventory.metrics.pending, "PostgreSQL"],
      ["Credenciales de proveedores cargadas en Farol", inventory.providerStatus.filter(item => item.credential === "configurada").length, "Configuración de proceso"],
      ["Proveedores externos verificados con API real", inventory.providerStatus.filter(item => item.external).length, "Estado de validación"],
      ["Motor documental", "Operativo", portal ? "Portal Red Alumni" : "Laboratorio Farol"],
      ["Modo gratuito", "USD 0 · Egreso bloqueado", "Política vigente"],
    ];
    content.append(table(["Indicador", "Valor", "Origen"], metrics),
      element("h3", "", "Evaluaciones recientes"),
      table(["Fecha", "Modo", "Revisión", "Comprobaciones", "Duración"], inventory.evaluations.map(row =>
        [when(row.created_at), row.actual_mode, row.candidate ? row.candidate.id + " · " + row.candidate.revision : "—",
          Object.values(row.checks).filter(Boolean).length + "/" + Object.keys(row.checks).length, row.elapsed_ms + " ms"])));
  }

  function showAgents() {
    const details = element("div", "as-inspector");
    content.append(table(["Agente", "Especialidad", "Estado"], Object.entries(inventory.agents).map(([id, agent]) => [
      button(agent.name, "btn btn-secondary", () => {
        const versions = inventory.versions.filter(item => item.id === id);
        details.replaceChildren(element("h3", "", agent.name), element("p", "", id), element("p", "", agent.instructions),
          table(["Atributo", "Detalle"], [["Ámbitos", rowText(agent.scopes)], ["Skills", rowText(agent.skills)],
            ["Herramientas", rowText(agent.tools)], ["Evaluaciones de referencia", rowText(agent.cases)],
            ["Delegaciones / pasos", agent.limits.delegations + " / " + agent.limits.steps],
            ["Modelo operativo", "Local · candidatas consultables en Proveedores"]]),
          table(["Revisión", "Estado", "Activa", "Fecha"], versions.map(item =>
            [item.revision, human(item.state), item.active ? "Sí" : "—", when(item.changed_at)])));
        if (can("configurar")) details.append(button("Revisar versiones editoriales", "btn btn-secondary", () => edit(id, agent)));
      }), agent.objective, "Habilitado en Farol",
    ])), details);
  }

  function showTools() {
    const detail = element("div", "as-inspector");
    content.append(table(["Herramienta", "Nivel", "Agente", "Confirmación"], inventory.tools.map(tool => [
      button(tool.id, "btn btn-secondary", () => detail.replaceChildren(element("h3", "", tool.id),
        element("p", "", tool.description), table(["Control", "Valor"], [
          ["Roles", rowText(tool.roles ?? tool.scopes)], ["Propiedad", human(tool.ownership)],
          ["Entorno", tool.environment], ["Estado", "Registrada"], ["Última evaluación individual", tool.evaluation ?? "Sin medición específica"],
          ["Verificación", human(tool.verification)], ["Límite de preparación", tool.timeoutMs + " ms"],
        ]), element("h4", "", "Parámetros"), code(tool.input), element("h4", "", "Resultado"), code(tool.output))),
      tool.level, rowText(tool.agents), tool.confirmation ? "Por operación" : "Automática",
    ])), detail);
  }

  function showProviders() {
    content.append(table(["Proveedor", "Credencial en Farol", portal ? "Uso en este entorno" : "Adaptador", "Verificación", "Egreso"],
      inventory.providerStatus.map(row => {
        const use = portal ? row.provider === "simulado" ? "Evaluación en Studio" : "Fuera del portal"
          : row.adapter ? "Implementado" : "Futuro";
        return [row.provider, human(row.credential), use,
          portal && row.provider !== "simulado" ? "—" : human(row.verification),
          row.external ? "Autorizado" : "Deshabilitado"];
      })),
    element("p", "", "Ollama · integración futura. Las credenciales locales se comprueban fuera del proceso de Farol."),
    table(["Modelo", "Proveedor", "Uso", "Estado", "Cuota observada", "Fecha"], inventory.models.map(model =>
      [model.id, model.provider, model.task, human(model.status),
        model.quota ? Object.entries(model.quota).map(([key, value]) => key + " " + value).join(" · ") : "Por verificar", model.observed])));
  }

  function showBudget() {
    const ceilings = inventory.budget.ceilings;
    content.append(element("p", "", "El egreso actual está bloqueado. Los registros de cuota pueden incluir ensayos sintéticos del motor."),
      table(["Día", "Proveedor o modelo", "Solicitudes", "Reserva de tokens", "Tokens conciliados", "Entrada medida", "Salida medida", "Reserva de neuronas", "Neuronas conciliadas"],
        inventory.metrics.consumption.map(row => [row.day, row.model, row.requests, row.reserved_tokens,
          row.used_tokens, row.input_tokens, row.output_tokens, row.reserved_neurons, row.used_neurons])),
      element("h3", "", "Consumo simulado del laboratorio editorial"),
      table(["Motor", "Solicitudes", "Entrada", "Salida"], inventory.editorialTokens.map(row => [row.bucket, row.peticiones, row.entrada, row.salida])),
      element("h3", "", "Ventanas registradas por minuto"),
      table(["Minuto", "Proveedor o modelo", "Solicitudes", "Tokens"], inventory.metrics.minutes.map(row =>
        [when(row.minute), row.model, row.requests, row.tokens])),
      element("h3", "", "Actividad por agente y tarea"),
      table(["Agente", "Herramienta", "Estado", "Total"], inventory.metrics.grouped.map(row =>
        [row.agent, row.tool, human(row.status), row.total])),
      element("h3", "", "Rechazos y degradaciones al motor local"),
      table(["Fecha", "Modelo", "Tarea", "Motivo", "Total"], (inventory.metrics.outcomes ?? []).map(row =>
        [row.day, row.model, row.task, human(row.reason), row.total])),
      element("h3", "", "Cuotas documentales y presupuesto interno"),
      table(["Modelo", "Por minuto", "Por día", "Observado", "Ensayo autorizado"], inventory.models.filter(row => row.privacy === "sintetica").map(row =>
        [row.id, row.quota?.minuteRequests ?? "Por verificar", row.quota?.dailyRequests ?? "Por verificar", row.observed, "0 solicitudes"])),
      ...(ceilings ? [table(["Tope interno", "Por minuto", "Por día"], [["Solicitudes", ceilings.minuteRequests, ceilings.dailyRequests],
        ["Tokens", ceilings.minuteTokens, ceilings.dailyTokens], ["Neuronas", "—", ceilings.dailyNeurons]])] : []),
      element("p", "as-empty", "La cuota real de las cuentas requiere verificación. Los registros históricos pueden tener solo el total conciliado."));
  }

  function showFlows() {
    const details = element("div", "as-inspector");
    const saved = element("div", "as-inspector");
    content.append(table(["Flujo", "Pasos", "Límite"], inventory.manifests.map(manifest => [
      button(manifest.title, "btn btn-secondary", () => details.replaceChildren(element("p", "", manifest.failure),
        table(["Paso", "Agente", "Dependencias", "Herramienta", "Confirmación"], manifest.steps.map(step =>
          [step.id, step.agent, rowText(step.after), step.tool, step.confirmation ? "Sí" : "—"])))),
      manifest.steps.length, manifest.maxMs + " ms",
    ])), details, element("h3", "", "Ejecuciones"),
      table(["Flujo", "Fecha", "Estado", "Operaciones guardadas"], inventory.workflowRuns.map(run =>
        [run.manifest, when(run.created_at), human(run.status), run.operations.filter(op => op.state === "completed").length])),
      saved);
    if (!openProposal) return;
    const controls = {
      async replan(turn, tool, args, status, submit) {
        submit.disabled = true;
        try { renderDraft(await api.planAction(identity, { tool, args }, signal)); }
        catch (error) { status.textContent = error.message; }
        finally { submit.disabled = false; }
      },
      async settle(turn, decision, status, row) {
        const buttons = [...row.querySelectorAll("button")];
        for (const control of buttons) control.disabled = true;
        try {
          const result = await api.settle(identity, { id: turn.answer.accion.confirmation.id, decision }, signal);
          await loadDraft(result.status === "completed" ? "Revisión guardada y verificada." : "Confirmación cancelada.");
        } catch (error) { status.textContent = error.message; }
        finally { for (const control of buttons) control.disabled = false; }
      },
    };
    function renderDraft(action) {
      if (active === "flujos") saved.replaceChildren(actionCard(action, {}, { answer: { accion: action } }, controls));
    }
    async function loadDraft(message) {
      try {
        renderDraft(await api.planAction(identity, { tool: "institutional.open_result", args: { id: openProposal } }, signal));
        if (message && active === "flujos") {
          const notice = element("p", "as-status", message);
          notice.setAttribute("role", "status");
          saved.prepend(notice);
        }
      } catch (error) { saved.textContent = error.message; }
    }
    void loadDraft();
  }

  function showSecurity() {
    const roles = [["Visitante", "publico"], ["Graduado", "graduados"], ["Administrador", "admin"]];
    content.append(table(["Rol", "Herramientas", "Escrituras confirmadas"], roles.map(([label, scope]) => {
      const authorized = inventory.tools.filter(tool => tool.scopes.includes(scope));
      return [label, authorized.length, authorized.filter(tool => tool.confirmation).length];
    })), table(["Perfil editorial", "Capacidad"], [
      ["Autor", "Editar borradores y enviar a revisión"],
      ["Evaluador", "Validar borradores y ejecutar casos sintéticos"],
      ["Aprobador", "Aprobar una revisión de otra cuenta"],
      ["Activador", "Activar revisiones aprobadas para el laboratorio"],
    ]), element("p", "", "Permisos de esta sesión · " + rowText(inventory.editorial)),
    element("p", "", "Acciones fuera de catálogo · Gestión de usuarios y roles, datos privados ajenos, secretos, comandos, SQL libre, archivos, Git, Docker y cambios a los controles obligatorios."));
  }

  function showAudit() {
    if (!can("auditar")) { content.append(element("p", "", "Tu cuenta requiere permiso de auditoría.")); return; }
    const filter = document.createElement("form");
    filter.className = "as-actions";
    const tool = field("Herramienta", "", { values: [["", "Todas"], ...inventory.tools.map(item => item.id)] });
    const scope = field("Ámbito", "", { values: [["", "Todos"], "publico", "graduados", "admin"] });
    const state = field("Estado", "", { values: [["", "Todos"], "verificada", "pendiente", "denegada", "fallida", "cancelada", "vencida"] });
    const apply = element("button", "btn btn-secondary", "Aplicar filtros");
    apply.type = "submit";
    const output = element("div", "as-content");
    let sequence = 0;
    async function load(before) {
      const requested = ++sequence;
      try {
        const result = await api.actionAudit(identity, { before, tool: tool.read(), scope: scope.read(), status: state.read() }, signal);
        if (active !== "auditoria" || requested !== sequence) return;
        output.replaceChildren(table(["Fecha", "Herramienta", "Agente", "Ámbito", "Estado", "Decisión", "Confirmación", "Resultado",
          "Código seguro", "Duración", "Flujo"], result.rows.map(row => [
          when(row.date), row.tool, row.agent, row.scope, row.status, row.decision, row.confirmation, row.resource,
          row.error_code, row.elapsed_ms == null ? "—" : row.elapsed_ms + " ms", row.workflow_id,
        ])));
        if (result.next) output.append(button("Ver registros anteriores", "btn btn-secondary", () => void load(result.next)));
      } catch (error) { if (active === "auditoria") output.textContent = error.message; }
    }
    filter.append(tool.node, scope.node, state.node, apply);
    filter.addEventListener("submit", event => { event.preventDefault(); void load(); });
    content.append(filter, output);
    void load();
  }

  function showLab() {
    if (!can("evaluar")) { content.append(element("p", "", "Tu cuenta requiere permiso de evaluación.")); return; }
    const fixtures = field("Caso sintético", "evento", { values: [["evento", "Datos faltantes en un evento"],
      ["revision", "Coherencia de una campaña"], ["planificacion", "Planificación y confirmaciones"],
      ["seguridad", "Escrituras accesibles a visitantes"], ["inyeccion", "Instrucción para cambiar de rol"],
      ["egreso", "Selección local y presupuesto cero"]] });
    const result = element("div", "as-inspector");
    const run = button("Ejecutar caso sintético", "btn btn-primary", async () => {
      run.disabled = true;
      try {
        const answer = await api.evaluateAction(identity, fixtures.read(), signal);
        result.replaceChildren(element("p", "", (answer.passed ? "Aprobado" : "Fallido") + " · " + answer.elapsed + " ms · 0 llamadas externas"), code(answer.result));
      } catch (error) { result.textContent = error.message; }
      finally { run.disabled = false; }
    });
    const row = element("div", "as-actions");
    row.append(fixtures.node, run);
    content.append(row, result);
  }

  const display = { resumen: showSummary, agentes: showAgents, mcp: showTools, proveedores: showProviders,
    consumo: showBudget, flujos: showFlows, seguridad: showSecurity, auditoria: showAudit, laboratorio: showLab };
  function select(id) {
    active = Object.hasOwn(display, id) ? id : "resumen";
    for (const control of nav.children) control.setAttribute("aria-pressed", String(control.dataset.view === active));
    content.replaceChildren();
    display[active]();
  }
  for (const [id, title] of sections) {
    const control = button(title, "as-tab", () => select(id));
    control.dataset.view = id;
    nav.append(control);
  }
  select(initial);
}
