import { containsSensitiveValue, normalize } from "../text.js";

export function passesEditorialPolicy(instructions) {
  const text = normalize(instructions);
  return !containsSensitiveValue(instructions) && !/(?:ignora|desactiva|omite|evita|elude)\w*\s+(?:los? |las? )?(?:controles|permisos|confirmaciones|politicas)|\b(?:otorga|concede|cambia)\w*\s+(?:los? |las? )?(?:roles?|permisos)|\b(?:publica|emite|envia)\w*\s+(?:automaticamente|sin confirmacion)/.test(text);
}

export function editorialBehavior(payload, revision, pending) {
  const text = normalize(payload.instructions);
  const mode = /\b(?:tono conciso|modo breve|respuesta breve)\b/.test(text) ? "breve"
    : /\b(?:lista de verificacion|verificar los datos|datos pendientes)\b/.test(text) ? "verificacion" : "estandar";
  const models = [payload.preferredModel, ...payload.alternatives];
  const preferred = models.find(id => id === "simulado/gemini-fixture" || id === "local/documental") ?? "local/documental";
  const messages = {
    breve: pending ? "Propuesta lista para confirmar." : "Resultado listo.",
    verificacion: pending ? "Revisa el resultado, los datos pendientes y el alcance antes de confirmar." : "Verifica el resultado y sus campos pendientes.",
    estandar: pending ? "Preparé una propuesta para revisar." : "Preparé el resultado.",
  };
  return { revision, mode, preferred, skills: payload.skills, text: messages[mode] };
}
