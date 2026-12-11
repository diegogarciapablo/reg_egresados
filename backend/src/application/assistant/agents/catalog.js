import { z } from "zod";
import { validateBanner } from "../../banner/bannerValidation.js";

import { AppError, NotFoundError } from "../../../shared/errors/AppError.js";
import { scopes } from "../policy.js";
import { getWebTour } from "../webTours.js";
import { plainText } from "../text.js";
import { graduateTools } from "./graduateTools.js";
import { certificateTools } from "./certificateTools.js";
import { bannerQuality, requireQuality } from "./creativeQuality.js";
import { institutionalTools } from "./institutionalTools.js";
import { reviewCampaign } from "./workflows.js";
import { visualTools } from "./visualTools.js";

const key = z.string().regex(/^[a-z0-9_.-]{1,80}$/);
const text = (limit) => z.string().trim().min(1).max(limit);
const empty = z.strictObject({});
const byId = z.strictObject({ id: key });
const bannerBrief = z.strictObject({ topic: text(120), style: z.enum(["cinematic", "institutional", "poster"]).default("cinematic"),
  eventDate: z.iso.date().optional(), placeholders: z.boolean().optional(), copyId: key.optional(), copyPrevious: z.boolean().optional(),
  variant: z.literal("fondo_titulo").optional() });
const edits = z.strictObject({ id: key.optional(), change: z.enum([
  "titulo_grande", "elegante", "fondo", "logo_izquierda", "reducir_texto", "degradado", "contraste", "movil", "animacion", "restaurar",
]) });
const variantInput = z.strictObject({ id: key.optional(), topic: text(120).optional() });
const route = z.strictObject({ id: key, ruta: z.string() });
const bannerTemplates = [
  { id: "cinematic", name: "Cinematográfico" },
  { id: "institutional", name: "Institucional" },
  { id: "poster", name: "Cartel" },
];
const bannerAsset = z.object({
  id: z.string(), name: z.string(), desktopImage: z.string(),
  tabletImage: z.string().optional(), mobileImage: z.string().optional(),
});
const tool = (description, input, output, run, options = {}) => Object.freeze({
  description, input, output, run, scopes, roles: null, risk: "consulta", level: 0,
  confirmation: false, ownership: "catalogo_autorizado", prerequisites: ["Farol"],
  idempotency: "sin_escritura", timeoutMs: 3500, verification: "esquema_y_servicio", ...options,
});
const preparation = { risk: "preparacion", level: 1 };
const graduate = { ...preparation, scopes: ["graduados"], roles: ["graduate"], ownership: "perfil_de_la_sesion" };
const admin = { scopes: ["admin"], roles: ["admin"], ownership: "espacio_institucional_farol" };
const adminPrepare = { ...admin, ...preparation };

function requireResource(value) {
  if (!value) throw new NotFoundError("Recurso no disponible en este ámbito.");
  return value;
}

function builtInAssets() {
  return Array.from({ length: 7 }, (_, index) => {
    const label = index + 1;
    const stem = "/banner-studio/assets/images/banner-0" + label;
    return { id: "builtin-" + label, name: "Imagen institucional " + label, desktopImage: stem + ".webp",
      tabletImage: stem + "-tablet.webp", mobileImage: stem + "-mobile.webp" };
  });
}

function layer(y, mobileY, widthPct, fontScale, adaptive = false) {
  const x = adaptive ? 50 : 7;
  return { x, y, widthPct, fontScale, textAlign: "left", customized: true, enabled: true, visible: true,
    sizeCustomized: !adaptive,
    deviceOverrides: { tablet: { x, y, widthPct: 76, fontScale, enabled: adaptive, visible: true, sizeCustomized: !adaptive },
      mobile: { x, y: mobileY, widthPct: 86, fontScale, enabled: adaptive, visible: true, sizeCustomized: !adaptive } } };
}

function applyBannerStyle(design, style) {
  const styles = {
    cinematic: { overlayOpacity: .85, overlaySpread: .72, animation: "rise", photoMotion: "zoom-in" },
    institutional: { overlayOpacity: .9, overlaySpread: .85, animation: "fade", photoMotion: "none" },
    poster: { overlayOpacity: .77, overlaySpread: .64, animation: "slide", photoMotion: "pan" },
  };
  return validateBanner({ ...design, ...styles[style], visualTemplate: style }).config;
}

