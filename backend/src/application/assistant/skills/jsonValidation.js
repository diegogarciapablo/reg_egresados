import { z } from "zod";
import { missing, ok } from "./strategyTypes.js";

const reserved = new Set(["__proto__", "constructor", "prototype"]);
const property = z.string().min(1).max(48).refine(name => !reserved.has(name) && !/[\p{Cc}\p{Cf}]/u.test(name));
const length = z.number().int().min(0).max(4000).optional();
const size = z.number().int().min(0).max(100).optional();
const bounds = { minimum: z.number().optional(), maximum: z.number().optional() };
const schemaNode = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("object"), properties: z.record(property, z.lazy(() => schemaNode)).optional(),
    required: z.array(property).max(24).refine(keys => new Set(keys).size === keys.length).optional(),
    additionalProperties: z.boolean().optional() }),
  z.strictObject({ type: z.literal("array"), items: z.lazy(() => schemaNode).optional(), minItems: size, maxItems: size })
    .refine(node => (node.minItems ?? 0) <= (node.maxItems ?? Infinity)),
  z.strictObject({ type: z.literal("string"), minLength: length, maxLength: length })
    .refine(node => (node.minLength ?? 0) <= (node.maxLength ?? Infinity)),
  z.strictObject({ type: z.enum(["number", "integer"]), ...bounds })
    .refine(node => (node.minimum ?? -Infinity) <= (node.maximum ?? Infinity)),
  z.strictObject({ type: z.enum(["boolean", "null"]) }),
]);

function parseBounded(text) {
  const data = JSON.parse(text);
  const stack = [[data, 0]];
  let count = 0;
  while (stack.length) {
    const [value, depth] = stack.pop();
    if (++count > 240 || depth > 12 || (typeof value === "number" && !Number.isFinite(value))) throw new Error();
    if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (reserved.has(key)) throw new Error();
        stack.push([item, depth + 1]);
      }
    }
  }
  return data;
}

const pointer = (path, segment) => path + "/" + String(segment).replaceAll("~", "~0").replaceAll("/", "~1");

function validate(node, data, path, issue) {
  const kind = data === null ? "null" : Array.isArray(data) ? "array" : typeof data;
  const compatible = node.type === "integer" ? Number.isSafeInteger(data) : node.type === kind;
  if (!compatible) return issue(path, "type");
  switch (node.type) {
    case "object": {
      const declared = node.properties ?? {};
      for (const key of node.required ?? []) if (!Object.hasOwn(data, key)) issue(pointer(path, key), "required");
      for (const key of Object.keys(data)) {
        if (Object.hasOwn(declared, key)) validate(declared[key], data[key], pointer(path, key), issue);
        else if (node.additionalProperties === false) issue(path, "additionalProperties");
      }
      break;
    }
    case "array":
      if (data.length < (node.minItems ?? 0)) issue(path, "minItems");
      if (data.length > (node.maxItems ?? Infinity)) issue(path, "maxItems");
      if (node.items) data.forEach((item, index) => validate(node.items, item, pointer(path, index), issue));
      break;
    case "string": {
      const count = [...data].length;
      if (count < (node.minLength ?? 0)) issue(path, "minLength");
      if (count > (node.maxLength ?? Infinity)) issue(path, "maxLength");
      break;
    }
    case "number":
    case "integer":
      if (data < (node.minimum ?? -Infinity)) issue(path, "minimum");
      if (data > (node.maximum ?? Infinity)) issue(path, "maximum");
      break;
  }
}

const jsonText = z.string().min(1).max(4000).refine(value => Buffer.byteLength(value) <= 4000);

export const jsonValidation = {
  input: z.strictObject({ schema: jsonText, json: jsonText }),
  run({ input, contract }) {
    let schema;
    let data;
    try { schema = schemaNode.safeParse(parseBounded(input.schema)); }
    catch { return missing("El esquema debe ser JSON válido y estar dentro del perfil local."); }
    if (!schema.success) return missing("El esquema contiene tipos, restricciones o palabras clave fuera del perfil local.");
    try { data = parseBounded(input.json); }
    catch { return missing("La instancia debe ser JSON válido y estar dentro del perfil local."); }
    const issues = [];
    let count = 0;
    validate(schema.data, data, "", (path, keyword) => {
      count++;
      if (issues.length < contract.limit) issues.push({ path, keyword });
    });
    return ok("Validación de la instancia completada.", { valid: count === 0, count, issues });
  },
};
