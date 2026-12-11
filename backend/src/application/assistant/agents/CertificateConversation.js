import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { mapParticipants, readParticipantFileDetailed } from "../../certificate-studio/participants.js";
import { systemField } from "../../../../../frontend/certificate-studio/system-fields.js";
import { hasInstructionInjection, normalize } from "../text.js";

export const certificateCsvLimit = 512 * 1024;
export const certificateTurnInput = z.strictObject({
  id: z.uuid().optional(), templateId: z.uuid().optional(), cancel: z.literal(true).optional(),
}).refine(value => value.id || (!value.templateId && !value.cancel));
const draftTtl = 15 * 60_000;
const handoffTtl = 2 * 60_000;
const unavailable = () => new NotFoundError("El lote de certificados no está disponible en esta sesión.");
const changed = () => new ConflictError("El lote o la plantilla cambió. Vuelve a revisar la preparación.");
const column = value => normalize(value).replace(/[^a-z0-9]/g, "");
const templateLabel = ({ id, name, revision }) => ({ id, name, revision });

function startsBatch(text) {
  return !/^(?:como|donde|cuando|que|cual)\b/.test(text)
    && !/\b(?:plantillas?|emitir|emite|publicar|publica|no)\b/.test(text)
    && /\b(?:preparar?|preparame|armar?|armame|crear?|hacer|hazme|importar?|cargar?|revisar?)\b/.test(text)
    && /\bcertificados\b/.test(text);
}

function inspectFile({ headers, rows }, fields) {
  const names = headers.map(column);
  if (new Set(names).size !== names.length || names.includes("")) throw new AppError("Usa encabezados únicos de texto en el CSV.");
  const formula = value => /^[\s\p{Cf}]*[=+\-@]/u.test(value);
  if (headers.some(formula) || rows.some(row => row.some(formula))) {
    throw new AppError("El CSV contiene celdas que parecen fórmulas. Guárdalas como texto seguro antes de volver a cargar el archivo.");
  }
  const detected = fields.flatMap(field => {
    const indexes = names.flatMap((name, index) => [column(field.key), column(field.label)].includes(name) ? [index] : []);
    return indexes.length === 1 ? [[field.key, indexes[0]]] : [];
  });
  const mapping = Object.fromEntries(detected.filter(([, index]) => detected.filter(pair => pair[1] === index).length === 1));
  const missing = fields.filter(field => field.required && !Object.hasOwn(mapping, field.key)).map(field => field.label);
  const checked = mapParticipants(fields, rows, mapping);
  const issues = [];
  let valid = 0;
  let duplicates = 0;
  for (const { row, errors } of checked) {
    if (errors.length) issues.push(`Fila ${row}: ${errors.join(" ")}`);
    else valid++;
    if (errors.some(error => error.startsWith("Duplicado de la fila "))) duplicates++;
  }
  return { headers, total: rows.length, valid, duplicates, missing, issues: issues.slice(0, 6) };
}

export class CertificateConversation {
  #drafts = new Map();

  constructor(repository, now = Date.now) {
    this.repository = repository;
    this.now = now;
  }

