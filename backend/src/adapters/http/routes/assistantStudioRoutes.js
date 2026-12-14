import express, { Router } from "express";
import { z } from "zod";
import path from "node:path";
import { sessionPrincipal } from "../../../application/assistant/policy.js";
import { key, scopeSchema } from "../../../application/assistant/catalogSchemas.js";
import { readCorpusFile } from "../../../application/assistant/registries.js";
import { cleanEditorial, draftSchema, evaluationCase, kinds, learningStates, refSchema, studioError } from "../../../application/assistant/studioRules.js";
import { unavailableStudioRoutes } from "../../../application/assistant/studioRoutesAudit.js";
import { publicationInput } from "../../../application/assistant/skills/publication.js";

const listing = z.strictObject({ scope: scopeSchema, kind: z.enum(kinds) });
const actionSchema = z.enum(["enviar", "aprobar", "activar", "retirar", "restaurar"]);
const actionPermission = { enviar: "editar", restaurar: "editar", aprobar: "aprobar", activar: "publicar", retirar: "publicar" };
const evaluation = z.strictObject({
  scope: scopeSchema, mode: z.enum(["documental", "simulado"]),
  caseId: z.uuid().optional(), sample: evaluationCase.optional(), candidate: refSchema.optional(),
}).refine(value => Number(Boolean(value.caseId)) + Number(Boolean(value.sample)) === 1);
const transition = z.strictObject({
  scope: scopeSchema, module: key, category: key, state: z.enum(learningStates),
  candidate: refSchema.optional(), runId: z.uuid().optional(),
});

