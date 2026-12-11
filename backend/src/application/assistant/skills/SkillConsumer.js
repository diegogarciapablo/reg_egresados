import { z } from "zod";
import { AgentOrchestrator } from "../agents/AgentOrchestrator.js";
import { key } from "../catalogSchemas.js";
import { contextSize } from "../llm/providerWire.js";
import { containsSensitiveValue, plainText } from "../text.js";
import { blocked, missing } from "./strategyTypes.js";
import { foundations } from "./foundations.js";
import { planning } from "./planning.js";
import { institutional } from "./institutional.js";
import { localData } from "./localData.js";
import { localDocuments } from "./localDocuments.js";
import { localReview } from "./localReview.js";
import { documentAnalysis } from "./documentAnalysis.js";
import { seriesAnalysis } from "./seriesAnalysis.js";
import { productivity } from "./productivity.js";
import { contentSafety } from "./contentSafety.js";
import { describeArtifact } from "./ArtifactStore.js";

const localStrategies = Object.fromEntries(Object.entries({ ...localData, ...localDocuments, ...localReview,
  ...documentAnalysis, ...seriesAnalysis, ...productivity, ...contentSafety })
  .map(([id, strategy]) => ["admin." + id, strategy]));
const strategies = Object.freeze({ ...foundations, ...planning, ...institutional, ...localStrategies });
const contractSchema = z.strictObject({
  strategy: key,
  limit: z.number().int().min(1).max(60),
  resource: z.string().min(1).max(120).optional(),
});
const outcomeSchema = z.strictObject({
  status: z.enum(["ok", "needs_input", "blocked"]),
  text: z.string().trim().min(1).max(1800),
  data: z.json(),
});
const serialized = value => Buffer.byteLength(JSON.stringify(value), "utf8");
export const skillContextLimit = 24576;

export function inputIssues(issues) {
  return [...new Set(issues.flatMap(issue => {
    if (issue.code === "invalid_union" && !issue.path.length) return issue.errors.flatMap(inputIssues);
    if (issue.code === "unrecognized_keys" && !issue.path.length) return issue.keys;
    return [issue.path.length ? issue.path.map(String).join(".") : "entrada"];
  }))].slice(0, 12);
}

