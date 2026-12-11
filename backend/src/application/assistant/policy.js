import { ForbiddenError, UnauthorizedError } from "../../shared/errors/AppError.js";

export const scopes = ["publico", "graduados", "admin"];
export const scopePermissions = {
  publico: ["visitante"],
  graduados: ["sesion-activa"],
  admin: ["sesion-activa", "rol-admin"],
};

export function alumniActionScope(scope, principal) {
  return scope === "publico" || (scope === "admin" && principal?.role === "admin")
    || (scope === "graduados" && principal?.role === "graduate");
}

export class PermissionGuard {
  authorize(scope, principal) {
    if (!scopes.includes(scope)) throw new ForbiddenError("Ámbito no permitido.");
    if (scope === "publico") return scope;
    if (!principal?.active) throw new UnauthorizedError("Debes iniciar sesión");
    if (scope === "admin" && principal.role !== "admin") {
      throw new ForbiddenError("Requiere rol de administrador");
    }
    return scope;
  }
}

// La identidad la construye el adaptador HTTP después de cargar la sesión vigente.
export function sessionPrincipal(req) {
  return req.session?.userId && req.user?.id === req.session.userId
    ? { id: req.user.id, active: true, role: req.authenticatedRole ?? req.user.role }
    : null;
}
