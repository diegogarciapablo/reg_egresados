// Inicializador CSP-safe de Google Analytics 4 (solo se carga cuando GA4_MEASUREMENT_ID está definido en .env)
(() => {
  const script = document.currentScript;
  const id = script?.dataset?.ga4Id;
  if (!id || !/^G-[A-Z0-9]{4,20}$/i.test(id)) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", id, { anonymize_ip: true });
})();
