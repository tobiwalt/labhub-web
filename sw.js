// Keeps the app itself available offline. Group data is never cached here:
// it lives in the page's own storage and comes from GitHub.
const CACHE = "labhub-group-v3";
const SHELL = ["./", "index.html", "app.css", ...["app", "core", "ui", "calendar", "people", "leave", "map", "devices", "chem", "live", "order", "wiki", "settings"].map((m) => `js/${m}.js`), "manifest.webmanifest", "icon.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // GitHub API: straight through
  // Network first, so an update shows on the next open; the cache when offline.
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
