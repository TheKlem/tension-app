// Service worker : l'app s'ouvre même sans réseau.
// - fichiers de l'app : réseau d'abord (pour recevoir les mises à jour), cache en secours
// - bibliothèques (CDN) : cache d'abord, téléchargés une seule fois
// - API Anthropic : jamais mise en cache

const VERSION = "v9";
const APP_CACHE = `app-${VERSION}`;
const LIB_CACHE = "libs-v1";
const APP_FILES = [
  "./", "index.html", "style.css", "app.js", "ocr-claude.js", "export-pdf.js", "alerts.js", "chart.js", "backup.js", "exif.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/apple-touch-icon.png",
];
const LIB_HOSTS = ["cdn.jsdelivr.net", "esm.sh"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== APP_CACHE && key !== LIB_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(LIB_CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: "no-cache" }); // revalide auprès du serveur : mises à jour immédiates
        if (res.ok) (await caches.open(APP_CACHE)).put(req, res.clone());
        return res;
      } catch {
        return (await caches.match(req, { ignoreSearch: true })) || caches.match("index.html");
      }
    })());
  }
});
