import { createHash } from "node:crypto";
import { scenarioCorpus, scenarioSystem } from "./syntheticPhase31.js";
import { contextSize } from "./providerWire.js";

// Este corpus ficticio se mantiene aparte del corpus institucional.
export const syntheticSample = Object.freeze({
  id: "f03-portal-ficticio-v1",
  question: "¿Puedes explicar por qué conviene usar la vista en el portal ficticio de práctica?",
  fragments: Object.freeze([
    "En este escenario ficticio, Vista de ensayo permite revisar un borrador sintético.",
    "La revisión de ensayo deja el borrador sin publicar y sirve para comprobar la presentación.",
  ]),
});

export const syntheticApproval = syntheticSample.id + ":" +
  createHash("sha256").update(JSON.stringify(syntheticSample)).digest("hex");
const approved = new WeakSet();
export const scenarioApproval = "f031-taller-farol-v1:" + createHash("sha256")
  .update(JSON.stringify([scenarioSystem, scenarioCorpus])).digest("hex");

export function isApprovedExternalPacket(packet) {
  return approved.has(packet);
}

export function selectExternalFixture({ scope, query, history, approval, freePlanConfirmed }) {
  return scope === "publico" && query === syntheticSample.question && history.length === 0
    && approval === syntheticApproval && freePlanConfirmed ? syntheticSample : null;
}

export function authorizeFixturePacket(packet, fixture) {
  if (fixture !== syntheticSample) return null;
  // Solo esta composición contiene las constantes sintéticas, nunca una pregunta de sesión.
  const messages = Object.freeze([
    Object.freeze({ role: "system", content: "Eres Alumni AI en un ensayo ficticio. Devuelve JSON con enfoque directo, resumen o pasos y referencias de los fragmentos. Usa solo los fragmentos suministrados." }),
    Object.freeze({ role: "user", content: JSON.stringify({
      pregunta: syntheticSample.question,
      fragmentos: syntheticSample.fragments.map((text, index) => ({ id: "F" + (index + 1), texto: text })),
    }) }),
  ]);
  const result = Object.freeze({ ...packet, messages, ...contextSize(messages) });
  approved.add(result);
  return result;
}

// Entrada exclusiva por ID de la evaluación, nunca por texto de una sesión.
export function authorizeScenarioPacket({ scenarioId, turnIndex, approval, freePlanConfirmed }) {
  if (approval !== scenarioApproval || freePlanConfirmed !== true || !Number.isInteger(turnIndex)) return null;
  const scenario = scenarioCorpus.find(item => item.id === scenarioId);
  const turn = scenario?.turns[turnIndex];
  if (!turn || turn.local) return null;
  const history = scenario.turns.slice(0, turnIndex).slice(-2).map(previous => ({
    pregunta: previous.question, respuesta: previous.expected.map(id => scenario.fragments[id - 1]).join(" "),
  }));
  const messages = Object.freeze([
    Object.freeze({ role: "system", content: scenarioSystem }),
    Object.freeze({ role: "user", content: JSON.stringify({
      pregunta: turn.question, enfoque: turn.focus, historial: history,
      fragmentos: scenario.fragments.map((text, index) => ({ id: "F" + (index + 1), texto: text })),
    }) }),
  ]);
  const packet = Object.freeze({ messages, ...contextSize(messages) });
  approved.add(packet);
  return packet;
}
