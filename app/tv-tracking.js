/* Anonymous, aggregated TV watch counts. Read-only observer: never controls playback or the UI. */
(function () {
  "use strict";
  if (window.JRTvTracking) return;
  var API = (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/";
  var qa = false;
  try {
    var q = new URLSearchParams(location.search);
    qa = q.get("qa") === "1" || q.get("test") === "1";
  } catch (e) {}
  var URL_PING = API + "tv/ping" + (qa ? "?qa=1" : "");
  var read = null, queue = Object.create(null), active = null, playing = false;
  var last = now(), timer = null, heartbeat = null, leftPage = false;

  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function safe(fn) { return function () { try { return fn.apply(this, arguments); } catch (e) {} }; }
  function bucket(ch, name) {
    if (!queue[ch]) queue[ch] = { ch: ch, name: String(name || "").slice(0, 80), tunes: 0, seconds: 0, flipIn: 0, flipOut: 0, leaves: 0 };
    if (name) queue[ch].name = String(name).slice(0, 80);
    return queue[ch];
  }
  function accrue() {
    var t = now(), dt = Math.max(0, (t - last) / 1000);
    last = t;
    if (active && playing && dt > 0 && dt <= 10) bucket(active.ch, active.name).seconds += dt;
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
  }
  function startTimer() {
    if (!timer) timer = setInterval(safe(function () { sync(false); }), 1000);
    if (!heartbeat) heartbeat = setInterval(safe(function () { sync(false); flush(); }), 60000);
  }
  function sync(entered) {
    if (!read) return;
    accrue();
    var s = read();
    if (!s.open || !s.ch) {
      if (active) {
        if (!leftPage) bucket(active.ch, active.name).leaves++;
        active = null; playing = false;
        stopTimer();
        flush();
      }
      return;
    }
    var ch = String(s.ch);
    if (!active) {
      if (!entered) return; /* TV is open but its channel list has not finished loading. */
      active = { ch: ch, name: s.name };
      bucket(ch, s.name).tunes++;
      leftPage = false;
      startTimer();
    } else if (active.ch !== ch) {
      bucket(active.ch, active.name).flipOut++;
      active = { ch: ch, name: s.name };
      var b = bucket(ch, s.name);
      b.flipIn++; b.tunes++;
    }
    playing = !!s.playing && !leftPage;
  }
  function flush() {
    if (qa) { queue = Object.create(null); return; }
    var events = [], keys = Object.keys(queue);
    keys.forEach(function (ch) {
      var b = queue[ch], whole = Math.floor(b.seconds + 1e-6);
      var e = { ch: ch, tunes: b.tunes, seconds: whole, flipIn: b.flipIn, flipOut: b.flipOut, leaves: b.leaves };
      if (b.name) e.name = b.name;
      if (e.tunes || e.seconds || e.flipIn || e.flipOut || e.leaves) {
        events.push(e);
        b.tunes = b.flipIn = b.flipOut = b.leaves = 0;
        b.seconds = Math.max(0, b.seconds - whole);
      }
      if (b.seconds === 0) delete queue[ch];
    });
    for (var i = 0; i < events.length; i += 20) {
      (function (part) {
        try {
          /* text/plain keeps cross-origin Android requests simple, so unloading needs no CORS preflight. */
          fetch(URL_PING, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body: JSON.stringify({ events: part }),
            keepalive: true,
            credentials: "omit"
          }).then(function () {}, function () {});
        } catch (e) {}
      })(events.slice(i, i + 20));
    }
  }

  window.JRTvTracking = {
    attach: safe(function (fn) { read = fn; }),
    enter: safe(function () { sync(true); }),
    before: safe(function () { accrue(); }),
    change: safe(function () { sync(true); }),
    close: safe(function () { sync(false); })
  };

  window.addEventListener("visibilitychange", safe(function () {
    if (!read || !active) return;
    if (document.hidden && !(window.JRPip && window.JRPip.on)) {
      accrue();
      playing = false;
      flush();
    } else {
      last = now();
      var s = read();
      playing = !!s.open && !!s.playing && String(s.ch) === active.ch;
    }
  }), true);

  window.addEventListener("pagehide", safe(function () {
    if (!read) return;
    if (active && !leftPage) {
      accrue();
      bucket(active.ch, active.name).leaves++;
      leftPage = true;
      playing = false;
    }
    flush();
  }), true);

  window.addEventListener("pageshow", safe(function (e) {
    if (!e.persisted || !leftPage || !read) return;
    var s = read();
    leftPage = false;
    last = now();
    active = null; playing = false;
    if (s.open && s.ch) sync(true);
    else stopTimer();
  }), true);
})();
