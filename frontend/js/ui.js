// Utilidades UI compartidas entre todas las paginas.
const ALUMNI_ASSET_VERSION = "20261217_navbar";

function isActiveNavHref(href) {
  try {
    const clean = (p) => String(p || "/").replace(/\.html$/i, "").replace(/\/+$/, "") || "/";
    const current = clean(window.location.pathname);
    const target = clean(href);
    if (target === "/directorio") return current === "/directorio" || current === "/index" || current.startsWith("/perfil/");
    if (target === "/posgrados") return current === "/posgrados" || current.startsWith("/posgrados/") || current === "/posgrado-detalle";
    if (target === "/comunidad") return current === "/comunidad" || current.startsWith("/comunidad/");
    if (target === "/fichapersonal") return current === "/fichapersonal" || current === "/dashboard";
    return current === target;
  } catch {
    return false;
  }
}

// Oculta visualmente la extensión .html de la barra de direcciones del navegador sin recargar
(function cleanBrowserUrl() {
  try {
    const { pathname, search, hash } = window.location;
    if (pathname === "/dashboard.html" || pathname === "/dashboard") {
      window.history.replaceState(null, "", "/fichapersonal" + search + hash);
    } else if (pathname.endsWith("/index.html")) {
      const base = pathname === "/index.html" ? "/directorio" : pathname.slice(0, -10);
      window.history.replaceState(null, "", base + search + hash);
    } else if (pathname.endsWith(".html")) {
      const cleanPath = pathname.slice(0, -5) || "/";
      window.history.replaceState(null, "", cleanPath + search + hash);
    }
  } catch {
    // Ignorar en entornos restringidos
  }
})();

// Asegura que la pestaña del navegador siempre muestre el logo oficial de la carrera (logo-informatica.png)
(function ensureFavicon() {
  try {
    let link = document.querySelector("link[rel*='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/png";
      document.head.appendChild(link);
    }
    link.href = "/assets/logo-informatica.png";

    let appleLink = document.querySelector("link[rel='apple-touch-icon']");
    if (!appleLink) {
      appleLink = document.createElement("link");
      appleLink.rel = "apple-touch-icon";
      document.head.appendChild(appleLink);
    }
    appleLink.href = "/assets/logo-informatica.png";
  } catch {
    // Ignorar en entornos sin DOM
  }
})();

function normalizeInternalUrl(rawUrl) {
  if (!rawUrl) return rawUrl;
  const str = String(rawUrl);
  if (/^https?:\/\//i.test(str) || str.startsWith("/api/") || str.startsWith("#")) return str;
  if (
    str === "/fichapersonal" ||
    str.startsWith("/fichapersonal?") ||
    str === "/directorio" ||
    str.startsWith("/directorio?") ||
    str.startsWith("/perfil/") ||
    str.startsWith("/posgrados") ||
    str === "/comunidad" ||
    str.startsWith("/comunidad?") ||
    str.startsWith("/comunidad/") ||
    str === "/verificar-certificado" ||
    str.startsWith("/verificar-certificado?") ||
    str.startsWith("/verificar-certificado/")
  ) {
    return str;
  }
  const [pathPart, queryPart] = str.split("?");
  if (pathPart === "/" || pathPart === "") {
    return queryPart ? `/?${queryPart}` : "/";
  }
  const cleanBase = pathPart.endsWith(".html") ? pathPart : `${pathPart}.html`;
  return queryPart ? `${cleanBase}?${queryPart}` : cleanBase;
}

function getSvgIcon(name, extraClass = "") {
  const cls = `icon-svg ${extraClass}`.trim();
  switch (name) {
    case "academic":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;
    case "bell":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;
    case "lock":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
    case "key":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 2l-2 2m-1.5 1.5L14 9l-1.5-1.5-1.5 1.5 1.5 1.5L11 13H8v3H5v3H2v-3.5L13.5 4a3.5 3.5 0 1 1 5 5z"/></svg>`;
    case "eye":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    case "file-pdf":
    case "document":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>`;
    case "save":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`;
    case "printer":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`;
    case "rocket":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`;
    case "search":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
    case "briefcase":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`;
    case "edit":
    case "pencil":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
    case "mail":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`;
    case "globe":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    case "info":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    case "user":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    case "message":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    case "award":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>`;
    case "check":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
    case "close":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    case "panel-left":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><line x1="9" y1="4" x2="9" y2="20"/></svg>`;
    case "download":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>`;
    case "sun":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
    case "moon":
      return `<svg class="${cls}" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
    default:
      return "";
  }
}

function el(tag, attrs = {}, children = []) {
  if (Array.isArray(attrs) || attrs instanceof Node || typeof attrs === "string" || typeof attrs === "number") {
    children = attrs;
    attrs = {};
  }
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      // Atributos booleanos (disabled, hidden, checked, required...): presente = activo
      node.setAttribute(key, "");
    } else if (value === false) {
      // Atributo booleano desactivado: se omite (evita disabled="false" y checked="false")
    } else if (value !== null && value !== undefined) {
      node.setAttribute(key, value);
    }
  }
  const append = (c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) {
      c.forEach(append);
    } else if (c instanceof Node) {
      node.appendChild(c);
    } else {
      node.appendChild(document.createTextNode(String(c)));
    }
  };
  append(children);
  return node;
}

