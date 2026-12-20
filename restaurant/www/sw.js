/*
 * Service Worker for LEAF Restaurante (PWA static shell only).
 * Strictly NEVER caches /api/ requests, Desk pages, or user/fiscal data.
 */

const CACHE_NAME = "leaf-restaurant-shell-v4";
const OFFLINE_URL = "/offline";
const SHELL_ASSETS = [
  OFFLINE_URL,
  "/assets/restaurant/manifest.json?v=2",
  "/assets/restaurant/images/leaf-icon.png?v=2",
  "/assets/restaurant/images/restaurant-offline.jpg",
  "/assets/restaurant/images/pwa-icon-192.png?v=2",
  "/assets/restaurant/images/pwa-icon-512.png?v=2",
  "/assets/restaurant/images/apple-touch-icon-180.png?v=2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("leaf-restaurant-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never intercept API calls or uploaded files.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/private/") ||
    url.pathname.startsWith("/files/")
  ) {
    return;
  }

  // Navigation requests, the POS included: always the network, and the offline page when
  // it is unreachable. The visited page itself is never stored.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Static shell assets only: cache first, then network.
  if (SHELL_ASSETS.includes(url.pathname + url.search)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
