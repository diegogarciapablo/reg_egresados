import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError.js";
import { validateCertificateAttachments } from "./certificateAttachment.js";

export function makeGetMyProfile({ graduateRepository }) {
  return async function getMyProfile({ userId }) {
    const graduate = await graduateRepository.findByUserId(userId);
    if (!graduate) {
      throw new NotFoundError("No tienes ficha asociada");
    }
    const details = await graduateRepository.getFullProfile(graduate.id);
    return { ...graduate, ...details };
  };
}

export function makeUpdateGraduateProfile({ graduateRepository, userRepository, auditLogRepository, certificateFileStore }) {
  return async function updateGraduateProfile({ userId, changes }) {
    const { technologyIds, softSkillIds, languages, experiences, projects, certificates, ...profileChanges } = changes || {};
    const selections = [
      ["setTechnologies", technologyIds], ["setSoftSkills", softSkillIds],
      ["setLanguages", languages], ["setExperiences", experiences],
      ["setProjects", projects], ["setCertificates", certificates],
    ];
    const beforeState = {};
    const updated = await graduateRepository.editProfile(userId, async (repo, id) => {
      const graduate = await repo.findById(id);
      if (!graduate) throw new NotFoundError("El usuario no tiene una ficha asociada");
      if (certificates) {
        const previous = (await repo.getFullProfile(id)).certificates;
        await validateCertificateAttachments(graduate, certificates, previous, certificateFileStore);
      }
      for (const key of Object.keys(profileChanges)) beforeState[key] = graduate[key];
      await repo.update(id, profileChanges, true);
      for (const [method, items] of selections) {
        if (Array.isArray(items)) await repo[method](id, items);
      }
      return repo.findById(id);
    });
    if (!updated) throw new NotFoundError("El usuario no tiene una ficha asociada");

    if (auditLogRepository) {
      const user = await userRepository?.findById(userId);
      await auditLogRepository.create({
        userId,
        userEmail: user?.email,
        userRole: user?.role || "graduate",
        entityType: "graduate_profile",
        entityId: updated.id,
        action: "actualizar_datos_personales",
        details: `Actualizó información de su ficha (${Object.keys(profileChanges).join(", ")})`,
        beforeState,
        afterState: profileChanges,
      }).catch(console.error);
    }

    return updated;
  };
}

export function makeUpdateVisibility({ graduateRepository }) {
  return async function updateVisibility({ userId, visibility }) {
    const graduate = await graduateRepository.findByUserId(userId);
    if (!graduate) {
      throw new NotFoundError("El usuario no tiene una ficha asociada");
    }
    if (visibility !== "private") {
      throw new ForbiddenError("Solo un administrador puede autorizar la publicación de una ficha.");
    }
    return graduateRepository.update(graduate.id, { visibility: "private" }, true);
  };
}

/**
 * Verifica que el graduateId pertenece al userId autenticado.
 * Se usa antes de dejar modificar proyectos, experiencias, etc.
 */
export async function assertOwnsGraduate({ graduateRepository, userId }) {
  const graduate = await graduateRepository.findByUserId(userId);
  if (!graduate) {
    throw new ForbiddenError("No tienes una ficha asociada");
  }
  return graduate;
}
