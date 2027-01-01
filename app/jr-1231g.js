try { if (/[?&]amentest=1\b/.test(location.search)) location.replace("amen-preview.html"); } catch (e) {}

/* Build 1231i: bigger YouTube captions via YouTube's own caption fontSize option (no overlay, nothing masked). */
(function () {
  "use strict";
  function size() {
    var large = document.documentElement.classList.contains("jr-large");
    if (large) return 3;
    var portrait = window.innerHeight >= window.innerWidth;
    if (portrait && window.innerWidth < 400) return 1;
    return 2;
  }
  function apply(p) {
    try { if (p && p.setOption) { p.setOption("captions", "fontSize", size()); p.setOption("cc", "fontSize", size()); } } catch (e) {}
  }
  var known = [];
  function wrap() {
    if (!(window.YT && YT.Player) || YT.Player.__jrCaps) return !!(window.YT && YT.Player);
    var O = YT.Player;
    var W = function (id, opts) {
      opts = opts || {};
      var ev = opts.events = opts.events || {};
      var or = ev.onReady, api = ev.onApiChange;
      ev.onReady = function (e) { try { known.push(e.target); apply(e.target); } catch (x) {} if (or) return or.apply(this, arguments); };
      ev.onApiChange = function (e) { try { apply(e.target); } catch (x) {} if (api) return api.apply(this, arguments); };
      var p = new O(id, opts);
      try {
        if (p && p.loadVideoById && !p.__jrCaps) {
          p.__jrCaps = 1;
          var lv = p.loadVideoById, cv = p.cueVideoById;
          p.loadVideoById = function () { var r = lv.apply(p, arguments); setTimeout(function () { apply(p); }, 800); setTimeout(function () { apply(p); }, 2500); return r; };
          if (cv) p.cueVideoById = function () { var r = cv.apply(p, arguments); setTimeout(function () { apply(p); }, 800); return r; };
        }
        known.push(p);
      } catch (x) {}
      return p;
    };
    W.prototype = O.prototype;
    for (var k in O) { try { W[k] = O[k]; } catch (e) {} }
    W.__jrCaps = 1;
    window.YT.Player = W;
    return true;
  }
  var iv = setInterval(function () { if (wrap()) clearInterval(iv); }, 30);
  function reapply() { known.forEach(apply); }
  window.addEventListener("resize", function () { setTimeout(reapply, 200); });
  document.addEventListener("click", function (e) { if (e.target && e.target.closest && e.target.closest("#jrLargeText")) setTimeout(reapply, 50); });
  window.JRCaptionSize = function () { return size(); };
})();

