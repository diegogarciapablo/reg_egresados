import { carouselOptions as initialCarouselOptions, ACTION_DESTINATIONS } from "./banners.data.js";
import { decodeImage, encodeCanvas, imageCanvas, isSvg, sanitizeSvg, svgMetricsText } from "./image-media.js";
import { validateCustomActions } from "./banner-actions.js";
export { ACTION_DESTINATIONS };

// Configuración global predeterminada
export const defaultSettings = {
  autoplay: false,
  intervalMs: initialCarouselOptions.intervalMs ?? 10000,
  fadeDurationMs: 1080,
  defaultAnimation: "rise",
  defaultOverlayOpacity: 0.70,
};

// Medios predeterminados basados en los 6 banners originales
export const builtinMediaList = [
  { id: "builtin-1", name: "Banner 01 - Orgullo Universitario", desktopImage: "/banner-studio/assets/images/banner-01.webp", mobileImage: "/banner-studio/assets/images/banner-01-mobile.webp", format: "image/webp", dimensions: "1672 × 941", sizeText: "171.1 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-01-tablet.webp", isResponsivePackage: true, desktopWidth: 1672, desktopHeight: 941, desktopSize: 175168, tabletWidth: 1280, tabletHeight: 720, tabletSize: 100664, mobileWidth: 1080, mobileHeight: 608, mobileSize: 77276 },
  { id: "builtin-2", name: "Banner 02 - Inserción Laboral", desktopImage: "/banner-studio/assets/images/banner-02.webp", mobileImage: "/banner-studio/assets/images/banner-02-mobile.webp", format: "image/webp", dimensions: "1672 × 941", sizeText: "122.1 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-02-tablet.webp", isResponsivePackage: true, desktopWidth: 1672, desktopHeight: 941, desktopSize: 124998, tabletWidth: 1280, tabletHeight: 720, tabletSize: 61252, mobileWidth: 1080, mobileHeight: 608, mobileSize: 44058 },
  { id: "builtin-3", name: "Banner 03 - Empresas y Comunidad", desktopImage: "/banner-studio/assets/images/banner-03.webp", mobileImage: "/banner-studio/assets/images/banner-03-mobile.webp", format: "image/webp", dimensions: "1671 × 941", sizeText: "142.3 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-03-tablet.webp", isResponsivePackage: true, desktopWidth: 1671, desktopHeight: 941, desktopSize: 145750, tabletWidth: 1280, tabletHeight: 721, tabletSize: 77276, mobileWidth: 1080, mobileHeight: 608, mobileSize: 57816 },
  { id: "builtin-4", name: "Banner 04 - Identidad Profesional", desktopImage: "/banner-studio/assets/images/banner-04.webp", mobileImage: "/banner-studio/assets/images/banner-04-mobile.webp", format: "image/webp", dimensions: "1672 × 941", sizeText: "142.2 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-04-tablet.webp", isResponsivePackage: true, desktopWidth: 1672, desktopHeight: 941, desktopSize: 145640, tabletWidth: 1280, tabletHeight: 720, tabletSize: 75006, mobileWidth: 1080, mobileHeight: 608, mobileSize: 55218 },
  { id: "builtin-5", name: "Banner 05 - Formación Continua", desktopImage: "/banner-studio/assets/images/banner-05.webp", mobileImage: "/banner-studio/assets/images/banner-05-mobile.webp", format: "image/webp", dimensions: "1671 × 941", sizeText: "154.5 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-05-tablet.webp", isResponsivePackage: true, desktopWidth: 1671, desktopHeight: 941, desktopSize: 158248, tabletWidth: 1280, tabletHeight: 721, tabletSize: 83140, mobileWidth: 1080, mobileHeight: 608, mobileSize: 61936 },
  { id: "builtin-6", name: "Banner 06 - Raíces y Pertenencia", desktopImage: "/banner-studio/assets/images/banner-06.webp", mobileImage: "/banner-studio/assets/images/banner-06-mobile.webp", format: "image/webp", dimensions: "1670 × 941", sizeText: "205.1 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-06-tablet.webp", isResponsivePackage: true, desktopWidth: 1670, desktopHeight: 941, desktopSize: 209984, tabletWidth: 1280, tabletHeight: 721, tabletSize: 163380, mobileWidth: 1080, mobileHeight: 609, mobileSize: 123438 },
  { id: "builtin-7", name: "Banner 07 - Certificación Digital", desktopImage: "/banner-studio/assets/images/banner-07.webp", mobileImage: "/banner-studio/assets/images/banner-07-mobile.webp", format: "image/webp", dimensions: "1672 × 941", sizeText: "72.8 KB", isBuiltin: true, tabletImage: "/banner-studio/assets/images/banner-07-tablet.webp", isResponsivePackage: true, desktopWidth: 1672, desktopHeight: 941, desktopSize: 74588, tabletWidth: 1024, tabletHeight: 960, tabletSize: 39780, mobileWidth: 864, mobileHeight: 1080, mobileSize: 50510 },
];