function showAlert(container, message, type = "error") {
  if (!container) return;
  container.innerHTML = "";
  const isError = type === "error" || type === "danger";
  container.appendChild(
    el("div", { class: `alert alert-${isError ? "error" : "success"}`, text: message })
  );
}

function clearAlert(container) {
  container.innerHTML = "";
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

/**
 * Retorna el elemento/nodo HTML de la insignia verde de verificado (Sello Verde de Confianza).
 */
function createVerifiedBadge(title = "Este perfil tiene el correo verificado") {
  const span = document.createElement("span");
  span.className = "verified-badge";
  span.title = title;
  span.setAttribute("aria-label", title);
  span.innerHTML = `
    <svg viewBox="0 0 20 20" fill="none" class="verified-icon" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 0C4.477 0 0 4.477 0 10s4.477 10 10 10 10-4.477 10-10S15.523 0 10 0z" fill="#10b981"/>
      <path d="M6 10.2l2.6 2.6L14.2 7" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
  return span;
}

/**
 * Retorna el elemento/nodo HTML del distintivo oficial de Docente (Birrete sobre libro abierto).
 */
function createFacultyBadge(title = "Este perfil pertenece a un docente") {
  const span = document.createElement("span");
  span.className = "faculty-badge";
  span.title = title;
  span.setAttribute("aria-label", title);
  span.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" class="faculty-icon" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;vertical-align:middle;">
      <path d="M2 18C5 16.5 8.5 16.5 12 18.5C15.5 16.5 19 16.5 22 18V5.5C19 4 15.5 4 12 6C8.5 4 5 4 2 5.5V18Z" fill="#1D4ED8"/>
      <path d="M12 7.2L5.8 10.2L12 13.2L18.2 10.2L12 7.2Z" fill="#FFFFFF"/>
      <path d="M8.5 11.8V14.2C8.5 15.3 10.1 16.2 12 16.2C13.9 16.2 15.5 15.3 15.5 14.2V11.8" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M18.2 10.2V14M18.2 14C18.2 14.6 17.6 15 17.2 15C16.8 15 16.2 14.6 16.2 14C16.2 13.4 16.8 13 17.2 13C17.6 13 18.2 13.4 18.2 14Z" stroke="#FFFFFF" stroke-width="1.1" fill="#FFFFFF"/>
    </svg>
  `;
  return span;
}

function createAdminNavigation(bar, canUseAssistantStudio = false) {
  const THEME_STORAGE_KEY = "alumni_admin_nav_theme";
  const readStoredTheme = () => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  };
  let currentTheme = readStoredTheme();

  const groups = [
    ["Estudios", [
      ["banners", "Banner Studio", "edit"],
      ["certificate-studio", "Certificate Studio", "award"],
      ...(canUseAssistantStudio ? [["assistant-studio", "Assistant Studio", "rocket"]] : []),
    ]],
    ["Académico", [
      ["graduates", "Perfiles", "user"],
      ["technologies", "Habilidades técnicas", "briefcase"],
      ["soft_skills", "Habilidades personales", "check"],
      ["posgrados", "Posgrados e Investigación", "academic"],
    ]],
    ["Comunidad", [
      ["/comunidad?tab=gestion", "Buzón y Propuestas", "message"],
      ["notifications", "Notificaciones", "bell"],
    ]],
    ["Control", [
      ["users", "Usuarios y roles", "lock"],
      ["audit_logs", "Registro de Auditoría", "document"],
    ]],
  ];

  const links = [];
  let studiesSection = null;
  let assistantStudioAdded = Boolean(canUseAssistantStudio);
  const close = el("button", {
    type: "button",
    class: "admin-navigation-close",
    "aria-label": "Ocultar menú de gestión",
    title: "Ocultar menú de gestión",
    popovertarget: "adminNavigation",
    popovertargetaction: "hide",
    autofocus: true,
  }, el("span", { html: getSvgIcon("close") }));

  const themeToggle = el("button", {
    type: "button",
    class: "admin-navigation-theme-toggle",
    "aria-label": "Cambiar tono claro u oscuro del menú de gestión",
  });

  const syncThemeUi = () => {
    const isDark = currentTheme === "dark";
    panel.dataset.theme = currentTheme;
    themeToggle.innerHTML = `${getSvgIcon(isDark ? "sun" : "moon")}<span>${isDark ? "Claro" : "Oscuro"}</span>`;
    themeToggle.title = isDark ? "Cambiar a tono claro" : "Cambiar a tono oscuro";
    themeToggle.setAttribute("aria-pressed", String(isDark));
  };

  themeToggle.addEventListener("click", () => {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
    } catch {}
    syncThemeUi();
  });

  const credits = el("button", {
    type: "button",
    class: "admin-navigation-credits",
  }, [el("span", { html: getSvgIcon("info") }), "Créditos del proyecto"]);

  const heading = el("div", { class: "admin-navigation-title-block" }, [
    el("h2", { id: "adminNavigationTitle", text: "Gestión" }),
    el("span", { class: "admin-navigation-subtitle", text: "UAJMS · Informática" }),
  ]);

  const makeAdminLink = (key, label, icon) => {
    const href = key.startsWith("/") ? key : `/admin.html?entity=${key}`;
    const link = el("a", { href, "data-admin-destination": key }, [
      el("span", { html: getSvgIcon(icon) }),
      label,
    ]);
    links.push(link);
    return link;
  };

  const menu = el("div", {
    class: "admin-navigation-menu",
    role: "navigation",
    "aria-labelledby": "adminNavigationTitle",
  }, [
    el("header", { class: "admin-navigation-heading" }, [
      heading,
      el("div", { class: "admin-navigation-heading-actions" }, [themeToggle, close]),
    ]),
    el("div", { class: "admin-navigation-groups" },
      groups.map(([title, items], index) => {
        const section = el("section", { class: "admin-navigation-group" }, [
          el("h3", { text: title }),
          items.map(([key, label, icon]) => makeAdminLink(key, label, icon)),
        ]);
        if (index === 0) studiesSection = section;
        return section;
      })
    ),
    credits,
  ]);

  const enableAssistantStudio = () => {
    if (assistantStudioAdded || !studiesSection) return;
    assistantStudioAdded = true;
    studiesSection.appendChild(makeAdminLink("assistant-studio", "Assistant Studio", "rocket"));
  };

  const panel = el("div", {
    id: "adminNavigation",
    class: "admin-navigation",
    popover: "auto",
  }, [menu]);
  syncThemeUi();

  const trigger = (className) => el("button", {
    type: "button",
    class: `topbar-utility-btn admin-navigation-trigger ${className}`,
    "aria-controls": panel.id,
    "aria-label": "Abrir menú de gestión",
    title: "Gestión",
    popovertarget: panel.id,
  }, el("span", { html: getSvgIcon("panel-left") }));

  const placePanel = () => {
    panel.style.setProperty("--admin-navigation-top", `${Math.max(0, bar.getBoundingClientRect().bottom)}px`);
  };
  let positionListeners;
  panel.addEventListener("beforetoggle", (event) => {
    if (event.newState === "closed") {
      positionListeners?.abort();
      return;
    }
    const current = new URL(location.href);
    const isAdmin = /^\/admin(?:\.html)?\/?$/.test(current.pathname);
    const isCommunity = /^\/comunidad(?:\.html)?(?:\/|$)/.test(current.pathname);
    for (const link of links) {
      const key = link.dataset.adminDestination;
      if ((isAdmin && current.searchParams.get("entity") === key) ||
          (isCommunity && current.searchParams.get("tab") === "gestion" && key === "/comunidad?tab=gestion")) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    placePanel();
    positionListeners = new AbortController();
    const options = { signal: positionListeners.signal, passive: true };
    window.addEventListener("resize", placePanel, options);
    window.addEventListener("scroll", placePanel, options);
  });
  panel.addEventListener("toggle", () => {
    // Farol observes class changes to suspend its launcher while navigation is open.
    panel.classList.toggle("is-open", panel.matches(":popover-open"));
  });
  panel.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link?.hasAttribute("aria-current") && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
    }
    if (event.target === panel || link) panel.hidePopover();
  });
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    if (event.shiftKey ? event.target !== themeToggle : event.target !== credits) return;
    event.preventDefault();
    (event.shiftKey ? credits : themeToggle).focus();
  });
  credits.addEventListener("click", () => {
    panel.hidePopover();
    showCreditsModal(document.activeElement);
  });

  return { panel, trigger, enableAssistantStudio };
}

