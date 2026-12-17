import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieSession from "cookie-session";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "./config/env.js";
import { pool, withTransaction } from "./config/database.js";

// Repositorios (adaptadores de persistencia)
import { PgUserRepository } from "./adapters/persistence/postgres/repositories/PgUserRepository.js";
import { PgGraduateRepository } from "./adapters/persistence/postgres/repositories/PgGraduateRepository.js";
import { PgRecommendationRepository } from "./adapters/persistence/postgres/repositories/PgRecommendationRepository.js";
import { PgAdminEntityRepository } from "./adapters/persistence/postgres/repositories/PgAdminEntityRepository.js";
import { PgCatalogRepository } from "./adapters/persistence/postgres/repositories/PgCatalogRepository.js";
import { PgNotificationRepository } from "./adapters/persistence/postgres/repositories/PgNotificationRepository.js";
import { PgAuditLogRepository } from "./adapters/persistence/postgres/repositories/PgAuditLogRepository.js";
import { PgCertificateStudioRepository } from "./adapters/persistence/postgres/repositories/PgCertificateStudioRepository.js";
import { certificateStudioRoutes, verificationBase } from "./adapters/http/routes/certificateStudioRoutes.js";
import { CertificateBatchWorker } from "./application/certificate-studio/batchWorker.js";
import { PgPostgraduateRepository } from "./adapters/persistence/postgres/repositories/PgPostgraduateRepository.js";
import { PgCommunityVoiceRepository } from "./adapters/persistence/postgres/repositories/PgCommunityVoiceRepository.js";
import { ProfilePhotoStore } from "./adapters/persistence/filesystem/ProfilePhotoStore.js";
import { CertificateFileStore } from "./adapters/persistence/filesystem/CertificateFileStore.js";
import { PostgraduateImageStore } from "./adapters/persistence/filesystem/PostgraduateImageStore.js";

// Casos de uso (aplicacion)
import { makeRegisterUser } from "./application/auth/registerUser.js";
import { makeLoginUser } from "./application/auth/loginUser.js";
import { makeGetCurrentUser } from "./application/auth/getCurrentUser.js";
import { makeChangePassword } from "./application/auth/changePassword.js";
import { makeRequestEmailVerification, makeVerifyEmail } from "./application/auth/emailVerification.js";
import { makeRequestPasswordReset, makeResetPassword } from "./application/auth/passwordReset.js";
import { emailService } from "./shared/email/emailService.js";
import { makePushService } from "./shared/push/pushService.js";
import { makeListTechnologies, makeListSoftSkills, makeListLanguages } from "./application/catalog/getCatalogs.js";
import { makeGetDirectory } from "./application/graduate/getDirectory.js";
import { makeGetPublicProfile, makeGetOwnerCvProfile } from "./application/graduate/getPublicProfile.js";
import {
  makeGetMyProfile,
  makeUpdateGraduateProfile,
  makeUpdateVisibility,
} from "./application/graduate/updateGraduateProfile.js";
import {
  makeUploadProfilePhoto,
  makeGetProfilePhoto,
  makeDeleteProfilePhoto,
} from "./application/graduate/manageProfilePhoto.js";
import {
  makeUpdateGraduateTechnologies,
  makeUpdateGraduateSoftSkills,
  makeUpdateGraduateLanguages,
  makeUpdateGraduateProjects,
  makeUpdateGraduateExperiences,
  makeUpdateGraduateCertificates,
  makeUploadCertificateFile,
  makeGetCertificateFile,
} from "./application/graduate/updateGraduateLists.js";
import { makeCreateRecommendation, makeModerateRecommendation } from "./application/recommendation/manageRecommendations.js";
import { makeModerationService } from "./application/moderation/moderationService.js";
import { makeNotificationService } from "./application/notification/notificationService.js";
import { makeNotificationController } from "./adapters/http/controllers/notificationController.js";
import { notificationRoutes } from "./adapters/http/routes/notificationRoutes.js";
import {
  makeListAllGraduates,
  makeUpdateGraduateStatus,
  makeListAdminEntityDefinitions,
  makeListAdminEntityRows,
  makeCreateAdminEntity,
  makeUpdateAdminEntity,
  makeSetAdminEntityActive,
} from "./application/admin/adminUseCases.js";

