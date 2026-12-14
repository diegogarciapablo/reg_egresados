import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { AppError } from "../../shared/errors/AppError.js";
import { env } from "../../config/env.js";

const resetRequested = {
  success: true,
  message: "Si el correo electrónico se encuentra registrado, recibirás un enlace para restablecer tu contraseña.",
};

export function makeRequestPasswordReset({ userRepository, graduateRepository, emailService }) {
  return async function requestPasswordReset({ email }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const user = await userRepository.findByEmail(cleanEmail);

    if (!user || !user.isActive) return resetRequested;

    const graduate = graduateRepository ? await graduateRepository.findByUserId(user.id) : null;
    const recipientName = graduate ? `${graduate.firstName} ${graduate.lastName}` : "Usuario";

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 horas de validez

    if (!await userRepository.createPasswordResetToken(user.id, tokenHash, expiresAt)) return resetRequested;

    const resetUrl = `${env.frontendUrl}/restablecer-password.html?token=${rawToken}`;

    await emailService.sendPasswordResetEmail({
      to: user.email,
      name: recipientName,
      resetUrl,
    }).catch(() => console.error("No se pudo enviar el correo de recuperación."));
    return resetRequested;
  };
}

export function makeResetPassword({ userRepository }) {
  return async function resetPassword({ token, newPassword }) {
    if (!token || typeof token !== "string") {
      throw new AppError("Token de recuperación inválido o ausente.", 400);
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const tokenRecord = await userRepository.findPasswordResetToken(tokenHash);

    if (!tokenRecord || !tokenRecord.is_active) {
      throw new AppError("El enlace de recuperación no es válido o ya ha expirado.", 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    if (!await userRepository.consumePasswordResetToken(tokenRecord.user_id, tokenHash, passwordHash)) {
      throw new AppError("El enlace de recuperación no es válido o ya ha expirado.", 400);
    }

    return {
      success: true,
      message: "¡Tu contraseña ha sido restablecida con éxito! Ya puedes iniciar sesión.",
    };
  };
}
