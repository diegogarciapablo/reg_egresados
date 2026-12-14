import { strFromU8, unzipSync } from "fflate";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { key, scopeSchema } from "../catalogSchemas.js";
import { cleanEditorial, studioError } from "../studioRules.js";
import { publicationCases } from "./publicationFixtures.js";
import { firstWaveCases, firstWaveSources } from "./publicationFirstWave.js";
import { thirdWaveCases } from "./publicationThirdWave.js";

export const publicationAction = z.enum(["verificar", "enviar", "aprobar", "habilitar", "deshabilitar", "revocar"]);
const reference = z.string().trim().min(10).max(350);
const termsSchema = z.strictObject({ origin: reference, rights: reference,
  license: z.enum(["uso-interno-documentado", "MIT", "Apache-2.0", "BSD-3-Clause"]) });
export const publicationInput = z.strictObject({
  scope: scopeSchema, id: key, action: publicationAction, revision: z.number().int().positive().optional(),
  terms: termsSchema.optional(),
}).superRefine(({ action, revision, terms }, ctx) => {
  if ((action === "verificar") === Boolean(revision) || (action === "enviar") !== Boolean(terms)) {
    ctx.addIssue({ code: "custom", message: "La revisión y la evidencia deben corresponder a la transición." });
  }
});

const fixtures = new Map([...[...publicationCases, ...thirdWaveCases].map(([id, ...fixture]) => ["admin." + id, fixture]),
  ...firstWaveCases.map(([id, ...fixture]) => [id, fixture])]);
const firstWaveIds = new Set(firstWaveCases.map(([id]) => id));
const officeSamples = {
  docx: ["word/document.xml", "Árbol de ensayo"],
  xlsx: ["xl/worksheets/sheet1.xml", "Código"],
  pptx: ["ppt/slides/slide1.xml", "Plan &amp; alcance"],
};
const actionPermission = { verificar: "evaluar", enviar: "editar", aprobar: "aprobar", habilitar: "publicar",
  deshabilitar: "publicar", revocar: "publicar" };
const packageType = "farol_skill_package";

export class SkillPublication {
  constructor({ store, catalogFor, service, build }) {
    Object.assign(this, { store, catalogFor, service, build });
  }

  effective(row) {
    return row?.state === "aprobado_local" && (this.service.portal || (row.reviewer && row.reviewer !== row.author))
      && termsSchema.safeParse(row.payload.terms).success;
  }

  async fingerprints(scope, id) {
    try { return await this.catalogFor(scope).skills.packageFingerprint(id); }
    catch { return null; }
  }

  valid(row, fingerprint, version) {
    return Boolean(fingerprint && row?.payload.fingerprint === fingerprint && row.payload.version === version
      && row.payload.verification?.build === this.build && row.payload.verification.passed === true);
  }

  async active(scope) {
    const rows = await this.store.packageRows(scope);
    return new Map(rows.filter(row => row.active && this.effective(row) && this.valid(row, row.payload.fingerprint,
      this.catalogFor(scope).skills.metadata(row.id)?.version)).map(row => [row.id, row.payload.fingerprint]));
  }

  async allowed(scope, id, publication) {
    const rows = await this.store.packageRows(scope, id);
    const revoked = rows.filter(row => row.state === "retirado");
    if (!publication) {
      if (!revoked.length) return true;
      const fingerprint = await this.fingerprints(scope, id);
      return Boolean(fingerprint && !revoked.some(row => row.payload.fingerprint === fingerprint));
    }
    const active = rows.find(row => row.active && this.effective(row));
    if (!active || active.payload.fingerprint !== publication || revoked.some(row => row.payload.fingerprint === publication)) return false;
    const catalog = this.catalogFor(scope);
    return this.valid(active, await this.fingerprints(scope, id), catalog.skills.metadata(id)?.version);
  }

