import { createHash } from "node:crypto";
import { z } from "zod";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../../shared/errors/AppError.js";
import { certificateSchema, experienceSchema, graduateLanguageItemSchema, projectSchema } from "../../../shared/validation/schemas.js";
import { normalize, plainText } from "../text.js";
import { assertFarolActor } from "./actionPolicy.js";

const text = limit => z.string().trim().min(1).max(limit);
const brief = z.strictObject({ brief: text(850).optional() });
const employment = z.strictObject({ position: text(150), organization: text(150).optional(),
  startDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  endDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(), description: text(650).optional() });
const language = z.strictObject({
  name: text(55), level: z.enum(["nativo", "basico", "intermedio", "avanzado"]),
});
const project = z.strictObject({ title: text(150), description: text(650).optional() });
const education = z.strictObject({ title: text(150), issuer: text(150).optional(), issueDate: z.iso.date().optional(),
  formationType: z.enum(["doctorate", "master", "specialty", "diploma", "bachelor", "courses", "other"]).optional() });
const changes = z.strictObject({
  professionalSummary: text(1000).optional(), currentRole: text(150).optional(),
  skills: z.array(text(70)).max(16).optional(), experience: employment.optional(),
  language: language.optional(), project: project.optional(), education: education.optional(),
});
const argumentsSchema = brief.extend({ changes: changes.optional() });
const difference = z.strictObject({ field: z.string(), before: z.string(), after: z.string() });
const profileDraft = z.strictObject({ id: z.guid(), fingerprint: z.string().length(64), changes,
  differences: z.array(difference), warnings: z.array(z.string()), technologyIds: z.array(z.guid()),
  languageId: z.guid().optional() });
const sections = z.array(z.object({ title: z.string(), entries: z.array(z.string()) }));
const pathname = "/fichapersonal";
const profileRoute = { id: "graduados.ficha", ruta: pathname };

function snapshot(profile, related) {
  return createHash("sha256").update(JSON.stringify([
    profile.professionalSummary, profile.currentRole, profile.visibility, profile.moderationStatus,
    related.technologies.map(item => item.id).sort(),
    related.experiences.map(item => [item.id, item.position, item.organization, item.start_date, item.end_date, item.description]),
    (related.languages ?? []).map(item => [item.languageId, item.level]),
    (related.projects ?? []).map(item => [item.id, item.title, item.description]),
    (related.certificates ?? []).map(item => [item.id, item.title, item.issuer, item.issue_date, item.formation_type]),
  ])).digest("hex");
}

function interpret(value) {
  const statement = plainText(value ?? "");
  const learned = statement.match(/(?:utilizando|usando|(?:con\s+)?habilidades(?:\s+en)?:?|tecnolog[ií]as:?)\s+([^.;\n]+?)(?=\s*,\s*enfocad|[.;\n]|$)/iu)?.[1];
  const skills = learned?.split(/\s*,\s*|\s+y\s+/u).map(item => item.trim()).filter(Boolean).slice(0, 16);
  const employmentMatch = statement.match(/(?:trabaj[eé]|trabajo)[^,.;]*?\bcomo\s+([^,.;]+?)(?:\s+en\s+([^,.;]+?))?(?=\s+(?:utilizando|usando|desde|de \d{4}-)|[,.]|$)/iu);
  const dates = statement.match(/(?:desde|de)\s+(\d{4}-\d{2})\s+(?:hasta|a)\s+(\d{4}-\d{2})/iu);
  const title = statement.match(/\bsoy\s+([^,.;]+)(?=[,.;]|$)/iu)?.[1];
  const professionalSummary = [
    title && (/\s/.test(title) ? title[0].toLocaleUpperCase("es") + title.slice(1) : title),
    employmentMatch && "Experiencia como " + employmentMatch[1].trim(),
    skills?.length && "Tecnologías utilizadas: " + skills.join(", "),
  ].filter(Boolean).join(". ");
  return {
    ...(professionalSummary ? { professionalSummary: professionalSummary.slice(0, 995) + "." } : {}),
    ...(skills?.length ? { skills } : {}),
    ...(employmentMatch ? { experience: { position: employmentMatch[1].trim().slice(0, 150),
      ...(employmentMatch[2] ? { organization: employmentMatch[2].trim().slice(0, 150) } : {}),
      ...(dates ? { startDate: dates[1], endDate: dates[2] } : {}),
    } } : {}),
  };
}