/**
 * Construye la barra de navegacion superior y actualiza sus enlaces
 * segun si hay una sesion activa (llama a /api/auth/me).
 * Implementa navegación responsive con menú hamburguesa para móviles.
 */
async function renderTopbar(activeUser) {
  const bar = document.getElementById("topbar");
  if (!bar) return;

  let user = activeUser;
  if (user === undefined) {
    try {
      const result = await api.auth.me();
      user = result.user;
    } catch {
      user = null;
    }
  }

  bar.innerHTML = "";

  // 1. Contenedor principal de la barra (marca a la izquierda, acciones a la derecha)
  const topbarMain = el("div", { class: "topbar-main" });

  const brandLink = el("a", { class: "brand-container", href: "/" }, [
    el("div", { class: "brand-icon-wrap" }, [
      el("img", {
        class: "brand-career-logo",
        src: "/assets/logo-informatica.png",
        alt: "Logo Ingeniería Informática UAJMS"
      })
    ]),
    el("div", { class: "brand-text-wrap" }, [
      el("span", { class: "brand-title" }, [
        el("span", { class: "brand-title-full", text: "Registro de Graduados" }),
        el("span", { class: "brand-title-compact", text: "Red de Graduados" }),
      ]),
      el("span", { class: "brand-subtitle" }, [
        el("span", { class: "brand-sub-full", text: "Ingeniería Informática · UAJMS" }),
        el("span", { class: "brand-sub-compact", text: "UAJMS · INFORMÁTICA" })
      ])
    ])
  ]);
  topbarMain.appendChild(brandLink);

  const topbarActions = el("div", { class: "topbar-actions" });

  // 2. Función constructora de campana de notificaciones (reutilizable para móvil y escritorio)
  const createNotifWidget = (extraClass = "") => {
    const notifContainer = el("div", { class: `notif-bell-container ${extraClass}`.trim() });
    const bellBtn = el("button", {
      type: "button",
      class: "notif-bell-btn",
      title: "Notificaciones",
      "aria-label": "Notificaciones",
    }, [
      el("span", { class: "notif-bell-icon", html: getSvgIcon("bell") }),
      el("span", { class: "notif-badge", style: "display:none;" })
    ]);

    const notifDropdown = el("div", { class: "notif-dropdown", hidden: true, style: "display:none;" });
    notifContainer.appendChild(bellBtn);
    notifContainer.appendChild(notifDropdown);

    const toggleNotifications = async (forceClose = false) => {
      const isCurrentlyOpen = !notifDropdown.hasAttribute("hidden") && notifDropdown.style.display !== "none";
      if (isCurrentlyOpen || forceClose) {
        notifDropdown.setAttribute("hidden", "");
        notifDropdown.style.display = "none";
      } else {
        notifDropdown.removeAttribute("hidden");
        notifDropdown.style.display = "flex";
        await loadNotificationsDropdown(notifDropdown);
      }
    };

    bellBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      await toggleNotifications();
    });

    return notifContainer;
  };

  // Listener global único para cerrar desplegables de notificaciones al hacer clic fuera
  if (!window._notifDropdownListenerAttached) {
    window._notifDropdownListenerAttached = true;
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".notif-bell-container")) {
        document.querySelectorAll(".notif-dropdown").forEach((d) => {
          d.setAttribute("hidden", "");
          d.style.display = "none";
        });
      }
    });
  }

  // Botón reutilizable para descargar / instalar la aplicación PWA (solo icono)
  const createPwaInstallButton = (extraClass = "") => el("button", {
    type: "button",
    class: `topbar-utility-btn pwa-install-btn ${extraClass}`.trim(),
    "data-pwa-install-btn": "true",
    title: "Instalar aplicación",
    "aria-label": "Instalar aplicación",
    hidden: true,
    onclick: () => window.alumniPwa?.promptInstall?.(),
  }, el("span", { html: getSvgIcon("download") }));

  // Botón reutilizable para abrir el dock flotante de mensajes (solo icono de chat)
  const createMessagesTrigger = (extraClass = "") => el("button", {
    type: "button",
    class: `topbar-utility-btn messages-dock-trigger ${extraClass}`.trim(),
    "data-messages-dock-trigger": "true",
    "aria-controls": "messagesDock",
    "aria-expanded": "false",
    title: "Mensajes",
    "aria-label": "Mensajes",
    onclick: async () => {
      if (!window.alumniMessages) {
        const mod = await import(`/js/messages-dock.js?v=${ALUMNI_ASSET_VERSION}`);
        mod.initMessagesDock(user);
      }
      window.alumniMessages.toggle();
    },
  }, [
    el("span", { html: getSvgIcon("message") }),
    el("span", { class: "messages-dock-badge", hidden: true }),
  ]);

  // En móvil: botón Instalar PWA, mensajes y campana dentro de topbarActions, junto a la hamburguesa
  const mobilePwaBtn = createPwaInstallButton("pwa-install-mobile");
  topbarActions.appendChild(mobilePwaBtn);
  if (user) {
    topbarActions.appendChild(createMessagesTrigger("messages-dock-mobile"));
    topbarActions.appendChild(createNotifWidget("notif-container-mobile"));
  }

  // 3. Botón Hamburguesa móvil
  const hamburgerBtn = el("button", {
    type: "button",
    id: "mobileMenuToggle",
    class: "topbar-hamburger-btn",
    "aria-label": "Abrir menú de navegación",
    "aria-expanded": "false",
    "aria-controls": "topbarNav",
  }, [
    el("span", { class: "hamburger-icon", "aria-hidden": "true" }, [
      el("span", { class: "bar" }),
      el("span", { class: "bar" }),
      el("span", { class: "bar" })
    ])
  ]);
  topbarActions.appendChild(hamburgerBtn);

  topbarMain.appendChild(topbarActions);
  bar.appendChild(topbarMain);

  // 4. Navegación (inline en escritorio, cajón colapsable en móvil)
  const nav = el("nav", { id: "topbarNav", class: "topbar-nav", "aria-label": "Navegación principal" });
  const addNavLink = (href, text) => {
    const attrs = { class: "topbar-nav-link", href, text };
    if (isActiveNavHref(href)) attrs["aria-current"] = "page";
    nav.appendChild(el("a", attrs));
  };

  addNavLink("/verificar-certificado", "Certificados");
  addNavLink("/directorio", "Directorio");
  addNavLink("/posgrados", "Posgrados");
  addNavLink("/comunidad", "Comunidad");

  const desktopUtilities = el("div", { class: "topbar-utility-group" });

  if (user) {
    addNavLink("/fichapersonal", "Mi ficha");
    addNavLink("/cartas.html", "Cartas de presentación");
    if (user.role === "admin") {
      const { panel, trigger, enableAssistantStudio } = createAdminNavigation(bar, false);
      desktopUtilities.appendChild(trigger("admin-navigation-desktop"));
      topbarActions.insertBefore(trigger("admin-navigation-mobile"), mobilePwaBtn);
      bar.appendChild(panel);
      // Verificación no bloqueante de Assistant Studio (solo habilitado en desarrollo local)
      void api.assistant.context("admin:assistant-studio")
        .then((studio) => { if (studio?.studio) enableAssistantStudio(); })
        .catch(() => {});
    }

    desktopUtilities.appendChild(createPwaInstallButton("pwa-install-desktop"));
    desktopUtilities.appendChild(createMessagesTrigger("messages-dock-desktop"));
    desktopUtilities.appendChild(createNotifWidget("notif-container-desktop"));
    nav.appendChild(desktopUtilities);

    const logoutBtn = el("button", { class: "btn btn-logout-topbar", text: "Cerrar sesión" });
    logoutBtn.addEventListener("click", async () => {
      try {
        await window.alumniPwa?.unsubscribeBeforeLogout?.();
      } catch {}
      try {
        for (const key of Object.keys(sessionStorage)) {
          if (key.startsWith("alumni_cover_letter_draft")) sessionStorage.removeItem(key);
        }
      } catch {}
      await api.auth.logout();
      window.location.href = "/";
    });
    nav.appendChild(logoutBtn);
  } else {
    desktopUtilities.appendChild(createPwaInstallButton("pwa-install-desktop"));
    nav.appendChild(desktopUtilities);
    nav.appendChild(el("a", { class: "topbar-link-login", href: "/login.html", text: "Iniciar sesión" }));
    nav.appendChild(el("a", { class: "btn btn-primary topbar-btn-register", href: "/registro.html", text: "Crear cuenta" }));
  }

  bar.appendChild(nav);

  // 5. Interactividad del menú hamburguesa
  const toggleMobileMenu = (forceClose = false) => {
    const isExpanded = hamburgerBtn.getAttribute("aria-expanded") === "true";
    const nextState = forceClose ? false : !isExpanded;
    hamburgerBtn.setAttribute("aria-expanded", String(nextState));
    hamburgerBtn.setAttribute("aria-label", nextState ? "Cerrar menú de navegación" : "Abrir menú de navegación");
    if (nextState) {
      nav.classList.add("is-open");
      hamburgerBtn.classList.add("is-active");
    } else {
      nav.classList.remove("is-open");
      hamburgerBtn.classList.remove("is-active");
    }
  };

  hamburgerBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMobileMenu();
  });

  // Cerrar al pulsar un enlace de navegación
  nav.querySelectorAll("a, button").forEach((item) => {
    item.addEventListener("click", () => {
      if (window.innerWidth <= 1080) {
        toggleMobileMenu(true);
      }
    });
  });

  // Cerrar al pulsar fuera del topbar
  document.addEventListener("click", (e) => {
    if (!bar.contains(e.target)) {
      toggleMobileMenu(true);
    }
  });

  // Cerrar con tecla Escape
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("is-open")) {
      toggleMobileMenu(true);
      hamburgerBtn.focus();
    }
  });

  // Cerrar automáticamente si la ventana se amplía a modo escritorio
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1080 && nav.classList.contains("is-open")) {
      toggleMobileMenu(true);
    }
  });

  // El badge debe consultarse DESPUES de insertar la barra en el documento
  if (user) {
    await consumePendingPushReadParam();
    checkUnreadNotifications();
    if (!window._notifPollInterval) {
      window._notifPollInterval = setInterval(checkUnreadNotifications, 20000);
    }
    if (window === window.top) {
      import(`/js/messages-dock.js?v=${ALUMNI_ASSET_VERSION}`)
        .then(({ initMessagesDock }) => {
          const dock = initMessagesDock(user);
          consumePendingMessageParams(dock);
        })
        .catch(() => {});
    }
  } else {
    window.alumniMessages?.syncUser?.(null);
  }

  window._alumniCurrentUser = user || null;
  window.alumniPwa?.syncTopbar?.(user || null);

  return user;
}

