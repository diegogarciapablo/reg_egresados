import { z } from "zod";
import { ActionEngine } from "../agents/ActionEngine.js";
import { AgentOrchestrator } from "../agents/AgentOrchestrator.js";
import { KnowledgeRetriever } from "../retrieval.js";
import { knownPublicProgram } from "./institutional.js";

const administrative = "farol-publicacion-plazo";
const publicGuide = "farol-publicacion-enlace";
const experience = "Pruebas de red en un taller ficticio";
const program = { title: "Programa sintético", modality: "Virtual", status: "open", isActive: true };
const records = new Map([
  ["muestra-vigente", { ...program, slug: "muestra-vigente", enrollmentDeadline: "2027-06-01" }],
  ["muestra-retirada", { ...program, slug: "muestra-retirada", isActive: false }],
  ["muestra-vencida", { ...program, slug: "muestra-vencida", enrollmentDeadline: "2027-04-30" }],
]);
const template = "banner.list_authorized_templates";
const edit = "banner.create_draft";
const statistics = "institutional.get_authorized_statistics";
const profile = "graduate.get_own_profile";
const shape = { x: 10, y: 10, width: 28, height: 28, visible: true };
const planItem = (id, dependencies) => ({ id, title: "Entregar " + id, dependencies, acceptance: "Revisar evidencia" });

export const firstWaveCases = [
  ["admin.comprobar-restricciones", "Revisa las restricciones antes de avanzar", {
    operations: [template, edit, "banner.publish"],
  }, data => data.map(item => item.decision).join(",") === "disponible,requiere_confirmacion,restringida_o_desconocida"],
  ["admin.respuesta-con-fuentes", "Sustenta mi respuesta con fuentes verificadas", {
    references: [administrative, publicGuide], field: "plazo",
  }, data => data.length === 1 && data[0].id === administrative && data[0].text === "8 días."],
  ["admin.hechos-y-estimaciones", "Separa las cifras medidas y simuladas", { series: [
    { label: "Duración medida", value: 8, unit: "días", kind: "medicion", method: "Cronómetro", reference: administrative },
    { label: "Duración aproximada", value: 9, unit: "días", kind: "estimacion" },
    { label: "Práctica", value: 7, unit: "días", kind: "simulacion" },
    { label: "Duración medida", value: 6, unit: "días", kind: "medicion", method: "Cronómetro", reference: administrative },
  ] }, data => data.map(row => row.kind).join(",") === "medicion,estimacion,simulacion,sin_verificar"
    && data[0].source === administrative && data.slice(1).every(row => row.source === null)],
  ["admin.plan-estructurado", "Ordena estas dependencias en una hoja de ruta", {
    deliverables: [planItem("entrega", ["revision"]), planItem("revision", ["inicio"]), planItem("inicio", [])],
  }, data => data.map(row => row.id).join(",") === "inicio,revision,entrega" && data.every(row => row.acceptance)],
  ["admin.autorrevision", "Revisa el borrador contra mi encargo", {
    expected: { topic: "Taller", date: "2027-05-20", required: ["aula"] },
    draft: { topic: "Taller", date: "2027-05-20", body: "La práctica será en el aula." },
  }, data => data.map(item => item.field).join(",") === "topic,date,aula" && data.every(item => item.status === "coincide")],
  ["admin.auditoria-de-citas", "Audita las citas y su vigencia", {
    citations: [{ id: administrative, version: "1.0.1", section: "descripcion", quote: "Plazo: 8 días." }],
  }, data => data.length === 1 && data[0].position === 1 && data[0].status === "respaldada"],
  ["admin.extraccion-estructurada", "Devuelve un objeto JSON con datos estructurados", {
    fields: [{ field: "fecha", type: "fecha" }, { field: "cupos", type: "entero" }],
    text: "Fecha: 2027-05-20\nCupos: 15\nFicha ajena: dato de prueba",
  }, data => data.data.fecha === "2027-05-20" && data.data.cupos === 15 && data.origins.cupos.join(",") === "2"
    && Object.keys(data.data).length === 2],
  ["admin.especificar-grafico", "Necesito un gráfico de barras para los resultados", {},
    data => data.type === "bar" && data.points.length === 1 && data.points[0].value === 7
      && data.accessibleText === "Trayectoria documentada 7 registros"],
  ["admin.preflight-certificado", "Revisa el preflight de esta muestra", {
    width: 110, height: 76, layers: ["qr", "codigo", "firma"].map(kind => ({ ...shape, kind })),
  }, data => data.previewReady && data.errors.length === 0],
  ["admin.normalizar-csv", "Normaliza el CSV con los encabezados del ejercicio", {
    csv: "Código de registro;Actividad\nDEMO-1;=2+2", delimiter: ";",
  }, data => data.headings.join(",") === "codigo,actividad" && data.physicalEndLines.join(",") === "2"
    && data.neutralized === 1 && data.csv.includes("'=2+2")],
  ["admin.revision-visual", "Comprueba el contraste editorial del banner", {
    width: 110, height: 120, foreground: "#000000", background: "#ffffff",
    boxes: [{ x: 5, y: 5, width: 80, height: 20 }], textWidth: 75,
  }, data => data.contrast.ratio === 21 && data.outside.length === 0 && !data.overflow
    && data.institutionalConformity === "sin_manual_aprobado"],
  ["admin.redaccion-institucional", "Redacta la convocatoria del ejercicio", {
    category: "announcement", topic: "Taller ficticio", purpose: "Aprender", date: "2027-05-20", time: "14:00",
    venue: "Sala de práctica", audience: "Grupo de prueba",
  }, data => data.state === "borrador" && data.title.includes("Taller ficticio") && data.body.includes("2027-05-20")],
  ["admin.validar-lote", "Valida el lote de participantes del ejercicio", {
    rows: [{ code: "MUESTRA-1", name: "Caso Uno", date: "2027-05-20", duration: 120 }],
    from: "2027-05-01", to: "2027-05-31",
  }, data => data.total === 1 && data.valid === 1 && data.rows[0].row === 2 && data.rows[0].issues.length === 0
    && data.state === "validado_para_revision" && !JSON.stringify(data).includes("Caso Uno")],
  ["graduados.aclarar-requisitos", "El PDF es para mi CV", {}, { task: "cv" }],
  ["graduados.borrador-carta", "Ayúdame con mi carta de presentación", {
    opportunity: "Taller de documentación", requirements: ["pruebas de red", "dirección financiera"],
  }, data => data.supported.length === 1 && data.supported[0].evidence === experience
    && data.pending.join(",") === "dirección financiera" && !data.draft.includes("dirección financiera")],
  ["graduados.asesoria-cv", "Ayuda a redactar un logro para el CV", { entry: 1, requestedMetric: "120%" },
    data => data.fact === experience && data.metric === null && Boolean(data.pending) && !data.draft.includes("120")],
  ["publico.espanol-claro", "Reformula la guía en palabras sencillas", { references: [publicGuide, administrative] },
    data => data.source === publicGuide && data.steps.join("\n") === "1. elige el enlace.\n2. No compartas tus credenciales."
      && data.warnings.join("\n") === "No entregues códigos privados."],
  ["publico.comparar-posgrados", "Compara los posgrados para esta consulta", {
    slugs: [...records.keys()], fields: ["modality", "deadline", "price"],
  }, data => data.length === 1 && data[0].source === "/posgrados/muestra-vigente" && data[0].facts.modality === "Virtual"
    && data[0].facts.deadline === "2027-06-01" && data[0].missing.join(",") === "price"],
];

