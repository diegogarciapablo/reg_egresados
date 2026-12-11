import { z } from "zod";
import { assistantPhrase } from "../intentRouter.js";
import { plainText, normalize } from "../text.js";
import { blocked, empty, missing, ok, references, short } from "./strategyTypes.js";

function excerpts(guides, limit) {
  return guides.slice(0, limit).map(guide => ({
    id: guide.id, version: guide.version, section: guide.sections[0].section,
    text: plainText(guide.sections[0].content).slice(0, 500),
  }));
}

const simplifyTerms = z.array(z.tuple([short, short])).min(1).max(20);
const safetyWarning = /\b(?:no |no se |debes |obligatorio|obligatoria|permiso|autorizaci[oó]n|advertencia|precauci[oó]n)\b/i;

export const foundations = {
  "graduados.aclarar-requisitos": {
    input: empty,
    run({ query, intent }) {
      const text = assistantPhrase(query);
      const cv = /\b(?:cv|curriculum)\b/.test(text);
      const carta = /\b(?:carta|postulacion)\b/.test(text);
      if (cv !== carta && !intent.continuation) return ok("La tarea está identificada.", { task: cv ? "cv" : "carta" });
      if (intent.continuation && intent.guides.includes("grad-cv")) return ok("El turno anterior identifica el CV.", { task: "cv" });
      if (intent.continuation && intent.guides.includes("grad-cartas")) return ok("El turno anterior identifica la carta.", { task: "carta" });
      return missing(/\bpdf\b/.test(text) && !carta && !cv
        ? "¿El PDF corresponde a tu CV o a una carta de presentación?"
        : "¿Qué pantalla o tarea quieres completar?");
    },
  },
  "admin.comprobar-restricciones": {
    input: z.strictObject({ operations: z.array(z.string().regex(/^[a-z0-9_.-]{1,100}$/)).min(1).max(12) }),
    run({ input, access, contract }) {
      const available = access();
      if (!available) return blocked("La sesión no permite comprobar el catálogo de herramientas.");
      const decisions = input.operations.slice(0, contract.limit).map(operation => ({
        operation, decision: available[operation] ?? "restringida_o_desconocida",
      }));
      return ok("Se verificaron las operaciones contra los permisos vigentes.", decisions);
    },
  },
  "admin.respuesta-con-fuentes": {
    input: z.strictObject({ references, field: short.optional() }),
    async run({ input, evidence, contract }) {
      const guides = await evidence(input.references);
      if (!guides.length) return blocked("Faltan guías aprobadas para respaldar la respuesta.");
      const claims = input.field ? guides.flatMap(guide => guide.sections.flatMap(section => section.content.split("\n").flatMap(line => {
        const colon = line.indexOf(":");
        const text = colon > 0 ? plainText(line.slice(colon + 1)) : "";
        return text && normalize(line.slice(0, colon)) === normalize(input.field)
          ? [{ id: guide.id, version: guide.version, section: section.section, text }] : [];
      }))).slice(0, contract.limit) : excerpts(guides, contract.limit);
      if (!claims.length) return blocked("Las fuentes no documentan ese campo.");
      if (input.field && new Set(claims.map(item => normalize(item.text))).size > 1) {
        return missing("Las fuentes difieren. ¿Qué versión, fecha o procedimiento aplica?", claims);
      }
      return ok("La respuesta se apoya en estos fragmentos autorizados.", claims);
    },
  },
  "admin.hechos-y-estimaciones": {
    input: z.strictObject({ series: z.array(z.strictObject({ label: short, value: z.number().finite(), unit: short,
      kind: z.enum(["medicion", "estimacion", "simulacion"]), method: short.optional(), reference: short.optional() })).min(1).max(12) }),
    async run({ input, evidence, contract }) {
      const guides = await evidence(input.series.flatMap(item => item.reference ? [item.reference] : []));
      const data = input.series.slice(0, contract.limit).map(item => {
        const source = guides.find(guide => guide.id === item.reference);
        const digits = String(item.value).replace(/[+]/g, "\\+").replaceAll(".", "[.,]");
        const exactValue = new RegExp("(?<![0-9.,-])" + digits + "(?![0-9.,])");
        const verified = item.method && source?.sections.some(section => section.content.split("\n").some(line =>
          exactValue.test(line) && normalize(line).includes(normalize(item.label)) && normalize(line).includes(normalize(item.unit))));
        const kind = item.kind === "medicion" && !verified ? "sin_verificar" : item.kind;
        return { label: item.label, value: item.value, unit: item.unit, kind,
          method: item.method ?? null, source: verified ? source.id : null };
      });
      return ok("Las cifras conservan su categoría y su procedencia comprobable.", data);
    },
  },
  "publico.espanol-claro": {
    input: z.strictObject({ references }),
    resource: simplifyTerms,
    async run({ input, evidence, resource, contract }) {
      const [guide] = await evidence(input.references);
      if (!guide) return blocked("Necesito una guía aprobada para reformular el procedimiento.");
      const simplify = text => resource.reduce((value, [term, replacement]) =>
        value.replace(new RegExp("\\b" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "giu"), replacement), text);
      const lines = guide.sections.filter(section => section.section === "procedimiento").flatMap(section =>
        plainText(section.content).split("\n").filter(line => /^\s*\d+\. +/.test(line)));
      if (!lines.length || lines.length > contract.limit) return blocked("La guía no contiene un procedimiento completo dentro del límite de la skill.");
      const warnings = guide.sections.filter(section => section.section !== "procedimiento").flatMap(section =>
        plainText(section.content).split("\n").filter(line => safetyWarning.test(line)));
      return ok("Procedimiento en español claro.", { source: guide.id, version: guide.version,
        steps: lines.map(line => safetyWarning.test(line) ? line : simplify(line)), warnings });
    },
  },
};
