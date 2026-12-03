import express, { Router } from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { Zip, ZipPassThrough } from "fflate";
import { z } from "zod";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import {
  assetMetadata,
  assetUpdate,
  buildSafeFilename,
  csvSafeCell,
  importDraftInput,
  parse,
  previewRenderInput,
  templateInput,
  templateMetaPatch,
  templateUpdate,
  uuid,
} from "../../../application/certificate-studio/validation.js";
import {
  buildParticipantTemplateCsv,
  buildParticipantTemplateXlsx,
  mapParticipants,
  mappingInput,
  participantInput,
  readParticipantFileDetailed,
  validateParticipants,
} from "../../../application/certificate-studio/participants.js";
import { inspectMediaBuffer, renderPdfToPng } from "../../../application/certificate-studio/media.js";
import { generateQrPng, publicVerificationUrl, renderCertificate } from "../../../application/certificate-studio/pdf.js";
import { AppError } from "../../../shared/errors/AppError.js";
import { env } from "../../../config/env.js";
import { normalizeVerificationCode } from "../../../../../frontend/certificate-studio/verification-code.js";
import { FOLIO_FIELD, systemField, VERIFICATION_CODE_FIELD } from "../../../../../frontend/certificate-studio/system-fields.js";

const handle = (handler) => async (req, res, next) => {
  try { await handler(req, res); } catch (error) { next(error); }
};

const publicVerifyInput = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(),
  code: z.string().max(200).transform((value) => normalizeVerificationCode(value))
    .refine(Boolean, "Formato inválido. Usa el código UAJ-XXXX-XXXX-XXXX o el QR del certificado.").optional(),
}).strict().refine((v) => Boolean(v.token) !== Boolean(v.code), {
  message: "Proporciona un token QR o un código de verificación válido.",
});

const revokeInput = z.object({ reason: z.string().trim().min(4).max(300) }).strict();

const assetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 10, fields: 4, parts: 14, fieldSize: 1024, fileSize: 8 * 1024 * 1024 },
}).fields([
  { name: "file", maxCount: 1 },
  { name: "files", maxCount: 10 },
]);

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fields: 2, parts: 3, fieldSize: 256, fileSize: 5 * 1024 * 1024 },
}).single("file");

function studioWrite(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const fetchSite = req.get("Sec-Fetch-Site");
  if (req.get("X-Certificate-Studio") !== "1" || (fetchSite && !["same-origin", "none"].includes(fetchSite))) {
    return next(new AppError("Solicitud no autorizada.", 403));
  }
  const origin = req.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.get("Host")) throw new Error();
    } catch {
      return next(new AppError("Origen no autorizado.", 403));
    }
  }
  return next();
}

function boundedJson(limit) {
  const parser = express.json({ limit });
  return (req, res, next) => parser(req, res, (error) => {
    next(error ? new AppError("Solicitud inválida o demasiado grande.", error.status === 413 ? 413 : 400) : undefined);
  });
}

export function verificationBase() {
  const explicit = process.env.CERTIFICATE_VERIFICATION_URL;
  if (explicit) return explicit;
  if (env.nodeEnv === "production") throw new AppError("Configura CERTIFICATE_VERIFICATION_URL para emitir certificados.", 503);
  return new URL("/verificar-certificado", env.frontendUrl).href;
}

function withVerificationLinks(batch) {
  let base;
  try {
    base = publicVerificationUrl(verificationBase(), "");
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
  }
  return {
    ...batch,
    certificates: batch.certificates.map((issue) => ({
      ...issue,
      verificationUrl: base && issue.verificationCode ? publicVerificationUrl(base, "", issue.verificationCode) : null,
    })),
  };
}

