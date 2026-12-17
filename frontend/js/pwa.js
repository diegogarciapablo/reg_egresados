// Gestión PWA nativa: instalación, actualización diferida al salir/bloquear y Web Push.

const PUSH_PROMPTED_KEY = "alumni_pwa_push_prompted";
const PUSH_SYNC_NEEDED_KEY = "alumni_pwa_push_sync_needed";
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

let swRegistration = null;
let deferredInstallPrompt = null;
let pushConfigCache = null;
let currentUserRef = null;
let updatePendingAfterHide = false;
let refreshingForUpdate = false;
let initialized = false;

function isStandaloneMode() {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isWebKit = /WebKit/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isWebKit && !isOtherIosBrowser;
}

function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

async function getPushConfig() {
  if (pushConfigCache !== null) return pushConfigCache;
  try {
    const data = await api.notifications.pushPublicKey();
    pushConfigCache = {
      enabled: Boolean(data?.enabled && data?.publicKey),
      publicKey: data?.publicKey || "",
    };
  } catch {
    pushConfigCache = { enabled: false, publicKey: "" };
  }
  return pushConfigCache;
}

function updateInstallButtonsVisibility() {
  const buttons = document.querySelectorAll('[data-pwa-install-btn="true"]');
  if (!buttons.length) return;
  const shouldShow = !isStandaloneMode() && (Boolean(deferredInstallPrompt) || isIosSafari());
  buttons.forEach((btn) => {
    if (shouldShow) btn.removeAttribute("hidden");
    else btn.setAttribute("hidden", "");
  });
}

function showPwaModal({ title, description, steps = [], primaryLabel = "Entendido", secondaryLabel = null, onPrimary = null, onSecondary = null }) {
  const existing = document.getElementById("pwaActionModal");
  if (existing) existing.remove();

  const close = () => overlay.remove();
  const actions = [];
  if (secondaryLabel) {
    actions.push(el("button", {
      type: "button",
      class: "btn btn-secondary",
      text: secondaryLabel,
      onclick: () => {
        close();
        if (onSecondary) onSecondary();
      },
    }));
  }
  actions.push(el("button", {
    type: "button",
    class: "btn btn-primary",
    text: primaryLabel,
    onclick: async () => {
      close();
      if (onPrimary) await onPrimary();
    },
  }));

  const bodyNodes = [
    el("h3", { text: title }),
    el("p", { text: description }),
  ];
  if (steps.length) {
    bodyNodes.push(
      el("ol", { class: "pwa-modal-steps" }, steps.map((step) => el("li", { text: step })))
    );
  }
  bodyNodes.push(el("div", { class: "pwa-modal-actions" }, actions));

  const overlay = el("div", { id: "pwaActionModal", class: "pwa-modal-overlay" }, [
    el("div", { class: "pwa-modal-card", role: "dialog", "aria-modal": "true" }, bodyNodes),
  ]);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      close();
      if (onSecondary) onSecondary();
    }
  });
  document.body.appendChild(overlay);
}

async function subscribeCurrentDevice({ askPermission = false } = {}) {
  if (!isPushSupported()) return { ok: false, reason: "unsupported" };
  const config = await getPushConfig();
  if (!config.enabled) return { ok: false, reason: "disabled" };

  let permission = Notification.permission;
  if (permission === "default" && askPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    return { ok: false, reason: permission };
  }

  const reg = swRegistration || await navigator.serviceWorker.ready;
  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    });
  }

  if (currentUserRef) {
    await api.notifications.pushSubscribe(subscription.toJSON());
    writeStorage(PUSH_SYNC_NEEDED_KEY, null);
    return { ok: true, synced: true };
  }

  // Si instaló y concedió permiso antes de iniciar sesión, se sincronizará al autenticarse.
  writeStorage(PUSH_SYNC_NEEDED_KEY, "1");
  return { ok: true, synced: false };
}

async function unsubscribeCurrentDevice() {
  if (!isPushSupported()) return false;
  try {
    const reg = swRegistration || await navigator.serviceWorker.getRegistration();
    const subscription = await reg?.pushManager?.getSubscription();
    if (!subscription) return true;
    const endpoint = subscription.endpoint;
    if (currentUserRef && endpoint) {
      await api.notifications.pushUnsubscribe(endpoint).catch(() => {});
    }
    await subscription.unsubscribe().catch(() => {});
    writeStorage(PUSH_SYNC_NEEDED_KEY, null);
    return true;
  } catch {
    return false;
  }
}

async function maybeOfferNotificationOnboarding({ forceAfterInstall = false } = {}) {
  if (!isPushSupported()) return;
  if (Notification.permission !== "default") return;
  if (!forceAfterInstall && readStorage(PUSH_PROMPTED_KEY) === "1") return;
  if (!forceAfterInstall && !isStandaloneMode()) return;

  const config = await getPushConfig();
  if (!config.enabled) return;

  showPwaModal({
    title: "Activar notificaciones en este dispositivo",
    description:
      "Permite las notificaciones para recibir alertas en tu celular cuando te lleguen mensajes privados nuevos, nuevos cursos de posgrado o avisos importantes de la carrera.",
    primaryLabel: "Activar notificaciones",
    secondaryLabel: "Ahora no",
    onSecondary: () => {
      writeStorage(PUSH_PROMPTED_KEY, "1");
    },
    onPrimary: async () => {
      writeStorage(PUSH_PROMPTED_KEY, "1");
      const result = await subscribeCurrentDevice({ askPermission: true }).catch(() => ({ ok: false }));
      if (result.ok) {
        showToast(
          result.synced
            ? "Notificaciones activadas en este dispositivo."
            : "Permiso guardado. Se activarán automáticamente cuando inicies sesión.",
          "success"
        );
      } else if (result.reason === "denied") {
        showToast("Las notificaciones quedaron bloqueadas en el navegador. Puedes habilitarlas desde ajustes.", "info");
      }
    },
  });
}