/* Build 1231g: real-number counters, accessibility (larger text, focus, labels), TV "New this week" row. */
(function () {
  "use strict";
  var API = "/watch/api/";
  function $(s, r) { return (r || document).querySelector(s); }

  /* Larger text option */
  try { if (localStorage.getItem("jr_large_text") === "1") document.documentElement.classList.add("jr-large"); } catch (e) {}
  function addLargeToggle() {
    if ($("#jrLargeText")) return; if (!$("#profileView") || !$("#profileView").children.length) return;
    var host = $("#profileView");
    var b = document.createElement("button");
    b.type = "button"; b.id = "jrLargeText"; b.className = "jr-large-btn";
    var on = document.documentElement.classList.contains("jr-large");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.textContent = on ? "Larger text: On" : "Larger text: Off";
    b.addEventListener("click", function () {
      var now = !document.documentElement.classList.contains("jr-large");
      document.documentElement.classList.toggle("jr-large", now);
      try { localStorage.setItem("jr_large_text", now ? "1" : "0"); } catch (e) {}
      b.setAttribute("aria-pressed", now ? "true" : "false");
      b.textContent = now ? "Larger text: On" : "Larger text: Off";
    });
    if (host) { if (host.firstChild) host.insertBefore(b, host.children[2] || null); else host.appendChild(b); } else { b.classList.add("jr-large-float"); document.body.appendChild(b); }
  }

  /* aria-labels for icon-only buttons missing a name */
  function labelButtons() {
    document.querySelectorAll("button, [role=button]").forEach(function (b) {
      if (b.getAttribute("aria-label") || b.getAttribute("aria-labelledby") || (b.textContent || "").trim()) return;
      var t = b.getAttribute("title") || b.dataset.act || b.dataset.tv || "";
      if (t) b.setAttribute("aria-label", t);
    });
  }

  /* Real counters: shown only above thresholds, never estimated. */
  var AMEN_MIN = 10, COUNTRY_MIN = 2, lastStat = { amens: 0, countries: 0 };
  function paintCounters() {
    var parts = [];
    if (lastStat.amens >= AMEN_MIN) parts.push(lastStat.amens.toLocaleString("en-US") + " Amens today");
    if (lastStat.countries >= COUNTRY_MIN) parts.push(lastStat.countries + " countries watching");
    var old = $("#jrCounters");
    if (!parts.length) { if (old) old.remove(); return; }
    var el = old || document.createElement("div");
    el.id = "jrCounters"; el.className = "jr-counters"; el.setAttribute("role", "status");
    el.textContent = parts.join(" · ");
    if (!old) { var tv = $("#jrTv .tv-top"); if (!tv) return; tv.appendChild(el); }
  }
  function counters() {
    fetch(API + "stats/today", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.ok) return;
      lastStat.amens = Math.max(lastStat.amens, d.amens | 0);
      lastStat.countries = d.countries | 0;
      paintCounters();
    }).catch(function () {});
  }
  window.JRRefreshCounters = counters;
  window.JRSpawnAmenFloats = function (btn) {
    try {
      if (!btn) return;
      var red = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
      var lbl = btn.querySelector(".tv-act-l, span");
      if (lbl && !red) { lbl.classList.remove("jr-amen-tick"); void lbl.offsetWidth; lbl.classList.add("jr-amen-tick"); }
    } catch (e) {}
  };
  window.addEventListener("jr-amen-bump", function (e) {
    var n = (e && e.detail && e.detail.n) ? (e.detail.n | 0) : 1;
    if (lastStat.amens > 0) {
      lastStat.amens += n;
      paintCounters();
      var cel = $("#jrCounters");
      if (cel) { cel.classList.remove("jr-cnt-pulse"); void cel.offsetWidth; cel.classList.add("jr-cnt-pulse"); }
    }
    setTimeout(counters, 1300);
  });

  /* TV: New this week row (series added in the last 7 days), adult profiles only see adult series. */
  function tvNewRow() {
    var old = $("#tvNewWeek"); if (old) old.remove(); return;
    var chs = $("#tvChs"); if (!chs || $("#tvNewWeek")) return;
    fetch(API + "series").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !Array.isArray(d.series) || $("#tvNewWeek")) return;
      var wk = Date.now() - 7 * 86400000;
      var list = d.series.filter(function (s) { return s && Number(s.addedAt) >= wk && s.audience !== "kids" && !s.kids; }).sort(function (a, b) { return b.addedAt - a.addedAt; }).slice(0, 12);
      if (!list.length) return;
      var row = document.createElement("div");
      row.id = "tvNewWeek"; row.className = "tv-newweek"; row.setAttribute("aria-label", "New this week");
      row.innerHTML = '<span class="tv-newweek-h">New this week</span>' + list.map(function (s) {
        return '<a class="tv-newweek-card" href="#series/' + encodeURIComponent(s.id) + '" aria-label="New this week: ' + String(s.title || "").replace(/[<>"&]/g, "") + '"><img loading="lazy" alt="" src="' + (s.poster || "") + '"><small>' + String(s.title || "").replace(/[<>&]/g, "") + "</small></a>";
      }).join("");
      var ctrl = document.querySelector("#jrTv .tv-ctrl"); if (ctrl) ctrl.parentNode.insertBefore(row, ctrl.nextSibling); else chs.parentNode.insertBefore(row, chs.nextSibling);
    }).catch(function () {});
  }

  function boot() { addLargeToggle(); labelButtons(); setTimeout(counters, 3000); setTimeout(tvNewRow, 4000); setInterval(function(){ tvNewRow(); addLargeToggle(); }, 6000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setInterval(labelButtons, 8000);
})();

