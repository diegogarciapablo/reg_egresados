import { AppError, NotFoundError, ForbiddenError } from "../../../shared/errors/AppError.js";
import { assertProfileEligibility } from "../../../application/communityVoice/profileEligibility.js";

export function makeCommunityHelpController({
  communityVoiceRepository,
  graduateRepository,
  notificationRepository,
}) {
  return {
    async listRequests(req, res, next) {
      try {
        const {
          technologyId,
          category,
          isResolved,
          search,
          page = 1,
          limit = 20,
        } = req.query;

        const offset = (Number(page) - 1) * Number(limit);
        const resolvedBool =
          isResolved === "true" ? true : isResolved === "false" ? false : null;

        const result = await communityVoiceRepository.listHelpRequests({
          technologyId: technologyId || null,
          category: category || null,
          isResolved: resolvedBool,
          search: search || null,
          limit: Number(limit),
          offset,
        });

        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async getRequest(req, res, next) {
      try {
        const { id } = req.params;
        const request = await communityVoiceRepository.getHelpRequestById(id, true);
        if (!request) throw new NotFoundError("Consulta no encontrada");

        const answers = await communityVoiceRepository.getHelpRequestAnswers(id);
        res.json({ request, answers });
      } catch (err) {
        next(err);
      }
    },

    async createRequest(req, res, next) {
      try {
        if (!req.user) {
          throw new ForbiddenError("Debes iniciar sesión para publicar una consulta.");
        }

        const graduate = await graduateRepository.findByUserId(req.user.id);
        assertProfileEligibility(graduate, req.user);

        const { title, description, category = "tecnico", technologyIds = [] } = req.body;
        if (!title || !title.trim()) throw new AppError("El título de la consulta es obligatorio.");
        if (!description || !description.trim()) throw new AppError("La descripción es obligatoria.");

        const newRequest = await communityVoiceRepository.createHelpRequest({
          graduateId: graduate.id,
          title: title.trim(),
          description: description.trim(),
          category,
          technologyIds: Array.isArray(technologyIds) ? [...new Set(technologyIds)].slice(0, 3) : [],
        });

        res.status(201).json({
          success: true,
          message: "Consulta publicada con éxito en el foro de ayuda de la comunidad.",
          request: newRequest,
        });
      } catch (err) {
        next(err);
      }
    },

    async createAnswer(req, res, next) {
      try {
        if (!req.user) {
          throw new ForbiddenError("Debes iniciar sesión para responder consultas.");
        }

        const graduate = await graduateRepository.findByUserId(req.user.id);
        if (!graduate) {
          throw new ForbiddenError("Solo los egresados pueden publicar respuestas.");
        }

        const { id: requestId } = req.params;
        const { content } = req.body;
        if (!content || !content.trim()) {
          throw new AppError("El contenido de la respuesta no puede estar vacío.");
        }

        const request = await communityVoiceRepository.getHelpRequestById(requestId);
        if (!request) throw new NotFoundError("Consulta no encontrada");

        const answer = await communityVoiceRepository.createHelpAnswer({
          requestId,
          graduateId: graduate.id,
          content: content.trim(),
        });

        // Notificar al autor de la consulta si es un usuario distinto
        if (request.user_id && request.user_id !== req.user.id && notificationRepository) {
          try {
            await notificationRepository.create({
              userId: request.user_id,
              title: "Nueva respuesta en tu consulta",
              message: `${graduate.firstName} ${graduate.lastName} ha respondido a tu consulta "${request.title}".`,
              link: `/comunidad?tab=ayuda&id=${request.id}`,
              type: "info",
            });
          } catch (notifyErr) {
            console.error("Error al notificar al autor de la consulta:", notifyErr);
          }
        }

        res.status(201).json({
          success: true,
          message: "Respuesta publicada con éxito.",
          answer,
        });
      } catch (err) {
        next(err);
      }
    },

    async acceptAnswer(req, res, next) {
      try {
        if (!req.user) {
          throw new ForbiddenError("Debes iniciar sesión para marcar una respuesta.");
        }

        const graduate = await graduateRepository.findByUserId(req.user.id);
        if (!graduate) {
          throw new ForbiddenError("No se encontró tu perfil de egresado.");
        }

        const { id: requestId, answerId } = req.params;

        const result = await communityVoiceRepository.acceptHelpAnswer({
          requestId,
          answerId,
          authorGraduateId: graduate.id,
        });

        // Notificar al autor de la respuesta seleccionada
        if (result.answerAuthorGraduateId && notificationRepository) {
          try {
            const authorGrad = await graduateRepository.findById(result.answerAuthorGraduateId);
            if (authorGrad && authorGrad.userId && authorGrad.userId !== req.user.id) {
              await notificationRepository.create({
                userId: authorGrad.userId,
                title: "¡Respuesta seleccionada como solución!",
                message: `Tu respuesta en el foro de ayuda fue marcada como la solución útil. ¡Gracias por ayudar a la comunidad!`,
                link: `/comunidad?tab=ayuda&id=${requestId}`,
                type: "success",
              });
            }
          } catch (notifyErr) {
            console.error("Error al notificar al autor de la respuesta:", notifyErr);
          }
        }

        res.json({
          success: true,
          message: "Respuesta marcada como solución aceptada exitosamente.",
        });
      } catch (err) {
        next(err);
      }
    },
  };
}
