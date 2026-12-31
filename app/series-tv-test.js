/* Build 1231m: Hybrid TV + Netflix/Prime Series Test Page (?seriestest=1 ONLY). Live Series tab is untouched. */
(function () {
  "use strict";
  function isTest() { return /[?&]seriestest=1/.test(location.search); }
  var ST = {
    mounted: false,
    yt: null,
    ready: false,
    playing: false,
    muted: true,
    soundWanted: false,
    ccOn: true,
    featured: [],
    featIdx: 0,
    curShow: null,
    curEps: [],
    epIdx: 0,
    cat: "all",
    ctx: null,
    pendingVid: null,
    fs: false,
  };

  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  function ensureYtApi(cb) {
    if (window.YT && window.YT.Player) return cb();
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prev === "function") try { prev(); } catch (e) {}
      cb();
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      var sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(sc);
    }
  }

  function applyCc(on) {
    ST.ccOn = !!on;
    var btn = $("#stvCcBtn");
    if (btn) { btn.classList.toggle("on", ST.ccOn); btn.setAttribute("aria-pressed", ST.ccOn ? "true" : "false"); }
    try {
      if (!ST.yt || !ST.ready) return;
      if (ST.ccOn) {
        if (ST.yt.loadModule) ST.yt.loadModule("captions");
        var lang = ((navigator.language || "en").split("-")[0] || "en");
        if (ST.yt.setOption) ST.yt.setOption("captions", "track", { languageCode: lang });
      } else {
        if (ST.yt.unloadModule) ST.yt.unloadModule("captions");
        if (ST.yt.setOption) ST.yt.setOption("captions", "track", {});
      }
    } catch (e) {}
  }

  function syncUi() {
    var pb = $("#stvPlayBtn");
    if (pb) pb.textContent = ST.playing ? "⏸" : "▶";
    var sb = $("#stvSndBtn");
    if (sb) {
      sb.textContent = ST.muted ? "🔇 Sound" : "🔊 On";
      sb.classList.toggle("on", !ST.muted);
      sb.setAttribute("aria-pressed", !ST.muted ? "true" : "false");
    }
    var chb = $("#stvChBadge");
    if (chb) chb.textContent = "SERIES " + (ST.featIdx + 1);
    var cht = $("#stvChTitle");
    if (cht) cht.textContent = (ST.curShow && ST.curShow.title) || "Featured Series";
    var ep = ST.curEps[ST.epIdx];
    var now = $("#stvNowTxt");
    if (now) {
      var epLbl = ST.curEps.length > 1 ? ("Ep " + (ST.epIdx + 1) + " of " + ST.curEps.length + " · ") : "";
      now.textContent = epLbl + ((ep && (ep.t || ep.title)) || (ST.curShow && ST.curShow.title) || "Loading…");
    }
    var fbtn = $("#stvFsBtn");
    if (fbtn) fbtn.textContent = ST.fs ? "✕ Exit" : "⛶ Full";
    // Highlight active poster & active episode
    document.querySelectorAll(".stv-card[data-stvid]").forEach(function (c) {
      c.classList.toggle("on", !!(ST.curShow && c.dataset.stvid === ST.curShow.id));
    });
    document.querySelectorAll(".stv-ep-item[data-step]").forEach(function (c) {
      c.classList.toggle("on", Number(c.dataset.step) === ST.epIdx);
    });
  }

  function renderEpDrawer() {
    var list = $("#stvEpList");
    var hd = $("#stvEpHeadTitle");
    if (!list) return;
    if (hd) hd.textContent = (ST.curShow ? ST.curShow.title : "Episodes") + " (" + ST.curEps.length + ")";
    list.innerHTML = ST.curEps.map(function (ep, i) {
      return '<button type="button" class="stv-ep-item' + (i === ST.epIdx ? " on" : "") + '" data-step="' + i + '">' +
        '<span class="stv-ep-num">Episode ' + (i + 1) + '</span>' +
        '<span class="stv-ep-ttl">' + esc(ep.t || ep.title || ("Part " + (i + 1))) + '</span></button>';
    }).join("");
  }

  function loadVideo(vidId, startSec) {
    if (!vidId) return;
    // Ensure TV or Reels audio is paused so ONLY ONE player is ever audible!
    try { if (window.JRTV && window.JRTV.pauseForOverlay) window.JRTV.pauseForOverlay(); } catch (e) {}
    if (!ST.yt || !ST.ready) {
      ST.pendingVid = { v: vidId, s: startSec || 0 };
      ensureYtApi(initPlayer);
      return;
    }
    try {
      ST.yt.loadVideoById({ videoId: vidId, startSeconds: Math.max(0, Math.floor(startSec || 0)) });
      if (ST.soundWanted && !ST.muted) {
        ST.yt.unMute();
        if (ST.yt.setVolume) ST.yt.setVolume(100);
      } else {
        ST.yt.mute();
      }
      ST.yt.playVideo();
      ST.playing = true;
      applyCc(ST.ccOn);
      syncUi();
    } catch (e) {}
  }

  function initPlayer() {
    if (ST.yt || !$("#stvPlayer")) return;
    var firstVid = (ST.pendingVid && ST.pendingVid.v) || (ST.curEps[ST.epIdx] && ST.curEps[ST.epIdx].v) || "";
    if (!firstVid) return;
    ST.yt = new window.YT.Player("stvPlayer", {
      videoId: firstVid,
      host: "https://www.youtube-nocookie.com",
      width: "100%",
      height: "100%",
      playerVars: {
        mute: 1,
        autoplay: 1,
        controls: 1,
        playsinline: 1,
        rel: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        cc_load_policy: 1,
        cc_lang_pref: ((navigator.language || "en").split("-")[0] || "en"),
        origin: location.origin,
      },
      events: {
        onReady: function () {
          ST.ready = true;
          var p = ST.pendingVid;
          ST.pendingVid = null;
          if (p && p.v && p.v !== firstVid) {
            loadVideo(p.v, p.s);
          } else {
            try {
              if (ST.soundWanted && !ST.muted) { ST.yt.unMute(); if (ST.yt.setVolume) ST.yt.setVolume(100); }
              else ST.yt.mute();
              ST.yt.playVideo();
            } catch (e) {}
            ST.playing = true;
            applyCc(ST.ccOn);
            syncUi();
          }
        },
        onStateChange: function (ev) {
          if (ev.data === 1) {
            ST.playing = true;
            if (ST.soundWanted && !ST.muted) { try { ST.yt.unMute(); if (ST.yt.setVolume) ST.yt.setVolume(100); } catch (e) {} }
            applyCc(ST.ccOn);
            syncUi();
          } else if (ev.data === 2) {
            ST.playing = false;
            syncUi();
          } else if (ev.data === 0) {
            // Auto-advance to next episode!
            if (ST.epIdx + 1 < ST.curEps.length) {
              ST.epIdx++;
              playCurrentEp(0);
            } else {
              ST.playing = false;
              syncUi();
            }
          }
        },
      },
    });
  }

  function playCurrentEp(startSec) {
    var ep = ST.curEps[ST.epIdx];
    if (!ep || !ep.v) return;
    if (ST.ctx && ST.ctx.saveCw && ST.curShow) {
      try { ST.ctx.saveCw(ST.curShow.id, ST.epIdx, ST.curEps.length); } catch (e) {}
    }
    renderEpDrawer();
    syncUi();
    loadVideo(ep.v, startSec || 0);
  }

  function playShow(show, partIdx, fromUserTap, startSec) {
    if (!show || !ST.ctx) return;
    if (fromUserTap) { ST.soundWanted = true; ST.muted = false; }
    ST.curShow = show;
    var fi = ST.featured.findIndex(function (x) { return x && x.id === show.id; });
    if (fi >= 0) ST.featIdx = fi;
    syncUi();
    ST.ctx.getSeries(show.id).then(function (full) {
      var rawEps = (full && full.episodes && full.episodes.length) ? full.episodes : (show.episodes || []);
      var seenV = {};
      var eps = rawEps.filter(function (e) {
        if (!e || !e.v) return false;
        if (e.start != null || e.end != null || e.dramaSlice) {
          if (seenV[e.v]) return false;
          seenV[e.v] = 1;
        }
        return true;
      }).map(function (e) {
        return { v: e.v, t: (e.start != null || e.end != null || e.dramaSlice) ? show.title : (e.t || show.title) };
      });
      if (!eps.length && show.v) eps = [{ v: show.v, t: show.title }];
      if (!eps.length) return;
      ST.curEps = eps;
      ST.epIdx = Math.max(0, Math.min(partIdx || 0, eps.length - 1));
      playCurrentEp(startSec || 0);
    });
  }

  function enterFs() {
    ST.fs = true;
    document.body.classList.add("stv-fs");
    var isPhonePortrait = window.innerHeight > window.innerWidth && Math.min(window.innerWidth, window.innerHeight) < 600;
    if (isPhonePortrait) {
      try {
        if (screen.orientation && screen.orientation.lock) {
          var p = screen.orientation.lock("landscape");
          if (p && p.catch) p.catch(function () { if (window.JRShowRotateHint) window.JRShowRotateHint(); });
        } else if (window.JRShowRotateHint) {
          window.JRShowRotateHint();
        }
      } catch (e) { if (window.JRShowRotateHint) window.JRShowRotateHint(); }
    }
    syncUi();
  }

  function exitFs() {
    ST.fs = false;
    document.body.classList.remove("stv-fs");
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
    var h = document.getElementById("jrRotHint"); if (h) h.remove();
    syncUi();
  }

  function cardHtml(s, opts) {
    opts = opts || {};
    var pic = (ST.ctx && ST.ctx.pvPic) ? ST.ctx.pvPic(s) : (s.thumb || (s.v ? "https://i.ytimg.com/vi/" + s.v + "/hqdefault.jpg" : ""));
    var isOn = !!(ST.curShow && ST.curShow.id === s.id);
    var cnt = s.count || (s.episodes && s.episodes.length) || 0;
    var meta = cnt > 1 ? (cnt + " episodes") : (s.channel || s.author || "Series");
    return '<button type="button" class="stv-card' + (isOn ? " on" : "") + '" data-stvid="' + esc(s.id) + '" data-stvpart="' + (opts.cw ? (s.__cwPart || 0) : 0) + '">' +
      '<div class="stv-poster"><img src="' + esc(pic) + '" alt="" loading="lazy">' +
      (opts.rank ? '<span class="stv-rank">#' + opts.rank + '</span>' : '') +
      (opts.cw ? '<span class="stv-cw-tag">Ep ' + ((s.__cwPart || 0) + 1) + '</span>' : '') +
      '</div><div class="stv-card-b"><div class="stv-card-t">' + esc(s.title) + '</div><div class="stv-card-m">' + esc(meta) + '</div></div></button>';
  }

  function rowHtml(title, items, opts) {
    if (!items || !items.length) return "";
    return '<section class="stv-row"><div class="stv-row-h"><span>' + esc(title) + '</span></div><div class="stv-rail">' +
      items.slice(0, 18).map(function (s, i) { return cardHtml(s, Object.assign({}, opts, opts && opts.ranked ? { rank: i + 1 } : {})); }).join("") +
      '</div></section>';
  }

  function renderRows() {
    var col = $("#stvBrowseCol");
    if (!col || !ST.ctx) return;
    var C = ST.ctx.catalog;
    var pills = '<div class="stv-pills" role="tablist">' + C.pills.map(function (p) {
      return '<button type="button" class="stv-pill' + (p[0] === ST.cat ? " on" : "") + '" data-stvcat="' + esc(p[0]) + '">' + esc(p[1]) + '</button>';
    }).join("") + '</div>';
    var rowsHtml = "";
    if (ST.cat === "all") {
      if (ST.ctx.cw && ST.ctx.cw.length) rowsHtml += rowHtml("▶ Continue Watching", ST.ctx.cw, { cw: true });
      if (ST.ctx.top && ST.ctx.top.length) rowsHtml += rowHtml("🔥 Top 10 Series", ST.ctx.top.slice(0, 10), { ranked: true });
      (C.rows || []).forEach(function (r) {
        if (!r || !r.items || !r.items.length) return;
        rowsHtml += rowHtml(r.t, r.items, {});
      });
    } else {
      var matching = (C.rows || []).filter(function (r) { return r && (r.cat === ST.cat || r.key === ST.cat); });
      if (matching.length) {
        matching.forEach(function (r) { rowsHtml += rowHtml(r.t, r.items, {}); });
      } else {
        // Fallback: filter all shows matching category
        var all = [];
        var seen = {};
        (C.rows || []).forEach(function (r) { (r.items || []).forEach(function (x) { if (x && !seen[x.id]) { seen[x.id] = 1; all.push(x); } }); });
        rowsHtml += rowHtml("Browse Series", all.slice(0, 30), {});
      }
    }
    col.innerHTML = pills + rowsHtml;
  }

  function onClick(e) {
    var t = e.target;
    var act = t && t.closest ? t.closest("[data-stv]") : null;
    if (act) {
      var a = act.dataset.stv;
      if (a === "tap-toggle" || a === "play") {
        if (!ST.yt || !ST.ready) return;
        if (ST.playing) { ST.yt.pauseVideo(); ST.playing = false; }
        else { ST.yt.playVideo(); ST.playing = true; }
        syncUi();
        return;
      }
      if (a === "snd") {
        ST.muted = !ST.muted;
        ST.soundWanted = !ST.muted;
        try {
          if (ST.yt && ST.ready) {
            if (ST.muted) ST.yt.mute();
            else { ST.yt.unMute(); if (ST.yt.setVolume) ST.yt.setVolume(100); if (!ST.playing) ST.yt.playVideo(); }
          }
        } catch (err) {}
        syncUi();
        return;
      }
      if (a === "cc") { applyCc(!ST.ccOn); return; }
      if (a === "prev") {
        if (!ST.featured.length) return;
        ST.featIdx = (ST.featIdx - 1 + ST.featured.length) % ST.featured.length;
        playShow(ST.featured[ST.featIdx], 0, ST.soundWanted);
        return;
      }
      if (a === "next") {
        if (!ST.featured.length) return;
        ST.featIdx = (ST.featIdx + 1) % ST.featured.length;
        playShow(ST.featured[ST.featIdx], 0, ST.soundWanted);
        return;
      }
      if (a === "restart") {
        ST.epIdx = 0;
        ST.soundWanted = true;
        ST.muted = false;
        playCurrentEp(0);
        return;
      }
      if (a === "eps") {
        var dr = $("#stvEpDrawer");
        if (dr) { dr.hidden = !dr.hidden; act.classList.toggle("on", !dr.hidden); }
        return;
      }
      if (a === "fs") {
        if (ST.fs) exitFs(); else enterFs();
        return;
      }
    }
    var epBtn = t && t.closest ? t.closest(".stv-ep-item[data-step]") : null;
    if (epBtn) {
      ST.epIdx = Number(epBtn.dataset.step) || 0;
      ST.soundWanted = true;
      ST.muted = false;
      playCurrentEp(0);
      return;
    }
    var catBtn = t && t.closest ? t.closest(".stv-pill[data-stvcat]") : null;
    if (catBtn) {
      ST.cat = catBtn.dataset.stvcat || "all";
      renderRows();
      return;
    }
    var card = t && t.closest ? t.closest(".stv-card[data-stvid]") : null;
    if (card && ST.ctx) {
      var sid = card.dataset.stvid;
      var part = Number(card.dataset.stvpart) || 0;
      var show = ST.ctx.pvFind(sid);
      if (show) {
        playShow(show, part, true);
        var root = $("#stvRoot");
        if (root && window.innerWidth < 960) try { root.scrollTo({ top: 0, behavior: "smooth" }); } catch (err2) {}
      }
    }
  }

  function mount(container, ctx) {
    if (!isTest() || !container) return false;
    ST.ctx = ctx;
    // Build featured list: Continue Watching first, then Top 10, then first shows from rows (deduped)
    var feat = [], seen = {};
    function addF(arr) { (arr || []).forEach(function (s) { if (s && s.id && !seen[s.id]) { seen[s.id] = 1; feat.push(s); } }); }
    addF(ctx.cw); addF(ctx.top);
    (ctx.catalog.rows || []).forEach(function (r) { addF((r.items || []).slice(0, 4)); });
    ST.featured = feat.slice(0, 24);

    if (!container.querySelector("#stvRoot")) {
      container.innerHTML =
        '<div class="stv-root" id="stvRoot">' +
          '<div class="stv-banner"><span class="stv-badge">SERIES HYBRID TEST</span><a class="stv-back" href="/app/#series">← Live Series</a></div>' +
          '<div class="stv-shell">' +
            '<div class="stv-player-col">' +
              '<div class="stv-set-h"><span class="stv-chbadge" id="stvChBadge">SERIES 1</span><span class="stv-chtitle" id="stvChTitle">Loading…</span><span class="stv-dot"></span></div>' +
              '<div class="stv-screen"><div id="stvPlayer"></div><div id="stvTapLayer" class="stv-tap-layer" data-stv="tap-toggle" aria-label="Play or pause"></div></div>' +
              '<div class="stv-nowbar">' +
                '<span class="stv-nowtxt" id="stvNowTxt">Starting featured series…</span>' +
                '<button type="button" class="stv-cc on" id="stvCcBtn" data-stv="cc" aria-label="Captions" aria-pressed="true">CC</button>' +
                '<button type="button" class="stv-snd" id="stvSndBtn" data-stv="snd" aria-label="Sound" aria-pressed="false">🔇 Sound</button>' +
                '<button type="button" class="stv-fsbtn" id="stvFsBtn" data-stv="fs" aria-label="Full screen">⛶ Full</button>' +
              '</div>' +
              '<div class="stv-ctrl">' +
                '<button type="button" class="stv-big" data-stv="prev" aria-label="Previous featured show">◀ Prev</button>' +
                '<button type="button" class="stv-big stv-play" id="stvPlayBtn" data-stv="play" aria-label="Play or pause">▶</button>' +
                '<button type="button" class="stv-big" data-stv="next" aria-label="Next featured show">Next ▶</button>' +
              '</div>' +
              '<div class="stv-acts">' +
                '<button type="button" class="stv-act" data-stv="restart">↺ Watch from start</button>' +
                '<button type="button" class="stv-act" data-stv="eps">☰ Episodes</button>' +
              '</div>' +
              '<div class="stv-ep-drawer" id="stvEpDrawer" hidden><div class="stv-ep-head"><span id="stvEpHeadTitle">Episodes</span></div><div class="stv-ep-list" id="stvEpList"></div></div>' +
            '</div>' +
            '<div class="stv-browse-col" id="stvBrowseCol"></div>' +
          '</div>' +
        '</div>';
      var root = $("#stvRoot");
      root.addEventListener("click", onClick);
      root.addEventListener("dblclick", function (e) { if (e.target && e.target.id === "stvTapLayer") { e.preventDefault(); e.stopPropagation(); } });
      root.addEventListener("contextmenu", function (e) { if (e.target && e.target.id === "stvTapLayer") { e.preventDefault(); } });
      ST.mounted = true;
    }

    renderRows();
    if (!ST.curShow && ST.featured.length) {
      var first = ST.featured[0];
      playShow(first, first.__cwPart || 0, false);
    } else {
      syncUi();
    }
    return true;
  }

  function stop() {
    if (ST.fs) exitFs();
    try { if (ST.yt && ST.ready) { ST.yt.pauseVideo(); ST.yt.mute(); } } catch (e) {}
    ST.playing = false;
    syncUi();
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ST.fs) exitFs(); });

  window.JRSTV = { mount: mount, stop: stop, playShow: playShow, state: ST };
})();
