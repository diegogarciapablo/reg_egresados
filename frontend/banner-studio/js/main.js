import { getPublicData } from "./banners.repository.js";
import { Carousel } from "./carousel.js?v=20261201_limpieza";

const mountTopbar = () => {
  if (typeof window.renderTopbar === "function") {
    window.renderTopbar();
  }
};
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountTopbar, { once: true });
} else {
  mountTopbar();
}

async function init(){
 const {banners,settings}=await getPublicData();
 const root=document.querySelector("#portada"),backdrops=document.querySelector("#portada-fondos");
 document.documentElement.style.setProperty("--fade-duration",`${Math.min(2000,Math.max(400,settings.fadeDurationMs||1080))}ms`);
 // El carrusel inicia automáticamente cuando lo permite su configuración.
 // El indicador del banner actual permite detener/reanudar sin otro botón.
 new Carousel(root,banners,{autoplay:settings.autoplay===true,intervalMs:settings.intervalMs??10000,backdrops});
}
init().catch(error=>{console.error("No se pudo recuperar el carrusel:",error);const status=document.querySelector("[data-media-status]");status.textContent="La portada no está disponible temporalmente. Puedes acceder al directorio.";status.hidden=false;});
