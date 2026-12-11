import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { cell } from "./localTable.js";
import { detail, missing, ok, short } from "./strategyTypes.js";

const id = z.string().regex(/^[a-z][a-z0-9_-]{0,31}$/);
const uniqueIds = items => new Set(items.map(item => item.id)).size === items.length;
const literal = text => text.normalize("NFC").replace(/\s+/gu, " ").trim();
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const digest = z.string().regex(/^[0-9a-f]{64}$/i);
const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const languages = z.enum(["es", "en", "pt"]);
const normalized = (value, locale) => value.normalize("NFC").toLocaleLowerCase(locale);
const claimSource = z.strictObject({ id, content: detail });
const assertion = z.strictObject({
  source: id, excerpt: short, stance: z.enum(["supports", "contradicts"]),
});
const facts = z.record(id, cell).refine(value => Object.keys(value).length <= 12);

export const localReview = {
  "contrastar-afirmaciones": {
    input: z.strictObject({ claim: short, sources: z.array(claimSource).min(1).max(6).refine(uniqueIds),
      assertions: z.array(assertion).min(1).max(12) }),
    run: ({ input }) => {
      const sources = new Map(input.sources.map(source => [source.id, literal(source.content)]));
      const results = input.assertions.map(({ source, excerpt, stance }) => ({
        source, stance, literalMatch: sources.get(source)?.includes(literal(excerpt)) ?? false,
      }));
      const matched = new Set(results.filter(item => item.literalMatch).map(item => item.stance));
      return ok("Se cotejaron los extractos y sus etiquetas aportadas.", { claim: input.claim, results,
        evidence: matched.size === 2 ? "mixed" : [...matched][0] ?? "none" });
    },
  },
  "ordenar-cronologia": {
    input: z.strictObject({ events: z.array(z.strictObject({ date: z.iso.date(), title: short, source: id.optional() }))
      .min(1).max(18) }),
    run: ({ input }) => ok("Cronología ordenada por fecha.", input.events.toSorted((a, b) => a.date.localeCompare(b.date))),
  },
  "traducir-con-glosario": {
    input: z.strictObject({ text: detail, from: languages, to: languages,
      terms: z.array(z.strictObject({ source: short, target: short })).min(1).max(24) }),
    run: ({ input }) => {
      if (input.from === input.to) return missing("Indica dos idiomas distintos.");
      const terms = new Map(input.terms.map(term => [normalized(term.source, input.from), term.target]));
      if (terms.size !== input.terms.length) return missing("Cada término de origen debe aparecer una sola vez.");
      const alternatives = input.terms.map(term => term.source.normalize("NFC")).toSorted((a, b) => b.length - a.length)
        .map(escapeRegex).join("|");
      const matcher = new RegExp("(?<![\\p{L}\\p{N}\\p{M}])(?:" + alternatives + ")(?![\\p{L}\\p{N}\\p{M}])", "giu");
      let matches = 0;
      const text = input.text.normalize("NFC").replace(matcher, term => {
        const replacement = terms.get(normalized(term, input.from));
        if (replacement === undefined) return term;
        matches++;
        return replacement;
      });
      if (!matches) return missing("Ningún término del glosario coincide con el texto.");
      if (Buffer.byteLength(text) > 4000) return missing("Reduce el texto o la longitud de sus equivalencias.");
      return ok("Se aplicaron las equivalencias del glosario. Revisa el texto restante.", { text, matches });
    },
  },
  "previsualizar-recurrencia": {
    input: z.strictObject({ after: z.iso.datetime({ precision: 0 }), weekdays: z.array(z.enum(days)).min(1).max(7),
      time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), count: z.number().int().min(1).max(12) }),
    run: ({ input }) => {
      const after = new Date(input.after);
      const next = new Date(after);
      const [hours, minutes] = input.time.split(":").map(Number);
      next.setUTCHours(hours, minutes, 0, 0);
      const weekdays = new Set(input.weekdays);
      const occurrences = [];
      while (occurrences.length < input.count) {
        if (next > after && weekdays.has(days[next.getUTCDay()])) occurrences.push(next.toISOString());
        next.setUTCDate(next.getUTCDate() + 1);
      }
      return ok("Fechas calculadas en UTC para la vista previa.", { timezone: "UTC", occurrences });
    },
  },
  "simular-reglas": {
    input: z.strictObject({ facts, rules: z.array(z.strictObject({ id, when: facts.refine(value =>
      Object.keys(value).length > 0), result: short })).min(1).max(12).refine(uniqueIds) }),
    run: ({ input }) => {
      const matches = input.rules.filter(rule => Object.entries(rule.when)
        .every(([key, value]) => Object.hasOwn(input.facts, key) && input.facts[key] === value));
      const results = [...new Set(matches.map(rule => rule.result))];
      return ok("Simulación de reglas completada.", { matched: matches.map(rule => rule.id),
        conflict: results.length > 1, result: results.length === 1 ? results[0] : null });
    },
  },
  "revisar-encabezados": {
    input: z.strictObject({ headings: z.array(z.strictObject({
      level: z.number().int().min(1).max(6), text: z.string().trim().max(200),
    })).min(1).max(25) }),
    run: ({ input }) => {
      const issues = [];
      for (const [index, heading] of input.headings.entries()) {
        if (!heading.text) issues.push({ index, issue: "empty" });
        if (!index && heading.level !== 1) issues.push({ index, issue: "missing_initial_h1" });
        if (index && heading.level > input.headings[index - 1].level + 1) issues.push({ index, issue: "level_jump" });
      }
      return ok("Jerarquía de encabezados revisada.", { valid: issues.length === 0, issues });
    },
  },
  "revisar-textos-alternativos": {
    input: z.strictObject({ images: z.array(z.strictObject({
      id, decorative: z.boolean(), alt: z.string().max(300).nullable(),
    })).min(1).max(25).refine(uniqueIds) }),
    run: ({ input }) => {
      const issues = [];
      for (const image of input.images) {
        const alt = image.alt?.trim() ?? "";
        if (image.alt === null) issues.push({ id: image.id, issue: "missing_attribute" });
        else if (image.decorative && image.alt !== "") issues.push({ id: image.id, issue: "decorative_requires_empty_alt" });
        else if (!image.decorative && !alt) issues.push({ id: image.id, issue: "missing_description" });
        else if (/^(?:imagen|foto|image|picture)$|\.(?:gif|jpe?g|png|svg|webp)$/iu.test(alt)) {
          issues.push({ id: image.id, issue: "generic_description" });
        }
      }
      return ok("Se revisaron los atributos alternativos aportados.", { valid: issues.length === 0, issues });
    },
  },
  "verificar-integridad": {
    input: z.strictObject({ text: z.string().max(1200), expected: digest }),
    run: ({ input }) => {
      const actual = createHash("sha256").update(input.text, "utf8").digest();
      const matches = timingSafeEqual(actual, Buffer.from(input.expected, "hex"));
      return ok(matches ? "La huella coincide." : "La huella difiere.", { matches, actual: actual.toString("hex") });
    },
  },
  "reducir-contexto": {
    input: z.strictObject({ maxBytes: z.number().int().min(2).max(4500), fragments: z.array(z.strictObject({
      id, text: z.string().trim().min(1).max(450), priority: z.number().int().min(0).max(5),
    })).min(1).max(20).refine(uniqueIds) }),
    run: ({ input }) => {
      const kept = [];
      const excluded = [];
      const seen = new Set();
      let bytes = 2;
      for (const { id, text } of input.fragments.toSorted((a, b) => b.priority - a.priority)) {
        const candidate = { id, text };
        const cost = Buffer.byteLength(JSON.stringify(candidate)) + Number(kept.length > 0);
        const key = literal(text);
        if (seen.has(key) || bytes + cost > input.maxBytes) {
          excluded.push({ id, reason: seen.has(key) ? "duplicate" : "budget" });
          continue;
        }
        kept.push(candidate);
        seen.add(key);
        bytes += cost;
      }
      return ok("Contexto priorizado según el presupuesto indicado.", { kept, excluded, bytes });
    },
  },
};