const formatExperience = exp => [exp.position, exp.organization, exp.startDate, exp.endDate].filter(Boolean).join(" · ");
const alreadyListed = (related, exp) => related.experiences.some(row =>
  normalize(row.position) === normalize(exp.position) && normalize(row.organization) === normalize(exp.organization));
const same = (a, b) => normalize(a ?? "") === normalize(b ?? "");
const hasProject = (related, item) => (related.projects ?? []).some(row => same(row.title, item.title));
const hasEducation = (related, item) => (related.certificates ?? []).some(row => same(row.title, item.title) && same(row.issuer, item.issuer));

export function graduateTools(tool, graduate, { graduateRepo, listTechnologies, listLanguages }) {
  const consult = { ...graduate, level: 0, risk: "consulta" };
  const read = async context => {
    const profile = await graduateRepo.findByUserId(context.principal.id);
    if (!profile) throw new NotFoundError("No tienes una ficha asociada.");
    return { profile, related: await graduateRepo.getFullProfile(profile.id) };
  };
  const prepare = async (input, context, requireChanges = false) => {
    const { profile, related } = await read(context);
    const values = changes.parse(input.changes ?? interpret(input.brief));
    const differences = [];
    const warnings = [];
    let languageId;
    const resolved = [];
    const selected = new Map(related.technologies.map(item => [item.id, item.name]));
    if (values.skills?.length) {
      const catalog = await listTechnologies();
      for (const name of values.skills) {
        const matched = catalog.find(item => normalize(item.name) === normalize(name));
        if (!matched) warnings.push("Tecnología pendiente de catálogo: " + name);
        else if (!selected.has(matched.id) && !resolved.some(item => item.id === matched.id)) resolved.push(matched);
      }
      if (selected.size + resolved.length > 100) throw new AppError("La ficha admite hasta 100 tecnologías.");
      if (resolved.length) differences.push({ field: "Habilidades técnicas", before: [...selected.values()].join(", "),
        after: [...selected.values(), ...resolved.map(item => item.name)].join(", ") });
    }
    for (const [key, label] of [["professionalSummary", "Resumen profesional"], ["currentRole", "Cargo actual"]]) {
      if (values[key] && values[key] !== profile[key]) differences.push({ field: label, before: profile[key] ?? "", after: values[key] });
      else delete values[key];
    }
    if (values.experience) {
      const exp = values.experience;
      if (!exp.organization) {
        warnings.push("Indica la organización para agregar la experiencia de «" + exp.position + "».");
      } else if (alreadyListed(related, exp)) {
        warnings.push("Ya figura una experiencia con el mismo cargo y organización.");
      } else {
        const parsed = experienceSchema.safeParse({ ...exp, dateFormat: "month" });
        if (!parsed.success) throw new AppError("Revisa las fechas de la experiencia.");
        if (!exp.startDate || !exp.endDate) warnings.push("La experiencia conserva las fechas faltantes sin completar.");
        differences.push({ field: "Experiencia laboral", before: "Sin este registro", after: formatExperience(exp) });
      }
    }
    if (values.language) {
      const catalogue = await listLanguages();
      const found = catalogue.find(item => same(item.name, values.language.name));
      if (!found) warnings.push("Idioma pendiente de catálogo: " + values.language.name);
      else if ((related.languages ?? []).some(item => item.languageId === found.id)) warnings.push("El idioma ya figura en la ficha.");
      else {
        if (related.languages.length >= 10) throw new AppError("La ficha admite hasta 10 idiomas.");
        languageId = found.id;
        differences.push({ field: "Idioma", before: "Sin este registro", after: found.name + " · " + values.language.level });
      }
    }
    if (values.project) {
      if (hasProject(related, values.project)) { warnings.push("Ya figura un proyecto con este título."); delete values.project; }
      else {
        if (related.projects.length >= 20) throw new AppError("La ficha admite hasta 20 proyectos.");
        differences.push({ field: "Proyecto", before: "Sin este registro", after: [values.project.title, values.project.description].filter(Boolean).join(" · ") });
      }
    }
    if (values.education) {
      if (!values.education.issuer) { warnings.push("Indica la institución para agregar la formación."); delete values.education; }
      else if (hasEducation(related, values.education)) { warnings.push("Ya figura esta formación de la misma institución."); delete values.education; }
      else {
        if (related.certificates.length >= 30) throw new AppError("La ficha admite hasta 30 registros de formación.");
        differences.push({ field: "Formación", before: "Sin este registro",
          after: [values.education.title, values.education.issuer, values.education.issueDate].filter(Boolean).join(" · ") });
      }
    }
    if (requireChanges && !differences.length) throw new AppError("No hay cambios nuevos para confirmar. Completa los datos de la propuesta.");
    if (!differences.length) {
      if (!profile.professionalSummary) warnings.push("Resumen profesional pendiente.");
      if (!related.experiences.length) warnings.push("Experiencia pendiente.");
      if (!related.certificates.length) warnings.push("Formación pendiente.");
    }
    if (differences.length && profile.visibility !== "private") {
      differences.push({ field: "Visibilidad", before: profile.visibility, after: "Privada en revisión" });
    }
    return { id: profile.id, fingerprint: snapshot(profile, related), changes: values, differences, warnings,
      technologyIds: resolved.map(item => item.id), ...(languageId ? { languageId } : {}) };
  };
  const cv = async (_, context) => {
    const { profile, related } = await read(context);
    return { route: profileRoute, sections: [
      { title: "Resumen profesional", entries: profile.professionalSummary ? [profile.professionalSummary] : [] },
      { title: "Experiencia", entries: related.experiences.slice(0, 20).map(item => formatExperience(item)) },
      { title: "Tecnologías", entries: related.technologies.map(item => item.name) },
      { title: "Formación", entries: related.certificates.slice(0, 30).map(item => item.title) },
    ], suggested: ["El CV formal se genera desde el perfil vigente de Mi ficha."] };
  };
  const cvOutput = z.object({ route: z.object({ id: z.string(), ruta: z.string() }), sections, suggested: z.array(z.string()) });
  const prepareText = (description, input, output, handler) => tool(description, input, output, async (data, context) => {
    await read(context);
    return handler(data);
  }, graduate);
  return {
    "graduate.get_own_profile": tool("Consultar el perfil de la sesión", z.strictObject({}), cvOutput, cv, consult),
    "graduate.get_profile_completeness": tool("Identificar campos y secciones pendientes", z.strictObject({}), profileDraft,
      (_, context) => prepare({}, context), consult),
    "graduate.prepare_profile_update": tool("Preparar cambios y diferencias de Mi ficha", argumentsSchema, profileDraft, prepare, graduate),
    "graduate.preview_changes": tool("Consultar una vista previa del cambio de ficha", argumentsSchema, profileDraft, prepare, graduate),
    "graduate.prepare_professional_summary": tool("Preparar texto usando solo hechos aportados", brief, profileDraft, prepare, graduate),
    "graduate.prepare_skills": tool("Preparar tecnologías que existan en el catálogo", changes.pick({ skills: true }), profileDraft,
      (data, context) => prepare({ changes: data }, context), graduate),
    "graduate.prepare_work_experience": tool("Preparar una experiencia suministrada por el titular", employment, profileDraft,
      (data, context) => prepare({ changes: { experience: data } }, context), graduate),
    "graduate.prepare_languages": prepareText("Preparar un idioma y su nivel declarado",
      z.strictObject({ languageId: z.guid(), level: z.enum(["nativo", "basico", "intermedio", "avanzado"]) }),
      z.object({ languageId: z.guid(), level: z.string() }), data => graduateLanguageItemSchema.parse(data)),
    "graduate.prepare_academic_education": prepareText("Preparar datos de formación entregados por el titular",
      z.strictObject({ title: text(150), issuer: text(150).optional(), issueDate: z.string().optional() }),
      z.object({ title: z.string(), issuer: z.string().optional(), issueDate: z.string().nullable().optional() }),
      data => certificateSchema.parse(data)),
    "graduate.prepare_projects": prepareText("Preparar los datos aportados para un proyecto",
      z.strictObject({ title: text(150), description: text(650).optional() }),
      z.object({ title: z.string(), description: z.string().optional() }), data => projectSchema.parse(data)),
    "graduate.apply_confirmed_changes": tool("Confirmar una actualización propia en Farol", argumentsSchema,
      profileDraft, (data, context) => prepare(data, context, true), { ...graduate, confirmation: true, level: 2,
        risk: "escritura_controlada", idempotency: "confirmacion_y_auditoria_de_ficha",
        prepareConfirmation: result => ({ resource: result.id, version: 0, args: result,
          before: "Ficha vigente", after: "Ficha actualizada en borrador",
          warning: "La ficha quedará privada conforme a las reglas de Mi ficha." }) }),
    "graduate.preview_cv": tool("Preparar el resumen del CV del titular", z.strictObject({}), cvOutput, cv, graduate),
    "graduate.generate_cv": tool("Abrir el generador de CV formal existente", z.strictObject({}),
      cvOutput.extend({ section: z.literal("cv") }), async (data, context) => ({ ...await cv(data, context), section: "cv" }), graduate),
    "graduate.open_profile_section": prepareText("Abrir una sección de la propia ficha",
      z.strictObject({ section: z.enum(["resumen", "tecnologias", "experiencia", "formacion", "cv"]) }),
      z.object({ section: z.string(), ruta: z.literal(pathname) }), data => ({ section: data.section, ruta: pathname })),
  };
}