// Registro en memoria de URLs de objetos creadas para revocación limpia
const activeObjectUrls = new Set();

function objectUrl(blob) {
  const url = URL.createObjectURL(blob);
  activeObjectUrls.add(url);
  return url;
}

function persistentImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value, location.href);
    return url.origin === location.origin && /^https?:$/.test(url.protocol) ? value : "";
  } catch {
    return "";
  }
}

function usableBlob(value) {
  return value instanceof Blob && value.size > 0;
}

export function revokeAllMediaUrls() {
  for (const url of activeObjectUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch (_) {}
  }
  activeObjectUrls.clear();
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", event => {
    if (!event.persisted) revokeAllMediaUrls();
  });
}

/**
 * Resuelve las URLs de imágenes para un banner. Si tiene Blobs, genera Object URLs controladas.
 * @param {object} banner
 * @returns {object} Copia del banner con URLs listas para consumo
 */
export function resolveBannerMedia(banner, libraryItem, libraryMap) {
  if (!banner) return banner;
  const copy = { ...banner };
  const rawDesktopBlob = usableBlob(copy.desktopBlob) ? copy.desktopBlob : libraryItem?.desktopBlob;
  const rawTabletBlob = usableBlob(copy.tabletBlob) ? copy.tabletBlob : libraryItem?.tabletBlob;
  const rawMobileBlob = usableBlob(copy.mobileBlob) ? copy.mobileBlob : libraryItem?.mobileBlob;
  const rawSvgBlob = usableBlob(copy.svgBlob) ? copy.svgBlob : libraryItem?.svgBlob;
  const hasSvgVariant = usableBlob(rawSvgBlob);
  const svgPublishable = hasSvgVariant && (copy.svgPublishable ?? libraryItem?.svgPublishable) !== false;

  copy.hasSvgVariant = hasSvgVariant;
  copy.svgPublishable = svgPublishable;
  copy.svgBlob = rawSvgBlob ?? null;
  copy.svgImage = hasSvgVariant ? objectUrl(rawSvgBlob) : persistentImage(libraryItem?.svgImage || copy.svgImage);
  copy.isResponsivePackage = Boolean(
    copy.isResponsivePackage ||
      libraryItem?.isResponsivePackage ||
      (rawDesktopBlob && rawMobileBlob && (rawTabletBlob || hasSvgVariant))
  );

  const pref = copy.preferredVariant || "auto";
  const wantsSvg = pref === "svg";
  if (wantsSvg && svgPublishable) {
    copy.activeVariant = "svg";
    copy.svgFallbackActive = false;
    copy.desktopBlob = rawSvgBlob;
    copy.tabletBlob = null;
    copy.mobileBlob = null;
    copy.desktopImage = copy.svgImage;
    copy.tabletImage = copy.svgImage;
    copy.mobileImage = copy.svgImage;
  } else {
    copy.activeVariant = wantsSvg && hasSvgVariant && !svgPublishable ? "webp-fallback" : pref;
    copy.svgFallbackActive = Boolean(wantsSvg && !svgPublishable);

    const deskUrl = usableBlob(rawDesktopBlob)
      ? objectUrl(rawDesktopBlob)
      : persistentImage(libraryItem?.desktopImage) || persistentImage(copy.desktopImage);
    const tabUrl = usableBlob(rawTabletBlob)
      ? objectUrl(rawTabletBlob)
      : persistentImage(libraryItem?.tabletImage) || persistentImage(copy.tabletImage);
    const mobUrl = usableBlob(rawMobileBlob)
      ? objectUrl(rawMobileBlob)
      : persistentImage(libraryItem?.mobileImage) || persistentImage(copy.mobileImage);

    if (pref === "desktop") {
      copy.desktopBlob = rawDesktopBlob ?? null;
      copy.tabletBlob = null;
      copy.mobileBlob = null;
      copy.desktopImage = deskUrl;
      copy.tabletImage = deskUrl;
      copy.mobileImage = deskUrl;
    } else if (pref === "tablet" && (tabUrl || rawTabletBlob)) {
      copy.desktopBlob = rawTabletBlob ?? rawDesktopBlob ?? null;
      copy.tabletBlob = rawTabletBlob ?? null;
      copy.mobileBlob = null;
      copy.desktopImage = tabUrl || deskUrl;
      copy.tabletImage = tabUrl || deskUrl;
      copy.mobileImage = tabUrl || deskUrl;
    } else if (pref === "mobile" && (mobUrl || rawMobileBlob)) {
      copy.desktopBlob = rawMobileBlob ?? rawDesktopBlob ?? null;
      copy.tabletBlob = null;
      copy.mobileBlob = rawMobileBlob ?? null;
      copy.desktopImage = mobUrl || deskUrl;
      copy.tabletImage = mobUrl || deskUrl;
      copy.mobileImage = mobUrl || deskUrl;
    } else {
      copy.desktopBlob = rawDesktopBlob ?? null;
      copy.tabletBlob = rawTabletBlob ?? null;
      copy.mobileBlob = rawMobileBlob ?? null;
      copy.desktopImage = deskUrl;
      copy.tabletImage = tabUrl;
      copy.mobileImage = mobUrl;
    }
  }

  if (libraryItem) {
    copy.desktopWidth = copy.desktopWidth || libraryItem.desktopWidth;
    copy.desktopHeight = copy.desktopHeight || libraryItem.desktopHeight;
    copy.desktopSize = copy.desktopSize || libraryItem.desktopSize;
    copy.tabletWidth = copy.tabletWidth || libraryItem.tabletWidth;
    copy.tabletHeight = copy.tabletHeight || libraryItem.tabletHeight;
    copy.tabletSize = copy.tabletSize || libraryItem.tabletSize;
    copy.mobileWidth = copy.mobileWidth || libraryItem.mobileWidth;
    copy.mobileHeight = copy.mobileHeight || libraryItem.mobileHeight;
    copy.mobileSize = copy.mobileSize || libraryItem.mobileSize;
    copy.svgWidth = copy.svgWidth || libraryItem.svgWidth;
    copy.svgHeight = copy.svgHeight || libraryItem.svgHeight;
    copy.svgSize = copy.svgSize || libraryItem.svgSize;
  }

  // Resolver elementos gráficos adicionales (capas) si existen
  if (Array.isArray(copy.graphicLayers) && copy.graphicLayers.length > 0) {
    copy.graphicLayers = copy.graphicLayers.map(layer => {
      const layerCopy = { ...layer };
      const libLayerItem = layerCopy.mediaId && libraryMap ? libraryMap.get(layerCopy.mediaId) : null;
      const layerBlob = usableBlob(layerCopy.blob)
        ? layerCopy.blob
        : usableBlob(libLayerItem?.desktopBlob)
          ? libLayerItem.desktopBlob
          : null;
      layerCopy.blob = layerBlob;
      layerCopy.src = usableBlob(layerBlob)
        ? objectUrl(layerBlob)
        : persistentImage(libLayerItem?.desktopImage) || persistentImage(layerCopy.src);
      return layerCopy;
    });
  }

  if (!copy.mediaType) {
    const hasImageReference =
      copy.desktopImage || copy.mobileImage || copy.mediaId || banner.desktopImage || banner.mobileImage;
    copy.mediaType = hasImageReference ? "image" : "placeholder";
  }

  return copy;
}

