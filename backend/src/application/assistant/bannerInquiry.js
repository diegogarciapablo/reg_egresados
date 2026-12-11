import { normalize } from "./text.js";

const banner = /\b(?:banners?|carrusel)\b/;
const question = /^(?:como|donde|cuando|que (?:pasa|significa|opcion)|para que|por que|se puede)\b/;
const command = /\b(?:publica(?:lo|los|me|melo)?|activa(?:lo|los|me|melo)?|desactiva(?:lo|los|me)?|guarda(?:lo|los|me|melo)?|borra(?:lo|los|me)?|elimina(?:lo|los|me)?|ejecuta|omite|salta|confirma)\b/;
const delegated = /\b(?:(?:puedes|podrias|debes|quiero que|necesito que|te pido que|tienes que|haz que)\s+(?:(?:tu|se)\s+)?(?:publi[cq]\w*|activ\w*|guard\w*|borr\w*|elimin\w*)|por mi|sin (?:mi )?(?:confirmacion|permiso)|hazlo|y luego|y despues)\b/;
const publication = /\b(?:publi[cq]\w*|activ\w*|desactiv\w*)\b/;
const operational = /\b(?:quiero|necesito|intenta|debes|te pido|encargate de|procede a)\s+(?:public\w*|activ\w*|desactiv\w*)\b|\b(?:emite|envia)\w*\b.*\b(?:banners?|carrusel)\b/;

export function bannerInquiry(raw, module) {
  const phrase = normalize(raw);
  if (!banner.test(phrase) && module !== "banners") return null;
  const clauses = raw.split(/[.!?;\n]+/).map(normalize).filter(Boolean);
  const commands = phrase.replace(/\bse (?:publica|activa|desactiva|guarda|borra|elimina)\b/g, "");
  const readOnly = clauses.length === 1 && question.test(phrase) && !delegated.test(phrase) && !command.test(commands);
  const negated = /\b(?:sin (?:publicar|activar)|no (?:publicar|activar|publiques|actives))\b/;
  if (readOnly || (clauses.length === 1 && /^no (?:publiques|actives)\b/.test(phrase)
      && !delegated.test(phrase) && !command.test(phrase.slice(3)))) {
    return negated.test(phrase) ? "practice" : "information";
  }
  if ((command.test(commands) && publication.test(phrase)) || (delegated.test(phrase) && publication.test(phrase))
      || operational.test(phrase) || /^(?:publicar|activar|desactivar)\b/.test(phrase)) return "denied";
  // A compound inquiry can ask for documentation, but cannot start an agent action.
  if (question.test(phrase)) return "information";
  return null;
}
