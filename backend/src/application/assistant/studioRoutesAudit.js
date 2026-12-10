import { stat } from "node:fs/promises";

const pageAliases = {
  "/": "portada.html", "/directorio": "index.html", "/posgrados": "posgrados.html",
  "/comunidad": "comunidad.html", "/fichapersonal": "dashboard.html", "/verificar-certificado": "verificar-certificado.html",
};
const frontend = new URL("../../../../frontend/", import.meta.url);

export async function unavailableStudioRoutes(destinations, guides) {
  const checks = await Promise.all(destinations.map(async destination => {
    const pathname = destination.ruta.split("?")[0];
    const file = pageAliases[pathname] ?? pathname.slice(1);
    if (!/^[a-z0-9-]+\.html$/.test(file)) return [];
    let available = false;
    try { available = (await stat(new URL(file, frontend))).isFile(); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    if (available) return [];
    const modules = [...new Set(guides.filter(guide => guide.destino === destination.id).map(guide => guide.modulo))];
    return (modules.length ? modules : ["sin-modulo"]).map(module => ({ id: destination.id, module }));
  }));
  return checks.flat();
}