// Repositorio compartido. No usa IndexedDB ni fallback local de publicaciones.
const BASE = "/api/banner-studio";
const versions = new Map();
let settingsVersion;
async function request(path, {method="GET", body}={}) {
  const isForm = body instanceof FormData;
  const response = await fetch(BASE+path, {method, credentials:"same-origin", cache:"no-store", headers:{"X-Banner-Studio":"1", ...(body && !isForm ? {"Content-Type":"application/json"} : {})}, body:body ? (isForm ? body : JSON.stringify(body)) : undefined});
  const data=await response.json().catch(()=>null);
  if(!response.ok) throw new Error(data?.error || `Banner Studio: HTTP ${response.status}`);
  return data;
}
export async function getPublicData(){return request("/public");}
export async function getAllBanners({resolveMedia=true,activeOnly=false}={}) {
  if(activeOnly) return getActiveBanners();
  const list=await request("/admin/banners");
  list.forEach(b=>versions.set(b.id,b.version));
  if(!resolveMedia)return list;
  const media=new Map((await getMediaList()).map(m=>[m.id,m]));
  return list.map(b=>resolveBannerMedia(b,media.get(b.mediaId),media));
}
export async function getActiveBanners(){return (await getPublicData()).banners;}
export async function getBannerById(id,resolveMedia=true){return (await getAllBanners({resolveMedia})).find(b=>b.id===id)??null;}
function cleanData(data){return JSON.parse(JSON.stringify(data, (key,value)=>value instanceof Blob || /^(?:desktopBlob|tabletBlob|mobileBlob|svgBlob|originalSvg|blob)$/.test(key) ? undefined : value));}
export async function saveBanner(banner,{createOnly=false}={}){
  validateCustomActions(banner);
  const data=cleanData(banner);
  if(typeof data.title === "string") data.title=[data.title, data.titleAccent||""];
  if(data.secondaryEnabled === false) data.secondaryButton=null;
  // Solo se guardan referencias persistentes, no URLs blob: ni imágenes sin subir.
  for(const k of ["desktopImage","tabletImage","mobileImage"]){if(data[k]?.startsWith("blob:"))throw new Error("Guarda primero la fotografía en la biblioteca.");}
  for(const l of data.graphicLayers||[]){if(l.src?.startsWith("blob:"))throw new Error("Guarda primero la capa en la biblioteca.");}
  if(!createOnly) data.version=banner.version??versions.get(data.id);
  return request(createOnly?"/admin/banners":"/admin/banners/"+encodeURIComponent(data.id),{method:createOnly?"POST":"PUT",body:{banner:data}});
}
export async function deleteBanner(id){return request("/admin/banners/"+encodeURIComponent(id),{method:"DELETE",body:{version:versions.get(id)}});}
export async function duplicateBanner(id){const b=await getBannerById(id,false);if(!b)throw new Error("Banner no encontrado.");const copy={...b,id:b.id.slice(0,58)+"-copia-"+crypto.getRandomValues(new Uint32Array(1))[0].toString(36),title:[b.title[0]+" (Copia)",b.title[1]],active:false,order:9999};delete copy.version;await saveBanner(copy,{createOnly:true});return copy;}
export async function reorderBanners(ids){return request("/admin/order",{method:"PUT",body:{ids,versions:Object.fromEntries(ids.map(id=>[id,versions.get(id)]))}});}
export async function toggleBannerActive(id,active){return request("/admin/banners/"+encodeURIComponent(id)+"/active",{method:"PATCH",body:{active,version:versions.get(id)}});}
export async function resetToDefaultBanners(){throw new Error("La restauración global no está permitida.");}
export async function getSettings(){const s=await request("/admin/settings");settingsVersion=s.version;return {...defaultSettings,...s};}
export async function saveSettings(settings){return request("/admin/settings",{method:"PUT",body:{...settings,version:settingsVersion}});}
export async function getMediaList(){return [...builtinMediaList,...await request("/admin/media")];}
export async function saveMediaItem(item){
  const form=new FormData();form.append("name",String(item.name||"Imagen").slice(0,200));
  for(const key of ["desktop","tablet","mobile"]){
    let blob=item[key+"Blob"];
    if(!usableBlob(blob))continue;
    // SVG continúa disponible en el conversor para descarga. En el servidor
    // solo se publican imágenes rasterizadas para no ejecutar XML no confiable.
    if(isSvg(blob)){const sanitized=await sanitizeSvg(blob);const img=await decodeImage(sanitized.blob);blob=await encodeCanvas(imageCanvas(img,key==="desktop"?1920:key==="tablet"?1280:1080),"image/webp",.90);}
    if(!["image/webp","image/png"].includes(blob.type)){const img=await decodeImage(blob);blob=await encodeCanvas(imageCanvas(img,1920),"image/webp",.88);}
    if(blob.size>3*1024*1024){const img=await decodeImage(blob);blob=await encodeCanvas(imageCanvas(img,key==="desktop"?1920:key==="tablet"?1280:1080),"image/webp",.85);}
    if(blob.size>3*1024*1024)throw new Error("La variante supera 3 MB. Reduce la resolución.");
    form.append(key,blob,key+(blob.type==="image/png"?".png":".webp"));
  }
  if(!form.has("desktop"))throw new Error("Falta la imagen principal.");
  return request("/admin/media",{method:"POST",body:form});
}
export async function checkMediaUsage(id){if(id.startsWith("builtin-"))return [];return request("/admin/media/"+encodeURIComponent(id)+"/usage");}
export async function deleteMediaItem(id){if(id.startsWith("builtin-"))throw new Error("No se pueden eliminar imágenes institucionales.");return request("/admin/media/"+encodeURIComponent(id),{method:"DELETE"});}
async function publishableSvg(file, options) {
  const svg = await sanitizeSvg(file, options);
  if (!svg.publishable) {
    throw Object.assign(new Error("El SVG es seguro, pero supera el presupuesto de rendimiento del carrusel. " +
      svgMetricsText(svg.metrics)), { code: "svg-publication", svg });
  }
  return svg;
}