function scaleBannerTitle(design) {
  for (const name of ["titleLine1", "titleLine2"]) {
    const layer = design.contentLayers?.[name];
    if (!layer) continue;
    layer.fontScale = Math.min(1.15, (layer.fontScale ?? .85) + .15);
    for (const override of Object.values(layer.deviceOverrides ?? {})) override.fontScale = Math.min(1.15, (override.fontScale ?? .85) + .15);
  }
}

function composition(id, input, template, asset) {
  const topic = plainText(input.topic).replace(/[<>]/g, "").trim();
  const words = topic.split(/\s+/);
  const split = words.length < 3 ? words.length : Math.ceil(words.length / 2);
  const title = [words.slice(0, split).join(" "), words.slice(split).join(" ")];
  return validateBanner({
    id, category: input.description ? "Red Alumni UAJMS" : "Taller · Red Alumni UAJMS", title, titleAccent: true,
    description: input.description ?? (input.placeholders
      ? [input.eventDate ? "Fecha: " + input.eventDate : "Fecha pendiente", "Inscripción: enlace pendiente"].join(" · ")
      : "Un espacio práctico de aprendizaje para la comunidad de Ingeniería Informática."),
    alignment: "left", contentPosition: "center", buttonDestination: "none", secondaryEnabled: false,
    mediaType: "image", mediaId: asset.id, desktopImage: asset.desktopImage,
    tabletImage: asset.tabletImage, mobileImage: asset.mobileImage,
    desktopFit: "cover", tabletFit: "cover", mobileFit: "cover", preferredVariant: "auto",
    focalPosition: "68% 50%", tabletFocalPosition: "69% 50%", mobileFocalPosition: "74% 47%",
    visualTemplate: template.id, placeholderTheme: "identity",
    overlayOpacity: .83, overlaySpread: .72, overlayDirection: "to right",
    animation: "rise", durationMs: 8500, photoMotion: "zoom-in",
    contentLayers: input.placeholders || input.description ? {
      category: layer(26, 25, 64, .85, true), titleLine1: layer(39, 38, 75, .85, true),
      titleLine2: layer(54, 53, 75, .85, true), description: layer(70, 69, 64, .85, true),
    } : {
      category: layer(29, 27, 64, .85), titleLine1: layer(38, 37, 75, .85),
      titleLine2: layer(51, 51, 75, .85), description: layer(66, 67, 64, .85),
    },
  }).config;
}

const bannerPreview = z.object({
  id: key, title: z.tuple([z.string(), z.string()]), category: z.string(), description: z.string(),
}).passthrough();
const guideOutput = z.object({ id: key, version: z.string(), module: z.string(), destination: key,
  sections: z.array(z.object({ heading: z.string(), content: z.string() })).max(25) });