  async list(scope, actor, permissions) {
    const catalog = this.catalogFor(scope);
    const rows = await this.store.packageRows(scope);
    const newest = new Map();
    for (const row of rows) if (!newest.has(row.id)) newest.set(row.id, row);
    const result = [];
    for (const id of catalog.skills.skills.keys()) {
      const metadata = catalog.skills.metadata(id);
      if (metadata.format !== "agent-skills") continue;
      const row = newest.get(id);
      const fingerprint = row ? await this.fingerprints(scope, id) : null;
      const verified = row && this.valid(row, fingerprint, metadata.version);
      const active = Boolean(verified && row.active && this.effective(row));
      const revoked = row?.state === "retirado";
      const blockers = [];
      if (!fixtures.has(id)) blockers.push("Falta un caso funcional de publicación en el servidor.");
      if (row && !verified) blockers.push("Cambió la huella, la versión o la compilación verificada.");
      if (!row?.payload.terms) blockers.push("Faltan referencias de procedencia y derechos de uso.");
      if (!row || !this.effective(row)) blockers.push("Falta aprobación humana.");
      if (revoked) blockers.push("La revisión fue revocada.");
      const allowed = {
        verificar: fixtures.has(id) && permissions.has("editar") && (!verified || row.state === "borrador") && !active
          && !rows.some(other => other.id === id && other.state === "retirado" && other.payload.fingerprint === fingerprint),
        enviar: verified && row.state === "borrador" && row.author === actor,
        aprobar: verified && row.state === "revision" && (this.service.portal || row.author !== actor),
        habilitar: verified && this.effective(row) && !active,
        deshabilitar: Boolean(row?.active),
        revocar: Boolean(row && !revoked),
      };
      result.push({ ...metadata, scope, active, state: verified || revoked ? row.state : "borrador",
        recordedState: row?.state, revision: row?.revision,
        fingerprint: row?.payload.fingerprint, verification: verified ? row.payload.verification : null,
        terms: row?.payload.terms ?? null, blockers, actions: Object.keys(allowed)
          .filter(action => allowed[action] && permissions.has(actionPermission[action])) });
    }
    return result;
  }

  async verify(scope, id, fingerprint) {
    const fixture = fixtures.get(id);
    if (!fixture || !id.startsWith(scope + ".") || !fingerprint) throw studioError(409, "Falta un caso funcional de publicación.");
    const [query, input, expected, verifyArtifact] = fixture;
    const extension = typeof expected === "string" ? expected : null;
    const principal = scope === "publico" ? null : {
      id: "fixture-publicacion", active: true, role: scope === "admin" ? "admin" : "graduate",
    };
    const sources = firstWaveIds.has(id) ? firstWaveSources(scope, principal) : null;
    let content = false;
    const result = await this.service.evaluateSkills({ scope, principal, query, data: { [id]: input },
      orchestrator: sources?.orchestrator, actionContext: sources?.actionContext, verificationSources: sources,
      publications: new Map([[id, fingerprint]]), saveArtifact: ({ extension: actual, buffer }, description) => {
        if (actual !== extension) return null;
        const [part, value] = officeSamples[extension] ?? [];
        if (verifyArtifact) content = verifyArtifact(buffer);
        else if (part) {
          const xml = unzipSync(buffer, { filter: entry => entry.name === part })[part];
          content = Boolean(xml && strFromU8(xml).includes(value));
        } else content = extension === "pdf" ? buffer.includes("%%EOF") : buffer.toString().includes('"Muestra","-1"');
        return description;
      } });
    const [outcome] = result.results;
    const passed = outcome?.status === "ok" && (extension ? content : typeof expected === "function"
      ? expected(outcome.data) : isDeepStrictEqual(outcome.data, expected));
    if (!passed || result.selected[0] !== id) {
      throw studioError(409, "El caso funcional de publicación no pasó.");
    }
    return { passed: true, build: this.build, case: "sintetico:" + id, checkedAt: new Date().toISOString() };
  }

