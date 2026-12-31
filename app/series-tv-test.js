/* Build 1231q: Netflix/Prime Preview-First Series Test Page (?seriestest=1 ONLY). Live Series tab is untouched. */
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
    mode: "preview",        /* "preview" (30-60s muted highlight reel) | "full" (whole episode from 0:00) */
    previewStart: 0,
    previewEnd: 0,
    previewTimer: 0,
    hoverTimer: 0,
    momentsBySid: {},
    momentsLoaded: false,
    featured: [],
    featIdx: 0,
    curShow: null,
    curEps: [],
    epIdx: 0,
    expandedSid: null,
    expandedRowIdx: -1,
    cat: "all",
    ctx: null,
    pendingVid: null,
    fs: false,
    slowNet: false,
  };

  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  function detectSlowNet() {
    try {
      var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (!c) return false;
      if (c.saveData) return true;
      var et = String(c.effectiveType || "").toLowerCase();
      if (et === "slow-2g" || et === "2g") return true;
      if (et === "3g" && typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 0.75) return true;
    } catch (e) {}
    return false;
  }

  function loadMoments() {
    if (ST.momentsLoaded) return Promise.resolve(ST.momentsBySid);
    return fetch("series-moments.json?b=1231r")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        ST.momentsLoaded = true;
        var items = (d && Array.isArray(d.items)) ? d.items : [];
        var map = {};
        for (var i = 0; i < items.length; i++) {
          var m = items[i];
          if (!m || !m.sid || !m.v || m.approved === false || m.available === false) continue;
          if (window.JRPlayer && window.JRPlayer.isDead(m.v)) continue;
          if (!map[m.sid] || (m.q || 0) > (map[m.sid].q || 0)) map[m.sid] = m;
        }
        ST.momentsBySid = map;
        return map;
      })
      .catch(function () { ST.momentsLoaded = true; return ST.momentsBySid; });
  }

  function showPic(s) {
    if (!s) return "";
    if (ST.ctx && ST.ctx.pvPic) return ST.ctx.pvPic(s);
    if (s.thumb) return s.thumb;
    var v = s.v || (s.episodes && s.episodes[0] && s.episodes[0].v) || "";
    return v ? ("https://i.ytimg.com/vi/" + v + "/hqdefault.jpg") : "";
  }

  function showHook(s, m) {
    var raw = String((s && (s.hook || s.desc)) || "").replace(/\s+/g, " ").trim();
    if (raw && !/^if you like these videos|subscribe|follow us/i.test(raw)) {
      var cut = raw.split(/(?<=[.!?])\s+/)[0] || raw;
      return cut.length > 125 ? (cut.slice(0, 122).replace(/\s+\S*$/, "") + "…") : cut;
    }
    if (m && m.t && m.t !== (s && s.title)) return "Featured moment: " + m.t;
    var ch = (s && (s.channel || s.author)) || "";
    return ch ? ("Watch full episodes from " + ch + " — uplifting, Christ-centered storytelling.") : "Uplifting Christian series — watch full episodes free.";
  }

  var ROW_LABELS = {
    jesus: "Life of Jesus", bible: "Bible Study", stories: "Bible Stories",
    movies: "Christian Movies", testimonies: "Testimonies", prayer: "Prayer & Peace",
    teachings: "Teachings", kids: "Family & Kids", youth: "Youth", apologetics: "Faith & Truth",
    history: "Bible History", drama: "Faith Drama", worship: "Worship"
  };
  var TINT_PALETTE = [
    ["#1a2748", "#3a2712"], ["#2a1b3d", "#182848"], ["#162c3a", "#2b2214"],
    ["#2c1e24", "#15233d"], ["#192e28", "#23203d"], ["#2b2416", "#162038"]
  ];
  function showTint(s) {
    var key = String((s && (s.id || s.title)) || "jr");
    var h = 0;
    for (var i = 0; i < key.length; i++) h = ((h << 5) - h + key.charCodeAt(i)) | 0;
    return TINT_PALETTE[Math.abs(h) % TINT_PALETTE.length];
  }

  function showPills(s) {
    var out = [];
    var rk = String((s && (s.row || s.cat || s.category)) || "").toLowerCase();
    if (ROW_LABELS[rk]) out.push(ROW_LABELS[rk]);
    else if (rk && rk !== "all") out.push(rk.charAt(0).toUpperCase() + rk.slice(1));
    var cnt = (s && (s.count || (s.episodes && s.episodes.length))) || ST.curEps.length || 0;
    if (cnt > 1) out.push(cnt + " Episodes");
    else out.push("Full Feature");
    var ch = s && (s.channel || s.author);
    if (ch) out.push(ch);
    return out.slice(0, 3);
  }

  function cwPartFor(s) {
    if (!s || !ST.ctx || !ST.ctx.cw) return -1;
    var hit = ST.ctx.cw.find(function (x) { return x && x.id === s.id; });
    return hit && typeof hit.__cwPart === "number" ? hit.__cwPart : -1;
  }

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

  function stopOtherPlayers() {
    try { if (window.JRPlayer && window.JRPlayer.claim) window.JRPlayer.claim("stv", ST.curShow ? ST.curShow.id : null); else if (window.JRStopAllPlayers) window.JRStopAllPlayers("stv"); } catch (e) {}
    try { if (window.JRTV && window.JRTV.pauseForOverlay) window.JRTV.pauseForOverlay(); } catch (e) {}
  }

  function clearPreviewTimer() {
    if (ST.previewTimer) { clearInterval(ST.previewTimer); ST.previewTimer = 0; }
    var fill = $("#stvPrevFill");
    if (fill) fill.style.width = "0%";
  }

  function startPreviewWatcher() {
    clearPreviewTimer();
    if (ST.mode !== "preview" || !ST.previewEnd) return;
    ST.previewTimer = setInterval(function () {
      if (ST.mode !== "preview" || !ST.yt || !ST.ready) return;
      try {
        var cur = Number(ST.yt.getCurrentTime && ST.yt.getCurrentTime()) || 0;
        var span = Math.max(10, ST.previewEnd - ST.previewStart);
        var pct = Math.max(0, Math.min(100, ((cur - ST.previewStart) / span) * 100));
        var fill = $("#stvPrevFill");
        if (fill) fill.style.width = pct.toFixed(1) + "%";
        if (cur >= ST.previewEnd - 0.5) {
          clearPreviewTimer();
          advancePreviewReel();
        }
      } catch (e) {}
    }, 500);
  }

  function advancePreviewReel() {
    if (ST.mode !== "preview" || !ST.featured.length) return;
    ST.featIdx = (ST.featIdx + 1) % ST.featured.length;
    previewShow(ST.featured[ST.featIdx]);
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

  function updateHeroIdentity() {
    var s = ST.curShow;
    if (!s) return;
    var m = ST.momentsBySid[s.id] || null;
    var band = $("#stvHeroBand");
    var tints = showTint(s);
    if (band) {
      band.style.setProperty("--stv-t1", tints[0]);
      band.style.setProperty("--stv-t2", tints[1]);
      var bg = $("#stvHeroBg");
      var pic = showPic(s);
      if (bg && pic) bg.style.backgroundImage = 'url("' + pic.replace(/"/g, "") + '")';
    }
    var modePill = $("#stvModePill");
    if (modePill) {
      if (ST.slowNet && ST.mode === "preview") {
        modePill.textContent = "POSTER · DATA SAVER";
        modePill.className = "stv-mode-pill";
      } else if (ST.mode === "preview") {
        var secs = Math.max(30, Math.min(60, Math.round((ST.previewEnd - ST.previewStart) || 45)));
        modePill.textContent = "PREVIEW · 0:" + (secs < 10 ? "0" : "") + secs;
        modePill.className = "stv-mode-pill is-prev";
      } else {
        var epLbl = ST.curEps.length > 1 ? ("EPISODE " + (ST.epIdx + 1) + " OF " + ST.curEps.length) : "FULL EPISODE";
        modePill.textContent = "NOW PLAYING · " + epLbl;
        modePill.className = "stv-mode-pill is-full";
      }
    }
    var titleEl = $("#stvHeroTitle");
    if (titleEl) titleEl.textContent = s.title || "Featured Series";
    var hookEl = $("#stvHeroHook");
    if (hookEl) hookEl.textContent = showHook(s, m);
    var pillsEl = $("#stvHeroPills");
    if (pillsEl) {
      pillsEl.innerHTML = showPills(s).map(function (p) { return '<span class="stv-hpill">' + esc(p) + '</span>'; }).join("");
    }
    var playCta = $("#stvPlayCta");
    if (playCta) {
      var cw = cwPartFor(s);
      if (ST.mode === "full") {
        playCta.textContent = ST.playing ? "⏸ Pause Episode " + (ST.epIdx + 1) : "▶ Resume Episode " + (ST.epIdx + 1);
      } else if (cw > 0) {
        playCta.textContent = "▶ Continue Ep " + (cw + 1);
      } else {
        playCta.textContent = "▶ Play Episode 1";
      }
    }
    var prevBar = $("#stvPrevBar");
    if (prevBar) prevBar.hidden = (ST.mode !== "preview" || ST.slowNet);
    var mBtn = $("#stvMomentsBtn");
    if (mBtn) mBtn.hidden = !(s && ST.momentsBySid[s.id]);
  }

  function syncUi() {
    var sb = $("#stvSndBtn");
    if (sb) {
      sb.textContent = ST.muted ? "🔇 Sound" : "🔊 On";
      sb.classList.toggle("on", !ST.muted);
      sb.setAttribute("aria-pressed", !ST.muted ? "true" : "false");
    }
    var fbtn = $("#stvFsBtn");
    if (fbtn) fbtn.textContent = ST.fs ? "✕ Exit" : "⛶ Full";
    var ep = ST.curEps[ST.epIdx];
    var now = $("#stvNowTxt");
    if (now) {
      if (ST.mode === "preview") {
        var m = ST.curShow && ST.momentsBySid[ST.curShow.id];
        now.textContent = (m && m.t) ? ("Preview: " + m.t) : ("Preview: " + ((ST.curShow && ST.curShow.title) || "Series"));
      } else {
        var epLbl = ST.curEps.length > 1 ? ("Ep " + (ST.epIdx + 1) + "/" + ST.curEps.length + " · ") : "";
        now.textContent = epLbl + ((ep && (ep.t || ep.title)) || (ST.curShow && ST.curShow.title) || "Playing");
      }
    }
    updateHeroIdentity();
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

  function setSlowPoster(show) {
    var sp = $("#stvSlowPoster");
    var pl = $("#stvPlayer");
    if (!sp) return;
    if (show && ST.slowNet && ST.mode === "preview") {
      sp.innerHTML = '<img src="' + esc(showPic(show)) + '" alt="' + esc(show.title || "") + '"><span class="stv-slow-note">Preview paused on Slow 3G · Tap Play below</span>';
      sp.hidden = false;
      if (pl) pl.hidden = true;
    } else {
      sp.hidden = true;
      if (pl) pl.hidden = false;
    }
  }

  function loadVideo(vidId, startSec) {
    if (!vidId) return;
    stopOtherPlayers();
    setSlowPoster(null);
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
      if (ST.mode === "preview") startPreviewWatcher(); else clearPreviewTimer();
      syncUi();
    } catch (e) {}
  }

  function initPlayer() {
    if (ST.yt || !$("#stvPlayer")) return;
    var firstVid = (ST.pendingVid && ST.pendingVid.v) || (ST.curEps[ST.epIdx] && ST.curEps[ST.epIdx].v) || "";
    if (!firstVid) return;
    var firstStart = (ST.pendingVid && ST.pendingVid.s) || 0;
    ST.yt = new window.YT.Player("stvPlayer", {
      videoId: firstVid,
      host: "https://www.youtube-nocookie.com",
      width: "100%",
      height: "100%",
      playerVars: {
        mute: 1,
        autoplay: 1,
        start: Math.max(0, Math.floor(firstStart)),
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
            if (ST.mode === "preview") startPreviewWatcher();
            syncUi();
          }
        },
        onStateChange: function (ev) {
          if (ev.data === 1) {
            ST.playing = true;
            if (ST.soundWanted && !ST.muted) { try { ST.yt.unMute(); if (ST.yt.setVolume) ST.yt.setVolume(100); } catch (e) {} }
            applyCc(ST.ccOn);
            if (ST.mode === "preview") startPreviewWatcher();
            syncUi();
          } else if (ev.data === 2) {
            ST.playing = false;
            syncUi();
          } else if (ev.data === 0) {
            if (ST.mode === "preview") {
              clearPreviewTimer();
              advancePreviewReel();
            } else {
              if (window.JRConnect && ST.curShow) window.JRConnect.recordEpisode(ST.curShow.id, ST.curShow.title, ST.epIdx, ST.curEps.length, true);
              ST.playing = false;
              showEndDoorway();
              syncUi();
            }
          }
        },
        onError: function (ev) {
          var badV = (ST.curEps[ST.epIdx] && ST.curEps[ST.epIdx].v) || "";
          if (badV && window.JRPlayer) window.JRPlayer.markDead(badV, ev && ev.data);
          if (ST.mode === "preview") { advancePreviewReel(); }
          else if (ST.epIdx + 1 < ST.curEps.length) { ST.epIdx++; playCurrentEp(0); }
          else { ST.playing = false; syncUi(); }
        },
      },
    });
  }

  function resolveEps(show) {
    return ST.ctx.getSeries(show.id).then(function (full) {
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
        return { v: e.v, d: Number(e.d) || 0, t: (e.start != null || e.end != null || e.dramaSlice) ? show.title : (e.t || show.title) };
      });
      if (!eps.length && show.v) eps = [{ v: show.v, d: 0, t: show.title }];
      return eps;
    });
  }

  function pickPreviewRange(show, eps) {
    var m = ST.momentsBySid[show.id];
    if (m && m.v) {
      var s = Math.max(0, Number(m.start) || 0);
      var e = Math.max(s + 30, Math.min(s + 60, Number(m.end) || (s + 45)));
      return { v: m.v, start: s, end: e, epIdx: Number(m.epIdx) || 0 };
    }
    var ep = (eps && eps[0]) || { v: show.v || "", d: 0 };
    var dur = Number(ep.d) || 300;
    var start = dur >= 140 ? Math.max(45, Math.min(Math.floor(dur * 0.38), dur - 55)) : Math.max(20, Math.floor(dur * 0.35));
    var end = Math.min(dur > 40 ? dur - 5 : start + 45, start + 45);
    return { v: ep.v, start: start, end: Math.max(start + 30, end), epIdx: 0 };
  }

  function previewShow(show) {
    if (!show || !ST.ctx) return;
    clearPreviewTimer();
    ST.mode = "preview";
    ST.muted = !ST.soundWanted;
    ST.curShow = show;
    var fi = ST.featured.findIndex(function (x) { return x && x.id === show.id; });
    if (fi >= 0) ST.featIdx = fi;
    resolveEps(show).then(function (eps) {
      if (!ST.curShow || ST.curShow.id !== show.id) return;
      ST.curEps = eps;
      var pr = pickPreviewRange(show, eps);
      ST.epIdx = Math.max(0, Math.min(pr.epIdx || 0, Math.max(0, eps.length - 1)));
      ST.previewStart = pr.start;
      ST.previewEnd = pr.end;
      renderEpDrawer();
      syncUi();
      if (ST.slowNet) {
        setSlowPoster(show);
        try { if (ST.yt && ST.ready) ST.yt.pauseVideo(); } catch (e) {}
        ST.playing = false;
        return;
      }
      if (pr.v) loadVideo(pr.v, pr.start);
    });
  }

  function showEndDoorway() {
    var bar = $("#stvEndDoorway");
    if (!bar || !ST.curShow) return;
    if (ST.epIdx + 1 < ST.curEps.length) {
      bar.innerHTML = '<span>Episode ' + (ST.epIdx + 1) + ' finished</span><button type="button" class="jr-doorway-btn pri" data-stv="upnext">▶ Up next: Ep ' + (ST.epIdx + 2) + '</button>';
    } else {
      var mtv = window.JRConnect ? window.JRConnect.matchingTvChannelFor((ST.curShow.row || "") + " " + (ST.curShow.title || "")) : { id: "prime", name: "JesusReels Prime TV" };
      bar.innerHTML = '<span>Series finished</span><button type="button" class="jr-doorway-btn pri" data-stv="endtv" data-chid="' + esc(mtv.id) + '">📺 Watch ' + esc(mtv.name) + '</button>';
    }
    bar.hidden = false;
  }
  function hideEndDoorway() { var bar = $("#stvEndDoorway"); if (bar) bar.hidden = true; }
  function playCurrentEp(startSec) {
    hideEndDoorway();
    var ep = ST.curEps[ST.epIdx];
    if (!ep || !ep.v) return;
    if (ST.ctx && ST.ctx.saveCw && ST.curShow) {
      try { ST.ctx.saveCw(ST.curShow.id, ST.epIdx, ST.curEps.length); } catch (e) {}
    }
    if (window.JRConnect && ST.curShow) {
      try { window.JRConnect.recordEpisode(ST.curShow.id, ST.curShow.title, ST.epIdx, ST.curEps.length, false); } catch (e) {}
    }
    renderEpDrawer();
    syncUi();
    loadVideo(ep.v, startSec || 0);
  }

  function playShow(show, partIdx, fromUserTap, startSec) {
    if (!show || !ST.ctx) return;
    clearPreviewTimer();
    ST.mode = "full";
    if (fromUserTap) { ST.soundWanted = true; ST.muted = false; }
    ST.curShow = show;
    var fi = ST.featured.findIndex(function (x) { return x && x.id === show.id; });
    if (fi >= 0) ST.featIdx = fi;
    syncUi();
    resolveEps(show).then(function (eps) {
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

  function expandedCardHtml(s) {
    if (!s) return "";
    var m = ST.momentsBySid[s.id] || null;
    var pic = showPic(s);
    var cw = cwPartFor(s);
    var playLbl = cw > 0 ? ("▶ Continue Ep " + (cw + 1)) : "▶ Play Episode 1";
    var part = cw > 0 ? cw : 0;
    var pills = showPills(s).map(function (p) { return '<span class="stv-hpill">' + esc(p) + '</span>'; }).join("");
    return '<div class="stv-exp" id="stvExpandCard">' +
      '<div class="stv-exp-img"><img src="' + esc(pic) + '" alt="' + esc(s.title || "") + '"></div>' +
      '<div class="stv-exp-body">' +
        '<div class="stv-exp-top"><span class="stv-mode-pill is-prev">PREVIEWING</span>' + pills + '</div>' +
        '<div class="stv-exp-title">' + esc(s.title) + '</div>' +
        '<div class="stv-exp-hook">' + esc(showHook(s, m)) + '</div>' +
        '<div class="stv-exp-acts">' +
          '<button type="button" class="stv-btn-pri" data-stvplay="' + esc(s.id) + '" data-stvpart="' + part + '">' + esc(playLbl) + '</button>' +
          '<button type="button" class="stv-btn-sec" data-stv="eps">☰ Episodes</button>' +
        '</div>' +
      '</div></div>';
  }

  function cardHtml(s, opts, rowIdx) {
    opts = opts || {};
    var pic = showPic(s);
    var isOn = !!(ST.curShow && ST.curShow.id === s.id);
    var isExp = !!(ST.expandedSid === s.id && ST.expandedRowIdx === rowIdx);
    var cnt = s.count || (s.episodes && s.episodes.length) || 0;
    var meta = cnt > 1 ? (cnt + " eps") : (s.channel || s.author || "Series");
    return '<button type="button" class="stv-card' + (isOn ? " on" : "") + (isExp ? " exp" : "") + '" data-stvid="' + esc(s.id) + '" data-stvrow="' + rowIdx + '" data-stvpart="' + (opts.cw ? (s.__cwPart || 0) : 0) + '">' +
      '<div class="stv-poster"><img src="' + esc(pic) + '" alt="" loading="lazy">' +
      (opts.rank ? '<span class="stv-rank">#' + opts.rank + '</span>' : '') +
      (opts.cw ? '<span class="stv-cw-tag">Ep ' + ((s.__cwPart || 0) + 1) + '</span>' : '') +
      '</div><div class="stv-card-b"><div class="stv-card-t">' + esc(s.title) + '</div><div class="stv-card-m">' + esc(meta) + '</div></div></button>';
  }

  function rowHtml(title, items, opts, rowIdx) {
    if (!items || !items.length) return "";
    var expShow = (ST.expandedRowIdx === rowIdx && ST.expandedSid && ST.ctx) ? ST.ctx.pvFind(ST.expandedSid) : null;
    return '<section class="stv-row" data-rowidx="' + rowIdx + '"><div class="stv-row-h"><span>' + esc(title) + '</span></div><div class="stv-rail">' +
      items.slice(0, 18).map(function (s, i) { return cardHtml(s, Object.assign({}, opts, opts && opts.ranked ? { rank: i + 1 } : {}), rowIdx); }).join("") +
      '</div>' + (expShow ? expandedCardHtml(expShow) : '') + '</section>';
  }

  function renderRows() {
    var col = $("#stvBrowseCol");
    if (!col || !ST.ctx) return;
    var C = ST.ctx.catalog;
    var pills = '<div class="stv-pills" role="tablist">' + C.pills.map(function (p) {
      return '<button type="button" class="stv-pill' + (p[0] === ST.cat ? " on" : "") + '" data-stvcat="' + esc(p[0]) + '">' + esc(p[1]) + '</button>';
    }).join("") + '</div>';
    var rowsHtml = "";
    var ri = 0;
    if (ST.cat === "all") {
      if (ST.ctx.cw && ST.ctx.cw.length) rowsHtml += rowHtml("▶ Continue Watching", ST.ctx.cw, { cw: true }, ri++);
      if (ST.ctx.top && ST.ctx.top.length) rowsHtml += rowHtml("🔥 Top 10 Series", ST.ctx.top.slice(0, 10), { ranked: true }, ri++);
      (C.rows || []).forEach(function (r) {
        if (!r || !r.items || !r.items.length) return;
        rowsHtml += rowHtml(r.t, r.items, {}, ri++);
      });
    } else {
      var matching = (C.rows || []).filter(function (r) { return r && (r.cat === ST.cat || r.key === ST.cat); });
      if (matching.length) {
        matching.forEach(function (r) { rowsHtml += rowHtml(r.t, r.items, {}, ri++); });
      } else {
        var all = [], seen = {};
        (C.rows || []).forEach(function (r) { (r.items || []).forEach(function (x) { if (x && !seen[x.id]) { seen[x.id] = 1; all.push(x); } }); });
        rowsHtml += rowHtml("Browse Series", all.slice(0, 30), {}, ri++);
      }
    }
    col.innerHTML = pills + rowsHtml;
  }

  function focusPoster(sid, rowIdx) {
    if (!sid || !ST.ctx) return;
    var show = ST.ctx.pvFind(sid);
    if (!show) return;
    ST.expandedSid = sid;
    ST.expandedRowIdx = rowIdx;
    renderRows();
    if (!ST.curShow || ST.curShow.id !== show.id || ST.mode !== "preview") {
      previewShow(show);
    }
  }

  function onClick(e) {
    var t = e.target;
    var playBtn = t && t.closest ? t.closest("[data-stvplay]") : null;
    if (playBtn && ST.ctx) {
      var psid = playBtn.dataset.stvplay;
      var ppart = Number(playBtn.dataset.stvpart) || 0;
      var pshow = ST.ctx.pvFind(psid);
      if (pshow) {
        playShow(pshow, ppart, true, 0);
        var root = $("#stvRoot");
        if (root && window.innerWidth < 960) try { root.scrollTo({ top: 0, behavior: "smooth" }); } catch (err2) {}
      }
      return;
    }
    var act = t && t.closest ? t.closest("[data-stv]") : null;
    if (act) {
      var a = act.dataset.stv;
      if (a === "play-hero") {
        if (!ST.curShow) return;
        if (ST.mode === "preview") {
          var cw = cwPartFor(ST.curShow);
          playShow(ST.curShow, cw > 0 ? cw : 0, true, 0);
        } else if (ST.yt && ST.ready) {
          if (ST.playing) { ST.yt.pauseVideo(); ST.playing = false; }
          else { ST.yt.playVideo(); ST.playing = true; }
          syncUi();
        }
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
        previewShow(ST.featured[ST.featIdx]);
        return;
      }
      if (a === "next") {
        if (!ST.featured.length) return;
        ST.featIdx = (ST.featIdx + 1) % ST.featured.length;
        previewShow(ST.featured[ST.featIdx]);
        return;
      }
      if (a === "eps") {
        var dr = $("#stvEpDrawer");
        if (dr) {
          dr.hidden = !dr.hidden;
          document.querySelectorAll('[data-stv="eps"]').forEach(function (b) { b.classList.toggle("on", !dr.hidden); });
          if (!dr.hidden) { try { dr.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (err3) {} }
        }
        return;
      }
      if (a === "fs") {
        if (ST.fs) exitFs(); else enterFs();
        return;
      }
      if (a === "moments") {
        if (ST.curShow && window.JRConnect) window.JRConnect.openSeriesMomentsInReels(ST.curShow.id, ST.curShow.title, "series");
        return;
      }
      if (a === "upnext") {
        hideEndDoorway();
        if (ST.epIdx + 1 < ST.curEps.length) { ST.epIdx++; ST.mode = "full"; ST.soundWanted = true; ST.muted = false; playCurrentEp(0); }
        return;
      }
      if (a === "endtv") {
        hideEndDoorway();
        if (window.JRConnect) window.JRConnect.openTvChannel(act.dataset.chid || "prime", "series", ST.curShow ? ST.curShow.title : "Series");
        return;
      }
    }
    var epBtn = t && t.closest ? t.closest(".stv-ep-item[data-step]") : null;
    if (epBtn) {
      clearPreviewTimer();
      ST.mode = "full";
      ST.epIdx = Number(epBtn.dataset.step) || 0;
      ST.soundWanted = true;
      ST.muted = false;
      playCurrentEp(0);
      return;
    }
    var catBtn = t && t.closest ? t.closest(".stv-pill[data-stvcat]") : null;
    if (catBtn) {
      ST.cat = catBtn.dataset.stvcat || "all";
      ST.expandedSid = null;
      ST.expandedRowIdx = -1;
      renderRows();
      return;
    }
    var card = t && t.closest ? t.closest(".stv-card[data-stvid]") : null;
    if (card && ST.ctx) {
      var sid = card.dataset.stvid;
      var rIdx = Number(card.dataset.stvrow);
      focusPoster(sid, isNaN(rIdx) ? 0 : rIdx);
    }
  }

  function onHoverOrFocus(e) {
    var card = e.target && e.target.closest ? e.target.closest(".stv-card[data-stvid]") : null;
    if (!card || !ST.ctx) return;
    if (e.type === "mouseover" && window.matchMedia && !window.matchMedia("(hover: hover)").matches) return;
    clearTimeout(ST.hoverTimer);
    var sid = card.dataset.stvid;
    var rIdx = Number(card.dataset.stvrow);
    ST.hoverTimer = setTimeout(function () {
      if (ST.expandedSid !== sid) focusPoster(sid, isNaN(rIdx) ? 0 : rIdx);
    }, e.type === "focusin" ? 180 : 320);
  }

  function mount(container, ctx) {
    if (!isTest() || !container) return false;
    ST.ctx = ctx;
    ST.slowNet = detectSlowNet();
    var feat = [], seen = {};
    function addF(arr) { (arr || []).forEach(function (s) { if (s && s.id && !seen[s.id]) { seen[s.id] = 1; feat.push(s); } }); }
    addF(ctx.cw); addF(ctx.top);
    (ctx.catalog.rows || []).forEach(function (r) { addF((r.items || []).slice(0, 4)); });
    ST.featured = feat.slice(0, 24);

    if (!container.querySelector("#stvRoot")) {
      container.innerHTML =
        '<div class="stv-root" id="stvRoot">' +
          '<div class="stv-banner"><span class="stv-badge">SERIES PREVIEW TEST</span><a class="stv-back" href="/app/#series">← Live Series</a></div>' +
          '<div class="stv-shell">' +
            '<div class="stv-player-col">' +
              '<div class="stv-screen"><div id="stvPlayer"></div><div class="stv-slow-poster" id="stvSlowPoster" hidden></div></div>' +
              '<div class="stv-prevbar" id="stvPrevBar"><i id="stvPrevFill"></i></div>' +
              '<div class="stv-hero-band" id="stvHeroBand">' +
                '<div class="stv-hero-bg" id="stvHeroBg" aria-hidden="true"></div>' +
                '<div class="stv-hero-in">' +
                  '<div class="stv-hero-meta"><span class="stv-mode-pill is-prev" id="stvModePill">PREVIEW · 0:45</span><div class="stv-hpills" id="stvHeroPills"></div></div>' +
                  '<h1 class="stv-hero-title" id="stvHeroTitle">Loading Series…</h1>' +
                  '<p class="stv-hero-hook" id="stvHeroHook"></p>' +
                  '<div class="stv-hero-btns">' +
                    '<button type="button" class="stv-btn-pri" id="stvPlayCta" data-stv="play-hero">▶ Play Episode 1</button>' +
                    '<button type="button" class="stv-btn-sec" data-stv="eps">☰ Episodes</button>' +
                    '<button type="button" class="stv-btn-sec" id="stvMomentsBtn" data-stv="moments" hidden>✨ More moments</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="stv-nowbar">' +
                '<span class="stv-nowtxt" id="stvNowTxt">Starting preview…</span>' +
                '<button type="button" class="stv-mini" data-stv="prev" aria-label="Previous preview">◀</button>' +
                '<button type="button" class="stv-mini" data-stv="next" aria-label="Next preview">▶</button>' +
                '<button type="button" class="stv-cc on" id="stvCcBtn" data-stv="cc" aria-label="Captions" aria-pressed="true">CC</button>' +
                '<button type="button" class="stv-snd" id="stvSndBtn" data-stv="snd" aria-label="Sound" aria-pressed="false">🔇 Sound</button>' +
                '<button type="button" class="stv-fsbtn" id="stvFsBtn" data-stv="fs" aria-label="Full screen">⛶ Full</button>' +
              '</div>' +
              '<div class="jr-doorway-bar" id="stvEndDoorway" hidden></div><div class="stv-ep-drawer" id="stvEpDrawer" hidden><div class="stv-ep-head"><span id="stvEpHeadTitle">Episodes</span></div><div class="stv-ep-list" id="stvEpList"></div></div>' +
            '</div>' +
            '<div class="stv-browse-col" id="stvBrowseCol"></div>' +
          '</div>' +
        '</div>';
      var root = $("#stvRoot");
      root.addEventListener("click", onClick);
      root.addEventListener("mouseover", onHoverOrFocus);
      root.addEventListener("focusin", onHoverOrFocus);
      ST.mounted = true;
    }

    renderRows();
    loadMoments().then(function () {
      if (!ST.curShow && ST.featured.length) {
        previewShow(ST.featured[0]);
      } else {
        syncUi();
      }
    });
    return true;
  }

  function stop() {
    clearPreviewTimer();
    clearTimeout(ST.hoverTimer);
    if (ST.fs) exitFs();
    try { if (ST.yt && ST.ready) { ST.yt.pauseVideo(); ST.yt.mute(); } } catch (e) {}
    ST.playing = false;
    syncUi();
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ST.fs) exitFs(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && ST.mounted) stop(); });
  window.addEventListener("pagehide", function () { if (ST.mounted) stop(); });

  window.JRSTV = { mount: mount, stop: stop, playShow: playShow, previewShow: previewShow, state: ST };
})();
