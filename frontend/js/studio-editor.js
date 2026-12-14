import { button, element } from "./assistant-render.js";
import { allowsAnchor, tourStates, tourSurfaces } from "./tour-targets.js";

export function field(label, value = "", options = {}) {
  const wrapper = element("label", "as-field");
  wrapper.append(element("span", "", label));
  const control = element(options.values ? "select" : options.rows ? "textarea" : "input");
  if (options.values) {
    for (const item of options.values) {
      const [key, title] = Array.isArray(item) ? item : [item, item];
      const option = element("option", "", title);
      option.value = key;
      control.append(option);
    }
  } else if (options.rows) control.rows = options.rows;
  else control.type = options.type ?? "text";
  control.value = value ?? "";
  control.required = options.required ?? true;
  if (options.type === "number") control.step = options.step ?? "1";
  if (options.readOnly) control.readOnly = true;
  wrapper.append(control);
  return { node: wrapper, control, read: () => control.value };
}

export function markdownPreview(markdown) {
  const article = element("article", "as-markdown");
  let list;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^[-*] /.test(line)) {
      if (!list) { list = element("ul"); article.append(list); }
      list.append(element("li", "", line.slice(2)));
      continue;
    }
    list = null;
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) article.append(element("h" + Math.min(4, heading[1].length + 1), "", heading[2]));
    else if (line.trim()) article.append(element("p", "", line));
  }
  return article;
}

const intents = ["saludo", "orientacion", "informativa", "navegacion", "tutorial", "explicacion", "tecnica",
  "administrativa", "accion_no_autorizada", "aclarar", "fuera_alcance", "acceso_no_autorizado"];
const split = value => value.split(",").map(item => item.trim()).filter(Boolean);

