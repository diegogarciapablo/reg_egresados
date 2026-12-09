const paths = {
  close: "m6 6 12 12 M18 6 6 18",
  minimize: "M6 12h12",
  expand: "M8 4H4v4 M16 4h4v4 M20 16v4h-4 M4 16v4h4",
  contract: "M4 8h4V4 M20 8h-4V4 M16 20v-4h4 M8 20v-4H4",
  send: "m22 2-7 20-4-9-9-4Z M22 2 11 13",
  stop: "M7 7h10v10H7z",
  mic: "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M9 22h6",
  arrow: "M4 12h15 m-6-6 6 6-6 6",
};

export function environmentLabel(context) {
  return context.entorno === "original-local" ? "Datos originales · asistente documental local"
    : "Laboratorio de Alumni AI · perfiles y cuentas ficticios";
}

export function robotIcon() {
  const image = element("img", "ra-ai-robot");
  image.src = "/assets/alumni-robot.svg";
  image.alt = "";
  image.width = 36;
  image.height = 36;
  return image;
}

export function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof value === "string") node.textContent = value;
  return node;
}

export function icon(name) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}

export function button(label, className, action, iconName) {
  const control = element("button", className, iconName ? undefined : label);
  control.type = "button";
  if (iconName) {
    control.setAttribute("aria-label", label);
    control.title = label;
    control.append(icon(iconName));
  }
  if (action) control.addEventListener("click", action);
  return control;
}

export function safeDestination(context, route, id) {
  if (typeof route !== "string" || !/^\/[a-z0-9/_-]*(?:\.html)?(?:\?(?:tab|entity)=[a-z0-9_-]+)?$/i.test(route)
      || route.startsWith("//") || !context.destinos.some(item => item.ruta === route && (!id || item.id === id))) return null;
  const url = new URL(route, location.origin);
  return url.origin === location.origin ? url.pathname + url.search : null;
}

const modes = {
  documental: "Respuesta documental",
  hibrido_simulado: "IA simulada",
  hibrido: "Respuesta con IA",
  degradado: "Modo documental de respaldo",
};

function listOf(value, limit = 12) {
  return Array.isArray(value) ? value.filter(item => item && typeof item === "object").slice(0, limit) : [];
}

function stepsList(steps) {
  const list = element("ol", "ra-ai-steps");
  for (const step of steps) {
    const line = element("li");
    if (Number.isInteger(step.numero) && step.numero > 0) line.value = step.numero;
    if (step.titulo) line.append(element("strong", "", step.titulo), document.createTextNode(" "));
    line.append(document.createTextNode(String(step.texto ?? step.instrucciones ?? "").slice(0, 2200)));
    list.append(line);
  }
  return list;
}

function tutorialCard(tour, route, context, actions, priorText) {
  const steps = listOf(tour.pasos);
  const details = element("details", "ra-ai-details ra-ai-tour");
  details.dataset.tutorial = String(tour.id ?? "").slice(0, 70);
  details.append(element("summary", "", tour.titulo), element("p", "ra-ai-tutorial-meta",
    `${steps.length} pasos · ${route === location.pathname + location.search ? context.titulo : (tour.modulo ?? context.titulo).replaceAll("-", " ")}`));
  if (tour.descripcion && tour.descripcion !== priorText) details.append(element("p", "", tour.descripcion));
  if (tour.resultado) details.append(element("p", "", "Resultado esperado. " + tour.resultado));
  if (steps.length) details.append(stepsList(steps));
  if (context.recorridos?.some(item => item.id === tour.id)) {
    details.append(button("Iniciar recorrido interactivo", "ra-ai-link", () => actions.tour(tour.id)));
  }
  if (route) details.append(button("Abrir módulo del recorrido", "ra-ai-link", () => actions.navigate(route)));
  return details;
}

export function answerCard(answer, context, turn, actions) {
  const card = element("article", "ra-ai-answer");
  card.dataset.mode = modes[answer.modoRespuesta] ? answer.modoRespuesta : "documental";
  const headerRow = element("div", "ra-ai-answer-head");
  headerRow.append(element("p", "ra-ai-answer-label", modes[answer.modoRespuesta] ?? modes.documental));
  if (context.entorno === "original-local" && answer.evaluacionLocal === true) {
    headerRow.append(element("span", "ra-ai-eval-pill", "En evaluación local"));
  }
  card.append(headerRow, element("p", "ra-ai-copy", answer.texto));
  if (answer.aclaracion) card.append(element("p", "ra-ai-callout", answer.aclaracion));
  if (answer.informacionInsuficiente || answer.estado === "denegada" || answer.modoRespuesta === "degradado") {
    const status = answer.modoRespuesta === "degradado" ? "El asistente está usando las guías disponibles."
      : answer.estado === "denegada" ? "Consulta limitada por permisos." : "Evidencia insuficiente.";
    card.append(element("p", "ra-ai-callout", status));
  }
  const steps = listOf(answer.pasos);
  if (steps.length) card.append(stepsList(steps));
  for (const link of listOf(answer.enlaces, 4)) {
    const route = safeDestination(context, link.ruta, link.id);
    if (route && typeof link.titulo === "string") {
      const control = button("Ir a " + link.titulo, "ra-ai-link", () => actions.navigate(route, link.id));
      control.append(icon("arrow"));
      card.append(control);
    }
  }
  const tour = answer.tutorial;
  const tourRoute = tour && safeDestination(context, tour.rutaInicial);
  if (tourRoute && typeof tour.titulo === "string") {
    card.append(tutorialCard(tour, tourRoute, context, actions, answer.texto));
  }
  const sources = listOf(answer.fuentes);
  if (sources.length) {
    const disclosure = element("details", "ra-ai-details");
    disclosure.append(element("summary", "", `Fuentes documentales (${sources.length})`));
    const list = element("ul");
    for (const source of sources) {
      const sourceTitle = String(source.titulo ?? "").slice(0, 200);
      list.append(element("li", "", sourceTitle + (source.version ? " · v" + source.version : "")));
    }
    disclosure.append(list);
    card.append(disclosure);
  }
  const controls = element("div", "ra-ai-actions");
  controls.append(button("Copiar", "ra-ai-quiet", () => actions.copy(answer, steps)));
  if (answer.feedbackTicket && !turn.rating) {
    for (const [value, title] of [["positiva", "Útil"], ["negativa", "No fue útil"]]) {
      controls.append(button(title, "ra-ai-quiet", () => actions.rate(turn, value, controls)));
    }
  } else if (turn.rating) {
    controls.append(element("span", "ra-ai-rating", "Valoración enviada"));
  }
  card.append(controls);
  return card;
}
