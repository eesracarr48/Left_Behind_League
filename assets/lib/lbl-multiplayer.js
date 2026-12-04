/* =========================================================
   Left Behind League · Firebase Realtime Database 3D Multiplayer
   - Ay (moon) ve Mars (mars) simülasyonları için ortak modül.
   - Firebase anahtarı girilmediğinde veya internet yokken
     simülasyonu bozmadan Solo/Offline modda çalışır.
   ========================================================= */

const FIREBASE_SDK_VER = "10.14.1";
let _fbModulesPromise = null;

async function loadFirebaseModules() {
  if (!_fbModulesPromise) {
    _fbModulesPromise = Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VER}/firebase-database.js`)
    ]);
  }
  return _fbModulesPromise;
}

function getFirebaseConfig() {
  try {
    if (window.LBL_FIREBASE_CONFIG) return window.LBL_FIREBASE_CONFIG;
    if (window.parent && window.parent !== window && window.parent.LBL_FIREBASE_CONFIG) {
      return window.parent.LBL_FIREBASE_CONFIG;
    }
  } catch (e) {}
  return null;
}

function getOptions() {
  const defaults = { defaultRoom: "genel", sendIntervalMs: 85, staleTimeoutMs: 25000 };
  try {
    if (window.LBL_MP_OPTIONS) return { ...defaults, ...window.LBL_MP_OPTIONS };
    if (window.parent && window.parent !== window && window.parent.LBL_MP_OPTIONS) {
      return { ...defaults, ...window.parent.LBL_MP_OPTIONS };
    }
  } catch (e) {}
  return defaults;
}

function getUrlRoom() {
  try {
    const q1 = new URLSearchParams(window.location.search).get("room");
    if (q1) return q1;
  } catch (e) {}
  try {
    if (window.parent && window.parent !== window) {
      const q2 = new URLSearchParams(window.parent.location.search).get("room");
      if (q2) return q2;
    }
  } catch (e) {}
  return null;
}

function isConfigValid(cfg) {
  return !!(
    cfg &&
    cfg.apiKey && !String(cfg.apiKey).includes("BURAYA_") &&
    cfg.databaseURL && !String(cfg.databaseURL).includes("BURAYA_") &&
    cfg.projectId && !String(cfg.projectId).includes("BURAYA_")
  );
}

function sanitizeRoom(raw) {
  const s = String(raw || "genel").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 18);
  return s || "genel";
}

function angleLerp(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function injectStyles() {
  if (document.getElementById("lbl-mp-style")) return;
  const st = document.createElement("style");
  st.id = "lbl-mp-style";
  st.textContent = `
    #mpHud{position:fixed;top:104px;left:18px;z-index:26;font:12.5px/1.35 "Segoe UI",system-ui,sans-serif;color:#eef4ff;user-select:none}
    body.heli-on #mpHud{top:auto;bottom:16px;left:18px}
    #mpBadge{display:inline-flex;align-items:center;gap:7px;background:rgba(8,12,22,.82);border:1px solid rgba(150,190,255,.42);border-radius:999px;padding:6px 12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.38)}
    #mpBadge .dot{width:8px;height:8px;border-radius:50%;background:#6b7280;flex:none}
    #mpBadge.on .dot{background:#4ade80;box-shadow:0 0 8px #4ade80}
    #mpBadge.off .dot{background:#f59e0b}
    #mpBadge.err .dot{background:#ef4444}
    #mpPanel{display:none;margin-top:8px;width:256px;max-width:86vw;background:rgba(8,12,22,.92);border:1px solid rgba(150,190,255,.4);border-radius:12px;padding:10px;box-shadow:0 12px 30px rgba(0,0,0,.55)}
    #mpPanel.open{display:block}
    #mpPanel .row{display:flex;gap:6px;margin-bottom:8px}
    #mpPanel input{flex:1;min-width:0;padding:6px 8px;border-radius:8px;border:1px solid rgba(150,190,255,.38);background:rgba(255,255,255,.09);color:#fff;font:inherit;outline:none}
    #mpPanel button{padding:6px 9px;border-radius:8px;border:1px solid rgba(150,190,255,.42);background:rgba(70,120,255,.32);color:#fff;cursor:pointer;font:inherit;font-weight:600}
    #mpPanel button:hover{background:rgba(70,120,255,.52)}
    #mpPlayers{max-height:86px;overflow:auto;font-size:12px;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,.14)}
    #mpPlayers .pl{display:flex;justify-content:space-between;padding:2px 4px;opacity:.94}
    #mpChatLog{max-height:92px;overflow:auto;font-size:11.5px;margin-bottom:6px;display:flex;flex-direction:column;gap:3px}
    #mpChatLog .msg{background:rgba(255,255,255,.07);padding:3px 6px;border-radius:6px;word-break:break-word}
    #mpChatLog .msg b{color:#9fc4ff}
    #mpEmotes{display:flex;gap:4px;margin-bottom:6px}
    #mpEmotes button{flex:1;padding:4px 0;font-size:14px}
    .mp-tag{position:fixed;transform:translate(-50%,-100%);pointer-events:none;z-index:12;background:rgba(8,12,24,.82);border:1px solid rgba(150,190,255,.48);color:#fff;font:600 11.5px/1.25 "Segoe UI",system-ui,sans-serif;padding:3px 8px;border-radius:999px;white-space:nowrap;display:none}
    .mp-tag .mp-bub{display:block;margin-bottom:3px;background:#ffffff;color:#111827;padding:3px 8px;border-radius:10px;font-weight:700;text-align:center}
    /* Mobil HUD aktifken sol tarafta (look-zone dışında) kal */
    body.mob-hud-on #mpHud{top:72px;left:10px;bottom:auto}
    body.mob-hud-on #vitals{top:112px !important}
    body.mob-hud-on #mpBadge{padding:4px 9px;font-size:11px}
    @media (orientation:portrait) and (max-width:600px){
      body.mob-hud-on #mpHud{top:106px;left:10px}
      body.mob-hud-on #vitals{top:146px !important}
    }
  `;
  document.head.appendChild(st);
}

export function createMultiplayer(ctx) {
  // ctx: { THREE, scene, camera, LBL, LBL_SCALE, planet, buildRover, buildHeli, getLocalState, getLang, onLocalWave }
  injectStyles();

  const opts = getOptions();
  let roomId = sanitizeRoom(getUrlRoom() || localStorage.getItem("lbl_mp_room") || opts.defaultRoom);
  const myId = "p_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);

  const remotes = new Map();
  const tmpV = new ctx.THREE.Vector3();

  let fb = null; // { appMod, dbMod, db }
  let connected = false;
  let connecting = false;
  let errorMsg = "";
  let started = false;
  let unsubPlayers = null;
  let unsubChat = null;
  let myRef = null;
  let lastSent = 0;
  let pendingEmote = null;
  let lastBubbleText = "";
  let lastBubbleUntil = 0;

  const hud = document.createElement("div");
  hud.id = "mpHud";
  hud.style.display = "none";
  hud.innerHTML = `
    <div id="mpBadge" class="off" title="Multiplayer">
      <span class="dot"></span>
      <span id="mpStatus">Offline</span>
    </div>
    <div id="mpPanel">
      <div class="row">
        <input id="mpRoomIn" maxlength="18" placeholder="Oda kodu..." value="${roomId}">
        <button type="button" id="mpRoomBtn">Katıl</button>
        <button type="button" id="mpCopyBtn" title="Davet linkini kopyala">🔗</button>
      </div>
      <div id="mpPlayers"></div>
      <div id="mpEmotes">
        <button type="button" data-em="wave" data-tr="👋 Selam!" data-en="👋 Hi!">👋</button>
        <button type="button" data-em="cheer" data-tr="🚀 Harika!" data-en="🚀 Awesome!">🚀</button>
        <button type="button" data-em="spin" data-tr="🤩 Buldum!" data-en="🤩 Found it!">🤩</button>
        <button type="button" data-em="jump" data-tr="🚙 Geliyorum!" data-en="🚙 Coming!">🚙</button>
      </div>
      <div id="mpChatLog"></div>
      <div class="row" style="margin-bottom:0">
        <input id="mpChatIn" maxlength="80" placeholder="Mesaj yaz...">
        <button type="button" id="mpChatSend">➤</button>
      </div>
    </div>
  `;
  document.body.appendChild(hud);

  const badge = hud.querySelector("#mpBadge");
  const statusEl = hud.querySelector("#mpStatus");
  const panel = hud.querySelector("#mpPanel");
  const roomIn = hud.querySelector("#mpRoomIn");
  const roomBtn = hud.querySelector("#mpRoomBtn");
  const copyBtn = hud.querySelector("#mpCopyBtn");
  const playersEl = hud.querySelector("#mpPlayers");
  const chatLog = hud.querySelector("#mpChatLog");
  const chatIn = hud.querySelector("#mpChatIn");
  const chatSend = hud.querySelector("#mpChatSend");

  // HUD etkileşimleri kamera veya WASD kontrollerini tetiklemesin
  ["pointerdown", "mousedown", "touchstart"].forEach(ev => {
    hud.addEventListener(ev, e => e.stopPropagation());
  });
  [roomIn, chatIn].forEach(inp => {
    inp.addEventListener("keydown", e => e.stopPropagation());
    inp.addEventListener("keyup", e => e.stopPropagation());
  });

  badge.onclick = () => panel.classList.toggle("open");

  function t(tr, en) {
    return (ctx.getLang ? ctx.getLang() : "tr") === "en" ? en : tr;
  }

  function refreshStaticTexts() {
    roomIn.placeholder = t("Oda kodu...", "Room code...");
    roomBtn.textContent = t("Katıl", "Join");
    chatIn.placeholder = t("Mesaj yaz...", "Type a message...");
    copyBtn.title = t("Davet linkini kopyala", "Copy invite link");
    updateBadge();
  }

  function updateBadge() {
    const count = remotes.size + (connected ? 1 : 0);
    if (!isConfigValid(getFirebaseConfig())) {
      badge.className = "off";
      statusEl.textContent = t("Solo · Key Yok", "Solo · No Key");
      return;
    }
    if (errorMsg) {
      badge.className = "err";
      statusEl.textContent = t("Bağlantı Hatası", "Connection Error");
      return;
    }
    if (connecting) {
      badge.className = "off";
      statusEl.textContent = t("Bağlanıyor…", "Connecting…");
      return;
    }
    badge.className = connected ? "on" : "off";
    statusEl.textContent = connected
      ? `${roomId} · ${count} ${t("kâşif", "online")}`
      : t("Offline", "Offline");
  }

  function renderPlayerList() {
    const loc = ctx.getLocalState();
    let html = `<div class="pl"><span>🟢 ${escapeHtml(loc.name || t("Kâşif", "Explorer"))} (${t("Sen", "You")})</span><span>${loc.found || 0}★</span></div>`;
    for (const [, r] of remotes) {
      const st = r.target;
      const modeIc = st.heli ? "🚁" : st.ride ? "🚙" : "🚶";
      html += `<div class="pl"><span>${modeIc} ${escapeHtml(st.name || t("Kâşif", "Explorer"))}</span><span>${st.found || 0}★</span></div>`;
    }
    playersEl.innerHTML = html;
    updateBadge();
  }

  function disposeObj(o) {
    if (!o) return;
    if (ctx.LBL && typeof ctx.LBL.disposeTree === "function") {
      try { ctx.LBL.disposeTree(o); } catch (e) {}
    }
  }

  function removeRemote(uid) {
    const r = remotes.get(uid);
    if (!r) return;
    ctx.scene.remove(r.group);
    disposeObj(r.avatar);
    if (r.tagEl && r.tagEl.parentNode) r.tagEl.remove();
    remotes.delete(uid);
  }

  function clearAllRemotes() {
    for (const uid of Array.from(remotes.keys())) removeRemote(uid);
  }

  function buildRemoteMesh(uid, data) {
    const group = new ctx.THREE.Group();
    const avCfg = data.avatar || {
      gender: "kiz", skin: "ten2", hairStyle: "kisa",
      hairColor: "kahve", face: "mutlu", outfit: "tulum", accessory: "astronot"
    };
    const avatar = ctx.LBL.buildAvatar3D(avCfg);
    avatar.scale.setScalar(ctx.LBL_SCALE || 0.62);
    avatar.traverse(o => { if (o.isMesh) o.castShadow = true; });
    group.add(avatar);

    let roverMesh = null;
    if (typeof ctx.buildRover === "function") {
      try {
        roverMesh = ctx.buildRover();
        roverMesh.scale.setScalar(1.18);
        roverMesh.visible = false;
        group.add(roverMesh);
      } catch (e) {}
    }

    let heliMesh = null;
    if (typeof ctx.buildHeli === "function") {
      try {
        heliMesh = ctx.buildHeli();
        heliMesh.visible = false;
        group.add(heliMesh);
      } catch (e) {}
    }

    ctx.scene.add(group);

    const tagEl = document.createElement("div");
    tagEl.className = "mp-tag";
    document.body.appendChild(tagEl);

    const rec = {
      uid,
      group,
      avatar,
      avatarKey: JSON.stringify(avCfg),
      roverMesh,
      heliMesh,
      tagEl,
      anim: { t: 0, phase: 0, walk: 0, moving: false, lookYaw: 0, react: null },
      pos: { x: data.x || 0, y: data.y || 0, z: data.z || 0, yaw: data.yaw || 0 },
      target: { ...data },
      lastEmoteTs: data.emoteTs || 0
    };
    group.position.set(rec.pos.x, rec.pos.y, rec.pos.z);
    remotes.set(uid, rec);
    return rec;
  }

  async function disconnectCurrent() {
    if (unsubPlayers) { unsubPlayers(); unsubPlayers = null; }
    if (unsubChat) { unsubChat(); unsubChat = null; }
    if (myRef && fb) {
      try { await fb.dbMod.remove(myRef); } catch (e) {}
      myRef = null;
    }
    clearAllRemotes();
    chatLog.innerHTML = "";
    connected = false;
  }

  async function connectRoom(nextRoom) {
    roomId = sanitizeRoom(nextRoom);
    roomIn.value = roomId;
    try { localStorage.setItem("lbl_mp_room", roomId); } catch (e) {}

    await disconnectCurrent();
    errorMsg = "";

    const cfg = getFirebaseConfig();
    if (!isConfigValid(cfg)) {
      connecting = false;
      updateBadge();
      renderPlayerList();
      return;
    }

    connecting = true;
    updateBadge();

    try {
      const [appMod, dbMod] = await loadFirebaseModules();
      const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(cfg);
      const db = dbMod.getDatabase(app);
      fb = { appMod, dbMod, db };
    } catch (e) {
      console.warn("[LBL-MP] Firebase bağlantı hatası:", e);
      connecting = false;
      errorMsg = String(e && e.message || e);
      updateBadge();
      renderPlayerList();
      return;
    }

    const { ref, onValue, onDisconnect, query, limitToLast } = fb.dbMod;
    const basePath = `rooms/${roomId}/${ctx.planet}`;
    const playersRef = ref(fb.db, `${basePath}/players`);
    myRef = ref(fb.db, `${basePath}/players/${myId}`);

    onDisconnect(myRef).remove().catch(() => {});
    connecting = false;
    connected = true;
    pushLocalState(true);

    unsubPlayers = onValue(playersRef, snap => {
      const val = snap.val() || {};
      const now = Date.now();
      const seen = new Set();

      for (const [uid, p] of Object.entries(val)) {
        if (uid === myId || !p) continue;
        if (p.ts && now - p.ts > opts.staleTimeoutMs) continue;
        seen.add(uid);

        let rec = remotes.get(uid);
        if (!rec) {
          rec = buildRemoteMesh(uid, p);
        } else if (p.avatar) {
          const avKey = JSON.stringify(p.avatar);
          if (avKey !== rec.avatarKey) {
            rec.group.remove(rec.avatar);
            disposeObj(rec.avatar);
            rec.avatar = ctx.LBL.buildAvatar3D(p.avatar);
            rec.avatar.scale.setScalar(ctx.LBL_SCALE || 0.62);
            rec.avatar.traverse(o => { if (o.isMesh) o.castShadow = true; });
            rec.group.add(rec.avatar);
            rec.avatarKey = avKey;
          }
        }
        rec.target = p;
        if (p.emote && p.emoteTs && p.emoteTs !== rec.lastEmoteTs) {
          rec.lastEmoteTs = p.emoteTs;
          rec.anim.react = { type: p.emote, start: rec.anim.t };
        }
      }

      for (const uid of Array.from(remotes.keys())) {
        if (!seen.has(uid)) removeRemote(uid);
      }
      renderPlayerList();
    }, err => {
      console.warn("[LBL-MP] Okuma hatası (Database Rules kontrol edin):", err);
      errorMsg = "rules";
      connected = false;
      updateBadge();
    });

    const chatQ = query(ref(fb.db, `${basePath}/chat`), limitToLast(14));
    unsubChat = onValue(chatQ, snap => {
      const val = snap.val() || {};
      const rows = Object.values(val).sort((a, b) => (a.ts || 0) - (b.ts || 0));
      chatLog.innerHTML = rows.map(m =>
        `<div class="msg"><b>${escapeHtml(m.name || "Kâşif")}:</b> ${escapeHtml(m.text || "")}</div>`
      ).join("");
      chatLog.scrollTop = chatLog.scrollHeight;
    });

    renderPlayerList();
  }

  function pushLocalState(force = false) {
    if (!connected || !myRef || !fb || !started) return;
    const now = performance.now();
    if (!force && now - lastSent < opts.sendIntervalMs) return;
    lastSent = now;

    const s = ctx.getLocalState();
    const payload = {
      name: (s.name || "Kâşif").slice(0, 16),
      x: Math.round(s.x * 100) / 100,
      y: Math.round(s.y * 100) / 100,
      z: Math.round(s.z * 100) / 100,
      yaw: Math.round(s.yaw * 1000) / 1000,
      moving: !!s.moving,
      run: !!s.run,
      onG: !!s.onG,
      ride: !!s.ride,
      heli: !!s.heli,
      found: s.found || 0,
      avatar: s.avatar || null,
      bubble: Date.now() < lastBubbleUntil ? lastBubbleText : "",
      ts: Date.now()
    };
    if (pendingEmote) {
      payload.emote = pendingEmote.type;
      payload.emoteTs = pendingEmote.ts;
      pendingEmote = null;
    }
    fb.dbMod.update(myRef, payload).catch(() => {});
  }

  function sendChat(text) {
    const clean = String(text || "").trim().slice(0, 80);
    if (!clean) return;
    lastBubbleText = clean;
    lastBubbleUntil = Date.now() + 4500;
    if (connected && fb) {
      const loc = ctx.getLocalState();
      const { ref, push } = fb.dbMod;
      push(ref(fb.db, `rooms/${roomId}/${ctx.planet}/chat`), {
        uid: myId,
        name: (loc.name || "Kâşif").slice(0, 16),
        text: clean,
        ts: Date.now()
      }).catch(() => {});
      pushLocalState(true);
    }
  }

  roomBtn.onclick = () => connectRoom(roomIn.value);
  roomIn.addEventListener("keydown", e => { if (e.key === "Enter") connectRoom(roomIn.value); });

  copyBtn.onclick = () => {
    try {
      const baseHref = (window.parent && window.parent !== window) ? window.parent.location.href : window.location.href;
      const u = new URL(baseHref);
      u.searchParams.set("room", roomId);
      navigator.clipboard.writeText(u.toString());
      copyBtn.textContent = "✅";
      setTimeout(() => { copyBtn.textContent = "🔗"; }, 1400);
    } catch (e) {}
  };

  chatSend.onclick = () => { sendChat(chatIn.value); chatIn.value = ""; };
  chatIn.addEventListener("keydown", e => {
    if (e.key === "Enter") { sendChat(chatIn.value); chatIn.value = ""; }
  });

  hud.querySelectorAll("#mpEmotes button").forEach(btn => {
    btn.onclick = () => {
      pendingEmote = { type: btn.dataset.em, ts: Date.now() };
      if (ctx.onLocalWave && btn.dataset.em === "wave") ctx.onLocalWave();
      sendChat(t(btn.dataset.tr, btn.dataset.en));
      pushLocalState(true);
    };
  });

  const cleanup = () => {
    if (myRef && fb) {
      try { fb.dbMod.remove(myRef); } catch (e) {}
    }
  };
  window.addEventListener("beforeunload", cleanup);
  window.addEventListener("pagehide", cleanup);

  refreshStaticTexts();

  return {
    start() {
      if (started) return;
      started = true;
      hud.style.display = "block";
      refreshStaticTexts();
      connectRoom(roomId);
    },
    updateLang() {
      refreshStaticTexts();
      renderPlayerList();
    },
    tick(dt) {
      if (!started) return;
      pushLocalState(false);

      const loc = ctx.getLocalState();
      const k = Math.min(1, dt * 10);

      for (const [, r] of remotes) {
        const tgt = r.target;
        r.pos.x += ((tgt.x || 0) - r.pos.x) * k;
        r.pos.y += ((tgt.y || 0) - r.pos.y) * k;
        r.pos.z += ((tgt.z || 0) - r.pos.z) * k;
        r.pos.yaw = angleLerp(r.pos.yaw, tgt.yaw || 0, k);

        r.group.position.set(r.pos.x, r.pos.y, r.pos.z);
        r.group.rotation.y = r.pos.yaw + Math.PI;

        const inHeli = !!tgt.heli;
        const inRide = !!tgt.ride && !inHeli;

        if (r.roverMesh) r.roverMesh.visible = inRide;
        if (r.heliMesh) r.heliMesh.visible = inHeli;
        r.avatar.visible = !inHeli;
        r.avatar.position.y = inRide ? 0.72 : 0;

        r.anim.moving = !!tgt.moving && !inRide && !inHeli;
        if (ctx.LBL && typeof ctx.LBL.animateAvatar === "function") {
          ctx.LBL.animateAvatar(r.avatar, r.anim, dt * (tgt.run ? 1.45 : 1));
        }

        const dist = Math.hypot(r.pos.x - loc.x, r.pos.z - loc.z);
        if (dist < 160) {
          tmpV.set(r.pos.x, r.pos.y + (inHeli ? 3.2 : inRide ? 2.6 : 2.15), r.pos.z).project(ctx.camera);
          if (tmpV.z < 1 && Math.abs(tmpV.x) < 1.05 && Math.abs(tmpV.y) < 1.05) {
            r.tagEl.style.display = "block";
            r.tagEl.style.left = ((tmpV.x + 1) / 2 * innerWidth) + "px";
            r.tagEl.style.top = ((1 - tmpV.y) / 2 * innerHeight) + "px";
            const bub = tgt.bubble ? `<span class="mp-bub">${escapeHtml(tgt.bubble)}</span>` : "";
            r.tagEl.innerHTML = `${bub}${escapeHtml(tgt.name || "Kâşif")} · ${Math.round(dist)} m`;
          } else {
            r.tagEl.style.display = "none";
          }
        } else {
          r.tagEl.style.display = "none";
        }
      }
    }
  };
}
