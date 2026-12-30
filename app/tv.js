/* JesusReels TV — Build 1231b. Channel switcher for driving. Official YouTube iframe only. */
(function () {
  var API = (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/";
  var TV = { open: false, ch: 0, idx: 0, playing: false, muted: false, yt: null, ready: false, lock: null, lists: { 1: [], 2: [], 3: [], 4: [] }, live: null, kids: false };
  function $(s, r) { return (r || document).querySelector(s); }
  function profileTier() {
    try {
      var last = localStorage.getItem("jrm_last") || "";
      var list = JSON.parse(localStorage.getItem("jrm_profiles") || "[]");
      var p = (list || []).find(function (x) { return x && x.id === last; });
      if (!p) return "adult";
      if (p.kids || p.tier === "kids") return "kids";
      if (p.tier === "teen") return "teen";
    } catch (e) {}
    return "adult";
  }
  function getJSON(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function vidOk(v) { return /^[\w-]{11}$/.test(v || ""); }
  function nextSundayLabel() {
    var d = new Date();
    var add = (7 - d.getDay()) % 7;
    if (add === 0 && d.getHours() >= 12) add = 7;
    var n = new Date(d.getTime() + add * 86400000);
    var day = n.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
    return "Next service: " + day + " morning";
  }
  function loadLists() {
    return Promise.all([
      getJSON(API + "live-churches"),
      getJSON("music-series.json"),
      getJSON("music-curated.json"),
      getJSON("series-seed.json"),
      getJSON("bible-stories.json"),
      getJSON("kids-curated.json")
    ]).then(function (rs) {
      var live = rs[0] || {}, ms = rs[1] || {}, mc = rs[2] || {}, seed = rs[3] || {}, bs = rs[4] || {}, kids = rs[5] || {};
      var tier = profileTier();
      TV.kids = tier === "kids" || tier === "teen";
      var liveNow = [].concat(live.featured || [], live.live || [], live.moreLive || []).filter(function (x) {
        return x && vidOk(x.id || x.v) && !x.replay && x.verified !== false;
      });
      TV.live = liveNow;
      TV.lists[1] = liveNow.map(function (x) { return { v: x.id || x.v, t: x.author || x.title || "Live church", live: true }; });
      var worship = [];
      (ms.playlists || []).forEach(function (p) {
        if (!p || p.shelf !== "worship") return;
        (p.tracks || []).forEach(function (t) { if (t && vidOk(t.v)) worship.push({ v: t.v, t: t.t || p.title, a: t.a || "" }); });
      });
      (mc.videos || []).forEach(function (t) { if (t && t.g === "worship" && vidOk(t.v)) worship.push({ v: t.v, t: t.t, a: t.a || "" }); });
      if (TV.kids) {
        var kw = [];
        (kids.videos || []).forEach(function (t) {
          if (t && vidOk(t.v) && /worship|song|music/i.test((t.kind || "") + " " + (t.theme || "") + " " + (t.t || ""))) kw.push({ v: t.v, t: t.t, a: t.a || "" });
        });
        if (kw.length) worship = kw;
      }
      var seen = {};
      TV.lists[2] = worship.filter(function (x) { if (seen[x.v]) return false; seen[x.v] = 1; return true; });
      var testi = [];
      (seed.series || []).forEach(function (s) {
        if (!s || s.row !== "testimonies") return;
        (s.episodes || []).forEach(function (e) { if (e && vidOk(e.v)) testi.push({ v: e.v, t: e.t || s.title, a: s.channel || "" }); });
      });
      TV.lists[3] = testi;
      var stories = [];
      (bs.series || []).forEach(function (s) {
        if (!s) return;
        if (TV.kids && s.audience && s.audience !== "kids" && !/kids/.test(s.shelf || "")) return;
        if (!TV.kids && s.audience === "kids") return;
        (s.episodes || []).forEach(function (e) { if (e && vidOk(e.v)) stories.push({ v: e.v, t: e.t || s.title, a: s.channel || "" }); });
      });
      if (TV.kids && !stories.length) {
        (kids.videos || []).forEach(function (t) { if (t && vidOk(t.v) && /bible|story|stories/i.test((t.kind || "") + " " + (t.t || ""))) stories.push({ v: t.v, t: t.t }); });
      }
      TV.lists[4] = stories;
    });
  }
  function channels() {
    if (TV.kids) return [2, 4];
    return [1, 2, 3, 4];
  }
  function chName(n) {
    return ({ 1: "Live Church", 2: "Worship", 3: "Testimonies", 4: "Bible Stories" })[n] || "TV";
  }
  function ensureDom() {
    if ($("#jrTv")) return;
    var el = document.createElement("div");
    el.id = "jrTv";
    el.hidden = true;
    el.innerHTML =
      '<div class="tv-top"><button type="button" class="tv-back" data-tv="close" aria-label="Close TV">✕</button><div class="tv-brand"><b>JesusReels TV</b><span>THE NEWSDESK</span></div><span class="tv-onair" id="tvOnAir">TV</span></div>' +
      '<div class="tv-chs" id="tvChs"></div>' +
      '<div class="tv-set"><div class="tv-set-h"><span class="tv-chbadge" id="tvBadge">CH 2</span><span class="tv-chtitle" id="tvTitle">Worship</span><span class="tv-dot" id="tvDot"></span></div>' +
      '<div class="tv-screen"><div id="tvPlayer"></div><div class="tv-off" id="tvOff" hidden><div class="tv-off-pill">OFF AIR</div><div class="tv-off-h">Stay Tuned</div><p id="tvOffMsg"></p></div></div>' +
      '<div class="tv-set-f"><span id="tvNow"></span><button type="button" class="tv-audio" data-tv="audio" aria-label="Audio">🔊</button></div></div>' +
      '<div class="tv-ctrl">' +
        '<button type="button" class="tv-big" data-tv="prev" aria-label="Previous channel">◀ Ch</button>' +
        '<button type="button" class="tv-big tv-play" data-tv="play" aria-label="Play or pause">▶</button>' +
        '<button type="button" class="tv-big" data-tv="next" aria-label="Next channel">Ch ▶</button>' +
      '</div>';
    document.body.appendChild(el);
    el.addEventListener("click", onClick);
  }
  function renderChs() {
    var box = $("#tvChs");
    box.innerHTML = channels().map(function (n) {
      return '<button type="button" class="tv-ch' + (TV.ch === n ? " on" : "") + '" data-tv="ch" data-ch="' + n + '">CH ' + n + '<small>' + chName(n) + '</small></button>';
    }).join("");
  }
  function setOnAir(live) {
    var o = $("#tvOnAir");
    if (!o) return;
    o.textContent = live ? "● ON AIR" : "TV";
    o.classList.toggle("live", !!live);
  }
  function showOff(msg) {
    var off = $("#tvOff");
    off.hidden = false;
    $("#tvOffMsg").textContent = msg || "";
    var p = $("#tvPlayer"); if (p) p.style.visibility = "hidden";
    setOnAir(false);
    releaseLock();
  }
  function hideOff() {
    $("#tvOff").hidden = true;
    var p = $("#tvPlayer"); if (p) p.style.visibility = "visible";
  }
  function requestLock() {
    try {
      if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request("screen").then(function (l) { TV.lock = l; }).catch(function () {});
    } catch (e) {}
  }
  function releaseLock() { try { if (TV.lock) TV.lock.release(); } catch (e) {} TV.lock = null; }
  function currentItem() {
    var list = TV.lists[TV.ch] || [];
    if (!list.length) return null;
    return list[TV.idx % list.length];
  }
  function paintMeta() {
    $("#tvBadge").textContent = "CH " + TV.ch;
    $("#tvTitle").textContent = chName(TV.ch);
    var it = currentItem();
    $("#tvNow").textContent = it ? (it.t || "") : "";
    renderChs();
  }
  function playCurrent() {
    if (TV.ch === 1 && !(TV.lists[1] || []).length) {
      showOff(nextSundayLabel());
      paintMeta();
      return;
    }
    var it = currentItem();
    if (!it) { showOff("Stay Tuned"); paintMeta(); return; }
    hideOff();
    paintMeta();
    setOnAir(TV.ch === 1 && !!it.live);
    var start = function () {
      if (!TV.yt || !TV.ready) return;
      try {
        TV.yt.loadVideoById({ videoId: it.v });
        if (TV.muted) TV.yt.mute(); else TV.yt.unMute();
        TV.yt.playVideo();
      } catch (e) {}
    };
    if (!TV.yt) {
      if (!(window.YT && YT.Player)) { setTimeout(playCurrent, 200); return; }
      TV.yt = new YT.Player("tvPlayer", {
        videoId: it.v, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, controls: 1, origin: location.origin },
        events: {
          onReady: function (e) { TV.ready = true; try { if (TV.muted) e.target.mute(); e.target.playVideo(); } catch (er) {} },
          onStateChange: function (e) {
            if (e.data === 1) { TV.playing = true; requestLock(); $(".tv-play").textContent = "❚❚"; }
            if (e.data === 2) { TV.playing = false; $(".tv-play").textContent = "▶"; }
            if (e.data === 0) nextItem();
          },
          onError: function () { nextItem(); }
        }
      });
    } else start();
    requestLock();
  }
  function nextItem() {
    var list = TV.lists[TV.ch] || [];
    if (!list.length) return;
    TV.idx = (TV.idx + 1) % list.length;
    playCurrent();
  }
  function tune(n) {
    if (channels().indexOf(n) < 0) n = channels()[0];
    TV.ch = n; TV.idx = 0;
    playCurrent();
  }
  function stepCh(dir) {
    var cs = channels();
    var i = cs.indexOf(TV.ch);
    if (i < 0) i = 0;
    tune(cs[(i + dir + cs.length) % cs.length]);
  }
  function onClick(e) {
    var b = e.target.closest("[data-tv]"); if (!b) return;
    var a = b.dataset.tv;
    if (a === "close") return closeTv();
    if (a === "ch") return tune(Number(b.dataset.ch));
    if (a === "prev") return stepCh(-1);
    if (a === "next") return stepCh(1);
    if (a === "play") {
      if (!TV.yt || !TV.ready) return playCurrent();
      try {
        var st = TV.yt.getPlayerState();
        if (st === 1) { TV.yt.pauseVideo(); releaseLock(); }
        else { TV.yt.playVideo(); requestLock(); }
      } catch (er) {}
      return;
    }
    if (a === "audio") {
      TV.muted = !TV.muted;
      try { if (TV.yt && TV.ready) { if (TV.muted) TV.yt.mute(); else TV.yt.unMute(); } } catch (er) {}
      b.textContent = TV.muted ? "🔇" : "🔊";
    }
  }
  function openTv() {
    ensureDom();
    TV.open = true;
    $("#jrTv").hidden = false;
    document.body.classList.add("tv-open");
    try { if (window.JRM && JRM.closeModal) {} } catch (e) {}
    loadLists().then(function () {
      renderChs();
      var start = TV.kids ? 2 : 1;
      tune(start);
    });
  }
  function closeTv() {
    TV.open = false;
    var el = $("#jrTv"); if (el) el.hidden = true;
    document.body.classList.remove("tv-open");
    releaseLock();
    try { if (TV.yt && TV.ready) TV.yt.pauseVideo(); } catch (e) {}
    try {
      var u = new URL(location.href);
      if (u.searchParams.get("tv") === "1") { u.searchParams.delete("tv"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () {
    if (!TV.open) return;
    if (document.hidden) {
      try { if (TV.yt && TV.ready) TV.yt.pauseVideo(); } catch (e) {}
      releaseLock();
    }
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-open-tv]");
    if (!b) return;
    e.preventDefault();
    var sheet = document.querySelector("#jrMoreSheet"); if (sheet) sheet.remove();
    openTv();
  });
  window.JRTV = { open: openTv, close: closeTv };
  function boot() {
    try {
      if (new URLSearchParams(location.search).get("tv") === "1") openTv();
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
