/* Build 1231s: Healthy Return Features — "A Moment with Jesus", Gentle Share, New From Following, Sunday Live Banner & Opt-In Web Push */
(function () {
  "use strict";
  var DATA = null, LOAD_P = null;
  var INITIAL_MOMENT = (function () { try { var q = new URLSearchParams(location.search).get("moment"); return q ? q.trim() : ""; } catch (e) { return ""; } })();
  var M = { open: false, yt: null, ready: false, playing: false, muted: true, soundWanted: false, ccOn: true, item: null, done: false, endTimer: 0 };

  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  /* Same daily Moment for everyone each day (Asia/Manila UTC+8) */
  function manilaToday() {
    var d = new Date(Date.now() + 8 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  }
  function fmtDateLabel(iso) {
    try {
      var p = String(iso || "").split("-");
      var dt = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
      return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    } catch (e) { return iso || ""; }
  }

  function loadDaily() {
    if (DATA) return Promise.resolve(DATA);
    if (LOAD_P) return LOAD_P;
    LOAD_P = fetch("moments-daily.json?b=1231v")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { DATA = d && d.days ? d : { days: {} }; return DATA; })
      .catch(function () { DATA = { days: {} }; return DATA; });
    return LOAD_P;
  }

  function pickForDate(dateKey) {
    var days = (DATA && DATA.days) || {};
    var k = dateKey || manilaToday();
    if (days[k]) return days[k];
    var keys = Object.keys(days).sort();
    if (!keys.length) return null;
    // Deterministic fallback cycling through curated days
    var hash = 0;
    for (var i = 0; i < k.length; i++) hash = ((hash << 5) - hash + k.charCodeAt(i)) | 0;
    return days[keys[Math.abs(hash) % keys.length]];
  }

  function ensureYtApi(cb) {
    if (window.YT && window.YT.Player) return cb();
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (typeof prev === "function") try { prev(); } catch (e) {} cb(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      var sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(sc);
    }
  }

  /* ---------- Gentle Share (at most once per session, below player, never a popup) ---------- */
  var GSHARE_KEY = "jr_gentle_share_1231s";
  function showGentleShare(anchorEl, title, url) {
    try { if (sessionStorage.getItem(GSHARE_KEY) === "1") return false; } catch (e) {}
    if (!anchorEl) return false;
    var old = anchorEl.querySelector(".jr-gshare");
    if (old) old.remove();
    try { sessionStorage.setItem(GSHARE_KEY, "1"); } catch (e) {}
    var el = document.createElement("div");
    el.className = "jr-gshare";
    el.innerHTML = '<span>💛 Know someone who needs this today?</span>' +
      '<button type="button" class="jr-gshare-go">Share</button>' +
      '<button type="button" class="jr-gshare-x" aria-label="Dismiss">✕</button>';
    el.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (ev.target.closest(".jr-gshare-go")) {
        var shareU = url || (location.origin + "/app/?moment=" + manilaToday());
        var shareTxt = (title ? (title + " — ") : "") + "Thought of you today. Watch on JesusReels ✝\n" + shareU;
        if (navigator.share) navigator.share({ title: title || "A Moment with Jesus", text: shareTxt, url: shareU }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(shareTxt).catch(function () {});
        el.remove();
      } else if (ev.target.closest(".jr-gshare-x")) {
        el.remove();
      }
    });
    anchorEl.appendChild(el);
    return true;
  }

  /* ---------- Calm "A Moment with Jesus" Sanctuary Screen ---------- */
  function clearEndTimer() { if (M.endTimer) { clearInterval(M.endTimer); M.endTimer = 0; } }

  function markDone() {
    clearEndTimer();
    M.done = true;
    M.playing = false;
    try { if (M.yt && M.ready) M.yt.pauseVideo(); } catch (e) {}
    var doneBox = $("#jrmDone");
    if (doneBox) doneBox.hidden = false;
    var foot = $("#jrmFoot");
    if (foot && M.item) {
      showGentleShare(foot, "A Moment with Jesus (" + M.item.ref + ")", location.origin + "/app/?moment=" + M.item.date);
    }
    syncMomentUi();
  }

  function syncMomentUi() {
    var pb = $("#jrmPlay"); if (pb) pb.textContent = M.playing ? "⏸ Pause" : "▶ Play";
    var sb = $("#jrmSnd"); if (sb) { sb.textContent = M.muted ? "🔇 Sound" : "🔊 On"; sb.classList.toggle("on", !M.muted); }
    var cb = $("#jrmCc"); if (cb) cb.classList.toggle("on", M.ccOn);
  }

  function applyMomentCc(on) {
    M.ccOn = !!on;
    syncMomentUi();
    try {
      if (!M.yt || !M.ready) return;
      if (M.ccOn) { if (M.yt.loadModule) M.yt.loadModule("captions"); }
      else { if (M.yt.unloadModule) M.yt.unloadModule("captions"); }
    } catch (e) {}
  }

  function mountMomentPlayer(item) {
    if (!item || !item.v) return;
    if (window.JRPlayer && window.JRPlayer.claim) window.JRPlayer.claim("moment", item.date);
    else if (window.JRStopAllPlayers) window.JRStopAllPlayers("moment");
    clearEndTimer();
    var startSec = Math.max(0, Number(item.start) || 0);
    var endSec = Number(item.end) || 0;
    function watchEnd() {
      clearEndTimer();
      if (!endSec || endSec <= startSec) return;
      M.endTimer = setInterval(function () {
        if (!M.open || !M.yt || !M.ready) return;
        try {
          var cur = Number(M.yt.getCurrentTime && M.yt.getCurrentTime()) || 0;
          if (cur >= endSec - 0.5) markDone();
        } catch (e) {}
      }, 500);
    }
    if (M.yt && M.ready) {
      try {
        M.yt.loadVideoById({ videoId: item.v, startSeconds: startSec });
        if (M.soundWanted && !M.muted) { M.yt.unMute(); if (M.yt.setVolume) M.yt.setVolume(100); }
        else M.yt.mute();
        M.yt.playVideo();
        M.playing = true;
        watchEnd();
        syncMomentUi();
      } catch (e) {}
      return;
    }
    ensureYtApi(function () {
      if (!$("#jrmPlayer")) return;
      M.yt = new window.YT.Player("jrmPlayer", {
        videoId: item.v,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: {
          mute: 1, autoplay: 1, start: startSec, controls: 1, playsinline: 1, rel: 0,
          iv_load_policy: 3, modestbranding: 1, cc_load_policy: 1, origin: location.origin,
        },
        events: {
          onReady: function () {
            M.ready = true;
            try {
              if (M.soundWanted && !M.muted) { M.yt.unMute(); if (M.yt.setVolume) M.yt.setVolume(100); }
              else M.yt.mute();
              M.yt.playVideo();
            } catch (e) {}
            M.playing = true;
            watchEnd();
            syncMomentUi();
          },
          onStateChange: function (ev) {
            if (ev.data === 1) { M.playing = true; watchEnd(); syncMomentUi(); }
            else if (ev.data === 2) { M.playing = false; syncMomentUi(); }
            else if (ev.data === 0) { markDone(); }
          },
          onError: function (ev) {
            if (window.JRPlayer) window.JRPlayer.markDead(item.v, ev && ev.data);
            markDone();
          },
        },
      });
    });
  }

  function ensureMomentView() {
    var v = $("#jrMomentView");
    if (v) return v;
    v = document.createElement("div");
    v.id = "jrMomentView";
    v.className = "jrm-view";
    v.hidden = true;
    v.innerHTML =
      '<div class="jrm-top">' +
        '<button type="button" class="jrm-close" id="jrmClose">← Back</button>' +
        '<span class="jrm-kicker">✝ A Moment with Jesus</span>' +
        '<span class="jrm-date" id="jrmDate"></span>' +
      '</div>' +
      '<div class="jrm-body">' +
        '<blockquote class="jrm-verse"><p id="jrmVerseTxt"></p><cite id="jrmVerseRef"></cite></blockquote>' +
        '<div class="jrm-item-meta"><span class="jrm-kind" id="jrmKind"></span><b id="jrmTitle"></b><small id="jrmCreator"></small></div>' +
        '<div class="jrm-screen"><div id="jrmPlayer"></div></div>' +
        '<div class="jrm-ctrl">' +
          '<button type="button" class="jrm-btn" id="jrmPlay">▶ Play</button>' +
          '<button type="button" class="jrm-btn" id="jrmSnd">🔇 Sound</button>' +
          '<button type="button" class="jrm-btn on" id="jrmCc">CC</button>' +
          '<button type="button" class="jrm-btn pri" id="jrmAmen">🙏 Amen</button>' +
          '<button type="button" class="jrm-btn" id="jrmShare">↗ Share</button>' +
        '</div>' +
        '<div class="jrm-done" id="jrmDone" hidden>' +
          '<div class="jrm-done-ico">🕊️</div>' +
          '<h2>Amen. Peace be with you.</h2>' +
          '<p>See you tomorrow for a fresh Moment with Jesus.</p>' +
          '<button type="button" class="jrm-btn pri" id="jrmDoneBack">Return to JesusReels</button>' +
        '</div>' +
        '<div class="jrm-foot" id="jrmFoot"></div>' +
      '</div>';
    v.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("#jrmClose") || t.closest("#jrmDoneBack")) { closeMoment(); return; }
      if (t.closest("#jrmPlay")) {
        if (!M.yt || !M.ready) return;
        if (M.playing) { M.yt.pauseVideo(); M.playing = false; } else { M.yt.playVideo(); M.playing = true; }
        syncMomentUi();
        return;
      }
      if (t.closest("#jrmSnd")) {
        M.muted = !M.muted; M.soundWanted = !M.muted;
        try { if (M.yt && M.ready) { if (M.muted) M.yt.mute(); else { M.yt.unMute(); if (M.yt.setVolume) M.yt.setVolume(100); if (!M.playing) M.yt.playVideo(); } } } catch (err) {}
        syncMomentUi();
        return;
      }
      if (t.closest("#jrmCc")) { applyMomentCc(!M.ccOn); return; }
      if (t.closest("#jrmAmen")) {
        var btn = $("#jrmAmen");
        if (btn) { btn.textContent = "🙏 Amen!"; btn.classList.add("done"); }
        try {
          var n = (Number(localStorage.getItem("jr_total_amens")) || 0) + 1;
          localStorage.setItem("jr_total_amens", String(n));
        } catch (err2) {}
        markDone();
        return;
      }
      if (t.closest("#jrmShare")) {
        var shareU = location.origin + "/app/?moment=" + (M.item ? M.item.date : manilaToday());
        var shareTxt = (M.item ? ("“" + M.item.text + "” — " + M.item.ref + " (KJV)\n") : "") + "A Moment with Jesus on JesusReels ✝\n" + shareU;
        if (navigator.share) navigator.share({ title: "A Moment with Jesus", text: shareTxt, url: shareU }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(shareTxt).catch(function () {});
      }
    });
    document.body.appendChild(v);
    return v;
  }

  function openMoment(dateKey, fromTap) {
    return loadDaily().then(function () {
      var item = pickForDate(dateKey);
      if (!item) return;
      M.item = item;
      M.done = false;
      M.open = true;
      if (fromTap) { M.soundWanted = true; M.muted = false; }
      var view = ensureMomentView();
      $("#jrmDate").textContent = fmtDateLabel(item.date);
      $("#jrmVerseTxt").textContent = "“" + item.text + "”";
      $("#jrmVerseRef").textContent = "— " + item.ref + " (" + (item.translation || "KJV") + ")";
      $("#jrmKind").textContent = item.label || "Daily Moment";
      $("#jrmTitle").textContent = item.t || "";
      $("#jrmCreator").textContent = item.a || "";
      $("#jrmDone").hidden = true;
      $("#jrmAmen").textContent = "🙏 Amen";
      $("#jrmAmen").classList.remove("done");
      view.hidden = false;
      document.body.classList.add("jrm-open");
      mountMomentPlayer(item);
    });
  }

  function stop() {
    clearEndTimer();
    try { if (M.yt && M.ready) { M.yt.pauseVideo(); M.yt.mute(); } } catch (e) {}
    M.playing = false;
  }

  function closeMoment() {
    stop();
    M.open = false;
    var v = $("#jrMomentView");
    if (v) v.hidden = true;
    document.body.classList.remove("jrm-open");
    if (window.JRPlayer) window.JRPlayer.release("moment");
  }

  /* ---------- Gentle Cards on TV / Guide & Profile ---------- */
  function cardHtml(where) {
    var item = DATA ? pickForDate(manilaToday()) : null;
    var ref = item ? item.ref : "Daily Verse & Reflection";
    var kind = item ? item.label : "2 min quiet moment";
    return '<button type="button" class="jrm-card jrm-card-' + esc(where) + '" data-jrm-open="' + esc(manilaToday()) + '">' +
      '<div class="jrm-card-l"><span class="jrm-card-k">✝ A MOMENT WITH JESUS</span><b>' + esc(ref) + ' · ' + esc(kind) + '</b><small>Same calm verse &amp; reflection for everyone today</small></div>' +
      '<span class="jrm-card-go">Open →</span></button>';
  }

  function injectTvMomentCard() {
    loadDaily().then(function () {
      var tv = document.getElementById("jrTv");
      if (!tv) return;
      try {
        var slot = document.getElementById("tvMomentSlot");
        if (!slot) {
          slot = document.createElement("div");
          slot.id = "tvMomentSlot";
          slot.className = "jrm-tv-slot";
        }
        /* Always keep Moment card at the bottom of Watch screen (below New this week), in normal scrollable flow */
        tv.appendChild(slot);
        slot.innerHTML = cardHtml("tv");
        var gd = document.getElementById("tvGuide");
        if (gd) {
          var gs = document.getElementById("tvGuideMomentSlot");
          if (!gs) {
            gs = document.createElement("div");
            gs.id = "tvGuideMomentSlot";
            gs.className = "jrm-tv-slot";
          }
          /* Keep Moment card BELOW the 41-channel Guide grid so channels are never squeezed */
          gd.appendChild(gs);
          gs.innerHTML = cardHtml("tv");
        }
      } catch (e) {}
    });
  }

  /* ---------- Sunday "Church is live" Banner (reuses Live pill) ---------- */
  function syncSundayBanner(churches) {
    var arr = Array.isArray(churches) ? churches.filter(function (c) { return c && c.v; }) : [];
    var b = document.getElementById("jrSundayBanner");
    if (!arr.length) { if (b) b.hidden = true; return; }
    if (!b) {
      b = document.createElement("button");
      b.id = "jrSundayBanner";
      b.type = "button";
      b.className = "jr-sun-banner";
      b.addEventListener("click", function () {
        if (window.JRConnect) window.JRConnect.openTvChannel("live", "tv", "Church is live");
      });
      var top = document.getElementById("topbar");
      if (top && top.parentNode) top.parentNode.insertBefore(b, top.nextSibling);
    }
    var first = arr[0];
    b.innerHTML = '<span>⛪ Church is live: <b>' + esc(first.a || first.t || "Live Service") + '</b>' + (arr.length > 1 ? (' (+' + (arr.length - 1) + ' more)') : '') + '</span><em>Watch live →</em>';
    b.hidden = false;
  }

  /* ---------- "New from people you follow" + Profile dot ---------- */
  var FOLLOW_CACHE_KEY = "jr_follow_new_v1";
  var FOLLOW_SEEN_KEY = "jr_follow_seen_v1";
  var followItems = [];

  function checkFollowingNew() {
    var list = [];
    try { if (window.JRFollows && window.JRFollows.list) list = window.JRFollows.list(); } catch (e) {}
    if (!list.length) return Promise.resolve([]);
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(FOLLOW_CACHE_KEY) || "null"); } catch (e) {}
    if (cached && (Date.now() - (cached.ts || 0)) < 1800000 && Array.isArray(cached.items)) {
      followItems = cached.items;
      updateProfileDot();
      return Promise.resolve(followItems);
    }
    return Promise.all(list.slice(0, 5).map(function (ch) {
      return fetch("/watch/api/creator?ch=" + encodeURIComponent(ch)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    })).then(function (resps) {
      var out = [], seen = {};
      resps.forEach(function (d) {
        ((d && d.items) || []).slice(0, 3).forEach(function (it) {
          if (it && it.v && !seen[it.v]) { seen[it.v] = 1; out.push(it); }
        });
      });
      followItems = out.slice(0, 10);
      try { localStorage.setItem(FOLLOW_CACHE_KEY, JSON.stringify({ ts: Date.now(), items: followItems })); } catch (e) {}
      updateProfileDot();
      return followItems;
    });
  }

  function updateProfileDot() {
    var seenTs = Number(localStorage.getItem(FOLLOW_SEEN_KEY) || 0);
    var hasNew = followItems.length > 0 && seenTs < (Date.now() - 12 * 3600 * 1000);
    var pbtn = document.querySelector('#bnav button[data-tab="profile"], button[data-tab="profile"]');
    if (!pbtn) return;
    var dot = pbtn.querySelector(".jr-prof-dot");
    if (hasNew && !dot) {
      dot = document.createElement("i");
      dot.className = "jr-prof-dot";
      dot.setAttribute("aria-label", "New from people you follow");
      pbtn.appendChild(dot);
    } else if (!hasNew && dot) {
      dot.remove();
    }
  }

  function markFollowingSeen() {
    try { localStorage.setItem(FOLLOW_SEEN_KEY, String(Date.now())); } catch (e) {}
    updateProfileDot();
  }

  function renderFollowingNewHtml() {
    if (!followItems.length) return "";
    return '<section class="jr-fnew-sec"><div class="jr-hub-h">✨ New from people you follow</div><div class="jr-fnew-rail">' +
      followItems.map(function (it) {
        return '<a class="jr-fnew-card" href="/app/?v=' + esc(it.v) + '">' +
          '<img src="https://i.ytimg.com/vi/' + esc(it.v) + '/mqdefault.jpg" alt="" loading="lazy">' +
          '<b>' + esc(it.t || "Video") + '</b><small>' + esc(it.a || "") + '</small></a>';
      }).join("") + '</div></section>';
  }

  /* ---------- Opt-In Web Push Reminders (ONLY after meaningful watching, never first launch) ---------- */
  function urlB64ToUint8(b64) {
    var pad = "=".repeat((4 - (b64.length % 4)) % 4);
    var raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    var arr = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }

  function isPushEligible() {
    try {
      var amens = Number(localStorage.getItem("jr_total_amens") || 0);
      var cw = JSON.parse(localStorage.getItem("jr_smart_cw_v1") || "{}");
      return amens >= 3 || !!(cw && cw.lastEpisode && cw.lastEpisode.completed) || localStorage.getItem("jr_push_on") === "1";
    } catch (e) { return false; }
  }

  function subscribePush() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return Promise.resolve({ ok: false, reason: "unsupported" });
    return Notification.requestPermission().then(function (perm) {
      if (perm !== "granted") return { ok: false, reason: "denied" };
      return fetch("/watch/api/push/vapid").then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.publicKey) return { ok: false, reason: "no_vapid" };
        return navigator.serviceWorker.ready.then(function (reg) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(d.publicKey) });
        }).then(function (sub) {
          var tzOffsetMin = -new Date().getTimezoneOffset();
          return fetch("/watch/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sub: sub.toJSON(), tzOffsetMin: tzOffsetMin, dailyMoment: true, sundayLive: true }),
          }).then(function (r) { return r.json(); }).then(function (res) {
            if (res && res.ok) try { localStorage.setItem("jr_push_on", "1"); } catch (e) {}
            return res;
          });
        });
      });
    }).catch(function () { return { ok: false }; });
  }

  function renderPushCardHtml() {
    if (!("PushManager" in window) || !isPushEligible()) return "";
    var isOn = false;
    try { isOn = localStorage.getItem("jr_push_on") === "1"; } catch (e) {}
    return '<div class="jrm-push-card">' +
      '<div><b>🔔 Gentle Daily Reminders</b><small>8 AM daily Moment with Jesus &amp; Sunday live church (optional, anytime off)</small></div>' +
      '<button type="button" class="jrm-btn' + (isOn ? " done" : " pri") + '" data-jrm-push="1">' + (isOn ? "✓ On" : "Turn on") + '</button></div>';
  }

  document.addEventListener("click", function (e) {
    var openBtn = e.target && e.target.closest ? e.target.closest("[data-jrm-open]") : null;
    if (openBtn) { openMoment(openBtn.dataset.jrmOpen || manilaToday(), true); return; }
    var pushBtn = e.target && e.target.closest ? e.target.closest("[data-jrm-push]") : null;
    if (pushBtn) {
      pushBtn.disabled = true; pushBtn.textContent = "…";
      subscribePush().then(function (r) {
        pushBtn.disabled = false;
        pushBtn.textContent = (r && r.ok) ? "✓ On" : "Turn on";
      });
    }
  });

  /* Auto-open /app/?moment=YYYY-MM-DD deep links + inject TV card */
  /* Force SW update from external script (100% CSP-clean) */
  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (rs) {
        rs.forEach(function (r) { r.update().catch(function () {}); });
      }).catch(function () {});
    }
  } catch (e) {}
  /* jr_sw_upd_ext */
  function boot() {
    loadDaily().then(function () {
      if (INITIAL_MOMENT) {
        var dk = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(INITIAL_MOMENT) ? INITIAL_MOMENT : manilaToday();
        var op = document.getElementById("jrOpening"); if (op) op.remove();
        openMoment(dk, false);
        setTimeout(function () { if (M.open && window.JRPlayer) window.JRPlayer.claim("moment", dk); }, 1500);
      }
      setTimeout(injectTvMomentCard, 900);
      setTimeout(injectTvMomentCard, 2800);
      setTimeout(checkFollowingNew, 2500);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.JRMoment = {
    manilaToday: manilaToday,
    open: openMoment,
    close: closeMoment,
    stop: stop,
    cardHtml: cardHtml,
    injectTvMomentCard: injectTvMomentCard,
    showGentleShare: showGentleShare,
    syncSundayBanner: syncSundayBanner,
    renderFollowingNewHtml: renderFollowingNewHtml,
    markFollowingSeen: markFollowingSeen,
    renderPushCardHtml: renderPushCardHtml,
    subscribePush: subscribePush,
  };
})();
