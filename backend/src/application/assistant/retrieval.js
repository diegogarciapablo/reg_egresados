import { hasInstructionInjection, keywords, normalize, plainText } from "./text.js";
import { alumniSkillAllowed } from "./alumniDomain.js";
import { documentaryKeywords } from "./documentGrounding.js";

export class SkillSelector {
  constructor(skillAllowed = alumniSkillAllowed) {
    this.skillAllowed = skillAllowed;
  }

  selectTrial(registry, intent, module, permitted) {
    const matches = registry.trialCandidates(intent, module, permitted);
    return matches.flatMap(({ candidate, matches: occurrences }) => {
      // Una coincidencia más específica cubre solo las palabras compartidas de esta solicitud.
      const distinct = occurrences.filter(({ start, end }) => !matches.some(other => other.candidate !== candidate
        && other.matches.some(span => span.start <= start && span.end >= end && (span.start < start || span.end > end))));
      return distinct.length ? [{ candidate, specificity: Math.max(...distinct.map(span => span.end - span.start)) }] : [];
    })
      .sort((a, b) => b.specificity - a.specificity || a.candidate.id.localeCompare(b.candidate.id))
      .slice(0, 3).map(item => item.candidate);
  }

  select(registry, intent, evaluation, preferences = {}) {
    const matches = registry.candidates(intent, evaluation).filter(skill =>
      (!skill.estrategias?.includes("progreso-verificable") || Number.isInteger(intent.finishedStep))
      && this.skillAllowed(skill, intent));
    return matches.map(skill => {
      const guideHits = intent.guides.filter(id => skill.guias.includes(id));
      const moduleMatch = intent.modules.some(id => skill.modulos.includes(id));
      const exactExample = skill.examples.includes(intent.phrase);
      const tailored = Number(Boolean(intent.continuation && skill.estrategias?.includes("continuidad")))
        + Number(preferences.nivel === "principiante" && Boolean(skill.estrategias?.includes("pasos-progresivos")))
        + Number(preferences.dispositivo === "movil" && Boolean(skill.estrategias?.includes("orientacion-movil")));
      const score = (exactExample ? 12 : 0) + guideHits.length * 5 + (moduleMatch ? 3 : 0)
        + (skill.intenciones.includes(intent.intent) ? 2 : 0) + tailored * 3
        + (skill.format === "agent-skills" ? 6 : 0)
        + (skill.estrategias?.includes("progreso-verificable") ? 8 : 0);
      return { skill, score, relevant: exactExample || guideHits.length > 0 || moduleMatch };
    }).filter(item => item.relevant && item.score >= 3)
      .sort((a, b) => b.score - a.score || a.skill.id.localeCompare(b.skill.id))
      .slice(0, 4).map(item => item.skill);
  }
}

function wantedSection(intent) {
  if (intent.simplification) return "descripcion";
  if (intent.intent === "tecnica") return "errores-frecuentes-y-solucion";
  if (intent.needsFields || /\b(?:datos pide|que campos|obligatorios)\b/.test(intent.phrase)) return "campos-obligatorios";
  if (/\b(?:requisitos|que necesito antes|que necesito para|que debo preparar)\b/.test(intent.phrase)) return "requisitos-previos";
  if (/\b(?:cuantos|estados|cuanta|maximo|minimo|limite|permite|valid\w*|formatos)\b/.test(intent.phrase)) {
    return "validaciones";
  }
  return "procedimiento";
}

function sameGuide(left, right) {
  return left.id === right.id && left.hash === right.hash && left.version === right.version
    && left.destination === right.destination && left.module === right.module;
}

async function readLinkedStep(repository, document, request, signal) {
  if (!document || !request) return null;
  const sections = await repository.sections(document.id, document.hash);
  signal.throwIfAborted();
  if (!sections.every(section => sameGuide(section, document))) return null;
  for (const section of sections) {
    if (section.section !== "procedimiento" || hasInstructionInjection(section.content)) continue;
    const lines = [...section.content.matchAll(/^\s*\d+\.\s+(.+)$/gm)];
    const step = lines.find(([, content]) => (` ${normalize(content)} `).includes(` ${request.label} `));
    if (step) return { ...document, section: section.section, content: plainText(step[1]), position: request.position };
  }
  return null;
}