function parseConversationLink(rawLink) {
  if (!rawLink) return null;
  try {
    const parsed = new URL(String(rawLink), window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    const convId = parsed.searchParams.get("conversacion");
    const profileId = parsed.searchParams.get("perfil_msg") || (parsed.pathname === "/mensajes" ? parsed.searchParams.get("perfil") : null);
    if (convId) return { conversationId: convId };
    if (profileId) return { graduateId: profileId };
  } catch {}
  return null;
}

function consumePendingMessageParams(dock) {
  try {
    const url = new URL(window.location.href);
    const convId = url.searchParams.get("conversacion");
    const gradId = url.searchParams.get("perfil_msg");
    if (!convId && !gradId) return;
    url.searchParams.delete("conversacion");
    url.searchParams.delete("perfil_msg");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    void dock.open({ conversationId: convId || null, graduateId: gradId || null });
  } catch {}
}

async function consumePendingPushReadParam() {
  try {
    const url = new URL(window.location.href);
    const notifRead = url.searchParams.get("notif_read");
    if (!notifRead) return;
    url.searchParams.delete("notif_read");
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, "", nextUrl);
    await api.notifications.markRead(notifRead).catch(() => {});
  } catch {
    // Ignorar URLs mal formadas
  }
}

async function checkUnreadNotifications() {
  const badges = document.querySelectorAll(".notif-badge");
  if (!badges || !badges.length) return;
  try {
    const data = await api.notifications.list(5);
    const unread = Number(data?.unreadCount || 0);
    badges.forEach((badge) => {
      if (unread > 0) {
        // Se muestra como maximo "5+" para no saturar el boton
        badge.textContent = unread > 5 ? "5+" : String(unread);
        badge.style.display = "inline-flex";
        badge.removeAttribute("hidden");
      } else {
        badge.textContent = "";
        badge.style.display = "none";
        badge.setAttribute("hidden", "");
      }
    });
  } catch {
    badges.forEach((badge) => {
      badge.style.display = "none";
      badge.setAttribute("hidden", "");
    });
  }
}