export function draftForm({ kind, item, scope, catalog, save, validate, message, latest = 0, autoPublish = false }) {
  const form = element("form", "as-card as-form");
  const content = element("div", "as-field-grid");
  form.append(element("h3", "", item?.id ? "Nueva revisión de " + item.id : "Nuevo borrador"), content);
  const model = item?.payload ?? {};
  const modules = [...new Set(catalog.guides.map(guide => guide.modulo))].sort();
  const destinations = catalog.destinations.map(({ id, ruta }) => [id, ruta]);
  const input = (label, value, options) => {
    const target = field(label, value, options);
    content.append(target.node);
    return target.read;
  };
  const id = input("Identificador", item?.id ?? (kind === "preferencias" ? "preferencias" : kind === "skill" ? scope + "." : ""),
    { readOnly: Boolean(item?.id) || kind === "preferencias" });
  let value;
  let preview;
  if (kind === "agente") {
    const instructions = input("Instrucciones propuestas", model.instructions ?? "", { rows: 5 });
    const preferred = input("Modelo preferido (proveedor/modelo)", model.preferredModel ?? "", { required: false });
    const alternatives = input("Modelos alternativos separados por coma", model.alternatives?.join(", "), { required: false });
    const skills = input("Skills autorizadas separadas por coma", model.skills?.join(", "), { required: false });
    value = () => ({ instructions: instructions(), ...(preferred().trim() ? { preferredModel: preferred().trim() } : {}),
      alternatives: split(alternatives()), skills: split(skills()) });
    preview = () => markdownPreview(instructions());
  } else if (kind === "guia") {
    const title = input("Título", model.title);
    const module = input("Módulo", model.module ?? modules[0], { values: modules });
    const destination = input("Destino autorizado", model.destination ?? destinations[0]?.[0], { values: destinations });
    const body = input("Contenido Markdown", model.content ?? "## Descripción\n\n## Procedimiento\n\n## Resultado esperado", { rows: 10 });
    value = () => ({ title: title(), module: module(), destination: destination(), content: body() });
    preview = () => markdownPreview(body());
  } else if (kind === "skill") {
    const name = input("Nombre", model.nombre);
    const description = input("Descripción", model.descripcion, { rows: 3 });
    const module = input("Módulo principal", model.modulos?.[0] ?? modules[0], { values: modules });
    const intent = input("Intención principal", model.intenciones?.[0] ?? "explicacion", { values: intents });
    const behavior = input("Instrucciones pedagógicas", model.comportamiento?.join("\n") ?? "", { rows: 4 });
    const guides = input("IDs de guías separados por coma", model.guias?.join(", ") ?? "", { required: false });
    const deps = input("Dependencias por ID", model.dependeDe?.join(", ") ?? "", { required: false });
    const strategy = input("Estrategia", model.estrategias?.[0] ?? "", { values: ["", "pasos-progresivos", "continuidad", "orientacion-movil", "progreso-verificable"], required: false });
    const example = input("Pregunta de ejemplo sintética", model.ejemplos?.[0]?.pregunta ?? "");
    const expected = input("Respuesta fundamentada del ejemplo", model.ejemplos?.[0]?.respuesta ?? "", { rows: 3 });
    value = () => ({
      nombre: name(), descripcion: description(), version: "1.0.0", categoria: model.categoria ?? "learning",
      estrategias: strategy() ? [strategy()] : [], modulos: [module(), ...(model.modulos ?? []).slice(1)].filter((item, index, list) => list.indexOf(item) === index),
      intenciones: [intent(), ...(model.intenciones ?? []).slice(1)].filter((item, index, list) => list.indexOf(item) === index),
      comportamiento: behavior().split("\n").filter(Boolean), dependeDe: split(deps()), guias: split(guides()),
      ejemplos: [{ pregunta: example(), respuesta: expected(), referencias: split(guides()).slice(0, 20), estado: "ejemplo_editorial" }],
      navegacion: model.navegacion ?? [], recorridos: model.recorridos ?? [],
      aceptacion: model.aceptacion ?? [{ id: "evidencia", dado: example(), verificar: "Guía y ámbito autorizados." }],
    });
  } else if (kind === "recorrido") {
    const title = input("Título", model.titulo);
    const module = input("Módulo", model.modulo ?? modules[0], { values: modules });
    const destination = input("Destino de inicio", model.inicio ?? destinations[0]?.[0], { values: destinations });
    const guides = input("IDs de guías separados por coma", model.guias?.join(", ") ?? "");
    const result = input("Resultado esperado", model.resultado, { rows: 2 });
    const entries = Object.entries(tourSurfaces).filter(([, rule]) => rule[0] === scope)
      .flatMap(([prefix, [, surface, names]]) => names.split(" ").map(name => [prefix + "." + name, surface]));
    const steps = element("div", "as-steps");
    form.append(steps);
    function addStep(original = {}) {
      const block = element("fieldset", "as-step");
      block.append(element("legend", "", "Paso"));
      const anchor = field("Ancla autorizada", original.elemento?.slice(13) ?? entries[0]?.[0],
        { values: entries.map(([value]) => value) });
      const heading = field("Título del paso", original.titulo ?? "");
      const copy = field("Instrucción", original.instrucciones ?? "", { rows: 3 });
      const position = field("Posición", original.posicion ?? "inferior", { values: ["superior", "inferior", "izquierda", "derecha"] });
      const missing = field("Si falta el elemento", original.siFalta ?? "mostrar_paso_textual",
        { values: [["mostrar_paso_textual", "Ofrecer explicación"], ["cerrar_sin_cambios", "Pedir reintento o cancelación"]] });
      const type = field("Tipo de paso", original.tipo ?? "", { required:false,
        values: [["", "Determinado por el control"], "informativo", "navegacion", "manual", "comprobacion", "final"] });
      const observation = field("Pantalla que permite avanzar", original.avance?.clave ?? "", { required:false, values: [
        ["", "Confirmación manual"], ...Object.keys(tourStates).filter(key =>
          ["documento", "iframe_banner_studio"].some(surface => allowsAnchor(tourStates[key], scope, surface))),
      ] });
      const wait = field("Espera máxima en ms", original.esperaMs ?? 5500, { type:"number" });
      const warning = field("Advertencia", original.advertencia ?? "", { required:false });
      const expected = field("Resultado de este paso", original.resultado ?? "", { required:false });
      const row = element("div", "as-actions");
      row.append(button("Subir paso", "btn btn-secondary", () => {
        if (block.previousElementSibling) steps.insertBefore(block, block.previousElementSibling);
      }), button("Bajar paso", "btn btn-secondary", () => {
        if (block.nextElementSibling) steps.insertBefore(block.nextElementSibling, block);
      }), button("Quitar paso", "btn btn-secondary", () => block.remove()));
      block.append(anchor.node, heading.node, copy.node, position.node, missing.node, type.node,
        observation.node, wait.node, warning.node, expected.node, row);
      block.read = (index) => ({
        id: "paso-" + (index + 1), superficie: entries.find(([value]) => value === anchor.read())?.[1],
        elemento: "data-tour-id:" + anchor.read(), anclaActual: "Registro de anclas", codigo: "frontend",
        titulo: heading.read(), instrucciones: copy.read(), posicion: position.read(), siFalta: missing.read(),
        tipo: type.read() || undefined, esperaMs: Number(wait.read()), advertencia: warning.read() || undefined,
        resultado: expected.read() || undefined,
        avance: observation.read() ? { tipo: "panel_visible", clave: observation.read() } : { tipo: "confirmacion_usuario" },
      });
      steps.append(block);
    }
    for (const step of model.pasos ?? [{}]) addStep(step);
    form.append(button("Añadir paso", "btn btn-secondary", () => addStep()));
    value = () => ({
      titulo: title(), modulo: module(), inicio: destination(), rutaInicial: destinations.find(([key]) => key === destination())?.[1],
      guias: split(guides()), resultado: result(), version: "1.0.0", modo: model.modo ?? "interactivo",
      ejecutaAcciones: false, pasos: [...steps.children].map((block, index) => block.read(index)),
    });
    preview = () => markdownPreview(value().pasos.map(step => "## " + step.titulo + "\n" + step.instrucciones).join("\n"));
  } else {
    const settings = { ...catalog.preferences, ...model };
    const fields = {};
    const texts = { name:"Nombre", welcome:"Bienvenida", noEvidence:"Texto sin evidencia", unavailable:"Mensaje de indisponibilidad" };
    const enums = { tone:["cercana","directa"], detail:["breve","detallado"], level:["principiante","directo"],
      engine:["documental","simulado"], model:["openai/gpt-oss-120b","openai/gpt-oss-20b"] };
    const enumNames = { tone:"Tono", detail:"Detalle", level:"Nivel", engine:"Motor en laboratorio", model:"Modelo candidato" };
    const nums = { temperature:"Temperatura", input:"Entrada máxima", output:"Salida máxima", timeout:"Timeout (ms)",
      requests:"Consultas por día", tokens:"Tokens diarios reservados", concurrency:"Concurrencia" };
    for (const [key, label] of Object.entries(texts)) fields[key] = input(label, settings[key]);
    for (const [key, options] of Object.entries(enums)) fields[key] = input(enumNames[key], settings[key], { values: options });
    for (const [key, label] of Object.entries(nums)) {
      const data = input(label, settings[key], { type: "number", step: key === "temperature" ? "0.1" : "1" });
      fields[key] = () => Number(data());
    }
    const prompts = input("Sugerencias, una por línea", settings.suggestions.join("\n"), { rows: 4, required: false });
    fields.suggestions = () => prompts().split("\n").map(line => line.trim()).filter(Boolean);
    value = () => Object.fromEntries(Object.entries(fields).map(([key, read]) => [key, read()]));
  }
  const body = () => ({ scope, kind, id: id().trim(), base: latest, payload: value() });
  const actions = element("div", "as-actions");
  const output = element("div", "as-preview");
  if (preview) actions.append(button("Previsualizar", "btn btn-secondary", () => output.replaceChildren(preview())));
  actions.append(button("Validar campos", "btn btn-secondary", () => {
    if (form.reportValidity()) void validate(body()).then(() => message("Estructura compatible.")).catch(error => message(error.message, true));
  }));
  const submit = element("button", "btn btn-primary", autoPublish ? "Guardar y publicar" : "Guardar borrador");
  submit.type = "submit";
  actions.append(submit);
  form.append(actions, output);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!autoPublish && !confirm("¿Guardar esta revisión como borrador?")) return;
    submit.disabled = true;
    try { await save(body()); } catch (error) { message(error.message, true); }
    finally { submit.disabled = false; }
  });
  return form;
}
