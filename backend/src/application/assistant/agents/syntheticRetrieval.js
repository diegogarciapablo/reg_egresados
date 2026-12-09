import { keywords } from "../text.js";
import { syntheticRerank } from "./providers.js";

export function evidenceForScope(evidence, scope, catalog) {
  const seen = new Set();
  return evidence.filter(item => {
    const guide = catalog.get(item.id);
    const fingerprint = JSON.stringify([item.id, item.section, item.content]);
    if (!guide || guide.scope !== scope || guide.state !== "aprobada" || seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

export function compareSyntheticRanking(rank = items => items) {
  const terms = keywords(syntheticRerank.prompt);
  const candidates = syntheticRerank.documents.map((content, index) => {
    const words = new Set(keywords(content));
    return { id: "sintetico-" + index, section: "inscripcion", content, index,
      score: terms.filter(term => words.has(term)).length };
  }).sort((a, b) => b.score - a.score);
  const catalog = new Map(candidates.map(item => [item.id, { scope: "publico", state: "aprobada" }]));
  const authorized = evidenceForScope(candidates, "publico", catalog);
  const rankedIndices = rank(authorized.map(item => ({ ...item }))).map(item => item.index);
  const ids = new Set(rankedIndices);
  const reranked = [...ids].flatMap(index => authorized.filter(item => item.index === index));
  for (const candidate of authorized) if (!ids.has(candidate.index)) reranked.push(candidate);
  return { lexical: authorized.map(({ id }) => id), reranked: reranked.map(({ id }) => id) };
}
