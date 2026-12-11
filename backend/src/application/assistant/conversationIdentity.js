import { assistantPhrase } from "./intentRouter.js";

export const defaultConversation = Object.freeze({ name: "Farol", aliases: Object.freeze(["farol"]), institution: "" });

export const conversationalOpening = /^(?:hola|saludos|buenos dias|buen dia|buenas(?: tardes| noches)?|(?:muchas |mil )?gracias)\b/;

const alumniTopics = Object.freeze({ publico: "el registro, el Directorio, los posgrados y la verificación de certificados",
  graduados: "tu ficha profesional, la formación, la experiencia laboral, tu CV y las cartas de presentación",
  admin: "Banner Studio, Certificate Studio y las tareas de Gestión disponibles en tu sesión" });

export function alumniConversation(value) {
  const name = typeof value === "string" && /^[\p{L}\p{N}][\p{L}\p{N} -]{0,39}$/u.test(value.trim())
    ? value.trim() : defaultConversation.name;
  return Object.freeze({ name, institution: "Red Alumni", topics: alumniTopics,
    aliases: Object.freeze([...new Set([assistantPhrase(name), ...defaultConversation.aliases, "alumni ai", "asistente"])]) });
}

export function addressedPhrase(query, conversation) {
  const phrase = assistantPhrase(query);
  const opening = conversationalOpening.exec(phrase)?.[0];
  for (const alias of conversation.aliases) {
    if (phrase.startsWith(alias + " ")) return phrase.slice(alias.length + 1);
    if (phrase.endsWith(" " + alias)) return phrase.slice(0, -alias.length - 1);
    if (opening && phrase.startsWith(`${opening} ${alias} `)) return opening + phrase.slice(opening.length + alias.length + 1);
  }
  return phrase;
}
