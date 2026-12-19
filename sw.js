/* Geride Kalanlar Ligi · service worker
   Sayfalar: önce internet, yoksa kayıtlı kopya. Resim/ikon/3D kütüphane: önce kayıtlı kopya. */
const VERSION = "lbl-16863b4a";
const CORE = ["./", "./index.html", "./manifest.json", "./assets/icons/icon-192.png", "./assets/icons/icon-512.png"];
/* büyük dosyalar kurulumu bekletmesin: uygulama hazır olduktan sonra arka planda kaydedilir */
const LATER = ["./sim/moon.html?v=1438fea0", "./sim/mars.html?v=1438fea0", "./assets/lib/three.module.min.js", "./assets/lib/lbl-multiplayer.js"];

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

/* Bildirim (Firebase Cloud Messaging): sunucudan gelen mesajı göster, tıklanınca uygulamayı aç */
self.addEventListener("push", e => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = j.data || j.notification || j; } catch (err) { d = { body: e.data ? e.data.text() : "" }; }
  const title = d.title || "Left-Behind League";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "", icon: "assets/icons/icon-192.png", badge: "assets/icons/icon-192.png",
    tag: d.tag || "lbl", data: { url: d.url || "./?tab=simSec" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ("focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
