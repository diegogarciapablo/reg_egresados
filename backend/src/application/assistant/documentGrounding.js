import { hasInstructionInjection, keywords, normalize, plainText } from "./text.js";

const priceQuestion = /\b(?:cuanto (?:me )?(?:cuesta|costara|sale|cobran|debo pagar|se paga)|cual es (?:el|la) (?:costo|precio|arancel|tarifa|importe)|(?:costo|precio|arancel|tarifa) (?:exact[oa]|vigente)|es gratis|tiene costo)\b/;
const dateQuestion = /\b(?:fecha exacta|en que fecha|para que fecha|cuando (?:estara|sera|vence|abre|comienza|empieza|termina|caduca|cierra|se habilita|se abrira))\b/;
const requirementVerb = "(?:presentar|entregar|subir|adjuntar|llevar|tener|mostrar|tramitar) ";
const namedRequirement = new RegExp(`\\b(?:(?:es (?:obligatorio|necesario)|se (?:exige|requiere)|es un requisito|hace falta) (?:${requirementVerb})?|necesito ${requirementVerb})(.+?)(?: para (.+)|$)`);
const ignored = new Set("el la solo tambien exacta exacto vigente actual estara disponible sera habilitada vence abre comienza empieza termina caduca cierra puedo expedir emitir descarga exporta exporto exportar exportacion preparar preparo crear creo generar edito editar previsualizar reviso revisar vista previa hacer cuesta precio costo arancel pagar gratis tiene necesita necesaria necesario obligatorio requiere presentar".split(" "));

export const documentaryKeywords = text => keywords(text).map(word => /^curricul(?:um|o)$/.test(word) ? "cv" : word);
const topicWords = text => documentaryKeywords(text).filter(word => !/^\d+$/.test(word) && !ignored.has(word));
const operationRoot = word => word.replace(/(?:amos|emos|imos|ando|iendo|ar|er|ir|as|es|an|en|o|a|e)$/, "");
const assessment = "(?:evalua|sopesa|justifica|explica) (?:los? |las? )?(?:riesgos?|alternativas?|criterios?|ventajas?|desventajas?)";
const assessmentTail = new RegExp(`^${assessment}(?: y ${assessment})*$`);

function topical(subject, fragment) {
  const words = new Set(topicWords([fragment.title, fragment.content].join(" ")));
  return subject.length > 0 && subject.every(word => words.has(word));
}

export function documentaryQuestion(query) {
  const phrase = normalize(query);
  // Keep the full request for routing and inference. Only exclude standalone analysis instructions from operand matching.
  const tail = [...query.matchAll(/[,;:]\s*|\s+y\s+/gi)].find(separator =>
    assessmentTail.test(normalize(query.slice(separator.index + separator[0].length))));
  const comparisonPhrase = tail ? normalize(query.slice(0, tail.index)) : phrase;
  const comparison = /\b(?:diferencia(?:s)?(?: hay)? entre|compara(?:r)?) (.+?) (?:junto con|frente a|y(?: (?:ademas|tambien))*|con) (.+)$/.exec(comparisonPhrase);
  if (comparison) return { operands: comparison.slice(1).map(label => ({ label, subject: topicWords(label) })) };
  const requirement = /^(?:como|que|cuales)\b/.test(phrase) ? null : namedRequirement.exec(phrase);
  const firstFact = [priceQuestion.exec(phrase), dateQuestion.exec(phrase)].filter(Boolean)
    .sort((left, right) => left.index - right.index)[0];
  const independent = firstFact && /^(?:como|donde|que pasos para) (?:puedo |se )?(\w+) (.+?) (?:y|ademas) $/
    .exec(phrase.slice(0, firstFact.index));
  const procedure = independent && { root: operationRoot(independent[1]), subject: topicWords(independent[2]) };
  const fact = procedure ? phrase.slice(firstFact.index) : phrase;
  const factTopic = topicWords(fact.replace(priceQuestion, " ").replace(dateQuestion, " "));
  const subject = factTopic.length ? factTopic : procedure?.subject ?? [];
  const requests = [
    ...(priceQuestion.test(fact) ? [{ kind: "precio", subject }] : []),
    ...(dateQuestion.test(fact) ? [{ kind: "fecha", subject }] : []),
    ...(requirement ? [{ kind: "requisito", required: keywords(requirement[1]), subject: topicWords(requirement[2] ?? "") }] : []),
  ];
  return requests.length ? { requests, procedure, year: fact.match(/\b(?:19|20)\d{2}\b/)?.[0] } : null;
}

function supports(request, line, section, year) {
  const text = normalize(line);
  if (year && !new RegExp(`\\b${year}\\b`).test(text)) return false;
  if (request.kind === "precio") return /\b(?:gratuit[oa]s?|sin costo|gratis|\d+(?: \d+)? (?:bolivianos|bs|usd|dolares|euros))\b/.test(text)
    || /(?:\bBs\.?\s*|\$)\s*\d/i.test(line);
  if (request.kind === "fecha") return /\b(?:\d{1,2}(?: de)? (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)|(?:19|20)\d{2} \d{1,2} \d{1,2})\b/.test(text)
    || /\b\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d{2}\b/.test(line);
  return ["requisitos-previos", "campos-obligatorios", "validaciones"].includes(section)
    && request.required.length > 0 && request.required.every(word => keywords(line).includes(word));
}

export function assessDocumentaryQuestion(question, evidence) {
  if (!question) return null;
  const fragments = evidence ? [evidence.best, ...evidence.related].filter(part => !hasInstructionInjection(part.content)) : [];
  if (question.operands) {
    const matches = question.operands.map(({ subject }) => fragments.filter(fragment => topical(subject, fragment)));
    const pair = matches[0].flatMap(first => matches[1].filter(second => second.id !== first.id).map(second => [first, second]))[0];
    if (pair && pair.some(part => part.id === evidence.best.id)) {
      return { comparison: pair.find(part => part.id !== evidence.best.id) };
    }
    const excerpt = pair ?? [...new Map(matches.flat().map(part => [part.id, part])).values()];
    const missing = question.operands.filter((_, index) => !matches[index].length).map(operand => operand.label);
    return { excerpts: excerpt.slice(0, 1), notice: missing.length
      ? `No encontré evidencia suficiente sobre ${missing.join(" y ")} para completar la comparación.`
      : "No encontré evidencia que distinga ambos elementos para completar la comparación.", partial: false };
  }

  const excerpts = [], missing = [];
  for (const request of question.requests) {
    const supporting = topical(request.subject, evidence?.best ?? {}) && evidence?.sections.flatMap(part =>
      plainText(part.content).split(/(?<=[.!?])\s+|\n+/).filter(line => !hasInstructionInjection(line)
        && (request.kind === "requisito" || topical(request.subject, { content: line }))
        && supports(request, line, part.section, question.year)).map(content => ({ ...evidence.best, section: part.section, content })))[0];
    if (supporting) excerpts.push(supporting);
    else missing.push(request.kind);
  }
  const procedure = question.procedure;
  const partial = Boolean(procedure && evidence && topical(procedure.subject, evidence.best)
    && procedure.root.length >= 3 && evidence.sections.some(section => section.section === "procedimiento"
      && !hasInstructionInjection(section.content)
      && normalize(section.content).split(" ").some(word => operationRoot(word) === procedure.root)));
  return { excerpts, notice: missing.length ? `No encontré evidencia suficiente para confirmar ${missing.join(" y ")}.` : "", partial };
}
