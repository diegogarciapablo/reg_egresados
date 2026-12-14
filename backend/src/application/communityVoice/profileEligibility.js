import { ForbiddenError } from "../../shared/errors/AppError.js";

/**
 * Valida los requisitos de perfil completo al 40% según la especificación:
 * 1. Correo electrónico verificado (user.emailVerified = true)
 * 2. Foto de perfil (photoUrl)
 * 3. Resumen profesional (professionalSummary con contenido)
 * 4. Año y mes de graduación (graduationYear y graduationMonth)
 * 5. Al menos una habilidad técnica registrada (technologies > 0)
 */
export function assertProfileEligibility(graduate, user) {
  if (!user) {
    throw new ForbiddenError("Debes iniciar sesión con una cuenta de egresado.");
  }

  // Los administradores de la plataforma tienen habilitada la participación por defecto
  if (user.role === "admin" || (typeof user.isAdmin === "function" && user.isAdmin())) {
    return true;
  }

  if (!user.emailVerified) {
    throw new ForbiddenError("Debes verificar tu correo electrónico para participar.");
  }

  if (!graduate) {
    throw new ForbiddenError("No se encontró el perfil de egresado asociado a la cuenta.");
  }

  if (graduate.moderationStatus !== "approved") {
    throw new ForbiddenError("Tu ficha debe estar aprobada para participar en la comunidad.");
  }

  const missing = [];
  if (!graduate.photoUrl) {
    missing.push("foto de perfil");
  }
  if (!graduate.professionalSummary || !graduate.professionalSummary.trim()) {
    missing.push("resumen profesional");
  }
  if (!graduate.graduationYear || !graduate.graduationMonth) {
    missing.push("año y mes de graduación");
  }
  const hasSkills =
    (graduate.technologies && graduate.technologies.length > 0) ||
    (graduate.softSkills && graduate.softSkills.length > 0);

  if (!hasSkills) {
    missing.push("al menos una habilidad técnica o personal registrada");
  }

  if (missing.length > 0) {
    throw new ForbiddenError(
      `Para participar necesitas completar al menos el 40% de tu perfil. Te falta: ${missing.join(", ")}.`
    );
  }

  return true;
}

export function checkProfileEligibility(graduate, user) {
  try {
    assertProfileEligibility(graduate, user);
    return { eligible: true };
  } catch (err) {
    return { eligible: false, reason: err.message };
  }
}
