import { ForbiddenError } from "../../../shared/errors/AppError.js";

export function privatePortalRequest(req, res, next) {
  res.set("Cache-Control", "private, no-store");
  const fetchSite = req.get("Sec-Fetch-Site");
  const origin = req.get("Origin");
  const read = req.method === "GET" || req.method === "HEAD";
  // Browser metadata compares the full origin even when the proxy strips the local port.
  const foreign = fetchSite
    ? fetchSite !== "same-origin" && !(read && fetchSite === "none" && !origin)
    : origin && origin !== `${req.protocol}://${req.get("Host")}`;
  if (foreign) return next(new ForbiddenError("Solicitud fuera del portal."));
  return next();
}
