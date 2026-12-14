import { AppError } from "../../shared/errors/AppError.js";

export async function validateCertificateAttachments(graduate, certificates, previous, store) {
  const prefix = `/api/graduates/certificates/${graduate.id}/`;
  const existing = new Set(previous.map(cert => cert.file_url));
  for (const cert of certificates) {
    if (!cert.fileUrl?.startsWith("/api/")) continue;
    if (!cert.fileUrl.startsWith(prefix)
        || (!existing.has(cert.fileUrl) && !await store.read(graduate.id, cert.fileUrl.slice(prefix.length)))) {
      throw new AppError("El adjunto no pertenece a esta ficha.");
    }
  }
}
