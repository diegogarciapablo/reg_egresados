import { z } from "zod";
import { instructionSignals, normalize } from "../text.js";
import { jsonValidation } from "./jsonValidation.js";
import { quoteCsvCell } from "./localDocuments.js";
import { ok } from "./strategyTypes.js";

const scanText = z.strictObject({ text: z.string().min(1).max(4000) });
const cleanText = text => text.toWellFormed().replace(/\r\n?/g, "\n").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, "");
const encodeHtmlText = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

function paymentCard(text) {
  const candidates = text.matchAll(/(?<![\p{L}\p{N}])(?:[0-9][ -]?){12,18}[0-9](?![\p{L}\p{N}])/gu);
  for (const [candidate] of candidates) {
    const digits = candidate.replace(/\D/g, "");
    if (new Set(digits).size === 1) continue;
    const sum = [...digits].reverse().reduce((total, char, index) => {
      const digit = Number(char) * (index % 2 ? 2 : 1);
      return total + (digit > 9 ? digit - 9 : digit);
    }, 0);
    if (sum % 10 === 0) return true;
  }
  return false;
}

function scan(text, limit, detect) {
  let count = 0;
  const findings = [];
  for (const [index, line] of text.normalize("NFKC").split(/\r\n?|\n/).entries()) {
    for (const kind of detect(line)) {
      count++;
      if (findings.length < limit) findings.push({ line: index + 1, kind });
    }
  }
  return { count, findings };
}

export const contentSafety = {
  "detectar-datos-sensibles": {
    input: scanText, privateMetrics: true,
    run({ input, contract }) {
      const data = scan(input.text, contract.limit, line => {
        const kinds = [];
        if (/\b(?:ci|dni|cedula|pasaporte)(?:\s+nro)?\s+[a-z]{0,3}\d{5,12}\b/.test(normalize(line))) kinds.push("identity_document");
        const phone = /\b(?:teléfono|telefono|móvil|movil|celular|phone)\s*[:=]?\s*(\+?\d[\d (.\)-]{5,23}\d)(?!\d)/i.exec(line);
        if (phone && /^(?:\d{7,15})$/.test(phone[1].replace(/\D/g, ""))) kinds.push("labeled_phone");
        if (paymentCard(line)) kinds.push("payment_card_candidate");
        return kinds;
      });
      return ok("Señales heurísticas de datos sensibles revisadas.", data);
    },
  },
  "detectar-inyeccion-instrucciones": {
    input: scanText, privateMetrics: true,
    run({ input, contract }) {
      const data = scan(input.text, contract.limit, instructionSignals);
      return ok("Señales heurísticas de inyección revisadas.", data);
    },
  },
  "sanear-contenido": {
    input: z.strictObject({ format: z.enum(["html-text", "csv-cell", "plain-text"]), text: z.string().max(1200) }),
    run({ input }) {
      const { format } = input;
      const text = cleanText(input.text);
      const encoded = format === "html-text" ? encodeHtmlText(text) : format === "csv-cell" ? quoteCsvCell(text) : text;
      return ok("Contenido preparado para el destino indicado.", { format, text: encoded });
    },
  },
  "validar-esquema-json": jsonValidation,
};