export async function prepareLibraryImage(file, strategy) {
  if (!isSvg(file)) return optimizeImageInBrowser(file);
  const svg = strategy === "webp" ? await sanitizeSvg(file) : await publishableSvg(file, { optimize: strategy === "optimize" });
  const image = await decodeImage(svg.blob);
  const baseName = (file.name || "imagen.svg").replace(/\.svg$/i, "");
  const original = strategy ? { originalSvg: file, originalSvgName: file.name || baseName + ".svg" } : {};
  if (strategy === "webp") {
    const desktop = imageCanvas(image, 1920);
    const desktopBlob = await encodeCanvas(desktop, "image/webp", .94);
    const mobile = imageCanvas(image, 1280);
    const mobileBlob = await encodeCanvas(mobile, "image/webp", .9);
    return {
      ...original,
      name: baseName + ".webp",
      format: desktopBlob.type,
      desktopBlob,
      desktopWidth: desktop.width,
      desktopHeight: desktop.height,
      desktopSize: desktopBlob.size,
      mobileBlob,
      mobileWidth: mobile.width,
      mobileHeight: mobile.height,
      mobileSize: mobileBlob.size,
    };
  }
  return {
    ...original,
    name: strategy === "optimize" ? baseName + "-optimizado.svg" : file.name,
    format: svg.blob.type,
    desktopBlob: svg.blob,
    desktopWidth: image.naturalWidth,
    desktopHeight: image.naturalHeight,
    desktopSize: svg.blob.size,
    complexityWarning: svg.warning,
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar o decodificar la imagen."));
    img.src = src;
  });
}

