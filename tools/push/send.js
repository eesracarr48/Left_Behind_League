/* Left-Behind League · bildirim gönderici
   GitHub Actions her 15 dakikada bir çalıştırır.
   - Süresi dolan Kâşif Üssü işleri için: "bir iş bitti" bildirimi
   - Bugün uygulamayı açmayanlara 18:00–21:00 arası günde en fazla 1 hatırlatma
   Gece 21:00–09:00 arası (oyuncunun saatine göre) hiç bildirim gönderilmez. */
const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
if (!sa.project_id) { console.error("FIREBASE_SERVICE_ACCOUNT secret eksik."); process.exit(1); }
const cfgTxt = fs.readFileSync(path.join(__dirname, "..", "..", "firebase-config.js"), "utf8");
const dbURL = (cfgTxt.match(/databaseURL\s*:\s*["']([^"']+)["']/) || [])[1];
if (!dbURL) { console.error("firebase-config.js içinde databaseURL bulunamadı."); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: dbURL });
const db = admin.database();
const fcm = admin.messaging();

const URL_APP = "https://eesracarr48.github.io/Left_Behind_League/?tab=simSec";
const T = {
  done: { tr: ["Kâşif Üssü", "✅ Bir iş bitti! Gidip bak, sıradaki adım seni bekliyor."], en: ["Explorer Base", "✅ A job is done! Come and see your next step."] },
  daily: {
    tr: [["Kâşif Üssü", "🧑‍🚀 Bugünkü dış görev hakkın hazır."], ["Kâşif Üssü", "🔭 Kahramanlar seni bekliyor. Bugün kimi uyandıracaksın?"], ["Kâşif Üssü", "🛰️ Tarayıcın yeni malzemeler buldu."]],
    en: [["Explorer Base", "🧑‍🚀 Today's spacewalk is ready."], ["Explorer Base", "🔭 The heroes are waiting. Who will you wake today?"], ["Explorer Base", "🛰️ Your scanner found new materials."]]
  }
};
const DAY = 864e5;

async function send(token, title, body, tag) {
  await fcm.send({
    token,
    data: { title, body, tag, url: URL_APP },
    webpush: { headers: { Urgency: "high", TTL: "43200" } }
  });
}

(async () => {
  const now = Date.now();
  const snap = await db.ref("push").get();
  const all = snap.val() || {};
  let sent = 0, removed = 0;
  for (const [id, d] of Object.entries(all)) {
    if (!d || !d.token) continue;
    if (d.on === false) continue;
    const tz = Number(d.tz) || 180;                 /* dakika, UTC'ye göre */
    const local = new Date(now + tz * 60000);
    const hour = local.getUTCHours();
    const quiet = hour >= 21 || hour < 9;
    const lang = d.lang === "en" ? "en" : "tr";
    const today = Math.floor((now + tz * 60000) / DAY);
    const upd = {};
    try {
      /* 1) süresi dolan işler (Mars ve Ay ayrı) */
      if (!quiet) {
        for (const w of ["mars", "moon"]) {
          const due = Number(d["due_" + w]) || 0;
          if (due && due <= now && d["sent_" + w] !== due && !(Number(d.ts) > due)) {
            await send(d.token, T.done[lang][0], T.done[lang][1], "done-" + w);
            upd["sent_" + w] = due; sent++;
          } else if (due && Number(d.ts) > due && d["sent_" + w] !== due) {
            upd["sent_" + w] = due;                   /* oyuncu zaten açıp görmüş */
          }
        }
      }
      /* 2) günlük hatırlatma: 18:00–21:00 arası, bugün açmadıysa, günde 1 kez */
      const seenDay = Math.floor((Number(d.ts || 0) + tz * 60000) / DAY);
      if (hour >= 18 && hour < 21 && d.dailyDay !== today && seenDay < today && !upd.sent_mars && !upd.sent_moon) {
        const list = T.daily[lang], m = list[today % list.length];
        await send(d.token, m[0], m[1], "daily");
        upd.dailyDay = today; sent++;
      }
      if (Object.keys(upd).length) await db.ref("push/" + id).update(upd);
    } catch (e) {
      const code = e && (e.code || (e.errorInfo && e.errorInfo.code)) || "";
      if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) {
        await db.ref("push/" + id).remove(); removed++;   /* uygulama silinmiş ya da izin kapatılmış */
      } else console.warn(id, code || e.message);
    }
  }
  console.log(`Kayıtlı cihaz: ${Object.keys(all).length} · gönderilen: ${sent} · silinen: ${removed}`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
