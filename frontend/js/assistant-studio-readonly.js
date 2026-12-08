import { element } from "./assistant-render.js";

function metricCard(label, value) {
  const card = element("div", "as-metric");
  card.append(element("span", "", label), element("strong", "", String(value ?? "—")));
  return card;
}

export async function mountAssistantStudioReadOnly(container, assistantApi) {
  container.replaceChildren();
  const cssId = "as-studio-css";
  if (!document.getElementById(cssId)) {
    const link = element("link");
    link.id = cssId;
    link.rel = "stylesheet";
    link.href = "/css/assistant-studio.css";
    document.head.append(link);
  }

  const ctx = await assistantApi.context("admin:assistant-studio").catch(() => null);
  const info = ctx?.studioConsulta;
  if (!info) {
    container.append(element("p", "as-empty", "Assistant Studio no está disponible en esta sesión."));
    return;
  }

  const shell = element("div", "as-shell");
  const head = element("header", "as-header");
  const titleWrap = element("div");
  titleWrap.append(
    element("h2", "", "Assistant Studio · Vista de solo consulta"),
    element("p", "", "Integración local segura sobre el entorno original. Las acciones editoriales permanecen separadas."),
  );
  head.append(titleWrap);

  const summary = element("section", "as-card");
  summary.append(element("h3", "", "Estado del corpus y motores"));
  const metrics = element("div", "as-metrics");
  metrics.append(
    metricCard("Guías de referencia", info.guias),
    metricCard("Guías pendientes de aprobación", info.pendientes),
    metricCard("Guías publicadas", info.aprobadas),
    metricCard("Skills registradas", info.skills),
    metricCard("Recorridos interactivos", `${info.recorridosActivos} / ${info.recorridos}`),
    metricCard("Modalidad en 8081", info.evaluacionLocal ? "Evaluación local (solo lectura)" : "Documental estricto"),
  );
  summary.append(
    metrics,
    element("p", "", `Motor activo: ${info.motor} · Candidato Groq predeterminado: ${info.candidatoPredeterminado} · Alternativa: ${info.candidatos.filter(m => m !== info.candidatoPredeterminado).join(", ") || "—"} · Egreso externo deshabilitado.`),
  );

  const governance = element("section", "as-card");
  governance.append(
    element("h3", "", "Gobierno editorial y separación de responsabilidades"),
    element("p", "", "Para proteger la integridad institucional, Assistant Studio separa cuatro roles independientes: Autor de conocimiento, Evaluador sintético, Aprobador y Responsable de activación. No se otorgan automáticamente facultades editoriales a todos los administradores."),
    element("p", "", "Mientras exista una única cuenta administrativa original, las operaciones de edición, aprobación dual, activación y cierre de señales permanecen restringidas al laboratorio editorial independiente Farol."),
  );

  const actions = element("div", "as-actions");
  const labLink = element("a", "btn btn-primary", "Abrir laboratorio editorial Farol (sesión independiente)");
  labLink.href = info.laboratorioUrl;
  labLink.target = "_blank";
  labLink.rel = "noopener noreferrer";
  actions.append(labLink);
  governance.append(
    actions,
    element("p", "muted", "Aviso: Farol funciona en el puerto 8091 con cuentas y datos ficticios; nunca comparte sesiones, cookies ni identidades con la plataforma original."),
  );

  shell.append(head, summary, governance);
  container.append(shell);
}
