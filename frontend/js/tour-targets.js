export const tourSurfaces = Object.freeze({
  ficha: ["graduados", "documento", "datos foto habilidades experiencias proyectos formacion revision guardado cv anadir-experiencia anadir-formacion"],
  banner: ["admin", "iframe_banner_studio", "inicio contenido fotografia botones apariencia dispositivos inactivo estado-fotografia estado-revision capas-biblioteca capas-movil"],
  certificado: ["admin", "documento", "galeria crear formato campos recursos qr previa guardar estado-galeria estado-editor"],
  excel: ["admin", "documento", "importar modelo archivo mapeo validar confirmar previa historial estado-importar estado-mapeo estado-validacion estado-resumen estado-emision"],
  directorio: ["publico", "documento", "buscar tecnologia aplicar"],
  registro: ["publico", "documento", "nombre continuar terminos"],
  verificacion: ["publico", "documento", "codigo formulario resultado"],
});

const routes = Object.freeze({
  ficha: "/fichapersonal", banner: "/admin.html?entity=banners",
  certificado: "/admin.html?entity=certificate-studio", excel: "/admin.html?entity=certificate-studio",
  directorio: "/directorio", registro: "/registro.html", verificacion: "/verificar-certificado",
});

export function anchorRoute(anchor) { return routes[anchor?.split(".")[0]] ?? null; }

export const tourStates = Object.freeze({
  "banner.contenido": "banner.contenido", "banner.fotografia": "banner.estado-fotografia", "banner.revision": "banner.estado-revision",
  "certificado.galeria": "certificado.estado-galeria", "certificado.editor": "certificado.estado-editor",
  "excel.importar": "excel.estado-importar", "excel.mapeo": "excel.estado-mapeo", "excel.validacion": "excel.estado-validacion",
  "excel.resumen": "excel.estado-resumen", "excel.emision": "excel.estado-emision",
});

export function allowsAnchor(anchor, scope, surface) {
  if (typeof anchor !== "string") return false;
  const [group, name, extra] = anchor.split(".");
  const rule = Object.hasOwn(tourSurfaces, group) && tourSurfaces[group];
  return Boolean(rule && extra === undefined && rule[0] === scope && rule[1] === surface && rule[2].split(" ").includes(name));
}
