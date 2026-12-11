import assert from "node:assert/strict";
import test from "node:test";
import { agents } from "../../backend/src/application/assistant/agents/AgentOrchestrator.js";
import { prepareInstitutional } from "../../backend/src/application/assistant/agents/institutionalTools.js";
import { WorkflowEngine, orderedSteps, reviewCampaign, workflowManifests, workflowStatus } from "../../backend/src/application/assistant/agents/workflows.js";

test("los flujos validan herramientas, dependencias no circulares y límite de pasos", () => {
  const [campaign, announcement] = workflowManifests;
  assert.deepEqual(orderedSteps(campaign, agents).map(step => step.id), ["evento", "banner", "certificado", "comunicado", "revision"]);
  assert.deepEqual(orderedSteps(announcement, agents).map(step => step.id), ["evento", "comunicado"]);
  const invalid = step => ({ ...campaign, steps: [{ ...campaign.steps[0], ...step }] });
  for (const example of [{ after: ["evento"] }, { after: ["otro"] }, { agent: "graduate" }, { tool: "certificate.issue" }]) {
    assert.throws(() => orderedSteps(invalid(example), agents), /no autorizada|cíclica/);
  }
  assert.throws(() => orderedSteps({ ...campaign, steps: [...campaign.steps, campaign.steps[0]] }, agents), /Límite/);
});

test("las transiciones diferencian cancelación, fallos parciales y espera de información", () => {
  const state = (states, extra = {}) => workflowStatus({ phase: "preparado", failed_steps: [], missing: 0,
    operations: states.map(item => ({ state: item })), ...extra });
  assert.equal(state([], { phase: "preparando" }), "pendiente");
  assert.equal(state(["pending"], { phase: "preparando" }), "preparando");
  assert.equal(state([], { missing: 2 }), "esperando_informacion");
  assert.equal(state(["pending", "completed"]), "esperando_confirmacion");
  assert.equal(state(["executing", "pending"]), "ejecutando");
  assert.equal(state(["completed", "completed"]), "completado");
  assert.equal(state(["completed", "failed"]), "parcialmente_completado");
  assert.equal(state(["completed", "cancelled"]), "parcialmente_completado");
  assert.equal(state(["cancelled", "cancelled"]), "cancelado");
  assert.equal(state(["cancelled"], { closed: true, failed_steps: ["revision"] }), "cancelado");
  assert.equal(state(["completed", "cancelled"], { closed: true, failed_steps: ["revision"] }), "parcialmente_completado");
  assert.equal(state(["expired"], { failed_steps: ["revision"] }), "fallido");
});

test("un fallo al preparar un activo bloquea la revisión dependiente y permite preparar los otros", async () => {
  const session = { scope: "admin", principal: { id: "admin-fixture", role: "admin", active: true }, binding: "fixture",
    isCurrent: () => true };
  let row;
  const calls = [];
  const store = {
    startWorkflow(id, context, manifest) { assert.equal(context, session); row = { id, manifest, operations: [] }; },
    finishWorkflow(_id, missing, failed_steps, phase) { Object.assign(row, { missing, failed_steps, phase }); },
    workflows({ id, actor, binding }) { assert.deepEqual([id, actor, binding], [row.id, session.principal.id, session.binding]); return [row]; },
  };
  const workflow = new WorkflowEngine({ store, agents, propose(tool, input, context, agent) {
    assert.equal(context.workflow, row.id);
    assert.equal(context.principal, session.principal);
    calls.push({ tool, input, agent });
    if (tool === "banner.create_draft") throw new Error("Fallo sintético");
    if (tool === "institutional.prepare_event") return { result: { fields: input, missing: ["Fecha"] } };
    row.operations.push({ tool, state: "pending" });
    return { result: {}, confirmation: { id: tool } };
  } });
  await assert.rejects(workflow.prepare("campana-taller", "Taller", { ...session, scope: "graduados" }), { statusCode: 403 });
  const preview = await workflow.prepare("campana-taller", "Taller", session);
  assert.equal(preview.status, "esperando_confirmacion");
  assert.deepEqual(preview.failed_steps, ["banner", "revision"]);
  assert.deepEqual(preview.steps.map(step => step.id), ["evento", "certificado", "comunicado"]);
  assert.deepEqual(preview.missingFields, ["Fecha"]);
  assert.equal(calls.filter(call => call.tool === "banner.create_draft").length, 1);
  assert(calls.every(call => call.input.topic === "Taller"));
});

test("las propuestas conservan los campos faltantes y Review detecta temas incoherentes", () => {
  const id = "15176479-f0da-4dcb-a2d4-229a1bd4fa1e";
  const proposal = prepareInstitutional({ topic: "Desarrollo web", purpose: "Inscripción" }, "event", id);
  assert.equal(proposal.fields.date, undefined);
  assert.equal(proposal.fields.registration, undefined);
  assert(proposal.missing.includes("Fecha") && !proposal.missing.includes("Propósito"));
  assert.equal(reviewCampaign({ topic: "desarrollo web", titles: ["Anuncio · Desarrollo web"], missing: proposal.missing }).consistent, true);
  assert.equal(reviewCampaign({ topic: "desarrollo web", titles: ["Anuncio · Artes"], missing: [] }).consistent, false);
  assert.throws(() => prepareInstitutional({ topic: "Taller", message: "contacto privado persona@ejemplo.com" }, "event", id), /datos personales/);
});
