import { AppError, NotFoundError, ForbiddenError } from "../../../shared/errors/AppError.js";
import { assertProfileEligibility, checkProfileEligibility } from "../../../application/communityVoice/profileEligibility.js";

export function makeCommunityVoiceController({
  communityVoiceRepository,
  graduateRepository,
  userRepository,
  notificationRepository,
}) {
  return {
    // ------------------------------------------
    // Buzón de opiniones y Pulso
    // ------------------------------------------
    async submitSuggestion(req, res, next) {
      try {
        const {
          isAnonymous = false,
          category = "general",
          aspectCurriculum,
          aspectFaculty,
          aspectInternships,
          aspectFacilities,
          aspectAdminProcesses,
          whatToKeep,
          whatToChange,
          wantsResponse = false,
          contactEmail,
        } = req.body;

        if (!whatToKeep || !whatToKeep.trim()) {
          throw new AppError("Debes indicar qué aspectos mantendrías en la carrera.");
        }
        if (!whatToChange || !whatToChange.trim()) {
          throw new AppError("Debes indicar qué aspectos propones mejorar o cambiar.");
        }

        let resolvedEmail = contactEmail || null;
        let resolvedUserId = req.user ? req.user.id : null;

        if (wantsResponse) {
          if (!resolvedUserId && !resolvedEmail) {
            throw new AppError("Para solicitar una respuesta debes iniciar sesión o indicar un correo de contacto válido.");
          }
          if (resolvedUserId && !resolvedEmail && req.user.email) {
            resolvedEmail = req.user.email;
          }
        }

        const suggestion = await communityVoiceRepository.createSuggestion({
          userId: resolvedUserId,
          isAnonymous: Boolean(isAnonymous),
          category: category || "general",
          aspectCurriculum: aspectCurriculum ? Number(aspectCurriculum) : null,
          aspectFaculty: aspectFaculty ? Number(aspectFaculty) : null,
          aspectInternships: aspectInternships ? Number(aspectInternships) : null,
          aspectFacilities: aspectFacilities ? Number(aspectFacilities) : null,
          aspectAdminProcesses: aspectAdminProcesses ? Number(aspectAdminProcesses) : null,
          whatToKeep: whatToKeep.trim(),
          whatToChange: whatToChange.trim(),
          wantsResponse: Boolean(wantsResponse),
          contactEmail: resolvedEmail,
        });

        res.status(201).json({
          success: true,
          message: "Tu sugerencia ha sido enviada al buzón con éxito. ¡Gracias por contribuir a la carrera!",
          suggestionId: suggestion.id,
        });
      } catch (err) {
        next(err);
      }
    },

    async listSuggestions(req, res, next) {
      try {
        const { status, page = 1, limit = 50 } = req.query;
        const offset = (Number(page) - 1) * Number(limit);
        const data = await communityVoiceRepository.listSuggestions({
          status: status || null,
          limit: Number(limit),
          offset,
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    },

    async updateSuggestion(req, res, next) {
      try {
        const { id } = req.params;
        const { status, adminNotes, rejectionReason } = req.body;
        const updated = await communityVoiceRepository.updateSuggestion(id, {
          status,
          adminNotes,
          rejectionReason,
        });
        if (!updated) throw new NotFoundError("Sugerencia no encontrada");
        res.json({ success: true, suggestion: updated });
      } catch (err) {
        next(err);
      }
    },

    async getCareerPulse(req, res, next) {
      try {
        const stats = await communityVoiceRepository.getCareerPulseStats();
        res.json(stats);
      } catch (err) {
        next(err);
      }
    },

    // ------------------------------------------
    // Propuestas de la comunidad
    // ------------------------------------------
    async listProposals(req, res, next) {
      try {
        const { status, sort } = req.query;
        const currentUserId = req.user ? req.user.id : null;
        const proposals = await communityVoiceRepository.listProposals({
          status: status || null,
          currentUserId,
          sort: sort || "votes",
        });
        res.json({ proposals });
      } catch (err) {
        next(err);
      }
    },

    async getProposal(req, res, next) {
      try {
        const { id } = req.params;
        const currentUserId = req.user ? req.user.id : null;
        const proposal = await communityVoiceRepository.getProposalById(id, currentUserId);
        if (!proposal) throw new NotFoundError("Propuesta no encontrada");
        res.json({ proposal });
      } catch (err) {
        next(err);
      }
    },

    async voteProposal(req, res, next) {
      try {
        if (!req.user) {
          throw new ForbiddenError("Debes iniciar sesión para apoyar propuestas.");
        }

        const { id } = req.params;
        const proposal = await communityVoiceRepository.getProposalById(id);
        if (!proposal) throw new NotFoundError("Propuesta no encontrada");

        // 1. Validar completitud de perfil (40% y verificado)
        const graduate = await graduateRepository.findByUserId(req.user.id);
        assertProfileEligibility(graduate, req.user);

        // 2. Validar voto semanal
        const { hasVoted, lastVoteAt } = await communityVoiceRepository.hasUserVotedThisWeek(id, req.user.id);
        if (hasVoted) {
          return res.status(400).json({
            error: "Ya has apoyado esta propuesta esta semana. Podrás votar nuevamente transcurridos 7 días desde tu último voto.",
            lastVoteAt,
          });
        }

        // 3. Registrar voto
        const newVotesCount = await communityVoiceRepository.voteProposal(id, req.user.id);

        res.json({
          success: true,
          message: "¡Gracias por apoyar esta iniciativa! Tu voto ha sido contabilizado.",
          votesCount: newVotesCount,
        });
      } catch (err) {
        next(err);
      }
    },

    async createProposal(req, res, next) {
      try {
        const {
          originSuggestionId,
          title,
          description,
          category = "academico",
          viabilityTag = "carrera",
          status = "open",
        } = req.body;

        if (!title || !title.trim()) throw new AppError("El título de la propuesta es obligatorio");
        if (!description || !description.trim()) throw new AppError("La descripción es obligatoria");

        const proposal = await communityVoiceRepository.createProposal({
          originSuggestionId: originSuggestionId || null,
          title: title.trim(),
          description: description.trim(),
          category,
          viabilityTag,
          status,
        });

        res.status(201).json({ success: true, proposal });
      } catch (err) {
        next(err);
      }
    },

    async updateProposal(req, res, next) {
      try {
        const { id } = req.params;
        const {
          title,
          description,
          category,
          viabilityTag,
          status,
          officialResponse,
        } = req.body;

        const result = await communityVoiceRepository.updateProposal(id, {
          title,
          description,
          category,
          viabilityTag,
          status,
          officialResponse,
        });

        if (!result) throw new NotFoundError("Propuesta no encontrada");

        // Si cambió a implementada, notificar a los votantes
        if (result.wasJustImplemented && notificationRepository) {
          const voterUserIds = await communityVoiceRepository.getProposalVoterUserIds(id);
          for (const voterUserId of voterUserIds) {
            try {
              await notificationRepository.create({
                userId: voterUserId,
                title: "¡Propuesta implementada!",
                message: `La propuesta "${result.updatedProposal.title}" que apoyaste ha sido implementada por la carrera.`,
                link: "/comunidad?tab=propuestas",
                type: "success",
              });
            } catch (notifyErr) {
              console.error("Error al notificar al votante:", notifyErr);
            }
          }
        }

        res.json({ success: true, proposal: result.updatedProposal });
      } catch (err) {
        next(err);
      }
    },

    // ------------------------------------------
    // Radiografía laboral pasiva
    // ------------------------------------------
    async getRadiography(req, res, next) {
      try {
        const radiography = await communityVoiceRepository.getCareerRadiography();
        res.json(radiography);
      } catch (err) {
        next(err);
      }
    },

    // ------------------------------------------
    // Consulta de elegibilidad del usuario logueado
    // ------------------------------------------
    async getMyEligibility(req, res, next) {
      try {
        if (!req.user) {
          return res.json({ eligible: false, reason: "No has iniciado sesión." });
        }
        const graduate = await graduateRepository.findByUserId(req.user.id);
        const eligibility = checkProfileEligibility(graduate, req.user);
        res.json(eligibility);
      } catch (err) {
        next(err);
      }
    },
  };
}
