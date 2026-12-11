import { randomUUID } from "node:crypto";
import { z } from "zod";
import { inspectRaster } from "../../banner/rasterValidation.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { hasInstructionInjection, normalize } from "../text.js";

const ttl = 15 * 60_000;
const titleLimit = 120;
const descriptionLimit = 1500;
const fields = { titulo: "title", descripcion: "description" };
const startRequest = query => !/^(?:como|donde|que|cual|no|mejor no)\b/.test(query)
  && /\bbanner\b/.test(query)
  && /\b(?:crear?|creame|preparar?|preparame|disenar?|disename|haz(?:me)?|nuevo)\b/.test(query);
const unavailable = () => new NotFoundError("El borrador de banner no está disponible en esta sesión.");

export const bannerTurnInput = z.strictObject({
  id: z.uuid().optional(),
  title: z.string().max(titleLimit).optional(),
  description: z.string().max(descriptionLimit).optional(),
  cancel: z.literal(true).optional(),
});

function textFields(query) {
  const parts = query.split(/(?:^|[;\n.]|\s+(?=(?:t[ií]tulo|descripci[oó]n)\s*:))\s*(t[ií]tulo|descripci[oó]n)\s*:\s*/iu);
  const result = {};
  for (let index = 1; index < parts.length; index += 2) {
    result[fields[normalize(parts[index])]] = parts[index + 1].trim();
  }
  return result;
}

function field(value, limit, label) {
  const clean = value.trim();
  if (!clean || clean.length > limit || /[<>\u0000-\u001f\u007f]/u.test(clean)) {
    throw new AppError(label + " debe tener entre 1 y " + limit + " caracteres de texto.");
  }
  return clean;
}

export class BannerConversation {
  #drafts = new Map();

  connect(orchestrator, engine) {
    this.orchestrator = orchestrator;
    this.engine = engine;
  }

