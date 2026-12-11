import assert from "node:assert/strict";
import test from "node:test";
import { BannerConversation } from "../../backend/src/application/assistant/agents/BannerConversation.js";
import { makeVisualFixture } from "../../backend/src/application/assistant/agents/visualTools.js";

const session = binding => ({ binding, principal: { id: "admin-fixture", role: "admin", active: true },
  scope: "admin", isCurrent: () => true, authorizeActor: async () => true });
const image = makeVisualFixture().buffer;

test("el banner solicita solo lo pendiente y prepara la imagen de la misma sesión", async () => {
  const calls = [];
  const drafts = new BannerConversation();
  drafts.connect({ async propose(tool, args, context) {
    calls.push({ tool, args, context });
    return { confirmation: { id: "confirm-1" } };
  } }, { async settle() { return { status: "cancelled" }; } });
  const owner = session("uno");
  const started = await drafts.turn("Crea un banner. Título: Taller sintético", {}, owner);
  assert.deepEqual(started.banner.missing, ["imagen", "descripción"]);
  const { id } = started.banner;
  assert.throws(() => drafts.attach(id, Buffer.from("no es una imagen"), owner), /Imagen inválida/);
  assert.throws(() => drafts.attach(id, image, session("dos")), /no está disponible/);
  const attached = drafts.attach(id, image, owner);
  assert.deepEqual(drafts.image(id, attached.image, owner).buffer, image);
  assert.throws(() => drafts.image(id, attached.image, session("dos")), /no está disponible/);
  const missing = await drafts.turn("Revisar banner", { id }, owner);
  assert.deepEqual(missing.banner.missing, ["descripción"]);
  const ready = await drafts.turn("Descripción: Encuentro de prueba.", { id }, owner);
  assert.equal(ready.accion.confirmation.id, "confirm-1");
  assert.equal(calls[0].tool, "banner.create_draft");
  assert.equal(calls[0].context.attachedBanner.description, "Encuentro de prueba.");
  assert.equal(calls[0].context.attachedBanner.topic, "Taller sintético");
  assert(!JSON.stringify(calls[0].context.attachedBanner).includes(image.toString("base64")));
  await drafts.turn("Cancelar banner", { id, cancel: true }, owner);
  assert.throws(() => drafts.image(id, attached.image, owner), /no está disponible/);
});

test("una corrección invalida la confirmación anterior y una sesión revocada no usa el borrador", async () => {
  const decisions = [];
  let count = 0;
  const drafts = new BannerConversation();
  drafts.connect({ async propose() { return { confirmation: { id: "confirm-" + ++count } }; } },
    { async settle(id, decision) { decisions.push([id, decision]); return { status: "cancelled" }; } });
  let current = true;
  const owner = { ...session("uno"), isCurrent: () => current, authorizeActor: async () => current };
  const { banner: { id } } = await drafts.turn("Quiero crear un banner", {}, owner);
  drafts.attach(id, image, owner);
  const first = await drafts.turn("Revisar banner", { id, title: "Campaña inicial", description: "Ensayo sintético" }, owner);
  const second = await drafts.turn("Título: Campaña corregida", { id }, owner);
  assert.deepEqual(decisions, [["confirm-1", "cancel"]]);
  assert.equal(second.banner.title, "Campaña corregida");
  assert.notEqual(first.accion.confirmation.id, second.accion.confirmation.id);
  current = false;
  await assert.rejects(drafts.turn("Descripción: No autorizada", { id }, owner), { statusCode: 403 });
  await assert.rejects(drafts.turn("Crea un banner", {}, { ...session("dos"), scope: "graduados" }), { statusCode: 403 });
});
