const V="roughitout-dev",F=["./","index.html","calculator.css","calculator.js","i18n.js","sync.js","settings.js","scan.js","scanui.js","scan-model.js","engine.js","tools.js","tools2.js","ask.js","config.js","manifest.webmanifest","brand/lockup-on-dark.png","brand/lockup-on-light.png","brand/logo-clean.webp","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/apple-touch-icon.png","favicon.ico","lang/fr.js","lang/es.js","lang/pt.js","lang/ha.js","lang/yo.js","lang/ig.js","lang/pcm.js","legal/privacy.html","legal/terms.html","legal/legal.css"];
// Rough It Out service worker: works offline. A new version waits until the person taps "Reload" in the app, so a page never mixes old and new files.
const DEV = V.endsWith("dev");   // running from source: always fetch fresh files, use the cache only when offline
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(F))));
self.addEventListener("message", e => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (DEV) return e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => e.request.mode === "navigate" ? caches.match("index.html") : Response.error())));   // offline: any page opens the app
});
