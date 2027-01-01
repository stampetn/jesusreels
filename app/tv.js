/* JesusReels TV — Build 1231e. 30 English channels + Homeschool block + opt-in Tagalog, clock-synced schedule, cable-style Guide with preview. Official YouTube iframe only, no masks. */
(function () {
  var API = (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/";
  function resolveChSlug(s) {
    if (!s) return s;
    var k = String(s).trim().toLowerCase();
    if (k === "filipino-kids" || k === "ph-kids") return "64";
    if (k === "filipino-faith-2" || k === "faith-2" || k === "ph-faith-2") return "60";
    if (k === "filipino-worship" || k === "ph-worship") return "66";
    if (/^(filipino|filipino-faith-1|tagalog|ph)$/.test(k)) return "65";
    return s;
  }
  var INIT_DEEP_CH = null;
  var TV_DEEP_HOLD = false;   /* Build 0102j: deep-linked channel keeps winning over jr_tv_last until the viewer picks a channel */
  try {
    var _iq = new URLSearchParams(location.search);
    var _qlang = (_iq.get("lang") || "").trim().toLowerCase();
    if (_qlang === "fil" || _qlang === "tl" || _qlang === "filipino") {
      var _pid = "dad";
      try { var _lp = localStorage.getItem("jrm_last"); if (_lp) { try { _lp = JSON.parse(_lp); } catch (e0) {} if (typeof _lp === "string" && _lp) _pid = _lp; } } catch (e1) {}
      try { localStorage.setItem("jr_lang_" + _pid, "tl"); localStorage.setItem("jr_lang_" + _pid + "_asked", "true"); } catch (e2) {}
      INIT_DEEP_CH = "65";
    }
    /* Build 0102j: also honor ?ch=N once the address bar shows #tv (tv=1 is stripped after the link opens, so a copied or reloaded address lost the channel). */
    if (_iq.get("ch") && (_iq.get("tv") === "1" || INIT_DEEP_CH || (location.hash || "").toLowerCase() === "#tv")) {
      INIT_DEEP_CH = resolveChSlug(_iq.get("ch"));
    }
    TV_DEEP_HOLD = !!INIT_DEEP_CH;
  } catch (eIq) {}
  var _savedMute = false;
  try { _savedMute = localStorage.getItem("jr_tv_muted") === "1"; } catch (eSm) {}
  var TV = { open: false, ch: 2, idx: 0, playing: false, muted: _savedMute, userMuted: _savedMute, soundUnlocked: false, yt: null, ready: false, lock: null, chans: [], live: [], kids: false, tl: false, guide: false, loaded: null, cur: null, hl: null, bannerT: null, tick: null, wantStart: 0, errs: 0 };
  var EPOCH = Date.UTC(2026, 0, 1) / 1000;
  var SLOT = 1800;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lastProfile() {
    try {
      var last = localStorage.getItem("jrm_last") || "dad";
      try { var pj = JSON.parse(last); if (typeof pj === "string") last = pj; } catch (eJ) {}   /* Build 1231e: jrm_last is stored as JSON */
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
  function fetchWithTimeout(u, ms) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} }, ms || 8000);
    return fetch(u, ctl ? { signal: ctl.signal } : undefined).then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; }).catch(function () { clearTimeout(to); return null; });
  }
  function buildChansFromData(data, live, hiddenMap) {
    var tier = profileTier();
    TV.kids = tier === "kids" || tier === "teen";
    TV.tl = !TV.kids && /^(tl|fil)$/i.test(langPref());
    var liveNow = [].concat((live && live.featured) || [], (live && live.live) || [], (live && live.moreLive) || []).filter(function (x) {
      return x && vidOk(x.id || x.v) && !x.replay && x.verified !== false;
    });
    var seenL = {};
    TV.live = liveNow.filter(function (x) { var k = x.id || x.v; if (seenL[k]) return false; seenL[k] = 1; return true; }).map(function (x) {
      return { v: x.id || x.v, t: x.title || "Live church service", a: x.author || x.church || x.name || "Live church", d: 0, live: true, desc: "Live church service streaming now." };
    });
    TV.chans = (data.channels || []).filter(function (c) {
      if (TV.kids) return c.kid;
      return true;
    }).map(function (c) {
      var items = (c.items || []).filter(function (x) { return vidOk(x.v) && !(hiddenMap && hiddenMap[x.v]); }).map(function (x) {
        if (x && !x.live && x.t) {
          var ct = String(x.t).replace(/\s*([\-–—|·:]\s*live\b|\(\s*live\s*\)|\[\s*live\s*\])\s*$/i, "").trim();
          if (ct && ct !== x.t) return Object.assign({}, x, { t: ct });
        }
        return x;
      });
      var total = 0; items.forEach(function (x) { x.d = Math.max(20, x.d || 240); total += x.d; });
      return { n: c.n, name: c.name, grp: c.grp, kid: c.kid, items: items, total: total, role: c.role, seasonal: c.seasonal };
    });
    TV.replays = ((live && live.replays) || []).filter(function (x) { return x && vidOk(x.id || x.v) && x.verified !== false; }).map(function (x) {
      var church = x.author || x.church || x.name || "Church";
      return { v: x.id || x.v, t: "Last Sunday · " + church, a: church, d: Math.max(1200, x.durationSec || 3600), replay: true, desc: x.title || "" };
    });
    var lc = TV.chans.find(function (c) { return c.role === "live"; });
    if (lc) {
      if (TV.live.length) { lc.items = TV.live; lc.live = true; lc.replayMode = false; }
      else { lc.items = TV.replays; lc.live = false; lc.replayMode = true; }
      if (!lc.items.length) {
        var pr = TV.chans.find(function (c) { return c.role === "prime"; });
        if (pr && pr.items.length) { lc.items = pr.items.map(function (x) { return Object.assign({}, x, { t: "Replay · " + x.t, replay: true }); }); lc.live = false; lc.replayMode = true; }
      }
    }
    var mon = new Date().getMonth() + 1, day = new Date().getDate();
    var xmas = (mon === 12) || (mon === 1 && day <= 6);
    if (!xmas) TV.chans = TV.chans.filter(function (c) { return c.seasonal !== "christmas" || (c.items && c.items.length > 40); });
    TV.chans = TV.chans.filter(function (c) { return c.role === "live" || c.items.length; });
    TV.lib = (data.channels || []).filter(function (c) { return TV.kids ? c.kid : true; }).map(function (c) {
      var items = (c.items || []).filter(function (x) { return vidOk(x.v) && !(hiddenMap && hiddenMap[x.v]); }).map(function (x) {
        if (x && !x.live && x.t) {
          var ct = String(x.t).replace(/\s*([\-–—|·:]\s*live\b|\(\s*live\s*\)|\[\s*live\s*\])\s*$/i, "").trim();
          if (ct && ct !== x.t) return Object.assign({}, x, { t: ct });
        }
        return x;
      });
      var total = 0; items.forEach(function (x) { x.d = Math.max(20, x.d || 240); total += x.d; });
      return { n: c.n, name: c.name, grp: c.grp, kid: c.kid, items: items, total: total, role: c.role, seasonal: c.seasonal };
    }).filter(function (c) { return c.items.length || c.role === "live"; });
    TV.defNums = TV.chans.map(function (c) { return String(c.n); });
    applyLineup();
  }
  function loadLists() {
    if (TV.loaded) return TV.loaded;
    TV._rawLive = TV._rawLive || {};
    TV._hiddenMap = TV._hiddenMap || {};
    TV.loaded = (async function () {
      /* Build 0102c: single deterministic schedule source (tv-channels.json directly — no lite->full swap after 4.5s!). */
      window.__JR_TV_LITE_P = null;
      var data = await fetchWithTimeout("tv-channels.json?b=0102h", 12000);
      if (!data || !Array.isArray(data.channels) || !data.channels.length) {
        TV.loaded = null;
        if (TV.open) showOff("Could not load TV channels. Check your connection and try again.", "retry-load");
        return;
      }
      TV._rawData = data;
      TV.lite = true;
      buildChansFromData(data, TV._rawLive, TV._hiddenMap);

      /* Background hydration: live churches + doctrine hidden + full schedule (never blocks first paint or interrupts active video) */
      fetchWithTimeout(API + "live-churches", 8000).then(function (live) {
        if (!live) return;
        TV._rawLive = live;
        if (TV._rawData) {
          var keep = TV.ch;
          buildChansFromData(TV._rawData, TV._rawLive, TV._hiddenMap);
          TV.ch = keep;
          if (TV.open) { renderChs(); if (TV.guide) renderGuide(); }
        }
      }).catch(function () {});

      fetchWithTimeout(API + "doctrine/hidden", 8000).then(function (dh) {
        if (!dh || !dh.ok || !Array.isArray(dh.v)) return;
        var hv = {}; dh.v.forEach(function (x) { hv[x] = 1; });
        TV._hiddenMap = hv;
        if (TV._rawData) {
          var keep = TV.ch;
          buildChansFromData(TV._rawData, TV._rawLive, TV._hiddenMap);
          TV.ch = keep;
          if (TV.open) { renderChs(); if (TV.guide) renderGuide(); }
        }
      }).catch(function () {});

    })();
    return TV.loaded;
  }
  function chan(n) { return TV.chans.find(function (c) { return String(c.n) === String(n); }); }

  /* Build 1231f: clean short show titles for Guide cells. Full titles stay in the preview and banner. */
  function shortTitle(it) {
    var t = String((it && it.t) || "");
    t = t.replace(/\s*[|\-–]\s*feat\.?\s.*$/i, "");
    t = t.replace(/\s*[|\-–]\s*Live From.*$/i, "");
    t = t.replace(/\s*[\(\[][^\)\]]*(live from|feat\.?\s)[^\)\]]*[\)\]]/ig, "");
    t = t.replace(/\s*[\(\[]\s*(official\s*(music\s*)?(video|audio|lyric[s]?\s*video)?|lyric[s]?(\s*video)?|visuali[sz]er|audio|hd|4k|official)\s*[\)\]]/ig, "");
    t = t.replace(/\s*[\(\[][^\)\]]*(official|lyric|visuali[sz]er)[^\)\]]*[\)\]]/ig, "");
    t = t.replace(/\s*\|\s*(official|live)[^|]*$/ig, "");
    t = t.replace(/#\w+/g, "");
    t = t.replace(/\s{2,}/g, " ").replace(/\s*[|\-–]\s*$/, "").trim();
    if (!t) t = String((it && it.t) || "");
    var a = String((it && it.a) || "").replace(/\s*-\s*(Topic|Official.*)$/i, "").trim();
    if (a && t.toLowerCase().indexOf(a.toLowerCase()) < 0) t += " · " + a;
    return t;
  }
  var GRP_LABEL = { flag: "⭐ Featured", live: "⭐ Featured", bible: "📖 Bible & Teaching", music: "🎵 Music", life: "🏡 Life & Family", kids: "🧒 Kids", home: "🏫 Homeschool", tl: "🇵🇭 Filipino" };
  function chIcon(c) {
    if (/future dance/i.test((c && c.name) || "")) return "🎧";
    var n = String(c.name).toLowerCase();
    if (c.role === "live") return "⛪";
    if (c.role === "prime") return "⭐";
    if (/worship|hymn|acoustic/.test(n)) return "🙌";
    if (/movie/.test(n)) return "🎬";
    if (/testimon/.test(n)) return "💬";
    if (/healing/.test(n)) return "💗";
    if (/deliverance/.test(n)) return "🕊️";
    if (/sermon|mensahe/.test(n)) return "🎤";
    if (/prayer/.test(n)) return "🙏";
    if (/podcast/.test(n)) return "🎙️";
    if (/bible stor|cartoon/.test(n)) return "📜";
    if (/teaching|devotional|questions/.test(n)) return "📖";
    if (/audio bible/.test(n)) return "🎧";
    if (/saint/.test(n)) return "🛡️";
    if (/rock|hip-hop|dance|country|contemporary/.test(n)) return "🎵";
    if (/marriage/.test(n)) return "💍";
    if (/recovery/.test(n)) return "🌅";
    if (/mission/.test(n)) return "🤝";
    if (/youth/.test(n)) return "🔥";
    if (/comedy/.test(n)) return "😊";
    if (/christmas/.test(n)) return "🎄";
    if (/street/.test(n)) return "📣";
    if (/little/.test(n)) return "🧸";
    if (/kids/.test(n)) return "🧒";
    if (c.grp === "tl" || /filipino|tagalog/.test(n)) return /^🇵🇭/.test(c.name || "") ? "" : "🇵🇭";
    if (c.grp === "home") return "🏫";
    return "📺";
  }
  function chLabel(n) {
    var c = (TV.chans || []).find(function (x) { return String(x.n) === String(n); });
    if (c && c.num) return "CH " + c.num;
    return /^\d+$/.test(String(n)) ? "CH " + n : String(n).replace("T", "TL ");
  }
  /* Build 1231i: owner-approved lineup order. Channel ids/roles stay the same; only the displayed number (position) changes. */
  var ORDER_TOP = ["JesusReels Prime", "Christian Worship", "Testimonies", "Christian Movies", "Sermons", "Healing", "Deliverance", "Prayer", "Live Church", "Bible Stories"];
  var ORDER_BLOCKS = [
    ["bible", ["Bible Teaching", "Audio Bible", "Daily Devotionals", "Revival", "Miracles", "In the Beginning", "Christian Podcasts", "Heroes of Faith", "Street Preaching & Evangelism", "Sign Language (ASL)"]],
    ["music", ["Contemporary Christian", "Hymns & Gospel", "Acoustic & Calm", "Christian Rock", "Christian Hard Rock", "Christian Hip-Hop", "Future Dance"]],
    ["life", ["Family Movies", "Marriage & Family", "Recovery & Hope", "Missions & Helping People", "Youth", "Clean Christian Comedy", "Christmas & Holidays"]],
    ["kids", ["Kids", "Kids Cartoons", "Little Ones", "Kids Worship & Songs"]],
    ["home", ["Homeschool"]],
    ["tl", ["🇵🇭 Filipino Faith 1", "🇵🇭 Filipino Faith 2", "🇵🇭 Filipino Worship", "🇵🇭 Filipino Kids", "Filipino Faith 1", "Filipino Faith", "Filipino", "Tagalog"]]
  ];
  function nameRank(c) {
    var nm = String(c.name || "");
    var t = ORDER_TOP.indexOf(nm); if (t >= 0) return [0, t];
    for (var b = 0; b < ORDER_BLOCKS.length; b++) {
      var arr = ORDER_BLOCKS[b][1];
      for (var i = 0; i < arr.length; i++) if (nm === arr[i] || (arr[i] === "Christian Music Mix" && nm.indexOf("Christian Music Mix") === 0) || (arr[i] === "Homeschool · Kids Bible School" && nm.indexOf("Kids Bible School") >= 0)) return [b + 1, i];
    }
    return [ORDER_BLOCKS.length + 1, 0];
  }
  function blockOf(c) {
    var r = nameRank(c);
    if (r[0] === 0) return c.role === "live" ? "live" : "flag";
    return ORDER_BLOCKS[r[0] - 1] ? ORDER_BLOCKS[r[0] - 1][0] : c.grp;
  }
  function orderLineup() {
    var list = (TV.chans || []).slice();
    var idx = {}; list.forEach(function (c, i) { idx[String(c.n)] = i; });
    list.sort(function (a, b) { var ra = nameRank(a), rb = nameRank(b); return ra[0] - rb[0] || ra[1] - rb[1] || idx[String(a.n)] - idx[String(b.n)]; });
    var L = TV.lineup || { fav: [] };
    var fav = list.filter(function (c) { return (L.fav || []).indexOf(String(c.n)) >= 0; });
    list = fav.concat(list.filter(function (c) { return fav.indexOf(c) < 0; }));
    var liveNow = !!(TV.live && TV.live.length);
    var li = list.findIndex(function (c) { return c.role === "live"; });
    if (liveNow && li > 1 && fav.indexOf(list[li]) < 0) { var lc = list.splice(li, 1)[0]; list.splice(Math.min(1, list.length), 0, lc); }
    if (TV.tl) {
      var tlChs = list.filter(function (c) { return c.grp === "tl" && fav.indexOf(c) < 0; });
      if (tlChs.length) {
        list = list.filter(function (c) { return tlChs.indexOf(c) < 0; });
        var ins = Math.min(1, list.length);
        list = list.slice(0, ins).concat(tlChs, list.slice(ins));
      }
    }
    list.forEach(function (c, i) { c.num = i + 1; if (c.grp !== "tl" && c.grp !== "home" || true) { var bg = blockOf(c); if (c.grp !== "tl") c.grp = bg; } });
    TV.chans = list;
  }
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
    /* Build 1231x: idempotent DOM — guarantee at most one #jrTv, one #tvGuide, zero stale posters */
    var existing = document.querySelectorAll("#jrTv");
    if (existing.length > 1) { for (var ei = 1; ei < existing.length; ei++) existing[ei].remove(); }
    var gds = document.querySelectorAll("#tvGuide");
    if (gds.length > 1) { for (var gi = 1; gi < gds.length; gi++) gds[gi].remove(); }
    document.querySelectorAll("#tvPipPoster, #tvPipTap").forEach(function (n) { n.remove(); });
    if ($("#jrTv")) return;
    var el = document.createElement("div");
    el.id = "jrTv";
    el.hidden = true;
    el.innerHTML =
      '<div class="tv-top"><button type="button" class="tv-back" data-tv="close" aria-label="Close TV">✕</button><button type="button" class="tv-lubtn" data-tv="lineup" aria-label="Edit channel lineup">✎ Lineup</button><div class="tv-brand"><img class="tv-brand-logo" src="icons/heart-play.png" alt="JesusReels TV"><b>JesusReels TV</b><span id="tvSub">CHRISTIAN TV</span></div><button type="button" class="tv-guidebtn" data-tv="guide" aria-label="Guide"><span aria-hidden="true">☰</span> Guide</button><span class="tv-onair" id="tvOnAir">TV</span></div>' +
      '<div class="tv-chs" id="tvChs"></div>' +
      '<div class="tv-set"><div class="tv-set-h"><span class="tv-chbadge" id="tvBadge">CH 2</span><span class="tv-chtitle" id="tvTitle">Christian Worship</span><span class="tv-dot" id="tvDot"></span></div>' +
      '<div class="tv-banner" id="tvBanner" hidden></div><div class="tv-screen"><div id="tvPlayer"></div><div class="tv-off" id="tvOff" hidden><div class="tv-off-pill">TV</div><div class="tv-off-h" id="tvOffH">Stay Tuned</div><p id="tvOffMsg"></p><button type="button" class="tv-off-btn" id="tvOffBtn" data-tv="tap-play" hidden>▶ Tap to play</button></div></div>' +
      '<div class="tv-set-f"><span id="tvNow"></span><button type="button" class="tv-alllive" data-tv="alllive" hidden>⛪ All live churches</button><button type="button" class="tv-cc" data-tv="cc" id="tvCcBtn" aria-label="Captions">CC</button><button type="button" class="tv-audio" data-tv="audio" aria-label="Audio">🔊</button></div></div>' +
      '<div class="tv-ctrl">' +
        '<button type="button" class="tv-big" data-tv="prev" aria-label="Previous channel">◀ Ch</button>' +
        '<button type="button" class="tv-big tv-play" data-tv="play" aria-label="Play or pause">▶</button>' +
        '<button type="button" class="tv-big" data-tv="next" aria-label="Next channel">Ch ▶</button>' +
      '</div>' +
      '<div class="tv-lineup" id="tvLineup" role="dialog" aria-modal="true" aria-label="Edit Lineup" hidden></div>' +
      '<div class="tv-sting" id="tvSting" hidden aria-hidden="true"><div class="tv-sting-in"><b>JesusReels</b><span>TV</span></div></div>' +
      '<div class="tv-guide" id="tvGuide" hidden>' +
        '<div class="tv-gpv"><div class="tv-gpv-pip" id="tvPipSlot" aria-hidden="true"></div>' +
          '<div class="tv-gpv-info" id="tvGpvInfo" data-tv="pip" role="button" tabindex="0" aria-label="Watch this channel full screen" style="cursor:pointer"></div>' +
          '<div class="tv-gpv-bar" id="tvGpvBar"><span id="tvGpvWatchSlot"></span><button type="button" class="tv-sndchip" id="tvSndChip" data-tv="snd" hidden>🔇 Tap for Sound</button></div></div>' +
        '<div class="tv-gwrap" id="tvGwrap"><div class="tv-grid" id="tvGrid" role="grid" aria-label="TV Guide"></div></div>' +
      '</div>';
    (document.getElementById("app") || document.body).appendChild(el);   /* Build 1231e: inside #app so the profile picker and bottom bar stack correctly */
    $("#tvGwrap").addEventListener("scroll", nudgeTitles, { passive: true });
    el.addEventListener("click", onClick);
    el.addEventListener("dblclick", function (e) { if (e.target && e.target.id === "tvTapLayer") { e.preventDefault(); e.stopPropagation(); } });
    el.addEventListener("contextmenu", function (e) { if (e.target && e.target.id === "tvTapLayer") { e.preventDefault(); } });
    /* Build 1231e: Guide taps on pointerup with a small move threshold, so touch scrolling never swallows a tap. */
    var gt = null;
    var gwrap = $("#tvGwrap");
    gwrap.addEventListener("pointerdown", function (e) { gt = { x: e.clientX, y: e.clientY, moved: false }; }, true);
    gwrap.addEventListener("pointermove", function (e) { if (gt && (Math.abs(e.clientX - gt.x) > 10 || Math.abs(e.clientY - gt.y) > 10)) gt.moved = true; }, true);
    gwrap.addEventListener("pointercancel", function () { gt = null; }, true);
    gwrap.addEventListener("pointerup", function (e) {
      var t = gt; gt = null;
      if (!TV.guide || (t && t.moved)) return;
      guideTap(e.target);
    }, true);
    gwrap.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest(".tv-gch[data-ci]")) { e.preventDefault(); guideTap(e.target); } });
    document.addEventListener("keydown", onKey);
  }
  /* ---------- Build 1231g: Edit Lineup (per profile) ---------- */
  function luKey() { return "jr_tv_lineup_" + lastProfile().id; }
  function luGet() { try { var o = JSON.parse(localStorage.getItem(luKey()) || "null"); if (o && typeof o === "object") return { hidden: o.hidden || [], added: o.added || [], fav: o.fav || [] }; } catch (e) {} return { hidden: [], added: [], fav: [] }; }
  function luSet(o) { try { localStorage.setItem(luKey(), JSON.stringify(o)); } catch (e) {} }
  function applyLineup() {
    var L = luGet(), lib = TV.lib || [], byN = {};
    lib.forEach(function (c) { byN[String(c.n)] = c; });
    var nums = (TV.defNums || []).slice();
    L.added.forEach(function (n) { if (byN[String(n)] && nums.indexOf(String(n)) < 0) nums.push(String(n)); });
    var list = nums.map(function (n) { return byN[n]; }).filter(Boolean);
    list = list.filter(function (c) { return L.hidden.indexOf(String(c.n)) < 0; });
    if (!list.length) list = lib.filter(function (c) { return (TV.defNums || []).indexOf(String(c.n)) >= 0; }).slice(0, 1);
    var fav = list.filter(function (c) { return L.fav.indexOf(String(c.n)) >= 0; });
    TV.chans = fav.concat(list.filter(function (c) { return L.fav.indexOf(String(c.n)) < 0; }));
    TV.lineup = L;
    orderLineup();
  }
  function openLineup() {
    var box = $("#tvLineup"); if (!box) return;
    var L = luGet(), lib = TV.lib || [], inList = {};
    TV.chans.forEach(function (c) { inList[String(c.n)] = 1; });
    var html = '<div class="tv-lu-h"><b>Edit Lineup</b><button type="button" class="tv-lu-x" data-lu="close" aria-label="Close Edit Lineup">✕</button></div>';
    html += '<p class="tv-lu-p">Your channels. ★ favorites stay at the top. Saved for this profile.</p><div class="tv-lu-list">';
    TV.chans.forEach(function (c) {
      var n = String(c.n), fv = L.fav.indexOf(n) >= 0;
      html += '<div class="tv-lu-row"><span>' + chLabel(c.n) + ' ' + esc(c.name) + '</span><button type="button" data-lu="fav" data-n="' + n + '" aria-pressed="' + fv + '" aria-label="' + (fv ? "Unpin " : "Pin ") + esc(c.name) + ' as favorite">' + (fv ? "★" : "☆") + '</button><button type="button" data-lu="hide" data-n="' + n + '" aria-label="Hide ' + esc(c.name) + '">Hide</button></div>';
    });
    var addable = lib.filter(function (c) { return !inList[String(c.n)]; });
    if (addable.length) {
      html += '<div class="tv-lu-sub">Add from our library</div>';
      addable.forEach(function (c) { var n = String(c.n); html += '<div class="tv-lu-row"><span>' + chLabel(c.n) + ' ' + esc(c.name) + '</span><button type="button" data-lu="add" data-n="' + n + '" aria-label="Add ' + esc(c.name) + '">Add</button></div>'; });
    }
    html += '</div><button type="button" class="tv-lu-reset" data-lu="reset">Reset lineup</button>';
    box.innerHTML = html; box.hidden = false;
    var x = box.querySelector(".tv-lu-x"); if (x) x.focus();
  }
  function luClick(e) {
    var b = e.target.closest("[data-lu]"); if (!b) return;
    var a = b.dataset.lu, n = String(b.dataset.n || ""), L = luGet();
    if (a === "close") { $("#tvLineup").hidden = true; return; }
    if (a === "hide") { if (L.hidden.indexOf(n) < 0) L.hidden.push(n); L.fav = L.fav.filter(function (x) { return x !== n; }); L.added = L.added.filter(function (x) { return x !== n; }); }
    else if (a === "add") { L.hidden = L.hidden.filter(function (x) { return x !== n; }); if (L.added.indexOf(n) < 0 && (TV.defNums || []).indexOf(n) < 0) L.added.push(n); }
    else if (a === "fav") { if (L.fav.indexOf(n) >= 0) L.fav = L.fav.filter(function (x) { return x !== n; }); else L.fav.push(n); }
    else if (a === "reset") L = { hidden: [], added: [], fav: [] };
    luSet(L); applyLineup();
    if (!chan(TV.ch) && TV.chans.length) tune(TV.chans[0].n);
    renderChs(); openLineup();
  }

  function renderChs() {
    var box = $("#tvChs");
    var html = "", lastGrp = "";
    TV.chans.forEach(function (c) {
      if (c.grp !== lastGrp) {
        if (c.grp === "home") html += '<span class="tv-grp">🏫 Homeschool</span>';
        if (c.grp === "tl" && !TV.tl) html += '<span class="tv-grp">🇵🇭 Filipino</span>';
        lastGrp = c.grp;
      }
      html += '<button type="button" class="tv-ch' + (String(TV.ch) === String(c.n) ? " on" : "") + '" data-tv="ch" data-ch="' + c.n + '" aria-label="Channel ' + esc(String(c.n)) + ' ' + esc(c.name) + '">' + ((TV.lineup && TV.lineup.fav.indexOf(String(c.n)) >= 0) ? "★ " : "") + chLabel(c.n) + '<small>' + esc(c.name) + '</small></button>';
    });
    if (TV.tl) html = '<button type="button" class="tv-en-pill" data-tv="switch-en" aria-label="Switch to English">🌐 Switch to English</button>' + html;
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
    var al = $(".tv-alllive"); if (al) al.hidden = !((chan(TV.ch) || {}).role === "live" && !TV.kids);
    $("#tvTitle").textContent = c ? c.name : "TV";
    var it = TV.cur && TV.cur.item;
    $("#tvNow").textContent = it ? (it.t || "") + (it.a ? " · " + it.a : "") : "";
    renderChs();
  }
  function clearWatchdog() {
    clearTimeout(TV.wdNudge); clearTimeout(TV.wdSample); clearTimeout(TV.wdFail);
    TV.wdNudge = TV.wdSample = TV.wdFail = null;
  }
  function armWatchdog(it, start) {
    clearWatchdog();
    if (!TV.open || TV.guide || TV.userPaused) return;
    var vid = it && it.v;
    var tSample = null;
    /* At 2.5s: if not PLAYING yet, nudge playback (fix cold-seek deadlock or unmuted autoplay block) */
    TV.wdNudge = setTimeout(function () {
      if (!TV.open || TV.guide || TV.userPaused || !TV.yt || !TV.ready) return;
      var st = -99; try { st = TV.yt.getPlayerState(); } catch (e) {}
      if (st === 1 || st === 3) return;
      try {
        if ((start || 0) > 15 && (st === -1 || st === 5 || st === -99)) {
          TV.yt.mute();
          if (TV.userMuted || !TV.soundUnlocked) { TV.muted = true; syncSoundIcon(); placeSoundBtn(); }
          applyCc(wantCc(TV.cur));
          TV.yt.loadVideoById({ videoId: vid, startSeconds: 0 });
          TV.yt.playVideo();
        } else if (st === -1 || st === 5 || st === -99) {
          TV.yt.mute();
          if (TV.userMuted || !TV.soundUnlocked) { TV.muted = true; syncSoundIcon(); placeSoundBtn(); }
          TV.yt.playVideo();
        } else if (st === 2 && !TV.userPaused) {
          if (!TV.userMuted && TV.soundUnlocked) { TV.yt.unMute(); if (TV.yt.setVolume) TV.yt.setVolume(100); }
          TV.yt.playVideo();
        }
      } catch (e) {}
    }, 2500);
    /* At 4.2s: sample currentTime */
    TV.wdSample = setTimeout(function () {
      if (!TV.open || TV.guide || TV.userPaused || !TV.yt || !TV.ready) return;
      try { tSample = TV.yt.getCurrentTime(); } catch (e) { tSample = null; }
    }, 4200);
    /* At 6.0s: verify state === 1 AND currentTime advancing; otherwise skip or show Tap-to-play fallback */
    TV.wdFail = setTimeout(function () {
      if (!TV.open || TV.guide || TV.userPaused) return;
      var st = -99, tNow = null;
      try { if (TV.yt && TV.ready) { st = TV.yt.getPlayerState(); tNow = TV.yt.getCurrentTime(); } } catch (e) {}
      var advancing = (st === 1) && (tSample === null || tNow === null || tNow > tSample + 0.1 || tNow > 0.5);
      if (advancing) return;
      TV.errs = (TV.errs || 0) + 1;
      if (TV.errs <= 4) { nextItem(true); }
      else { showOff("This video didn't start automatically. Tap below to play.", "tap-play"); }
    }, 6000);
  }
  function loadInto(it, start) {
    TV.curItem = it || null;
    try { document.dispatchEvent(new CustomEvent("jr-tv-item", { detail: it || null })); } catch (e) {}
    if (!TV.open) return;   /* Build 1231e: never start TV audio after TV closed */
    clearWatchdog();
    TV.playing = false;
    TV.userPaused = false;
    var fastFlip = false; try { fastFlip = localStorage.getItem("jr_tvfs") === "1"; } catch (eFf) {}
    var directStart = (!it.live && start && start > 5) ? Math.floor(start) : 0;
    TV.wantSeek = fastFlip ? 0 : directStart;
    if (fastFlip) {
      try {
        var chObj = chan(TV.ch);
        document.dispatchEvent(new CustomEvent("jr-tv-flip", { detail: { v: it.v, t: it.t || "", ch: chLabel(TV.ch), name: (chObj && chObj.name) || "", start: directStart, ts: performance.now() } }));
      } catch (eEv) {}
    }
    var pb0 = $(".tv-play"); if (pb0) pb0.textContent = "▶";
    var go = function () {
      if (!TV.open) return;
      if (!TV.yt || !TV.ready) { TV.pending = { it: it, start: start }; return; }
      try {
        TV.yt.loadVideoById({ videoId: it.v, startSeconds: fastFlip ? directStart : 0 });
        {
          if (TV.muted) TV.yt.mute(); else { TV.yt.unMute(); if (TV.yt.setVolume) TV.yt.setVolume(100); }
          TV.yt.playVideo();
          armWatchdog(it, start);
        }
        syncSoundIcon();
      } catch (e) {}
    };
    /* Build 1231i: one TV player only. Remove any stray TV iframe that is not the current player's iframe. */
    try { var keepF = null; try { keepF = TV.yt && TV.yt.getIframe && TV.yt.getIframe(); } catch (eK) {}
      document.querySelectorAll("#jrTv .tv-screen iframe").forEach(function (fr) { if (fr !== keepF && (TV.yt || !fr.id)) { if (TV.yt && keepF) fr.remove(); } });
      if (!TV.yt) { var stray = document.querySelectorAll("#jrTv .tv-screen iframe"); if (stray.length) stray.forEach(function (fr) { fr.remove(); }); if (stray.length && !$("#tvPlayer")) { var dd = document.createElement("div"); dd.id = "tvPlayer"; var off0 = $("#tvOff"); var scr0 = $("#jrTv .tv-screen"); if (off0) scr0.insertBefore(dd, off0); else scr0.appendChild(dd); } }
    } catch (eS) {}
    if (!TV.yt) {
      if (!(window.YT && YT.Player)) { setTimeout(function () { loadInto(it, start); }, 200); return; }
      TV.pending = { it: it, start: start };
      TV.gen = (TV.gen || 0) + 1;
      var gen = TV.gen;
      /* Always pass mute: 1 in playerVars so mobile Chrome / iOS / WebView allow instant autoplay; onReady/onStateChange unmutes if !TV.muted */
      TV.yt = new YT.Player("tvPlayer", {
        videoId: it.v, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
        playerVars: { mute: 1, enablejsapi: 1, cc_load_policy: (tvCcPref() === "off" ? 0 : 1), cc_lang_pref: "en", autoplay: 1, playsinline: 1, rel: 0, iv_load_policy: 3, modestbranding: 1, controls: 1, start: 0, origin: location.origin },
        events: {
          onReady: function (e) {
            if (!TV.open || gen !== TV.gen) { try { e.target.pauseVideo(); } catch (x) {} return; }
            TV.ready = true;
            try {
              var p = TV.pending; TV.pending = null;
              var curIt = (p && p.it) ? p.it : it;
              var curStart = (p && p.it) ? p.start : start;
              if (p && p.it.v !== it.v) e.target.loadVideoById({ videoId: curIt.v, startSeconds: 0 });
              {
                if (TV.userMuted || TV.muted) e.target.mute(); else { e.target.unMute(); if (e.target.setVolume) e.target.setVolume(100); applySound(e.target, true); }
                e.target.playVideo();
                armWatchdog(curIt, curStart);
              }
              syncSoundIcon(e.target);
            } catch (er) {}
          },
          onStateChange: function (e) {
            try { if (localStorage.getItem("jr_tvfs") === "1") document.dispatchEvent(new CustomEvent("jr-tv-state", { detail: { state: e.data, ts: performance.now() } })); } catch (eSt) {}
            if (e.data === 1 && (!TV.open || gen !== TV.gen)) { try { e.target.pauseVideo(); } catch (x) {} return; }
            if (e.data === 1) { TV.playing = true; TV.errs = 0; clearWatchdog(); hideOff(); requestLock(); var pb = $(".tv-play"); if (pb) pb.textContent = "❚❚"; if (TV.wantSeek > 5) { var sk = TV.wantSeek; TV.wantSeek = 0; setTimeout(function () { try { if (TV.yt && TV.ready && TV.playing) TV.yt.seekTo(sk, true); } catch (x) {} }, 300); } }
            if (e.data === 1) { if (!TV.userMuted && TV.soundUnlocked) TV.muted = false; try { applySound(e.target, true); } catch (x) {} }
            else if (e.data === 3) { try { applySound(e.target, false); } catch (x) {} }
            if (e.data === 1) { try { tvCaptions(e.target); } catch (x) {} }
            if (e.data === 2) { TV.playing = false; var pb2 = $(".tv-play"); if (pb2) pb2.textContent = "▶"; }
            if (e.data === 0) { clearWatchdog(); if (TV.od) { endOnDemand(); return; } nextItem(); }
          },
          onError: function () {
            try { if (localStorage.getItem("jr_tvfs") === "1") document.dispatchEvent(new CustomEvent("jr-tv-state", { detail: { state: -99, ts: performance.now() } })); } catch (eEr) {}
            clearWatchdog();
            TV.errs = (TV.errs || 0) + 1;
            if (TV.errs <= 6) { nextItem(true); }
            else { showOff("Video unavailable right now. Tap to try another.", "tap-play"); }
          }
        }
      });
    } else go();
  }
  /* Build 0101v: keep player sound & icon strictly synced with user choice across flips, Guide, fullscreen, rotation, and returns. */
  function setUserMutePref(muted) {
    TV.userMuted = !!muted;
    TV.muted = !!muted;
    if (!muted) { TV.guideMuted = false; TV.soundUnlocked = true; }
    try { localStorage.setItem("jr_tv_muted", muted ? "1" : "0"); } catch (e) {}
  }
  function applySound(p, withRetry) {
    p = p || TV.yt; if (!p || !TV.ready) return;
    var posterUp = TV.guide && $("#tvPipPoster") && !$("#tvPipPoster").hidden;
    var wantMuted = TV.userMuted || TV.muted || posterUp;
    var run = function () {
      if (!TV.open || p !== TV.yt || !TV.ready) return;
      var pUp = TV.guide && $("#tvPipPoster") && !$("#tvPipPoster").hidden;
      var m = TV.userMuted || TV.muted || pUp;
      try {
        if (m) { if (!p.isMuted || !p.isMuted()) p.mute(); }
        else {
          if (!p.isMuted || p.isMuted()) p.unMute();
          if (p.setVolume) p.setVolume(100);
        }
      } catch (e) {}
      syncSoundIcon(p);
      syncSndChip();
    };
    run();
    if (withRetry && !wantMuted) {
      var tok = (TV._sndTok = (TV._sndTok || 0) + 1);
      setTimeout(function () { if (TV._sndTok === tok) run(); }, 350);
      setTimeout(function () { if (TV._sndTok === tok) run(); }, 950);
    }
  }
  function syncSoundIcon(p) {
    var b = $("#jrTv .tv-audio"); if (!b) return;
    var m = TV.muted;
    try { p = p || TV.yt; if (p && TV.ready && p.isMuted) m = !!p.isMuted(); } catch (e) {}
    b.textContent = m ? "🔇" : "🔊";
    b.setAttribute("aria-label", m ? "Sound off, tap to unmute" : "Sound on, tap to mute");
  }
  /* Build 0101i: Unified TV captions (Watch + Guide PiP). Default ON for talk channels, OFF for music; English default; jr_cc remembered. */
  function tvCcPref() {
    try {
      var v = localStorage.getItem("jr_cc");
      if (v === "on" || v === "off") return v;
      var old = localStorage.getItem("jr_tv_cc");
      if (old === "1") return "on";
      if (old === "0") return "off";
    } catch (e) {}
    return null;
  }
  function wantCc() {
    var pref = tvCcPref();
    if (pref === "on") return true;
    if (pref === "off") return false;
    var c = chan(TV.ch) || {};
    var music = c.grp === "music" || /worship|music|hymn|acoustic/i.test(c.name || "");
    return !music;
  }
  function paintCcBtn(on) {
    var b = $("#tvCcBtn"); if (!b) return;
    b.textContent = on ? "CC On" : "CC Off";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", on ? "Captions on, tap to turn off" : "Captions off, tap to turn on");
    b.classList.toggle("on", !!on);
    b.classList.toggle("off", !on);
  }
  function applyCc(on, player) {
    var p = player || TV.yt;
    paintCcBtn(!!on);
    if (!p) return;
    try {
      if (!on) {
        try { if (p.setOption) { p.setOption("captions", "track", {}); p.setOption("cc", "track", {}); } } catch (e0) {}
        try { if (p.unloadModule) { p.unloadModule("captions"); p.unloadModule("cc"); } } catch (e1) {}
        return;
      }
      if (p.loadModule) { try { p.loadModule("captions"); p.loadModule("cc"); } catch (e2) {} }
      var pickTrack = function () {
        try {
          if (!wantCc()) return;
          var list = (p.getOption && (p.getOption("captions", "tracklist") || p.getOption("cc", "tracklist"))) || [];
          var pick = list.find(function (t) { return /^en/i.test(t.languageCode || ""); }) || list[0];
          var langCode = (pick && pick.languageCode) || "en";
          if (p.setOption) {
            p.setOption("captions", "track", { languageCode: langCode });
            p.setOption("cc", "track", { languageCode: langCode });
            var fs = window.JRCaptionSize ? JRCaptionSize() : 2;
            p.setOption("captions", "fontSize", fs);
            p.setOption("cc", "fontSize", fs);
          }
        } catch (e3) {}
      };
      pickTrack();
      setTimeout(pickTrack, 300);
      setTimeout(pickTrack, 950);
    } catch (e) {}
  }
  function tvCaptions(p) { applyCc(wantCc(), p || TV.yt); }
  function playCurrent(seek) {
    var c = chan(TV.ch);
    if (!c) return;
    if (c.role === "live" && !c.items.length) { TV.cur = null; showOff(nextSundayLabel()); paintMeta(); return; }
    if (!c.items.length) { TV.cur = null; showOff("Replay · JesusReels Prime"); paintMeta(); return; }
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
    if (TV.od) { if (String(TV.od.ch) !== String(TV.ch)) TV.od = null; else return; }   /* Build 1231e: on-demand playback is not moved by the clock schedule */
    if (c && !c.live && TV.cur && !TV.guide) {
      var s = schedAt(c, nowSec());
      if (s && TV.cur && s.i !== TV.cur.i && !TV.skip) { TV.cur = s; playCurrent(); }
      else if (TV.skip && TV.cur && nowSec() >= TV.cur.end) { TV.skip = null; playCurrent(); }
    }
    if (TV.guide && Math.floor(nowSec()) % 60 === 0) renderGuide();
  }
  function tune(n, opts) {
    opts = opts || {};
    if (TV_DEEP_HOLD && INIT_DEEP_CH && String(resolveChSlug(n)) !== String(INIT_DEEP_CH)) TV_DEEP_HOLD = false;   /* Build 0102j: viewer moved to another channel, stop forcing the linked one */
    if (!chan(n)) n = TV.chans.length ? TV.chans[0].n : 2;
    var changed = String(TV.ch) !== String(n);
    TV.ch = n; TV.skip = null;
    try { localStorage.setItem("jr_tv_last", String(n)); } catch (e) {}
    if (TV.guide && !opts.keepGuide) closeGuide();
    playCurrent(opts.seek);
    if (changed || opts.banner) banner(chan(n));
  }
  function stepCh(dir) {
    TV_DEEP_HOLD = false;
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
      var gk = (c.grp === "live") ? "flag" : c.grp;
      if (gk !== lastGrp) {
        html += '<div class="tv-gsec" data-sec="' + c.grp + '">' + (GRP_LABEL[c.grp] || "") + '</div>';
      }
      lastGrp = gk;
      html += '<div class="tv-grow" data-ci="' + ci + '"><div class="tv-gch' + (String(c.n) === String(TV.ch) ? " on" : "") + '" role="button" tabindex="0" data-tv="gch" data-ci="' + ci + '" aria-label="Watch ' + esc(chLabel(c.n) + ' ' + c.name) + '"><b>' + esc(chLabel(c.n)) + '</b><small><i class="tv-gico" aria-hidden="true">' + chIcon(c) + '</i>' + esc(c.name) + '</small></div><div class="tv-gprogs" style="width:' + (slotW * 3) + 'px">';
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
      if (!progs.length) html += '<div class="tv-gp" style="left:0;width:' + (slotW * 3) + 'px"><span>' + (c.role === "live" ? esc(nextSundayLabel()) : "Replay") + '</span></div>';
      progs.forEach(function (p, pi) {
        var s = Math.max(p.start, w.start), e = Math.min(p.end, w.end);
        var left = (s - w.start) / 60 * pxMin, width = Math.max(8, (e - s) / 60 * pxMin - 2);
        var on = String(c.n) === String(TV.ch) && p.start <= w.now && w.now < p.end;
        var cont = !p.live && p.start < w.start - 1;
        html += '<button type="button" class="tv-gp' + (on ? " now" : "") + (cont ? " cont" : "") + '" data-tv="gp" data-ci="' + ci + '" data-pi="' + pi + '" data-start="' + p.start + '" style="left:' + left + 'px;width:' + width + 'px">' + (cont ? '<i class="tv-cont" aria-label="Started earlier">◀</i>' : '') + (isReminded(c.n, p.start) ? '<i class="tv-bell" aria-label="Reminder set">🔔</i>' : '') + (on && width >= 120 ? '<img class="tv-gp-thumb" alt="" loading="lazy" src="https://i.ytimg.com/vi/' + esc(p.item.v) + '/mqdefault.jpg">' : '') + '<span>' + esc(shortTitle(p.item)) + '</span></button>';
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
    if (!p) { info.innerHTML = '<div class="tv-gpv-t">' + esc(c.name) + '</div><div class="tv-gpv-m">' + (c.role === "live" ? esc(nextSundayLabel()) : "Replay") + '</div>'; return; }
    if (p.members && p.members.length) { var mm = p.cur || p.members[0]; p = { item: mm.item, start: mm.start, end: mm.end, live: mm.live }; }
    var now = nowSec();
    var airing = p.start <= now && now < p.end;
    var it = p.item;
    /* Build 1231x: sync Guide PiP to highlighted program */
    try {
      if (TV.guide && it && it.v && (!TV.cur || TV.cur.v !== it.v)) {
        TV.cur = it;
        loadInto(it, airing ? Math.max(0, Math.floor(now - p.start)) : 0);
      }
    } catch (eSync) {}
    info.innerHTML =
      '<div class="tv-gpv-txt"><div class="tv-gpv-t">' + esc(it.t) + '</div>' +
      '<div class="tv-gpv-m">' + esc(chLabel(c.n)) + ' · ' + esc(c.name) + ' · ' + esc(fmtRange(p)) + '</div></div>';
    var ws = $("#tvGpvWatchSlot");
    if (ws) {
      ws.innerHTML = airing
        ? '<button type="button" class="tv-gpv-btn" data-tv="watch" data-ch="' + c.n + '">▶ Watch</button>'
        : '<button type="button" class="tv-gpv-btn" data-tv="od" data-ci="' + ci + '" data-pi="' + pi + '">▶ Watch</button><button type="button" class="tv-gpv-btn soon" data-tv="remind" data-ci="' + ci + '" data-pi="' + pi + '">' + (isReminded(c.n, p.start) ? '🔔 Set' : '🔔 Remind') + '</button>';
    }
  }
  /* Build 1231h: single audio. Destroy the Watch-now player so its sound can never continue behind the Guide. */
  function destroyTvPlayer() {
    try { if (TV.yt && TV.ready) { TV.yt.mute(); TV.yt.pauseVideo(); } } catch (e) {}
    try { if (TV.yt && TV.yt.destroy) TV.yt.destroy(); } catch (e) {}
    TV.yt = null; TV.ready = false; TV.pending = null;
    try { document.querySelectorAll("#jrTv .tv-screen iframe").forEach(function (f) { f.remove(); }); } catch (e) {}
    var scr = $("#jrTv .tv-screen");
    if (scr && !$("#tvPlayer")) { var d = document.createElement("div"); d.id = "tvPlayer"; var off = $("#tvOff"); if (off) scr.insertBefore(d, off); else scr.appendChild(d); }
  }
  function openGuide(section) {
    ensureDom();
    var fromWatch = TV.open && !TV.guide;
    TV.guide = true;
    clearWatchdog();
    if (fromWatch) {
      /* Build 1231k: seamless Watch -> Guide. Keep the SAME persistent player playing at the same position & mute state — never destroy or restart! */
      TV.fromWatchLive = true;
      TV.guideMuted = !!TV.muted;
      var pp0 = $("#tvPipPoster"); if (pp0) pp0.hidden = true;
    } else {
      TV.fromWatchLive = false;
      if (!TV.soundUnlocked) { TV.guideMuted = true; if (!TV.userMuted) TV.muted = true; } else if (!TV.userMuted) { TV.guideMuted = false; TV.muted = false; }
    }
    var el = $("#jrTv");
    el.classList.add("guide-open");
    syncGuideBtn();
    var gdEl = $("#tvGuide"); gdEl.hidden = false; if (!gdEl._jrScrollBound) { gdEl._jrScrollBound = true; gdEl.addEventListener("scroll", function () { if (TV.guide) layoutPip(); }, { passive: true }); }
    TV.hl = null; TV.gscrolled = false;
    renderGuide();
    layoutPip();
    placePipTap();
    if (!fromWatch && TV.guideMuted) { TV.muted = true; try { if (TV.yt && TV.ready) TV.yt.mute(); } catch (e) {} }
    syncSndChip();
    if (!fromWatch) setTimeout(function () { mobilePoster(TV.previewCh || TV.ch); }, 300);
    if (section === "homeschool") {
      var sec = $("#tvGrid .tv-gsec[data-sec=home]");
      if (sec) { var wrap = $("#tvGwrap"); wrap.scrollTop = sec.offsetTop - wrap.offsetTop; }
      var hi = TV.chans.findIndex(function (c) { return c.grp === "home"; });
      if (hi >= 0) highlight(hi, 0, true);
    }
  }
  function placePipTap() {
    var tap = $("#tvPipTap"), slot = $("#tvPipSlot"), root = $("#jrTv");
    if (tap && tap.parentElement !== root) { root.appendChild(tap); }
    if (tap && slot && root) {
      var a = slot.getBoundingClientRect(), b = root.getBoundingClientRect();
      tap.style.left = (a.left - b.left) + "px"; tap.style.top = (a.top - b.top) + "px";
      tap.style.width = a.width + "px"; tap.style.height = a.height + "px";
    }
    var chip = $("#tvSndChip");
    /* Build 1231i compliance: the chip never sits on the YouTube player. Guide: inside the info card, outside the preview. */
    if (chip && TV.guide) { var bar = $("#tvGpvBar"); if (bar && chip.parentNode !== bar) bar.appendChild(chip); chip.classList.remove("tv-snd-under"); chip.classList.add("tv-snd-info"); }
  }
  function tvIsMutedNow() {
    if (TV.userMuted || TV.muted) return true;
    try { if (TV.yt && TV.ready && TV.yt.isMuted) return !!TV.yt.isMuted(); } catch (e) {}
    return false;
  }
  function syncSndChip() {
    var chip = $("#tvSndChip"); if (!chip) return;
    var mutedNow = tvIsMutedNow();
    if (!TV.guide) { placeSoundBtn(); chip.hidden = !mutedNow; return; }
    chip.hidden = !(TV.guide && mutedNow);
  }
  /* Build 1231g: on touch phones the Guide preview can stay black. Show the poster thumbnail with a tap-to-play hint until the preview reports PLAYING. */
  /* Build 1231i: poster = thumbnail of the exact video the preview plays (current schedule slot / on-demand item). */
  function posterItem(n) {
    var c = chan(n); if (!c || !c.items || !c.items.length) return null;
    try { if (TV.yt && TV.ready && TV.yt.getVideoData) { var pv = (TV.yt.getVideoData() || {}).video_id; if (pv) return { v: pv }; } } catch (e) {}   /* Build 1231i: poster = the video actually loaded in the preview */
    if (TV.cur && TV.cur.item && String(TV.ch) === String(c.n)) return TV.cur.item;
    try { var s = schedAt(c, nowSec()); if (s && s.item) return s.item; } catch (e) {}
    return c.items[0];
  }
  function posterHold() {
    /* Build 0102f: never pause Guide preview — always autoplay (muted if needed, with yellow Tap for Sound pill). */
    var img = $("#tvPipPoster"); if (img) img.hidden = true;
  }
  function mobilePoster(n) { return; /* Build 1231x: live YouTube iframe receives taps directly */
    try {
      if (!TV.guide) return;
      var slot = $("#tvPipSlot"); if (!slot) return;
      var img = $("#tvPipPoster");
      if (img) img.hidden = true; return;   /* unlocked: preview plays right away with sound */
      var it = posterItem(n); if (!it) return;
      if (!img) {
        img = document.createElement("button"); img.type = "button"; img.id = "tvPipPoster"; img.className = "tv-pip-poster";
        img.setAttribute("aria-label", "Play preview");
        img.innerHTML = '<img alt=""><span>&#9654; Tap to play</span>';
        var root0 = $("#jrTv"); root0.appendChild(img);
        img.addEventListener("click", function () {
          img.hidden = true; TV.soundUnlocked = true; TV.guideMuted = false; TV.muted = false;
          try { if (TV.yt && TV.ready) { TV.yt.unMute(); TV.yt.setVolume(100); TV.yt.playVideo(); } } catch (e) {}
          syncSndChip();
        });
      }
      var placeP = function () { var a = slot.getBoundingClientRect(), b = $("#jrTv").getBoundingClientRect(); img.style.left = (a.left - b.left) + "px"; img.style.top = (a.top - b.top) + "px"; img.style.width = a.width + "px"; img.style.height = a.height + "px"; };
      var im = img.querySelector("img");
      var src = "https://i.ytimg.com/vi/" + it.v + "/hqdefault.jpg";
      if (im.getAttribute("src") !== src) im.src = src;
      img.hidden = false;
      placeP(); setTimeout(placeP, 400);
      TV.muted = true; TV.guideMuted = true;
      posterHold();
      clearTimeout(mobilePoster.t);
    } catch (e) {}
  }
  function previewChannel(n) {
    if (TV.soundUnlocked) { TV.guideMuted = false; TV.muted = false; }
    setTimeout(function () { mobilePoster(n); if (TV.soundUnlocked && TV.guide) { try { if (TV.yt && TV.ready) { TV.yt.unMute(); TV.yt.setVolume(100); TV.yt.playVideo(); } } catch (e) {} } }, 50);
    setTimeout(function () { mobilePoster(n); }, 900);
    TV.od = null;
    tune(/^[\d]+$/.test(String(n)) ? Number(n) : n, { keepGuide: true });
    TV.previewCh = String(n);
    var ci = TV.chans.findIndex(function (c) { return String(c.n) === String(n); });
    if (ci >= 0) highlight(ci, Math.max(0, currentPi(ci)), true);
  }
  function goFullFromGuide(n) {
    if (TV.guideMuted && !TV.fromWatchLive) { TV.guideMuted = false; TV.muted = false; try { if (TV.yt && TV.ready) { TV.yt.unMute(); TV.yt.setVolume(100); } } catch (e) {} }
    if (String(n) === String(TV.ch) && TV.yt && TV.ready && TV.cur && TV.cur.item) {
      closeGuide();
      try { if (!TV.userPaused && TV.yt.getPlayerState && TV.yt.getPlayerState() !== 1) TV.yt.playVideo(); } catch (e) {}
      syncSndChip(); syncSoundIcon();
      return;
    }
    tuneFromGuide(n);
    syncSndChip();
  }
  function syncGuideBtn() {
    var gb = $("#jrTv .tv-guidebtn");
    if (!gb) return;
    if (TV.guide) {
      gb.innerHTML = '<span aria-hidden="true">◀</span> Back to TV';
      gb.setAttribute("aria-label", "Back to TV");
    } else {
      gb.innerHTML = '<span aria-hidden="true">☰</span> Guide';
      gb.setAttribute("aria-label", "Guide");
    }
  }
  function closeGuide() {
    TV.guide = false; TV.fromWatchLive = false; clearWatchdog();
    $("#jrTv").classList.remove("guide-open");
    syncGuideBtn();
    var g = $("#tvGuide"); if (g) g.hidden = true;
    var set = $("#jrTv .tv-set"); if (set) { set.style.cssText = ""; }
    var pp = $("#tvPipPoster"); if (pp) pp.hidden = true;   /* Build 1231h: poster never stays over the Watch-now screen */
    placeSoundBtn();
  }
  /* Build 1231h: Tap for sound is a clear button directly under the player on the Watch-now screen. */
  function placeSoundBtn() {
    var chip = $("#tvSndChip"), set = $("#jrTv .tv-set"); if (!chip || !set) return;
    if (TV.guide) return;
    var f = set.querySelector(".tv-set-f");
    if (f && chip.parentNode !== set) set.insertBefore(chip, f.nextSibling);
    var setBox = $("#jrTv .tv-set");
    if (setBox && chip.parentNode !== setBox) setBox.appendChild(chip);
    chip.classList.remove("tv-snd-info");
    chip.classList.add("tv-snd-under");
    chip.hidden = !tvIsMutedNow();
  }
  /* PiP: position the real TV set (official YouTube iframe) over the guide's preview slot. The iframe is never moved in the DOM, so playback continues. */
  function layoutPip() {
    if (!TV.open || !TV.guide) return;
    var slot = $("#tvPipSlot"), set = $("#jrTv .tv-set"), root = $("#jrTv"), topBar = $("#jrTv .tv-top");
    if (!slot || !set || !root || root.hidden) return;
    var a = slot.getBoundingClientRect(), b = root.getBoundingClientRect();
    var minTop = topBar ? (topBar.getBoundingClientRect().bottom - b.top) : 52;
    var topPx = a.top - b.top;
    set.style.position = "absolute";
    set.style.left = (a.left - b.left) + "px";
    set.style.top = topPx + "px";
    set.style.width = a.width + "px";
    set.style.height = a.height + "px";
    set.style.zIndex = "5";
    set.style.margin = "0";
    if (topPx + a.height <= minTop + 4) { set.style.visibility = "hidden"; set.style.clipPath = ""; }
    else if (topPx < minTop) { set.style.visibility = ""; set.style.clipPath = "inset(" + Math.ceil(minTop - topPx) + "px 0 0 0)"; }
    else { set.style.visibility = ""; set.style.clipPath = ""; }
  }
  function placePoster() {
    var img = $("#tvPipPoster"), slot = $("#tvPipSlot"), root = $("#jrTv");
    if (!img || img.hidden || !slot || !root || !TV.guide) return;
    var a = slot.getBoundingClientRect(), b = root.getBoundingClientRect();
    img.style.left = (a.left - b.left) + "px"; img.style.top = (a.top - b.top) + "px"; img.style.width = a.width + "px"; img.style.height = a.height + "px";
  }
  function relayoutTv() {
    if (!TV.open) return;
    try { if (TV.guide) { renderGuide(); layoutPip(); placePipTap(); placePoster(); } } catch (e) {}
    setTimeout(function () { try { if (TV.guide) { layoutPip(); placePipTap(); placePoster(); } } catch (e) {} }, 350);
    setTimeout(function () { try { if (TV.guide) { layoutPip(); placePipTap(); placePoster(); } } catch (e) {} }, 900);
  }
  window.addEventListener("resize", relayoutTv);
  window.addEventListener("orientationchange", function () { setTimeout(relayoutTv, 60); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", relayoutTv);
  /* Build 1231i: TV route hash. While TV is open the URL says #tv; the previous hash (e.g. #series/...) comes back when TV closes. */
  function tvHashIn() {
    try {
      if (TV.prevHash !== undefined && TV.prevHash !== null) return;
      var h = location.hash || "";
      if (h === "#tv") { TV.prevHash = ""; return; }
      TV.prevHash = h;
      history.replaceState(history.state, "", location.pathname + location.search + "#tv");
    } catch (e) {}
  }
  function tvHashOut() {
    try {
      if (TV.prevHash === undefined || TV.prevHash === null) return;
      var h = TV.prevHash; TV.prevHash = null;
      if (location.hash === "#tv") history.replaceState(history.state, "", location.pathname + location.search + h);
    } catch (e) {}
  }


  /* ---------- Build 1231e: Guide taps, on-demand future programs, reminders ---------- */
  /* Build 1231f: TV opens on the Guide. A tap on a channel or program switches the preview to it; tapping the same one again, the preview, or Watch goes full screen. */
  function guideTap(target) {
    if (!target || !target.closest) return;
    var chEl = target.closest(".tv-gch[data-ci]");
    var gp = target.closest('.tv-gp[data-tv="gp"]');
    if (!chEl && !gp) return;
    var ci = Number((chEl || gp).dataset.ci);
    var c = TV.chans[ci];
    if (!c) return;
    var pi = gp ? Number(gp.dataset.pi) : Math.max(0, currentPi(ci));
    var p = progFor(ci, pi);
    var now = nowSec();
    var future = gp && p && !p.live && p.start > now && !(p.members && p.members.some(function (x) { return x.start <= now; }));
    TV.soundUnlocked = true;
    if (future) { playOnDemand(ci, pi); return; }
    goFullFromGuide(c.n);
  }
  function tuneFromGuide(n) {
    TV.guideMuted = false; TV.muted = false; try { if (TV.yt && TV.ready) { TV.yt.unMute(); TV.yt.setVolume(100); } } catch (eU) {}
    TV.od = null;
    tune(/^\d+$/.test(String(n)) ? Number(n) : n, { banner: true });
    if (TV.guide) closeGuide();
    banner(chan(TV.ch));
  }
  function playOnDemand(ci, pi) {
    var c = TV.chans[ci], p = progFor(ci, pi);
    if (!c || !p) return;
    TV.guideMuted = false; TV.muted = false; try { if (TV.yt && TV.ready) { TV.yt.unMute(); TV.yt.setVolume(100); } } catch (eU) {}
    if (p.members && p.members.length) { var mm = p.members.find(function (x) { return x.start > nowSec(); }) || p.members[0]; p = { item: mm.item, start: mm.start, end: mm.end }; }
    TV.od = { ch: c.n, item: p.item };
    TV.ch = c.n; TV.skip = null;
    try { localStorage.setItem("jr_tv_last", String(c.n)); } catch (e) {}
    if (TV.guide) closeGuide();
    TV.cur = { i: -1, item: p.item, start: nowSec(), end: nowSec() + (p.item.d || 3600), pos: 0, od: true };
    hideOff(); paintMeta(); setOnAir(false);
    loadInto(p.item, 0);
    var b = $("#tvBanner");
    if (b) { b.innerHTML = '<b>' + esc(chLabel(c.n)) + ' · On demand</b><span>' + esc(p.item.t || c.name) + '</span>'; b.hidden = false; clearTimeout(TV.bannerT); TV.bannerT = setTimeout(function () { b.hidden = true; }, 4000); }
    requestLock();
  }
  function endOnDemand() { if (!TV.od) return; TV.od = null; playCurrent(); banner(chan(TV.ch)); }
  function reminders() { try { return JSON.parse(localStorage.getItem("jr_tv_reminders") || "[]") || []; } catch (e) { return []; } }
  function saveReminders(r) { try { localStorage.setItem("jr_tv_reminders", JSON.stringify(r)); } catch (e) {} }
  function isReminded(ch, start) { return reminders().some(function (r) { return String(r.ch) === String(ch) && Math.abs(r.start - start) < 2; }); }
  function tvToast(msg) {
    var t = $("#tvToast");
    if (!t) { t = document.createElement("div"); t.id = "tvToast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(tvToast.t); tvToast.t = setTimeout(function () { t.classList.remove("show"); }, 6000);
  }
  function toggleRemind(ci, pi) {
    var c = TV.chans[ci], p = progFor(ci, pi);
    if (!c || !p) return;
    if (p.members && p.members.length) { var mm = p.members.find(function (x) { return x.start > nowSec(); }) || p.members[0]; p = { item: mm.item, start: mm.start, end: mm.end }; }
    var r = reminders();
    var had = r.some(function (x) { return String(x.ch) === String(c.n) && Math.abs(x.start - p.start) < 2; });
    if (had) { r = r.filter(function (x) { return !(String(x.ch) === String(c.n) && Math.abs(x.start - p.start) < 2); }); tvToast("Reminder removed"); }
    else {
      r.push({ ch: c.n, name: c.name, start: p.start, t: p.item.t || c.name, v: p.item.v });
      var pushOk = false; try { pushOk = ("Notification" in window) && Notification.permission === "granted"; } catch (e) {}
      tvToast("🔔 Reminder set for " + fmtTime(p.start - 120) + (pushOk ? "" : " · we'll show it here while JesusReels is open"));
    }
    saveReminders(r.slice(-50));
    renderGuide();
    highlight(ci, pi, true);
  }
  function checkReminders() {
    var r = reminders(); if (!r.length) return;
    var now = nowSec(), keep = [], changed = false;
    r.forEach(function (x) {
      if (now >= x.start + 600) { changed = true; return; }
      if (now >= x.start - 120 && !x.fired) {
        x.fired = true; changed = true;
        tvToast("🔔 Starting soon: " + x.t + " · " + chLabel(x.ch) + " " + x.name + " at " + fmtTime(x.start));
        try {
          if (("Notification" in window) && Notification.permission === "granted" && navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
            navigator.serviceWorker.getRegistration().then(function (reg) { if (reg && reg.showNotification) reg.showNotification("JesusReels TV reminder", { body: x.t + " starts at " + fmtTime(x.start) + " on " + chLabel(x.ch) + " " + x.name, tag: "jrtv-" + x.ch + "-" + Math.round(x.start), data: { url: "/app/?tv=1" } }); }).catch(function () {});
          }
        } catch (e) {}
      }
      keep.push(x);
    });
    if (changed) saveReminders(keep);
  }
  setInterval(checkReminders, 15000);
  setTimeout(checkReminders, 4000);
  function openAllLive() {
    try { if (window.JRShowLiveList) { closeTv(); JRShowLiveList(); } } catch (e) {}
  }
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
    else if (/^[0-9]$/.test(k) && !TV.guide) { e.preventDefault(); numKey(k); }
  }
  var numT = null, numBuf = "";
  function numKey(d) {
    numBuf = (numBuf + d).slice(-3);
    bannerText("CH " + numBuf);
    clearTimeout(numT);
    numT = setTimeout(function () {
      var n = String(Number(numBuf)); numBuf = "";
      var byNum = TV.chans.find(function (c) { return String(c.num) === n; });   /* Build 1231i: number entry uses the displayed channel number */
      if (byNum) tune(byNum.n, { banner: true });
      else if (chan(n)) tune(Number(n), { banner: true });
      else bannerText("Channel " + n + " is not in your lineup");
    }, 1200);
  }
  function bannerText(t) { var b = $("#tvBanner"); if (!b) return; b.textContent = t; b.hidden = false; clearTimeout(bannerText.t); bannerText.t = setTimeout(function () { b.hidden = true; }, 1800); }
  function onClick(e) {
    var b = e.target.closest("[data-tv]"); if (!b) return;
    var a = b.dataset.tv;
    if (a === "close") return closeTv();
    if (a === "lineup") return openLineup();
    if (a === "guide") return TV.guide ? closeGuide() : openGuide();
    if (a === "pip") return goFullFromGuide(TV.ch);
    if (a === "snd") { setUserMutePref(false); var ppu = $("#tvPipPoster"); if (ppu) ppu.hidden = true; applySound(TV.yt, true); try { if (TV.yt && TV.ready) TV.yt.playVideo(); } catch (e) {} syncSndChip(); syncSoundIcon(); return; }
    if (a === "tap-play") { hideOff(); TV.userPaused = false; TV.errs = 0; if (TV.yt && TV.ready) { try { if (!TV.muted) { TV.yt.unMute(); TV.yt.setVolume(100); } TV.yt.playVideo(); } catch (e) { playCurrent(); } } else { playCurrent(); } return; }
    if (a === "retry-load") { hideOff(); TV.loaded = null; loadLists().then(function () { if (TV.open) { renderChs(); if (TV.guide) renderGuide(); else playCurrent(); } }); return; }
    if (a === "gp" || a === "gch") return;   /* Build 1231e: grid taps handled on pointerup */
    if (a === "watch") { var n = b.dataset.ch; var chVal = /^\d+$/.test(n) ? Number(n) : n; TV.soundUnlocked = true; if (!TV.fromWatchLive) { TV.guideMuted = false; TV.muted = false; try { if (TV.yt && TV.ready) { TV.yt.unMute(); TV.yt.setVolume(100); } } catch (eU) {} } if (String(chVal) === String(TV.ch) && TV.yt && TV.ready && TV.cur && TV.cur.item && !TV.od) { closeGuide(); try { if (!TV.userPaused && TV.yt.getPlayerState && TV.yt.getPlayerState() !== 1) TV.yt.playVideo(); } catch (eP) {} syncSoundIcon(); return; } TV.od = null; tune(chVal, { banner: true }); return; }
    if (a === "od") return playOnDemand(Number(b.dataset.ci), Number(b.dataset.pi));
    if (a === "remind") return toggleRemind(Number(b.dataset.ci), Number(b.dataset.pi));
    if (a === "alllive") return openAllLive();
    if (a === "ch") { if (!TV.userMuted) { TV.soundUnlocked = true; TV.muted = false; TV.guideMuted = false; } var cn = b.dataset.ch; return tune(/^\d+$/.test(cn) ? Number(cn) : cn); }
    if (a === "switch-en") {
      try { var pidEn = lastProfile().id; localStorage.setItem("jr_lang_" + pidEn, "en"); document.dispatchEvent(new CustomEvent("jr-lang-change", { detail: { lang: "en" } })); } catch (eEn) {}
      tvToast("🌐 Switched to English");
      return;
    }
    if (a === "prev") { if (!TV.userMuted) { TV.soundUnlocked = true; TV.muted = false; TV.guideMuted = false; } return stepCh(-1); }
    if (a === "next") { if (!TV.userMuted) { TV.soundUnlocked = true; TV.muted = false; TV.guideMuted = false; } return stepCh(1); }
    if (a === "cc") { var nxt = !wantCc(); try { localStorage.setItem("jr_cc", nxt ? "on" : "off"); localStorage.setItem("jr_tv_cc", nxt ? "1" : "0"); } catch (e) {} applyCc(nxt); return; }
    if (a === "play") {
      if (!TV.yt || !TV.ready) return playCurrent();
      try {
        var st = TV.yt.getPlayerState();
        if (st === 1) { TV.userPaused = true; clearWatchdog(); TV.yt.pauseVideo(); releaseLock(); }
        else { TV.userPaused = false; TV.yt.playVideo(); requestLock(); }
      } catch (er) {}
      return;
    }
    if (a === "audio") {
      /* Build 0101v: toggle from the player's real state and persist user mute choice. */
      var realMuted = TV.muted;
      try { if (TV.yt && TV.ready && TV.yt.isMuted) realMuted = !!TV.yt.isMuted() || (TV.yt.getVolume && TV.yt.getVolume() === 0); } catch (er) {}
      setUserMutePref(!realMuted);
      applySound(TV.yt, !TV.muted);
      b.textContent = TV.muted ? "🔇" : "🔊";
    }
  }
  /* Build 1231g: 2.5s intro sting outside the YouTube iframe, once per session, tap to skip. */
  function showSting() {
    try { if (sessionStorage.getItem("jr_tv_sting")) return; sessionStorage.setItem("jr_tv_sting", "1"); } catch (e) {}
    var st = $("#tvSting"); if (!st) return;
    st.hidden = false;
    var hide = function () { st.hidden = true; clearTimeout(showSting.t); };
    st.onclick = hide;
    showSting.t = setTimeout(hide, 2500);
  }
  function openTv(opts) {
    opts = opts || {};
    if (INIT_DEEP_CH && TV_DEEP_HOLD && !opts.channel) {   /* Build 0102j: no 6 s limit; a slow load let the later TV reopen fall back to the last channel */
      opts = Object.assign({}, opts, { channel: INIT_DEEP_CH, guide: false, guideHome: false });
    }
    if (TV.open && TV._deepLinkCh && !opts.channel && (opts.guideHome || opts.guide)) return;
    if (opts.channel) TV._deepLinkCh = opts.channel;
    try { if (window.JRStopAllPlayers) window.JRStopAllPlayers("tv"); } catch (e) {}
    ensureDom();
    var lu = $("#tvLineup"); if (lu && !lu.__b) { lu.__b = 1; lu.addEventListener("click", luClick); }
    var wasOpen = TV.open;
    /* Build 1231g: TV sting replaced by the app-launch opening in jr-1231g.js */
    TV.open = true;
    TV.tabMode = !!opts.tab || (wasOpen && TV.tabMode);
    $("#jrTv").classList.toggle("tv-tab", !!TV.tabMode);
    if (!wasOpen) {
      try { if (window.JRAudio && JRAudio.enterTv) JRAudio.enterTv(); } catch (e) {}
      if (!TV.tabMode) { try { history.pushState({ jrTv: 1 }, ""); TV.pushed = true; } catch (e) {} }
    }
    if (opts.channel) TV.wantCh = opts.channel;
    TV.loaded = null;
    TV.openSeq = (TV.openSeq || 0) + 1;
    var mySeq = TV.openSeq;
    var tvEl0 = $("#jrTv"); tvEl0.style.visibility = ""; tvEl0.hidden = false;
    document.body.classList.add("tv-open");
    tvHashIn();
    loadLists().then(function () {
      if (!TV.open || mySeq !== TV.openSeq) return;
      var start = null;
      try { start = localStorage.getItem("jr_tv_last"); } catch (e) {}
      var urlCh = null;
      try {
        if (!TV._urlChApplied) {
          var uq = new URLSearchParams(location.search);
          if (uq.get("tv") === "1" && uq.get("ch")) {
            urlCh = uq.get("ch");
            urlCh = resolveChSlug(urlCh);
            TV._urlChApplied = true;
          }
        }
      } catch (eUq) {}
      if (opts.channel) start = opts.channel;
      else if (urlCh) { start = urlCh; opts = Object.assign({}, opts, { guide: false, guideHome: false, channel: urlCh }); }
      else if (TV.wantCh) { start = TV.wantCh; }
      TV.wantCh = null;
      if (opts.guideHome && !opts.channel) start = null;
      if (!start || !chan(/^\d+$/.test(String(start)) ? Number(start) : start)) start = TV.chans.length ? TV.chans[0].n : 1;
      else {
        var sc = chan(/^\d+$/.test(String(start)) ? Number(start) : start);
        if (!sc.items.length && sc.role !== "live") start = TV.chans[0].n;
      }
      if (/^\d+$/.test(String(start))) start = Number(start);
      TV.ch = start;
      renderChs();
      tune(start, { banner: true, keepGuide: true });
      if (opts.guide || opts.guideHome) {
        if (opts.guideHome) { if (!TV.soundUnlocked || TV.userMuted) TV.guideMuted = true; else { TV.guideMuted = false; TV.muted = false; } TV.previewCh = String(TV.ch); }
        openGuide(opts.guide && opts.guide !== true ? opts.guide : "");
        var ci0 = TV.chans.findIndex(function (c) { return String(c.n) === String(TV.ch); });
        if (ci0 >= 0) highlight(ci0, Math.max(0, currentPi(ci0)), true);
        TV.previewCh = String(TV.ch);
      }
      clearInterval(TV.tick);
      TV.tick = setInterval(tick, 5000);
    });
  }
  function closeTv(fromPop) {
    if (!TV.open) return;
    if (TV.tabMode && fromPop !== "tab") { var back = TV.tabBack || "reels"; TV.tabMode = false; try { if (window.JRSwitchTab) JRSwitchTab(back); } catch (e) {} }
    TV.tabMode = false;
    var jel = $("#jrTv"); if (jel) jel.classList.remove("tv-tab");
    if (TV.pushed && fromPop !== true) { TV.pushed = false; try { history.back(); return; } catch (e) {} }   /* Back closes TV through popstate */
    TV.pushed = false;
    TV.open = false;
    TV.gen = (TV.gen || 0) + 1;
    closeGuide();
    clearInterval(TV.tick);
    var el = $("#jrTv"); if (el) { el.hidden = true; el.style.visibility = ""; var s0 = el.querySelector(".tv-set"); if (s0) s0.style.cssText = ""; }
    document.body.classList.remove("tv-open");
    tvHashOut();
    releaseLock();
    try { if (TV.yt && TV.ready) { TV.yt.mute(); TV.yt.pauseVideo(); } } catch (e) {}
    destroyTvPlayer();
    TV.playing = false;
    try { if (window.JRAudio && JRAudio.leaveTv) JRAudio.leaveTv(); } catch (e) {}   /* Build 1231e: destroy TV iframes, resume the same Reel */
    try {
      var u = new URL(location.href);
      if (u.searchParams.get("tv") === "1") { u.searchParams.delete("tv"); u.searchParams.delete("guide"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () {
    if (!TV.open) return;
    if (document.hidden) { try { if (TV.yt && TV.ready) { TV.yt.mute(); TV.yt.pauseVideo(); } } catch (e) {} if (TV.guide) { TV.guideMuted = true; TV.muted = true; } releaseLock(); }
    else { requestLock(); try { if (TV.yt && TV.ready && TV.yt.getPlayerState() !== 1 && !TV.userPaused) TV.yt.playVideo(); else if (!TV.yt) playCurrent(); } catch (er) { if (!TV.guide) playCurrent(); } }   /* Build 1231e: resume the same TV player, never start a second one */
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-open-tv]");
    if (!b) return;
    e.preventDefault();
    var sheet = document.querySelector("#jrMoreSheet"); if (sheet) sheet.remove();
    var g = b.getAttribute("data-open-tv");
    openTv(g === "homeschool" ? { guide: "homeschool" } : (g === "guide" ? { guide: true } : {}));
  });
  /* Read-only notifications for anonymous TV watch counts. Tracking errors never affect TV. */
  try {
    if (window.JRTvTracking) {
      window.JRTvTracking.attach(function () {
        var c = chan(TV.ch), playing = false;
        try {
          var el = document.getElementById("jrTv");
          var hidden = document.hidden && !(window.JRPip && window.JRPip.on);
          if (TV.open && !hidden && TV.yt && TV.ready && (!el || (!el.hidden && el.style.visibility !== "hidden"))) {
            playing = typeof TV.yt.getPlayerState === "function" ? TV.yt.getPlayerState() === 1 : !!TV.playing;
          }
        } catch (e) {}
        return { open: !!TV.open, ch: c ? String(c.n) : "", name: c ? c.name : "", playing: playing };
      });
      var trackCall = function (name) { try { window.JRTvTracking[name](); } catch (e) {} };
      var originalTune = tune, originalOnDemand = playOnDemand, originalClose = closeTv;
      tune = function () {
        trackCall("before");
        try { return originalTune.apply(this, arguments); }
        finally { trackCall("change"); }
      };
      playOnDemand = function () {
        trackCall("before");
        try { var result = originalOnDemand.apply(this, arguments); return result; }
        finally { trackCall("change"); }
      };
      closeTv = function () {
        trackCall("before");
        try { var result = originalClose.apply(this, arguments); return result; }
        finally { trackCall("close"); }
      };
    }
  } catch (e) {}

  window.JRTV = {
    open: openTv, close: closeTv, guide: openGuide,
    isOpen: function () { return !!TV.open; },
    isTab: function () { return !!TV.tabMode; },
    setTabBack: function (t) { TV.tabBack = t; },
    pauseForOverlay: function () {
      var st = { open: !!TV.open, guide: !!TV.guide, ch: TV.ch, cur: TV.cur ? Object.assign({}, TV.cur) : null, muted: !!TV.muted, playing: !!TV.playing, t: 0 };
      try { if (TV.yt && TV.ready && TV.yt.getCurrentTime) st.t = Math.floor(TV.yt.getCurrentTime() || 0); } catch (e) {}
      clearWatchdog();
      try { if (TV.yt && TV.ready) { TV.yt.pauseVideo(); TV.yt.mute(); TV.playing = false; } } catch (e) {}
      var el = $("#jrTv"); if (el) el.style.visibility = "hidden";
      document.body.classList.remove("tv-open");
      return st;
    },
    resumeFromOverlay: function (st) {
      var el = $("#jrTv"); if (el) el.style.visibility = "";
      if (!st || !st.open) return;
      document.body.classList.add("tv-open");
      TV.muted = !!st.muted;
      if (st.guide && !TV.guide) openGuide();
      else if (!st.guide && TV.guide) closeGuide();
      try {
        if (TV.yt && TV.ready) {
          if (TV.muted) TV.yt.mute(); else { TV.yt.unMute(); if (TV.yt.setVolume) TV.yt.setVolume(100); }
          if (st.t > 2 && TV.yt.seekTo) TV.yt.seekTo(st.t, true);
          if (st.playing !== false) TV.yt.playVideo();
        }
      } catch (e) {}
      syncSoundIcon();
    },
    currentItem: function () {
      if (TV.curItem && TV.curItem.v) return TV.curItem;
      try { var s = TV.cur && schedAt(TV.cur, nowSec()); if (s && s.item && s.item.v) return s.item; } catch (e) {}
      return null;
    },
    currentVid: function () {
      try {
        if (TV.yt && TV.yt.getVideoData) {
          var vd = TV.yt.getVideoData();
          if (vd && vd.video_id && /^[\w-]{11}$/.test(vd.video_id)) return vd.video_id;
        }
      } catch (e) {}
      if (TV.curItem && TV.curItem.v) return TV.curItem.v;
      try { var s = TV.cur && schedAt(TV.cur, nowSec()); if (s && s.item && s.item.v) return s.item.v; } catch (e) {}
      return "";
    },
    statAmen: function () { tvStatAdd(TV.cur, "amens", 1); },
    allItems: function () {
      var out = [], seen = {};
      (TV.lib || TV.chans || []).forEach(function (c) {
        (c.items || []).forEach(function (it) {
          if (it && it.v && !seen[it.v]) { seen[it.v] = 1; out.push({ type: "reel", id: "yt:" + it.v, v: it.v, t: it.t || "", a: it.a || c.name || "", d: it.d || 0, ts: it.ts || 0 }); }
        });
      });
      return out;
    }
  };
  function refreshForLang() {
    if (!TV._rawData) return;
    var keep = TV.ch;
    buildChansFromData(TV._rawData, TV._rawLive || {}, TV._hiddenMap || {});
    TV.ch = keep;
    if (TV.open) {
      renderChs();
      if (TV.guide) renderGuide();
      var c = chan(TV.ch);
      if (c) { var bd = $("#tvBadge"); if (bd) bd.textContent = chLabel(c.n); }
    }
  }
  document.addEventListener("jr-lang-change", refreshForLang);
  window.addEventListener("storage", function (e) { if (e && e.key && e.key.indexOf("jr_lang_") === 0) refreshForLang(); });
  window.JRTV.currentChan = function () { return chan(TV.ch) || null; };
  /* Build 0101v: First tap anywhere on the app unlocks TV sound (unless user explicitly tapped Mute).
   * Also re-apply sound on fullscreenchange / orientationchange / visibilitychange return so sound never silently drops. */
  function tvGestureUnlock(ev) {
    if (TV.userMuted) return;
    if (ev && ev.target && ev.target.closest && ev.target.closest('[data-tv="audio"]')) return;
    TV.soundUnlocked = true;
    if (!TV.open) return;
    var posterUp = TV.guide && $("#tvPipPoster") && !$("#tvPipPoster").hidden;
    if (posterUp) return;
    if (TV.muted || (TV.yt && TV.ready && TV.yt.isMuted && TV.yt.isMuted())) {
      TV.muted = false;
      TV.guideMuted = false;
      applySound(TV.yt, true);
      try {
        if (TV.yt && TV.ready && !TV.userPaused && TV.yt.getPlayerState && TV.yt.getPlayerState() !== 1) TV.yt.playVideo();
      } catch (e) {}
    }
  }
  document.addEventListener("pointerdown", tvGestureUnlock, true);
  document.addEventListener("click", tvGestureUnlock, true);
  document.addEventListener("fullscreenchange", function () { if (TV.open && !TV.userMuted && TV.soundUnlocked) setTimeout(function () { applySound(TV.yt, true); }, 180); });
  document.addEventListener("webkitfullscreenchange", function () { if (TV.open && !TV.userMuted && TV.soundUnlocked) setTimeout(function () { applySound(TV.yt, true); }, 180); });
  window.addEventListener("orientationchange", function () { if (TV.open && !TV.userMuted && TV.soundUnlocked) setTimeout(function () { applySound(TV.yt, true); }, 250); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && TV.open && !TV.userMuted && TV.soundUnlocked) setTimeout(function () { applySound(TV.yt, true); }, 250);
  });
  function boot() {
    try {
      var q = new URLSearchParams(location.search);
      if (q.get("tv") === "1" || INIT_DEEP_CH) { var qch = q.get("ch") || INIT_DEEP_CH; if (qch) qch = resolveChSlug(qch); openTv({ tab: true, guide: false, guideHome: false, channel: qch || undefined }); }   /* Build 1231f: TV links land on the Guide */   /* Build 1231e: ?tv=1&ch=N share links */
      else if (q.get("tab") === "live" || /\/live\/?$/.test(location.pathname)) { try { if (window.JRSwitchTab) JRSwitchTab("tv"); else openTv({ tab: true, channel: 2, guideHome: false }); } catch (e) {} }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