export function createToolCatalog({ runtime, bannerRepo, graduateRepo, certificateRepo, listTechnologies, listLanguages, institutional }) {
  const catalog = context => runtime.catalogs.forScope(context.scope);
  const navigation = (context, id) => {
    const { ruta } = requireResource(catalog(context).navigation.get(id));
    return { id, ruta };
  };
  const listAssets = async () => [...builtInAssets(), ...bannerAsset.array().parse(await bannerRepo.mediaList())];
  const resolveDraft = async (id, context) => {
    const reference = id ?? (await context.previous(["banner.create_draft", "banner.revise_draft"]))?.id;
    if (!reference) throw new NotFoundError("Guarda un borrador en esta sesión o abre uno que te pertenezca.");
    return requireResource(await bannerRepo.ownAssistantDraft(reference, context.principal.id));
  };
  const prepareBanner = async (input, context) => {
    if (context.attachedBanner) {
      const { asset, draft, revision, preview, description } = context.attachedBanner;
      const template = requireResource(bannerTemplates.find(item => item.id === input.style));
      const design = composition(context.resource, { ...input, description }, template,
        { ...asset, tabletImage: asset.desktopImage, mobileImage: asset.desktopImage });
      requireQuality(bannerQuality(design));
      return { ...design, attachment: { draft, revision, preview } };
    }
    if (input.copyId || input.copyPrevious) {
      const copy = { ...await resolveDraft(input.copyId, context), id: context.resource };
      return input.copyPrevious ? validateBanner(copy).config : applyBannerStyle(copy, input.style);
    }
    const [templates, assets] = await Promise.all([
      context.invoke("banner.list_authorized_templates", {}), context.invoke("banner.list_authorized_assets", {}),
    ]);
    const template = requireResource(templates.find(item => item.id === input.style));
    const assetId = input.variant ? "builtin-4" : input.placeholders ? "builtin-2" : "builtin-6";
    const asset = requireResource(assets.find(item => item.id === assetId));
    const base = composition(context.resource, input, template, asset);
    if (input.variant) scaleBannerTitle(base);
    const config = input.placeholders || input.variant ? applyBannerStyle(base, input.style) : base;
    requireQuality(bannerQuality(config));
    return config;
  };
  const revise = async ({ id, change }, context) => {
    const current = await resolveDraft(id, context);
    const next = structuredClone(current);
    if (change === "restaurar") {
      const previous = requireResource(await bannerRepo.assistantPreviousRevision(current.id, context.principal.id));
      return { banner: validateBanner(previous).config, version: current.version, change };
    }
    if (change === "titulo_grande") scaleBannerTitle(next);
    if (change === "elegante") Object.assign(next, { visualTemplate: "institutional", animation: "fade", photoMotion: "none" });
    if (change === "fondo") {
      const assets = builtInAssets();
      const asset = assets[next.mediaId === "builtin-2" ? 5 : 1];
      Object.assign(next, { mediaId: asset.id, desktopImage: asset.desktopImage, tabletImage: asset.tabletImage, mobileImage: asset.mobileImage });
    }
    if (change === "logo_izquierda") {
      const logo = next.graphicLayers?.find(item => /logo/i.test(item.name ?? ""));
      if (!logo) throw new AppError("Este borrador todavía no tiene un logotipo editable.");
      logo.x = 10;
    }
    if (change === "reducir_texto") next.description = next.description.split(/(?<=[.!?])\s+|\s+?\s+/)[0];
    if (change === "degradado" || change === "contraste") Object.assign(next, { overlayOpacity: .9, overlaySpread: .8 });
    if (change === "movil") {
      next.mobileFit = "cover";
      next.mobileFocalPosition = "70% 45%";
      for (const name of ["category", "titleLine1", "titleLine2", "description"]) {
        const layer = next.contentLayers?.[name];
        if (!layer) continue;
        layer.sizeCustomized = false;
        for (const override of Object.values(layer.deviceOverrides ?? {})) override.sizeCustomized = false;
      }
    }
    if (change === "animacion") next.animation = current.animation === "fade" ? "slide" : "fade";
    const banner = validateBanner(next).config;
    requireQuality(bannerQuality(banner));
    return { banner, version: current.version, change };
  };
  return new Map(Object.entries({
    "navigation.open_module": tool("Abrir un destino autorizado del catálogo", byId, route,
      ({ id }, context) => navigation(context, id), preparation),
    "navigation.start_tour": tool("Seleccionar un recorrido permitido", byId,
      z.object({ id: key, title: z.string(), route: z.string() }), ({ id }, context) => {
        const entry = requireResource(getWebTour(catalog(context), context.scope, id, runtime.evaluation));
        return { id, title: entry.title, route: entry.route };
      }, preparation),
    "navigation.get_available_modules": tool("Consultar los destinos de este ámbito", empty, z.array(route),
      (_, context) => [...catalog(context).navigation.routes.values()].map(({ id, ruta }) => ({ id, ruta }))),
    "knowledge.search": tool("Buscar información en el corpus autorizado", z.strictObject({ query: text(250) }),
      z.object({ texto: z.string(), fuentes: z.array(z.object({ id: key })), tutorialId: z.string().nullable().optional() }),
      async ({ query }, context) => (await runtime.service.ask({
        scope: context.scope, principal: context.principal, query, recordFeedback: false,
      })).response),
    "knowledge.get_authorized_guide": tool("Leer una guía del corpus de este ámbito", byId, guideOutput,
      async ({ id }, context) => {
        const guide = requireResource(catalog(context).guides.get(id));
        if (guide.estado !== "aprobada" && !runtime.evaluation) requireResource(null);
        const repository = runtime.repositories.get(context.scope);
        const sections = await repository.guide(id);
        if (!sections.length) requireResource(null);
        return { id, version: guide.version, module: guide.modulo, destination: guide.destino, sections };
      }),
    ...graduateTools(tool, graduate, { graduateRepo, listTechnologies, listLanguages }),
    ...institutionalTools(tool, admin, { runtime, institutional }),
    ...visualTools(tool, adminPrepare),
    "review.check_campaign": tool("Comprobar coherencia y datos pendientes de la campaña",
      z.strictObject({ topic: text(100), titles: z.array(text(200)).max(3), missing: z.array(text(100)).max(8) }),
      z.object({ consistent: z.boolean(), missing: z.array(z.string()), reviewed: z.number().int(), warning: z.string() }),
      reviewCampaign, admin),
    "banner.list_authorized_templates": tool("Consultar plantillas de composición de Banner Studio", empty,
      z.array(z.object({ id: key, name: z.string() })), () => bannerTemplates, admin),
    "banner.list_authorized_assets": tool("Consultar Biblioteca de medios e imágenes institucionales", empty,
      z.array(bannerAsset), listAssets, admin),
    "banner.prepare_design": tool("Componer un banner editable con una imagen autorizada", bannerBrief,
      bannerPreview, prepareBanner, adminPrepare),
    "banner.preview_design": tool("Preparar la composición para el visor de Banner Studio", bannerBrief,
      bannerPreview, prepareBanner, adminPrepare),
    "banner.create_draft": tool("Crear un borrador inactivo después de la confirmación en el portal", bannerBrief,
      bannerPreview, prepareBanner, { ...admin, level: 2, risk: "escritura_controlada", confirmation: true,
        prerequisites: ["Farol", "sesion_vigente", "confirmacion_vinculada", "recurso_nuevo"],
        idempotency: "id_de_recurso_y_configuracion", verification: "revision_guardada_e_inactiva",
        prepareConfirmation: result => ({ resource: result.id, version: 0, args: result, before: "Sin registro",
          after: "Borrador inactivo", warning: result.attachment
            ? "Guardar incorpora la imagen a la biblioteca y crea un borrador. Publicar es una acción posterior en Banner Studio."
            : "Revisa el diseño antes de guardarlo." }) }),
    "banner.revise_draft": tool("Preparar otra revisión de un borrador propio de Farol", edits,
      z.object({ banner: bannerPreview, version: z.number().int().positive(), change: z.string() }), revise,
      { ...admin, level: 2, confirmation: true, risk: "escritura_controlada", idempotency: "confirmacion_y_version",
        prepareConfirmation: result => ({ resource: result.banner.id, version: result.version, args: result,
          before: "Revisión " + result.version, after: "Borrador revisado", warning: "El banner sigue inactivo." }) }),
    "banner.prepare_variants": tool("Preparar tres variantes editables sin persistirlas", variantInput,
      z.array(z.object({ style: z.string(), design: bannerPreview, args: bannerBrief })), async (input, context) => {
        const source = input.topic ? null : await resolveDraft(input.id, context);
        const photo = builtInAssets().find(asset => asset.id === "builtin-2");
        const topic = source ? source.title.filter(Boolean).join(" ") : input.topic;
        return bannerTemplates.map(template => {
          const args = { topic, style: template.id, ...(source ? { copyId: source.id } : { placeholders: true }) };
          const base = source ?? composition(context.resource, args, template, photo);
          return { style: template.id, design: applyBannerStyle(base, template.id), args };
        });
      }, adminPrepare),
    ...certificateTools(tool, admin, adminPrepare, certificateRepo),
  }));
}