export function assistantStudioRoutes(studio, web, sessionStillAuthorized) {
  const router = Router();
  let evaluating = 0;
  router.use(express.json({ limit: "65kb" }));
  const route = (permission, action) => async (req, res) => {
    const principal = sessionPrincipal(req);
    if (!principal) return res.status(401).json({ error: "Inicia sesión para acceder a Assistant Studio." });
    const allowed = studio.capabilities.get(principal.id);
    if (principal.role !== "admin" || !allowed?.has(permission)) return res.status(403).json({ error: "Careces de ese permiso de Assistant Studio." });
    if (!web.accepts(req, "admin")) return res.status(409).json({ error: "La sesión cambió." });
    try {
      if (studio.portal && !await sessionStillAuthorized(web.actionSession(req), req)) return res.sendStatus(401);
      return res.json(await action(req, principal.id, allowed));
    } catch (error) {
      const status = error instanceof z.ZodError ? 400 : error.status ?? 503;
      const message = error instanceof z.ZodError ? "Los campos o referencias no cumplen el contrato." :
        error.status ? error.message : "La operación de laboratorio no está disponible.";
      return res.status(status).json({ error: message });
    }
  };

  router.get("/resumen", route("consultar", async (req, actor, allowed) => ({
    ambiente: studio.portal ? "integrado" : "laboratorio", egreso: false, credencialConfigurada: studio.credentialConfigured,
    permisos: [...allowed], ...await studio.store.overview(),
    catalog: studio.view(scopeSchema.parse(req.query.scope)),
  })));
  router.get("/versiones", route("consultar", req => {
    const { scope, kind } = listing.parse(req.query);
    return studio.store.list(scope, kind);
  }));
  if (studio.publications) {
    router.get("/paquetes-skill", route("consultar", (req, actor, permissions) =>
      studio.publications.list(scopeSchema.parse(req.query.scope), actor, permissions)));
    router.post("/paquetes-skill", route("consultar", (req, actor, permissions) =>
      studio.publications.transition(publicationInput.parse(req.body), actor, permissions, web.actionSession(req).isCurrent)));
  }
  router.get("/version", route("consultar", req => studio.store.get(refSchema.parse({
    ...req.query, revision: Number(req.query.revision),
  }))));
  router.get("/guia", route("consultar", async req => {
    const scope = scopeSchema.parse(req.query.scope);
    const id = key.parse(req.query.id);
    const guide = studio.original(scope, id);
    if (!guide) throw studioError(404, "Guía de referencia no disponible.");
    return { id, content: await readCorpusFile(studio.root, path.join("catalogos", guide.archivo)), metadata: guide };
  }));
  router.post("/version", route("editar", async (req, actor, allowed) => {
    const input = draftSchema.parse(req.body);
    if (["preferencias", "agente"].includes(input.kind) && !allowed.has("configurar")) throw studioError(403, "Configuración restringida.");
    if (!studio.portal) return studio.store.draft(input, actor, studio.validate);
    if (!allowed.has("publicar")) throw studioError(403, "Se requiere permiso de publicación.");
    const result = await studio.store.publish(input, actor, studio.validate);
    await studio.sync();
    return result;
  }));
  router.post("/validar", route("evaluar", async req => {
    const input = draftSchema.parse(req.body);
    await studio.validate(input, studio.store.pool, "validar");
    return { compatible: true };
  }));
  router.post("/transicion", route("consultar", async (req, actor, allowed) => {
    const { action, version } = z.strictObject({ action: actionSchema, version: refSchema }).parse(req.body);
    if (!allowed.has(actionPermission[action]) || (["preferencias", "agente"].includes(version.kind) && !allowed.has("configurar"))) {
      throw studioError(403, "La transición requiere un permiso específico.");
    }
    const result = await studio.store.transition(version, action, actor, studio.validate);
    if (action === "activar" || action === "retirar") await studio.sync();
    return result;
  }));
  router.post("/reindexar", route("publicar", async (req, actor) => {
    const scope = scopeSchema.parse(req.body?.scope);
    const previous = studio.view(scope).catalogRevision;
    await studio.sync();
    const catalog = studio.view(scope);
    const stale = await unavailableStudioRoutes(catalog.destinations, catalog.guides);
    await studio.store.auditIndex(actor, scope, stale);
    return { indexed: catalog.indexed, revision: catalog.catalogRevision, unchanged: catalog.catalogRevision === previous, stale };
  }));
  router.get("/casos", route("evaluar", req => studio.store.listCases(scopeSchema.parse(req.query.scope))));
  router.post("/casos", route("evaluar", async (req, actor) => {
    const item = evaluationCase.parse(req.body);
    cleanEditorial(item.question);
    const value = studio.view(item.scope);
    if (!value.guides.some(guide => guide.modulo === item.module) || !Object.keys(item.expected).length) {
      throw studioError(400, "El caso necesita un módulo autorizado y una expectativa.");
    }
    return { id: await studio.store.saveCase(item, actor) };
  }));
  router.post("/evaluar", route("evaluar", async (req, actor) => {
    if (evaluating >= 2) throw studioError(429, "El laboratorio está ocupado.");
    const request = evaluation.parse(req.body);
    const item = request.caseId ? await studio.store.readCase(request.caseId, request.scope) : request.sample;
    cleanEditorial(item.question);
    if (item.scope !== request.scope || !studio.view(item.scope).guides.some(guide => guide.modulo === item.module)) {
      throw studioError(400, "Módulo ajeno al ámbito de evaluación.");
    }
    evaluating++;
    try { return await studio.run(item, request.mode, request.candidate, actor); }
    finally { evaluating--; }
  }));
  router.post("/agentes/evaluar", route("evaluar", async (req, actor) => {
    if (evaluating >= 2) throw studioError(429, "El laboratorio está ocupado.");
    const version = refSchema.parse(req.body);
    if (version.kind !== "agente" || version.scope !== "admin") throw studioError(400, "Referencia de agente inválida.");
    await studio.store.get(version);
    const item = { scope: "admin", module: "gestion", question: "Validación sintética del catálogo de un agente.",
      synthetic: true, expected: { refuse: true } };
    evaluating++;
    try {
      const caseId = await studio.store.saveCase(item, actor);
      return await studio.run({ ...item, id: caseId }, "simulado", version, actor);
    } finally { evaluating--; }
  }));
  router.get("/aprendizaje", route("auditar", req => studio.store.learning(scopeSchema.parse(req.query.scope))));
  router.post("/aprendizaje", route("auditar", (req, actor, allowed) => {
    const input = transition.parse(req.body);
    if (["aprobado", "resuelto", "rechazado"].includes(input.state) && !allowed.has("aprobar")) {
      throw studioError(403, "El cierre requiere permiso de revisión.");
    }
    return studio.store.changeLearning(input, actor);
  }));
  return router;
}