export function certificateStudioRoutes(repo, { worker } = {}) {
  const router = Router();
  const admin = Router();

  router.post(
    "/verify",
    rateLimit({ windowMs: 60000, max: 60, standardHeaders: true, legacyHeaders: false }),
    boundedJson("1kb"),
    handle(async (req, res) => {
      res.set("Cache-Control", "no-store");
      const parsed = parse(publicVerifyInput, req.body);
      res.json(await repo.verify(parsed));
    }),
  );

  admin.use(requireAuth, requireAdmin, studioWrite);
  admin.use(boundedJson("5mb"));
  admin.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  // Centro de control
  admin.get("/dashboard", handle(async (req, res) => {
    res.json(await repo.getDashboardStats());
  }));

  // Galería y gestión de plantillas
  admin.get("/templates", handle(async (req, res) => {
    res.json(await repo.listTemplates({
      status: String(req.query.status || "all"),
      category: String(req.query.category || ""),
      search: String(req.query.search || ""),
    }));
  }));
  admin.get("/templates/:id", handle(async (req, res) => {
    res.json(await repo.getTemplate(parse(uuid, req.params.id)));
  }));
  admin.post("/templates", handle(async (req, res) => {
    res.status(201).json(await repo.saveTemplate(null, parse(templateInput, req.body), req.user));
  }));
  admin.put("/templates/:id", handle(async (req, res) => {
    res.json(await repo.saveTemplate(parse(uuid, req.params.id), parse(templateUpdate, req.body), req.user));
  }));
  admin.patch("/templates/:id", handle(async (req, res) => {
    res.json(await repo.updateTemplateMeta(parse(uuid, req.params.id), parse(templateMetaPatch, req.body), req.user));
  }));
  admin.post("/templates/:id/duplicate", handle(async (req, res) => {
    res.status(201).json(await repo.duplicateTemplate(parse(uuid, req.params.id), req.user));
  }));
  admin.delete("/templates/:id", handle(async (req, res) => {
    res.json(await repo.deleteTemplate(parse(uuid, req.params.id), req.user));
  }));
  admin.get("/templates/:id/sample-csv", handle(async (req, res) => {
    const tpl = await repo.getTemplate(parse(uuid, req.params.id));
    res.type("text/csv; charset=utf-8")
      .attachment("plantilla-participantes.csv")
      .send(buildParticipantTemplateCsv(tpl.document.fields));
  }));
  admin.get("/templates/:id/sample-xlsx", handle(async (req, res) => {
    const tpl = await repo.getTemplate(parse(uuid, req.params.id));
    res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .attachment("plantilla-participantes.xlsx")
      .send(buildParticipantTemplateXlsx(tpl.document.fields));
  }));

  // Biblioteca multimedia (protegida por requireAuth + requireAdmin)
  admin.get("/assets", handle(async (req, res) => {
    res.json(await repo.listAssets({
      kind: String(req.query.kind || ""),
      search: String(req.query.search || ""),
    }));
  }));
  admin.get("/assets/:id", handle(async (req, res) => {
    const asset = await repo.findAsset(parse(uuid, req.params.id));
    res.set("X-Content-Type-Options", "nosniff");
    res.type(asset.mimeType).send(asset.content);
  }));
  admin.post("/assets", rateLimit({ windowMs: 60000, max: 30 }), (req, res, next) => {
    assetUpload(req, res, (error) => next(error ? new AppError("Archivo inválido o superior a 8 MB.") : undefined));
  }, handle(async (req, res) => {
    const multiFiles = req.files?.files || [];
    const singleFile = req.files?.file?.[0];
    if (singleFile && !multiFiles.length) {
      const metadata = parse(assetMetadata, req.body);
      const info = inspectMediaBuffer(singleFile.buffer);
      res.status(201).json(await repo.saveAsset(metadata, singleFile.buffer, info, req.user));
      return;
    }
    const all = singleFile ? [singleFile, ...multiFiles] : multiFiles;
    if (!all.length) throw new AppError("Selecciona al menos una imagen PNG, JPEG o WebP.");
    const kind = parse(z.enum(["image", "logo", "signature", "seal", "background", "frame", "decorative"]), req.body.kind || "image");
    const saved = [];
    for (const file of all) {
      const info = inspectMediaBuffer(file.buffer);
      const rawName = (req.body.name && all.length === 1 ? req.body.name : file.originalname.replace(/\.[^.]+$/, ""))
        .trim().slice(0, 160) || "Recurso";
      saved.push(await repo.saveAsset({ name: rawName, kind }, file.buffer, info, req.user));
    }
    res.status(201).json(all.length === 1 && !req.files?.files ? saved[0] : { items: saved });
  }));
  admin.patch("/assets/:id", handle(async (req, res) => {
    res.json(await repo.updateAsset(parse(uuid, req.params.id), parse(assetUpdate, req.body), req.user));
  }));
  admin.delete("/assets/:id", handle(async (req, res) => {
    res.json(await repo.deleteAsset(parse(uuid, req.params.id), req.user));
  }));

  // Previsualización y prueba PDF / PNG 300 DPI (sin consumir folios oficiales)
  async function renderPreviewBuffer(body) {
    const input = parse(previewRenderInput, body);
    let template;
    if (input.document) {
      template = { name: input.name || "Vista previa", document: input.document };
    } else if (input.templateId) {
      template = await repo.getTemplate(input.templateId, input.revision || null);
    } else {
      throw new AppError("Indica una plantilla o documento para previsualizar.");
    }
    const assetIds = [
      ...template.document.layers.filter((l) => l.type === "image").map((l) => l.assetId),
      ...(template.document.backgroundAssetId ? [template.document.backgroundAssetId] : []),
    ];
    const assets = await repo.loadAssetsMap(assetIds);
    const previewUrl = publicVerificationUrl(verificationBase(), "VISTA_PREVIA_SIN_VALIDEZ_OFICIAL_0000000000");
    return renderCertificate({
      template,
      participant: input.participant || {},
      assets,
      verificationUrl: previewUrl,
      folio: systemField(FOLIO_FIELD).sample,
      verificationCode: systemField(VERIFICATION_CODE_FIELD).sample,
      watermark: input.watermark !== false,
    });
  }

  admin.post("/preview/pdf", rateLimit({ windowMs: 60000, max: 40 }), handle(async (req, res) => {
    const pdf = await renderPreviewBuffer(req.body);
    res.type("application/pdf").attachment("prueba-certificado.pdf").send(pdf);
  }));
  admin.post("/preview/png", rateLimit({ windowMs: 60000, max: 25 }), handle(async (req, res) => {
    const input = parse(previewRenderInput, req.body);
    const pdf = await renderPreviewBuffer(req.body);
    const png = await renderPdfToPng(pdf, input.dpi || 300);
    res.type("image/png").attachment("prueba-certificado.png").send(png);
  }));

  // Importación profesional + borradores temporales
  admin.post("/imports", rateLimit({ windowMs: 60000, max: 20 }), (req, res, next) => {
    importUpload(req, res, (error) => next(error ? new AppError("Archivo inválido o superior a 5 MB.") : undefined));
  }, handle(async (req, res) => {
    const sheet = typeof req.body?.sheet === "string" ? req.body.sheet : (typeof req.query.sheet === "string" ? req.query.sheet : undefined);
    res.json(await readParticipantFileDetailed(req.file, { sheet }));
  }));
  admin.post("/imports/map", handle(async (req, res) => {
    const { templateId, revision, rows, mapping, constants } = parse(mappingInput, req.body);
    const template = await repo.getTemplate(templateId, revision);
    res.json(mapParticipants(template.document.fields, rows, mapping, constants));
  }));
  admin.post("/imports/validate", handle(async (req, res) => {
    const { templateId, revision, participants } = parse(participantInput, req.body);
    const template = await repo.getTemplate(templateId, revision);
    res.json(validateParticipants(template.document.fields, participants));
  }));
  admin.get("/import-drafts", handle(async (req, res) => {
    const templateId = req.query.templateId ? parse(uuid, String(req.query.templateId)) : null;
    res.json(await repo.getImportDraft(req.user.id, templateId));
  }));
  admin.put("/import-drafts", handle(async (req, res) => {
    res.json(await repo.saveImportDraft(req.user.id, parse(importDraftInput, req.body)));
  }));
  admin.delete("/import-drafts/:id", handle(async (req, res) => {
    res.json(await repo.deleteImportDraft(req.user.id, parse(uuid, req.params.id)));
  }));

  // Emisiones individuales, masivas (síncronas <=25 o cola persistente hasta 1000) y streaming ZIP
  admin.get("/batches", handle(async (req, res) => {
    res.json(await repo.listBatches({
      status: String(req.query.status || ""),
      templateId: req.query.templateId ? parse(uuid, String(req.query.templateId)) : "",
      search: String(req.query.search || ""),
      from: String(req.query.from || ""),
      to: String(req.query.to || ""),
      actorEmail: String(req.query.actor || ""),
      kind: req.query.kind === undefined ? undefined : parse(z.enum(["official", "demo"]), req.query.kind),
      limit: req.query.limit === undefined ? undefined : parse(z.coerce.number().int().min(1).max(100), req.query.limit),
      offset: req.query.offset === undefined ? undefined : parse(z.coerce.number().int().min(0).max(2147483647), req.query.offset),
    }));
  }));
  admin.get("/batches/:id", handle(async (req, res) => {
    res.json(withVerificationLinks(await repo.getBatch(parse(uuid, req.params.id))));
  }));
  admin.get("/batches/:id/progress", handle(async (req, res) => {
    res.json(await repo.getBatchProgress(parse(uuid, req.params.id)));
  }));
  admin.post("/batches", rateLimit({ windowMs: 60000, max: 20 }), handle(async (req, res) => {
    const input = parse(participantInput, req.body);
    const base = verificationBase();
    publicVerificationUrl(base, "");

    const useAsyncQueue = Boolean(input.async) || input.participants.length > 25;
    if (useAsyncQueue) {
      const queued = await repo.enqueueBatch(input, req.user);
      worker?.nudge();
      res.status(queued.reused ? 200 : 202).json(queued);
      return;
    }

    const batch = await repo.issueBatch(input, req.user, (data) => renderCertificate({
      ...data,
      verificationUrl: publicVerificationUrl(base, data.token),
    }));
    res.status(batch.reused ? 200 : 201).json(withVerificationLinks(batch));
  }));
  admin.post("/batches/:id/cancel", handle(async (req, res) => {
    res.json(await repo.cancelBatch(parse(uuid, req.params.id), req.user));
  }));
  admin.post("/batches/:id/retry", handle(async (req, res) => {
    const progress = await repo.retryFailedBatchJobs(parse(uuid, req.params.id), req.user);
    worker?.nudge();
    res.json(progress);
  }));

  // Streaming ZIP: lee un PDF a la vez desde PostgreSQL sin cargar el lote completo en RAM
  admin.get("/batches/:id/zip", handle(async (req, res) => {
    const id = parse(uuid, req.params.id);
    const header = await repo.getBatchHeaderForZip(id);
    const first = await repo.getNextBatchPdf(id, 0);
    if (!first) throw new NotFoundError("El lote todavía no tiene PDFs disponibles.");

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="certificados-${id}.zip"`);

    const usedNames = new Set();
    const uniqueName = (entry) => {
      // Mantiene `${folio}.pdf` cuando el patrón es el predeterminado sin evento o asegura unicidad
      let name = header.filenamePattern && header.filenamePattern !== "{folio}_{nombre}"
        ? buildSafeFilename(header.filenamePattern, { folio: entry.folio, nombre: entry.participantName, eventName: header.eventName }, "pdf")
        : `${entry.folio}.pdf`;
      if (usedNames.has(name)) name = `${entry.folio}-${entry.position}.pdf`;
      usedNames.add(name);
      return name;
    };

    const zip = new Zip((err, chunk, final) => {
      if (err) {
        if (!res.headersSent) res.status(500).end();
        else res.destroy(err);
        return;
      }
      res.write(Buffer.from(chunk));
      if (final) res.end();
    });

    let current = first;
    while (current) {
      const fileEntry = new ZipPassThrough(uniqueName(current));
      zip.add(fileEntry);
      fileEntry.push(new Uint8Array(current.pdf), true);
      const lastPos = current.position;
      current = await repo.getNextBatchPdf(id, lastPos);
    }
    zip.end();
  }));

  // Informe CSV del lote (con protección contra CSV injection)
  admin.get("/batches/:id/report.csv", handle(async (req, res) => {
    const batch = await repo.getBatch(parse(uuid, req.params.id));
    const header = ["Posicion", "Folio", "CodigoVerificacion", "Participante", "Estado", "FechaEmision", "FechaRevocacion", "MotivoRevocacion"]
      .map(csvSafeCell).join(";");
    const lines = batch.certificates.map((c) => [
      c.position,
      c.folio,
      c.verificationCode || "",
      c.participantName,
      c.status === "revoked" ? "Revocado" : (c.isDemo || batch.isDemo) ? "Demostración" : "Emitido",
      c.issuedAt ? new Date(c.issuedAt).toISOString() : "",
      c.revokedAt ? new Date(c.revokedAt).toISOString() : "",
      c.revocationReason || "",
    ].map(csvSafeCell).join(";"));
    res.type("text/csv; charset=utf-8")
      .attachment(`informe-lote-${batch.id}.csv`)
      .send(`\uFEFF${[header, ...lines].join("\r\n")}\r\n`);
  }));

  // Descargas individuales PDF / PNG 300 DPI / QR PNG y revocación
  admin.get("/certificates/:id/pdf", handle(async (req, res) => {
    const issue = await repo.getPdf(parse(uuid, req.params.id));
    const filename = issue.filenamePattern && issue.filenamePattern !== "{folio}_{nombre}"
      ? buildSafeFilename(issue.filenamePattern, { folio: issue.folio, nombre: issue.participantName, eventName: issue.eventName }, "pdf")
      : `${issue.folio}.pdf`;
    res.type("application/pdf").attachment(filename).send(issue.pdf);
  }));
  admin.get("/certificates/:id/png", rateLimit({ windowMs: 60000, max: 30 }), handle(async (req, res) => {
    const issue = await repo.getPdf(parse(uuid, req.params.id));
    const png = await renderPdfToPng(issue.pdf, 300);
    res.type("image/png").attachment(`${issue.folio}.png`).send(png);
  }));
  admin.get("/certificates/:id/qr", handle(async (req, res) => {
    const issue = await repo.getPdf(parse(uuid, req.params.id));
    if (!issue.verificationCode) {
      throw new AppError("Este certificado fue emitido antes de los códigos de verificación descargables.", 404);
    }
    const url = publicVerificationUrl(verificationBase(), "", issue.verificationCode);
    const qrPng = await generateQrPng(url, 480);
    res.type("image/png").attachment(`${issue.folio}-qr.png`).send(qrPng);
  }));
  admin.post("/certificates/:id/revoke", handle(async (req, res) => {
    const { reason } = parse(revokeInput, req.body);
    res.json(await repo.revoke(parse(uuid, req.params.id), reason, req.user));
  }));

  router.use("/admin", admin);
  return router;
}
