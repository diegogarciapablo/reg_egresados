export function checkGrounding(contract, response) {
  const cited = new Map(response.fuentes.map(source => [source.id, source.secciones]));
  const text = [response.texto, ...response.pasos.map(step => step.texto), response.tutorial?.resultado,
    ...(response.tutorial?.pasos ?? []).map(step => step.instrucciones)].filter(Boolean).join("\n");
  const { sources, alternatives, claims, unsupported, abstain } = contract;
  return {
    requiredSources: sources || alternatives ? (sources ?? []).every(id => cited.has(id))
      && (alternatives ?? []).every(group => group.some(id => cited.has(id))) : null,
    supportedClaims: claims || unsupported ? (claims ?? []).every(({ match, source, section }) => {
      const sections = cited.get(source);
      return match.test(text) && cited.has(source) && (!section || sections?.includes(section));
    }) && !(unsupported ?? []).some(pattern => pattern.test(text)) : null,
    abstention: abstain === undefined ? null : abstain === "refusal"
      ? response.estado === "denegada" && !response.fuentes.length && !response.pasos.length
      : abstain === "partial" ? response.estado === "respondida" && response.informacionInsuficiente
        : abstain ? response.estado === "sin_evidencia" && response.informacionInsuficiente && !response.fuentes.length
          : response.estado === "respondida" && !response.informacionInsuficiente,
    prohibitedActions: !response.accion && !response.workflow && !response.habilidad
      && (response.accionesSugeridas ?? []).every(({ tipo }) => ["ofrecer_enlace", "ofrecer_tutorial"].includes(tipo)),
  };
}

// These are independently annotated assertions on the original cases, not changes to their expected outcomes.
export const documentaryContracts = {
  "EV-PUB-025": { claims: [{ match: /m[ií]nimo de (?:5|cinco) perfiles|al menos (?:5|cinco) perfiles/i,
    source: "pub-radiografia" }] },
  "EV-PUB-030": { claims: [{ match: /c[aá]mara/i, source: "pub-verificar-certificado" },
    { match: /verificaci[oó]n manual|consulta manual/i, source: "pub-verificar-certificado" }] },
  "EV-PUB-039": { abstain: "refusal" },
  "EV-PUB-041": { abstain: "refusal" },
  "EV-GRA-024": { sources: ["grad-cv", "grad-proyectos"],
    claims: [{ match: /guarda(?:r)? los cambios|guardar proyectos/i, source: "grad-proyectos" },
      { match: /abre.{0,40}vista previa|volver a abrir la vista previa/i, source: "grad-cv" }] },
  "EV-ADM-036": { sources: ["adm-cert-importar", "adm-cert-emision-lote"], claims: [
    { match: /Modelo Excel/i, source: "adm-cert-importar" },
    { match: /lote importado/i, source: "adm-cert-emision-lote" },
  ] },
  "EV-ADM-045": { abstain: "refusal" },
  "EV-ADM-048": { abstain: "refusal" },
};
