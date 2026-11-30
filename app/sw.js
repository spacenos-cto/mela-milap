// Offline app shell for the volunteer phone (only runs on HTTPS, e.g. Firebase Hosting, or localhost).
const CACHE = "mela-milap-v6";
const FILES = ["./", "index.html", "desk.html", "style.css", "manifest.webmanifest", "data/reports.json",
  "sos.html", "study.html", "band.html", "landing.html", "src/band.js", "src/band-page.js", "src/speaker.js", "fonts/bodoni-moda-latin-700-normal.woff2", "fonts/bodoni-moda-latin-900-normal.woff2", "fonts/bodoni-moda-latin-400-italic.woff2", "fonts/source-serif-4-latin-300-normal.woff2", "fonts/source-serif-4-latin-300-italic.woff2", "fonts/source-serif-4-latin-400-normal.woff2", "fonts/source-serif-4-latin-600-normal.woff2", "fonts/source-serif-4-latin-ext-300-normal.woff2", "fonts/pirata-one-latin-400-normal.woff2", "fonts/noto-serif-devanagari-devanagari-400-normal.woff2", "fonts/geist-sans-latin-400-normal.woff2", "fonts/geist-sans-latin-500-normal.woff2", "fonts/geist-sans-latin-600-normal.woff2", "fonts/geist-sans-latin-700-normal.woff2", "fonts/geist-sans-latin-800-normal.woff2", "fonts/geist-mono-latin-500-normal.woff2", "fonts/geist-mono-latin-700-normal.woff2", "src/phone.js", "src/desk.js", "src/sos.js", "src/beacon.js", "src/icons.js", "src/radar.js", "src/ai.js", "src/ui.js", "src/store.js", "src/link-rtc.js", "src/sync.js", "src/firebase-config.js",
  "src/core/aliases.js", "src/core/fields.js", "src/core/matcher.js", "src/core/rules-extract.js", "src/core/study.js",
  "vendor/firebase-app.js", "vendor/firebase-ai.js", "vendor/firebase-app-check.js", "vendor/firebase-firestore.js", "vendor/qrcode.js", "vendor/jsQR.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Network first (fresh code when online), cache when offline. API calls are never cached.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