export class KnowledgeRetriever {
  constructor(repositories) {
    this.repositories = repositories;
  }

  async approved(scope, catalog, ids, signal) {
    const repository = this.repositories.get(scope);
    const verified = [];
    if (!repository) return verified;
    for (const id of new Set(ids)) {
      const entry = catalog.guides.get(id);
      if (entry?.estado !== "aprobada" || !catalog.navigation.get(entry.destino)) continue;
      const sections = await repository.approvedGuide(id, entry.version);
      signal.throwIfAborted();
      const matching = sections.filter(section => section.id === id && section.version === entry.version
        && section.destination === entry.destino);
      if (matching.length) verified.push({ id, version: entry.version, title: matching[0].title, sections: matching });
    }
    return verified;
  }

  async retrieve(scope, intent, skills, catalog, evaluation, signal, allowedGuides) {
    const repository = this.repositories.get(scope);
    if (!repository) return null;
    const priorities = [...new Set([...intent.guides, ...skills.flatMap(skill => skill.guias)])];
    const desired = wantedSection(intent);
    const evidenceWords = intent.documentComparison ? documentaryKeywords : keywords;
    const fragments = await repository.search({
      terms: intent.documentComparison ? [...new Set([...intent.terms, ...evidenceWords(intent.phrase)])] : intent.terms,
      phrase: intent.phrase,
      modules: intent.modules,
      preferredGuides: priorities,
      section: desired,
      limit: 24,
    });
    signal.throwIfAborted();
    const questionWords = new Set(evidenceWords(intent.phrase));
    const documents = new Map();
    for (const fragment of fragments) {
      const entry = catalog.guides.get(fragment.id);
      if (!entry || (allowedGuides && !allowedGuides.has(fragment.id)) || entry.destino !== fragment.destination ||
          entry.modulo !== fragment.module || typeof fragment.hash !== "string" || !fragment.hash ||
          !catalog.navigation.get(fragment.destination) ||
          !(entry.estado === "aprobada" || (evaluation && entry.estado === "pendiente_aprobacion")) ||
          entry.version !== fragment.version) continue;

      const words = new Set(evidenceWords(fragment.title + " " + fragment.heading + " " + fragment.content));
      const hits = [...questionWords].filter(word => words.has(word)).length;
      const hint = intent.guides.indexOf(fragment.id);
      const primary = hint === 0;
      const fallback = hint === 1;
      const rank = Number(fragment.score) + (primary ? .65 : fallback ? .17 : 0) + Math.min(hits, 4) * .07;
      const prior = documents.get(fragment.id);
      if (!prior || rank > prior.rank) documents.set(fragment.id, { ...fragment, rank, hits, primary });
    }
    const [best, ...others] = [...documents.values()].sort((a, b) => b.rank - a.rank);
    if (!best || (!best.primary && best.hits === 0 && !intent.guides.length)) return null;
    if (!intent.guides.length && best.hits < 2 && best.rank < .65) return null;
    const sections = await repository.sections(best.id, best.hash);
    signal.throwIfAborted();
    if (!sections.length || !sections.every(section => sameGuide(section, best))) return null;
    const related = intent.compound ? others.filter(item => (intent.documentComparison || item.module !== best.module) && item.hits >= 1)
      .slice(0, 2).flatMap(item => {
        const excerpt = fragments.find(fragment => sameGuide(fragment, item) && fragment.section === "descripcion");
        return excerpt ? [excerpt] : [];
      }) : [];
    const step = intent.linkedStep;
    const linkedStep = step && step.guide !== best.id ? await readLinkedStep(repository, documents.get(step.guide), step, signal) : null;
    return { best, sections: sections.map(({ section, heading, content, ordinal }) => ({ section, heading, content, ordinal })),
      desired, related, ...(linkedStep ? { linkedStep } : {}) };
  }
}
