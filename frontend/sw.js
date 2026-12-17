/* Service Worker de Red Alumni UAJMS
 * - Descarga nuevas versiones en segundo plano y espera en estado `waiting` sin interrumpir al usuario.
 * - Se activa al cerrar/reabrir la app o al recibir APPLY_PENDING_UPDATE tras volver de bloqueo/segundo plano.
 * - Maneja Web Push en pantalla bloqueada y sincroniza lectura solo al hacer clic (descartar conserva la interna).
 */

const CACHE_NAME = "alumni-pwa-v2";
const PRECACHE_ASSETS = [
  "/manifest.webmanifest",
  "/assets/logo-informatica.png",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png",
  "/css/styles.css?v=20261217_navbar",
  "/js/api.js?v=20261217_navbar",
  "/js/ui.js?v=20261217_navbar",
  "/js/pwa.js?v=20261217_navbar",
];

self.addEventListener("install", (event) => {
  // No llamamos self.skipWaiting() aquí: la nueva versión se descarga y espera
  // hasta que el usuario salga/bloquee y vuelva a abrir la aplicación.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("alumni-pwa-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "APPLY_PENDING_UPDATE") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  // Assets estáticos (iconos/imágenes locales): Cache-First con actualización de respaldo
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // Navegación HTML, JS y CSS: Network-First para reflejar siempre lo último del servidor
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (request.mode === "navigate" || /\.(?:css|js|webmanifest)$/i.test(url.pathname))) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("/portada.html")))
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = typeof payload.title === "string" && payload.title.trim()
    ? payload.title.trim()
    : "Red Alumni · UAJMS";
  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const url = typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/";
  const notificationId = payload.notificationId || null;
  const tag = payload.tag || (notificationId ? `notif-${notificationId}` : "alumni-general");

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/assets/icons/icon-192.png",
      badge: "/assets/icons/icon-192.png",
      tag,
      renotify: true,
      vibrate: [150, 80, 150],
      requireInteraction: false,
      data: { url, notificationId },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const rawUrl = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/";
  const notificationId = data.notificationId ? String(data.notificationId) : null;

  const targetUrlObj = new URL(rawUrl, self.location.origin);
  if (notificationId) {
    targetUrlObj.searchParams.set("notif_read", notificationId);
  }
  const targetUrl = targetUrlObj.href;

  event.waitUntil((async () => {
    // Al hacer clic en la notificación push, marcamos como leída también la notificación interna.
    if (notificationId) {
      await fetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
        method: "PATCH",
        credentials: "include",
      }).catch(() => {});
    }

    const windowClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windowClients) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        try {
          await client.navigate(targetUrl);
        } catch {}
        return client.focus();
      }
    }
    if (self.clients.openWindow) {
      return self.clients.openWindow(targetUrl);
    }
    return null;
  })());
});

// Descartar/deslizar la notificación en el celular (notificationclose) NO borra ni marca como leída
// la notificación interna: seguirá disponible en la campana del portal.