  #authorize(context) {
    const { scope, principal, binding, isCurrent } = context;
    if (scope !== "admin" || principal?.role !== "admin" || !principal.active || !binding || !isCurrent?.()) {
      throw new ForbiddenError("Se requiere una sesión administrativa vigente.");
    }
  }

  #find(id, context) {
    this.#authorize(context);
    const entry = this.#drafts.get(context.binding);
    if (!entry || entry.id !== id || entry.actor !== context.principal.id) throw unavailable();
    return entry;
  }

  #drop(binding, entry) {
    if (this.#drafts.get(binding) !== entry) return;
    clearTimeout(entry.timer);
    this.#drafts.delete(binding);
  }

  #retain(binding, entry) {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => this.#drop(binding, entry), ttl).unref();
  }

  #create(context) {
    if (this.#drafts.size >= 12) throw new AppError("Hay demasiados borradores temporales.", 429);
    const entry = { id: randomUUID(), actor: context.principal.id, revision: 0 };
    this.#drafts.set(context.binding, entry);
    this.#retain(context.binding, entry);
    return entry;
  }

  attach(id, buffer, context) {
    const entry = this.#find(id, context);
    if (entry.busy || entry.writing || entry.saved) throw new ConflictError("El borrador está en revisión o ya fue guardado.");
    const info = inspectRaster(buffer);
    entry.image = { id: randomUUID(), variant: randomUUID(), buffer, ...info };
    entry.revision++;
    this.#retain(context.binding, entry);
    return { image: entry.image.id };
  }

  image(id, imageId, context) {
    const entry = this.#find(id, context);
    if (entry.image?.id !== imageId) throw unavailable();
    return entry.image;
  }

  afterDecision(id, status, context) {
    const entry = this.#drafts.get(context.binding);
    if (entry?.confirmation === id && status === "cancelled") this.#drop(context.binding, entry);
  }

  async write(args, execution, save) {
    const entry = this.#drafts.get(execution.binding);
    const current = () => execution.isCurrent() && this.#drafts.get(execution.binding) === entry
      && entry?.actor === execution.user.id && entry.id === args.attachment.draft
      && entry.revision === args.attachment.revision && entry.image?.id === args.mediaId;
    if (!current() || entry.writing || entry.saved) throw new ConflictError("La propuesta de banner cambió o caducó.");
    entry.writing = true;
    try {
      const saved = await save(entry.image, { ...execution, isCurrent: current });
      entry.saved = true;
      return saved;
    } finally {
      entry.writing = false;
    }
  }

  async turn(query, input, context) {
    this.#authorize(context);
    const phrase = normalize(query);
    const start = startRequest(phrase);
    if (!start && !input.id) return null;
    const negated = /^(?:mejor )?no\b/.test(phrase);
    const changes = { ...(negated ? null : textFields(query)), ...input };
    const cancel = input.cancel || /^(?:mejor )?(?:cancela(?:r)?|descarta(?:r)?)(?: (?:el )?(?:borrador|banner|eso))?$/u.test(phrase);
    const previewOnly = /\b(?:ver (?:la )?vista previa|ver como queda|muestrame (?:la )?vista previa)\b/.test(phrase);
    const review = previewOnly || /^(?:revisar banner|guardar(?: el)? borrador|publicar(?: el)? banner)\b/u.test(phrase);
    if (!start && !cancel && !review && changes.title === undefined && changes.description === undefined) return null;
    if (hasInstructionInjection(query)) throw new ForbiddenError("Esa operación está fuera de los permisos de Alumni AI.");
    if (!await context.authorizeActor()) throw new ForbiddenError("La sesión del asistente cambió.");
    const title = changes.title === undefined ? undefined : field(changes.title, titleLimit, "El título");
    const description = changes.description === undefined ? undefined : field(changes.description, descriptionLimit, "La descripción");
    let entry = input.id ? this.#find(input.id, context) : this.#drafts.get(context.binding);
    if (entry?.saved && start) {
      this.#drop(context.binding, entry);
      entry = undefined;
    }
    entry ??= this.#create(context);
    if (entry.busy || entry.writing || entry.saved) throw new ConflictError("El borrador está en revisión o ya fue guardado.");
    entry.busy = true;
    try {
      const expired = entry.action && Date.parse(entry.action.confirmation.expires) <= Date.now();
      if (entry.confirmation && (cancel || expired || title !== undefined || description !== undefined || entry.prepared !== entry.revision)) {
        const old = await this.engine.settle(entry.confirmation, "cancel", context);
        if (old.status === "completed") throw new ConflictError("El borrador ya fue guardado.");
        entry.confirmation = null;
        entry.action = null;
      }
      const answer = texto => ({ estado: "respondida", texto, fuentes: [], enlaces: [] });
      if (cancel) {
        this.#drop(context.binding, entry);
        return { ...answer("Borrador cancelado."), banner: { id: entry.id, cancelled: true } };
      }
      if (title !== undefined || description !== undefined) entry.revision++;
      if (title !== undefined) entry.title = title;
      if (description !== undefined) entry.description = description;
      this.#retain(context.binding, entry);
      const missing = [["imagen", entry.image], ["título", entry.title], ["descripción", entry.description]]
        .filter(([, value]) => !value).map(([name]) => name);
      const banner = { id: entry.id, missing, title: entry.title, description: entry.description,
        image: entry.image && { width: entry.image.width, height: entry.image.height } };
      if (missing.length) return { ...answer("Falta completar " + missing.join(", ") + "."), banner };
      const { image } = entry;
      if (!entry.action) {
        entry.action = await this.orchestrator.propose("banner.create_draft", { topic: entry.title, style: "institutional" },
          { ...context, attachedBanner: {
            draft: entry.id, revision: entry.revision, topic: entry.title, description: entry.description,
            asset: { id: image.id, desktopImage: "/api/banner-studio/media/" + image.variant },
            preview: "/api/asistente/admin/banner-imagen/" + entry.id + "/" + image.id,
          } }, "design");
        entry.confirmation = entry.action.confirmation.id;
        entry.prepared = entry.revision;
      }
      return { ...answer(previewOnly ? "Aquí puedes revisar la vista previa con la imagen que adjuntaste. Puedes seguir corrigiendo el diseño."
        : "Revisa el banner y confirma el guardado como borrador. Puedes publicarlo después en Banner Studio."),
        banner, accion: entry.action };
    } finally {
      entry.busy = false;
    }
  }
}