/* Build 1231g/0101f: Netflix-style app opening (rendered at first paint in index.html; jr-1231g.js keeps the synth pad & fallback). */
(function () {
  var reduce = false;
  try { reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (window.__jrOpInit) {
    if (!document.getElementById("jrOpening")) return;
  } else {
    try { if (sessionStorage.getItem("jr_op_seen")) return; sessionStorage.setItem("jr_op_seen", "1"); } catch (e) {}
    var el = document.createElement("div");
    el.id = "jrOpening";
    el.className = "jr-opening" + (reduce ? " reduce" : "");
    el.setAttribute("role", "presentation");
    el.innerHTML = '<div class="jr-op-glow"></div><img class="jr-op-logo" src="icons/heart-play.png" alt=""><div class="jr-op-name">JesusReels</div>';
    document.body.appendChild(el);
    document.documentElement.style.background = "#0a1230";
    var done = false;
    function end() { if (done) return; done = true; el.classList.add("out"); setTimeout(function () { el.remove(); }, 320); }
    el.addEventListener("pointerdown", end);
    el.addEventListener("click", end);
    setTimeout(end, reduce ? 400 : 950);
    setTimeout(function () { try { el.remove(); } catch (e) {} }, 1800);
  }
  /* Original warm worship pad: D add9 (D3 A3 D4 F#4 E5), soft attack, generated with Web Audio. Silent if autoplay is blocked. */
  if (!reduce) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        var ac = new AC();
        var start = function () {
          if (ac.state !== "running") return;
          var t = ac.currentTime;
          var master = ac.createGain();
          master.gain.setValueAtTime(0.0001, t);
          master.gain.exponentialRampToValueAtTime(0.16, t + 0.55);
          master.gain.setValueAtTime(0.16, t + 1.2);
          master.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
          var lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800; lp.Q.value = 0.6;
          master.connect(lp); lp.connect(ac.destination);
          [146.83, 220.0, 293.66, 369.99, 659.25].forEach(function (f, i) {
            [0, 1].forEach(function (d) {
              var o = ac.createOscillator();
              o.type = i < 2 ? "sine" : "triangle";
              o.frequency.value = f;
              o.detune.value = d ? 6 : -6;
              var g = ac.createGain(); g.gain.value = i === 4 ? 0.12 : 0.3;
              o.connect(g); g.connect(master);
              o.start(t); o.stop(t + 2.05);
            });
          });
          setTimeout(function () { try { ac.close(); } catch (e) {} }, 2400);
        };
        if (ac.state === "running") start(); else ac.resume().then(start).catch(function () {});
      }
    } catch (e) {}
  }
})();

/* Build 1231h: TV fallback. If TV never renders (script error, old WebView), show a channel list and Retry instead of a black screen. */
(function () {
  function check() {
    try {
      var tv = document.getElementById("jrTv");
      var onTv = tv && !tv.hidden && getComputedStyle(tv).display !== "none";
      var old = document.getElementById("tvFallback");
      if (!onTv) { if (old) old.remove(); return; }
      var has = tv.querySelector(".tv-ch, .tv-gch, .tv-grow, .tv-set");
      if (has || old) return;
      var box = document.createElement("div");
      box.id = "tvFallback";
      box.setAttribute("role", "alert");
      box.style.cssText = "position:absolute;inset:0;z-index:90;background:#0a1230;color:#ffe9a8;padding:24px 16px;overflow:auto;text-align:center";
      box.innerHTML = '<h2 style="color:#ffd45a">JesusReels TV</h2><p>TV could not load.</p><p><a href="/app/?tv=1" style="display:inline-block;padding:12px 22px;border-radius:22px;background:#f5c542;color:#1a1408;font-weight:800;text-decoration:none">Retry</a></p><p><a href="/app/?tab=series" style="color:#ffe9a8">Open Series</a></p>';
      if (getComputedStyle(tv).position === "static") tv.style.position = "relative";
      tv.appendChild(box);
    } catch (e) {}
  }
  setTimeout(check, 6000); setInterval(check, 5000);
})();


/* Build 1231k: Lock landscape on fullscreen (both our FS button and YouTube's own FS button) so 16:9 videos & captions sit cleanly on the video; unlock on exit; brief hint on iPhone where lock isn't supported. */
(function () {
  "use strict";
  function showRotateHint() {
    if (window.innerWidth >= window.innerHeight) return;
    var old = document.getElementById("jrRotHint"); if (old) old.remove();
    var h = document.createElement("div");
    h.id = "jrRotHint"; h.className = "jr-rot-hint"; h.setAttribute("role", "status");
    h.textContent = "↻ Turn your phone for full screen";
    document.body.appendChild(h);
    setTimeout(function () { h.classList.add("out"); setTimeout(function () { try { h.remove(); } catch (e) {} }, 350); }, 2400);
  }
  function isPhonePortrait() { return window.innerHeight > window.innerWidth && Math.min(window.innerWidth, window.innerHeight) < 600; }
  function onFsChange() {
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement || (document.body && document.body.classList.contains("fs-mode"));
    if (fsEl) {
      if (isPhonePortrait()) {
        try {
          if (screen.orientation && screen.orientation.lock) {
            var p = screen.orientation.lock("landscape");
            if (p && p.catch) p.catch(function () { showRotateHint(); });
          } else {
            showRotateHint();
          }
        } catch (e) { showRotateHint(); }
      }
    } else {
      try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      var h = document.getElementById("jrRotHint"); if (h) h.remove();
    }
  }
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);
  try { if (document.body) new MutationObserver(function () { onFsChange(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  window.JRShowRotateHint = showRotateHint;
})();
