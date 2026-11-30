/* Service worker «Курпоинтов».
   Стратегии:
   - навигация (HTML) — network-first, при обрыве сети отдаём кэш или /offline;
   - статика (_next/static, иконки, шрифты) — cache-first с обновлением в фоне;
   - API и POST — не кэшируем. */

const VERSION = "v3";
const STATIC_CACHE = `kp-static-${VERSION}`;
const PAGE_CACHE = `kp-pages-${VERSION}`;
const OFFLINE_URL = "/offline";

const PRECACHE = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/favicon-32.png",
  "/logo.png",
  "/coin.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      await staticCache.addAll(PRECACHE).catch(() => undefined);

      // подтягиваем JS/CSS самой офлайн-страницы, чтобы она открывалась без сети
      try {
        const response = await fetch(OFFLINE_URL, { cache: "reload" });
        if (response.ok) {
          const html = await response.clone().text();
          await staticCache.put(OFFLINE_URL, response);
          const assets = new Set();
          for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
            assets.add(match[1]);
          }
          await Promise.all(
            [...assets].map(async (url) => {
              try {
                const asset = await fetch(url, { cache: "reload" });
                if (asset.ok) await staticCache.put(url, asset);
              } catch {}
            }),
          );
        }
      } catch {}

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("kp-") && k !== STATIC_CACHE && k !== PAGE_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/icons/") ||
  url.pathname.startsWith("/images/") ||
  /\.(?:css|js|woff2?|png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname);

const isHmr = (url) => url.pathname.includes("webpack-hmr") || url.pathname.includes("hot-update");

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (isHmr(url)) return;

  // статика — из кэша
  if (isStatic(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            return response;
          }),
      ),
    );
    return;
  }

  // навигация — сеть, при неудаче кэш, затем офлайн-страница
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(PAGE_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          // для незакэшированного адреса уводим на /offline, чтобы HTML и URL совпадали
          const offline = await caches.match(OFFLINE_URL);
          if (offline) {
            const url = new URL(request.url);
            if (url.pathname !== OFFLINE_URL) return Response.redirect(OFFLINE_URL, 302);
            return offline;
          }
          return new Response("Нет подключения к сети", {
            status: 503,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }),
    );
  }
});

// Пуш-уведомления и фоновая синхронизация зарезервированы под следующий этап.
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});
