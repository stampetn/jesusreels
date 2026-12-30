/* JesusReels TV — Build 1231d. 30 English channels + Homeschool block + opt-in Tagalog, clock-synced schedule, cable-style Guide with preview. Official YouTube iframe only, no masks. */
(function () {
  var API = (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/";
  var TV = { open: false, ch: 2, idx: 0, playing: false, muted: false, yt: null, ready: false, lock: null, chans: [], live: [], kids: false, tl: false, guide: false, loaded: null, cur: null, hl: null, bannerT: null, tick: null, wantStart: 0, errs: 0 };
  var EPOCH = Date.UTC(2026, 0, 1) / 1000;
  var SLOT = 1800;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lastProfile() {
    try {
      var last = localStorage.getItem("jrm_last") || "dad";
      var list = JSON.parse(localStorage.getItem("jrm_profiles") || "[]");
      return { id: last, p: (list || []).find(function (x) { return x && x.id === last; }) || null };
    } catch (e) { return { id: "dad", p: null }; }
  }
  function profileTier() {
    var p = lastProfile().p;
    if (!p) return "adult";
    if (p.kids || p.tier === "kids") return "kids";
    if (p.tier === "teen") return "teen";
    return "adult";
  }
  function langPref() {
    try { var v = localStorage.getItem("jr_lang_" + lastProfile().id) || "en"; return v; } catch (e) { return "en"; }
  }
  function getJSON(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function vidOk(v) { return /^[\w-]{11}$/.test(v || ""); }
  function nextSundayLabel() {
    var d = new Date();
    var add = (7 - d.getDay()) % 7;
    if (add === 0 && d.getHours() >= 12) add = 7;
    var n = new Date(d.getTime() + add * 86400000);
    return "Next service: " + n.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) + " morning";
  }
  function loadLists() {
    if (TV.loaded) return TV.loaded;
    TV.loaded = Promise.all([getJSON("tv-channels.json?b=1231d"), getJSON(API + "live-churches")]).then(function (rs) {
      var data = rs[0] || { channels: [] }, live = rs[1] || {};
      var tier = profileTier();
      TV.kids = tier === "kids" || tier === "teen";
      TV.tl = !TV.kids && langPref() === "tl";
      var liveNow = [].concat(live.featured || [], live.live || [], live.moreLive || []).filter(function (x) {
        return x && vidOk(x.id || x.v) && !x.replay && x.verified !== false;
      });
      var seenL = {};
      TV.live = liveNow.filter(function (x) { var k = x.id || x.v; if (seenL[k]) return false; seenL[k] = 1; return true; }).map(function (x) {
        return { v: x.id || x.v, t: x.title || "Live church service", a: x.author || x.church || x.name || "Live church", d: 0, live: true, desc: "Live church service streaming now." };
      });
      TV.chans = (data.channels || []).filter(function (c) {
        if (TV.kids) return c.kid;
        if (c.grp === "tl") return TV.tl;
        return true;
      }).map(function (c) {
        var items = (c.items || []).filter(function (x) { return vidOk(x.v); });
        var total = 0; items.forEach(function (x) { x.d = Math.max(20, x.d || 240); total += x.d; });
        return { n: c.n, name: c.name, grp: c.grp, kid: c.kid, items: items, total: total };
      });
      var lc = TV.chans.find(function (c) { return c.n === 1; });
      if (lc) { lc.items = TV.kids ? [] : TV.live; lc.live = true; }
    });
    return TV.loaded;
  }
  function chan(n) { return TV.chans.find(function (c) { return String(c.n) === String(n); }); }
  function chLabel(n) { return /^\d+$/.test(String(n)) ? "CH " + n : String(n).replace("T", "TL "); }
  function nowSec() { return Date.now() / 1000; }
  /* Clock-synced schedule: every viewer sees the same program at the same moment. */
  function schedAt(c, t) {
    if (!c || !c.items.length) return null;
    if (c.live) return { i: 0, item: c.items[0], start: t, end: t + SLOT, live: true };
    var off = ((t - EPOCH) % c.total + c.total) % c.total;
    var acc = 0;
    for (var i = 0; i < c.items.length; i++) {
      var d = c.items[i].d;
      if (off < acc + d) return { i: i, item: c.items[i], start: t - (off - acc), end: t - (off - acc) + d, pos: off - acc };
      acc += d;
    }
    return { i: 0, item: c.items[0], start: t, end: t + c.items[0].d, pos: 0 };
  }
  function upcoming(c, from, until) {
    var out = [], t = from, guard = 0;
    if (!c || !c.items.length) return out;
    if (c.live) { out.push({ i: 0, item: c.items[0], start: from, end: until, live: true }); return out; }
    while (t < until && guard++ < 400) {
      var s = schedAt(c, t + 0.5);
      if (!s) break;
      out.push(s);
      t = s.end;
    }
    return out;
  }
  function fmtTime(t) { return new Date(t * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  function fmtRange(s) { return s.live ? "Live now" : fmtTime(s.start) + "–" + fmtTime(s.end); }

  function ensureDom() {
    if ($("#jrTv")) return;
    var el = document.createElement("div");
    el.id = "jrTv";
    el.hidden = true;
    el.innerHTML =
      '<div class="tv-top"><button type="button" class="tv-back" data-tv="close" aria-label="Close TV">✕</button><div class="tv-brand"><b>JesusReels TV</b><span id="tvSub">CHRISTIAN TV</span></div><button type="button" class="tv-guidebtn" data-tv="guide">☰ Guide</button><span class="tv-onair" id="tvOnAir">TV</span></div>' +
      '<div class="tv-chs" id="tvChs"></div>' +
      '<div class="tv-set"><div class="tv-set-h"><span class="tv-chbadge" id="tvBadge">CH 2</span><span class="tv-chtitle" id="tvTitle">Christian Worship</span><span class="tv-dot" id="tvDot"></span></div>' +
      '<div class="tv-screen"><div id="tvPlayer"></div><div class="tv-banner" id="tvBanner" hidden></div><div class="tv-off" id="tvOff" hidden><div class="tv-off-pill">OFF AIR</div><div class="tv-off-h">Stay Tuned</div><p id="tvOffMsg"></p></div></div>' +
      '<div class="tv-set-f"><span id="tvNow"></span><button type="button" class="tv-audio" data-tv="audio" aria-label="Audio">🔊</button></div></div>' +
      '<div class="tv-ctrl">' +
        '<button type="button" class="tv-big" data-tv="prev" aria-label="Previous channel">◀ Ch</button>' +
        '<button type="button" class="tv-big tv-play" data-tv="play" aria-label="Play or pause">▶</button>' +
        '<button type="button" class="tv-big" data-tv="next" aria-label="Next channel">Ch ▶</button>' +
      '</div>' +
      '<div class="tv-guide" id="tvGuide" hidden>' +
        '<div class="tv-gpv"><div class="tv-gpv-pip" id="tvPipSlot" aria-hidden="true"></div>' +
          '<div class="tv-gpv-info" id="tvGpvInfo"></div></div>' +
        '<div class="tv-gwrap" id="tvGwrap"><div class="tv-grid" id="tvGrid" role="grid" aria-label="TV Guide"></div></div>' +
      '</div>';
    document.body.appendChild(el);
    $("#tvGwrap").addEventListener("scroll", nudgeTitles, { passive: true });
    el.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
  }
  function renderChs() {
    var box = $("#tvChs");
    var html = "", lastGrp = "";
    TV.chans.forEach(function (c) {
      if (c.grp !== lastGrp) {
        if (c.grp === "home") html += '<span class="tv-grp">🏫 Homeschool</span>';
        if (c.grp === "tl") html += '<span class="tv-grp">🇵🇭 Tagalog</span>';
        lastGrp = c.grp;
      }
      html += '<button type="button" class="tv-ch' + (String(TV.ch) === String(c.n) ? " on" : "") + '" data-tv="ch" data-ch="' + c.n + '">' + chLabel(c.n) + '<small>' + esc(c.name) + '</small></button>';
    });
    box.innerHTML = html;
    var on = box.querySelector(".tv-ch.on");
    if (on && on.scrollIntoView) try { on.scrollIntoView({ inline: "center", block: "nearest" }); } catch (e) {}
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
    try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request("screen").then(function (l) { TV.lock = l; }).catch(function () {}); } catch (e) {}
  }
  function releaseLock() { try { if (TV.lock) TV.lock.release(); } catch (e) {} TV.lock = null; }
  function banner(c) {
    var b = $("#tvBanner"); if (!b || !c) return;
    b.innerHTML = '<b>' + esc(chLabel(c.n)) + '</b><span>' + esc(c.name) + '</span>';
    b.hidden = false;
    clearTimeout(TV.bannerT);
    TV.bannerT = setTimeout(function () { b.hidden = true; }, 3500);
  }
  function paintMeta() {
    var c = chan(TV.ch);
    $("#tvBadge").textContent = chLabel(TV.ch);
    $("#tvTitle").textContent = c ? c.name : "TV";
    var it = TV.cur && TV.cur.item;
    $("#tvNow").textContent = it ? (it.t || "") + (it.a ? " · " + it.a : "") : "";
    renderChs();
  }
  function loadInto(it, start) {
    var go = function () {
      if (!TV.yt || !TV.ready) return;
      try {
        TV.yt.loadVideoById({ videoId: it.v, startSeconds: Math.max(0, Math.floor(start || 0)) });
        if (TV.muted) TV.yt.mute(); else TV.yt.unMute();
        TV.yt.playVideo();
      } catch (e) {}
    };
    if (!TV.yt) {
      if (!(window.YT && YT.Player)) { setTimeout(function () { loadInto(it, start); }, 200); return; }
      TV.pending = { it: it, start: start };
      TV.yt = new YT.Player("tvPlayer", {
        videoId: it.v, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, controls: 1, start: Math.max(0, Math.floor(start || 0)), origin: location.origin },
        events: {
          onReady: function (e) {
            TV.ready = true;
            try {
              if (TV.muted) e.target.mute();
              var p = TV.pending; TV.pending = null;
              if (p && p.it.v !== it.v) e.target.loadVideoById({ videoId: p.it.v, startSeconds: Math.floor(p.start || 0) });
              e.target.playVideo();
            } catch (er) {}
          },
          onStateChange: function (e) {
            if (e.data === 1) { TV.playing = true; TV.errs = 0; requestLock(); $(".tv-play").textContent = "❚❚"; }
            if (e.data === 2) { TV.playing = false; $(".tv-play").textContent = "▶"; }
            if (e.data === 0) nextItem();
          },
          onError: function () { TV.errs++; if (TV.errs > 6) return; nextItem(true); }
        }
      });
    } else go();
  }
  function playCurrent(seek) {
    var c = chan(TV.ch);
    if (!c) return;
    if (c.n === 1 && !c.items.length) { TV.cur = null; showOff(nextSundayLabel()); paintMeta(); return; }
    if (!c.items.length) { TV.cur = null; showOff("Stay Tuned"); paintMeta(); return; }
    var s;
    if (seek && seek.item) s = seek;
    else if (c.live) { TV.liveIdx = TV.liveIdx || 0; s = { i: TV.liveIdx % c.items.length, item: c.items[TV.liveIdx % c.items.length], live: true, start: nowSec(), end: nowSec() + SLOT }; }
    else s = schedAt(c, nowSec());
    if (TV.skip && TV.skip.ch === TV.ch && !seek) {
      /* a video failed: play the next one until its scheduled end */
      var nx = (s.i + TV.skip.n) % c.items.length;
      s = { i: nx, item: c.items[nx], start: s.start, end: s.end, pos: 0, fallback: true };
    }
    TV.cur = s;
    hideOff();
    paintMeta();
    setOnAir(!!c.live);
    loadInto(s.item, s.live ? 0 : (s.pos || 0));
    requestLock();
  }
  function nextItem(failed) {
    var c = chan(TV.ch); if (!c || !c.items.length) return;
    if (c.live) { TV.liveIdx = (TV.liveIdx || 0) + 1; playCurrent(); return; }
    if (failed) { TV.skip = { ch: TV.ch, n: ((TV.skip && TV.skip.ch === TV.ch) ? TV.skip.n : 0) + 1 }; playCurrent(); return; }
    TV.skip = null;
    playCurrent();
  }
  function tick() {
    if (!TV.open) return;
    var c = chan(TV.ch);
    if (c && !c.live && TV.cur && !TV.guide) {
      var s = schedAt(c, nowSec());
      if (s && TV.cur && s.i !== TV.cur.i && !TV.skip) { TV.cur = s; playCurrent(); }
      else if (TV.skip && TV.cur && nowSec() >= TV.cur.end) { TV.skip = null; playCurrent(); }
    }
    if (TV.guide && Math.floor(nowSec()) % 60 === 0) renderGuide();
  }
  function tune(n, opts) {
    opts = opts || {};
    if (!chan(n)) n = TV.chans.length ? TV.chans[0].n : 2;
    var changed = String(TV.ch) !== String(n);
    TV.ch = n; TV.skip = null;
    try { localStorage.setItem("jr_tv_last", String(n)); } catch (e) {}
    playCurrent(opts.seek);
    if (changed || opts.banner) banner(chan(n));
    if (TV.guide && !opts.keepGuide) closeGuide();
  }
  function stepCh(dir) {
    var cs = TV.chans;
    var i = cs.findIndex(function (c) { return String(c.n) === String(TV.ch); });
    if (i < 0) i = 0;
    tune(cs[(i + dir + cs.length) % cs.length].n);
  }

  /* ---------- Guide ---------- */
  function guideWindow() {
    var t = nowSec();
    var start = Math.floor(t / SLOT) * SLOT;
    return { start: start, end: start + 3 * SLOT, now: t };
  }
  function renderGuide() {
    var w = guideWindow();
    var gw = $("#tvGwrap").clientWidth || window.innerWidth;
    var pxMin = Math.max(4, (gw - 124 - 6) / 40);
    TV.pxMin = pxMin;
    var slotW = SLOT / 60 * pxMin;
    var g = $("#tvGrid");
    var html = '<div class="tv-grow tv-ghead"><div class="tv-gch tv-gcorner">' + fmtTime(w.now) + '</div>';
    for (var k = 0; k < 3; k++) html += '<div class="tv-gslot" style="width:' + slotW + 'px">' + fmtTime(w.start + k * SLOT) + '</div>';
    html += '</div>';
    var lastGrp = "";
    TV.chans.forEach(function (c, ci) {
      if (c.grp !== lastGrp && (c.grp === "home" || c.grp === "tl")) {
        html += '<div class="tv-gsec" data-sec="' + c.grp + '">' + (c.grp === "home" ? "🏫 Homeschool" : "🇵🇭 Tagalog") + '</div>';
      }
      lastGrp = c.grp;
      html += '<div class="tv-grow" data-ci="' + ci + '"><div class="tv-gch' + (String(c.n) === String(TV.ch) ? " on" : "") + '"><b>' + esc(chLabel(c.n)) + '</b><small>' + esc(c.name) + '</small></div><div class="tv-gprogs" style="width:' + (slotW * 3) + 'px">';
      var progs = upcoming(c, w.start, w.end);   /* Build 1231d: include programs that began before the window so every row is filled from the left edge */
      if (pxMin < 12 && progs.length && !c.live) {
        var merged = [], k = 0;
        while (k < progs.length) {
          var m = { i: progs[k].i, item: progs[k].item, start: progs[k].start, end: progs[k].end, members: [progs[k]] };
          k++;
          while (k < progs.length && (m.end - Math.max(m.start, w.start)) / 60 * pxMin < 118) { m.end = progs[k].end; m.members.push(progs[k]); k++; }
          var inNow = m.members.find(function (x) { return x.start <= w.now && w.now < x.end; });
          if (inNow) m.item = inNow.item;
          merged.push(m);
        }
        progs = merged;
      }
      if (!progs.length) html += '<div class="tv-gp" style="left:0;width:' + (slotW * 3) + 'px"><span>' + (c.n === 1 ? esc(nextSundayLabel()) : "Stay Tuned") + '</span></div>';
      progs.forEach(function (p, pi) {
        var s = Math.max(p.start, w.start), e = Math.min(p.end, w.end);
        var left = (s - w.start) / 60 * pxMin, width = Math.max(8, (e - s) / 60 * pxMin - 2);
        var on = String(c.n) === String(TV.ch) && p.start <= w.now && w.now < p.end;
        var cont = !p.live && p.start < w.start - 1;
        html += '<button type="button" class="tv-gp' + (on ? " now" : "") + (cont ? " cont" : "") + '" data-tv="gp" data-ci="' + ci + '" data-pi="' + pi + '" data-start="' + p.start + '" style="left:' + left + 'px;width:' + width + 'px">' + (cont ? '<i class="tv-cont" aria-label="Started earlier">◀</i>' : '') + '<span>' + esc(p.item.t) + '</span></button>';
      });
      html += '</div></div>';
    });
    var nowLeft = (w.now - w.start) / 60 * pxMin;
    g.style.setProperty("--nowx", nowLeft + "px");
    g.innerHTML = html;
    g.querySelectorAll(".tv-gprogs").forEach(function (p) { var l = document.createElement("i"); l.className = "tv-nowline"; l.style.left = nowLeft + "px"; p.appendChild(l); });
    if (!TV.gscrolled) {
      var wrap = $("#tvGwrap"), chEl = g.querySelector(".tv-gch");
      wrap.scrollLeft = 0;
      TV.gscrolled = true;
    }
    g.querySelectorAll(".tv-gp").forEach(function (b) { var s = b.querySelector("span"); if (s && b.clientWidth < 44) s.style.visibility = "hidden"; });
    nudgeTitles();
    if (!TV.hl) {
      var ci = TV.chans.findIndex(function (c) { return String(c.n) === String(TV.ch); });
      TV.hl = { ci: Math.max(0, ci), pi: currentPi(Math.max(0, ci)) };
    }
    highlight(TV.hl.ci, TV.hl.pi, true);
  }
  function nudgeTitles() {
    var wrap = $("#tvGwrap"), ch = $("#tvGrid .tv-gch");
    if (!wrap || !ch) return;
    var edge = ch.getBoundingClientRect().right + 4;
    wrap.querySelectorAll(".tv-gp").forEach(function (b) {
      var s = b.querySelector("span"); if (!s) return;
      s.style.transform = "";
      var r = b.getBoundingClientRect();
      if (r.left < edge && r.right > edge + 24) {
        var dx = Math.min(edge - r.left, r.right - r.left - s.getBoundingClientRect().width - 12);
        if (dx > 0) s.style.transform = "translateX(" + Math.round(dx) + "px)";
      }
    });
  }
  function guideProgs(c, w) {
    var progs = upcoming(c, w.start, w.end);   /* Build 1231d: include programs that began before the window so every row is filled from the left edge */
    var pxMin = TV.pxMin || 22;
    if (pxMin < 12 && progs.length && !c.live) {
      var merged = [], k = 0;
      while (k < progs.length) {
        var m = { i: progs[k].i, item: progs[k].item, start: progs[k].start, end: progs[k].end, members: [progs[k]] };
        k++;
        while (k < progs.length && (m.end - Math.max(m.start, w.start)) / 60 * pxMin < 118) { m.end = progs[k].end; m.members.push(progs[k]); k++; }
        var inNow = m.members.find(function (x) { return x.start <= w.now && w.now < x.end; });
        if (inNow) { m.item = inNow.item; m.cur = inNow; }
        merged.push(m);
      }
      progs = merged;
    }
    return progs;
  }
  function currentPi(ci) {
    var c = TV.chans[ci]; if (!c) return 0;
    var w = guideWindow(), ps = guideProgs(c, w);
    for (var i = 0; i < ps.length; i++) { var p = ps[i]; if (p.start <= w.now && w.now < p.end) return i; if (p.members && p.members.some(function (x) { return x.start <= w.now && w.now < x.end; })) return i; }
    return 0;
  }
  function progFor(ci, pi) {
    var c = TV.chans[ci]; if (!c) return null;
    var w = guideWindow();
    var ps = guideProgs(c, w);
    return ps[Math.min(pi, ps.length - 1)] || null;
  }
  function highlight(ci, pi, noScroll) {
    var c = TV.chans[ci]; if (!c) return;
    var p = progFor(ci, pi);
    TV.hl = { ci: ci, pi: pi };
    var g = $("#tvGrid");
    g.querySelectorAll(".tv-gp.hl").forEach(function (e) { e.classList.remove("hl"); });
    var btn = g.querySelector('.tv-gp[data-ci="' + ci + '"][data-pi="' + pi + '"]');
    if (btn) { btn.classList.add("hl"); if (!noScroll && btn.scrollIntoView) try { btn.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {} }
    var info = $("#tvGpvInfo");
    if (!p) { info.innerHTML = '<div class="tv-gpv-t">' + esc(c.name) + '</div><div class="tv-gpv-m">' + (c.n === 1 ? esc(nextSundayLabel()) : "Stay Tuned") + '</div>'; return; }
    if (p.members && p.members.length) { var mm = p.cur || p.members[0]; p = { item: mm.item, start: mm.start, end: mm.end, live: mm.live }; }
    var now = nowSec();
    var airing = p.start <= now && now < p.end;
    var it = p.item;
    info.innerHTML =
      '<div class="tv-gpv-thumb"><img src="https://i.ytimg.com/vi/' + esc(it.v) + '/mqdefault.jpg" alt="" loading="lazy"></div>' +
      '<div class="tv-gpv-txt"><div class="tv-gpv-t">' + esc(it.t) + '</div>' +
      '<div class="tv-gpv-m">' + esc(chLabel(c.n)) + ' · ' + esc(c.name) + '</div>' +
      '<div class="tv-gpv-m">' + esc(fmtRange(p)) + (it.a ? ' · ' + esc(it.a) : '') + '</div>' +
      (it.desc ? '<div class="tv-gpv-d">' + esc(it.desc) + '</div>' : '') +
      (airing ? '<button type="button" class="tv-gpv-btn" data-tv="watch" data-ch="' + c.n + '">▶ Watch now</button>'
              : '<button type="button" class="tv-gpv-btn soon" data-tv="watch" data-ch="' + c.n + '">Starts at ' + esc(fmtTime(p.start)) + ' · Watch ' + esc(chLabel(c.n)) + '</button>') +
      '</div>';
  }
  function openGuide(section) {
    ensureDom();
    TV.guide = true;
    var el = $("#jrTv");
    el.classList.add("guide-open");
    $("#tvGuide").hidden = false;
    TV.hl = null; TV.gscrolled = false;
    renderGuide();
    layoutPip();
    if (section === "homeschool") {
      var sec = $("#tvGrid .tv-gsec[data-sec=home]");
      if (sec) { var wrap = $("#tvGwrap"); wrap.scrollTop = sec.offsetTop - wrap.offsetTop; }
      var hi = TV.chans.findIndex(function (c) { return c.grp === "home"; });
      if (hi >= 0) highlight(hi, 0, true);
    }
  }
  function closeGuide() {
    TV.guide = false;
    $("#jrTv").classList.remove("guide-open");
    var g = $("#tvGuide"); if (g) g.hidden = true;
    var set = $("#jrTv .tv-set"); if (set) { set.style.cssText = ""; }
  }
  /* PiP: position the real TV set (official YouTube iframe) over the guide's preview slot. The iframe is never moved in the DOM, so playback continues. */
  function layoutPip() {
    if (!TV.guide) return;
    var slot = $("#tvPipSlot"), set = $("#jrTv .tv-set"), root = $("#jrTv");
    if (!slot || !set) return;
    var a = slot.getBoundingClientRect(), b = root.getBoundingClientRect();
    set.style.position = "absolute";
    set.style.left = (a.left - b.left) + "px";
    set.style.top = (a.top - b.top) + "px";
    set.style.width = a.width + "px";
    set.style.height = a.height + "px";
    set.style.zIndex = "5";
    set.style.margin = "0";
  }
  window.addEventListener("resize", function () { if (TV.guide) { renderGuide(); layoutPip(); } });

  function onKey(e) {
    if (!TV.open) return;
    var k = e.key;
    if (TV.guide) {
      if (!TV.hl) return;
      var ci = TV.hl.ci, pi = TV.hl.pi;
      if (k === "ArrowDown") ci = Math.min(TV.chans.length - 1, ci + 1), pi = currentPi(ci);
      else if (k === "ArrowUp") ci = Math.max(0, ci - 1), pi = currentPi(ci);
      else if (k === "ArrowRight") pi = pi + 1;
      else if (k === "ArrowLeft") pi = Math.max(0, pi - 1);
      else if (k === "Enter") { var b = $('#tvGpvInfo [data-tv="watch"]'); if (b) b.click(); return; }
      else if (k === "Escape" || k === "Backspace") { closeGuide(); return; }
      else return;
      e.preventDefault();
      var c = TV.chans[ci]; var w = guideWindow();
      var n = c ? guideProgs(c, w).length : 1;
      highlight(ci, Math.min(pi, Math.max(0, n - 1)));
      return;
    }
    if (k === "ArrowUp" || k === "ChannelUp") { e.preventDefault(); stepCh(1); }
    else if (k === "ArrowDown" || k === "ChannelDown") { e.preventDefault(); stepCh(-1); }
    else if (k === "g" || k === "G") openGuide();
    else if (k === "Escape") closeTv();
  }
  function onClick(e) {
    var b = e.target.closest("[data-tv]"); if (!b) return;
    var a = b.dataset.tv;
    if (a === "close") return closeTv();
    if (a === "guide") return TV.guide ? closeGuide() : openGuide();
    if (a === "gp") return highlight(Number(b.dataset.ci), Number(b.dataset.pi));
    if (a === "watch") { var n = b.dataset.ch; tune(/^\d+$/.test(n) ? Number(n) : n); return; }
    if (a === "ch") { var cn = b.dataset.ch; return tune(/^\d+$/.test(cn) ? Number(cn) : cn); }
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
  function openTv(opts) {
    opts = opts || {};
    ensureDom();
    TV.open = true;
    TV.loaded = null;
    $("#jrTv").hidden = false;
    document.body.classList.add("tv-open");
    loadLists().then(function () {
      var start = null;
      try { start = localStorage.getItem("jr_tv_last"); } catch (e) {}
      if (opts.channel) start = opts.channel;
      if (!start || !chan(/^\d+$/.test(start) ? Number(start) : start)) start = TV.chans.length ? (chan(2) ? 2 : TV.chans[0].n) : 2;
      if (/^\d+$/.test(String(start))) start = Number(start);
      TV.ch = start;
      renderChs();
      tune(start, { banner: true, keepGuide: true });
      if (opts.guide) openGuide(opts.guide === true ? "" : opts.guide);
      clearInterval(TV.tick);
      TV.tick = setInterval(tick, 5000);
    });
  }
  function closeTv() {
    TV.open = false;
    closeGuide();
    clearInterval(TV.tick);
    var el = $("#jrTv"); if (el) el.hidden = true;
    document.body.classList.remove("tv-open");
    releaseLock();
    try { if (TV.yt && TV.ready) TV.yt.pauseVideo(); } catch (e) {}
    try {
      var u = new URL(location.href);
      if (u.searchParams.get("tv") === "1") { u.searchParams.delete("tv"); u.searchParams.delete("guide"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () {
    if (!TV.open) return;
    if (document.hidden) { try { if (TV.yt && TV.ready) TV.yt.pauseVideo(); } catch (e) {} releaseLock(); }
    else { requestLock(); if (!TV.guide) playCurrent(); }
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-open-tv]");
    if (!b) return;
    e.preventDefault();
    var sheet = document.querySelector("#jrMoreSheet"); if (sheet) sheet.remove();
    var g = b.getAttribute("data-open-tv");
    openTv(g === "homeschool" ? { guide: "homeschool" } : (g === "guide" ? { guide: true } : {}));
  });
  window.JRTV = { open: openTv, close: closeTv, guide: openGuide };
  function boot() {
    try {
      var q = new URLSearchParams(location.search);
      if (q.get("tv") === "1") openTv({ guide: q.get("guide") || false });
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