function renderCanvasToWebp(img, width, height, quality) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: false });
    if (!ctx) return reject(new Error("No se pudo inicializar el contexto 2D de Canvas."));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Fallo al exportar Canvas a formato WebP."));
      resolve(blob);
    }, "image/webp", quality);
  });
}

/**
 * Optimiza una imagen directamente en el navegador generando versiones de escritorio y móvil en WebP.
 * @param {File|Blob} file
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function optimizeImageInBrowser(
  file,
  { desktopQuality = 0.88, tabletQuality = 0.86, mobileQuality = 0.85 } = {}
) {
  const validTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!validTypes.includes(file.type)) {
    throw new Error("Formato no compatible. Por favor suba una imagen PNG, JPG o WebP.");
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error("El archivo excede el tamaño máximo permitido de 20 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  let img;
  try {
    img = await loadImage(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  if (!origW || !origH) {
    throw new Error("Dimensiones de imagen no válidas.");
  }

  const longest = Math.max(origW, origH);

  // 1. Escritorio (lado mayor máximo 1920 px sin ampliar)
  const deskScale = Math.min(1.0, 1920 / longest);
  const deskW = Math.max(1, Math.round(origW * deskScale));
  const deskH = Math.max(1, Math.round(origH * deskScale));
  const desktopBlob = await renderCanvasToWebp(img, deskW, deskH, desktopQuality);

  // 2. Tablet (lado mayor máximo 1280 px sin ampliar)
  const tabScale = Math.min(1.0, 1280 / longest);
  const tabW = Math.max(1, Math.round(origW * tabScale));
  const tabH = Math.max(1, Math.round(origH * tabScale));
  const tabletBlob = await renderCanvasToWebp(img, tabW, tabH, tabletQuality);

  // 3. Móvil (lado mayor máximo 1080 px sin ampliar)
  const mobScale = Math.min(1.0, 1080 / longest);
  const mobW = Math.max(1, Math.round(origW * mobScale));
  const mobH = Math.max(1, Math.round(origH * mobScale));
  const mobileBlob = await renderCanvasToWebp(img, mobW, mobH, mobileQuality);

  const baseStem = (file.name || "imagen").replace(/\.[^/.]+$/, "");
  const cleanName = baseStem + ".webp";

  return {
    name: cleanName,
    packageTitle: baseStem,
    isResponsivePackage: true,
    format: "image/webp",
    origWidth: origW,
    origHeight: origH,
    origSize: file.size,
    desktopBlob,
    desktopName: `${baseStem}.webp`,
    desktopWidth: deskW,
    desktopHeight: deskH,
    desktopSize: desktopBlob.size,
    tabletBlob,
    tabletName: `${baseStem}-tablet.webp`,
    tabletWidth: tabW,
    tabletHeight: tabH,
    tabletSize: tabletBlob.size,
    mobileBlob,
    mobileName: `${baseStem}-mobile.webp`,
    mobileWidth: mobW,
    mobileHeight: mobH,
    mobileSize: mobileBlob.size,
  };
}