  async transition(input, actor, permissions, isCurrent) {
    const { scope, id, action, revision, terms } = input;
    if (!permissions.has(actionPermission[action]) || (action === "verificar" && !permissions.has("editar"))) {
      throw studioError(403, "La transición requiere una capacidad editorial específica.");
    }
    const metadata = this.catalogFor(scope).skills.metadata(id);
    if (!metadata?.manageable || id === "admin.aprendizaje") throw studioError(404, "Paquete local no disponible.");
    if (terms) { cleanEditorial(terms.origin); cleanEditorial(terms.rights); }
    const fingerprint = await this.fingerprints(scope, id);
    if (!fingerprint && !["deshabilitar", "revocar"].includes(action)) throw studioError(409, "La huella del paquete cambió.");
    const verification = action === "verificar" ? await this.verify(scope, id, fingerprint) : null;
    return this.store.transaction(async db => {
      if (!isCurrent()) throw studioError(409, "La sesión cambió.");
      const rows = await this.store.packageRows(scope, id, db);
      const latest = rows[0];
      const context = { scope, kind: "skill", id };
      if (!["deshabilitar", "revocar"].includes(action)) {
        if (fingerprint !== await this.fingerprints(scope, id)) throw studioError(409, "La huella del paquete cambió.");
        if (rows.some(row => row.state === "retirado" && row.payload.fingerprint === fingerprint)) {
          throw studioError(409, "La huella está revocada. Prepara una versión nueva.");
        }
      }
      if (action === "verificar") {
        if (latest && this.valid(latest, fingerprint, metadata.version) && latest.state !== "borrador") {
          throw studioError(409, "La versión ya está en el circuito editorial.");
        }
        const stale = rows.find(row => row.active && !this.valid(row, fingerprint, metadata.version));
        if (stale) await this.store.updatePackage(stale, "skill_invalidar", "aprobado_local", false, actor, db);
        const payload = { type: packageType, fingerprint, version: metadata.version, verification };
        return this.store.createVersion({ ...context, payload }, null, actor, db, () => payload, "skill_verificar");
      }
      const row = rows.find(item => item.revision === revision);
      if (!row || (latest !== row && !(row.active && ["deshabilitar", "revocar"].includes(action)))) {
        throw studioError(409, "Actualiza la revisión del paquete.");
      }
      if (!["deshabilitar", "revocar"].includes(action) && !this.valid(row, fingerprint, metadata.version)) {
        throw studioError(409, "La versión requiere una nueva verificación.");
      }
      if (action === "enviar" && row.state === "borrador" && row.author === actor) {
        if (metadata.license && terms.license !== metadata.license) throw studioError(409, "La licencia difiere del manifiesto.");
        const payload = { ...row.payload, terms };
        const submitted = await this.store.createVersion({ ...context, payload }, null, actor, db, () => payload, "skill_evidencia");
        if (this.service.portal && permissions.has("publicar")) {
          return this.store.updatePackage(submitted, "skill_publicar", "aprobado_local", true, actor, db);
        }
        return this.store.updatePackage(submitted, "skill_enviar", "revision", false, actor, db);
      }
      const next = {
        aprobar: row.state === "revision" && (this.service.portal || row.author !== actor) && termsSchema.safeParse(row.payload.terms).success
          && ["aprobado_local", false],
        habilitar: this.effective(row) && !row.active && ["aprobado_local", true],
        deshabilitar: this.effective(row) && row.active && ["aprobado_local", false],
        revocar: row.state !== "retirado" && ["retirado", false],
      }[action];
      if (!next) throw studioError(409, "La transición requiere el estado y responsable correspondientes.");
      if (!isCurrent()) throw studioError(409, "La sesión cambió.");
      return this.store.updatePackage(row, this.service.portal && action === "aprobar" ? "skill_aprobar_responsable" : "skill_" + action, ...next, actor, db);
    });
  }
}