async function loadNotificationsDropdown(container) {
  container.innerHTML = `<div class="notif-loading">Cargando notificaciones...</div>`;
  try {
    // Maximo 5 notificaciones visibles en el panel del boton
    const data = await api.notifications.list(5);
    container.innerHTML = "";

    const header = el("div", { class: "notif-header" }, [
      el("strong", { text: "Notificaciones" }),
      el("button", {
        type: "button",
        class: "btn-link-action",
        text: "Marcar todas como leídas",
        onclick: async () => {
          await api.notifications.markAllRead();
          await checkUnreadNotifications();
          await loadNotificationsDropdown(container);
        }
      })
    ]);
    container.appendChild(header);

    const pushRow = el("div", { class: "notif-push-bar", hidden: true });
    container.appendChild(pushRow);
    window.alumniPwa?.renderPushToggle?.(pushRow);

    if (!data.items || data.items.length === 0) {
      container.appendChild(el("div", { class: "notif-empty", text: "No tienes notificaciones pendientes." }));
      return;
    }

    const list = el("div", { class: "notif-list" });
    const expandableEntries = [];
    for (const item of data.items) {
      const itemEl = el("div", { class: `notif-item ${item.isRead ? "read" : "unread"}` });
      const msgEl = el("div", { class: "notif-item-msg is-clamped", text: item.message });
      const expandBtn = el("button", {
        type: "button",
        class: "notif-expand-btn",
        text: "Ver más",
        hidden: true,
        onclick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          const clamped = msgEl.classList.toggle("is-clamped");
          expandBtn.textContent = clamped ? "Ver más" : "Ver menos";
          expandBtn.setAttribute("aria-expanded", String(!clamped));
        },
      });
      const content = el("div", { class: "notif-item-body" }, [
        el("div", { class: "notif-item-title", text: item.title }),
        msgEl,
        expandBtn,
        el("div", { class: "notif-item-date", text: new Date(item.createdAt).toLocaleDateString() + " " + new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
      ]);

      itemEl.appendChild(content);
      expandableEntries.push({ msgEl, expandBtn });

      itemEl.addEventListener("click", async () => {
        if (!item.isRead) {
          await api.notifications.markRead(item.id);
          await checkUnreadNotifications();
        }
        const messageTarget = parseConversationLink(item.link);
        if (messageTarget) {
          document.querySelectorAll(".notif-dropdown").forEach((d) => {
            d.setAttribute("hidden", "");
            d.style.display = "none";
          });
          if (!window.alumniMessages) {
            const mod = await import(`/js/messages-dock.js?v=${ALUMNI_ASSET_VERSION}`);
            mod.initMessagesDock(window._alumniCurrentUser || null);
          }
          await window.alumniMessages.open(messageTarget);
          return;
        }
        if (item.link) {
          window.location.href = normalizeInternalUrl(item.link);
        }
      });

      list.appendChild(itemEl);
    }
    container.appendChild(list);

    requestAnimationFrame(() => {
      for (const { msgEl, expandBtn } of expandableEntries) {
        if (msgEl.scrollHeight > msgEl.clientHeight + 2) {
          expandBtn.removeAttribute("hidden");
        }
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="notif-empty">Error al cargar notificaciones.</div>`;
  }
}

/**
 * Modal formal de créditos del equipo de desarrollo.
 */
function showCreditsModal(returnFocus) {
  const existing = document.getElementById("creditsModal");
  if (existing) {
    existing.remove();
  }

  const closeModal = () => {
    modal.remove();
    returnFocus?.focus({ preventScroll: true });
  };
  const modal = el("div", { id: "creditsModal", class: "cv-dialog" }, [
    el("div", { class: "cv-preview-panel", style: "max-width: 520px; width: 100%; text-align: center; padding: 28px 24px;", role: "dialog", "aria-modal": "true" }, [
      el("div", { class: "cv-preview-header", style: "justify-content: center; position: relative; padding: 0 0 16px 0; border-bottom: 2px solid var(--primary);" }, [
        el("h2", { style: "margin: 0; color: var(--primary); font-size: 1.3rem;", text: "Créditos del Proyecto" }),
        el("button", {
          type: "button",
          class: "admin-icon-button",
          style: "position: absolute; right: 0; top: -6px;",
          text: "✕",
          "aria-label": "Cerrar créditos",
          onclick: closeModal
        })
      ]),
      el("div", { style: "padding: 24px 12px 16px 12px; line-height: 1.8; color: var(--text); font-size: 1rem;" }, [
        el("div", { style: "background: var(--panel-soft); border: 1px solid var(--border); border-radius: 8px; padding: 18px; margin-bottom: 16px; text-align: left;" }, [
          el("div", { style: "margin-bottom: 12px;" }, [
            el("span", { style: "font-weight: 700; color: var(--primary); display: block; font-size: 0.88rem; text-transform: uppercase; letter-spacing: 0.5px;", text: "Supervisión del Proyecto:" }),
            el("span", { style: "font-size: 1.05rem; font-weight: 600;", text: "Yovana Luisa Sánchez Sánchez" })
          ]),
          el("div", { style: "margin-bottom: 12px;" }, [
            el("span", { style: "font-weight: 700; color: var(--primary); display: block; font-size: 0.88rem; text-transform: uppercase; letter-spacing: 0.5px;", text: "Desarrollador 1:" }),
            el("span", { style: "font-size: 1.05rem; font-weight: 600;", text: "Ing. Diego Garcia Pablo" })
          ]),
          el("div", {}, [
            el("span", { style: "font-weight: 700; color: var(--primary); display: block; font-size: 0.88rem; text-transform: uppercase; letter-spacing: 0.5px;", text: "Desarrollador 2:" }),
            el("span", { style: "font-size: 1.05rem; font-weight: 600;", text: "Ing. Daniel Cruz Zarate" })
          ])
        ]),
        el("p", { style: "font-size: 0.85rem; color: var(--muted); margin: 0;", text: "Carrera de Ingeniería Informática — Sede Yacuiba\nUniversidad Autónoma Juan Misael Saracho" })
      ]),
      el("div", { style: "padding-top: 12px; border-top: 1px solid var(--border);" }, [
        el("button", {
          class: "btn btn-primary",
          type: "button",
          style: "min-width: 120px;",
          text: "Cerrar",
          onclick: closeModal
        })
      ])
    ])
  ]);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  modal.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });

  document.body.appendChild(modal);
  modal.querySelector("button").focus({ preventScroll: true });
}

/**
 * Toast superior general reutilizable
 */
function showToast(message, type = "info", durationMs = 4500) {
  let container = document.getElementById("toastContainer");
  if (!container) {
    container = el("div", { id: "toastContainer", class: "toast-container" });
    document.body.appendChild(container);
  }
  const toast = el("div", { class: `toast toast-${type}` }, [
    el("span", { class: "toast-msg", text: message }),
    el("button", {
      type: "button",
      class: "toast-close",
      text: "✕",
      onclick: () => toast.remove()
    })
  ]);
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("toast-fadeout");
    setTimeout(() => toast.remove(), 400);
  }, durationMs);
}

/**
 * Modal reutilizable de Términos y Condiciones de la Red Alumni.
 * @param {object} options
 * @param {object} [options.user] - Usuario actual si está autenticado
 * @param {boolean} [options.canClose] - Si es true, muestra botón para cerrar (modo consulta)
 * @param {Function} [options.onAccepted] - Callback al aceptar términos
 */
function showTermsModal({ user = null, canClose = false, onAccepted = null } = {}) {
  const existing = document.getElementById("termsModal");
  if (existing) existing.remove();

  const footerChildren = [];

  if (canClose) {
    footerChildren.push(
      el("button", {
        class: "btn btn-secondary",
        type: "button",
        style: "margin-right: 10px;",
        text: "Cerrar",
        onclick: () => modal.remove(),
      })
    );
  }

  if (user && !user.termsAccepted) {
    footerChildren.push(
      el("button", {
        id: "acceptTermsBtn",
        class: "btn btn-primary",
        type: "button",
        text: "Acepto los términos y condiciones",
        onclick: async () => {
          const btn = document.getElementById("acceptTermsBtn");
          btn.disabled = true;
          btn.textContent = "Procesando...";
          try {
            await api.auth.acceptTerms();
            user.termsAccepted = true;
            modal.remove();
            showToast("Términos y condiciones aceptados.", "success");
            if (onAccepted) onAccepted();
          } catch (err) {
            alert("Error al guardar aceptación: " + (err.message || err));
            btn.disabled = false;
            btn.textContent = "Acepto los términos y condiciones";
          }
        },
      })
    );
  } else if (!user && !canClose) {
    footerChildren.push(
      el("button", {
        class: "btn btn-primary",
        type: "button",
        text: "Entendido",
        onclick: () => {
          modal.remove();
          if (onAccepted) onAccepted();
        },
      })
    );
  }

  const headerChildren = [
    el("h2", { text: "Términos y Condiciones de la Red Alumni", style: "margin: 0;" }),
  ];

  if (canClose) {
    headerChildren.push(
      el("button", {
        type: "button",
        class: "admin-icon-button",
        text: "✕",
        onclick: () => modal.remove(),
      })
    );
  }

  const modal = el("div", { id: "termsModal", class: "cv-dialog" }, [
    el("div", { class: "cv-preview-panel terms-panel", role: "dialog", "aria-modal": "true" }, [
      el("div", { class: "cv-preview-header", style: canClose ? "display: flex; justify-content: space-between; align-items: center;" : "" }, headerChildren),
      el("div", { class: "terms-body" }, [
        el("p", { text: "Bienvenido al Directorio y Red Alumni de la carrera de Ingeniería Informática UAJMS." }),
        el("p", { text: "Antes de continuar, debes conocer y aceptar las siguientes condiciones del servicio:" }),
        el("ul", { class: "terms-list" }, [
          el("li", {}, [
            el("strong", { text: "Cuidado y Privacidad con Datos de Contacto: " }),
            "Debes ser consciente de que la información que decidas publicar en tu ficha (teléfono, correos y redes) será accesible a terceros. Sé prudente con los datos que compartes públicamente."
          ]),
          el("li", {}, [
            el("strong", { text: "Ofertas Laborales según tus Habilidades: " }),
            "Tu información profesional y habilidades técnicas/blandas registradas serán utilizadas para enviarte notificaciones y correos informativos sobre posibles trabajos temporales y oportunidades laborales afines a tu perfil."
          ]),
          el("li", {}, [
            el("strong", { text: "Promoción y Apoyo Profesional: " }),
            "Entiendes y aceptas que la razón de publicar tu perfil es hacer publicidad a tu trayectoria profesional y darte un respaldo institucional en tus primeros años de graduación o en tu carrera avanzada."
          ]),
          el("li", {}, [
            el("strong", { text: "Veracidad de la Información: " }),
            "Declaras que los títulos, certificaciones, proyectos y experiencias registradas son verídicos y comprobables."
          ]),
          el("li", {}, [
            el("strong", { text: "Moderación y Supervisión Institucional: " }),
            "La administración de la carrera revisará y aprobará la publicación de fichas para garantizar la calidad y el prestigio de nuestra comunidad académica."
          ])
        ])
      ]),
      el("div", { class: "terms-footer" }, footerChildren)
    ])
  ]);

  if (canClose) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.remove();
    });
  }

  document.body.appendChild(modal);
  return modal;
}

/**
 * Modal obligatorio de Términos y Condiciones si el usuario no los ha aceptado.
 */
function ensureTermsAccepted(user) {
  if (!user || user.termsAccepted) return;
  showTermsModal({ user, canClose: false });
}

/**
 * Redirige a login si no hay sesion activa. Devuelve el usuario si la hay.
 */
async function requireSession() {
  const { user } = await api.auth.me();
  if (!user) {
    window.location.href = "/login.html";
    return null;
  }
  ensureTermsAccepted(user);
  return user;
}

const EYE_OPEN_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
const EYE_OFF_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

/**
 * Envuelve un input de contraseña con un botón de ojo para mostrar/ocultar su contenido.
 */
function attachPasswordToggle(input) {
  if (!input || input.dataset.passwordToggleAttached === "true") return;
  input.dataset.passwordToggleAttached = "true";

  const wrapper = document.createElement("div");
  wrapper.className = "password-input-wrapper";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "password-toggle-btn";
  toggleBtn.title = "Mostrar contraseña";
  toggleBtn.setAttribute("aria-label", "Mostrar u ocultar contraseña");
  toggleBtn.innerHTML = EYE_OPEN_SVG;

  toggleBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    toggleBtn.innerHTML = isPassword ? EYE_OFF_SVG : EYE_OPEN_SVG;
    toggleBtn.title = isPassword ? "Ocultar contraseña" : "Mostrar contraseña";
  });

  wrapper.appendChild(toggleBtn);
}

function initPasswordToggles(root = document) {
  const inputs = root.querySelectorAll('input[type="password"]');
  inputs.forEach(attachPasswordToggle);
}

document.addEventListener("DOMContentLoaded", () => {
  initPasswordToggles();
  if (window === window.top) {
    import("/js/assistant.js").then(({ mountAssistant }) => mountAssistant(api.assistant)).catch(() => {});
    import(`/js/pwa.js?v=${ALUMNI_ASSET_VERSION}`).then(({ initPwa }) => initPwa()).catch(() => {});
  }
});