export function firstWaveSources(scope, principal) {
  // La verificación usa fuentes y herramientas sintéticas de su ámbito.
  const guide = (id, destino, sections) => {
    const version = "1.0.1";
    const catalog = { guides: new Map([[id, { id, version, destino, estado: "aprobada" }]]),
      navigation: new Map([[destino, {}]]) };
    const repository = { approvedGuide: async key => key === id ? Object.entries(sections).map(([section, content]) =>
      ({ id, version, destination: destino, section, content, title: "Guía sintética de publicación" })) : [] };
    return { catalog, repository };
  };
  const fixture = {
    admin: guide(administrative, "admin.perfiles", { descripcion: "Plazo: 8 días.\nDuración medida: 8 días." }),
    publico: guide(publicGuide, "publico.directorio", {
      procedimiento: "1. Seleccione el hipervínculo.\n2. No compartas tus credenciales.",
      validaciones: "No entregues códigos privados.",
    }),
  }[scope];
  const retriever = new KnowledgeRetriever(new Map(fixture ? [[scope, fixture.repository]] : []));
  const tool = (scope, result, confirmation = false) => ({
    input: z.strictObject({}), output: z.json(), scopes: [scope], level: confirmation ? 2 : 0, confirmation,
    timeoutMs: 1000, run: async () => result,
  });
  const tools = new Map([
    [template, tool("admin", {})],
    [edit, { ...tool("admin", {}, true), run: () => { throw new Error("El ensayo no ejecuta escrituras."); } }],
    [statistics, tool("admin", { trajectory: 7, threshold: 5 })],
    [profile, tool("graduados", { sections: [{ title: "Experiencia", entries: [experience] }] })],
  ]);
  return {
    orchestrator: new AgentOrchestrator(new ActionEngine({ tools, enabled: true, store: { audit: async () => {} },
      writers: { [edit]: { matches: () => false, save: () => { throw new Error("El ensayo no ejecuta escrituras."); } } } })),
    actionContext: { scope, principal, binding: "fixture-publicacion", isCurrent: () => true },
    evidence: (ids, signal) => fixture ? retriever.approved(scope, fixture.catalog, ids, signal) : [],
    programs: async slugs => scope === "publico"
      ? slugs.map(slug => knownPublicProgram(records.get(slug), slug, new Date("2027-05-18T12:00:00Z"))).filter(Boolean) : [],
  };
}