function readContract(document, id) {
  const sections = [...document.matchAll(/^## Contrato operativo\s*\n```json\s*\n([\s\S]+?)\n```\s*$/gm)];
  if (sections.length !== 1) throw new Error("Contrato de Skill inválido.");
  const contract = contractSchema.parse(JSON.parse(sections[0][1]));
  if (contract.strategy !== id) throw new Error("Estrategia fuera de registro.");
  return contract;
}

export class SkillConsumer {
  constructor({ log = () => {}, measure, documentFonts, strategyRegistry = strategies } = {}) {
    Object.assign(this, { log, measure, documentFonts });
    this.strategies = Object.freeze({ __proto__: null, ...strategyRegistry });
  }

  selected(scope, candidates, rejected) {
    this.log({ event: "assistant_skill_trial_selection", scope, skills: candidates.map(candidate => candidate.id), rejected });
  }

  inputSchema(candidate) {
    return this.strategies[candidate.id]?.input;
  }

  async run(candidate, { catalog, intent, query, input, evidence, programSource, orchestrator, actionContext, signal,
    saveArtifact, publication, contextLimit = skillContextLimit, onContext }) {
    const started = performance.now();
    const metrics = { instructionsBytes: 0, resourceBytes: 0, evidenceBytes: 0, toolBytes: 0, inputBytes: serialized(input) };
    const budgetData = [];
    const inputContext = () => [{ role: "user", content: JSON.stringify({
      query, input, topic: intent.continuation ? intent.phrase : undefined, data: budgetData,
    }) }];
    const authorizedTools = new Set();
    const audit = { id: candidate.id, version: candidate.version, event: "assistant_skill_trial" };
    const strategy = this.strategies[candidate.id];
    let failure = null;
    let output;
    const checkContext = () => {
      const size = contextSize(inputContext());
      if (size.securityInputBudget > contextLimit) throw new Error("Presupuesto local de Skill excedido.");
      onContext?.(size);
    };
    const account = (kind, value, bytes = serialized(value)) => {
      metrics[kind] += bytes;
      budgetData.push(value);
      checkContext();
    };
    const verifiedEvidence = async ids => {
      const value = await evidence(ids);
      account("evidenceBytes", value);
      return value;
    };
    try {
      signal.throwIfAborted();
      if (!strategy) throw new Error("Consumidor de Skill indisponible.");
      const validated = strategy.input.safeParse(input);
      if (!validated.success) {
        failure = "entrada";
        output = missing("Faltan datos válidos. Revisa los campos indicados.",
          [...new Set(validated.error.issues.map(issue => String(issue.path[0] ?? "entrada")))]);
      } else {
        if (onContext) checkContext();
        const document = await catalog.skills.instructionsFor(candidate, true, publication);
        account("instructionsBytes", document, Buffer.byteLength(document));
        const contract = readContract(document, candidate.id);
        if (Boolean(strategy.resource) !== Boolean(contract.resource)) throw new Error("Dependencia de Skill incompleta.");
        const resourceText = contract.resource ? await catalog.skills.resourceFor(candidate, contract.resource, true, publication) : null;
        if (resourceText) account("resourceBytes", resourceText, Buffer.byteLength(resourceText));
        const resource = resourceText ? strategy.resource.parse(JSON.parse(resourceText)) : null;
        const access = () => {
          if (!(orchestrator instanceof AgentOrchestrator) || !actionContext?.isCurrent?.()) return null;
          return orchestrator.describeSkillAccess(actionContext);
        };
        const read = async (tool, agent) => {
          const definition = strategy.readers?.[tool];
          const manifest = catalog.skills.metadata(candidate.id);
          if (!definition || definition !== agent || !manifest.agents.includes(agent)
              || !manifest.requiredTools.includes(tool)
              || !(orchestrator instanceof AgentOrchestrator) || !actionContext?.isCurrent?.()) {
            throw new Error("Lectura de Skill sin autorización.");
          }
          const value = await orchestrator.readForSkill(tool, actionContext, agent);
          authorizedTools.add(tool);
          account("toolBytes", value);
          return value;
        };
        const programs = async slugs => {
          if (candidate.id !== "publico.comparar-posgrados" || !programSource) return [];
          const value = await programSource(slugs);
          account("evidenceBytes", value);
          return value;
        };
        const { artifact, ...result } = await strategy.run({ input: validated.data, query, intent, evidence: verifiedEvidence,
          access, read, resource, contract, programs, documentFonts: this.documentFonts });
        output = outcomeSchema.parse(result);
        signal.throwIfAborted();
        if (serialized(output) > 10000 || containsSensitiveValue(JSON.stringify(output))) {
          throw new Error("Salida de Skill fuera de perfil.");
        }
        output.text = plainText(output.text);
        if (!output.text) throw new Error("Salida de Skill vacía.");
        if (artifact) {
          const description = describeArtifact(artifact.extension, artifact.buffer);
          if (!description) throw new Error("Formato de archivo inválido.");
          const saved = await saveArtifact?.(artifact, description, candidate.id, publication);
          output = saved ? { ...output, data: saved } : blocked("El archivo excede la cuota o la sesión de descarga no está disponible.");
        }
      }
    } catch {
      failure = "dependencia_integridad_o_presupuesto";
      output = blocked("La habilidad no pudo completar la evaluación con los datos autorizados.");
    }
    const context = contextSize(inputContext());
    const partial = contextSize([{ role: "user", content: JSON.stringify({ query, skill: candidate.id, version: candidate.version }) }]);
    const measurement = { ...metrics, ...context, localByteLimit: contextLimit,
      partialContextBytes: partial.contextBytes,
      consumerMs: Number((performance.now() - started).toFixed(3)) };
    this.measure?.(candidate.id, measurement);
    const publicMeasurement = strategy?.privateMetrics ? {} : measurement;
    this.log({ ...audit, status: output.status, failure, toolIds: [...authorizedTools], ...publicMeasurement });
    return { ...output, skill: candidate.id, measurement: publicMeasurement };
  }
}
