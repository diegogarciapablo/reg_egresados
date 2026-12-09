import assert from "node:assert/strict";
import { FreeBudgetMode, SimulatedGeminiAdapter, syntheticCases } from "../../backend/src/application/assistant/agents/providers.js";

const budget = new FreeBudgetMode({});
const adapter = new SimulatedGeminiAdapter();
const results = [];
for (const [id, fixture] of Object.entries(syntheticCases)) {
  const result = await budget.classify({ adapter, fixtureId: id });
  assert.equal(result.provider, "simulado");
  assert.equal(result.value.specialist, fixture.expected);
  results.push({ id, expected: fixture.expected, actual: result.value.specialist });
}
console.log(JSON.stringify({ results, externalRequests: 0, externalTokens: 0 }, null, 2));