// HTTP (adaptador de entrada)
import { makeAuthController } from "./adapters/http/controllers/authController.js";
import { makeDirectoryController } from "./adapters/http/controllers/directoryController.js";
import { makeProfileController } from "./adapters/http/controllers/profileController.js";
import { makeRecommendationController } from "./adapters/http/controllers/recommendationController.js";
import { makeAdminController } from "./adapters/http/controllers/adminController.js";
import { makePostgraduateController } from "./adapters/http/controllers/postgraduateController.js";
import { makeCommunityVoiceController } from "./adapters/http/controllers/communityVoiceController.js";
import { makeCommunityHelpController } from "./adapters/http/controllers/communityHelpController.js";

import { authRoutes } from "./adapters/http/routes/authRoutes.js";
import { publicRoutes } from "./adapters/http/routes/publicRoutes.js";
import { meRoutes } from "./adapters/http/routes/meRoutes.js";
import { privateMessageRoutes } from "./adapters/http/routes/privateMessageRoutes.js";
import { PgPrivateMessageRepository } from "./adapters/persistence/postgres/repositories/PgPrivateMessageRepository.js";
import { PgBannerRepository } from "./adapters/persistence/postgres/repositories/PgBannerRepository.js";
import { bannerRoutes } from "./adapters/http/routes/bannerRoutes.js";
import { adminRoutes } from "./adapters/http/routes/adminRoutes.js";
import { voiceRoutes } from "./adapters/http/routes/voiceRoutes.js";
import { communityHelpRoutes } from "./adapters/http/routes/communityHelpRoutes.js";
import { assistantRoutes } from "./adapters/http/routes/assistantRoutes.js";
import { createAssistantWeb } from "./adapters/http/routes/assistantWebContext.js";
import { ActionEngine } from "./application/assistant/agents/ActionEngine.js";
import { AgentOrchestrator } from "./application/assistant/agents/AgentOrchestrator.js";
import { knownPublicProgram } from "./application/assistant/skills/institutional.js";
import { createToolCatalog } from "./application/assistant/agents/catalog.js";
import { BannerConversation } from "./application/assistant/agents/BannerConversation.js";
import { CertificateConversation } from "./application/assistant/agents/CertificateConversation.js";
import { confirmedGraduateWriter } from "./application/assistant/agents/graduateTools.js";
import { confirmedCertificateWriter } from "./application/assistant/agents/certificateTools.js";
import { institutionalWriter } from "./application/assistant/agents/institutionalTools.js";
import { visualWriter } from "./application/assistant/agents/visualTools.js";
import { createPortalSession, PORTAL_SESSION_MAX_AGE } from "./adapters/http/middleware/portalSession.js";
import { makeLoadUser } from "./adapters/http/middleware/auth.js";
import { errorHandler, notFoundHandler } from "./adapters/http/middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ assistantRuntime = null, assistantWeb = null } = {}) {
  if (assistantWeb && (env.nodeEnv !== "test" || !assistantRuntime)) {
    throw new Error("La interfaz del asistente requiere el laboratorio configurado.");
  }
  const app = express();

  // --- Repositorios ---
  const pushService = makePushService({ pool });
  const userRepository = new PgUserRepository(pool);
  const graduateRepository = new PgGraduateRepository(pool);
  const recommendationRepository = new PgRecommendationRepository(pool);
  const adminEntityRepository = new PgAdminEntityRepository(pool);
  const catalogRepository = new PgCatalogRepository(pool);
  const notificationRepository = new PgNotificationRepository(pool, { pushService });
  const auditLogRepository = new PgAuditLogRepository(pool);
  const postgraduateRepository = new PgPostgraduateRepository(pool, emailService, { pushService });
  const communityVoiceRepository = new PgCommunityVoiceRepository(pool);
  const profilePhotoStore = new ProfilePhotoStore();
  const certificateFileStore = new CertificateFileStore();
  const postgraduateImageStore = new PostgraduateImageStore();

  // --- Casos de uso ---
  const registerUser = makeRegisterUser({ userRepository, graduateRepository, withTransaction });
  const loginUser = makeLoginUser({ userRepository });
  const getCurrentUser = makeGetCurrentUser({ userRepository });
  const changePassword = makeChangePassword({ userRepository });
  const requestEmailVerification = makeRequestEmailVerification({ userRepository, graduateRepository, emailService });
  const verifyEmail = makeVerifyEmail({ userRepository });
  const requestPasswordReset = makeRequestPasswordReset({ userRepository, graduateRepository, emailService });
  const resetPassword = makeResetPassword({ userRepository });
  const moderationService = makeModerationService({
    graduateRepository,
    userRepository,
    notificationRepository,
    emailService,
    auditLogRepository,
  });
  const notificationService = makeNotificationService({ notificationRepository });
  const listTechnologies = makeListTechnologies({ catalogRepository });
  const listSoftSkills = makeListSoftSkills({ catalogRepository });
  const listLanguages = makeListLanguages({ catalogRepository });
  const getDirectory = makeGetDirectory({ graduateRepository });
  const getPublicProfile = makeGetPublicProfile({ graduateRepository, userRepository });
  const getOwnerCvProfile = makeGetOwnerCvProfile({ graduateRepository });
  const getMyProfile = makeGetMyProfile({ graduateRepository });
  const updateGraduateProfile = makeUpdateGraduateProfile({ graduateRepository, userRepository, auditLogRepository, certificateFileStore });
  const updateVisibility = makeUpdateVisibility({ graduateRepository });
  const uploadProfilePhoto = makeUploadProfilePhoto({ graduateRepository, profilePhotoStore });
  const getProfilePhoto = makeGetProfilePhoto({ graduateRepository, profilePhotoStore });
  const deleteProfilePhoto = makeDeleteProfilePhoto({ graduateRepository, profilePhotoStore });
  const updateGraduateTechnologies = makeUpdateGraduateTechnologies({ graduateRepository, userRepository, auditLogRepository });
  const updateGraduateSoftSkills = makeUpdateGraduateSoftSkills({ graduateRepository, userRepository, auditLogRepository });
  const updateGraduateLanguages = makeUpdateGraduateLanguages({ graduateRepository, userRepository, auditLogRepository });
  const updateGraduateProjects = makeUpdateGraduateProjects({ graduateRepository, userRepository, auditLogRepository });
  const updateGraduateExperiences = makeUpdateGraduateExperiences({ graduateRepository, userRepository, auditLogRepository });
  const updateGraduateCertificates = makeUpdateGraduateCertificates({ graduateRepository, userRepository, auditLogRepository, certificateFileStore });
  const uploadCertificateFile = makeUploadCertificateFile({ graduateRepository, certificateFileStore });
  const getCertificateFile = makeGetCertificateFile({ graduateRepository, certificateFileStore });
  const createRecommendation = makeCreateRecommendation({ recommendationRepository, graduateRepository });
  const moderateRecommendation = makeModerateRecommendation({ recommendationRepository });
  const listAllGraduates = makeListAllGraduates({ graduateRepository });
  const updateGraduateStatus = makeUpdateGraduateStatus({ graduateRepository });
  const listAdminEntityDefinitions = makeListAdminEntityDefinitions();
  const listAdminEntityRows = makeListAdminEntityRows({ adminEntityRepository });
  const createAdminEntity = makeCreateAdminEntity({ adminEntityRepository });
  const updateAdminEntity = makeUpdateAdminEntity({ adminEntityRepository });
  const setAdminEntityActive = makeSetAdminEntityActive({ adminEntityRepository });

  // --- Controladores ---
  const portalSession = assistantWeb || createPortalSession(pool);
  const assistantContext = assistantRuntime?.portal
    ? createAssistantWeb({ portalPool: pool, key: assistantRuntime.key }) : assistantWeb;
  const authController = makeAuthController({
    startSession: portalSession.startSession,
    endSession: portalSession.endSession,
    rotateAfterPasswordChange: !assistantWeb,
    registerUser,
    loginUser,
    getCurrentUser,
    changePassword,
    requestEmailVerification,
    verifyEmail,
    requestPasswordReset,
    resetPassword,
    userRepository,
  });
  const notificationController = makeNotificationController({ notificationService, pushService });
  const directoryController = makeDirectoryController({
    getDirectory,
    checkReadiness: async () => {
      const { rows } = await pool.query(`SELECT
        to_regclass('public.portal_sessions') IS NOT NULL
        AND EXISTS (SELECT 1 FROM schema_migrations WHERE name = '022_certificate_batch_leases.sql')
        AND to_regclass('public.private_messages') IS NOT NULL AS ready`);
      return rows[0]?.ready;
    },
    getPublicProfile,
    getOwnerCvProfile,
    getProfilePhoto,
    getCertificateFile,
    listTechnologies,
    listSoftSkills,
    listLanguages,
  });
  const profileController = makeProfileController({
    getMyProfile,
    updateGraduateProfile,
    updateVisibility,
    uploadProfilePhoto,
    getProfilePhoto,
    deleteProfilePhoto,
    updateGraduateTechnologies,
    updateGraduateSoftSkills,
    updateGraduateLanguages,
    updateGraduateProjects,
    updateGraduateExperiences,
    updateGraduateCertificates,
    uploadCertificateFile,
    moderationService,
  });
  const recommendationController = makeRecommendationController({ createRecommendation, moderateRecommendation });
  const adminController = makeAdminController({
    listAllGraduates,
    moderateRecommendation,
    updateGraduateStatus,
    listAdminEntityDefinitions,
    listAdminEntityRows,
    createAdminEntity,
    updateAdminEntity,
    setAdminEntityActive,
  });
  const postgraduateController = makePostgraduateController({
    postgraduateRepository,
    postgraduateImageStore,
  });
  const communityVoiceController = makeCommunityVoiceController({
    communityVoiceRepository,
    graduateRepository,
    userRepository,
    notificationRepository,
    emailService,
  });
  const communityHelpController = makeCommunityHelpController({
    communityVoiceRepository,
    graduateRepository,
    notificationRepository,
  });

  // --- Middlewares globales ---
  app.set("trust proxy", env.trustProxy ? 1 : false);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          connectSrc: ["'self'", "http:", "https:"],
          imgSrc: ["'self'", "data:", "blob:", "http:", "https:"],
          ...(assistantRuntime?.synthesis ? { mediaSrc: ["'self'", "blob:"] } : {}),
          upgradeInsecureRequests: null,
        },
      },
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        // Permitir solicitudes sin header Origin (como curl, proxies internos o carga directa)
        if (!origin) return callback(null, true);
        const configuredOrigins = env.corsOrigin ? env.corsOrigin.split(",").map((o) => o.trim()) : [];
        // Permitir orígenes configurados o redes locales (localhost, 10.x.x.x, 192.168.x.x, 172.16-31.x.x)
        const isLocalNetwork = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
        if (configuredOrigins.includes(origin) || (env.nodeEnv !== "production" && isLocalNetwork)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS no permitido para el origen: ${origin}`));
      },
      credentials: true,
    })
  );
  const normalJson = express.json({ limit: "50kb" });
  const bannerJson = express.json({ limit: "256kb" });
  app.use((req,res,next) => {
    if (req.path.startsWith("/api/certificate-studio/")) return next();
    if (/^\/api\/mensajes(?:\/|$)/i.test(req.path)) return next();
    if (assistantRuntime && req.path.startsWith("/api/asistente/")) return next();
    if (!req.path.startsWith("/api/banner-studio/admin/")) return normalJson(req,res,next);
    return bannerJson(req,res,error => error ? res.status(error.status === 413 ? 413 : 400).json({error:"Solicitud de Banner Studio inválida o demasiado grande."}) : next());
  });
  app.use(
    cookieSession({
      name: assistantWeb ? "alumni_lab_session" : "session",
      secret: env.sessionSecret,
      httpOnly: true,
      sameSite: "lax",
      secure: env.cookieSecure,
      maxAge: assistantWeb?.sessionMaxAge ?? PORTAL_SESSION_MAX_AGE,
    })
  );
  app.use(portalSession.checkExpiry);
  app.use(makeLoadUser(userRepository));

  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
  const registerLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
  const recommendationLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15 });
  const suggestionLimiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000, // 24 horas
    max: 2, // Límite de 2 envíos diarios por IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Has alcanzado el límite diario de 2 sugerencias por día desde esta dirección IP." },
  });

  app.use("/api/auth/login", loginLimiter);
  app.use("/api/auth/register", registerLimiter);
  app.use("/api/auth/forgot-password", registerLimiter);
  app.use("/api/auth/reset-password", loginLimiter);
  app.use("/api/graduates/:id/recommendations", recommendationLimiter);

  // --- Rutas API ---
  const certificateStudioRepo = new PgCertificateStudioRepository(pool, withTransaction, auditLogRepository);
  const certificateWorker = new CertificateBatchWorker(certificateStudioRepo, verificationBase);
  app.locals.certificateWorker = certificateWorker;

  app.use("/api/auth", authRoutes(authController));
  const bannerRepo = new PgBannerRepository(pool, withTransaction, auditLogRepository);
  const isolatedLab = assistantWeb && env.nodeEnv === "test"
    && env.db.database === "red_alumni_ai_ui" && env.db.user === "assistant_lab_ui";
  if (assistantRuntime?.actionStore && assistantContext && (isolatedLab || assistantRuntime.portal)) {
    const bannerConversation = assistantRuntime.service.skillTrialBuild ? new BannerConversation() : null;
    const tools = createToolCatalog({ runtime: assistantRuntime, bannerRepo,
      graduateRepo: graduateRepository, certificateRepo: certificateStudioRepo, listTechnologies, listLanguages,
      institutional: { async statistics() {
        const [career, programmes] = await Promise.all([communityVoiceRepository.getCareerRadiography(),
          postgraduateRepository.list({ limit: 1 })]);
        return { totalGraduates: career.totalGraduates, threshold: career.threshold ?? 5,
          trajectory: career.insufficientData ? null : career.graduatesWithExperiences,
          coverage: career.insufficientData ? null : career.coveragePercentage, activePostgraduates: programmes.total };
      } } });
    const engine = new ActionEngine({ tools, enabled: true, store: assistantRuntime.actionStore,
      saveDraft: (args, execution) => args.attachment
        ? bannerConversation.write(args, execution, (image, context) => bannerRepo.saveConfirmedImageDraft(args, image, context))
        : bannerRepo.saveConfirmedDraft(args, execution),
      reconcileDraft: (args, execution) => args.attachment
        ? bannerRepo.reconcileConfirmedImageDraft(args, execution) : bannerRepo.reconcileConfirmedDraft(args, execution),
      writers: {
        "graduate.apply_confirmed_changes": confirmedGraduateWriter({ withTransaction, audit: auditLogRepository,
          repositoryFor: client => new PgGraduateRepository(pool, { transactionClient: client }) }),
        "certificate.create_template_draft": confirmedCertificateWriter(certificateStudioRepo, false),
        "certificate.prepare_template_revision": confirmedCertificateWriter(certificateStudioRepo, true),
        "institutional.create_authorized_draft": institutionalWriter({ store: assistantRuntime.actionStore, withTransaction }),
        "visual.save_fixture": visualWriter({ bannerRepo, certificateRepo: certificateStudioRepo }),
        "banner.revise_draft": {
          matches: row => row.resource === row.args?.banner?.id && row.base_version === row.args?.version && row.base_version > 0,
          async save(row, execution) {
            const saved = await bannerRepo.saveConfirmedRevision({ ...row.args.banner, version: row.base_version }, execution);
            return { id: saved.id, version: saved.version, kind: "banner",
              route: "/admin?entity=banners&draft=" + encodeURIComponent(saved.id) };
          },
        },
      } });
    assistantRuntime.actions = { engine, orchestrator: new AgentOrchestrator(engine,
      id => assistantRuntime.catalogs.forScope("admin").agentVersions?.get(id),
      { log: event => assistantRuntime.service.log?.(event) }) };
    if (bannerConversation) {
      bannerConversation.connect(assistantRuntime.actions.orchestrator, engine);
      assistantRuntime.actions.bannerConversation = bannerConversation;
      assistantRuntime.actions.certificateConversation = new CertificateConversation(certificateStudioRepo);
    }
    if (assistantRuntime.service.skillConsumer) {
      assistantRuntime.service.skillProgramSource = async slugs => (await Promise.all(slugs.map(async slug =>
        knownPublicProgram(await postgraduateRepository.findBySlugOrId(slug, false), slug)))).filter(Boolean);
    }
  }
  if (assistantRuntime) app.use("/api/asistente", assistantRoutes(assistantRuntime, assistantContext, id => userRepository.findById(id)));
  app.use("/api/banner-studio", bannerRoutes(bannerRepo));
  app.use("/api/certificate-studio", certificateStudioRoutes(certificateStudioRepo, { worker: certificateWorker }));
  app.use("/api", publicRoutes({ directoryController, recommendationController, postgraduateController }));
  app.use("/api/me", meRoutes({ profileController }));
  app.use("/api/mensajes", privateMessageRoutes(new PgPrivateMessageRepository(pool, withTransaction, { pushService })));
  app.use("/api/notifications", notificationRoutes(notificationController));
  app.use("/api/admin", adminRoutes(adminController, profileController, postgraduateController));
  app.use("/api/voice", voiceRoutes(communityVoiceController, { suggestionLimiter }));
  app.use("/api/community-help", communityHelpRoutes(communityHelpController));

  // --- Frontend estatico y rutas limpias SPA ---
  const frontendDir = path.join(__dirname, "..", "..", "frontend");
  app.get("/", (req, res) => res.sendFile(path.join(frontendDir, "portada.html")));
  app.get("/directorio", (req, res) => res.sendFile(path.join(frontendDir, "index.html")));
  app.get("/fichapersonal", (req, res) => res.sendFile(path.join(frontendDir, "dashboard.html")));
  app.get("/perfil/:slug", (req, res) => res.sendFile(path.join(frontendDir, "perfil.html")));
  app.get("/posgrados", (req, res) => res.sendFile(path.join(frontendDir, "posgrados.html")));
  app.get("/posgrados/:slug", (req, res) => res.sendFile(path.join(frontendDir, "posgrado-detalle.html")));
  app.get("/comunidad", (req, res) => res.sendFile(path.join(frontendDir, "comunidad.html")));
  app.get("/comunidad/:id", (req, res) => res.sendFile(path.join(frontendDir, "comunidad.html")));
  app.get("/verificar-certificado", (req, res) => res.sendFile(path.join(frontendDir, "verificar-certificado.html")));
  app.get(["/mensajes", "/mensajes.html"], (req, res) => {
    const query = new URLSearchParams();
    if (req.query?.conversacion) query.set("conversacion", String(req.query.conversacion));
    if (req.query?.perfil) query.set("perfil_msg", String(req.query.perfil));
    if (req.query?.notif_read) query.set("notif_read", String(req.query.notif_read));
    const qs = query.toString();
    res.redirect(302, qs ? `/?${qs}` : "/");
  });

  // Solo los documentos del módulo necesitan worker local y compilación WASM.
  app.use((req, res, next) => {
    // Se evita modificar la CSP global del sistema. El proxy Nginx también define esta política.
    if (!["/banner-studio/studio.html", "/banner-studio/preview.html", "/portada.html"].includes(req.path)) return next();
    res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
    next();
  });
  app.use(express.static(frontendDir, {
    extensions: ["html"],
    setHeaders(res, filePath) {
      if (filePath.endsWith("sw.js") || filePath.endsWith("manifest.webmanifest")) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      }
      if (filePath.endsWith("manifest.webmanifest")) {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      }
    },
  }));

  app.use("/api", notFoundHandler);
  app.use(errorHandler);

  return app;
}
