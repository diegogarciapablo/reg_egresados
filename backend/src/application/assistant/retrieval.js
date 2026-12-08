import { assistantPhrase } from "./intentRouter.js";
import { keywords } from "./text.js";

export class SkillSelector {
  select(registry, intent, evaluation, preferences = {}) {
    const matches = registry.candidates(intent, evaluation).filter(skill =>
      !skill.estrategias?.includes("progreso-verificable") || Number.isInteger(intent.finishedStep));
    return matches.map(skill => {
      const examples = skill.ejemplos.map(example => assistantPhrase(example.pregunta));
      const guideHits = intent.guides.filter(id => skill.guias.includes(id));
      const moduleMatch = intent.modules.some(id => skill.modulos.includes(id));
      const exactExample = examples.includes(intent.phrase);
      const tailored = Number(Boolean(intent.continuation && skill.estrategias?.includes("continuidad")))
        + Number(preferences.nivel === "principiante" && Boolean(skill.estrategias?.includes("pasos-progresivos")))
        + Number(preferences.dispositivo === "movil" && Boolean(skill.estrategias?.includes("orientacion-movil")));
      const score = (exactExample ? 12 : 0) + guideHits.length * 5 + (moduleMatch ? 3 : 0)
        + (skill.intenciones.includes(intent.intent) ? 2 : 0) + tailored * 3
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
  if (/\b(?:datos pide|que campos|obligatorios)\b/.test(intent.phrase)) return "campos-obligatorios";
  if (/\b(?:requisitos|que necesito antes|que necesito para|que debo preparar)\b/.test(intent.phrase)) return "requisitos-previos";
  if (/\b(?:cuantos|estados|cuanta|maximo|minimo|limite|permite|valid\w*|formatos)\b/.test(intent.phrase)) {
    return "validaciones";
  }
  return "procedimiento";
}

export class KnowledgeRetriever {
  constructor(repositories) {
    this.repositories = repositories;
  }

  async retrieve(scope, intent, skills, catalog, evaluation, signal) {
    const repository = this.repositories.get(scope);
    if (!repository) return null;
    const priorities = [...new Set([...intent.guides, ...skills.flatMap(skill => skill.guias)])];
    const desired = wantedSection(intent);
    const fragments = await repository.search({
      terms: intent.terms,
      phrase: intent.phrase,
      modules: intent.modules,
      preferredGuides: priorities,
      section: desired,
      limit: 24,
    });
    signal.throwIfAborted();
    const questionWords = new Set(keywords(intent.phrase));
    const documents = new Map();
    for (const fragment of fragments) {
      const entry = catalog.guides.get(fragment.id);
      if (!entry || entry.destino !== fragment.destination ||
          !catalog.navigation.get(fragment.destination) ||
          !(entry.estado === "aprobada" || (evaluation && entry.estado === "pendiente_aprobacion")) ||
          entry.version !== fragment.version) continue;

      const words = new Set(keywords(fragment.title + " " + fragment.heading + " " + fragment.content));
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
    if (!sections.length) return null;
    const related = intent.compound ? others.filter(item => item.module !== best.module && item.hits >= 1)
      .slice(0, 2).flatMap(item => {
        const excerpt = fragments.find(fragment => fragment.id === item.id && fragment.hash === item.hash
          && fragment.section === "descripcion");
        return excerpt ? [excerpt] : [];
      }) : [];
    return { best, sections, desired, related };
  }
}
