/* Build 1231e: ONE global audio owner for every YouTube player in JesusReels.
 * Every YT.Player is registered here (the constructor is wrapped before the app creates any player).
 * When any player reports PLAYING / BUFFERING, every other player is paused with the official pauseVideo().
 * While JesusReels TV is open, only the TV player may play; Reels players that start are paused (and muted).
 * While the page is hidden, every player is paused. No masks or hidden players are used. */
(function () {
  "use strict";
  var A = window.JRAudio = window.JRAudio || {};
  var list = [];          /* [{ p, kind, ready }] */
  var tvHold = false;
  var hooks = null;       /* Reels hooks registered by jr-main.js */
  A.owner = null;

  function iframeOf(p) { try { return p && p.getIframe ? p.getIframe() : null; } catch (e) { return null; } }
  function kindOf(p, el) {
    var f = iframeOf(p);
    var node = f || (typeof el === "string" ? document.getElementById(el) : el);
    try { if (node && node.closest && node.closest("#jrTv")) return "tv"; } catch (e) {}
    if (typeof el === "string" && el === "tvPlayer") return "tv";
    return "reels";
  }
  function entry(p) { for (var i = 0; i < list.length; i++) if (list[i].p === p) return list[i]; return null; }
  function add(p, el) { var e = entry(p); if (!e) { e = { p: p, kind: kindOf(p, el), ready: false }; list.push(e); } return e; }
  function alive(e) { var f = iframeOf(e.p); return !!(f && f.isConnected); }
  function pause(p) { try { if (p && p.pauseVideo) p.pauseVideo(); } catch (e) {} }
  function mute(p) { try { if (p && p.mute) p.mute(); } catch (e) {} }
  function st(p) { try { return p.getPlayerState(); } catch (e) { return null; } }

  function pauseOthers(keep) {
    list = list.filter(alive);
    list.forEach(function (e) {
      if (e.p === keep) return;
      var s = st(e.p);
      if (!e.ready) { if (e.kind !== "tv" && tvHold) suppress(e); return; }
      if (s === 1 || s === 3) { if (e.kind !== "tv" && tvHold) mute(e.p); pause(e.p); }
    });
  }
  /* A Reels iframe that is not ready yet cannot take pauseVideo: unload its src while TV is open, restore on close. */
  function suppress(e) {
    try {
      var f = iframeOf(e.p); if (!f || f.__jrSuppressed) return;
      var src = f.getAttribute("src") || "";
      if (!src || src === "about:blank") return;
      f.__jrSuppressed = src; f.setAttribute("src", "about:blank");
    } catch (x) {}
  }
  function restoreSuppressed() {
    try {
      document.querySelectorAll("iframe").forEach(function (f) {
        if (f.__jrSuppressed) { var s = f.__jrSuppressed; f.__jrSuppressed = null; f.setAttribute("src", s); }
      });
    } catch (x) {}
  }
  function pauseReels() {
    list = list.filter(alive);
    list.forEach(function (e) {
      if (e.kind === "tv") return;
      if (!e.ready) { suppress(e); return; }
      mute(e.p); pause(e.p);
    });
  }

  A.registerReels = function (h) { hooks = h; };
  A.tvOpen = function () { return tvHold; };
  A.enterTv = function () {
    tvHold = true;
    try { if (hooks && hooks.suspend) hooks.suspend(); } catch (e) {}
    pauseReels();
    A.owner = "tv";
  };
  A.leaveTv = function () {
    /* stop TV audio fully: pause, then destroy the TV player (its iframe is removed) */
    list.forEach(function (e) {
      if (e.kind !== "tv") return;
      pause(e.p);
      try { if (e.p.destroy) e.p.destroy(); } catch (x) {}
    });
    try { document.querySelectorAll("#jrTv iframe").forEach(function (f) { try { f.setAttribute("src", "about:blank"); } catch (x) {} f.remove(); }); } catch (x) {}
    list = list.filter(function (e) { return e.kind !== "tv" && alive(e); });
    tvHold = false;
    restoreSuppressed();
    A.owner = "reels";
    try { if (hooks && hooks.resume) hooks.resume(); } catch (e) {}
  };
  A.pauseAll = function () { list.filter(alive).forEach(function (e) { pause(e.p); }); };

  function onState(p, d, el) {
    var e = add(p, el);
    if (d !== 1 && d !== 3) return;
    if (document.hidden && !(window.JRPip && JRPip.on)) { pause(p); return; }
    if (tvHold && e.kind !== "tv") { mute(p); pause(p); return; }
    if (!tvHold && e.kind === "tv") { pause(p); return; }   /* TV closed: a late TV start never plays */
    A.owner = e.kind;
    pauseOthers(p);
  }
  function onReady(p, el) { var e = add(p, el); e.ready = true; if (tvHold && e.kind !== "tv") { mute(p); pause(p); } }

  function wrap() {
    if (!window.YT || !YT.Player || YT.Player.__jrAudio) return;
    var Orig = YT.Player;
    function W(el, opts) {
      opts = opts || {};
      var ev = opts.events = opts.events || {};
      var ps = ev.onStateChange, pr = ev.onReady;
      ev.onStateChange = function (e) {
        var r; if (ps) r = ps.apply(this, arguments);
        try { onState(e.target, e.data, el); } catch (x) {}
        return r;
      };
      ev.onReady = function (e) {
        var r; if (pr) r = pr.apply(this, arguments);
        try { onReady(e.target, el); } catch (x) {}
        return r;
      };
      var inst = new Orig(el, opts);
      try { add(inst, el); } catch (x) {}
      return inst;
    }
    W.prototype = Orig.prototype;
    try { Object.keys(Orig).forEach(function (k) { W[k] = Orig[k]; }); } catch (e) {}
    W.__jrAudio = true;
    YT.Player = W;
  }
  var tries = 0, iv = setInterval(function () { wrap(); if ((window.YT && YT.Player && YT.Player.__jrAudio) || ++tries > 3000) clearInterval(iv); }, 10);
  wrap();

  /* watchdog: catches anything that slipped past the events (e.g. a start racing a pause) */
  setInterval(function () {
    try {
      list = list.filter(alive);
      var playing = list.filter(function (e) { var s = st(e.p); return s === 1 || s === 3; });
      if (document.hidden && !(window.JRPip && JRPip.on)) { playing.forEach(function (e) { pause(e.p); }); return; }
      if (tvHold) { playing.forEach(function (e) { if (e.kind !== "tv") { mute(e.p); pause(e.p); } }); playing = playing.filter(function (e) { return e.kind === "tv"; }); }
      else playing.forEach(function (e) { if (e.kind === "tv") pause(e.p); });
      if (playing.length > 1) {
        var keep = playing[playing.length - 1].p;
        playing.forEach(function (e) { if (e.p !== keep) pause(e.p); });
      }
    } catch (e) {}
  }, 500);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { if (window.JRPip && JRPip.on) return; A.pauseAll(); }
    /* on return, the Reels / TV visibility handlers resume only their own owner; the rules above stop anything else */
  });

  A.debug = function () {
    return list.filter(alive).map(function (e) {
      var f = iframeOf(e.p), s = null, m = null;
      s = st(e.p); try { m = e.p.isMuted(); } catch (x) {}
      return { id: f && f.id, kind: e.kind, ready: e.ready, state: s, muted: m };
    });
  };
})();
