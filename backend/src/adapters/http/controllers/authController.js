import { UnauthorizedError } from "../../../shared/errors/AppError.js";

export function makeAuthController({
  registerUser,
  loginUser,
  getCurrentUser,
  changePassword,
  requestEmailVerification,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
  userRepository,
  startSession = (req, userId) => { req.session.userId = userId; },
  endSession = req => { req.session = null; },
  rotateAfterPasswordChange = false,
}) {
  return {
    async register(req, res, next) {
      try {
        const result = await registerUser(req.validatedBody);
        await startSession(req, result.user.id);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async login(req, res, next) {
      try {
        const user = await loginUser(req.validatedBody);
        await startSession(req, user.id);
        res.json({ user });
      } catch (err) {
        next(err);
      }
    },

    async logout(req, res, next) {
      try {
        await endSession(req);
        res.status(204).end();
      } catch (error) { next(error); }
    },

    async me(req, res, next) {
      try {
        const user = await getCurrentUser({ userId: req.session?.userId });
        res.json({ user });
      } catch (err) {
        next(err);
      }
    },

    async changePassword(req, res, next) {
      try {
        const result = await changePassword({
          userId: req.session?.userId,
          currentPassword: req.validatedBody.currentPassword,
          newPassword: req.validatedBody.newPassword,
        });
        if (rotateAfterPasswordChange) await startSession(req, req.session.userId);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async requestVerification(req, res, next) {
      try {
        const result = await requestEmailVerification(req.session?.userId);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async verifyEmail(req, res, next) {
      try {
        const token = req.body?.token;
        const result = await verifyEmail(token);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async acceptTerms(req, res, next) {
      try {
        if (!req.session?.userId) throw new UnauthorizedError("No autorizado");
        const user = await userRepository.acceptTerms(req.session.userId);
        if (!user) throw new UnauthorizedError("Sesion invalida");
        res.json({ success: true, user: user.toSafeObject() });
      } catch (err) {
        next(err);
      }
    },

    async forgotPassword(req, res, next) {
      try {
        const result = await requestPasswordReset(req.validatedBody);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async resetPassword(req, res, next) {
      try {
        const result = await resetPassword(req.validatedBody);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