async function promptInstall() {
  if (isStandaloneMode()) return;

  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    updateInstallButtonsVisibility();
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === "accepted") {
        showToast("Aplicación instalada correctamente.", "success");
        setTimeout(() => {
          maybeOfferNotificationOnboarding({ forceAfterInstall: true });
        }, 450);
      }
    } catch {
      updateInstallButtonsVisibility();
    }
    return;
  }

  if (isIosSafari()) {
    showPwaModal({
      title: "Instalar Red Alumni en tu iPhone o iPad",
      description:
        "Agrega la aplicación a tu pantalla de inicio para usarla como app nativa y recibir alertas de mensajes nuevos y cursos de posgrado.",
      steps: [
        "Toca el botón Compartir (cuadro con flecha hacia arriba) en la barra de Safari.",
        "Selecciona \"Agregar a pantalla de inicio\" y confirma con \"Agregar\".",
        "Abre Red Alumni desde el ícono creado para activar las notificaciones de mensajes y cursos nuevos.",
      ],
      primaryLabel: "Entendido",
    });
  }
}

async function renderPushToggle(container) {
  if (!container || !currentUserRef || !isPushSupported()) return;
  const config = await getPushConfig();
  if (!config.enabled) return;

  const reg = swRegistration || await navigator.serviceWorker.getRegistration();
  const existingSub = await reg?.pushManager?.getSubscription();
  const isSubscribed = Boolean(existingSub && Notification.permission === "granted");

  container.innerHTML = "";
  container.removeAttribute("hidden");

  const label = el("span", {
    text: isSubscribed ? "Avisos en celular activos ✓" : "Alertas de mensajes y cursos",
  });
  const btn = el("button", {
    type: "button",
    class: isSubscribed ? "is-active" : "",
    text: isSubscribed ? "Desactivar" : "Activar avisos",
    onclick: async (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.disabled = true;
      try {
        if (isSubscribed) {
          await unsubscribeCurrentDevice();
          showToast("Avisos push desactivados en este dispositivo.", "info");
        } else {
          const res = await subscribeCurrentDevice({ askPermission: true });
          if (res.ok) {
            showToast("Avisos push activados para mensajes y cursos nuevos.", "success");
          } else if (res.reason === "denied") {
            showToast("Permiso bloqueado en el navegador. Habilítalo desde los ajustes del sitio.", "error");
          }
        }
      } catch {
        showToast("No se pudo actualizar la suscripción de notificaciones.", "error");
      } finally {
        await renderPushToggle(container);
      }
    },
  });

  container.appendChild(label);
  container.appendChild(btn);
}

function setupDeferredUpdateLifecycle(reg) {
  const triggerCheck = () => reg.update().catch(() => {});
  let hadController = Boolean(navigator.serviceWorker.controller);

  // Cuando hay una nueva versión descargada en estado waiting, NO interrumpimos la sesión actual:
  // esperamos a que el usuario salga de la app o bloquee la pantalla, y la activamos al volver.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (reg.waiting) {
        updatePendingAfterHide = true;
      }
    } else if (document.visibilityState === "visible") {
      if (updatePendingAfterHide && reg.waiting) {
        updatePendingAfterHide = false;
        reg.waiting.postMessage({ type: "APPLY_PENDING_UPDATE" });
      } else {
        triggerCheck();
      }
    }
  });

  window.addEventListener("pagehide", () => {
    if (reg.waiting) {
      updatePendingAfterHide = true;
    }
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (refreshingForUpdate) return;
    refreshingForUpdate = true;
    window.location.reload();
  });

  setInterval(triggerCheck, UPDATE_CHECK_INTERVAL_MS);
}

async function syncTopbar(user) {
  currentUserRef = user || null;
  updateInstallButtonsVisibility();

  if (currentUserRef && isPushSupported()) {
    // Si ya concedió permiso antes de iniciar sesión (o al instalar), sincronizar con su cuenta en BD.
    if (Notification.permission === "granted" && (readStorage(PUSH_SYNC_NEEDED_KEY) === "1" || isStandaloneMode())) {
      await subscribeCurrentDevice({ askPermission: false }).catch(() => {});
    } else if (isStandaloneMode() && Notification.permission === "default") {
      setTimeout(() => {
        maybeOfferNotificationOnboarding({ forceAfterInstall: false });
      }, 900);
    }
  }
}

export async function initPwa() {
  if (initialized) return;
  initialized = true;

  window.alumniPwa = {
    promptInstall,
    syncTopbar,
    renderPushToggle,
    unsubscribeBeforeLogout: unsubscribeCurrentDevice,
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updateInstallButtonsVisibility();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    updateInstallButtonsVisibility();
    setTimeout(() => {
      maybeOfferNotificationOnboarding({ forceAfterInstall: true });
    }, 450);
  });

  if ("serviceWorker" in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      setupDeferredUpdateLifecycle(swRegistration);
    } catch {
      // Service Worker no disponible en entornos no seguros fuera de localhost/HTTPS
    }
  }

  if (window._alumniCurrentUser !== undefined) {
    await syncTopbar(window._alumniCurrentUser);
  } else {
    updateInstallButtonsVisibility();
  }
}
