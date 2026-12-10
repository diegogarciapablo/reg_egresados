import { Carousel } from "./carousel.js";

    let currentCarousel = null;

    /**
     * Actualiza la vista previa con los datos del banner proporcionados por el panel.
     * Reutiliza exactamente la clase Carousel del carrusel público.
     */
    window.updatePreview = function(bannerData, options = {}) {
      if (currentCarousel) {
        currentCarousel.destroy();
        currentCarousel = null;
      }

      document.documentElement.toggleAttribute("data-static-editor", Boolean(options.interactiveLayers));
      document.documentElement.toggleAttribute("data-assistant-preview", Boolean(options.assistantPreview));
      const hero = document.querySelector("#preview-hero");
      const backdrops = document.querySelector("#preview-fondos");

      if (!bannerData) return;

      const preparedBanner = {
        active: true,
        order: 1,
        ...bannerData
      };

      currentCarousel = new Carousel(hero, [preparedBanner], {
        autoplay: false,
        preview: true,
        interactiveLayers: Boolean(options.interactiveLayers),
        cleanView: Boolean(options.cleanView),
        showGrid: Boolean(options.showGrid),
        showGuides: Boolean(options.showGuides),
        snapEnabled: options.snapEnabled !== false,
        backdrops: backdrops,
        selectedLayerId: options.selectedLayerId || null,
        onSelectLayer: (layerId) => {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: "LAYER_SELECTED", layerId }, location.origin);
          }
        },
        onUpdateLayer: (layerId, patch, committed, device) => {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: "LAYER_UPDATED", layerId, patch, committed, device }, location.origin);
          }
        },
      });
      const notify = () => { if(window.parent!==window)window.parent.postMessage({type:'LAYER_GEOMETRY_READY'},location.origin); };
      requestAnimationFrame(notify);
      document.fonts.ready.then(notify);
      currentCarousel.entries[0]?.media?.ready?.then(notify);
    };
    window.getLayerGeometry = function(id) {
      if(!id)return null;
      const el=[...document.querySelectorAll('.slide:not([hidden]) [data-layer-id]')].find(n=>n.dataset.layerId===id);
      if(!el)return null;
      if(el._layerGeometry)return {...el._layerGeometry};
      return {x:parseFloat(el.style.getPropertyValue('--layer-x')),y:parseFloat(el.style.getPropertyValue('--layer-y')),widthPct:parseFloat(el.style.getPropertyValue('--layer-width'))};
    };

    window.selectLayer = function(id) {
      if (!currentCarousel) return;
      currentCarousel.selectedLayerId=id;
      document.querySelectorAll('.slide [data-layer-id]').forEach(el=>el.classList.toggle('is-selected',el.dataset.layerId===id));
    };
    window.getCompositionWarnings = function() {
      const slide=document.querySelector('.slide:not([hidden])');
      const canvas=document.querySelector('.cover');
      if(!slide||!canvas)return null;
      const bounds=canvas.getBoundingClientRect();
      const nodes=[...slide.querySelectorAll('[data-layer-id]')].filter(el=>!el.closest('[hidden]')&&el.getBoundingClientRect().width>0);
      const name=el=>el.querySelector('.banner-graphic-layer__hud')?.textContent.split(' · ')[0]||el.dataset.layerId;
      const r=el=>el.getBoundingClientRect();
      const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>5;
      const warnings=[];
      const protectedNodes=[...document.querySelectorAll('.masthead__inner,.hero__controls,.hero__arrows .icon-button')];
      for(const el of nodes){
        const box=r(el);
        if(box.left<bounds.left-2||box.right>bounds.right+2||box.top<bounds.top-2||box.bottom>bounds.bottom+2)warnings.push(`«${name(el)}» sale del área visible.`);
        if(protectedNodes.some(n=>overlaps(box,r(n))))warnings.push(`«${name(el)}» interfiere con la cabecera o navegación.`);
        if(el.classList.contains('banner-graphic-layer')){
          if(nodes.some(n=>n!==el&&n.classList.contains('banner-structural-layer')&&overlaps(box,r(n))))warnings.push(`«${name(el)}» se superpone a texto o botones.`);
        }
      }
      return [...new Set(warnings)];
    };

    /**
     * Reinicia y reproduce la animación completa de entrada, movimiento ambiental y transición del banner.
     */
    window.replayAnimation = function() {
      const backdrops = document.querySelector("#preview-fondos");
      if (backdrops) backdrops.dataset.playing = "true";

      const currentBackdrop = document.querySelector(".backdrop.is-current");
      if (currentBackdrop) {
        currentBackdrop.style.transition = "none";
        currentBackdrop.style.opacity = "0";
        void currentBackdrop.offsetHeight;
        currentBackdrop.style.transition = "";
        currentBackdrop.style.opacity = "";
      }

      const animatedElements = document.querySelectorAll("[data-enter], .backdrop__image img, .backdrop__fallback");
      for (const el of animatedElements) {
        for (const anim of el.getAnimations()) {
          anim.cancel();
          anim.play();
        }
      }
    };

    // Notificar a la ventana principal que el visor está listo
    window.addEventListener("DOMContentLoaded", () => {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "PREVIEW_READY" }, location.origin);
      }
    });
