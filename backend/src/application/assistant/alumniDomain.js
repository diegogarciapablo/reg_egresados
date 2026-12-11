import { createAssistantDomain } from "./assistantDomain.js";
import { defaultConversation } from "./conversationIdentity.js";
import { IntentRouter } from "./intentRouter.js";
import { PermissionGuard } from "./policy.js";

const suggestions = {
  banners: [
    ["adm-banner-crear", "Crear un banner"], ["adm-banner-capas", "Añadir una capa"],
    ["adm-banner-encuadre", "Ajustar el encuadre en móvil"], ["adm-banner-listado", "Publicar un diseño"],
  ],
  "certificados-studio": [
    ["adm-cert-plantilla", "Crear una plantilla"], ["adm-cert-campos", "Añadir campos dinámicos"],
    ["adm-cert-importar", "Importar desde Excel"], ["adm-cert-historial", "Consultar la verificación en el historial"],
  ],
  ficha: [
    ["grad-editar-ficha", "Completar Mi ficha"], ["grad-experiencias", "Registrar experiencia"],
    ["grad-formacion", "Registrar formación académica"], ["grad-cv", "Exportar el CV"],
  ],
  verificacion: [["pub-verificar-certificado", "Verificar un certificado"]],
};

const editorial = Object.freeze({ skillId: "admin.aprendizaje", intentReason: "assistant_studio_pendiente",
  destinationId: "admin.asistente" });

export const alumniSkillAllowed = (skill, intent) =>
  (skill.id !== "publico.seguimiento-contextual" || intent.continuation)
  && (skill.id !== editorial.skillId || intent.reason === editorial.intentReason);

export function alumniDomain(conversation = defaultConversation) {
  return createAssistantDomain({ id: "red-alumni", conversation, router: new IntentRouter(),
    guard: new PermissionGuard(), suggestions, skillAllowed: alumniSkillAllowed, editorial });
}
