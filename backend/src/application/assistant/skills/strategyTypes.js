import { z } from "zod";
import { key } from "../catalogSchemas.js";

export const short = z.string().trim().min(1).max(200);
export const detail = z.string().trim().min(1).max(1200);
export const references = z.array(key).min(1).max(6);
export const empty = z.strictObject({});
const outcome = (status, text, data) => ({ status, text, data });
export const ok = (text, data = null) => outcome("ok", text, data);
export const missing = (text, data = null) => outcome("needs_input", text, data);
export const blocked = (text, data = null) => outcome("blocked", text, data);
