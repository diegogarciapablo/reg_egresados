import { NotFoundError } from "../../shared/errors/AppError.js";
import { isPublished, publicGraduate } from "../../domain/graduate/publication.js";

export function makeGetPublicProfile({ graduateRepository, userRepository }) {
  return async function getPublicProfile(registrationCode, currentUserId = null) {
    const snapshot = await graduateRepository.getProfileSnapshot(registrationCode);
    if (!snapshot) throw new NotFoundError("Ficha no encontrada");
    const { graduate, details } = snapshot;

    const isOwner = Boolean(currentUserId && graduate.userId === currentUserId);
    const isAdmin = !isOwner && currentUserId && userRepository
      ? (await userRepository.findById(currentUserId))?.isAdmin()
      : false;
    if (!isPublished(graduate) && !isOwner && !isAdmin) throw new NotFoundError("Ficha no encontrada");

    const moderation = isAdmin ? {
      moderationObservations: graduate.moderationObservations,
      moderationUpdatedAt: graduate.moderationUpdatedAt,
      revision: graduate.revision,
    } : {};
    return {
      ...(isOwner ? graduate : publicGraduate(graduate)),
      ...details,
      ...moderation,
      canDownloadCv: isOwner,
      canMessage: Boolean(currentUserId && !isOwner && isPublished(graduate)),
    };
  };
}

export function makeGetOwnerCvProfile({ graduateRepository }) {
  return async function getOwnerCvProfile(registrationCode, userId) {
    const snapshot = await graduateRepository.getProfileSnapshot(registrationCode);
    if (!userId || !snapshot || snapshot.graduate.userId !== userId) {
      throw new NotFoundError("Ficha no encontrada");
    }
    return { ...snapshot.graduate, ...snapshot.details };
  };
}