export function confirmedGraduateWriter({ withTransaction, repositoryFor, audit }) {
  return {
    matches: row => row.base_version === 0 && row.resource === row.args?.id && profileDraft.safeParse(row.args).success,
    save: (row, { user, operationId, isCurrent }) => withTransaction(async client => {
      await client.query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE");
      await assertFarolActor(client, user.id, "graduate", isCurrent);
      const { rowCount } = await client.query("SELECT id FROM graduates WHERE id=$1 AND user_id=$2 FOR UPDATE", [row.resource, user.id]);
      if (!rowCount) throw new ForbiddenError("La ficha no pertenece a tu cuenta.");
      const receipt = () => ({ id: row.resource, version: 0, route: pathname, section: "resumen", kind: "graduate" });
      const alreadySaved = await client.query(`
        SELECT 1 FROM audit_logs WHERE user_id=$1 AND entity_id=$2 AND action='alumni_ai_profile_verified' AND details=$3`,
      [user.id, row.resource, operationId]);
      if (alreadySaved.rowCount) return receipt();
      const repo = repositoryFor(client);
      const profile = await repo.findByUserId(user.id);
      const related = await repo.getFullProfile(profile.id);
      if (snapshot(profile, related) !== row.args.fingerprint) throw new ConflictError("La ficha cambió. Prepara una propuesta nueva.");
      const { professionalSummary, currentRole, experience, language, project, education } = row.args.changes;
      const patch = { professionalSummary: professionalSummary ?? profile.professionalSummary };
      if (currentRole) patch.currentRole = currentRole;
      await repo.update(profile.id, patch, true);
      const ids = row.args.technologyIds;
      if (ids.length) await repo.setTechnologies(profile.id, [...new Set([...related.technologies.map(item => item.id), ...ids])]);
      const saveExperience = experience?.organization && !alreadyListed(related, experience);
      if (saveExperience) await repo.appendExperience(profile.id, experienceSchema.parse({ ...experience, dateFormat: "month" }));
      if (row.args.languageId && !await repo.appendLanguage(profile.id, graduateLanguageItemSchema.parse({
        languageId: row.args.languageId, level: language.level,
      }))) throw new ConflictError("El idioma dejó de estar disponible o ya figura en tu ficha.");
      if (project) await repo.appendProject(profile.id, projectSchema.parse(project));
      if (education) await repo.appendCertificate(profile.id, certificateSchema.parse({ formationType: "other", ...education }));
      const persisted = await repo.findByUserId(user.id);
      const details = await repo.getFullProfile(profile.id);
      if (persisted.visibility !== "private" || persisted.professionalSummary !== patch.professionalSummary
          || (currentRole && persisted.currentRole !== currentRole)
          || ids.some(id => !details.technologies.some(item => item.id === id))
          || (row.args.languageId && !details.languages.some(item => item.languageId === row.args.languageId && item.level === language.level))
          || (project && !hasProject(details, project)) || (education && !hasEducation(details, education))
          || (saveExperience && !alreadyListed(details, experience)) || !isCurrent()) {
        throw new ConflictError("No se pudo verificar la ficha actualizada.");
      }
      await audit.create({ userId: user.id, userEmail: user.email, userRole: "graduate", entityType: "graduate_profile",
        entityId: profile.id, action: "alumni_ai_profile_verified", details: operationId }, client);
      return receipt();
    }),
  };
}
