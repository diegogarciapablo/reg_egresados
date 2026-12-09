import { z } from "zod";
import { AppError, ConflictError, NotFoundError } from "../../../shared/errors/AppError.js";
import { containsSensitiveValue, plainText } from "../text.js";
import { assertFarolActor } from "./actionPolicy.js";

const category = z.enum(["announcement", "event", "postgraduate", "community", "notification"]);
const text = max => z.string().trim().min(1).max(max);
const id = z.strictObject({ id: z.guid() });
const input = z.strictObject({
  topic: text(150), purpose: text(400).optional(), date: z.iso.date().optional(), time: z.iso.time({ precision: -1 }).optional(),
  venue: text(150).optional(), audience: text(150).optional(), registration: z.httpUrl().max(220).optional(),
  message: text(1200).optional(),
});
const proposal = z.strictObject({
  id: z.guid(), revision: z.number().int().nonnegative(), category, fields: input, title: z.string(),
  body: z.string(), missing: z.array(z.string()), route: z.string(),
});
const destinations = {
  announcement: "admin.comunidad", event: "admin.comunidad", community: "admin.comunidad",
  postgraduate: "admin.posgrados", notification: "admin.notificaciones",
};
const headings = {
  announcement: "Anuncio", event: "Evento", community: "Publicación para la comunidad",
  postgraduate: "Propuesta de posgrado", notification: "Comunicado",
};
const studioDraft = resource => "/admin?entity=assistant-studio&agentView=flujos&proposal=" + encodeURIComponent(resource);

export function prepareInstitutional(fields, type, resource, revision = 0) {
  if (containsSensitiveValue(JSON.stringify(fields))) throw new AppError("La propuesta contiene datos personales o credenciales.");
  const topic = plainText(fields.topic);
  if (!topic) throw new AppError("Indica el tema de la propuesta.");
  const value = { ...fields, topic };
  const missing = [["purpose", "Propósito"], ["date", "Fecha"], ["time", "Hora"], ["venue", "Lugar o modalidad"],
    ["audience", "Público destinatario"], ["registration", "Enlace de inscripción"]]
    .filter(([key]) => !value[key]).map(([, label]) => label);
  const lines = [
    value.message ? plainText(value.message) : `Red Alumni prepara una comunicación sobre ${topic}.`,
    value.purpose && plainText(value.purpose),
    value.date && "Fecha · " + value.date, value.time && "Hora · " + value.time,
    value.venue && "Lugar o modalidad · " + plainText(value.venue),
    value.audience && "Dirigido a · " + plainText(value.audience),
    value.registration && "Inscripción · " + value.registration,
  ].filter(Boolean);
  return proposal.parse({ id: resource, revision, category: type, fields: value, title: headings[type] + " · " + topic,
    body: lines.join("\n"), missing, route: destinations[type] });
}

export function institutionalTools(tool, admin, { runtime, institutional }) {
  const store = runtime.actionStore;
  const notes = input.extend({ category, draftId: z.guid().optional() });
  const own = async (resource, context) => {
    const row = await store.institutionalDraft(resource, context.principal.id);
    if (!row) throw new NotFoundError("Borrador institucional no disponible para tu cuenta.");
    return proposal.parse(row.payload);
  };
  const prepare = type => (fields, context) => prepareInstitutional(fields, type, context.resource.slice(9));
  const prep = { ...admin, level: 1, risk: "preparacion" };
  const routes = [
    ["Comunidad y consultas técnicas", "/comunidad?tab=ayuda"], ["Gestión de Comunidad", "/comunidad?tab=gestion"],
    ["Voz del Egresado", "/comunidad?tab=buzon"], ["Radiografía Laboral", "/comunidad?tab=radiografia"],
    ["Posgrados", "/admin?entity=posgrados"], ["Directorio", "/directorio"],
    ["Notificaciones", "/admin?entity=notifications"], ["Panel de Gestión", "/admin"], ["Banner Studio", "/admin?entity=banners"],
    ["Certificate Studio Pro", "/admin?entity=certificate-studio"],
  ];
  return {
    "institutional.get_available_modules": tool("Consultar módulos y destinos de Gestión", z.strictObject({}),
      z.array(z.object({ name: z.string(), path: z.string() })), () => routes.map(([name, path]) => ({ name, path })), admin),
    "institutional.prepare_announcement": tool("Preparar un anuncio", input, proposal, prepare("announcement"), prep),
    "institutional.prepare_event": tool("Preparar un evento y detectar campos pendientes", input, proposal, prepare("event"), prep),
    "institutional.prepare_postgraduate": tool("Preparar un posgrado sin completar datos académicos desconocidos", input, proposal, prepare("postgraduate"), prep),
    "institutional.prepare_community_post": tool("Preparar un texto para Comunidad", input, proposal, prepare("community"), prep),
    "institutional.prepare_notification": tool("Preparar un comunicado sin enviarlo", input, proposal, prepare("notification"), prep),
    "institutional.preview_proposal": tool("Consultar un borrador propio", id, proposal, ({ id: resource }, context) => own(resource, context), admin),
    "institutional.open_result": tool("Abrir el borrador institucional en Agent Studio", id, proposal,
      async ({ id: resource }, context) => ({ ...await own(resource, context), route: studioDraft(resource) }), prep),
    "institutional.get_authorized_statistics": tool("Consultar totales autorizados y el umbral de privacidad", z.strictObject({}),
      z.object({ totalGraduates: z.number(), trajectory: z.number().nullable(), coverage: z.number().nullable(),
        threshold: z.number(), activePostgraduates: z.number() }), institutional?.statistics, admin),
    "institutional.create_authorized_draft": tool("Guardar o revisar un borrador institucional aislado tras confirmar",
      notes, proposal, async ({ category: type, draftId, ...fields }, context) => {
        const previous = draftId ? await own(draftId, context) : null;
        if (previous && previous.category !== type) throw new ConflictError("La categoría del borrador está fijada.");
        return prepareInstitutional(fields, type, draftId ?? context.resource.slice(9), previous?.revision ?? 0);
      }, { ...admin, level: 2, confirmation: true, risk: "escritura_controlada", ownership: "borrador_del_administrador",
        idempotency: "borrador_y_revision", verification: "borrador_en_postgresql_aislado",
        prepareConfirmation: result => ({ resource: result.id, version: result.revision, args: result,
          before: result.revision ? "Revisión " + result.revision : "Sin registro", after: "Borrador institucional aislado",
          warning: "Quedará disponible en Agent Studio para completar los datos pendientes." }) }),
  };
}

export function institutionalWriter({ store, withTransaction }) {
  return {
    matches: row => row.args?.id === row.resource && row.args?.revision === row.base_version && proposal.safeParse(row.args).success,
    save: (row, execution, isolatedClient) => withTransaction(async appClient => {
      await assertFarolActor(appClient, execution.user.id, "admin", execution.isCurrent);
      const next = { ...row.args, revision: row.base_version + 1 };
      const saved = await store.saveInstitutionalDraft(isolatedClient, execution.user.id, next, row.base_version);
      if (!saved) throw new ConflictError("El borrador cambió. Prepara una revisión nueva.");
      return { id: next.id, version: next.revision, kind: "institutional",
        route: studioDraft(next.id) };
    }),
  };
}
