import { NotFoundError, AppError } from "../../../shared/errors/AppError.js";

export function makePostgraduateController({ postgraduateRepository, postgraduateImageStore }) {
  return {
    async list(req, res, next) {
      try {
        const { type, status, technology, search, page, limit, includeInactive } = req.query;
        const allowInactive = req.user?.role === "admin" && Boolean(includeInactive);
        const result = await postgraduateRepository.list({
          type,
          status,
          technology,
          search,
          page: Number(page) || 1,
          limit: Number(limit) || 12,
          includeInactive: allowInactive,
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async getBySlug(req, res, next) {
      try {
        const { slugOrId } = req.params;
        const program = await postgraduateRepository.findBySlugOrId(slugOrId, req.user?.role === "admin");
        if (!program) {
          throw new NotFoundError("Programa de posgrado no encontrado");
        }
        res.json(program);
      } catch (err) {
        next(err);
      }
    },

    async serveImage(req, res, next) {
      try {
        const { filename } = req.params;
        const { buffer, contentType } = await postgraduateImageStore.read(filename);
        res.set({
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400, stale-while-revalidate=43200",
          "X-Content-Type-Options": "nosniff",
        });
        res.send(buffer);
      } catch (err) {
        next(err);
      }
    },

    async create(req, res, next) {
      try {
        const created = await postgraduateRepository.create(req.body, req.session?.userId);
        res.status(201).json({
          message: "Programa de posgrado creado exitosamente.",
          program: created,
        });
      } catch (err) {
        next(err);
      }
    },

    async update(req, res, next) {
      try {
        const { id } = req.params;
        const updated = await postgraduateRepository.update(id, req.body);
        res.json({
          message: "Programa de posgrado actualizado.",
          program: updated,
        });
      } catch (err) {
        next(err);
      }
    },

    async uploadImage(req, res, next) {
      try {
        const { id } = req.params;
        if (!req.file) {
          throw new AppError("Debes seleccionar una imagen para subir.", 400);
        }

        const { imageUrl, filename } = await postgraduateImageStore.save(req.file);
        const imageType = req.body.imageType || "module";
        const title = req.body.title || req.file.originalname || null;
        const description = req.body.description || null;
        const displayOrder = Number(req.body.displayOrder) || 0;

        const record = await postgraduateRepository.addImage(id, {
          imageUrl,
          imageType,
          title,
          description,
          displayOrder,
        });

        res.status(201).json({
          message: "Imagen agregada exitosamente al programa.",
          image: record,
        });
      } catch (err) {
        next(err);
      }
    },

    async deleteImage(req, res, next) {
      try {
        const { imageId } = req.params;
        const deleted = await postgraduateRepository.deleteImage(imageId);
        if (deleted?.image_url) {
          const filename = deleted.image_url.split("/").pop();
          if (filename) {
            await postgraduateImageStore.delete(filename);
          }
        }
        res.json({ message: "Imagen eliminada.", deleted });
      } catch (err) {
        next(err);
      }
    },

    async notify(req, res, next) {
      try {
        const { id } = req.params;
        const { customTitle, customMessage } = req.body || {};
        const result = await postgraduateRepository.notifyGraduates(id, { customTitle, customMessage });
        res.json({
          message: `Se enviaron ${result.totalNotified} notificaciones a los graduados registrados.`,
          result,
        });
      } catch (err) {
        next(err);
      }
    },
  };
}