  async #authorize(owner) {
    if (!owner.binding || !owner.principal || !await owner.authorizeActor()) throw new ForbiddenError("La sesión del asistente cambió.");
  }

  #find(owner, key, ticket = false) {
    const entry = this.#drafts.get(owner.binding);
    if (!entry || entry.actor !== owner.principal?.id || (ticket ? entry.handoff?.ticket : entry.id) !== key
      || entry.expires <= this.now() || (ticket && entry.handoff.expires <= this.now())) throw unavailable();
    return entry;
  }

  #touch(owner, entry) {
    clearTimeout(entry.timer);
    entry.expires = this.now() + draftTtl;
    entry.timer = setTimeout(() => this.#discard(owner.binding, entry), draftTtl);
    entry.timer.unref();
  }

  #discard(binding, entry) {
    clearTimeout(entry.timer);
    if (this.#drafts.get(binding) === entry) this.#drafts.delete(binding);
  }

  async #active(id) {
    // Certificate Studio shares active templates with Gestión. Archived templates cannot be imported.
    const template = await this.repository.getTemplate(id);
    if (template?.status !== "active") throw new NotFoundError("La plantilla no está disponible para importar participantes.");
    return template;
  }

  async #recheck(entry, owner, version) {
    const template = await this.#active(entry.template.id);
    await this.#authorize(owner);
    if (entry.version !== version || entry.template.revision !== template.revision) throw changed();
  }

  #requireVersion(owner, entry, version) {
    if (this.#find(owner, entry.id) !== entry || entry.version !== version) throw changed();
  }

  #answer(entry, text, extra = {}) {
    return { estado: "respondida", intencion: "preparar_certificados", texto: text, fuentes: [], enlaces: [],
      certificados: { id: entry.id, version: entry.version, templates: entry.templates,
        template: entry.template, summary: entry.summary, ...extra } };
  }

  async turn(query, input, owner) {
    const text = normalize(query);
    const start = startsBatch(text);
    const cancel = input.cancel || /^(?:mejor )?(?:cancela(?:r)?|descarta(?:r)?)(?:\s+(?:eso|(?:el\s+)?lote|(?:los\s+)?certificados))?$/.test(text);
    const review = /^(?:revisar lote(?: de certificados)?|hay errores|que errores hay|que falta|tengo (?:un |el )?csv|continuemos|sigamos)$/.test(text);
    const fixDuplicates = /^(?:corrige|corrijamos|como corrijo) (?:los )?duplicados$/.test(text);
    if (!start && !(input.id && (cancel || input.templateId || review || fixDuplicates))) return null;
    if (hasInstructionInjection(query)) throw new ForbiddenError("Esa solicitud está fuera de los permisos de Farol.");
    await this.#authorize(owner);
    if (input.id) {
      const entry = this.#find(owner, input.id);
      if (cancel) {
        this.#discard(owner.binding, entry);
        return this.#answer({ id: entry.id }, "Cancelé la preparación del lote.", { cancelled: true });
      }
      if (!input.templateId) {
        const version = entry.version;
        if (entry.template) await this.#recheck(entry, owner, version);
        this.#requireVersion(owner, entry, version);
        if (!entry.template) return this.#answer(entry, "Elige primero una plantilla activa para revisar el CSV.");
        if (!entry.summary) return this.#answer(entry, "Adjunta el CSV para comprobar los campos y las filas.");
        if (fixDuplicates && entry.summary.duplicates) return this.#answer(entry,
          "Puedes reemplazar el CSV o revisar la tabla de Duplicados en Certificate Studio. Allí podrás corregir o excluir cada fila antes de continuar.");
        return this.#answer(entry, `${entry.summary.valid} de ${entry.summary.total} filas válidas. ${entry.summary.duplicates} duplicadas.`);
      }
      const previous = entry.version;
      const template = await this.#active(input.templateId);
      await this.#authorize(owner);
      if (this.#find(owner, input.id) !== entry || entry.version !== previous) throw changed();
      this.#setTemplate(entry, template);
      this.#touch(owner, entry);
      return this.#answer(entry, "Adjunta el CSV de participantes para revisar las columnas y las filas.");
    }
    const templates = (await this.repository.listTemplates({ status: "active" })).map(templateLabel);
    const single = templates.length === 1 ? await this.#active(templates[0].id) : null;
    await this.#authorize(owner);
    if (templates.length === 0) return { estado: "respondida", texto: "No hay plantillas activas. Activa una desde Mis plantillas en Certificate Studio y vuelve para preparar el CSV.",
      fuentes: [], enlaces: [] };
    const previous = this.#drafts.get(owner.binding);
    if (previous) this.#discard(owner.binding, previous);
    if (this.#drafts.size >= 12) throw new AppError("Hay demasiados lotes temporales. Intenta en unos minutos.", 429);
    const entry = { id: randomUUID(), actor: owner.principal.id, version: 0, templates };
    this.#drafts.set(owner.binding, entry);
    if (single) this.#setTemplate(entry, single);
    this.#touch(owner, entry);
    return this.#answer(entry, single ? `Usaré «${single.name}». Adjunta el CSV para revisar la lista.`
      : "Puedo revisar la lista de participantes. ¿Qué plantilla quieres usar?");
  }

  #setTemplate(entry, template) {
    entry.template = { ...templateLabel(template), document: template.document };
    entry.file = entry.summary = entry.handoff = null;
    entry.version++;
  }

  async attach(id, buffer, owner) {
    await this.#authorize(owner);
    const entry = this.#find(owner, id);
    if (!entry.template) throw new AppError("Elige primero una plantilla activa.");
    if (!Buffer.isBuffer(buffer) || !buffer.length) throw new AppError("Adjunta un archivo CSV con contenido.");
    if (buffer.length > certificateCsvLimit) throw new AppError("El CSV supera el límite de 512 KB.", 413);
    const version = entry.version;
    const file = await readParticipantFileDetailed({ originalname: "participantes.csv", buffer });
    const fileSummary = inspectFile(file, entry.template.document.fields.filter(field => !systemField(field.key)));
    await this.#recheck(entry, owner, version);
    this.#requireVersion(owner, entry, version);
    entry.version++;
    entry.handoff = null;
    entry.file = file;
    entry.summary = fileSummary;
    this.#touch(owner, entry);
    const text = fileSummary.valid === fileSummary.total ? "La lista está lista para revisar en Certificate Studio."
      : "La lista necesita correcciones. Puedes adjuntar otro CSV o ajustar los datos en Certificate Studio.";
    return this.#answer(entry, text);
  }

  async confirm(id, version, owner) {
    await this.#authorize(owner);
    const entry = this.#find(owner, id);
    if (!entry.file || entry.version !== version || entry.handoff?.expires > this.now()) throw changed();
    await this.#recheck(entry, owner, version);
    this.#requireVersion(owner, entry, version);
    if (entry.handoff?.expires > this.now()) throw changed();
    const ticket = randomUUID();
    entry.handoff = { ticket, expires: this.now() + handoffTtl };
    return { ticket };
  }

  async claim(ticket, owner) {
    await this.#authorize(owner);
    const entry = this.#find(owner, ticket, true);
    const version = entry.version;
    await this.#recheck(entry, owner, version);
    this.#requireVersion(owner, entry, version);
    if (this.#find(owner, ticket, true) !== entry) throw unavailable();
    this.#discard(owner.binding, entry);
    return { ...entry.file, template: templateLabel(entry.template) };
  }
}
