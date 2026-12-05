/* Geride Kalanlar Ligi · service worker
   Sayfalar: önce internet, yoksa kayıtlı kopya. Resim/ikon/3D kütüphane: önce kayıtlı kopya. */
const VERSION = "lbl-22486e46";
const CORE = ["./", "./index.html", "./manifest.json", "./assets/icons/icon-192.png", "./assets/icons/icon-512.png"];
/* büyük dosyalar kurulumu bekletmesin: uygulama hazır olduktan sonra arka planda kaydedilir */
const LATER = ["./sim/moon.html?v=757a09cf", "./sim/mars.html?v=757a09cf", "./assets/lib/three.module.min.js", "./assets/lib/lbl-multiplayer.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
  caches.open(VERSION).then(c => LATER.forEach(u => c.add(u).catch(() => {})));
});

function putCopy(req, res) {
  if (res && (res.ok || res.type === "opaque")) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
  return res;
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (/goatcounter|gc\.zgo\.at|sketchfab|firebaseio\.com|firebasedatabase\.app|www\.gstatic\.com/.test(url.host) || url.pathname.endsWith("firebase-config.js")) return;   /* sayaç, dış 3D ve çok oyunculu sunucu: kayda alma */
  const sameOrigin = url.origin === self.location.origin;
  const isPage = req.mode === "navigate" || (sameOrigin && /\.html$/.test(url.pathname));
  if (isPage) {
    e.respondWith(fetch(req).then(r => putCopy(req, r))
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("./index.html"))));
    return;
  }
  const cacheable = sameOrigin || /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!cacheable) return;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => putCopy(req, r))));
});
