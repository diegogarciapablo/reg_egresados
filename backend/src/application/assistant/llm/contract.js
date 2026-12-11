import { z } from "zod";
export { contextSize, groqResponseFormat, LlmFailure, tokenBudget } from "./providerWire.js";

export const planSchema = z.strictObject({
  enfoque: z.enum(["directo", "resumen", "pasos"]),
  referencias: z.array(z.string().regex(/^F[1-6]$/)).min(1).max(4),
});
