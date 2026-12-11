import { z } from "zod";
import { normalize } from "./text.js";

const idSchema = z.string().regex(/^[a-z][a-z0-9-]{0,59}$/);
const text = z.string().trim().min(1).max(160);
const conversationSchema = z.strictObject({
  name: z.string().trim().regex(/^[\p{L}\p{N}][\p{L}\p{N} -]{0,39}$/u),
  institution: text.or(z.literal("")),
  aliases: z.array(text).min(1).max(12),
  topics: z.record(idSchema, text).optional(),
});

export function createAssistantDomain({ id, conversation, router, guard, suggestions = {}, skillAllowed = () => true, editorial }) {
  const identity = conversationSchema.parse(conversation);
  if (!router || typeof router.classify !== "function" || typeof router.followUp !== "function"
      || typeof guard?.authorize !== "function" || typeof skillAllowed !== "function") {
    throw new TypeError("Adaptadores de dominio incompletos.");
  }
  return Object.freeze({ id: idSchema.parse(id), router, guard, suggestions, skillAllowed, editorial,
    conversation: Object.freeze({ ...identity, topics: Object.freeze(identity.topics ?? {}),
      aliases: Object.freeze([...new Set(identity.aliases.map(normalize))].filter(Boolean)) }) });
}
