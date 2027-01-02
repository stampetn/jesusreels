/* JesusReels main app (TA-40 ?v=1218a: dedicated Music tab - Workout Mixes, Dance Party, Rock/Hard Rock/Metal, Dance/EDM/Pop, Christian Rave & Techno, Full Concerts, Album Series, Hip-Hop, Worship; real official artists/labels only; opens in the Series back-to-back player; Kids get kids songs only; TA-39 ?v=1217y: 100% real official Christian artists, zero AI music farms, prominent full-width Series bar on Series reels; ?v=1217x: clean Christian-music genre Search + 27-emblem 2-row swipeable Add Profile tray; TA-38 ?v=1217w: Kids cleanup, Teen tier + Teen catalog, Adult quality sweep, all-genre Christian Music; TA-36 ?v=1217v: steady verse scroll speed + speed pill, Series-complete card after last part, numbered episode pills; TA-35 ?v=1217v: Kids (7) strict kid-safe filter + curated kids Reels & Series; TA-34 ?v=1217s: Android 12+ auto PiP + in-app PiP button pops out of the APK; TA-33 ?v=1217r: branded Add Profile avatars (logo + gold emblems), fixed color swatches, dark/gold Kid Mode switch; TA-32 ?v=1217q: AI-smart Search, endless scroll + Load more, zero-dead-end fallback, iPhone Safari playback; TA-28 ?v=1217o: Tier 1 channels, Report video, More from this creator, Android Volume-Up; TA-30 ?v=1217n; promoted from mock-v3 TA-27 / mock-v1 TA-25) - one persistent unified Reels-style player,
 * Netflix-style family profiles, Pick Your Next Vibe shelf, 3-tier quality ranking, community Upvote/Downvote, Amen combo, voice search,
 * Bible chapter reader, full screen with vertical swipe, in-app mini player + Android home-screen PiP (JRNative/JRPip), Add a Channel.
 * Live data from /watch/api/* (absolute https://jr.vumda.workers.dev inside the Android app, origin https://localhost). */
(function () {
  "use strict";
  var VERSION = "main-v4", BUILD = "1231e", API = (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/";
  var $ = function (s) { return document.querySelector(s); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  /* ---------- TA-58 (?v=1218o): Data Saver AUTO by default - adapts to live network + device (jr_data_saver_v1: unset/"auto" = Auto, "1" = Always On, "0" = Always Off) ----------
   * Crisp 16:9 Thumbnails (NEVER 4:3 hqdefault): mqdefault in light mode, maxresdefault otherwise. */
  var DATA_SAVER_KEY = "jr_data_saver_v1";
  var slowNetObserved = false, fastFetchStreak = 0;   /* iOS/Safari fallback: real timing of our own API fetches */
  function dataSaverMode() {
    try {
      var v = localStorage.getItem(DATA_SAVER_KEY);
      if (v === "1" || v === "on") return "on";
      if (v === "0" || v === "off") return "off";
      return "auto";
    } catch (e) { return "auto"; }
  }
  function lowDataReason() {
    try {
      var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c) {
        if (c.saveData === true) return "slow net";
        var et = String(c.effectiveType || "");
        if (et === "slow-2g" || et === "2g" || et === "3g") return "slow net";
        if (typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 1.2) return "slow net";
        if (typeof c.rtt === "number" && c.rtt >= 350) return "slow net";
      }
      if (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 1) return "low RAM";
      if (slowNetObserved) return "slow net";
    } catch (e) {}
    return "";
  }
  function detectLowData() { return !!lowDataReason(); }
  function isDataSaver() {
    var m = dataSaverMode();
    if (m === "on") return true;
    if (m === "off") return false;
    return detectLowData();
  }
  function dataSaverLabel() {
    var m = dataSaverMode();
    if (m === "on") return "Always On · Less data";
    if (m === "off") return "Always Off · HD";
    var r = lowDataReason();
    return r ? ("Auto · Light (" + r + ")") : "Auto · HD (fast net)";
  }
  function applyDataSaver(force) {
    var on = isDataSaver(), was = document.body.classList.contains("data-saver");
    document.body.classList.toggle("data-saver", on);
    if (!force && was === on) { try { if (typeof curTab !== "undefined" && curTab === "profile") renderProfile(); } catch (e) {} return; }
    try {
      if (typeof curTab === "undefined") return;
      if (curTab === "series") { var sh = $("#seriesHome"); if (sh) sh.__jrHtml = ""; renderSeriesHome(); }
      if (curTab === "live") renderLiveHome();
      if (curTab === "music") renderMusicHome();
      if (curTab === "profile") renderProfile();
    } catch (e) {}
  }
  function setDataSaverMode(m) {
    try { localStorage.setItem(DATA_SAVER_KEY, m === "on" ? "1" : m === "off" ? "0" : "auto"); } catch (e) {}
    applyDataSaver(true);
  }
  function setDataSaver(on) { setDataSaverMode(on ? "on" : "off"); }
  function cycleDataSaver() {
    var m = dataSaverMode();
    setDataSaverMode(m === "auto" ? "on" : m === "on" ? "off" : "auto");
    toast("📶 Data Saver · " + dataSaverLabel(), 2400);
  }
  function noteFetchMs(ms) {
    var before = slowNetObserved;
    if (ms >= 1200) { slowNetObserved = true; fastFetchStreak = 0; }
    else if (ms < 450) { fastFetchStreak++; if (fastFetchStreak >= 2) slowNetObserved = false; }
    else fastFetchStreak = 0;
    if (before !== slowNetObserved && dataSaverMode() === "auto") applyDataSaver(false);
  }
  document.body.classList.toggle("data-saver", isDataSaver());
  try {
    var JR_CONN = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (JR_CONN && typeof JR_CONN.addEventListener === "function") JR_CONN.addEventListener("change", function () { if (dataSaverMode() === "auto") applyDataSaver(false); });
  } catch (e) {}

  function ytIdFromUrl(u) {
    var m = String(u || "").match(/(?:ytimg\.com\/vi\/|youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
    return m ? m[1] : "";
  }
  function thumbOf(v) {
    var id = /^[\w-]{11}$/.test(String(v || "")) ? String(v) : ytIdFromUrl(v);
    if (!id) return String(v || "");
    return "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";   /* Build 1231e: mqdefault is 16:9 and always exists; maxresdefault 404s on many videos */
  }
  function thumbFb(v) {
    var id = /^[\w-]{11}$/.test(String(v || "")) ? String(v) : ytIdFromUrl(v);
    return id ? ("https://i.ytimg.com/vi/" + id + "/mqdefault.jpg") : "";
  }
  function thumbLight(v) {
    var id = /^[\w-]{11}$/.test(String(v || "")) ? String(v) : ytIdFromUrl(v);
    return id ? ("https://i.ytimg.com/vi/" + id + "/mqdefault.jpg") : String(v || "");
  }
  var FB_POSTER = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2740"/><stop offset="1" stop-color="#07080c"/></linearGradient></defs><rect width="360" height="640" fill="url(#g)"/><g fill="none" stroke="#f5c542" stroke-width="14" stroke-linecap="round"><path d="M180 170v190"/><path d="M125 235h110"/></g><circle cx="180" cy="420" r="46" fill="rgba(245,197,66,.16)" stroke="#f5c542" stroke-width="4"/><path d="M166 396l40 24-40 24z" fill="#f5c542"/><text x="180" y="520" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="700" fill="#ffe9a8">JesusTV.app</text></svg>');
  function thumbImgHTML(vidOrUrl, cls, eager, deferredSrc, forceLight) {
    var id = /^[\w-]{11}$/.test(String(vidOrUrl || "")) ? String(vidOrUrl) : ytIdFromUrl(vidOrUrl);
    var src = id ? (forceLight ? thumbLight(id) : thumbOf(id)) : String(vidOrUrl || "");
    var fb = id && !forceLight && !isDataSaver() ? thumbFb(id) : "";
    if (!id && !/^(https?:)?\/\/|^data:|^blob:/.test(src)) { src = FB_POSTER; fb = ""; }   /* Build 1231c: Facebook Reels (numeric ids, empty thumb) get a branded poster instead of a broken image */
    var attr = deferredSrc ? (' data-src="' + esc(src) + '"') : (' src="' + esc(src) + '"');
    return '<img class="' + esc(cls || "yt-th-img") + '" alt="" decoding="async" loading="' + (eager ? "eager" : "lazy") + '"' + attr + (fb ? ' data-yt-fb="' + esc(fb) + '"' : "") + ">";
  }
  /* Global crisp thumbnail fallback: swap maxresdefault -> mqdefault on 404 or YouTube's 120x90 gray placeholder */
  function checkYtImg(img) {
    if (!img || !img.dataset || !img.dataset.ytFb) return;
    if (img.naturalWidth && img.naturalWidth <= 120) {
      var fb = img.dataset.ytFb; delete img.dataset.ytFb; img.src = fb;
    } else if (img.naturalWidth > 120) {
      img.classList.add("loaded");
    }
  }
  document.addEventListener("load", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG") {
      if (t.dataset && t.dataset.ytFb) checkYtImg(t);
      else t.classList.add("loaded");
    }
  }, true);
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && t.dataset && t.dataset.ytFb) {
      var fb = t.dataset.ytFb; delete t.dataset.ytFb; t.src = fb;
    }
  }, true);

  /* ---------- TA-47 (?v=1218l): Smart On-Device Feed Learning (jr_taste_v1, zero login, gentle time decay) ---------- */
  var TASTE_KEY = "jr_taste_v1";
  var _tasteCache = null;
  function loadTaste() {
    if (_tasteCache) return _tasteCache;
    var t = LS.get(TASTE_KEY, null);
    if (!t || typeof t !== "object" || typeof t.cat !== "object" || typeof t.ch !== "object") {
      t = { cat: {}, ch: {}, ts: Date.now() };
    } else {
      var elapsedDays = Math.max(0, (Date.now() - (t.ts || Date.now())) / 86400000);
      if (elapsedDays >= 0.5) {
        var factor = Math.pow(0.92, elapsedDays);
        ["cat", "ch"].forEach(function (bucket) {
          var obj = t[bucket] || {};
          Object.keys(obj).forEach(function (k) {
            var nv = +(obj[k] * factor).toFixed(3);
            if (Math.abs(nv) < 0.15) delete obj[k];
            else obj[k] = nv;
          });
        });
        t.ts = Date.now();
        LS.set(TASTE_KEY, t);
      }
    }
    _tasteCache = t;
    return t;
  }
  function tasteKeyCh(v) {
    var a = String((v && (v.a || v.author || v.channel || v.by)) || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 40);
    return a;
  }
  function recordTaste(v, delta) {
    if (!v || !delta) return;
    var t = loadTaste();
    var ls = (v.lanes && v.lanes.length ? v.lanes : (typeof lanesOf === "function" ? lanesOf(v) : [])).filter(function (l) { return l && l !== "foryou" && l !== "trending"; });
    if (!ls.length && v.row) ls = [String(v.row)];
    ls.forEach(function (l) {
      t.cat[l] = Math.max(-20, Math.min(40, +(((t.cat[l] || 0) + delta).toFixed(2))));
    });
    var ch = tasteKeyCh(v);
    if (ch) {
      t.ch[ch] = Math.max(-20, Math.min(40, +(((t.ch[ch] || 0) + delta).toFixed(2))));
    }
    t.ts = Date.now();
    LS.set(TASTE_KEY, t);
  }
  function tasteScoreOf(v) {
    if (!v) return 0;
    var t = loadTaste();
    var sc = 0;
    var ls = v.lanes || (typeof lanesOf === "function" ? lanesOf(v) : []);
    for (var i = 0; i < ls.length; i++) sc += (t.cat[ls[i]] || 0) * 1.1;
    var ch = tasteKeyCh(v);
    if (ch && t.ch[ch]) sc += t.ch[ch] * 1.4;
    return sc;
  }
  function toast(msg, ms) { var t = $("#toast"); t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add("hidden"); }, ms || 1800); }
  function getJSON(p) { var t0 = Date.now(); return fetch(API + p).then(function (r) { noteFetchMs(Date.now() - t0); return r.ok ? r.json() : null; }).catch(function () { noteFetchMs(Date.now() - t0); return null; }); }
  function postJSON(p, b) { return fetch(API + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return null; }); }).catch(function () { return null; }); }

  /* ---------- device + profiles (state 100% isolated per profile) ---------- */
  var DID = LS.get("jrm_did", "");
  if (!/^[a-f0-9]{32}$/.test(DID)) { var a = new Uint8Array(16); crypto.getRandomValues(a); DID = Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); LS.set("jrm_did", DID); }
  var DEFAULTS = [
    { id: "you", name: "Me", icon: "jr:sunrise", color: "gold", kids: false, tier: "adult" },
    { id: "dad", name: "Dad", icon: "🦁", color: "dad", kids: false },
    { id: "mom", name: "Mom", icon: "🕊️", color: "mom", kids: false },
    { id: "teen", name: "Teen", icon: "jr:flame", color: "purple", kids: false, tier: "teen" },
    { id: "kids", name: "Family", icon: "jr:family", color: "kids", kids: true }
  ];
  var FAMILY_ICON = "jr:family";   /* rich filled three-people + gold heart emblem (was the thin olive-branch outline) */
  /* TA-38: profile tier Kids · Teen · Adult. Old saved profiles only have kids:true/false -> kids:true = "kids", otherwise "adult". */
  function tierOfProfile(p) { if (!p) return "adult"; if (p.tier === "kids" || p.tier === "teen" || p.tier === "adult") return p.tier; return p.kids ? "kids" : "adult"; }
  function normProfiles(list) { return (Array.isArray(list) ? list : DEFAULTS.slice()).filter(Boolean).map(function (p) { p = Object.assign({}, p); p.tier = tierOfProfile(p); p.kids = p.tier === "kids"; return p; }); }
  var profiles = normProfiles(LS.get("jrm_profiles", null) || DEFAULTS.slice());
  if (!profiles.some(function (p) { return p.id === "teen"; }) && !LS.get("jrm_teen_added", false)) { profiles.push(Object.assign({}, DEFAULTS.find(function (d) { return d.id === "teen"; }))); LS.set("jrm_profiles", profiles); LS.set("jrm_teen_added", true); }   /* existing users get the built-in Teen profile once; their saved profiles stay */
  /* TA-53 (?v=1218m): one-time order fix - built-in Teen moves to the left of built-in Kids (7) on row 2. Only swaps when Kids sits immediately before Teen; custom profiles and per-profile data (keyed by id) stay untouched. */
  if (LS.get("jr_prof_order_v2", "") !== "1") {
    var ki = profiles.findIndex(function (p) { return p.id === "kids"; }), ti = profiles.findIndex(function (p) { return p.id === "teen"; });
    if (ki >= 0 && ti === ki + 1) { var tmpP = profiles[ki]; profiles[ki] = profiles[ti]; profiles[ti] = tmpP; LS.set("jrm_profiles", profiles); }
    LS.set("jr_prof_order_v2", "1");
  }
  /* Play 1.0.19: built-in "Kids (7)" (sheep) becomes "Family" (olive branch). id "kids" + kids:true stay, so the gentle safe feed, Parent PIN and Made-for-Kids non-tracking are unchanged. Runs once, and only renames the old default names, so a later custom rename is never overwritten. */
  if (LS.get("jr_prof_family_v1", "") !== "1") {
    profiles.forEach(function (p) {
      if (p.id !== "kids") return;
      var nm = String(p.name || "").trim();
      if (nm === "Kids (7)" || nm === "Kids" || nm === "") { p.name = "Family"; p.icon = FAMILY_ICON; }
      else if (p.icon === "🐑") p.icon = FAMILY_ICON;
    });
    LS.set("jrm_profiles", profiles); LS.set("jr_prof_family_v1", "1");
  }
  /* Rich Family emblem: built-in Family profiles still on the old default olive branch (or sheep) switch to jr:family once. A Family profile whose avatar was deliberately changed to something else is left alone. */
  if (LS.get("jr_prof_family_icon_v2", "") !== "1") {
    profiles.forEach(function (p) { if (p.id === "kids" && (p.icon === "jr:olive" || p.icon === "🐑")) p.icon = FAMILY_ICON; });
    LS.set("jrm_profiles", profiles); LS.set("jr_prof_family_icon_v2", "1");
  }
  /* Play 1.0.19: existing installs get the built-in "Me" profile once, first on Who's watching?. */
  if (LS.get("jr_prof_you_v1", "") !== "1") {
    if (!profiles.some(function (p) { return p.id === "you"; })) profiles.unshift(Object.assign({}, DEFAULTS[0]));
    LS.set("jrm_profiles", profiles); LS.set("jr_prof_you_v1", "1");
  }
  function PT() { return tierOfProfile(P); }
  function isTeen() { return !!P && PT() === "teen"; }
  var P = null, S = null;
  function loadState(id) { return Object.assign({ w: {}, lane: "foryou", hist: [], up: {}, down: {}, hidden: {}, saved: [], amen: 0, am: {}, seen: {} }, LS.get("jrm_p_" + id, {})); }
  function save() { if (P) LS.set("jrm_p_" + P.id, S); }
  var pin = function () { return LS.get("jrm_pin", "1234"); };

  /* ---------- TA-59 (?v=1218p): Kids Faith & Learning Mix + Age Focus (direct one-tap, no PIN) ---------- */
  var KIDS_MIX_KEY = "jr_kids_mix", KIDS_AGE_KEY = "jr_kids_age";
  function kidsMix() { var v = String(localStorage.getItem(KIDS_MIX_KEY) || "50"); return /^(100|70|50|30)$/.test(v) ? v : "50"; }
  function setKidsMix(v) { v = /^(100|70|50|30)$/.test(String(v)) ? String(v) : "50"; try { localStorage.setItem(KIDS_MIX_KEY, v); } catch (e) {} return v; }
  function kidsAge() { var v = String(localStorage.getItem(KIDS_AGE_KEY) || "all"); return /^(little|all|older)$/.test(v) ? v : "all"; }
  function setKidsAge(v) { v = /^(little|all|older)$/.test(String(v)) ? String(v) : "all"; try { localStorage.setItem(KIDS_AGE_KEY, v); } catch (e) {} return v; }
  function kidsMixLabel(v) { v = v || kidsMix(); return v === "100" ? "100% Faith" : v === "70" ? "70% Faith / 30% Learning" : v === "30" ? "30% Faith / 70% Learning" : "50/50 Balanced"; }
  function kidsAgeLabel(v) { v = v || kidsAge(); return v === "little" ? "Little Kids (2–6)" : v === "older" ? "Older Kids (7–12)" : "All Kids"; }
  function kidsControlsCardHTML() {
    var m = kidsMix(), a = kidsAge();
    var mOpts = [["100", "100% Faith"], ["70", "70/30 Faith"], ["50", "50/50 Balanced"], ["30", "30/70 Learning"]];
    var aOpts = [["little", "2–6 Little"], ["all", "All Kids"], ["older", "7–12 Older"]];
    return '<div class="kmix-card" id="kidsMixCard">' +
      '<div class="kmix-h"><span>🎨 Kids Faith &amp; Learning Mix</span><small>' + esc(kidsMixLabel(m)) + '</small></div>' +
      '<div class="kmix-sub">One-tap balance of Christian videos &amp; wholesome learning (science, math, art). Changes apply right away.</div>' +
      '<div class="kmix-lbl">Faith vs. Learning</div>' +
      '<div class="kmix-pills" role="group" aria-label="Kids Faith and Learning Mix">' +
      mOpts.map(function (o) { return '<button type="button" class="kmix-pill' + (m === o[0] ? " on" : "") + '" data-kmix="' + o[0] + '" aria-pressed="' + (m === o[0] ? "true" : "false") + '">' + o[1] + "</button>"; }).join("") +
      '</div><div class="kmix-lbl">Kids Age Focus</div>' +
      '<div class="kmix-pills age" role="group" aria-label="Kids Age Focus">' +
      aOpts.map(function (o) { return '<button type="button" class="kmix-pill' + (a === o[0] ? " on" : "") + '" data-kage="' + o[0] + '" aria-pressed="' + (a === o[0] ? "true" : "false") + '">' + o[1] + "</button>"; }).join("") +
      "</div></div>";
  }

  /* ---------- lanes ---------- */
  var LANES_ADULT = [["foryou", "For You"], ["trending", "🔥 Trending"], ["testimony", "Testimonies"], ["warfare", "Spiritual Warfare"], ["dramas", "Dramas"], ["bible", "Bible Stories"], ["teaching", "Sermons & Teaching"], ["music", "🎵 Worship & Music"]];   /* TA-76 (?b=1220c): broader, strict-match pills */
  var LANES_TEEN = [["foryou", "For You"], ["bible", "Bible Stories"], ["teaching", "Teaching"], ["questions", "Big Questions"], ["music", "🎵 Worship & Music"]];   /* TA-76 (?b=1220c) */
  function kidsLanes() {
    var out = [["foryou", "For You"], ["stories", "Bible Stories"], ["early", "Early Learning"]];
    if (kidsMix() !== "100") out.push(["learning", "Science & Art"]);
    out.push(["songs", "Kids Songs"]);
    return out;
  }
  var RX = {
    sermons: /sermon|pastor|preach|church|fellowship|baptist|ministr|billy graham|parish|cathedral|bishop|father |through the bible|part \d/,
    testimonies: /testimon|my story|i was |saved me|addict|iam2nd|i am second|healed|came to christ|found jesus|baptism|second chance/,
    peace: /peace|anxi|worry|fear|rest\b|comfort|hope|calm|pray|lonely|trust/,
    bible: /bible|scripture|verse|genesis|exodus|psalm|proverb|gospel|explain|prophe|david|moses|noah|jonah|paul|revelation|romans/,
    worship: /worship|song|music|hillsong|praise|casting ?crowns|anne ?wilson|annewilson|choir|hymn|official video|lyric|sing|\brock\b|metal|dance|edm|hip ?hop|\brap\b|\bpop\b/,
    stories: /story|stories|david|noah|moses|jonah|daniel|goliath|\bark\b|creation|jesus|bible/,
    animations: /animat|cartoon|superbook|torchlighters|bibleproject|kids|children|\bjr\b|bible app/,
    heroes: /hero|david|daniel|samson|esther|joseph|gideon|torchlighters|saint|brave|courage|giant/,
    questions: /\?|question|why|how |does god|exist|doubt|proof|argument|scam|silent|answer/,
    faith: /faith|gospel|jesus|believe|trust|share|commandment|holy spirit|lord|king|authority|shepherd/,
    life: /perfect|fit in|people-pleaser|alone|anxiety|identity|algorithm|friend|school|enough|control|influence|habit/
  };
  function textOf(v) { return ((v.t || "") + " " + (v.a || "") + " " + (v.theme || "") + " " + (v.tags || []).join(" ") + " " + (v.series || "")).toLowerCase(); }
  function lanesOf(v) {
    var tx = textOf(v), out = [];
    if (v.music && !(P && P.kids)) return ["music", "worship"];   /* TA-38: curated Christian music lives in the Music + Worship lanes */
    if (P && P.kids) {
      var isLearn = v.kind === "learning" || KID_LEARNING_CH.test((v.a || "") + " " + (v.series || ""));
      if (isLearn) {
        out.push("learning");
      } else {
        if (v.subkind === "early" || v.theme === "early") out.push("early");
        if (v.theme === "songs" || v.subkind === "songs" || /\bsongs?\b|\bsing\b|\bsing-along\b|music video|\bhymns?\b|lullab/i.test(v.t || "")) out.push("songs");   /* TA-76: title-based; the old regex had broken \\b (backspace chars) and matched whole channels */
        if (v.theme === "stories" || v.subkind === "stories" || RX.stories.test(tx) || !out.length) out.push("stories");
      }
    } else {
      (isTeen() ? ["bible", "questions", "faith", "life", "worship"] : ["sermons", "testimonies", "peace", "bible", "worship"]).forEach(function (k) { if (RX[k].test(tx)) out.push(k); });
      if (v.type === "clip" && out.indexOf("sermons") < 0) out.push("sermons");
      if (/^(comfort|hope|trust|peace)$/.test(v.theme || "") && out.indexOf("peace") < 0) out.push("peace");
      if (/worship/.test(v.theme || "") && out.indexOf("worship") < 0) out.push("worship");
    }
    return out;
  }

  /* ---------- quality gates: hard block, kid-safe, tiers ---------- */
  /* ===== Build 1231c: blocklist + default-English guard + Togi cap + title cleanup (mirrors live-worker/src/curation.js) ===== */
  var JR_BLOCK_1231C = new Set([
  /* 19 broken feed videos (deleted/private or region-blocked in US/PH) */
  "e5e881d36dc2", "bHG55eM-Q3w", "d5816ca187de", "Sffx1q3kW88", "96d20b9a45bd", "7FPmc8L_IQE", "e04c044d4a89", "H-4fQ2HWLzg",
  "a370ac7d604b", "sbz_JaK3PNg", "45845d950e7e", "RN4ezNJVTQk", "06b98ba5bab9", "R6aDUhe9fIg", "52af74af645a", "KuBuO-Fv4C0",
  "81853a6fb785", "MIyIXOFFFRo", "d8cf9dfdd87c", "DFcq-aIrIug", "aaadb5e05cd9", "1KlGGx9Zjyc", "dd42adc7bc71", "4MA4drHuzbo",
  "cadece91e9c6", "F3GuYkgIsdE", "921a89d6480f", "UfmFPSZd7B0", "0c2e158e277c", "XGndrBqgfLY", "baf28cea1453", "Vrpdjjmd9_M",
  "82ea7b6b4244", "mhOEJrtTjHY", "1b1634a2c207", "6cnBGeE2OSQ", "4440e7a96760", "mH5J2HzvCr4",
  /* 3 broken approved-pool videos */
  "bbd24bfecdde", "zdU4_bMwkDk", "08456438984c", "M6CO3JX8MlE", "f5101937ea7e", "dwt9mIkl7rQ",
  /* deleted kids video, US-blocked music track */
  "wxhFR0TCUvI", "2ZjUTnbxAFQ",
  /* 5 Spanish video-game streams from a different channel named "Crowder" */
  "2b537b3ef168", "rxkLQ_oWAIY", "4097107ce949", "9HWz4G6mCVM", "a9efeeb977da", "VoNep8CFpUE", "6b49bbb0c0c4", "vY5k9MiiNcg", "83a7615858e9", "kCgJ-oqSRc4",
  /* 3 AI-labeled videos */
  "731f425b38c4", "46FAdAEw0fg", "c29d27a79ab2", "EOt_Db8AGEI", "b120b9cc5466", "OpHBZJAYqNw",
  /* 2 political-angle Greg Laurie replays */
  "rp_IOj9kYrPUtU", "IOj9kYrPUtU", "rp_f2aWolwgXCw", "f2aWolwgXCw"
]);
  var JR_NONEN_1231C = new Set([
  "009adeb39a9e", "E4Qi8KHL3kg", "030268a14c3b", "DwiQTqbrkV4", "fd245af8cf7e", "CHrN-FEpq4c", "0ff23f53d16f", "TVvAeTa2E-k",
  "23f010fb5ed1", "z6z06KnuadQ", "444e46b8e374", "LdCRkdmQRKs", "5c27ea759f70", "zirLPlM5A7M", "d25d57e5b099", "hf63N2SczkM",
  "e2c80f5690bd", "xLXFL_Y1uYg", "f81a5c473392", "pDt-R8VMWXg",
  "c1dc0b9309c7", "IF4aAJ-sgYg",
  "d7f5b3888726", "L0w7BgMUDro", "d5c3444b2264", "5cg5GdArzUU", "8d6e8fee913f", "EHULlKEOZ94", "0f34b3967df0", "02j3GDdn0Jw",
  "3ea1528da077", "KhNXc9dhmY0", "a9f1d3e098b4", "gb28SPjipIs", "b8629c3deceb", "PAsK75IMeCs",
  "b46bf0045bca", "j--_EuZTKyQ",
  /* review item whose title is French */
  "306379f03502", "S6Sx2YAqQfA"
]);
  var JR_TOGI_HOLD_1231C = new Set([
  "5217e09098bd", "Pe-aCWNQE8c", "0fc6d7c79c8a", "C5PBZhH4U60", "6deca6bb4764", "n2nqJVm2gsQ", "83df251a0c44", "pphWAhGxN58",
  "9f3d5a58b844", "4FwNMeDrlwk", "e017bbe1a571", "mPGbyIWVNdY", "dbdbd891d150", "O4zJM4vWsA4", "7a9c61a26117", "eBrkeBU1HGQ",
  "e2c4741a37b9", "ceeel1r_AJc", "ad2dae53d213", "X0bqORPu_uY", "c42acba341cb", "vKx7bNeGAYU", "74122d9339c8", "aPYrUSRwNyc",
  "1bc52dd04787", "H5hZnlqetQA", "c9056186bb95", "Mw-KjlvBjE0", "507c3e056b63", "aMbp9tRFyo4", "f32418439dfc", "jvDQPMaZA7Q",
  "ce0ffa2d8d8f", "cPlMO-cwl_w", "61a2b351b463", "GQf-50CpZIQ", "0c8a42168bac", "g6mw0RdfB0I", "3ea4a03769b5", "D7uvudX-iqQ",
  "f305f735882b", "1APHfQkQWqg", "4d653ada51b7", "znsUY3MdqXQ", "2592b4841fa9", "k8qL_wMITAc", "4df96238933c", "9LrtNs9AxO8",
  "5658ab2b6d6a", "kOsephmYslw", "64a96e69b746", "EWDlFM6bih8", "684cd3cdf607", "DH4XQtMsC2g", "69dbf9bf025f", "aabS6foPItg",
  "86db07315a98", "7r-pqbkOeEk", "8de3d92feade", "qUNNL1-9AIU", "9874f0475acc", "AjJQO6r6dqY", "d4a449e00154", "JelkaK8IjTc",
  "e049a30a10de", "fsADmZq346I"
]);
  function jrOut1231c(v) { if (!v) return false; var id = String(v.id || ""), vid = String(v.vidId || v.v || ""); return JR_BLOCK_1231C.has(id) || JR_BLOCK_1231C.has(vid) || JR_NONEN_1231C.has(id) || JR_NONEN_1231C.has(vid) || JR_TOGI_HOLD_1231C.has(id) || JR_TOGI_HOLD_1231C.has(vid); }
  const SMALL = new Set(["a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "for", "with", "at", "by", "from", "is", "as", "vs"]);
  const KEEP_UPPER = new Set(["KJV", "NIV", "ESV", "NKJV", "NLT", "NASB", "AMP", "TV", "USA", "US", "UK", "II", "III", "IV", "VI", "VII", "VIII", "IX", "BT", "HD", "DJ", "CCM", "OT", "NT"]);
  const SACRED = { god: "God", gods: "God's", jesus: "Jesus", "jesus's": "Jesus's", christ: "Christ", "christ's": "Christ's", lord: "Lord", "lord's": "Lord's", holy: "Holy", spirit: "Spirit", bible: "Bible", biblical: "Biblical", christmas: "Christmas", gospel: "Gospel", savior: "Savior", messiah: "Messiah", father: "Father" };
  
  function capWord(w, first) {
    const bare = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’]+$/gu, "");
    if (KEEP_UPPER.has(bare)) return w;
    if (bare.length >= 2 && bare.length <= 3 && bare === bare.toUpperCase() && /\p{L}/u.test(bare) && !SMALL.has(bare.toLowerCase()) && !/^(THE|AND|FOR|YOU|WHO|BUT|NOT|ALL|HIS|OUR|ARE|WAS|HAS|HAD|CAN|MAY|OUT|NOW|WAY|DAY|MAN|SON|ONE|TWO|SEE|GET|LET|SAY|WHY|HOW|DID|ITS|SHE|HER|HIM|USE|OWN|YET|TOO|ANY|NEW|OLD|BIG|TOP|END|JOY|SIN|WAR|RUN|GOD|NO|ME|MY|WE|US|IT|BE|DO|GO|SO|IF|OR|ON|IN|TO|OF|AT|BY|UP|OH|HE|AS|IS|AM|AN)$/.test(bare)) return w;
    let lw = w.toLowerCase();
    lw = lw.replace(/\p{L}[\p{L}'’]*/gu, (m) => (SACRED[m] ? SACRED[m] : m));
    if (!first && SMALL.has(bare.toLowerCase())) return lw;
    return lw.replace(/\p{L}/u, (c) => c.toUpperCase());
  }
  
  function cleanTitle(raw) {
    let t = String(raw == null ? "" : raw);
    const orig = t;
    t = t.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => { try { return ch.normalize("NFKC"); } catch (e) { return ch; } });
    t = t.replace(/^\s*(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)?title\s*:\s*/iu, "");
    /* hashtags (keep "#2106"-style episode numbers) */
    t = t.replace(/#[^\s#|,)\]]+/gu, (m, off, s) => { if (/^#\d+$/.test(m)) return m; const prev = off > 0 ? s[off - 1] : ""; return prev && !/\s/.test(prev) && /[\p{L}\p{N}\p{Extended_Pictographic}\uFE0F.!?:)\]'"]/u.test(prev) ? "" : ""; });
    t = t.replace(/\(\s*\)|\[\s*\]/g, "");
    /* repeated "ft. X" suffix */
    const ft = t.match(/\bft\.?\s+([\w.&' ]+?)\s*(?:\(|$)/i);
    if (ft) {
      const name = ft[1].trim();
      const re = new RegExp("\\bft\\.?\\s+" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
      let n = 0;
      t = t.replace(re, (m) => (++n > 1 ? "" : m));
      t = t.replace(/\s{2,}(?=\()/g, " ");
    }
    /* ALL CAPS -> title case (only when the title is mostly capitals) */
    const letters = t.replace(/[^\p{L}]/gu, "");
    const upper = letters.replace(/[^\p{Lu}]/gu, "");
    const capsWords = (t.match(/\b\p{Lu}[\p{Lu}'’]{2,}\b/gu) || []).length;
    if (letters.length >= 6 && (upper.length / letters.length >= 0.8 || (capsWords >= 3 && upper.length / letters.length >= 0.5))) {
      let first = true;
      t = t.split(/(\s+)/).map((w) => {
        if (/^\s+$/.test(w) || !w) return w;
        const parts = w.split(/([|:\-\u2013\u2014])/);
        const out = parts.map((p) => { if (!p || /^[|:\-\u2013\u2014]$/.test(p)) { if (p) first = true; return p; } const r = capWord(p, first); if (/\p{L}/u.test(p)) first = false; return r; });
        return out.join("");
      }).join("");
      t = t.replace(/([.!?]\s+)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
    }
    /* emoji spam: keep at most 2 emoji */
    let emo = 0;
    t = t.replace(/(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu, (m) => (++emo > 3 ? "" : m));
    t = t.replace(/\s{2,}/g, " ").replace(/\s+([|,.!?])/g, (m, p) => (p === "|" ? " |" : p)).replace(/[\s|\-\u2013\u2014,:;]+$/u, "").replace(/^[\s|\-\u2013\u2014,:;]+/u, "").trim();
    return t || orig;
  }
  
  /* ===== end Build 1231c block ===== */
  var DEAD = new Set(["mhOEJrtTjHY", "rT2KmD4dxOI"].concat(LS.get("jrm_dead", [])));
  function markDeadId(v) { if (!v || DEAD.has(v)) return; DEAD.add(v); var l = LS.get("jrm_dead", []); l.push(v); LS.set("jrm_dead", l.slice(-300)); }
  var SPAM_AUTHOR = /^(yem edits|stories of the bible)$|\bedits?\b|\bquotes?\b|clickbait|motivation daily/i;
  var AI_SLOP = /(^|[^a-z])ai([^a-z]|$)|#ai\w*|a\.i\.|ai[- ]generated|generated (by|with) ai|made with ai|artificial intelligence|chatgpt|midjourney|\bsora\b|runway ?ml|kling|\bveo ?3\b|leonardo ?ai|stable diffusion|deepfake|aijesus|jesusai/i;   /* TA-27: no "Jesus AI" / AI-generated content at all */
  var SPAM_TITLE = /you won'?t believe|must watch|shocking|😱|🤯|\bai art\b|ai generated|quote of the day|#edit\b|#xyzbca|#fyp|💀|#viral/i;
  /* TA-35: Kids (7) is allow-list only. The old KID_OK matched "jr" (Richard Lorenzo Jr.!), plus loose "kids"/"children"/"animation"/"bible stor" titles from adult or unverified channels. */
  var KID_LEARNING_CH = /numberblocks|art for kids hub|peekaboo ?kidz|dr\.? ?binocs|scratch ?garden|nat ?geo ?kids|national geographic kids|homeschool ?pop|scishow ?kids|mystery ?science|mystery ?doug|crash ?course ?kids|khan ?academy ?kids/i;
  var KID_CH = /saddleback ?kids|superbook|crossroads ?kids|veggie ?tales|\bminno\b|beginners ?bible|chosen ?adventures|douglas ?talks|adventures ?in ?odyssey|holy ?sprouts|jingle ?jacqui|little ?acorns|ms\.? ?lettie|little ?lights|chosen ?kids|god'?s ?greenhouse|good ?news ?guys|ms\.? ?janika|miss ?janika|ms\.? ?faith|bible app for kids|youversion kids|paws ?(&|and|n) ?tales|life ?kids|listener ?kids|hillsong ?kids|worship together kids|seeds (family )?kids|seeds family worship|\byancy\b|slugs ?(&|and|n) ?bugs|gizmogo|numberblocks|art for kids hub|peekaboo ?kidz|dr\.? ?binocs|scratch ?garden|nat ?geo ?kids|national geographic kids|homeschool ?pop|scishow ?kids|mystery ?science|mystery ?doug|crash ?course ?kids|khan ?academy ?kids/i;
  var KID_ADULT = /richard lorenzo|\brlj\b|\brroc\b|chop it up|daniel adams|supernatural life|kathryn krick|katheryn|deliverance|warfare|spiritual (battle|warfare)|trauma|marriage|prison|addict|sermon|preach|pastor|podcast|testimon|prophe|end times|demon|horror|smoke shop|drunk|homeless/i;
  var KID_BAD = /depress|anxi|suicid|demon|devil|satan|\bhell\b|\bwar\b|death|dead|\bdie\b|kill|blood|sex|abuse|addict|drug|testimon|prophec|end times|apocal|rapture|💀|edit|horror|scary|fear|crucif|violen|divorce|exorcis|sermon|warfare|alcohol|leviticus|sacrific|consecrat|judgment|wrath|sin\b/i;
  var T1_AUTH = /church|fellowship|baptist|pastor|ministr|parish|cathedral|chapel|billy graham|iam2nd|i am second|ascension|bibleproject|jesus film|superbook|torchlighters|gotquestions|seanmcdowell|sean mcdowell|breakinginthehabit|bryce|casting ?crowns|annewilson|anne wilson|hillsong|elevation|maverick|bethel|york christian|cityview|grace baptist|bible explainer|richard lorenzo|\brroc\b|\brlj\b|chop it up rich|supernatural life|daniel adams|kathryn krick/i;   /* TA-28 Tier 1 */
  var T3_AUTH = /bible shorts|10s bible|versemax|𝐕𝐞𝐫𝐬𝐞|bible flow|daily|edits|quotes|clips|facts|theorist|untold|redeemed|faithspace|what's the time/i;
  var SLOP_CH = /rhymes ?(and|&|n'?) ?praise ?kids|rhymesandpraisekids|echoes ?of ?his ?word/i;   /* TA-30: AI-slop kids channel (@rhymesandpraisekids); TA-28: Echoes of His Word Bible (YouTube AI label) */
  var AI_MUSIC_CH = /(verse in the chorus|epic bible rock|bible goes 1980s|od[eé] bible|·\s*od[eé]\b|kingdom beats|eversung|healing is everything|scripturescape|first faith|\brap bible\b|neon selah|bible in melodies|gospel party playlist|drops for christ|\bnylite\b|hip hop hosanna|psalms to your face|holy ghost rock|dance zion|kingdom culture collective|hymns & harmony with elijah|urbanbeatsmusic|brightfaithradio|chart toppers of zion|every chapter pop|oil & honey|golden hour bars|loud faith radio|riddim & redemption|rust belt revival|loud grace|grace under distortion|\bsuno\b|\budio\b|\bai[- ]?(christian|worship|metal|rock|edm|music|songs?|rap|pop|gospel|hymns?|beats)\b|\bbible in (pop|rap|rock|metal|edm|cinematic)\b|made the whole bible into (rap|rock|metal|edm|pop))/i;   /* TA-39 (?v=1217y): zero AI-generated Christian music channels */
  /* TA-38: Teen (13-17) = curated teen catalog + teen-safe live results from trusted youth/teen channels; no toddler content, no heavy adult topics */
  var TEEN_CH = /dude ?perfect|bibleproject|bible project|the chosen|forrest frank|for king|lecrae|tobymac|brandon lake|impact video|passion ?music|passion|tauren wells|bryce crawford|give me an answer|knechtle|josiah queen|sadie robertson|elevation ?rhythm|elevation|hulvey|\bkb\b|switch youth|\bswitch\b|spoken gospel|life\.?church|crowder|phil wickham|lauren daigle|skillet|thousand foot krutch|disciple|\bred\b|demon ?hunter|stryper|p\.?o\.?d|flyleaf|switchfoot|needtobreathe|third day|capital kings|gawvi|\bnf\b|jesus film|i am second|asked & answered/i;
  var TEEN_BABY = /kids|children|toddler|nursery|veggie ?tales|superbook|saddleback|minno|listener|slugs|gizmogo|cocomelon|cartoon for|for kids|bible app for kids|little lights|torchlighters/i;
  var TEEN_HEAVY = /marriage|divorce|pregnan|sexual|\bsex\b|porn|lust|deliverance|demon(?! ?hunter)|horror|occult|suicide|gore|drunk|alcohol|\bweed\b|dating app|husband|wife|abortion/i;
  var TEEN_PROMO = /trailer|teaser|coming soon|behind the scenes|in the studio|podcast series|reading plan|start class|wrapped|full podcast|interview with|sneak peek|announc/i;
  function teenSafe(v) {
    if (!v) return false;
    if (v.teenCurated || v.music) return true;
    var who = (v.a || "") + " " + (v.h || "") + " " + (v.series || ""), tx = (v.t || "") + " " + who;
    if (SLOP_CH.test(tx) || TEEN_BABY.test(who) || /\bfor kids\b|kids song/i.test(v.t || "")) return false;
    if (TEEN_HEAVY.test(tx) || TEEN_PROMO.test(v.t || "")) return false;
    return TEEN_CH.test(who) || /^teen-/.test(v.sid || "");
  }
  /* TA-38: Adult quality sweep - drop promo/app ads, clickbait listicles, filler greetings, hashtag-only titles, craft/printables and low-effort reposts */
  var ADULT_WEAK_T = /watch @\w+ new video|happy thanksgiving from|bible app that|holds you accountable|can'?t open any app until|number \d+ will|printables|color, cut|karaoke|slowed & reverb|\b8d\b|#substack|spiritual thought of the day|^\s*(#\w+\s*)+$|neuroscience and scripture-backed|books that could change your life/i;
  var FIND_JESUS_PROMO_RE = /\b(can you find jesus|find jesus in|spot jesus|hidden jesus)\b/i;
  var ADULT_WEAK_A = /^(bible streak|blessen|codeinfaith games|soojhboojh|zetalia_printables|mindtick quiz|che & chelly co\.|health, wealth, love, & happiness|krista tressa|faith in jesus)$/i;
  function adultWeak(v) { return !!v && !v.music && (ADULT_WEAK_T.test(v.t || "") || ADULT_WEAK_A.test((v.a || "").trim())); }
  var ATTACK_UI_RE = /\b(false (?:teachers?|prophets?|apostles?|pastors?|preachers?|gospels?|teaching)|fake (?:teachers?|pastors?|prophets?|preachers?)|heresy|heretic\w*|exposes|exposed|call[- ]?outs?|why (?:i|we) (?:don't|dont|do not|no longer|stopped) (?:listen|listening) to)\b|#falseteachers?\b|#heresy\b/i;
  function blocked(v) { if (v && (JR_BLOCK_1231C.has(String(v.v || "")) || JR_BLOCK_1231C.has(String(v.id || "")))) return true; var h = (v.a || "") + " " + (v.t || "") + " " + (v.series || "") + " " + (v.h || ""); return DEAD.has(v.v) || SLOP_CH.test(h) || AI_MUSIC_CH.test(h) || ATTACK_UI_RE.test(v.t || "") || SPAM_AUTHOR.test(v.a || "") || SPAM_TITLE.test(v.t || "") || AI_SLOP.test((v.t || "") + " " + (v.a || "") + " " + (v.series || "") + " " + (v.tags || []).join(" ")); }
  function isKidLearning(v) {
    if (!v) return false;
    return v.kind === "learning" || KID_LEARNING_CH.test((v.a || "") + " " + (v.series || ""));
  }
  function kidSafe(v) {
    if (!v) return false;
    var who = (v.a || "") + " " + (v.h || "") + " " + (v.series || ""), tx = textOf(v) + " " + (v.h || "");
    if (SLOP_CH.test(who + " " + (v.t || "") + " " + (v.series || ""))) return false;
    if (kidsMix() === "100" && isKidLearning(v)) return false;
    if (v.kidCurated) return !KID_BAD.test(v.t || "");
    if (KID_ADULT.test(tx)) return false;
    return KID_CH.test(who) && !KID_BAD.test(tx);
  }
  function netOf(id) { var s = D.votes.scores[id]; return s ? (s.up | 0) - (s.down | 0) : 0; }
  function tierOf(v) {
    var net = netOf(v.id), q = (D.lq[v.id] || [0])[0] || 0, tags = ((v.t || "").match(/#/g) || []).length;
    if (v.type === "clip" || net >= 2) return 1;
    if (net < 0 || T3_AUTH.test(v.a || "") || tags >= 4) return 3;
    if (T1_AUTH.test(v.a || "") || q >= 0.6) return 1;
    return 2;
  }

  /* ---------- live data ---------- */
  var D = { dramaLocal: {}, dramaClips: [], dramaCats: [], fastReady: false, ready: false, reels: [], kidReels: [], kidLocal: {}, clips: [], series: [], rows: [], kidsSeries: [], kidsRows: [], kidParts: [], teenReels: [], teenLocal: {}, teenSeries: [], music: [], musicShorts: [], community: null, communityLocal: {}, communityClips: [], bibleStories: null, bibleLocal: {}, bibleClips: [], kidsBibleClips: [], watchParties: [], partiesFetchedAt: 0, intelBoosts: { boost: {}, demote: {} }, helped: {}, liveChurches: null, liveFetchedAt: 0, pulse: null, pulseFetchedAt: 0, mt: null, mtSearch: [], trends: { daily: [], weekly: [] }, votes: { scores: {}, hidden: [] }, lq: {}, hot: new Set(), pop: {}, full: {} };
  function mapFeedReel(x) {
    var rq = x.reaction || {}, vx = x.verse || {}, vr = rq.ref && rq.quote && rq.quote.en ? { ref: rq.ref, text: rq.quote.en } : (vx.ref && vx.en ? { ref: vx.ref, text: vx.en } : null);
    return { type: "reel", id: x.id, v: x.vidId, t: x.title || "", a: x.author || "", h: x.handle || x.authorUrl || "", theme: x.theme || "", category: x.category || "", vertical: x.vertical !== false, durationSec: x.durationSec || 0, cartoon: x.channel === "cartoons", ts: x.ts || 0, verse: vr, sharedByViewer: !!x.sharedByViewer, sharedBy: x.sharedBy || "", sharedNote: x.sharedNote || "", weeklyHelpful: !!x.weeklyHelpful };
  }
  function applyFeedPayload(F) {
    if (!F || !Array.isArray(F.videos)) return;
    D.reels = F.videos.filter(function (x) { return x.provider === "youtube" && x.vidId && !jrOut1231c(x); }).map(mapFeedReel);   /* Build 1231c */
    if (F.lq) D.lq = F.lq;
    if (F.popular) D.pop = F.popular;
    (F.hot || []).concat(F.hotw || []).forEach(function (id) { D.hot.add(id); });
    D.fastReady = true;
  }
  function applyKidsCurated(KC) {
    if (!KC || D._kidsCuratedLoaded) return;
    D._kidsCuratedLoaded = true;
    D.kidReels = (KC.videos || []).map(function (x) { return { type: "reel", id: "kid:" + x.v, v: x.v, t: x.t || "", a: x.a || "", h: "", theme: x.theme || "", kind: x.kind || "faith", subkind: x.subkind || "stories", ageBand: x.ageBand || "all", cartoon: true, kidCurated: true, ts: 0, verse: x.verse || null }; });
    (KC.series || []).forEach(function (sx) { D.kidLocal[sx.id] = sx; });
    mergeKidSeries();
  }
  function applyTeenCurated(TC) {
    if (!TC || D._teenCuratedLoaded) return;
    D._teenCuratedLoaded = true;
    D.teenReels = (TC.videos || []).map(function (x) { return { type: "reel", id: "teen:" + x.v, v: x.v, t: x.t || "", a: x.a || "", h: "", theme: x.theme || "", ts: 0, verse: x.verse || null, teenCurated: true }; });
    (TC.series || []).forEach(function (sx) { D.teenLocal[sx.id] = sx; var c = Object.assign({}, sx); delete c.episodes; D.teenSeries.push(c); });
    (TC.backendSeries || []).forEach(function (id) { var b = D.series.filter(function (x) { return x.id === id; })[0]; if (b && !D.teenSeries.some(function (y) { return y.id === id; })) D.teenSeries.push(b); });
  }
  /* TA-83 (?b=1223a): Stage 1 critical fast path — ONLY the lightweight initial feed (~28 KB) blocks the first Reel! */
  function getJSONTimeout(p, ms) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} }, ms || 8000);
    return fetch(API + p, ctl ? { signal: ctl.signal } : undefined).then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; }).catch(function () { clearTimeout(to); return null; });
  }
  function showFeedRetryFallback() {
    try {
      var f = document.getElementById("feed");
      if (!f || f.querySelector(".slide") || f.querySelector(".jr-retry-box")) return;
      var box = document.createElement("div");
      box.className = "jr-retry-box";
      box.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:60vh;padding:24px;text-align:center;color:#ffe9a8";
      box.innerHTML = '<div style="font-size:18px;font-weight:700">Taking longer than usual to load</div><div style="font-size:14px;opacity:.85;max-width:300px">Check your connection and tap below to try again.</div><button type="button" style="min-height:44px;padding:10px 22px;border-radius:22px;border:1px solid #ffd45a;background:#f5c542;color:#1a1404;font-weight:800;font-size:15px">↻ Tap to Retry</button>';
      box.querySelector("button").addEventListener("click", function () {
        box.remove();
        getJSONTimeout("feed?limit=30", 10000).then(function (F) {
          if (F && Array.isArray(F.videos) && F.videos.length) { applyFeedPayload(F); try { if (typeof renderFeed === "function") renderFeed(); } catch (e) {} }
          else showFeedRetryFallback();
        });
      });
      f.appendChild(box);
    } catch (e) {}
  }
  var fastFeedP = Promise.race([
    (window.__JR_FEED_P || getJSONTimeout("feed?limit=30", 8000)),
    new Promise(function (res) { setTimeout(function () { res(null); }, 8500); })
  ]).then(function (F) {
    if (F && Array.isArray(F.videos) && F.videos.length) { applyFeedPayload(F); return; }
    return getJSONTimeout("feed?limit=30", 8000).then(function (F2) {
      if (F2 && Array.isArray(F2.videos) && F2.videos.length) { applyFeedPayload(F2); return; }
      setTimeout(showFeedRetryFallback, 300);
    });
  }).catch(function () { setTimeout(showFeedRetryFallback, 300); });
  var kidsFastP = null;
  function ensureKidsFast() {
    if (!kidsFastP) kidsFastP = fetch("kids-curated.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(applyKidsCurated);
    return kidsFastP;
  }
  var teenFastP = null;
  function ensureTeenFast() {
    if (!teenFastP) teenFastP = fetch("teen-curated.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(applyTeenCurated);
    return teenFastP;
  }
  /* TA-83: Stage 2 secondary catalogs — loaded AFTER first Reel plays (Normal mode) or strictly on-demand when opening Series/Music/Search (Data Saver) */
  var secondaryP = null, secondaryScheduled = false;
  function ensureSecondaryData() {
    if (secondaryP) return secondaryP;
    secondaryP = Promise.all([
      getJSON("feed"),
      getJSON("series"),
      getJSON("series/clips"),
      getJSON("trends"),
      getJSON("votes"),
      getJSON("series?audience=kids"),
      ensureKidsFast(),
      ensureTeenFast(),
      fetch("music-curated.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("music-series.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("community-series.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      getJSON("helped"),
      fetch("bible-stories.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      getJSON("intel/boosts"),
      fetch("dramas-movies.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("filipino-pack.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      getJSON("filipino"),
      fetch("ph-dialects.json?v=" + BUILD).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (r) {
      var F = r[0] || {}, Sx = r[1] || {}, C = r[2] || {}, T = r[3] || {}, V = r[4] || {}, K = r[5] || {};
      if (F && Array.isArray(F.videos) && F.videos.length) applyFeedPayload(F);
      D.clips = (C.clips || []).map(function (c) { return { type: "clip", id: c.id, v: c.v, start: c.start | 0, end: c.end | 0, t: c.t, a: c.channel, series: c.series, sid: c.sid, n: c.n, m: c.m, tags: c.tags || [], hot: !!c.hot, verse: epVerse(c.verse) }; });
      D.series = (Sx.series || []).map(relabelWorshipPlaylist); D.rows = Sx.rows || []; D.hero = Sx.hero;
      D.kidsSeries = K.series || []; D.kidsRows = K.rows || [];
      mergeKidSeries();
      var MC = r[8] || {};
      D.music = (MC.videos || []).map(function (x) { return { type: "reel", id: "music:" + x.v, v: x.v, t: x.t || "", a: x.a || "", h: "", theme: "music worship " + (x.tags || []).join(" "), g: x.g || "", ts: 0, verse: x.verse || null, music: true, tier: 1 }; });
      if (D.music.length) {
        var mg = {}; D.music.forEach(function (m, i) { var k = m.g === "metal" ? "rock" : m.g; (mg[k] = mg[k] || []).push(i); });
        var GL = { rock: "Rock & Hard Rock", dance: "Dance / EDM", pop: "Pop", "hip hop": "Hip-Hop", worship: "Worship" };
        Object.keys(GL).forEach(function (k) {
          if (!mg[k] || mg[k].length < 3) return;
          var eps = mg[k].map(function (i) { var m = D.music[i]; return { v: m.v, t: m.t, start: 0, end: 0, verse: m.verse && m.verse.ref, a: m.a }; });
          var id = "music-" + k.replace(/\s+/g, "-");
          D.teenLocal[id] = { id: id, title: "Christian Music: " + GL[k], channel: "Christian Music · All Genres", count: eps.length, episodes: eps, musicSeries: true };
          var card = { id: id, title: "Christian Music: " + GL[k], channel: "Christian Music · All Genres", count: eps.length, poster: thumbOf(eps[0].v), row: "worship", local: true };
          D.series.push(card); D.teenSeries.push(card);
        });
      }
      var MS = r[9] || {};
      if (MS.playlists && MS.tracks) {
        D.mt = MS; var seenT = {};
        MS.playlists.forEach(function (pl) {
          var eps = (pl.tracks || []).filter(function (v) { return MS.tracks[v]; }).map(function (v) { var t = MS.tracks[v]; return { v: v, t: t.t, start: 0, end: 0, verse: t.verse && t.verse.ref, a: t.a }; });
          if (!eps.length) return;
          D.teenLocal[pl.id] = { id: pl.id, title: pl.title, channel: pl.sub || "Christian Music", count: eps.length, episodes: eps, musicSeries: true, musicTab: true, kind: pl.kind || "mix" };
          eps.forEach(function (e) {
            if (seenT[e.v]) return; seenT[e.v] = 1;
            var t = MS.tracks[e.v];
            D.mtSearch.push({ type: "reel", id: "mt:" + e.v, v: e.v, t: t.t || "", a: t.a || "", h: "", theme: "music christian music " + (t.g || "") + " " + pl.title + " " + (pl.chips || []).join(" "), g: t.g || "", ts: 0, verse: t.verse || null, music: true, tier: 1 });
          });
        });
        D.mtSearch.forEach(function (m) {
          var chips = {}; MS.playlists.forEach(function (pl) { if ((pl.tracks || []).indexOf(m.v) >= 0) { (pl.chips || []).concat([pl.shelf]).forEach(function (c) { chips[c] = 1; }); m.theme += " " + pl.title; } });
          m.mtChips = Object.keys(chips);
        });
      }
      if (MS.chorusShorts && MS.tracks && MS.playlists) {
        var plMap = {}; MS.playlists.forEach(function (pl) { plMap[pl.id] = pl; });
        D.musicShorts = MS.chorusShorts.filter(function (x) { return x && MS.tracks[x.v] && plMap[x.sid]; }).map(function (x) {
          var t = MS.tracks[x.v], pl = plMap[x.sid];
          return { type: "reel", id: "ms:" + x.v, v: x.v, start: x.start | 0, end: x.end | 0, t: t.t || "", a: t.a || "", h: "", theme: "music christian music " + (t.g || "") + " " + pl.title + " " + (pl.chips || []).join(" "), g: t.g || "", ts: 0, verse: t.verse || null, music: true, isMusicShort: true, musicSeriesId: pl.id, musicSeriesTitle: pl.title, trackIdx: x.idx | 0, tier: 1 };
        });
      }
      if (MS.kids && MS.kids.songs && MS.kids.songs.length) {
        D.kidLocal[MS.kids.id] = { id: MS.kids.id, title: MS.kids.title, channel: "Listener Kids", count: MS.kids.songs.length, musicTab: true, kind: "kids", episodes: MS.kids.songs.map(function (e) { return { v: e.v, t: e.t, start: 0, end: 0, verse: e.verse }; }) };
      }
      D.trends = { daily: T.daily || [], weekly: T.weekly || [] };
      D.trends.daily.concat(D.trends.weekly).forEach(function (x) { if (x.k === "reel") D.hot.add(x.id); });
      if (V && V.scores) D.votes = { scores: V.scores, hidden: V.hidden || [] };
      if (V && V.amens) D.amens = V.amens;   /* TA-86 item 3 */
      try { refreshRails(); } catch (e) {}
      var CS = r[10] || null;
      if (CS && Array.isArray(CS.series)) {
        D.community = CS;
        CS.series.forEach(function (sx) {
          var norm = Object.assign({}, sx, { count: (sx.episodes || []).length });
          D.communityLocal[sx.id] = norm;
          (sx.episodes || []).forEach(function (e, i) {
            var rs = (e.reelStart | 0) || 30, re = (e.reelEnd | 0) || (rs + 45);
            D.communityClips.push({ type: "clip", id: "cs:" + sx.id + ":" + i, v: e.v, start: rs, end: re, t: e.t || sx.title, a: e.a || sx.channel, series: sx.title, sid: sx.id, n: i + 1, m: sx.episodes.length, tags: [sx.shelf || "community"], hot: true, audience: sx.audience || "adult", verse: epVerse(e.verse) });
          });
        });
      }
      var HL = r[11] || null;
      if (HL && HL.counts) { D.helped = HL.counts; try { refreshRails(); } catch (e) {} }
      var BS = r[12] || null;
      if (BS && Array.isArray(BS.series)) {
        D.bibleStories = BS;
        BS.series.forEach(function (sx) {
          var norm = Object.assign({}, sx, { count: (sx.episodes || []).length });
          D.bibleLocal[sx.id] = norm;
          (sx.episodes || []).forEach(function (e, i) {
            var rs = (e.reelStart | 0) || 20, re = (e.reelEnd | 0) || (rs + 45);
            var clip = { type: "clip", id: "bs:" + sx.id + ":" + i, v: e.v, start: rs, end: re, t: e.t || sx.title, a: e.a || sx.channel, series: sx.title, sid: sx.id, n: i + 1, m: sx.episodes.length, tags: ["bible", "stories", sx.shelf || "bible_stories"], hot: true, audience: sx.audience || "adult_teen", cartoon: sx.audience === "kids", verse: epVerse(e.verse) };
            if (sx.audience === "kids") D.kidsBibleClips.push(clip);
            else D.bibleClips.push(clip);
          });
        });
      }
      var IB = r[13] || null;
      if (IB && IB.ok) {
        var bm = {}, dm = {};
        (IB.boost || []).forEach(function (id, idx) { bm[id] = Math.max(1, 60 - idx); });
        (IB.demote || []).forEach(function (id) { dm[id] = 1; });
        var LW = IB.learned || {};
        D.intelBoosts = { boost: bm, demote: dm, qualityW: (LW.qualityW >= 0.75 && LW.qualityW <= 1.25) ? LW.qualityW : 1, seriesW: (LW.seriesW >= 0.5 && LW.seriesW <= 1.5) ? LW.seriesW : 1 };   /* TA-85 */
        var rt = {}; (Array.isArray(LW.retire) ? LW.retire : (IB.retire || [])).forEach(function (id) { if (typeof id === "string") rt[id] = 1; }); D.intelBoosts.retire = rt;   /* TA-86 items 1 + 8 */
        var rs = {}; if (IB.resp && typeof IB.resp === "object") for (var rk in IB.resp) { var rv = +IB.resp[rk]; if (isFinite(rv)) rs[rk] = Math.max(-4, Math.min(4, rv)); }
        D.intelBoosts.resp = rs;   /* TA-86 items 5 + 10 */
      }
      var DM = r[14] || null;
      if (DM && Array.isArray(DM.items)) {
        D.dramaCats = DM.categories || [];
        DM.items.forEach(function (m) {
          if (!m || !/^[\w-]{11}$/.test(m.v || "") || !/^dm-/.test(m.id || "")) return;
          var sl = (m.slices || []).slice(0, 3);
          var eps = sl.map(function (c, i) { return { v: m.v, t: c.hook || m.title, start: c.start | 0, end: c.end | 0, cid: "dm:" + m.v + ":" + i, dramaSlice: true }; });
          eps.push({ v: m.v, t: (m.kind === "series_ep" ? "Watch Full Episode: " : "Watch Full Movie: ") + m.title, start: 0, end: 0, cid: "dm:" + m.v + ":full", fullMovie: true });
          var sx = { id: m.id, title: m.title, channel: m.channel || "", poster: "https://i.ytimg.com/vi/" + m.v + "/hqdefault.jpg", count: eps.length, episodes: eps, audience: "adult", dramaMovie: true, category: m.category, kind: m.kind, summary: m.summary || "", fullLabel: m.kind === "series_ep" ? "Watch Full Episode" : "Watch Full Movie", durationSec: m.durationSec | 0, lang: m.lang || "" };
          D.dramaLocal[m.id] = sx;
          if (m.shelfOnly) return;
          sl.forEach(function (c, i) {
            D.dramaClips.push({ type: "clip", id: "dm:" + m.v + ":" + i, v: m.v, start: c.start | 0, end: c.end | 0, t: c.hook || m.title, a: m.channel || "", series: m.title, sid: m.id, n: i + 1, m: eps.length, tags: ["drama", "movie", m.category || ""], dramaSlice: true, category: m.category, tier: 1 });
          });
        });
      }
      (function () {
        var FP = r[15] || null, FC = r[16] && r[16].ok ? r[16] : null;
        if (!FP && !FC) return;
        var okV = function (v) { return /^[\w-]{11}$/.test(v || ""); };
        var stories = ((FP && FP.stories) || []).concat((FC && FC.stories) || []);
        stories.forEach(function (m) {
          if (!m || !okV(m.v)) return;
          var id = "dm-" + m.v; if (D.dramaLocal[id]) return;
          var sl = (m.slices && m.slices.length ? m.slices : [{ start: 25, end: 110 }, { start: 115, end: 200 }, { start: 205, end: 290 }]).slice(0, 3);
          var eps = sl.map(function (c, i) { return { v: m.v, t: c.hook || m.title, start: c.start | 0, end: c.end | 0, cid: "dm:" + m.v + ":" + i, dramaSlice: true }; });
          eps.push({ v: m.v, t: "Watch Full Episode: " + m.title, start: 0, end: 0, cid: "dm:" + m.v + ":full", fullMovie: true });
          D.dramaLocal[id] = { id: id, title: m.title, channel: m.channel || "CBN Asia", poster: "https://i.ytimg.com/vi/" + m.v + "/hqdefault.jpg", count: eps.length, episodes: eps, audience: "adult", dramaMovie: true, category: "Filipino Real-Life Stories", kind: "series_ep", summary: m.summary || "", fullLabel: "Watch Full Episode", lang: "tl" };
        });
        if (D.dramaCats.indexOf("Filipino Real-Life Stories") < 0) D.dramaCats.push("Filipino Real-Life Stories");
        var tlReels = (FP && Array.isArray(FP.reels)) ? FP.reels : [];
        D.tlReels = tlReels.filter(function (x) { return x && okV(x.v); }).map(function (x) {
          return { type: "reel", id: "tl:" + x.v, v: x.v, t: x.t || "", a: x.a || "Filipino Ministry", h: "", theme: "hope", vertical: true, durationSec: x.dur || 0, lang: "tl", ts: Date.now() };
        });
        /* Build 1231c: Spanish / Telugu / Hindi Reels moved out of default English Reels into opt-in packs */
        ["es", "te", "hi"].forEach(function (lc) {
          var arr = (FP && Array.isArray(FP[lc + "Reels"])) ? FP[lc + "Reels"] : [];
          D[lc + "Reels"] = arr.filter(function (x) { return x && okV(x.v); }).map(function (x) {
            return { type: "reel", id: lc + ":" + x.v, v: x.v, t: x.t || "", a: x.a || "", h: "", theme: "hope", vertical: true, durationSec: x.dur || 0, lang: lc, ts: Date.now() };
          });
        });
        var tlSeries = (FP && Array.isArray(FP.series)) ? FP.series : [];
        tlSeries.forEach(function (s) {
          if (!s || !s.id || !Array.isArray(s.episodes) || !s.episodes.length) return;
          var eps = s.episodes.filter(function (e) { return e && okV(e.v); }).map(function (e, idx) {
            return { v: e.v, t: e.t || s.title, a: e.a || s.channel || "", start: 0, end: 0, cid: s.id + ":" + idx };
          });
          if (!eps.length) return;
          D.dramaLocal[s.id] = { id: s.id, title: s.title, channel: s.channel || eps[0].a || "Filipino Ministry", poster: "https://i.ytimg.com/vi/" + eps[0].v + "/hqdefault.jpg", count: eps.length, episodes: eps, audience: "adult", dramaMovie: true, category: "Filipino Real-Life Stories", kind: "series_ep", lang: "tl", shelfOnly: true };
        });
        var base = (FP && FP.music && FP.music.tracks) || [];
        var extra = (FC && FC.music) || [];
        var seenM = {}, tracks = [];
        base.concat(extra).forEach(function (t) { if (t && okV(t.v) && !seenM[t.v]) { seenM[t.v] = 1; tracks.push(t); } });
        if (tracks.length) {
          var mt = tracks.map(function (t) { return { v: t.v, t: t.t || "", start: 0, end: 0, a: t.a || "" }; });
          D.teenLocal["mt-tagalog-worship"] = { id: "mt-tagalog-worship", title: "Filipino Worship", channel: (FP && FP.music && FP.music.sub) || "Official Filipino worship", count: mt.length, episodes: mt, musicSeries: true, musicTab: true, kind: "mix", tagalogWorship: true };
          D.tagalogWorship = mt;
        }
        var sbBase = (FP && FP.superbook && FP.superbook.episodes) || [];
        var sbExtra = (FC && FC.superbook) || [];
        var seenS = {}, eps2 = [];
        sbBase.concat(sbExtra).forEach(function (e) { if (e && okV(e.v) && !seenS[e.v]) { seenS[e.v] = 1; eps2.push({ v: e.v, t: e.t || "Superbook Filipino", start: 0, end: 0, a: "Batang Superbook" }); } });
        if (eps2.length) D.kidLocal["kids-superbook-tagalog"] = { id: "kids-superbook-tagalog", title: "Superbook Filipino", channel: "Batang Superbook", poster: "https://i.ytimg.com/vi/" + eps2[0].v + "/hqdefault.jpg", count: eps2.length, episodes: eps2, audience: "kids", row: "stories", kind: "faith", local: true, superbookTagalog: true };
      })();
      (function () {
        var PD = r[17] || null, FC = r[16] && r[16].ok ? r[16] : null;
        if (!PD) return;
        var okV = function (v) { return /^[\w-]{11}$/.test(v || ""); };
        (PD.films || []).forEach(function (m) {
          if (!m || !okV(m.v)) return;
          var id = "dm-" + m.v; if (D.dramaLocal[id]) return;
          var sl = (m.slices || []).slice(0, 3);
          var eps = sl.map(function (c, i) { return { v: m.v, t: c.hook || m.title, start: c.start | 0, end: c.end | 0, cid: "dm:" + m.v + ":" + i, dramaSlice: true }; });
          eps.push({ v: m.v, t: "Watch Full Movie: " + m.title, start: 0, end: 0, cid: "dm:" + m.v + ":full", fullMovie: true });
          D.dramaLocal[id] = { id: id, title: m.title, channel: m.channel || "Jesus Film Project", poster: "https://i.ytimg.com/vi/" + m.v + "/hqdefault.jpg", count: eps.length, episodes: eps, audience: "adult", dramaMovie: true, category: "Philippine Dialects", kind: "movie", summary: m.summary || "", fullLabel: "Watch Full Movie", durationSec: m.durationSec | 0, lang: m.dialect, dialect: m.dialect, dialectLabel: m.label, shelfOnly: true };
        });
        var mkPl = function (id, title, sub, tracks, dialect) {
          if (!tracks.length) return;
          D.teenLocal[id] = { id: id, title: title, channel: sub, count: tracks.length, episodes: tracks, musicSeries: true, musicTab: true, kind: "mix", dialectMusic: dialect };
        };
        var seen = {}, byD = { bisaya: [], ilocano: [], kapampangan: [] };
        ["bisaya", "ilocano", "kapampangan"].forEach(function (dia) {
          ((PD.music && PD.music[dia]) || []).concat(((FC && FC.dialects && FC.dialects[dia]) || [])).forEach(function (t) {
            if (t && okV(t.v) && !seen[t.v]) { seen[t.v] = 1; byD[dia].push({ v: t.v, t: t.t || "", start: 0, end: 0, a: t.a || "" }); }
          });
        });
        D.dialectMusic = byD;
        mkPl("mt-bisaya-worship", "Bisaya Worship", "Official Bisaya / Cebuano artists", byD.bisaya, "bisaya");
        mkPl("mt-ilocano-worship", "Ilocano Worship", "ANCLA Gospel Music Singers", byD.ilocano, "ilocano");
        mkPl("mt-kapampangan-hymns", "Kapampangan Hymns", "MayapAAnak", byD.kapampangan, "kapampangan");
        var sb = ((PD.kids && PD.kids.bisaya) || []).concat((FC && FC.superbookBisaya) || []);
        var seenS = {}, epsB = [];
        sb.forEach(function (e) { if (e && okV(e.v) && !seenS[e.v]) { seenS[e.v] = 1; epsB.push({ v: e.v, t: e.t || "Superbook Bisaya", start: 0, end: 0, a: "Batang Superbook" }); } });
        if (epsB.length) D.kidLocal["kids-superbook-bisaya"] = { id: "kids-superbook-bisaya", title: "Superbook Bisaya", channel: "Batang Superbook", poster: "https://i.ytimg.com/vi/" + epsB[0].v + "/hqdefault.jpg", count: epsB.length, episodes: epsB, audience: "kids", row: "stories", kind: "faith", local: true, superbookBisaya: true };
        D.dialectLive = ((PD.live) || []).concat((FC && FC.dialectChurches) || []);
      })();
      D.ready = true;
      /* Quietly extend Reels tail if user is on Reels without interrupting the active playing video */
      if (P && !PL.ctx && curTab === "reels" && PL.items && PL.items.length < 40) {
        try { refreshTail(); } catch (e) {}
      }
    });
    return secondaryP;
  }
  function scheduleSecondaryData() {
    if (secondaryScheduled || secondaryP || isDataSaver()) return;
    secondaryScheduled = true;
    setTimeout(function () { if (!isDataSaver()) ensureSecondaryData(); }, 2500);
  }
  /* kid-safe Series parts woven into the Kids feed (fetched once, only for a kids profile) */
  var kidPartsP = null;
  function loadKidParts() {
    if (kidPartsP) return kidPartsP;
    kidPartsP = ensureSecondaryData().then(function () {
      return Promise.all(D.kidsSeries.filter(function (s) { return s.id !== "torchlighters"; }).slice(0, 8).map(function (s) { return getSeries(s.id, true); }));
    }).then(function (list) {
      var out = [];
      list.forEach(function (s) { if (!s) return; s.episodes.slice(0, 4).forEach(function (e, i) { out.push(partItem(s, e, i, true)); }); });
      D.kidParts = out.filter(function (x) { return !blocked(x) && kidSafe(x); });
    });
    return kidPartsP;
  }
  /* TA-35: Kids Series = backend kids catalog (if any) + curated local kids series; Torchlighters (animated heroes) comes from the general catalog */
  function mergeKidSeries() {
    var have = {}; D.kidsSeries.forEach(function (x) { have[x.id] = 1; });
    Object.keys(D.kidLocal).forEach(function (id) { if (!have[id]) { var c = Object.assign({}, D.kidLocal[id]); delete c.episodes; D.kidsSeries.push(c); have[id] = 1; } });
    var tl = D.series.filter(function (x) { return x.id === "torchlighters"; })[0];
    if (tl && !have.torchlighters) D.kidsSeries.push(tl);
  }
  function getSeries(id, kids) {
    var key = (kids ? "k:" : "a:") + id;
    if (D.full[key]) return Promise.resolve(D.full[key]);
    if (kids && D.kidLocal[id]) { D.full[key] = D.kidLocal[id]; return Promise.resolve(D.kidLocal[id]); }
    if (D.teenLocal[id]) { D.full[key] = D.teenLocal[id]; return Promise.resolve(D.teenLocal[id]); }
    if (D.dramaLocal[id]) { if (kids || (P && P.kids) || isTeen()) return Promise.resolve(null); D.full[key] = D.dramaLocal[id]; return Promise.resolve(D.dramaLocal[id]); }   /* TA-67: adult-only dramas & movies */
    if (D.bibleLocal[id]) { var bsx = D.bibleLocal[id]; if ((kids && bsx.audience === "kids") || (!kids && bsx.audience !== "kids")) { D.full[key] = bsx; return Promise.resolve(bsx); } }
    if (!kids && D.communityLocal[id]) { if (!isTeen() || D.communityLocal[id].audience !== "adult") { D.full[key] = D.communityLocal[id]; return Promise.resolve(D.communityLocal[id]); } }
    if (kids && id === "torchlighters") {
      kids = false;
      return getJSON("series/torchlighters").then(function (d) { if (d && d.series && d.series.episodes) { var c = Object.assign({}, d.series); c.episodes = c.episodes.filter(function (e) { return !/end of an era|trailer|teaser|behind the scenes/i.test(e.t || ""); }); D.full[key] = c; return c; } return null; });   /* TA-38: drop the "End of an Era" announcement from Kids */
    }
    return getJSON("series/" + encodeURIComponent(id) + (kids ? "?audience=kids" : "")).then(function (d) { if (d && d.series && d.series.episodes) { D.full[key] = relabelWorshipPlaylist(d.series); return d.series; } return null; });
  }
  /* TA-30: Series parts carry their own connected verse (seed "verse" ref); the verse text is filled from the WEB Bible on screen */
  var VT = {};
  function epVerse(ref) { if (!ref) return null; if (typeof ref === "object" && ref.ref) return { ref: ref.ref, text: ref.text || VT[ref.ref] || "" }; if (typeof ref !== "string") return null; return { ref: ref, text: VT[ref] || "" }; }
  function fillVerses(scope) {
    var root = scope || feedEl;
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(".vline[data-fill]").forEach(function (b) {
      var ref = b.dataset.ref, p = window.JRVerses && JRVerses.parse(ref); b.removeAttribute("data-fill"); if (!p || !p.v1) return;
      JRVerses.load(p.b).then(function (d) {
        var ch = d.c[p.c - 1]; if (!ch) return; var t = ch.slice(p.v1 - 1, p.v2).join(" ").trim(); if (!t) return; VT[ref] = t;
        var e = b.querySelector(".vtxt"); if (e) e.innerHTML = vtxtHTML(t); tuneVerses();
      }).catch(function () {});
    });
  }
  /* TA-104 (Dec 25, 2026): the two York Christian Fellowship "Sunday Worship" playlists hold other artists' songs. Keep both,
   * label the playlist honestly and credit each song to the YouTube channel that uploaded it (share text, player, cards). */
  var WORSHIP_PLAYLIST_LABEL = "Worship Playlist \u00b7 Curated by York Christian Fellowship";
  var WORSHIP_PLAYLIST_CREDITS = {
    "sunday-worship-1-17-21": { nWqyG72hEw0: "Bethel Music", tjEKkwBZaio: "The Belonging Co", KwX1f2gYKZ4: "Elevation Worship", "-PUYkZIDtuE": "Jesus Culture", XckLU0JzZiY: "Bethel Music" },
    "sunday-worship-6-6-21": { KBNbQwIuWgI: "Jesus Image", "1ozGKlOzEVc": "Hillsong Worship", "0JAe1godsMY": "Bethel Music", SIS0ToE3Pl8: "Jesus Image", e13_fqkVQDU: "Housefires", ivUb1K0B0zE: "Jesus Image" }
  };
  function relabelWorshipPlaylist(s) {
    var credits = s && WORSHIP_PLAYLIST_CREDITS[s.id];
    if (!credits) return s;
    s.channel = WORSHIP_PLAYLIST_LABEL; s.curator = "York Christian Fellowship"; s.channelId = "";
    if (Array.isArray(s.episodes)) s.episodes.forEach(function (e) { if (e && !e.ch) e.ch = credits[e.v] || "Worship Playlist"; });
    return s;
  }
  function partItem(s, e, i, kids) {
    return { type: "clip", id: "s:" + s.id + ":" + i, v: e.v, start: e.dramaSlice ? (e.start | 0) : 0, end: e.dramaSlice ? (e.end | 0) : 0, t: e.t || s.title, a: e.ch ? e.ch : (e.a && s.musicSeries ? e.a : s.channel), series: s.title, sid: s.id, n: i + 1, m: s.episodes.length, tags: e.tags || [], kidSeries: !!kids, dramaSlice: !!e.dramaSlice, fullMovie: !!e.fullMovie, verse: epVerse(e.verse), donate: s.donate && /^https:\/\//.test(s.donate.url || "") ? s.donate : null };
  }
  function seriesList() {
    if (P && P.kids) return kidsMix() === "100" ? D.kidsSeries.filter(function (s) { return s.kind !== "learning" && !KID_LEARNING_CH.test((s.channel || "") + " " + (s.title || "")); }) : D.kidsSeries;
    if (isTeen()) return D.teenSeries;
    return D.series.filter(function (sx) { return !(sx && (sx.audience === "kids" || sx.kids || isKidsContent({ a: sx.channel, t: sx.title, v: "" }))); });   /* Build 1231f: no kids series for adults */
  }
  function weaveSeriesMoments(base, n) {
    var sm = D.seriesMoments || [];
    if (!sm.length) return base;
    var have = {}; base.forEach(function (v) { if (v && v.id) have[v.id] = 1; });
    var pool = sm.filter(function (x) { return x && x.v && !have[x.id]; });
    if (!pool.length) return base;
    var out = [], k = 0;
    base.forEach(function (v, i) {
      out.push(v);
      if ((i + 1) % n === 0 && k < pool.length) {
        var m = Object.assign({ type: "clip", tier: 1, lanes: ["hope", "testimony"], verse: epVerse(pool[k].verse) }, pool[k]);
        out.push(m);
        k++;
      }
    });
    return out;
  }
  (function loadSeriesMoments() {
    fetch("series-moments.json?b=1231q").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && Array.isArray(d.items) && d.items.length) {
        D.seriesMoments = d.items;
        if (!PL.ctx && PL.items && PL.items.length && !PL.items.some(function (x) { return x && x.isSeriesMoment; })) {
          /* Gently insert upcoming Series moments after the currently playing slide so we never interrupt active playback */
          var curIdx = Math.max(0, PL.active | 0);
          var sm = d.items;
          var pos = curIdx + 2;
          for (var j = 0; j < Math.min(8, sm.length) && pos < PL.items.length; j++, pos += 5) {
            var m = Object.assign({ type: "clip", tier: 1, lanes: ["hope", "testimony"], verse: epVerse(sm[j].verse) }, sm[j]);
            PL.items[pos] = m;
            var oldEl = feedEl && feedEl.children && feedEl.children[pos];
            if (oldEl) {
              var tmp = document.createElement("div");
              tmp.innerHTML = slideHTML(m, pos);
              if (tmp.firstElementChild) feedEl.replaceChild(tmp.firstElementChild, oldEl);
            }
          }
        }
      }
    }).catch(function () {});
  })();
  function reelPool() {
    if (P && P.kids) return D.kidReels.slice();
    if (isTeen()) return weaveSeriesMoments(weaveMusic(D.teenReels, 3), 5);
    return weaveSeriesMoments(weaveMusic(D.reels, 6), 5);
  }
  /* TA-38: weave curated music tracks into Adult/Teen reels: one track every n reels, rotating genres */
  function weaveMusic(base, n) {
    if (!D.music.length) return base;
    var have = {}; base.forEach(function (v) { have[v.v] = 1; });
    var m = D.music.filter(function (x) { return !have[x.v]; }), out = [], k = 0;
    base.forEach(function (v, i) { out.push(v); if ((i + 1) % n === 0 && k < m.length) out.push(m[k++]); });
    while (k < m.length) out.push(m[k++]);
    return out;
  }

  /* ---------- ranking ---------- */
  function trainLanes(lanes, amt) { (lanes || []).forEach(function (l) { S.w[l] = clamp((S.w[l] || 0) + amt, -10, 40); }); save(); }
  function scoreOf(v) {
    var w = 0; (v.lanes || []).forEach(function (l) { w += S.w[l] || 0; });
    var q = (D.lq[v.id] || [0])[0] || 0, p = D.pop[v.id] || {};
    return (4 - v.tier) * 10 + w * 1.6 + respOf(v) * 2 + q * 8 * ((P && P.kids) ? 1 : ((D.intelBoosts && D.intelBoosts.qualityW) || 1)) + (D.hot.has(v.id) ? 6 : 0)   /* TA-85: cron-learned quality weight (bounded 0.75..1.25, not Kids) */ + netOf(v.id) * 2 + Math.min(4, (p.completes || 0)) - (S.seen[v.id] ? 14 : 0) + Math.random() * 6;
  }
  function isTrending(v) { var p = D.pop[v.id] || {}; return D.hot.has(v.id) || v.hot || (p.views || 0) >= 3 || netOf(v.id) >= 1; }
  function inLane(v, lane) { return lane === "foryou" || (lane === "trending" ? isTrending(v) : (v.lanes || []).indexOf(lane) >= 0); }
  /* Build 1231f: kids content never shows for adult profiles, except when an adult searches for it explicitly. */
  var KIDS_SRC_RE = /superbook|veggie ?tales|saddleback ?kids|minno|listener ?kids|cedarmont|slugs ?(&|and|n) ?bugs|good news guys|god'?s ?greenhouse|life ?kids|beginners ?bible|crossroads ?kids|chosen ?adventures|douglas ?talks|adventures ?in ?odyssey|little lights|holy sprouts|jingle jacqui|chosen kids|little acorns|ms\.? ?janika|sunday school with|ms\.? ?faith|jack hartmann|bible app for kids|paws ?(&|and|n) ?tales|hillsong ?kids|worship together kids|seeds (family )?kids|yancy|gizmogo|torchlighters/i;
  var KIDS_TITLE_RE = /for kids|kids'? (songs?|bible|worship|cartoon)|bible songs for kids|nursery rhymes|toddler/i;
  var KIDS_IDS = null;
  function kidsIdSet() {
    if (KIDS_IDS) return KIDS_IDS;
    KIDS_IDS = {};
    try {
      [].concat(D.kidReels || [], D.kidsBibleClips || [], D.kidParts || []).forEach(function (x) { if (x && x.v) KIDS_IDS[x.v] = 1; });
      Object.keys(D.kidLocal || {}).forEach(function (k) { var sx = D.kidLocal[k]; ((sx && sx.episodes) || []).forEach(function (e) { var id = Array.isArray(e) ? e[0] : (e && e.v); if (id) KIDS_IDS[id] = 1; }); });
    } catch (e) {}
    try { (window.JR_TV_KIDS_IDS || []).forEach(function (id) { KIDS_IDS[id] = 1; }); } catch (e) {}
    return KIDS_IDS;
  }
  function isKidsContent(v) {
    if (!v) return false;
    if (v.kids || v.kidCurated || v.madeForKids || v.audience === "kids") return true;
    var who = (v.a || "") + " " + (v.h || "") + " " + (v.series || "") + " " + (v.channel || "");
    if (KIDS_SRC_RE.test(who)) return true;
    if (KIDS_TITLE_RE.test(v.t || "")) return true;
    if (v.v && kidsIdSet()[v.v]) return true;
    return false;
  }
  window.JRIsKidsContent = isKidsContent;
  function okForProfile(v, allowKids) {
    var hid = D.votes.hidden.indexOf(v.id) >= 0;
    if (blocked(v) || S.hidden[v.id] || S.down[v.id] || hid) return false;
    if (P.kids) return kidSafe(v);
    if (!allowKids && !isTeen() && isKidsContent(v)) return false;
    if (isTeen()) return teenSafe(v);
    return !adultWeak(v);
  }
  function rotateBy(arr, keyFn) {
    var buckets = {}, keys = [];
    arr.forEach(function (x) { var k = keyFn(x) || "_"; if (!buckets[k]) { buckets[k] = []; keys.push(k); } buckets[k].push(x); });
    var out = [], more = true;
    while (more) { more = false; keys.forEach(function (k) { var it = buckets[k].shift(); if (it) { out.push(it); more = true; } }); }
    return out;
  }
  function pickNextNonRepeat(queue, lastKey, keyFn) {
    if (!queue.length) return null;
    for (var i = 0; i < queue.length; i++) {
      if (!lastKey || keyFn(queue[i]) !== lastKey) return queue.splice(i, 1)[0];
    }
    return queue.shift();
  }
  /* ---------- TA-51 / TA-136: 7-day Seen-reel freshness (helped/shared exempt, never loops back to start) ---------- */
  var SEEN_REELS_KEY = "jr_seen_reels_v1", KEEP_REELS_KEY = "jr_keep_reels_v1", LAST_FIRST_KEY = "jr_last_first_reel_v1";
  var SEEN_TTL_MS = 7 * 86400000;
  function getKeepReels() {
    var k = LS.get(KEEP_REELS_KEY, {});
    return (k && typeof k === "object" && !Array.isArray(k)) ? k : {};
  }
  function markReelKeep(v) {
    if (!v) return;
    var k = getKeepReels(), now = Date.now();
    if (v.id) k[v.id] = now;
    if (v.v) k[v.v] = now;
    var keys = Object.keys(k);
    if (keys.length > 400) {
      keys.sort(function (a, b) { return (k[b] || 0) - (k[a] || 0); });
      var trimmed = {};
      keys.slice(0, 400).forEach(function (x) { trimmed[x] = k[x]; });
      k = trimmed;
    }
    LS.set(KEEP_REELS_KEY, k);
  }
  function getSeenReels() {
    var m = LS.get(SEEN_REELS_KEY, {});
    if (!m || typeof m !== "object" || Array.isArray(m)) return {};
    var now = Date.now(), out = {}, pruned = false;
    Object.keys(m).forEach(function (k) {
      if (now - (m[k] || 0) <= SEEN_TTL_MS) out[k] = m[k];
      else pruned = true;
    });
    if (pruned) LS.set(SEEN_REELS_KEY, out);
    return out;
  }
  function markReelSeen(v) {
    if (!v || v.type === "vibe" || v.type === "end" || v.type === "party") return;
    var id = v.id || v.v;
    if (!id) return;
    var m = getSeenReels(), now = Date.now();
    m[id] = now;
    if (v.v && v.v !== id) m[v.v] = now;
    var keys = Object.keys(m);
    if (keys.length > 2000) {
      keys.sort(function (a, b) { return (m[b] || 0) - (m[a] || 0); });
      var trimmed = {};
      keys.slice(0, 2000).forEach(function (k) { trimmed[k] = m[k]; });
      m = trimmed;
    }
    LS.set(SEEN_REELS_KEY, m);
  }
  function isReelSeen(v, seenMap) {
    if (!v || !seenMap) return false;
    var keep = getKeepReels();
    if (keep[v.id] || (v.v && keep[v.v])) return false;
    var now = Date.now();
    var ts = Math.max(seenMap[v.id] || 0, (v.v && seenMap[v.v]) || 0);
    return ts > 0 && (now - ts <= SEEN_TTL_MS);
  }
  function shuffleTopWindow(arr, win) {
    var out = arr.slice(), n = Math.min(out.length, win || 18);
    for (var i = n - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }
  var DATED_OPENER_RE = /\b(19[789]\d|charles stanley|billy graham classic|vintage|archive|in touch ministries)\b/i;
  function prioritizeUnseen(arr, seenMap, win, opts) {
    var unseen = [], seen = [];
    arr.forEach(function (v) { (isReelSeen(v, seenMap) ? seen : unseen).push(v); });
    if (unseen.length > 1) {
      /* TA-47 (?v=1218l): ~70% personalized top unseen (by jr_taste_v1) + ~30% fresh discovery so feed adapts without becoming an echo chamber */
      var ranked = unseen.slice().sort(function (a, b) {
        var ta = tasteScoreOf(a), tb = tasteScoreOf(b);
        if (Math.abs(tb - ta) > 0.25) return tb - ta;
        return (b.score || 0) - (a.score || 0);
      });
      var topPers = shuffleTopWindow(ranked.slice(0, Math.max(6, Math.ceil(ranked.length * 0.7))), Math.min(10, win || 14));
      var disc = shuffleTopWindow(ranked.slice(topPers.length), Math.min(12, ranked.length));
      var blended = [], pi = 0, di = 0;
      while (pi < topPers.length || di < disc.length) {
        if (pi < topPers.length) blended.push(topPers[pi++]);
        if (pi < topPers.length) blended.push(topPers[pi++]);
        if (di < disc.length) blended.push(disc[di++]);
      }
      unseen = blended;
    }
    if (seen.length > 1) {
      seen.sort(function (a, b) {
        var ta = Math.max(seenMap[a.id] || 0, (a.v && seenMap[a.v]) || 0);
        var tb = Math.max(seenMap[b.id] || 0, (b.v && seenMap[b.v]) || 0);
        return ta - tb;
      });
      seen = shuffleTopWindow(seen, Math.min(12, seen.length));
    }
    if (opts && opts.hideSeen && unseen.length > 0) return unseen;
    return unseen.concat(seen);
  }
  function ensureFreshOpener(list) {
    if (!list || list.length < 2) return list;
    var lastFirst = LS.get(LAST_FIRST_KEY, "");
    var first = list[0];
    var isDatedOpener = function (x) { return x && DATED_OPENER_RE.test((x.t || "") + " " + (x.a || "") + " " + (x.series || "")); };
    if (first && (first.id === lastFirst || first.v === lastFirst || isDatedOpener(first))) {
      var altIdx = list.findIndex(function (x, i) { return i > 0 && x && x.type !== "vibe" && x.type !== "end" && x.id !== lastFirst && x.v !== lastFirst && !isDatedOpener(x); });
      if (altIdx < 0) altIdx = list.findIndex(function (x, i) { return i > 0 && x && x.type !== "vibe" && x.type !== "end" && x.id !== lastFirst && x.v !== lastFirst; });
      if (altIdx > 0) { var tmp = list[0]; list[0] = list[altIdx]; list[altIdx] = tmp; }
    }
    if (list[0] && (list[0].id || list[0].v)) LS.set(LAST_FIRST_KEY, list[0].id || list[0].v);
    return list;
  }

  /* Juicy springy floating emoji burst (works on Reels & Watch Together, even solo!) */
  var _lastBurstTs = 0, _burstStreak = 0;
  function spawnReactionBurst(container, emoji, baseCount, fromEl) {
    if (!container) return;
    var now = Date.now();
    if (now - _lastBurstTs < 900) _burstStreak = Math.min(5, _burstStreak + 1);
    else _burstStreak = 1;
    _lastBurstTs = now;
    var layer = container.querySelector(".wp-burst-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "wp-burst-layer";
      container.appendChild(layer);
    }
    var n = Math.min(7, (baseCount || 2) + (_burstStreak >= 3 ? 3 : 0));
    var palette = emoji === "🙏" ? ["🙏", "✨", "💛", "🕊️"] : emoji === "🔥" ? ["🔥", "✨", "🙌"] : emoji === "🙌" ? ["🙌", "✨", "💛"] : ["❤️", "✨", "🙏"];
    for (var k = 0; k < n; k++) {
      var sp = document.createElement("span");
      sp.className = "wp-float-em";
      sp.textContent = k === 0 ? emoji : palette[(Math.random() * palette.length) | 0];
      if (fromEl && fromEl.getBoundingClientRect) {   /* Build 1226d: start the burst at the tapped button (🙏 This helped me) */
        var cr = container.getBoundingClientRect(), fr = fromEl.getBoundingClientRect();
        sp.style.left = Math.max(4, Math.min(cr.width - 34, fr.left - cr.left + fr.width / 2 - 13 + (Math.random() * 24 - 12))).toFixed(0) + "px";
        sp.style.bottom = Math.max(0, cr.bottom - fr.top - 6).toFixed(0) + "px";
      } else sp.style.left = (14 + Math.random() * 72) + "%";
      sp.style.setProperty("--dx1", (-22 + Math.random() * 44).toFixed(0) + "px");
      sp.style.setProperty("--dx2", (-45 + Math.random() * 90).toFixed(0) + "px");
      sp.style.animationDelay = (k * 55) + "ms";
      layer.appendChild(sp);
      setTimeout(sp.remove.bind(sp), 1500 + k * 60);
    }
  }

  /* ---------- TA-76 (?b=1220c): strict Reels pill matching. A category pill shows ONLY Reels that genuinely belong to it (no padding with the full feed). ---------- */
  var PILL_NONLATIN_RE = /[\u0370-\u03FF\u0400-\u04FF\u0530-\u058F\u0590-\u05FF\u0600-\u06FF\u0900-\u0DFF\u0E00-\u0EFF\u1000-\u109F\u10A0-\u10FF\u1100-\u11FF\u3040-\u30FF\u3130-\u318F\u4E00-\u9FFF\uAC00-\uD7AF]/;
  var PILL_TL_RE = /\b(kapag|ang|mga|diyos|natin|tauhan|kumapit|bumangon|lakas|pagod|nanghihina|kilalanin|bibliya|isaias|ating|kayo|tayo|ninyo|huwag|sapagkat|dahil|para sa|ako|ikaw|siya|tulungan|bumalik)\b/i;
  var PILL_FOREIGN_RE = /louange|chante et danse|les p.?tits|\btelugu\b|\bhindi\b|\bspanish\b|espa[nñ]ol|\bkutti\b/i;
  function pillNonEn(v) {
    if (!v) return false;
    if (reelIsNonEn(v)) return true;
    var tx = (v.t || "") + " " + (v.a || "") + " " + (v.series || "");
    return PILL_NONLATIN_RE.test(tx) || PILL_TL_RE.test(tx) || PILL_FOREIGN_RE.test(tx);
  }
  var PILL_KIDS_A_RE = /superbook|veggie ?tales|good news guys|bless buddies|little lights|douglas talks|biblekidz|little gospel rhymes|listener kids|god'?s greenhouse|little acorns|ms\.? ?lettie|jingle jacqui|holy sprouts|ms\.? ?faith|chosen kids|saddleback kids|minno|life ?kids|crossroads kids|beginners bible|adventures in odyssey|chosen adventures|devon, daisy|kidz\b|\bkids?\b|\btoddlers?\b|preschool|nursery/i;
  var PILL_KIDS_T_RE = /\bkids?\b|\btoddlers?\b|preschool|nursery rhyme|for children|#christiankids|#kidsbible/i;
  function pillKidsContent(v) { return PILL_KIDS_A_RE.test((v.a || "") + " " + (v.series || "")) || PILL_KIDS_T_RE.test(v.t || ""); }
  var PILL_MUSIC_A_RE = /josiah queen|forrest frank|tobymac|for king|tauren wells|brandon lake|elevation rhythm|passion music|\bkB\b|lecrae|hulvey|elevation worship|hillsong|crowder|phil wickham|lauren daigle|switchfoot|skillet|casting crowns|maverick city|bethel music|anne wilson|cody carnes|kari jobe|chris tomlin|cece winans|newsboys|sidewalk prophets|rend collective|zach williams|cain\b/i;
  function pillIsMusic(v) { return !!(v && (v.music || /^ms:|^music:|^mt:/.test(v.id || "") || (/^teen:/.test(v.id || "") && PILL_MUSIC_A_RE.test(v.a || "") && !/\?|\bwhy\b|\bhow to\b/i.test(v.t || "")))); }
  function pillDramaCat(v) { var s = v && v.sid && D.dramaLocal[v.sid]; return (v && v.category) || (s && s.category) || ""; }
  function pillIsBibleMovie(v) { return reelIsDrama(v) && /cinematic ai bible/i.test(pillDramaCat(v)); }
  var PILL_BIBLE_T_RE = /bible stor|bible reading|\bgenesis\b|\bexodus\b|\bpilate\b|\bsamson\b|\bnoah'?s? ark\b|david (and|&|vs\.?) goliath|\bjonah\b|daniel (in|and) the lions|\belijah\b|\belisha\b|\bmoses\b|the apostles|christmas story|birth of jesus|nativity|prodigal son|good samaritan|woman at the well|feeding the 5,?000|walks on water/i;
  function pillIsBible(v) {
    if (!v) return false;
    var id = v.id || "", sid = v.sid || "";
    if (/^bs:/.test(id) || /^bs-/.test(sid)) return true;
    if (pillIsBibleMovie(v)) return true;
    if (reelIsDrama(v) || pillIsMusic(v)) return false;
    if (/^clip-tgwlxdnewnm$/.test(sid) || /life of jesus/i.test(v.series || "")) return true;   /* Jesus Film: Life of Jesus */
    return PILL_BIBLE_T_RE.test((v.t || "") + " " + (v.series || ""));
  }
  function pillIsTestimony(v) {
    if (!v || pillIsMusic(v) || reelIsDrama(v)) return false;
    var id = v.id || "", sid = v.sid || "";
    if (/^cs:uv-/.test(id) || /^uv-/.test(sid)) return true;   /* Unexpected Voices: real people sharing their faith */
    if ((v.tags || []).some(function (t) { return /testimon/i.test(t); })) return true;
    return /testimon|god saved my life|delivered me from|jail cell gave him peace|my story of faith/i.test((v.t || "") + " " + (v.series || ""));
  }
  var PILL_TEACH_A_RE = /church|ministr|pastor|fellowship|baptist|ascension|gotquestions|bibleproject|bryce ?crawford|todd white|veritas|in touch|charles stanley|rick warren|pastor rick|billy graham|through the bible|ligonier|give me an answer|knechtle|impact video|switch youth|spoken gospel|elevation|bethel|life\.?church|new life|totality|jesse speaks|digital theologian|gospel of truth|bible backroom|christ revealed|bible traveler|quick word|livity|i am second|iam2nd|rroc|passion for prison|yeshuathelight|scripture library|words of jesus|jesusvia|right to life|struggle victory|walkingconviction|i-clip|christian movies?$/i;
  var PILL_TEACH_T_RE = /\?|\bwhy\b|\bhow\b|\bwhat\b|\bcan (a|we|you|christians?)\b|\bdoes god\b|\bis god\b|sermon|pastor|message|bible|jesus|god|faith|gospel|pray|christ|lord|holy spirit|scripture|\bverse/i;
  function pillIsTeaching(v) {
    if (!v || pillIsMusic(v)) return false;
    if (reelIsDrama(v)) return pillIsBibleMovie(v);   /* Bible films retell Scripture; modern dramas are not teaching */
    if (pillIsTestimony(v) || pillIsBible(v)) return true;
    var id = v.id || "", sid = v.sid || "";
    if (/^(clip|auto)-/.test(sid) || /^cs:/.test(id) || /^(fight|qa)-/.test(sid)) return true;   /* sliced sermons / church series / What Are You Fighting? / Street & Campus Q&A */
    if (v.type === "clip") return true;
    if (/dude ?perfect|behind[- ]the[- ]scenes/i.test((v.a || "") + " " + (v.t || ""))) return false;
    return PILL_TEACH_A_RE.test(v.a || "") || PILL_TEACH_T_RE.test(v.t || "");
  }
  var PILL_TEEN_Q_T_RE = /\?|\bwhy\b|\bhow\b|question|doubt|\bproof\b|answer/i;
  var PILL_TEEN_Q_A_RE = /bryce ?crawford|knechtle|give me an answer|impact video/i;
  function pillIsTeenQuestion(v) {
    if (!v || pillIsMusic(v) || reelIsDrama(v)) return false;
    var sid = v.sid || "";
    if (/^(qa|fight)-/.test(sid) || /^cs:/.test(v.id || "")) return true;
    if (/dude ?perfect/i.test(v.a || "")) return false;
    if (PILL_TEEN_Q_A_RE.test(v.a || "")) return true;
    return PILL_TEEN_Q_T_RE.test(v.t || "") && /god|jesus|bible|faith|christ|christian|church|pray|lord|heaven|death|devil|sin\b|gospel|spirit/i.test((v.t || "") + " " + (v.a || ""));
  }
  function pillKidLearning(v) { return isKidLearning(v) || v.kind === "learning" || KID_LEARNING_CH.test((v.a || "") + " " + (v.series || "")); }
  var PILL_KID_SONG_RE = /\bsongs?\b|\bsing(-| )?along\b|\bsing\b|\bsings\b|music video|worship song|\bhymns?\b|lullab|nursery rhyme|christmas carols?\b|\brhyme\b|\brap\b/i;
  var PILL_KID_SONG_NOT_RE = /website tour|meet sunni|story time|read aloud/i;
  var PILL_KID_SONGCH_RE = /good news guys|god'?s greenhouse|listener kids/i;
  var PILL_KID_SONGWORD_RE = /\bsongs?\b|\bsing|music|worship|praise|hymn|kumbaya|lullab|\brap\b|dance|carol|jingle|hallelujah|🎵|🎶|🎤/i;
  var PILL_KID_CLASSIC_RE = /kumbaya|joy to the world|father abraham|this little light|away in a manger|jingle bells|jesus loves me|go tell it|twinkle|abc song|alphabet song/i;
  function pillKidSong(v) {
    if (!v || pillKidLearning(v)) return false;
    var t = v.t || "", ch = (v.a || "") + " " + (v.series || "");
    if (PILL_KID_SONG_NOT_RE.test(t)) return false;
    if (/^kids-listener-kids$/.test(v.sid || "")) return true;
    var t0 = t.split("|")[0];   /* text after "|" is usually the channel tagline ("... Christian Songs & Bible Stories for Kids") */
    if (PILL_KID_SONG_RE.test(t0) || PILL_KID_CLASSIC_RE.test(t)) return true;
    if (v.subkind === "songs") return true;
    /* theme "songs" was set per channel (Good News Guys / God's Greenhouse), so it only counts when the title or channel says music */
    if (v.theme === "songs" && (/listener kids/i.test(ch) || (/good news guys|god'?s greenhouse/i.test(ch) && /\bsongs?\b|\bsing|music|praise|kumbaya|hymn|🎵|🎶/i.test(t.split("|")[0])))) return true;
    if (/sing(-| )?along|music video/i.test(t)) return true;   /* e.g. "Christmas Surprise | Mr. Music's Christmas Sing-Along" */
    if (PILL_KID_SONGCH_RE.test(ch) && PILL_KID_SONGWORD_RE.test(t0)) return true;
    return false;
  }
  function pillKidEarly(v) { return !!v && !pillKidLearning(v) && (v.subkind === "early" || v.theme === "early" || v.ageBand === "little"); }
  var PILL_KID_STORY_RE = /bible stor|story|stories|\bnoah\b|david|goliath|daniel|jonah|\bjesus\b|moses|joseph|samson|esther|prodigal|samaritan|easter|christmas|nativity|parable|lions|lost sheep|bethlehem|wise men|magi|jericho|elijah|paul|peter|miracle|odyssey|veggietales|superbook|disciples|jonah/i;
  var PILL_KID_NOTSTORY_RE = /behind the scenes|animation legend|character design|visual odyssey|recap in 5|jumpstart|memory match|activity|explained|meaning behind|how many wise men|were the three wise men|website tour|tour for parents/i;
  var PILL_KID_LESSON_RE = /church at home|memory verse|screen time|meet sunni|letter d is for|christmas colors|christmas learning for toddlers|christmas white|what it reveals/i;
  function pillKidStory(v) {
    if (!v || pillKidLearning(v) || pillKidSong(v)) return false;
    if (PILL_KID_LESSON_RE.test(v.t || "")) return false;
    var tx = (v.t || "") + " " + (v.series || "");
    if (PILL_KID_NOTSTORY_RE.test(tx)) return false;
    if (/^bs-kids/.test(v.sid || "") || v.subkind === "stories" || v.theme === "stories") return true;
    if (v.type === "clip" && /^kids-/.test(v.sid || "")) return !/sing-along|song/i.test(tx);
    return PILL_KID_STORY_RE.test(tx);
  }
  function pillMatch(v, lane) {
    if (!v || v.type === "vibe") return false;
    if (P && P.kids) {
      if (lane === "stories") return pillKidStory(v);
      if (lane === "songs") return pillKidSong(v);
      if (lane === "early") return pillKidEarly(v);
      if (lane === "learning") return pillKidLearning(v);
      return true;
    }
    if (pillNonEn(v)) return false;
    if (!isTeen() && pillKidsContent(v) && !pillIsMusic(v)) return false;
    if (lane === "dramas") return !isTeen() && reelIsDrama(v);
    if (lane === "bible") return pillIsBible(v);
    if (lane === "teaching") return pillIsTeaching(v);
    if (lane === "questions") return pillIsTeenQuestion(v);
    if (lane === "music") return pillIsMusic(v);
    if (lane === "trending") return true;   /* Build 1225a: ranked by views / Amens / helped / hot below; strong items first */
    if (lane === "testimony") return pillIsTestimonyLane(v);
    if (lane === "warfare") return pillIsWarfare(v);
    return true;
  }
  /* Build 1225a: Testimonies + Spiritual Warfare pills (adult English Reels) */
  var PILL_TESTI_RE = /testimon|baptis|born again|transform|deliver|set free|found (god|jesus|christ)|gave (my|his|her) life to (jesus|christ|god)|changed my life|my story|encounter(ed)? (with )?(god|jesus)|met jesus|saved (my|his|her) life|jesus saved|from (addict|drugs|prison|gang|atheis)|prodigal|redemption|forgiv|new life|new creation|second chance|miracle|healing|healed|prayer answered|answered prayer|god is real|came to (jesus|christ)|turned to (jesus|christ|god)|gave (it|everything) to (jesus|god)/i;
  var PILL_WAR_RE = /spiritual warfare|warfare|spiritual battle|deliver|oppress|armor of god|armour of god|demon|devil|satan|the enemy|stronghold|victory in (christ|jesus)|overcomer|set free|freedom in christ|bondage|resist the devil|stand firm|authority (in|of) (christ|jesus)|no weapon|fight of faith|principalit|powers of darkness|evil spirit|attack/i;
  function pillIsTestimonyLane(v) {
    if (!v || pillIsMusic(v)) return false;
    if (pillIsTestimony(v)) return true;
    if (/togi/i.test((v.t || "") + " " + (v.a || "")) && /testimon|baptis|found god|finding christ|prodigal|repent|new life|second chance/i.test(v.t || "")) return true;
    return PILL_TESTI_RE.test((v.t || "") + " " + (v.series || ""));
  }
  function pillIsWarfare(v) {
    if (!v || pillIsMusic(v)) return false;
    return PILL_WAR_RE.test((v.t || "") + " " + (v.series || ""));
  }
  function trendScore(v) {
    var p = D.pop[v.id] || (v.v && D.pop[v.v]) || {}, rx = v.rx || {};
    var amen = (rx.amen | 0) + (rx.pray | 0) + (rx.heart | 0) + (rx.bless | 0);
    var helped = 0; try { helped = sumOver(D.helped, v) | 0; } catch (e) {}
    var hot = (D.hot.has(v.id) || v.hot) ? 20 : 0;
    var boost = 0; try { var b = (D.intelBoosts && D.intelBoosts.boost) || {}; boost = (b[v.v] || b[v.id] || 0) * 3; } catch (e) {}
    var upOld = 0; try { upOld = scoreOf(v).up | 0; } catch (e) {}   /* Build 1231f: old Up votes count as Amens */
    return hot + (p.views || 0) * 2 + (p.completes || 0) * 3 + amen * 4 + (helped + upOld) * 5 + Math.max(0, netOf(v.id)) * 3 + boost + Math.max(0, respOf(v)) * 2;
  }
  function pillPool(ex) {
    ex = ex || {};
    var out = [], seen = {};
    var add = function (list) { (list || []).forEach(function (v) {
      if (!v || !v.v || ex[v.id] || DEAD.has(v.v) || blocked(v) || !okForProfile(v)) return;
      var k = v.v + ":" + (v.start | 0); if (seen[k]) return; seen[k] = 1; out.push(v);
    }); };
    if (P && P.kids) { add(D.kidReels); add(D.kidsBibleClips); add(D.kidParts); return out; }
    if (!isTeen()) add(D.dramaClips);
    add(D.bibleClips);
    add(D.communityClips.filter(function (c) { return !(isTeen() && c.audience === "adult"); }));
    add(D.clips);
    add(D.musicShorts);
    add(isTeen() ? D.teenReels : D.reels);
    if (isTeen() && !D.teenReels.length) add(D.reels);
    return out;
  }
  function buildPillFeed(lane, exclude) {
    var pool = pillPool(exclude).filter(function (v) { return pillMatch(v, lane); });
    pool.forEach(function (v) { v.lanes = lanesOf(v); v.tier = v.tier || tierOf(v); v.score = scoreOf(v); });
    pool.sort(function (a, b) { return b.score - a.score; });
    var out;
    if (lane === "trending") {
      /* Build 1225a: strongest first: hot, most viewed, most completed, most Amen/Pray, most helped, community upvotes, Intel boosts */
      pool.forEach(function (v) { v._tr = trendScore(v); });
      var strong = pool.filter(function (v) { return v._tr > 0; }).sort(function (a, b) { return (b._tr - a._tr) || (b.score - a.score); });
      if (strong.length < 12) strong = strong.concat(pool.filter(function (v) { return !(v._tr > 0) && v.tier !== 3; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 30 - strong.length));
      var seenT = getSeenReels();
      out = strong.filter(function (v) { return !isReelSeen(v, seenT); }).concat(strong.filter(function (v) { return isReelSeen(v, seenT); }));
      out = rotateBy(out.slice(0, 6), function (v) { return (v.sid || v.a || "").toLowerCase(); }).concat(out.slice(6));
    } else out = prioritizeUnseen(rotateBy(pool, function (v) { return (v.sid || v.a || "").toLowerCase(); }), getSeenReels(), 18);
    var fin = [];
    out.forEach(function (v, i) { fin.push(v); if ((i + 1) % 11 === 0) fin.push({ type: "vibe", id: "vibe-" + i }); });
    if (!(P && P.kids) && !isTeen()) fin = spreadDramaMovies(fin);   /* 1225e: Dramas pill uses this feed; keep same-movie clips from sitting back-to-back */
    return fin;
  }
  function pillLaneActive() {
    var lane = S.lane;
    if (!lane || lane === "foryou") return false;
    var lanes = (P.kids ? kidsLanes() : isTeen() ? LANES_TEEN : LANES_ADULT).map(function (l) { return l[0]; });
    return lanes.indexOf(lane) >= 0;
  }
  function buildFeed(exclude) {
    var lane = S.lane, ex = exclude || {};
    if (lane === AJ_LANE && ajTabShown()) return buildAcceptFeed(exclude);   /* Build 1225a: dedicated Accept Jesus lane */
    if (lane === TOP_LANE && top10Adult()) return buildTop10Feed();   /* Build 1231b: Top 10 in <Country> */
    if (pillLaneActive()) return buildPillFeed(lane, exclude);   /* TA-76: strict pill feeds */
    /* TA-59 (?v=1218p): Kid Mode — strictly kid-safe, respects Kids Faith & Learning Mix (default 50/50) + Kids Age Focus */
    if (P.kids) {
      var mix = kidsMix(), age = kidsAge(), kSeen = getSeenReels();
      var ageBoost = function (v) {
        var ab = v.ageBand || (v.subkind === "early" ? "little" : "all");
        if (age === "little") return ab === "little" ? 40 : (ab === "all" ? 15 : 0);
        if (age === "older") return ab === "older" ? 40 : (ab === "all" ? 15 : 0);
        return ab === "all" ? 10 : 8;
      };
      var kreels = reelPool().filter(function (v) { return !ex[v.id] && okForProfile(v); }).map(function (v) {
        v.lanes = lanesOf(v); v.tier = tierOf(v); v.score = scoreOf(v) + ageBoost(v); return v;
      });
      var kclips = D.kidsBibleClips.concat(D.kidParts).filter(function (c) { return !ex[c.id] && okForProfile(c); }).map(function (c) {
        c.kind = c.kind || "faith"; c.lanes = lanesOf(c); c.tier = 1; c.score = scoreOf(c) + ageBoost(c); return c;
      });
      var kall = kreels.concat(kclips);
      var kout = [];
      if (lane === "foryou") {
        var fPool = kall.filter(function (v) { return !isKidLearning(v); });
        var lPool = mix === "100" ? [] : kall.filter(function (v) { return isKidLearning(v); });
        fPool.sort(function (a, b) { return b.score - a.score; });
        lPool.sort(function (a, b) { return b.score - a.score; });
        var fQ = prioritizeUnseen(rotateBy(fPool, function (v) { return (v.a || v.sid || "").toLowerCase(); }), kSeen, 20);
        var lQ = prioritizeUnseen(rotateBy(lPool, function (v) { return (v.a || v.sid || "").toLowerCase(); }), kSeen, 20);
        /* Exact ratio patterns per 10 items: 100=all F, 70=7F/3L, 50=5F/5L, 30=3F/7L */
        var pat = mix === "100" ? ["F"] : mix === "70" ? ["F", "F", "L", "F", "F", "L", "F", "F", "F", "L"] : mix === "30" ? ["L", "L", "F", "L", "L", "F", "L", "L", "L", "F"] : ["F", "L"];
        var fi = 0, li = 0, pi = 0;
        while ((fi < fQ.length || li < lQ.length) && kout.length < 180) {
          var want = pat[pi % pat.length]; pi++;
          if (want === "L" && li < lQ.length) kout.push(lQ[li++]);
          else if (want === "F" && fi < fQ.length) kout.push(fQ[fi++]);
          else if (fi < fQ.length) kout.push(fQ[fi++]);
          else if (li < lQ.length) kout.push(lQ[li++]);
        }
      } else {
        var matched = kall.filter(function (v) { return inLane(v, lane); });
        matched.sort(function (a, b) { return b.score - a.score; });
        kout = prioritizeUnseen(rotateBy(matched, function (v) { return (v.a || v.sid || "").toLowerCase(); }), kSeen, 20);
        /* TA-76: no padding with non-matching Kids Reels */
      }
      var kv = {}; kout = kout.filter(function (v) { if (!v.v) return true; var k = v.v + ":" + (v.start | 0); if (kv[k]) return false; kv[k] = 1; return true; });
      kout = ensureFreshOpener(kout);
      var kfin = []; kout.forEach(function (v, i) { kfin.push(v); if ((i + 1) % 11 === 0) kfin.push({ type: "vibe", id: "vibe-" + i }); });
      return kfin;
    }

    /* TA-41 (?v=1218b): Adult & Teen "Leading From The Front" feed composition (~80% JesusReels-original Shorts:
     * sliced Series Shorts + 30-45s Official Music Chorus-Drop Shorts; generic recycled Shorts demoted to secondary filler). */
    var bsClips = D.bibleClips.filter(function (c) { return !ex[c.id] && okForProfile(c); }).map(function (c) { c.lanes = lanesOf(c); c.tier = 1; return c; });
    var comClips = D.communityClips.filter(function (c) { if (isTeen() && c.audience === "adult") return false; return !ex[c.id] && okForProfile(c); }).map(function (c) { c.lanes = lanesOf(c); c.tier = 1; return c; });
    var sPool = bsClips.concat(comClips, D.clips.filter(function (c) { return !ex[c.id] && okForProfile(c); }).map(function (c) { c.lanes = lanesOf(c); c.tier = 1; return c; }));
    if (!isTeen() && !(P && P.kids) && D.dramaClips.length) {   /* TA-67: adult-only cliffhanger drama/movie slices, ~1 in 4 Series-Short slots */
      var dPool = rotateBy(D.dramaClips.filter(function (c) { return !ex[c.id] && !S.hidden[c.id]; }), function (c) { return c.sid; }).map(function (c) { c.lanes = lanesOf(c); c.tier = 1; return c; });
      var mixed = [], di = 0;
      sPool.forEach(function (c, i) { if (i % 3 === 2 && di < dPool.length) mixed.push(dPool[di++]); mixed.push(c); });
      while (di < dPool.length && !sPool.length) mixed.push(dPool[di++]);
      sPool = mixed;
    }
    var ibBoost = (D.intelBoosts && D.intelBoosts.boost) || {}, ibDemote = (D.intelBoosts && D.intelBoosts.demote) || {};
    var ibSW = (D.intelBoosts && D.intelBoosts.seriesW) || 1;   /* TA-85: cron-learned Series Intel strength (0.5..1.5) */
    var intelRank = function (x) { if (!x) return 0; var ks = [x.v, x.id, x.sid], bv = 0, dm = false; for (var q = 0; q < 3; q++) { var kk = ks[q]; if (!kk) continue; if (ibBoost[kk]) bv = Math.max(bv, ibBoost[kk]); if (ibDemote[kk]) dm = true; } if (bv) return (100 + bv) * ibSW; if (dm) return -100 * ibSW; return 0; };   /* TA-85: also match sid (drama/movie slices are keyed dm-<yt> in sid) */
    /* TA-85: Intel pre-sort of sPool may only pull BOOSTED Series Shorts forward. Demoted clips keep their normal place here:
     * rotateBy() takes bucket order from first appearance, so the old full sort (demoted to the end) pushed demoted clips and their
     * whole series late and they fell outside the capped feed, i.e. demoted = silently removed. Demotion is applied only after
     * selection by the stable grouping below, so it moves clips later but never drops them. */
    var boostOnly = function (x) { var r = intelRank(x); var fl = (x && x.a && window.JRFollows && JRFollows.has(x.a)) ? 18 : 0; return (r > 0 ? r : 0) + fl; };
    sPool = sPool.map(function (c, i) { return [c, i]; }).sort(function (a, b) { return (boostOnly(b[0]) - boostOnly(a[0])) || (a[1] - b[1]); }).map(function (p) { return p[0]; });
    if (isTeen() && sPool.length < 12) {
      /* Include local Teen Series parts so Teen also leads with original Series Shorts */
      Object.keys(D.teenLocal).forEach(function (sid) {
        var sx = D.teenLocal[sid]; if (!sx || sx.musicSeries || sx.musicTab || !sx.episodes) return;
        sx.episodes.slice(0, 3).forEach(function (e, i) {
          var it = partItem(sx, e, i, false);
          if (!ex[it.id] && okForProfile(it)) { it.lanes = lanesOf(it); it.tier = 1; sPool.push(it); }
        });
      });
    }
    if (lane !== "foryou" && lane !== "trending" && lane !== "sermons") {
      var sFiltered = sPool.filter(function (c) { return inLane(c, lane); });
      if (sFiltered.length >= 4) sPool = sFiltered;
    }
    if (lane === "trending") sPool.sort(function (a, b) { return (b.hot ? 1 : 0) - (a.hot ? 1 : 0); });
    /* TA-85: the Intel sort above was undone by rotateBy/prioritizeUnseen/reelTuneFeed; carry the Intel class on each Series Short and re-apply it
     * as a stable grouping after those steps (boosted first, demoted last, relative order kept inside each group). Adult/Teen only (Kids returned earlier). */
    sPool.forEach(function (c) { var ir = intelRank(c); c._ir = ir > 0 ? 1 : ir < 0 ? -1 : 0; });
    var seenMap = getSeenReels();
    var seriesQ = prioritizeUnseen(rotateBy(sPool, function (c) { return c.sid || c.a; }), seenMap, 18);

    var mPool = D.musicShorts.filter(function (m) { return !ex[m.id] && okForProfile(m); }).map(function (m) { m.lanes = lanesOf(m); m.tier = 1; m.score = scoreOf(m); return m; });
    mPool.sort(function (a, b) { return b.score - a.score; });
    var musicQ = prioritizeUnseen(rotateBy(mPool, function (m) { return (m.a || "").toLowerCase(); }), seenMap, 14);

    var isAdultReels = !(P && P.kids) && !isTeen();
    var otherBase = (isTeen() ? D.teenReels : D.reels).filter(function (v) { return !ex[v.id] && okForProfile(v); }).map(function (v) { v.lanes = lanesOf(v); v.tier = tierOf(v); v.score = scoreOf(v); return v; });
    otherBase.sort(function (a, b) {
      /* TA-136: Tall-first for Adult Reels (vertical Shorts first, wide videos rarely in Reels) */
      if (isAdultReels) {
        var va = a.vertical !== false ? 1 : 0, vb = b.vertical !== false ? 1 : 0;
        if (vb !== va) return vb - va;
      }
      return (intelRank(b) - intelRank(a)) || (b.score - a.score);
    });
    var om = [], orst = [], olow = [];
    otherBase.forEach(function (v) { if (v.tier === 3) olow.push(v); else (inLane(v, lane) ? om : orst).push(v); });
    var otherQ = prioritizeUnseen(om.concat(orst).concat(olow), seenMap, 16, { hideSeen: isAdultReels });

    if (lane === "dramas" && !isTeen()) { seriesQ = seriesQ.filter(reelIsDrama); musicQ = []; otherQ = otherQ.filter(reelIsDrama); }
    seriesQ = seriesQ.filter(function (c) { return !reelNonEnDeep(c); });
    otherQ = otherQ.filter(function (c) { return !reelNonEnDeep(c); }); musicQ = musicQ.filter(function (c) { return !reelNonEnDeep(c); });   /* TA-76: Adult + Teen default English */
    /* TA-136: Adult Reels lead with tall vertical Shorts (wide videos stay primarily in Series & Music); Teen keeps its safe lane mix */
    var pattern = (isAdultReels && otherQ.length >= 6 && lane !== "dramas") ? ["o", "o", "o", "o", "s"] : ["s", "s", "m", "s", "o"];
    var out = [], seenKey = {}, lastSid = "", lastArtist = "", safety = 0;
    var target = Math.min(120, seriesQ.length + musicQ.length + otherQ.length);
    while (out.length < target && safety++ < 400 && (seriesQ.length || musicQ.length || otherQ.length)) {
      var kind = pattern[out.length % pattern.length];
      var pick = null;
      if (kind === "s" && seriesQ.length) pick = pickNextNonRepeat(seriesQ, lastSid, function (x) { return x.sid || x.a; });
      else if (kind === "m" && musicQ.length) pick = pickNextNonRepeat(musicQ, lastArtist, function (x) { return (x.a || "").toLowerCase(); });
      else if (kind === "o" && otherQ.length) pick = pickNextNonRepeat(otherQ, lastArtist, function (x) { return (x.a || "").toLowerCase(); });
      if (!pick) {
        if (seriesQ.length) pick = pickNextNonRepeat(seriesQ, lastSid, function (x) { return x.sid || x.a; });
        else if (musicQ.length) pick = pickNextNonRepeat(musicQ, lastArtist, function (x) { return (x.a || "").toLowerCase(); });
        else if (otherQ.length) pick = pickNextNonRepeat(otherQ, lastArtist, function (x) { return (x.a || "").toLowerCase(); });
      }
      if (!pick) break;
      var dk = pick.v ? (pick.v + ":" + (pick.start | 0)) : pick.id;
      if (seenKey[dk]) continue;
      seenKey[dk] = 1;
      out.push(pick);
      if (pick.sid) lastSid = pick.sid;
      if (pick.a) lastArtist = String(pick.a).toLowerCase();
    }
    out = reelTuneFeed(out);   /* TA-73: day-of-week mood + Amen/taste weighting inside each kind, unseen first */
    /* TA-86 items 1 + 8: clips still weak after repeated demotions are retired from Reels (never from their Series), and the freed slots go to
     * boosted clips people finish, share, Pray or mark helped. Adult/Teen only. Never removes more than 1 in 5 items, so Reels never run short. */
    (function () {
      var rt = (D.intelBoosts && D.intelBoosts.retire) || {}; if (P && P.kids) return;
      var keys = Object.keys(rt); if (!keys.length) return;
      var isRet = function (v) { return !!(v && (rt[v.id] || rt[v.v] || (v.cid && rt[v.cid]))); };
      var keep = out.filter(function (v) { return !isRet(v); }), gone = out.filter(isRet);
      if (!gone.length || keep.length < out.length * 0.8 || keep.length < 12) return;
      var inOut = {}; out.forEach(function (v) { if (v) inOut[v.id] = 1; });
      var pool = seriesQ.concat(musicQ, otherQ).filter(function (c) { return c && !inOut[c.id] && !isRet(c) && c._ir > 0; });
      var rep = pool.slice(0, gone.length);
      /* put replacements where the retired clips were, so the mix of Series / Music / other stays the same */
      var ri = 0; out = out.map(function (v) { if (!isRet(v)) return v; return ri < rep.length ? rep[ri++] : null; }).filter(Boolean);
    })();
    /* TA-85: re-apply Intel class to the Series-Short slots after rotateBy/prioritizeUnseen/reelTuneFeed (stable: order kept inside each group).
     * Learned seriesW scales it: < 0.75 = leave order unchanged (weak), >= 1.25 = group boosted Series Shorts into the earlier Series slots. */
    (function () {
      var sw = (D.intelBoosts && D.intelBoosts.seriesW) || 1;
      if (sw < 0.75 || (P && P.kids)) return;
      var pos = [], items = [];
      out.forEach(function (v, i) { if (v && v.type !== "vibe" && typeof v._ir === "number" && (reelIsDrama(v) || v.sid)) { pos.push(i); items.push(v); } });
      if (!items.some(function (c) { return c._ir; })) return;
      var g = items.filter(function (c) { return c._ir > 0; }).concat(items.filter(function (c) { return !c._ir; }), items.filter(function (c) { return c._ir < 0; }));
      pos.forEach(function (p, k) { out[p] = g[k]; });
    })();
    out = ensureFreshOpener(out);
    /* Pick Your Next Vibe shelf every ~11 Reels */
    var fin = [];
    out.forEach(function (v, i) { fin.push(v); if ((i + 1) % 11 === 0) fin.push({ type: "vibe", id: "vibe-" + i }); });
    if (!(P && P.kids) && (!lane || lane === "foryou")) fin = spreadTogi(fin);
    if (!(P && P.kids) && !isTeen()) fin = spreadDramaMovies(fin);   /* 1225c: sliced movie clips from the same movie never play back-to-back in Dramas or For You */
    if (tlOptIn() && D.tlReels && D.tlReels.length && !P.kids) {
      var tlSeen = {}, tlAdd = [];
      D.tlReels.forEach(function (x) { if (x && !ex[x.id] && !tlSeen[x.v]) { tlSeen[x.v] = 1; tlAdd.push(x); } });
      if (tlAdd.length) {
        var enRest = fin.filter(function (x) { return !x || !tlSeen[x.v]; });
        var mixed = [];
        for (var ti = 0; ti < tlAdd.length; ti++) {
          mixed.push(tlAdd[ti]);
          if (enRest[ti]) mixed.push(enRest[ti]);
        }
        fin = mixed.concat(enRest.slice(tlAdd.length));
      }
    }
    try {   /* Build 1231b: chosen language pack (Bisaya, Ilocano, Kapampangan) mixed into Reels, opt-in only */
      var lp = langAllowed() ? langPref() : "en";
      if (lp !== "en" && lp !== "tl" && (!lane || lane === "foryou")) {
        var pk = langPackItems(lp), ps = {};
        pk.forEach(function (x) { ps[x.v] = 1; });
        var enR = fin.filter(function (x) { return !x || !ps[x.v]; }), mx = [];
        for (var pi = 0; pi < pk.length; pi++) { mx.push(pk[pi]); if (enR[pi]) mx.push(enR[pi]); }
        if (pk.length) fin = mx.concat(enR.slice(pk.length));
      }
    } catch (eLp) {}
    if (!(P && P.kids) && !isTeen()) fin = insertGiSlides(fin);
    return fin;   /* Build 1225a: For You is the normal algorithm again; Accept Jesus lives in its own top tab */
  }


  /* Build 1225a: the newly seeded Togi clips share one subject but come from several channels, so creator rotation did not separate them,
   * and once older openers were seen they rose to the top together (3 Togi clips in a row at the start). Keep Togi clips in For You, but
   * never back-to-back (at least 3 other Reels between them) and never as the opening Reel. */
  function isTogiReel(v) { return !!(v && v.type !== "vibe" && /togi/i.test((v.t || "") + " " + (v.a || ""))); }
  /* 1225c: keep sliced movie clips (dm-<video> series) from the same movie from sitting next to each other. */
  function spreadDramaMovies(list) {
    if (!list || list.length < 3) return list;
    var out = list.slice();
    var dmKey = function (x) { return x && x.type !== "vibe" && reelIsDrama(x) ? String(x.sid || x.v || "") : ""; };
    for (var i = 1; i < out.length; i++) {
      var k = dmKey(out[i]); if (!k) continue;
      var pv = i - 1; while (pv >= 0 && out[pv] && out[pv].type === "vibe") pv--;
      if (pv < 0 || dmKey(out[pv]) !== k) continue;
      var j = -1;
      for (var q = i + 1; q < out.length; q++) {
        if (out[q] && out[q].type === "vibe") continue;
        if (dmKey(out[q]) !== k && (q + 1 >= out.length || dmKey(out[q + 1]) !== k)) { j = q; break; }
      }
      if (j < 0) continue;
      var mv = out.splice(j, 1)[0];
      out.splice(i, 0, mv);
      i--;
    }
    return out;
  }
  function spreadTogi(list) {
    if (!list || list.length < 4) return list;
    var GAP = 3, out = list.slice();
    var isOther = function (x) { return x && x.type !== "vibe" && !isTogiReel(x); };
    if (isTogiReel(out[0])) {
      var j = out.findIndex(function (x, i) { return i > 0 && isOther(x); });
      if (j > 0) { var t0 = out[0]; out[0] = out[j]; out[j] = t0; }
    }
    var lastT = -99;
    for (var i = 0; i < out.length; i++) {
      if (!isTogiReel(out[i])) continue;
      if (i - lastT <= GAP) {
        var k = -1;
        for (var q = i + 1; q < out.length; q++) { if (isOther(out[q])) { k = q; break; } }
        if (k < 0) break;
        var mv = out.splice(k, 1)[0];
        out.splice(i, 0, mv);
        i--; continue;   /* re-check this slot */
      }
      lastT = i;
    }
    return out;
  }

  /* ---------- Build 1224h: "Accept Jesus into your heart" top Reel + tap-to-start guide to Jesus ----------
   * Owner (Dec 24, 2026): the default adult English For You Reels open on an "Accept Jesus into your heart" Reel. When a person
   * taps it, the Reels right after it become an ordered guide to Jesus: accepting Jesus / salvation prayer, repentance,
   * forgiveness, freedom from oppression, spiritual warfare, new life in Christ. Client-side only (no database writes).
   * Not applied to Kids, Teen, other lanes, opted-in regional language feeds, Series/Live players, or shared ?v= links. */
  var AJ_TOP = { type: "reel", id: "yt:0z7JSelK_Qo", v: "0z7JSelK_Qo", t: "Accept Jesus into your heart", a: "R3alism", tier: 1, ajTop: true,
    verse: { ref: "John 1:12", text: "But as many as received him, to them he gave the right to become God's children, to those who believe in his name." } };
  var AJ_GUIDE = [
    { v: "IKe37qDxvOk", t: "How To Accept Christ as Your Lord and Savior: Cliff Knechtle", a: "BibleHistory", topic: "Accepting Jesus", ref: "Romans 10:9", verse: { ref: "Romans 10:9", text: "Because if you confess with your mouth that Jesus is Lord, and believe in your heart that God raised him from the dead, you will be saved." } },
    { v: "unJAyL6NS_8", t: "The process of salvation - Billy Graham", a: "Unashamed Faith", topic: "Salvation", ref: "Romans 10:13", verse: { ref: "Romans 10:13", text: "For, \"Whoever will call on the name of the Lord will be saved.\"" } },
    { v: "5J4_gP740kc", t: "Salvation: The Simple Prayer You Need", a: "Joyce Meyer Ministries", topic: "Salvation prayer", ref: "Romans 10:9", verse: { ref: "Romans 10:9", text: "Because if you confess with your mouth that Jesus is Lord, and believe in your heart that God raised him from the dead, you will be saved." } },
    { v: "c8vKjdul4xs", t: "Salvation Prayer: Give Your Life to Jesus Today", a: "New Collective Church", topic: "Salvation prayer", ref: "John 1:12", verse: { ref: "John 1:12", text: "But as many as received him, to them he gave the right to become God's children, to those who believe in his name." } },
    { v: "vUbFr9ykEzo", t: "Say the Sinners Prayer with Billy Graham", a: "Church Channel", topic: "Salvation prayer", ref: "Romans 10:13", verse: { ref: "Romans 10:13", text: "For, \"Whoever will call on the name of the Lord will be saved.\"" } },
    { v: "w2D482faHoI", t: "This Is True Repentance According To The Bible", a: "Johnny Chang", topic: "Repentance", ref: "Acts 3:19", verse: { ref: "Acts 3:19", text: "Repent therefore, and turn again, that your sins may be blotted out, so that there may come times of refreshing from the presence of the Lord." } },
    { v: "Ph2VyR4ggyo", t: "Jesus can forgive your sins // Billy Graham", a: "Christ Magnified", topic: "Forgiveness", ref: "1 John 1:9", verse: { ref: "1 John 1:9", text: "If we confess our sins, he is faithful and righteous to forgive us the sins, and to cleanse us from all unrighteousness." } },
    { v: "7Cb70YRbW7E", t: "Nothing But the Blood of Jesus Can Forgive Sin", a: "Mount Hope Church Grand Blanc", topic: "Forgiveness", ref: "Ephesians 1:7", verse: { ref: "Ephesians 1:7", text: "In whom we have our redemption through his blood, the forgiveness of our trespasses, according to the riches of his grace." } },
    { v: "M1ajGHES5-E", t: "Prayer for forgiveness", a: "Mike Malagies", topic: "Forgiveness prayer", ref: "1 John 1:9", verse: { ref: "1 John 1:9", text: "If we confess our sins, he is faithful and righteous to forgive us the sins, and to cleanse us from all unrighteousness." } },
    { v: "1-m3E75ICZk", t: "Find True Freedom: Break Free From Bondage, Build On Jesus!", a: "Connect Church Longview", topic: "Freedom from oppression", ref: "Galatians 5:1", verse: { ref: "Galatians 5:1", text: "Stand firm therefore in the liberty by which Christ has made us free, and don't be entangled again with a yoke of bondage." } },
    { v: "nd8HNCPruPk", t: "Jesus came to save you from sin's bondage", a: "Faith Fellowship Baptist Church", topic: "Freedom from oppression", ref: "John 8:36", verse: { ref: "John 8:36", text: "If therefore the Son makes you free, you will be free indeed." } },
    { v: "4WRZ6Id0_qE", t: "Powerful Prayer Against Oppression", a: "LitWithPrayer", topic: "Freedom from oppression", ref: "John 8:36", verse: { ref: "John 8:36", text: "If therefore the Son makes you free, you will be free indeed." } },
    { v: "UmXl6wqpXaY", t: "Spiritual Warfare: Walk in Victory Through Faith in Jesus", a: "Rising Star Baptist Church, Metairie, La", topic: "Spiritual warfare", ref: "Ephesians 6:11", verse: { ref: "Ephesians 6:11", text: "Put on the whole armor of God, that you may be able to stand against the wiles of the devil." } },
    { v: "sW68AsEh834", t: "A Prayer Against Demonic Attacks", a: "David Diga Hernandez", topic: "Spiritual warfare", ref: "James 4:7", verse: { ref: "James 4:7", text: "Be subject therefore to God. But resist the devil, and he will flee from you." } },
    { v: "2rQ_hNLK7k0", t: "The enemy attacks where your desire for God is strongest", a: "In Touch Ministries", topic: "Spiritual warfare", ref: "1 Peter 5:8-9", verse: { ref: "1 Peter 5:8-9", text: "Be sober and self-controlled. Be watchful. Your adversary, the devil, walks around like a roaring lion, seeking whom he may devour. Withstand him steadfast in your faith." } },
    { v: "kP-PPdJgEC8", t: "How can we be reborn in Christ?", a: "R3alism", topic: "New life in Christ", ref: "John 3:3", verse: { ref: "John 3:3", text: "Jesus answered him, \"Most certainly, I tell you, unless one is born anew, he can't see God's Kingdom.\"" } },
    { v: "97yf09UZvt0", t: "You are a new creation in Jesus Christ | Louie Giglio", a: "Faith Gospel For You.", topic: "New life in Christ", ref: "2 Corinthians 5:17", verse: { ref: "2 Corinthians 5:17", text: "Therefore if anyone is in Christ, he is a new creation. The old things have passed away. Behold, all things have become new." } }
  ];
  var AJ = { on: false };
  /* Build 1225a (owner, Dec 25, 2026): "Just need tab at top for those interested to click, not take over whole app every open".
   * Accept Jesus is a top pill right after For You (adult English Reels only). Tapping it opens the Accept Jesus lane: the
   * "Accept Jesus into your heart" Reel, then the 17 Guide to Jesus Reels in order, then the normal For You mix. Every app open
   * starts on For You (the lane is never saved as the opening lane). */
  var AJ_LANE = "acceptjesus";
  /* Build 1225a: one gold pill right after For You; its label alternates between "Accept Jesus" and "Jesus Save Me" on each app open. */
  var AJ_PILL = null;
  function ajPillLabel() {
    if (AJ_PILL) return AJ_PILL;
    var prev = ""; try { prev = LS.get("jr_aj_pill_v1", "") || ""; } catch (e) {}
    AJ_PILL = prev === "Accept Jesus" ? "Jesus Save Me" : "Accept Jesus";
    try { LS.set("jr_aj_pill_v1", AJ_PILL); } catch (e) {}
    return AJ_PILL;
  }
  function ajTabShown() {
    if (!P || P.kids || isTeen()) return false;
    try { if (tlOptIn()) return false; } catch (e) {}
    return true;
  }
  function ajEligible() {
    if (!ajTabShown()) return false;
    if (PL.ctx) return false;
    return S.lane === AJ_LANE;
  }
  /* Build 1225a: real testimony clips mixed into the guide (verified Togi testimony / new-life clips already in the Tier 1 seed). */
  var AJ_TESTIMONY = [
    { v: "ceeel1r_AJc", t: "Togi Shares His Testimony: From Chasing Money to Finding Christ", a: "George Janko", topic: "Testimony", verse: { ref: "Luke 19:10", text: "For the Son of Man came to seek and to save that which was lost." } },
    { v: "eBrkeBU1HGQ", t: "Togi's Prodigal Son Moment: The Father Runs to Welcome You Home", a: "George Janko", topic: "Testimony", verse: { ref: "Luke 15:20", text: "But while he was still far off, his father saw him and was moved with compassion, and ran, fell on his neck, and kissed him." } },
    { v: "vKx7bNeGAYU", t: "Togi Explains What Baptism Meant to Him: A Second Chance at Life", a: "Bryce Crawford Podcast", topic: "Testimony" },
    { v: "1APHfQkQWqg", t: "Togi Then vs. Now: Fully Given to Christ and Actively Repenting", a: "CCC Content", topic: "Testimony" },
    { v: "aPYrUSRwNyc", t: "How Togi Found God After Seeing Bryce Crawford", a: "Bible Flow", topic: "Testimony" }
  ];
  var AJ_ORDER = null;   /* guide order for this app open: fresh mix each open, stable while the app stays open */
  function ajShuf(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function ajSpread(list) {   /* avoid back-to-back Reels on the same topic or from the same creator when possible */
    var out = [], pool = list.slice(), guard = 0;
    while (pool.length && guard++ < 500) {
      var prev = out[out.length - 1], k = 0;
      if (prev) { for (var i = 0; i < pool.length; i++) { if (pool[i].topic !== prev.topic && pool[i].a !== prev.a) { k = i; break; } } }
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }
  function ajOrder() {
    if (AJ_ORDER) return AJ_ORDER;
    var strong = ajShuf(AJ_GUIDE.filter(function (g) { return g.topic === "Accepting Jesus" || g.topic === "Salvation" || g.topic === "Salvation prayer"; }));
    var testi = ajShuf(AJ_TESTIMONY.slice()).slice(0, 3);
    var rest = ajSpread(ajShuf(AJ_GUIDE.filter(function (g) { return strong.indexOf(g) < 0; }).concat(testi)));
    /* one strong salvation step right after the opener; the other salvation prayers are mixed through the rest, never parked together at the end */
    var others = strong.slice(1);
    others.forEach(function (g, k) { var at = Math.min(rest.length, Math.round((k + 1) * rest.length / (others.length + 1)) + k); rest.splice(at, 0, g); });
    AJ_ORDER = strong.slice(0, 1).concat(ajSpread(rest));
    return AJ_ORDER;
  }
  function ajGuideItems() {
    var ord = ajOrder(), n = ord.length;
    return ord.map(function (g, i) {
      var it = { type: "reel", id: "yt:" + g.v, v: g.v, t: g.t, a: g.a, tier: 1, ajGuide: true, ajStep: i + 1, ajSteps: n, ajTopic: g.topic, verse: g.verse };
      it.lanes = lanesOf(it); return it;
    });
  }
  function buildAcceptFeed(exclude) {
    var ex = exclude || {}, hasEx = Object.keys(ex).length > 0;
    var kept = function (id, v) { return !!(ex[id] || (v && ex[v]) || ex["yt:" + v]); };
    var top = Object.assign({}, AJ_TOP); top.lanes = lanesOf(top);
    var guide = ajGuideItems();
    var gv = {}; AJ_GUIDE.concat(AJ_TESTIMONY).forEach(function (g) { gv[g.v] = 1; }); gv[AJ_TOP.v] = 1;
    var saved = S.lane; S.lane = "foryou";
    var rest;
    try { rest = buildFeed(exclude); } finally { S.lane = saved; }
    rest = (rest || []).filter(function (x) { return !(x && x.v && gv[x.v]) && !(x && (x.ajTop || x.ajGuide)); });
    /* refreshTail passes the slides already on screen as exclude: never repeat a guide step that is already shown */
    var head = [];
    if (!hasEx || !kept(top.id, top.v)) head.push(top);
    guide.forEach(function (g) { if (!hasEx || !kept(g.id, g.v)) head.push(g); });
    return head.concat(rest);
  }
  function ajStartGuide(sl) {
    var idx = sl ? slideIndex(sl) : PL.active;
    var cur = PL.items[idx];
    if (!cur || !cur.ajTop || !ajEligible()) return false;
    if (AJ.on && PL.items[idx + 1] && PL.items[idx + 1].ajGuide) { goTo(idx + 1); return true; }
    AJ.on = true;
    var guide = ajGuideItems();
    var gv = {}; guide.forEach(function (g) { gv[g.v] = 1; });
    var before = PL.items.slice(0, idx + 1), after = PL.items.slice(idx + 1).filter(function (x) { return !(x && x.v && gv[x.v]) && !(x && x.ajGuide); });
    var items = before.concat(guide, after);
    /* replace the slides after the top Reel in place, so the current Reel and its playing video are not touched */
    while (feedEl.children.length > idx + 1) feedEl.lastChild.remove();
    PL.items = items;
    feedEl.insertAdjacentHTML("beforeend", items.slice(idx + 1).map(function (v, k) { return slideHTML(v, idx + 1 + k); }).join(""));
    bindPosters(); setTimeout(tuneVerses, 60);
    var b = sl && sl.querySelector(".aj-cta"); if (b) { b.classList.add("started"); b.innerHTML = '<span class="aj-cta-main">Swipe up to begin</span><span class="aj-cta-sub">Your guide to Jesus starts next</span>'; }
    /* No toast here: the shared toast sits at top:70px, over the category pills. The gold button itself now reads "Swipe up to begin / Your guide to Jesus starts next". */
    return true;
  }
  /* A tap on the video of the top Reel that lands on the "Tap for Sound" pill or the verse line still starts the guide,
   * but only the first time, and never moves to the next Reel; the pill still turns sound on and the verse still opens the reader. */
  function ajTapThrough(sl) {
    if (AJ.on || !ajEligible()) return;
    var i = PL.active;
    if (!sl) { if (i < 0) { var ss = feedEl.querySelectorAll('.slide'); for (var q = 0; q < ss.length; q++) { var rr = ss[q].getBoundingClientRect(); if (rr.top < innerHeight / 2 && rr.bottom > innerHeight / 2) { sl = ss[q]; break; } } } else sl = feedEl.children[i]; }
    if (!sl) return;
    var k = slideIndex(sl);
    if (i >= 0 && k !== i) return;
    if (PL.items[k] && PL.items[k].ajTop) ajStartGuide(sl);
  }
  function ajBarHTML(v) {
    if (v.ajTop) return '<button class="aj-cta" data-a="ajguide" type="button" aria-label="Accept Jesus into your heart: tap to start your guide to Jesus"><span class="aj-cta-main">✝ Accept Jesus into your heart</span><span class="aj-cta-sub">Swipe up for your guide to Jesus</span></button>';
    if (v.ajGuide) return '<div class="aj-step" role="note"><span class="aj-step-n">Guide to Jesus · ' + v.ajStep + ' of ' + v.ajSteps + '</span><span class="aj-step-t">' + esc(v.ajTopic) + '</span></div>';
    return "";
  }

  /* ---------- unified player (mock-v3): ONE persistent, gesture-unlocked YT.Player for the whole session ----------
   * Mobile Chrome / Android WebView tie the sound unlock to the player instance, and a fresh iframe per swipe costs a 1-2 s cold load.
   * So the single iframe lives in #ytHost (a layer over #views that is NEVER re-parented: moving an iframe in the DOM reloads it).
   * It is laid over the active slide's .vbox and follows it while swiping; each new Reel/part is loadVideoById() on the same player.
   * The slide poster stays visible until the player reports PLAYING (state 1) for THIS video, so there is no black flash. */
  var feedEl = $("#feed"), mainEl = $("#main"), host = $("#ytHost"), ctl = $("#ctl"), hair = $("#ctlHair"), rng = $("#ctlR"), tlab = $("#ctlT");
  try { if (window.JRPlayReview || /com\.vumda\.jr|;\s*wv\)/i.test(navigator.userAgent)) document.body.classList.add("jr-native-wv"); } catch (eWv) {}
  var IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);   /* TA-32: iPhone/iPad Safari playback */
  var PL = { items: [], active: -1, on: -1, cur: null, yt: null, ready: false, t0: 0, ended: false, unT: 0, ctx: null, feedItems: null, feedIdx: 0, sound: false, tick: 0, loads: 0, kick: 0, loadAt: 0, startMs: 0, playing: false, paused: false, pip: false, fs: false, dx: 0, dy: 0 };
  var popSkip = 0;
  /* TA-86 item 3: community Amen total (+ this viewer's own taps not yet counted) */
  /* TA-94: the same YouTube video can be saved under different ids: catalog hash (feed / Search), "yt:<vid>" (shared ?v= link
   * for a video not in the loaded catalog), "yt_<vid>" (live YouTube Search results), "seed_<vid>" (cartoons). Community
   * totals are summed over every alias of a whole-video Reel, so other people's counts show whichever way the Reel was opened.
   * Series clips / parts keep their own exact id (each part is its own clip). Nothing is invented: only stored totals are added. */
  var CATID = {}, CATPEND = {};
  function aliasIds(v) {
    var ids = [v.id];
    if (v && v.type === "clip") {   /* Build 1224c: the same Series part is saved as s:<sid>:<i> (Series page / shared link) or cs:/bs:<sid>:<i> (Reels feed). Same series + same part index only; different parts never merge. */
      var pm = /^(s|cs|bs):(.+):(\d+)$/.exec(String(v.id || ""));
      if (pm) ["s", "cs", "bs"].forEach(function (pre) { var k = pre + ":" + pm[2] + ":" + pm[3]; if (ids.indexOf(k) < 0) ids.push(k); });
      if (v.sid != null && v.n) ["s", "cs", "bs"].forEach(function (pre) { var k2 = pre + ":" + v.sid + ":" + ((v.n | 0) - 1); if (ids.indexOf(k2) < 0) ids.push(k2); });
      return ids;
    }
    if (!v || v.type === "clip" || v.isMusicShort || !/^[\w-]{11}$/.test(v.v || "")) return ids;
    var vid = v.v;
    [vid, "yt:" + vid, "yt_" + vid, "seed_" + vid, "kid:" + vid, "teen:" + vid, "music:" + vid, "mt:" + vid].forEach(function (k) { if (ids.indexOf(k) < 0) ids.push(k); });
    (D.reels || []).forEach(function (x) { if (x && x.v === vid && x.id && ids.indexOf(x.id) < 0) ids.push(x.id); });
    if (CATID[vid] && ids.indexOf(CATID[vid]) < 0) ids.push(CATID[vid]);
    if (/^(yt:|yt_)/.test(v.id) && CATID[vid] === undefined && !CATPEND[vid]) {   /* shared / live-search Reel: learn its catalog id */
      CATPEND[vid] = 1;
      getJSON("video?id=" + encodeURIComponent(vid)).then(function (d) { CATID[vid] = (d && d.ok && d.video && d.video.id) || ""; delete CATPEND[vid]; if (CATID[vid]) { try { refreshRails(); } catch (e) {} } });
    }
    return ids;
  }
  function sumOver(map, v, field) { if (!map) return 0; var n = 0; aliasIds(v).forEach(function (k) { var x = map[k]; if (x) n += field ? (x[field] | 0) : (x | 0); }); return n; }
  function scoreOf(v) { return { up: sumOver(D.votes && D.votes.scores, v, "up"), down: sumOver(D.votes && D.votes.scores, v, "down") }; }
  function amenCount(v) { var c = sumOver(D.amens, v); return Math.max(c, S.am[v.id] || 0); }
  /* Build 1224c: hide YouTube hashtags (#shorts, #jesus ...) when a title is shown. Display only; stored titles are unchanged. */
  function dispTitle(t) { try { return cleanTitle(t); } catch (e) { return String(t == null ? "" : t); } }   /* Build 1231c */

  function amenLabel(v) { var n = amenTotal(v); return n ? "Amen · " + fmtCount(n) : "Amen"; }
  function fmtCount(n) { n = n | 0; return n >= 10000 ? Math.round(n / 1000) + "k" : n >= 1000 ? (Math.round(n / 100) / 10) + "k" : String(n); }
  function refreshRails() {
    feedEl.querySelectorAll(".slide").forEach(function (sl) {
      var v = PL.items[slideIndex(sl)]; if (!v) return;
      var ja = sl.querySelector('.jr-act[data-a="amen"] span'); if (ja) ja.textContent = amenLabel(v);
      var jab = sl.querySelector('.jr-act[data-a="amen"]'); if (jab && S.am[v.id]) jab.classList.add("on");
      if (!sl.querySelector(".rail")) return;
      var s = scoreOf(v), up = S.up[v.id], dn = S.down[v.id];
      var u = sl.querySelector('.rb[data-a="up"] span'); if (u) u.textContent = ((s.up | 0) + (up && !(s.up | 0) ? 1 : 0)) ? fmtCount((s.up | 0) + (up && !(s.up | 0) ? 1 : 0)) : "Up";
      var dnb = sl.querySelector('.rb[data-a="down"] span'); if (dnb) { var dnc = (s.down | 0) + (dn && !(s.down | 0) ? 1 : 0); dnb.textContent = dnc ? fmtCount(dnc) : "Not interested"; dnb.parentNode.classList.toggle("ni", !dnc); }
      var a = sl.querySelector('.rb.amen span, .rb[data-a="amen"] span'); if (a) { var anR = amenTotal(v); a.textContent = anR ? fmtCount(anR) : "Amen"; }
      var h = sl.querySelector('.helped-btn'); if (h) { h.textContent = helpedLabelFor(v); }
    });
  }
  function railHTML(v) {
    var sv = S.saved.some(function (x) { return x.id === v.id; });
    var hOn = false; try { hOn = helpedMine(v) > 0 || !!(S.up && S.up[v.id]); } catch (e) {}
    var an = 0; try { an = amenTotal(v); } catch (e) {}
    /* Build 1231f: light rail. Amen is the single positive reaction (old Up + This helped me fold into it). Not interested and Sound are in More. */
    return '<div class="rail rail-lite">' +
      '<button class="rb amen' + (hOn ? " on" : "") + '" data-a="helped" type="button" aria-label="Amen"><i>🙏</i><span>' + (an ? fmtCount(an) : "Amen") + '</span></button>' +
      '<button class="rb' + (sv ? " on" : "") + '" data-a="save" type="button"><i><svg class="rb-save-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16.2l-6.5-4.3-6.5 4.3V4.5a1 1 0 0 1 1-1z"/></svg></i><span>Save</span></button>' +
      '<button class="rb share" data-a="share" type="button" aria-label="Share"><i><svg class="rb-share-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#ffd86b" d="M14.2 3.3c-.63-.27-1.2.2-1.2.86v2.62C7.1 7.5 3.4 11.3 2.6 17.1c-.1.7.8 1.1 1.25.55 1.55-1.9 3.9-3.05 6.55-3.3l2.6-.25v2.6c0 .66.57 1.13 1.2.86l6.9-3.05a.95.95 0 0 0 0-1.72l-6.9-3.05z"/></svg></i><span>Share</span></button>' +
      '<button class="rb more" data-a="more" type="button" aria-label="More"><i>⋯</i><span>More</span></button></div>';
  }
  function amenTotal(v) {
    var h = helpedShown(v) || 0;
    var up = 0; try { up = scoreOf(v).up | 0; } catch (e) {}
    var am = 0; try { am = amenCount(v) | 0; } catch (e) {}
    var mineUp = (S.up && S.up[v.id] && !up) ? 1 : 0;
    return h + up + am + mineUp;
  }
  /* the Bible verse connected to each Reel (catalog verse like live /app/; curated keyword verse for Series clips) */
  function verseOf(v) { if (v.verse && v.verse.ref) return v.verse; return window.JRVerses ? window.JRVerses.verseFor(v) : null; }
  /* TA-31: full verse text scrolls as a horizontal ticker; a small X collapses the bar into a compact chip (preference kept in localStorage jr_verse_off) */
  function verseOff() { return LS.get("jr_verse_off", false) === true; }
  function vtxtHTML(t) { var q = "“" + esc(t) + "”"; return '<span class="vrun"><span class="vseg">' + q + '</span><span class="vseg vdup" aria-hidden="true">' + q + "</span></span>"; }
  function verseHTML(v) { if (v && v.noVerse) return "";   /* TA-89: shared link whose own verse could not be recovered: show no verse rather than an unrelated one */ var x = verseOf(v); if (!x) return "";
    var inner = !x.text ? '<button class="vline" data-a="verse" data-fill="1" data-ref="' + esc(x.ref) + '" type="button"><span class="vref">📖 ' + esc(x.ref) + '</span><span class="vtxt"><span class="vrun"><span class="vseg">Tap to read</span></span></span></button>'
      : '<button class="vline" data-a="verse" data-ref="' + esc(x.ref) + '" type="button"><span class="vref">📖 ' + esc(x.ref) + '</span><span class="vtxt">' + vtxtHTML(x.text) + "</span></button>";
    return '<div class="vbar' + (verseOff() ? " off" : "") + '">' + inner + '<button class="vspd" data-a="vspd" type="button" aria-label="Verse scroll speed" hidden>1\u00d7</button><button class="vx" data-a="vx" type="button" aria-label="Hide Bible verse bar">✕</button><button class="vchip" data-a="von" type="button" aria-label="Show Bible verse bar">📖 ' + esc(x.ref) + "</button></div>"; }
  /* TA-36: ticker runs at a steady reading pace (~36 px/s at 1x) no matter how long the passage is (was a fixed 18 s loop: Luke 10:30-37 = 5,577 px raced by at ~353 px/s).
   * A compact pill on the verse bar cycles 1x -> 1.5x -> 0.5x -> 0.75x -> Paused -> 1x, kept in localStorage jr_verse_speed for every Reel. */
  var VSPD = [1, 1.5, 0.5, 0.75, 0], VPXPS = 36, VPAUSE = 1.5;
  function verseSpeed() { var x = LS.get("jr_verse_speed", 1); x = x === "paused" ? 0 : +x; return VSPD.indexOf(x) >= 0 ? x : 1; }
  function spdLabel(x) { return x === 0 ? "Paused" : x + "\u00d7"; }
  function tuneVerses() { feedEl.querySelectorAll(".vbar").forEach(tuneBar); }
  function tuneBar(bar) {
    var t = bar.querySelector(".vtxt"), g = bar.querySelector(".vseg"), run = bar.querySelector(".vrun"); if (!t || !g || !run) return;
    var tick = false; bar.classList.remove("ticker");   /* TA-89: verse wraps in full instead of scrolling (start was scrolled out of view) */
    var sb = bar.querySelector(".vspd"); if (sb) { sb.hidden = !tick; sb.textContent = spdLabel(verseSpeed()); sb.classList.toggle("paused", verseSpeed() === 0); }
    if (!tick) { if (run._va) { run._va.cancel(); run._va = null; } return; }
    var em = parseFloat(getComputedStyle(run).fontSize) || 12.5, dist = g.scrollWidth + 2.5 * em;   /* one loop = one copy + the 2.5em gap (matches the old keyframes) */
    if (run._va && run._dist === dist) return applyVSpeed(run);
    var prog = 0; if (run._va) { var d0 = run._va.effect.getComputedTiming().duration; if (d0) prog = ((run._va.currentTime || 0) % d0) / d0; run._va.cancel(); }
    var total = VPAUSE + dist / VPXPS, hold = VPAUSE / total;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { run._va = null; return; }
    run._dist = dist; run.dataset.dist = Math.round(dist); run.dataset.dur = total.toFixed(2);
    run._va = run.animate([{ transform: "translateX(0)", offset: 0 }, { transform: "translateX(0)", offset: hold }, { transform: "translateX(" + (-dist) + "px)", offset: 1 }], { duration: total * 1000, iterations: Infinity, easing: "linear" });
    if (prog) run._va.currentTime = prog * total * 1000;
    applyVSpeed(run);
  }
  function applyVSpeed(run) { var a = run._va; if (!a) return; var sp = verseSpeed(); if (!sp) { a.pause(); return; } a.playbackRate = sp; if (a.playState !== "running" && !run._held) a.play(); }
  function cycleVSpeed() {
    var nx = VSPD[(VSPD.indexOf(verseSpeed()) + 1) % VSPD.length]; LS.set("jr_verse_speed", nx === 0 ? "paused" : nx);
    document.querySelectorAll(".vrun").forEach(applyVSpeed);
    document.querySelectorAll(".vspd").forEach(function (b) { b.textContent = spdLabel(nx); b.classList.toggle("paused", nx === 0); });
    toast(nx === 0 ? "Verse scrolling paused" : "Verse scroll speed " + spdLabel(nx), 1100);
  }
  /* hold a finger on the verse to pause it (was CSS :active on the old animation) */
  feedEl.addEventListener("pointerdown", function (e) { var bar = e.target.closest(".vbar.ticker"); if (!bar || e.target.closest(".vspd,.vx")) return; var run = bar.querySelector(".vrun"); if (run && run._va) { run._held = true; run._va.pause(); } });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { feedEl.addEventListener(ev, function () { feedEl.querySelectorAll(".vrun").forEach(function (run) { if (run._held) { run._held = false; applyVSpeed(run); } }); }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(tuneVerses, 0); });
  function setVerseOff(off) { LS.set("jr_verse_off", !!off); document.querySelectorAll(".vbar").forEach(function (b) { b.classList.toggle("off", !!off); }); if (!off) tuneVerses(); if (curTab === "profile") renderProfile(); }
  /* TA-36: the last Series part used to be the last slide, so swiping up did nothing ("cannot swipe out"). A Series-complete card now follows it. */
  /* TA-86 item 6: smooth continuation. After a Series or playlist ends, offer the next one (same kind, English by default). */
  function ecNextPick() {
    if (!PL.ctx || !PL.ctx.sid || PL.ctx.live) return null;
    var sid = PL.ctx.sid, mus = !!(PL.ctx.music || PL.ctx.from === "music"), cur = null, pool = [];
    try {
      if (mus) {
        var pls = (D.mt && D.mt.playlists) || [];
        cur = pls.filter(function (x) { return x.id === sid; })[0] || null;
        if (P && P.kids) return null;
        pool = pls.filter(function (x) { return x.id !== sid && (x.tracks || []).length; }).map(function (x) { return { id: x.id, title: x.title, lang: x.lang, shelf: x.shelf, chips: x.chips }; });
        if (cur) pool.sort(function (a, b) { return ((b.shelf && b.shelf === cur.shelf) ? 1 : 0) - ((a.shelf && a.shelf === cur.shelf) ? 1 : 0); });
      } else {
        cur = pvFind(sid);
        pool = (seriesList() || []).filter(function (x) { return x && x.id !== sid && !x.musicTab && !x.musicSeries; });
        if (cur && cur.row) pool = pool.slice().sort(function (a, b) { return (b.row === cur.row ? 1 : 0) - (a.row === cur.row ? 1 : 0); });
      }
    } catch (e) { return null; }
    var tl = false; try { tl = tlOptIn(); } catch (e) {}
    pool = pool.filter(function (x) {
      if (!x || !x.id || x.kids) return false;
      if (!tl && ((x.lang && x.lang !== "en") || x.dialect)) return false;
      if (!tl && /\b(tagalog|filipino|pilipino|bisaya|ilocano)\b/i.test(x.title || "")) return false;
      if (/\b(dios|jes[uú]s|iglesia|oraci[oó]n|pel[ií]cula|espa[nñ]ol)\b/i.test(x.title || "")) return false;
      try { if (blocked(x)) return false; } catch (e) {}
      return true;
    });
    if (!pool.length) return null;
    return pool[fzHash("ecn|" + sid + "|" + fzWeek()) % Math.min(pool.length, 6)];
  }
  function endHTML(v, i) {
    var mus = !!(PL.ctx && PL.ctx.music), backM = !!(PL.ctx && PL.ctx.from === "music"), w = mus ? pillWord() : "Part";
    return '<div class="slide endcard" data-i="' + i + '"><div class="ec-in"><div class="ec-ico">\u271d</div><h2>' + (mus ? "Playlist complete" : "Series complete") + ' \ud83d\ude4f</h2><p>' + esc(v.title || "") + ' \u00b7 ' + (PL.ctx && PL.ctx.sid && dmSeriesOf(PL.ctx.sid) ? dmCountLabel(Object.assign({}, dmSeriesOf(PL.ctx.sid), { episodes: PL.items.filter(function (x) { return x.type !== "end"; }) })) : v.m + (mus ? " " + w.toLowerCase() + "s" : " parts")) + '</p>' +
      '<button class="ec-btn gold" data-a="ecback" type="button">\u2190 ' + (backM ? "Back to Music" : "Back to Reels") + '</button><button class="ec-btn" data-a="ecreplay" type="button">\u21ba Watch ' + w + ' 1 again</button>' +
      (function () { var nx = ecNextPick(); return nx ? '<button class="ec-btn ec-next" data-a="ecnext" data-sid="' + esc(nx.id) + '" type="button">\u25b6 ' + (mus ? "Next playlist: " : "Next series: ") + esc(nx.title || "") + '</button>' : ""; })() +
      '<p class="hint">↓ Swipe down to rewatch ' + w + ' ' + v.m + '</p></div></div>';
  }
  function slideHTML(v, i) {
    if (v.type === "vibe") return vibeHTML(v, i);
    if (v.type === "end") return endHTML(v, i);
    if (v.type === "party") return partySlideHTML(v, i);
    var inSeries = !!(PL.ctx && PL.ctx.sid);
    var ajBar = (v.ajTop || v.ajGuide) && !inSeries ? ajBarHTML(v) : "";
    var showSeriesBar = v.type === "clip" && !inSeries;
    var showMusicBar = !!(v.isMusicShort && !inSeries && !(P && P.kids));
    var seriesBar = showSeriesBar
      ? '<div class="series-bar" role="group" aria-label="Series: ' + esc(v.series || "Series") + ' (Part ' + v.n + ' of ' + v.m + ')">' +
          '<button class="sb-nav" data-a="sprev" type="button" aria-label="Previous part">◀</button>' +
          '<button class="sb-main" data-a="peel" type="button" aria-label="Watch full series: ' + esc(v.series || "Series") + ' (Part ' + v.n + ' of ' + v.m + ')">' +
          '<span class="sb-kicker">◀ Swipe · Part ' + v.n + ' of ' + v.m + ' ▶</span>' +
          (v.series ? '<span class="sb-name">' + esc(v.series) + '</span>' : '') + '</button>' +
          '<button class="sb-nav" data-a="snext" type="button" aria-label="Next part">▶</button>' +
          '<button class="sb-cta" data-a="peel" type="button">Series →</button>' + (v.dramaSlice && !(P && P.kids) && !isTeen() ? '<button class="sb-cta sb-full" data-a="dmfull" type="button">▶ ' + (/^dm-/.test(v.sid || "") && D.dramaLocal[v.sid] && D.dramaLocal[v.sid].kind === "series_ep" ? "Watch Full Episode" : "Watch Full Movie") + '</button>' : '') + '</div>'
      : (showMusicBar
        ? '<button class="music-bar" data-a="openmusic" type="button" aria-label="Open full song and playlist: ' + esc(v.musicSeriesTitle || "Christian Music") + '">' +
            '<span class="sb-main"><span class="sb-kicker">🎵 MUSIC SHORT · ' + esc(v.musicSeriesTitle || "Christian Music") + '</span>' +
            '<span class="sb-name">' + esc(v.a ? v.a + " — " + v.t : v.t) + '</span></span>' +
            '<span class="sb-cta">Full song →</span></button>'
        : "");
    var pill = v.liveLabel && PL.ctx && PL.ctx.live ? '<span class="live-feed-pill' + (v.replay ? " replay" : "") + '">' + esc(v.liveLabel) + "</span>" : v.type === "clip" && inSeries ? '<button class="part-pill" data-a="peel" type="button">' + (v.fullMovie && dmSeriesOf(v.sid) ? dmFullWord(v.sid) : pillWord() + " " + v.n + " of " + (dmHasFullInPlayer(v.sid) || (dmSeriesOf(v.sid) && v.m > 1) ? (dmHasFullInPlayer(v.sid) ? dmClipCount(PL.items) : v.m - 1) : v.m)) + " · " + esc(v.series) + "</button>" + (v.dramaSlice && PL.ctx && D.dramaLocal[PL.ctx.sid] ? '<button class="part-pill dm-full-pill" data-a="dmfullpart" type="button">▶ ' + esc(D.dramaLocal[PL.ctx.sid].fullLabel || "Watch Full Movie") + "</button>" : "") : "";
    var dn = v.type === "clip" && v.donate && /^https:\/\//.test(v.donate.url || "") ? v.donate : null;   /* TA-28: data-driven charity pill (series.donate only) */
    if (dn) pill += '<a class="cap-donate" href="' + esc(dn.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Donate directly to ' + esc(dn.org || "this ministry") + ' (501(c)(3))"><svg class="shield" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.2 4.5 5v6.2c0 4.7 3.1 8.9 7.5 10.6 4.4-1.7 7.5-5.9 7.5-10.6V5L12 2.2z" fill="#f5c542" stroke="#ffe08a" stroke-width="1.4" stroke-linejoin="round"/><path d="m8.2 12.1 2.6 2.6 5-5.2" fill="none" stroke="#2a1f05" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Donate · 501(c)(3) ↗</span></a>';
    var tier = v.tier === 1 || v.type === "clip" ? '<span class="tier t1">' + (v.type === "clip" ? "SERIES" : (v.isMusicShort ? "MUSIC" : "TOP")) + "</span>" : "";
    var hMine = helpedMine(v), hOn = hMine > 0;
    var helpedBtn = "";   /* Build 1231f: Amen is in the rail */
    var whoEl = v.a ? '<button class="who" data-a="creator" type="button" aria-label="More from ' + esc(v.a) + '">' + esc(v.a) + tier + '<span class="who-go">›</span></button>' : '<div class="who">' + tier + "</div>";
    var deferPoster = isDataSaver() ? (i > 0) : (i > 1);
    var lightPoster = (i === 0) || isDataSaver();
    return '<div class="slide' + (ajBar || showSeriesBar || showMusicBar ? " has-series" : "") + (v.ajTop ? " aj-top" : "") + (v.ajGuide ? " aj-guide" : "") + '" data-i="' + i + '"><div class="vbox"><div class="jr-swipe-band" aria-hidden="true"></div>' + thumbImgHTML(v.v, "poster", i === 0, deferPoster, lightPoster) + '</div>' + (ajBar || seriesBar) + railHTML(v) +
      (function () {
          var vsHtml = "";
          if (v.weeklyHelpful) vsHtml += '<div class="vs-weekly">✨ This week&apos;s most helpful</div>';
          if (v.sharedByViewer) {
            var whoShared = v.sharedBy ? ("💛 Shared by " + esc(String(v.sharedBy).slice(0, 24))) : "💛 Shared by a viewer";
            var noteShort = v.sharedNote ? ('<span class="vs-note">“' + esc(String(v.sharedNote).slice(0, 110)) + '”</span>') : "";
            vsHtml += '<div class="vs-wrap"><span class="vs-tag">' + whoShared + '</span>' + noteShort + '</div>';
          }
          return (function () {
          var isSeriesSlide = !!(v.type === "clip" || (PL.ctx && PL.ctx.sid));
          var flOn = !!(v.a && window.JRFollows && JRFollows.has(v.a));
          var svOn = S.saved.some(function (x) { return x.id === v.id || x.v === v.v; });
          var simBadge = v.similarFrom ? '<div class="jr-sim-chip">✨ Similar on JesusTV.app</div>' : "";
          var actRow = '<div class="jr-act-row" role="toolbar" aria-label="Video actions">' +
            (!isSeriesSlide ? '<button class="jr-act jr-act-amen" data-a="amen" type="button" aria-label="Amen"><i aria-hidden="true">🙏</i><span>' + esc(amenLabel(v)) + '</span></button>' : '') +
            '<button class="jr-act jr-act-share" data-a="share" type="button" aria-label="Share"><i aria-hidden="true">↗</i><span>Share</span></button>' +
            (v.a ? '<button class="jr-act jr-act-follow' + (flOn ? ' on' : '') + '" data-a="follow" data-author="' + esc(v.a) + '" type="button" aria-label="' + (flOn ? 'Following ' : 'Follow ') + esc(v.a) + '"><i aria-hidden="true">' + (flOn ? '✓' : '＋') + '</i><span>' + (flOn ? 'Following' : 'Follow') + '</span></button>' : '') +
            (v.a ? '<button class="jr-act jr-act-more" data-a="creator" type="button" aria-label="More from ' + esc(v.a) + '"><i aria-hidden="true">▦</i><span>More</span></button>' : '<button class="jr-act jr-act-more" data-a="more" type="button" aria-label="More"><i aria-hidden="true">⋯</i><span>More</span></button>') +
            '<button class="jr-act jr-act-save' + (svOn ? ' on' : '') + '" data-a="save" type="button" aria-label="Save"><i aria-hidden="true">🔖</i><span>' + (svOn ? 'Saved' : 'Save') + '</span></button>' +
          '</div>';
          return '<div class="cap">' + simBadge + pill + vsHtml + verseHTML(v) + '' + (v.isSeriesMoment && v.sid && !PL.ctx ? '<a class="jr-full-ep-btn" data-a="watch-full" data-sid="' + esc(v.sid) + '" data-ep="' + (v.epIdx | 0) + '" data-start="' + (v.start | 0) + '" href="/app/?' + (seriesTestOn() ? 'seriestest=1&amp;' : '') + 'sid=' + encodeURIComponent(v.sid) + '&amp;ep=' + (v.epIdx | 0) + '&amp;t=' + (v.start | 0) + '">▶ Watch full episode</a>' : '') + '<div class="ttl">' + esc(dispTitle(v.t)) + '</div><div class="cap-foot">' + whoEl + helpedBtn + '</div>' + actRow + '</div></div>';
        })()
        })()
  }
  function render(items, start, keepFs) {
    setTimeout(tuneVerses, 60);
    parkPlayer(!!(keepFs || PL.fs)); hideUpNext();
    PL.items = items; PL.active = -1;
    feedEl.innerHTML = items.length ? items.map(slideHTML).join("") : '<div class="empty" style="padding-top:40%">' + (D.ready ? "Nothing here yet. Try another lane." : "Loading Reels…") + "</div>";
    bindPosters(); feedEl.querySelectorAll(".slide.has-series").forEach(function (sl) { var b = sl.querySelector(".series-bar, .music-bar"); if (b) { var h = Math.ceil(b.getBoundingClientRect().height); if (h) sl.style.setProperty("--sbar-h", h + "px"); } });
    var i = clamp(start || 0, 0, Math.max(0, items.length - 1));
    feedEl.scrollTop = i * feedEl.clientHeight;
    requestAnimationFrame(function () { activate(i); });
  }
  function hydrateSlide(idx) {
    var indices = isDataSaver() ? [idx] : [idx, idx + 1];
    indices.forEach(function (k) {
      var sl = k >= 0 ? feedEl.children[k] : null; if (!sl) return;
      var img = sl.querySelector("img.poster[data-src]");
      if (img) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
    });
  }
  function bindPosters() {
    setTimeout(tuneVerses, 30);
    feedEl.querySelectorAll(".slide .poster").forEach(function (img) {
      if (img.dataset.b) return; img.dataset.b = "1";
      var chk = function () { if (img.naturalWidth && img.naturalWidth <= 120) dead(img); };
      img.addEventListener("error", function () { dead(img); });
      img.addEventListener("load", chk); if (img.complete) chk();
    });
  }
  function slideIndex(el) { return Array.prototype.indexOf.call(feedEl.children, el); }
  function boxOf(i) { var sl = i >= 0 ? feedEl.children[i] : null; return sl ? sl.querySelector(".vbox") : null; }
  function dead(img) {   /* dead thumbnail = dead video: purge it (never the one on screen) */
    var sl = img.closest(".slide"); if (!sl) return; var i = slideIndex(sl), v = PL.items[i]; if (!v) return;
    markDeadId(v.v);
    if (i > PL.active) { sl.remove(); PL.items.splice(i, 1); }
  }
  function snapFeedToSlide() {
    if (Date.now() - (PL.fsT || 0) < 450) return;
    var h = Math.max(1, feedEl.clientHeight);
    var maxI = Math.max(0, (PL.items ? PL.items.length : feedEl.children.length) - 1);
    var i = clamp(Math.round(feedEl.scrollTop / h), 0, maxI);
    var target = i * h;
    if (Math.abs(feedEl.scrollTop - target) > 2) {
      try { feedEl.scrollTo({ top: target, behavior: "smooth" }); } catch (e) { feedEl.scrollTop = target; }
      clearTimeout(PL.snapFixT);
      PL.snapFixT = setTimeout(function () {
        var h2 = Math.max(1, feedEl.clientHeight);
        var i2 = clamp(Math.round(feedEl.scrollTop / h2), 0, Math.max(0, feedEl.children.length - 1));
        if (Math.abs(feedEl.scrollTop - i2 * h2) > 2) feedEl.scrollTop = i2 * h2;
        if (i2 !== PL.active) activate(i2);
      }, 260);
    }
    if (i !== PL.active) activate(i);
  }
  feedEl.addEventListener("scroll", function () {
    placeHostSoon();
    clearTimeout(PL.st); PL.st = setTimeout(snapFeedToSlide, 140);
  }, { passive: true });
  feedEl.addEventListener("scrollend", snapFeedToSlide, { passive: true });
  feedEl.addEventListener("touchend", function () { clearTimeout(PL.st); PL.st = setTimeout(snapFeedToSlide, 180); }, { passive: true });
  function goTo(i) { if (i < 0 || i >= PL.items.length) return; feedEl.scrollTo({ top: i * feedEl.clientHeight, behavior: "smooth" }); activate(i); }
  /* ---------- TA-83 (?b=1223a): Per-video Resume Position (session + localStorage) ---------- */
  var POS_KEY = "jr_resume_v1", POS_MEM = LS.get(POS_KEY, {}), POS_LAST_LS = 0;
  function posKey(v) { return v ? String(v.id || v.v || "") : ""; }
  function getSavedPos(v) {
    var k = posKey(v); if (!k) return 0;
    var e = POS_MEM[k]; if (!e || typeof e.t !== "number") return 0;
    if (Date.now() - (e.ts || 0) > 14 * 86400000) { delete POS_MEM[k]; return 0; }
    var a = v.start | 0, b = (v.end && v.end > a) ? v.end : (e.d || 0);
    if (e.t < a + 3) return 0;
    if (b > a + 8 && e.t > b - 4) return 0;
    return e.t;
  }
  function flushPosLS(force) {
    var now = Date.now(); if (!force && now - POS_LAST_LS < 4500) return;
    POS_LAST_LS = now;
    var keys = Object.keys(POS_MEM);
    if (keys.length > 120) {
      keys.sort(function (a, b) { return (POS_MEM[b].ts || 0) - (POS_MEM[a].ts || 0); });
      keys.slice(120).forEach(function (k) { delete POS_MEM[k]; });
    }
    LS.set(POS_KEY, POS_MEM);
  }
  function savePos(v, t, dur, forceLS) {
    if (!v || v.type === "vibe" || v.type === "end" || (PL.ctx && PL.ctx.live)) return;
    var k = posKey(v); if (!k) return;
    var a = v.start | 0, b = (v.end && v.end > a) ? v.end : (dur || 0);
    if (t < a + 3) return;
    if (b > a + 8 && t > b - 4) { clearSavedPos(v); return; }
    POS_MEM[k] = { t: Math.floor(t), d: Math.floor(b || 0), ts: Date.now() };
    flushPosLS(!!forceLS);
  }
  function clearSavedPos(v) {
    var k = posKey(v); if (!k || !POS_MEM[k]) return;
    delete POS_MEM[k]; flushPosLS(true);
  }
  function saveCurPos(forceLS) {
    if (!PL.ready || PL.on < 0 || !PL.cur) return;
    try {
      var t = PL.yt.getCurrentTime() || 0, d = PL.yt.getDuration() || 0;
      if (t > 0) savePos(PL.cur, t, d, forceLS);
    } catch (e) {}
  }
  function resumeStartOf(v) {
    var base = v.start || 0, saved = getSavedPos(v);
    if (saved > base + 3) return Math.floor(saved);
    return base;
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) saveCurPos(true); });
  window.addEventListener("pagehide", function () { saveCurPos(true); });

  function leaveActive() {
    saveCurPos(true);
    clearTimeout(PL.seenT);
    clearTimeout(PL.tasteT);
    var v = PL.items[PL.active]; if (!v || v.type === "vibe" || v.type === "end" || !PL.t0) return;
    var dwell = (Date.now() - PL.t0) / 1000;
    if (!PL.ctx && dwell >= 0.4) markReelSeen(v);
    if (dwell >= 15 && !v._t10) { v._t10 = 1; recordTaste(v, 3); scheduleTailAdapt(); }
    else if (dwell >= 10 && !v._t10) { v._t10 = 1; recordTaste(v, 2); }
    else if (dwell >= 0.25 && dwell < 3.0 && v.type !== "party" && !v._t10) { recordTaste(v, -2.5); PL.fastSkips = (PL.fastSkips || 0) + 1; if (PL.fastSkips >= 2) { PL.fastSkips = 0; scheduleTailAdapt(); } }
    if (dwell >= 20 && !v._icomp) { v._icomp = 1; intelSend("complete", v.v || v.id); }
    else if (dwell >= 0.4 && dwell < 4 && v.type !== "party") { intelSend("skip", v.v || v.id); }
    if (dwell > 4) { trainLanes(v.lanes || lanesOf(v), 1); S.seen[v.id] = 1; S.hist.unshift({ id: v.id, v: v.v, t: v.t, a: v.a, ts: Date.now() }); S.hist = S.hist.slice(0, 200); save(); PL.tick++; }
    PL.t0 = 0;
  }
  var SWM = { t0: 0, i: -1, done: true, last: null, samples: [] };
  window.JRSwipeStats = function () { return { last: SWM.last, samples: SWM.samples.slice(-20) }; };

  /* Build 0101f: One-time gentle family profiles tip after 3 videos watched (never on TV/fullscreen/Kid Mode, auto-hides after 8s, once ever). */
  var famTipSeen = {};
  function maybeShowFamilyTip(v) {
    try {
      if (!v || !v.v || v.type === "end" || v.type === "vibe") return;
      if (localStorage.getItem("jr_family_tip_v1") === "1") return;
      if ((P && P.kids) || PL.fs || curTab === "tv" || document.body.classList.contains("tv-open") || document.body.classList.contains("fs-mode")) return;
      if ($("#jrFamilyTip")) return;
      famTipSeen[v.v] = 1;
      if (Object.keys(famTipSeen).length < 3) return;
      localStorage.setItem("jr_family_tip_v1", "1");
      var el = document.createElement("div");
      el.id = "jrFamilyTip";
      el.setAttribute("role", "status");
      el.innerHTML = '<span class="ft-tx">Family watching too? Add profiles in Profile</span><button class="ft-go" type="button">Profiles</button><button class="ft-x" type="button" aria-label="Dismiss tip">✕</button>';
      var hide = function () { clearTimeout(el._t); try { el.remove(); } catch (e) {} };
      el.querySelector(".ft-x").addEventListener("click", hide);
      el.querySelector(".ft-go").addEventListener("click", function () { hide(); requestSwitch(); });
      document.body.appendChild(el);
      el._t = setTimeout(hide, 8000);
    } catch (e) {}
  }
  function activate(i) {
    try { maybeShowFamilyTip(PL.items[i]); } catch (eFt) {}
    try { if (typeof LP !== "undefined") { LP.err = false; LP.t = Date.now(); } } catch (e) {}
    if (PL.tvHold) return;   /* Build 1231e: the feed never advances while TV is open */
    if (i === PL.active || i < 0 || i >= PL.items.length) return;
    if (!PL.ctx) { SWM.t0 = performance.now(); SWM.i = i; SWM.done = false; }   /* Build 1231g: swipe-to-first-frame timer starts at the swipe */
    leaveActive(); parkPlayer(true); hideUpNext();
    PL.active = i; var v = PL.items[i];
    document.body.classList.toggle("aj-top-current", !!(feedEl.children[i] && feedEl.children[i].classList.contains("aj-top")));   /* Build 1224h: desktop top Reel rail sits in the right black side area; hide it once another Reel is current */
    /* Build 1224c: after the first swipe on Reels, fold the topic pills away to clear the screen; the slim "Topics" button brings them back. */
    if (!PL.ctx && i > 0 && curTab === "reels") { document.body.classList.add("lanes-collapsed"); }
    if (PL.ctx) syncLane();
    if (v && v.gi) markGiSlideShown(v);
    if (v && !PL.ctx && v.type !== "vibe" && v.type !== "end") {
      try {
        if (!localStorage.getItem("jrm_first_use")) localStorage.setItem("jrm_first_use", String(Date.now()));
        var wn = (Number(localStorage.getItem("jrm_reels_watched") || 0) || 0) + 1;
        localStorage.setItem("jrm_reels_watched", String(wn));
        if (wn >= 20) maybeRequestPlayReview("week7");
      } catch (eW) {}
    }
    if (!v || v.type === "vibe" || v.type === "end") { if (PL.pip) pipEnd(true); return; }
    PL.t0 = Date.now();
    clearTimeout(PL.seenT);
    if (!PL.ctx) { PL.seenT = setTimeout(function () { if (PL.active === i && PL.items[i] === v) markReelSeen(v); }, 2000); }
    clearTimeout(PL.tasteT);
    PL.tasteT = setTimeout(function () { if (PL.active === i && PL.items[i] === v && !v._t10) { v._t10 = 1; recordTaste(v, 2); } }, 10000);
    hydrateSlide(i);
    if (PL.firstPlayed) fillVerses(feedEl.children[i]);
    if (curTab === "reels" || PL.pip) mount(i);
    if (PL.fs) { fsLandscape(); syncFsNav(); }
    setTimeout(nativeReport, 0);
    if (!PL.ctx && !D.ready && i >= Math.max(8, PL.items.length - 6)) ensureSecondaryData();
    if (!PL.ctx && S.lane === "foryou" && PL.tick >= 3) { PL.tick = 0; refreshTail(); }
    if (!PL.ctx && !(P && P.kids) && !isTeen() && curTab === "reels") maybeFetchMoreReels();
  }
  /* lay the one player over the active slide's video box (follows the swipe; skipped in PiP / full screen) */
  function placeHost() {
    PL.raf = 0;
    if (PL.pip) return;
    var vb = PL.on >= 0 && curTab === "reels" ? boxOf(PL.on) : null;
    if (!vb) { host.classList.add("away"); hair.classList.add("hide"); ctl.classList.add("gone"); return; }
    var r = vb.getBoundingClientRect(), m = mainEl.getBoundingClientRect(), sl = vb.parentNode.getBoundingClientRect();
    host.classList.remove("away"); hair.classList.remove("hide"); ctl.classList.remove("gone");
    host.style.transform = "translate3d(" + (r.left - m.left) + "px," + (r.top - m.top) + "px,0)";
    host.style.width = r.width + "px"; host.style.height = r.height + "px";
    /* Build 1224c: when the dock strip (daily moment / Home Screen banner) makes a portrait Reel short and wide, YouTube letterboxes the vertical video and shows its "AI" info chip in the side bars.
       Make the player layer as tall as a 9:16 frame of this width and center it, clipped by the video box, so the video fills the Reel like before. */
    (function () { var tall = 0; try { var sl0 = vb.parentNode; var po = sl0.querySelector(".vbox .poster"); if (false && !PL.fs && r.width > 0   /* Build 1231i: never oversize-and-clip the YouTube player; it letterboxes inside its box, poster shows behind */ && r.width < 900 && r.height < r.width * 16 / 9 - 2) tall   /* Build 1231i: short landscape never crops the YouTube player (controls/logo stay visible) */ = Math.ceil(r.width * 16 / 9); } catch (e) {}
      if (tall) { host.style.height = tall + "px"; host.style.transform = "translate3d(" + (r.left - m.left) + "px," + (r.top - m.top - (tall - r.height) / 2) + "px,0)"; host.style.clipPath = "inset(" + ((tall - r.height) / 2) + "px 0)"; }
      else if (host.style.clipPath) { host.style.clipPath = ""; } })();
    hair.style.left = (r.left - m.left + 10) + "px"; hair.style.top = (r.bottom - m.top - 5) + "px"; hair.style.width = Math.max(0, r.width - 20) + "px";
    var sbEl = vb.parentNode.querySelector(".series-bar, .music-bar"); var sbH = sbEl ? Math.ceil(sbEl.getBoundingClientRect().height) : 0; if (sbH) vb.parentNode.style.setProperty("--sbar-h", sbH + "px"); ctl.style.left = (r.left - m.left) + "px";
    /* Play 1.0.19: 2-row control bar - keep clear of the right action rail and sit fully above the slide bottom / Series strip */
    var ctlRight = r.right, railEl = vb.parentNode.querySelector(".rail");
    if (railEl && !PL.fs) { var rr = railEl.getBoundingClientRect(); if (rr.width > 0 && rr.left < r.right - 2 && rr.right > r.left) ctlRight = Math.min(ctlRight, rr.left - 6); }
    ctl.style.width = Math.max(180, ctlRight - r.left) + "px";
    var ctlH = ctl.offsetHeight || 92;
    ctl.style.top = (sl.bottom - m.top - ctlH - 4 - sbH) + "px";
  }
  function placeHostSoon() { if (!PL.raf) PL.raf = requestAnimationFrame(placeHost); }
  /* Build 1224c: the video box can change size after the player was placed (Series caption/verse grows, dock strip opens or closes, topic pills fold). Re-fit the player layer so it never spills over the Series pill, title or verse. */
  if (window.ResizeObserver) { try { var hostRO = new ResizeObserver(function () { placeHostSoon(); }); hostRO.observe(feedEl); } catch (e) {} }
  if (window.ResizeObserver) { try { PL.vbRO = new ResizeObserver(function () { placeHostSoon(); }); } catch (e) {} }
  function watchBox(i) { if (!PL.vbRO) return; try { PL.vbRO.disconnect(); var vb = boxOf(i); if (vb) { PL.vbRO.observe(vb); if (vb.parentNode) { PL.vbRO.observe(vb.parentNode); var cp = vb.parentNode.querySelector(".cap"); if (cp) PL.vbRO.observe(cp); } } } catch (e) {} }
  window.addEventListener("resize", placeHostSoon);
  /* ---------- Build 1231b: cue-only preload of the next Reel ---------- */
  var cueHost = $("#ytCueHost");
  var CUE = { yt: null, ready: false, v: "", start: 0, building: false, host: null };
  CUE.host = cueHost;
  function cueTarget() {
    if (PL.ctx || PL.on < 0) return null;
    var n = PL.active + 1;
    while (n < PL.items.length && PL.items[n] && (PL.items[n].type === "vibe" || PL.items[n].gi)) n++;
    var v = PL.items[n];
    if (!v || !v.v || v.type === "end" || v.type === "vibe") return null;
    return v;
  }
  function cueNext() {
    try {
      if (PL.tvHold) return;   /* Build 1231e: no Reels preload while TV is open */
      if (!cueHost || PL.ctx || PL.pip || !PL.playing || document.hidden) return;
      if (!(window.YT && YT.Player)) return;
      var v = cueTarget(); if (!v) return;
      var st = v.start || 0;
      if (CUE.v === v.v && (CUE.start | 0) === (st | 0) && CUE.yt) return;
      CUE.v = v.v; CUE.start = st;
      if (!CUE.yt) {
        if (CUE.building) return;
        CUE.building = true;
        var slot = CUE.host.querySelector("div");
        if (!slot) { CUE.building = false; return; }
        if (!slot.id) slot.id = "ytCue";
        CUE.yt = new YT.Player(slot.id, {
          videoId: v.v, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
          playerVars: { cc_load_policy: 1, cc_lang_pref: ((navigator.language||"en").split("-")[0]||"en"), autoplay: 0, enablejsapi: 1, playsinline: 1, controls: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, mute: 1, start: st, origin: location.origin },
          events: {
            onReady: function (e) {
              CUE.ready = true; CUE.building = false;
              try { var ifr = e.target.getIframe && e.target.getIframe(); prepIframe(ifr); e.target.mute(); e.target.cueVideoById({ videoId: CUE.v, startSeconds: CUE.start || 0 }); } catch (er) {}
            },
            onStateChange: function (e) { if (e.target === PL.yt) onState(e); else if (e.data === 1) { try { e.target.mute(); e.target.pauseVideo(); } catch (er) {} } },
            onError: function (e) { if (e.target === PL.yt) onErr(e); }
          }
        });
        return;
      }
      if (!CUE.ready) return;
      try { CUE.yt.mute(); CUE.yt.cueVideoById({ videoId: v.v, startSeconds: st }); } catch (e) {}
    } catch (e) {}
  }
  /* Build 1231g: cue a second Reel ahead (active + 2) in its own muted player, never shown. */
  var CUE2 = { yt: null, ready: false, v: "", building: false };
  function cueTarget2() {
    if (PL.ctx || PL.on < 0) return null;
    var n = PL.active + 1, seen = 0;
    while (n < PL.items.length) { var it = PL.items[n]; if (it && it.v && it.type !== "vibe" && it.type !== "end" && !it.gi) { seen++; if (seen === 2) return it; } n++; }
    return null;
  }
  function cueSecond() {
    try {
      if (PL.tvHold || PL.ctx || PL.pip || !PL.playing || document.hidden) return;
      if (!(window.YT && YT.Player)) return;
      var v = cueTarget2(); if (!v) return;
      var st = v.start || 0;
      if (CUE2.v === v.v && CUE2.yt) return;
      CUE2.v = v.v;
      if (!CUE2.yt) {
        if (CUE2.building || !document.getElementById("ytCue2")) return;
        CUE2.building = true;
        CUE2.yt = new YT.Player("ytCue2", {
          videoId: v.v, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
          playerVars: { autoplay: 0, enablejsapi: 1, playsinline: 1, controls: 1, rel: 0, iv_load_policy: 3, mute: 1, start: st, origin: location.origin },
          events: {
            onReady: function (e) { CUE2.ready = true; CUE2.building = false; try { e.target.mute(); e.target.cueVideoById({ videoId: CUE2.v, startSeconds: st }); } catch (er) {} },
            onStateChange: function (e) { if (e.data === 1) { try { e.target.mute(); e.target.pauseVideo(); } catch (er) {} } }
          }
        });
        return;
      }
      if (!CUE2.ready) return;
      try { CUE2.yt.mute(); CUE2.yt.cueVideoById({ videoId: v.v, startSeconds: st }); } catch (e) {}
    } catch (e) {}
  }
  /* Build 1231f: warm the poster frames of the next 2 Reels so a swipe never shows a blank slide; keep at most 3 YouTube iframes alive. */
  var posterWarm = {};
  function warmNextPosters() {
    try {
      for (var k = 1; k <= 2; k++) {
        var v = PL.items[PL.active + k];
        if (!v || !v.v || posterWarm[v.v]) continue;
        posterWarm[v.v] = 1;
        var im = new Image(); im.decoding = "async"; im.src = "https://i.ytimg.com/vi/" + v.v + "/hqdefault.jpg";
      }
      var frames = document.querySelectorAll("#ytHost iframe, #ytCueHost iframe, #jrTv iframe");
      if (frames.length > 3) { for (var j = 0; j < frames.length && document.querySelectorAll("#ytHost iframe, #ytCueHost iframe, #jrTv iframe").length > 3; j++) { var fr = frames[j]; if (fr && fr.closest && fr.closest(".away") && !fr.closest("#jrTv")) { fr.remove(); } } }
    } catch (e) {}
  }
  function promoteCue(v) {
    if (PL.tvHold) return false;
    if (!v || !CUE.yt || !CUE.ready || !cueHost || PL.ctx || PL.pip) return false;
    if (CUE.v !== v.v || (CUE.start | 0) !== ((v.start || 0) | 0)) return false;
    var oldYt = PL.yt, oldHost = host, newHost = CUE.host;
    if (!oldYt || !newHost || newHost === oldHost) return false;
    try { oldYt.mute(); oldYt.pauseVideo(); } catch (e) {}
    PL.yt = CUE.yt; PL.ready = true;
    CUE.yt = oldYt; CUE.host = oldHost; CUE.ready = true; CUE.v = ""; CUE.start = 0;
    host = newHost;
    oldHost.classList.add("away"); oldHost.classList.remove("on", "yt-live");
    oldHost.classList.add("yt-cue"); oldHost.setAttribute("aria-hidden", "true");
    newHost.classList.remove("away", "yt-cue"); newHost.removeAttribute("aria-hidden");
    newHost.classList.add("yt-live");
    PL.iframe = null;
    try { PL.iframe = PL.yt.getIframe && PL.yt.getIframe(); prepIframe(PL.iframe); } catch (e) {}
    PL.loadAt = Date.now(); PL.loads++; PL.kick = 0; PL.iosKick = 0; PL.userPaused = false;
    try { PL.yt.mute(); PL.yt.playVideo(); } catch (e) {}
    return true;
  }
  function mount(i) {
    var v = PL.items[i], sl = feedEl.children[i]; if (!v || !sl || v.type === "vibe" || v.type === "end") return;
    PL.on = i; PL.cur = v; PL.ended = false; PL.yt5Retries = 0; watchBox(i); PL.playing = false; PL.paused = false; PL.userPaused = false; PL.rebuilds = 0; PL.iosUnmuteAt = 0; PL.startFb = false;
    host.classList.remove("on"); placeHost(); if (PL.fs) fsLandscape();
    /* TA-86 item 12: a new Reel starts clean (no control bar after a swipe); controls appear only on tap */
    clearTimeout(PL.ctlT); ctl.classList.add("hide"); $("#fsExit").classList.add("hide");
    setPlayIcon(); syncSoundPill();
    lpStart();
    intelSend("play", v.v || v.id);
    if (!JR_FIRST_MOUNT_AT) {
      JR_FIRST_MOUNT_AT = Date.now();
      JR_FP_TIMEOUT = setTimeout(function () {
        if (!JR_FP_SENT && !document.hidden && JR_PE_SENT < 2 && !(PL.cur && (PL.cur.notStarted || PL.cur.unavailable))) {   /* TA-89: a scheduled live that has not started is not a playback failure */
          JR_PE_SENT++;
          intelSend("play_err", PL.cur ? (PL.cur.v || PL.cur.id) : "", "", { code: "timeout15s", ms: Date.now() - JR_BOOT_T0, ds: isDataSaver() });
        }
      }, 15000);
    }
    if (!PL.yt) createPlayer(); else if (promoteCue(v)) { /* cued next Reel starts from the preloaded player */ } else if (PL.ready) loadInto(v);
  }
  function prepIframe(ifr) {
    if (!ifr) return;
    try {
      ifr.setAttribute("playsinline", "1");
      ifr.setAttribute("webkit-playsinline", "1");
      ifr.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope");
    } catch (er) {}
  }
  function recreatePlayer() {
    PL.rebuilds = (PL.rebuilds || 0) + 1;
    try { if (PL.yt && PL.yt.destroy) PL.yt.destroy(); } catch (er) {}
    PL.yt = null; PL.ready = false; PL.iframe = null;
    var slotId = host && host.id === "ytCueHost" ? "ytCue" : "ytOne";
    if (!document.getElementById(slotId)) {
      var d = document.createElement("div"); d.id = slotId; host.innerHTML = ""; host.appendChild(d);
    }
    if (PL.on >= 0 && PL.cur) createPlayer();
  }
  var prevYTReady = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = function () {
    if (typeof prevYTReady === "function") try { prevYTReady(); } catch (e) {}
    if (PL.on >= 0 && PL.cur && !PL.yt) createPlayer();
  };
  function createPlayer() {
    if (!(window.YT && YT.Player)) { if (!PL.wait) PL.wait = setTimeout(function () { PL.wait = 0; if (PL.on >= 0 && !PL.yt) createPlayer(); }, 180); return; }
    var v = PL.cur; if (!v) return;
    PL.ready = false; PL.readyWaitAt = Date.now(); PL.loadAt = Date.now(); PL.loads = 1; PL.kick = 0; PL.iosKick = 0;
    /* TA-62 (?v=1218t): ALWAYS pass mute: 1 in playerVars so Chrome, Safari, and iOS Safari allow instant inline autoplay; onState(1) unmutes cleanly when PL.sound is on. */
    var rStart = resumeStartOf(v);
    PL.resumedFrom = (rStart > (v.start || 0) + 4) ? rStart : 0;
    var pv = { cc_load_policy: 1, cc_lang_pref: ((navigator.language||"en").split("-")[0]||"en"), autoplay: 1, enablejsapi: 1, playsinline: 1, controls: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, mute: 1, start: rStart, origin: location.origin };
    if (v.end) pv.end = v.end;
    if (lightStart()) pv.suggestedQuality = "small";
    PL.yt = new YT.Player(host && host.id === "ytCueHost" ? "ytCue" : "ytOne", {
      videoId: v.v, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com", playerVars: pv,
      events: {
        onReady: function (e) {
          PL.ready = true; PL.loadAt = Date.now(); PL.kick = 0; PL.iosKick = 0;
          PL.iframe = e.target.getIframe && e.target.getIframe();
          prepIframe(PL.iframe);
          if (PL.on < 0 || !PL.cur || PL.tvHold) { try { e.target.mute(); e.target.pauseVideo(); } catch (er) {} return; }   /* TA-54; Build 1231e: TV open */
          if (lightStart() && e.target.setPlaybackQuality) { try { e.target.setPlaybackQuality("small"); } catch (er) {} }
          if (PL.cur.v !== v.v || (PL.cur.start | 0) !== (v.start | 0)) loadInto(PL.cur);
          else { try { var rSt = e.target.getPlayerState ? e.target.getPlayerState() : -1; e.target.mute(); if (rSt !== 1 && rSt !== 3) e.target.playVideo(); } catch (er) {} }   /* TA-54: start muted; onState PLAYING unmutes */
        },
        onStateChange: onState,
        onError: onErr
      }
    });
    prepIframe(host.querySelector("iframe"));
  }
  /* TA-62 (?v=1218t): on slow connections / Data Saver ask YouTube to start at a lighter quality so the first frames arrive sooner (hint only; YouTube still adapts) */
  function lightStart() { try { return isDataSaver() || !!lowDataReason(); } catch (e) { return false; } }
  function loadInto(v) {
    var rStart = resumeStartOf(v);
    PL.resumedFrom = (rStart > (v.start || 0) + 4) ? rStart : 0;
    var o = { videoId: v.v, startSeconds: rStart }; if (v.end) o.endSeconds = v.end; if (lightStart()) o.suggestedQuality = "small";
    PL.loadAt = Date.now(); PL.loads++; PL.kick = 0; PL.iosKick = 0; PL.iosUnmuteAt = 0; PL.userPaused = false; PL.startFb = false;
    /* TA-54: load the next Reel MUTED so the switch between Reels is silent (no leftover audio / unmute pop from the previous Reel). Sound comes back in onState when the new Reel really starts playing. */
    PL.sndTok = (PL.sndTok || 0) + 1;
    try { PL.yt.mute(); PL.yt.loadVideoById(o); } catch (e) {}
  }
  /* Build 1224i: the 5-second poster hold after a swipe (1224g) is removed. When a Reel starts playing the player is shown at once,
     on the first Reel and after every swipe. No center-circle mask of any kind is used. */
  function revealHostNow() { if (PL.on >= 0) host.classList.add("on"); }
  function curVid() { try { return ((PL.yt.getVideoData && PL.yt.getVideoData()) || {}).video_id || ""; } catch (e) { return ""; } }

  /* ---------- Build 1231i: Reels captions. YouTube often ignores cc_load_policy on mobile/Shorts, so load the captions module and pick a track.
     Default ON for talk content, OFF for music/worship. The CC button overrides and the choice is remembered. ---------- */
  var CC_MUSIC = /worship|music|song|hymn|lyric|praise|acoustic|instrumental|karaoke|official video|live from praise|album/i;
  var CC_TALK = /sermon|testimon|teach|prayer|pray|deliver|podcast|story|stories|bible|preach|message|interview|devotion/i;
  function ccPref() { try { return localStorage.getItem("jr_cc"); } catch (e) { return null; } }
  function ccWanted(v) {
    var p = ccPref(); if (p === "on") return true; if (p === "off") return false;
    var txt = v ? [v.t, v.a, v.theme, (v.lanes || []).join(" ")].join(" ") : "";
    if (v && (v.isMusicShort || v.musicTab)) return false;
    if (CC_MUSIC.test(txt) && !CC_TALK.test(txt)) return false;
    return true;
  }
  function jrCaptions(p, v) {
    if (!p) return;
    var want = ccWanted(v);
    try { if (p.loadModule) { p.loadModule("captions"); p.loadModule("cc"); } } catch (e) {}
    setTimeout(function () {
      try {
        if (!want) { try { p.setOption("captions", "track", {}); p.setOption("cc", "track", {}); } catch (e0) {} p.unloadModule("captions"); p.unloadModule("cc"); ccBtnPaint(false, true); return; }
        p.loadModule("captions");
        var lang = ((navigator.language || "en").split("-")[0]) || "en";
        var list = [];
        try { list = p.getOption("captions", "tracklist") || []; } catch (e) {}
        if (!list.length) { try { list = p.getOption("cc", "tracklist") || []; } catch (e) {} }
        if (!list.length) { ccBtnPaint(false, false); return; }
        var pick = list.find(function (t) { return t.languageCode === lang; }) || list.find(function (t) { return /^en/.test(t.languageCode || ""); }) || list[0];
        p.setOption("captions", "track", { languageCode: pick.languageCode });
        var fs = window.JRCaptionSize ? JRCaptionSize() : 2;
        p.setOption("captions", "fontSize", fs);
        ccBtnPaint(true, true);
      } catch (e) {}
    }, 600);
  }
  function ccBtnPaint(on, has) {
    var b = document.getElementById("jrCcBtn"); if (!b) return;
    b.textContent = !has ? "No captions" : on ? "CC On" : "CC Off";
    b.setAttribute("aria-pressed", on && has ? "true" : "false");
    b.classList.toggle("off", !on || !has);
  }
  function ccBtnEnsure() {
    if (document.getElementById("jrCcBtn") || !host) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "jrCcBtn"; b.className = "jr-cc-btn"; b.textContent = "CC";
    b.setAttribute("aria-label", "Captions on or off");
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var on = ccWanted(PL.cur);
      try { localStorage.setItem("jr_cc", on ? "off" : "on"); } catch (x) {}
      jrCaptions(PL.yt, PL.cur);
    });
    var ctlEl = document.getElementById("ctl"); if (!ctlEl) return; ctlEl.appendChild(b);   /* inside our own control bar, never over the YouTube player */
  }
  setInterval(ccBtnEnsure, 1500);
  function onState(e) {
    var d = e.data; setTimeout(nativeReport, 0); if (PL.on < 0 || !PL.cur) return;
    var vid = curVid(); if (vid && vid !== PL.cur.v) return;   /* a late event from the previous video */
    var box = boxOf(PL.on);
    lpState(d);
    if (d === 1 && PL.tvHold) { try { PL.yt.mute(); PL.yt.pauseVideo(); } catch (er) {} return; }   /* Build 1231e */
    if (d === 1) { try { jrCaptions(e.target, PL.cur); } catch (er) {} }   /* Build 1231i */
    if (d === 1 && !SWM.done && PL.on === SWM.i) { SWM.done = true; SWM.last = Math.round(performance.now() - SWM.t0); SWM.samples.push(SWM.last); try { window.__jrSwipeMs = SWM.last; } catch (e) {} }   /* Build 1231g: until the new player is PLAYING */
    if (d === 1) {
      if (box) box.classList.add("playing");
      revealHostNow();   /* Build 1224i: show the player immediately once it is playing (no hold) */
      var first = !PL.playing || PL.paused;
      if (!PL.playing) {
        PL.startMs = Date.now() - PL.loadAt;
        if (PL.sound) {
          PL.iosUnmuteAt = Date.now();   /* TA-79 (?b=1220d): mark unmute time on ALL platforms (direct links have no tap yet) */
          if (IS_IOS) { try { PL.yt.unMute(); PL.yt.setVolume(100); } catch (er) {} }
          else ytSound(PL.yt, true);
        }
      }
      PL.playing = true; PL.paused = false; PL.userPaused = false; setPlayIcon();
      /* TA-86 item 12: playback (re)started -> a bar that was shown only because the video was paused/stalled hides about 2 s later */
      if (!ctl.classList.contains("hide") && !scrubbing) { clearTimeout(PL.ctlT); PL.ctlT = setTimeout(hideCtl, 2000); }
      if (lightStart() && PL.yt && PL.yt.setPlaybackQuality) { try { PL.yt.setPlaybackQuality("small"); } catch (er) {} }
      if (PL.resumedFrom) { var rf = PL.resumedFrom; PL.resumedFrom = 0; toast("Resumed at " + fmtT(rf - (PL.cur.start || 0)), 1800); }
      if (!PL.firstPlayed) {
        PL.firstPlayed = true;
        if (!JR_FP_SENT) {
          JR_FP_SENT = true;
          clearTimeout(JR_FP_TIMEOUT);
          intelSend("first_play", PL.cur ? (PL.cur.v || PL.cur.id) : "", "", { ms: Date.now() - JR_BOOT_T0, ds: isDataSaver() });
        }
        setTimeout(function () { fillVerses(feedEl.children[PL.active]); }, 350);
        scheduleSecondaryData();
      }
      syncSoundPill(); setTimeout(syncSoundPill, 700);   /* TA-74b: show Tap for Sound if the player is still muted */
    } else if (d === 2) {
      /* iOS Safari guard: if unMute() outside a gesture caused Safari to auto-pause, fall back to muted autoplay so playback never freezes */
      /* TA-79 (?b=1220d): same guard on Android/desktop - direct ?v=/?series= links skip the profile tap, so unMute() can auto-pause */
      /* Build 1225f: Chrome/Android pause the video when the viewer's first tap unmutes it (the tap is not a gesture inside the YouTube iframe). Resume with sound on. */
      if (PL.gestureUnmuteAt && Date.now() - PL.gestureUnmuteAt < 2500 && !PL.userMuted) {
        try { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } catch (er) {}
        setTimeout(function () { try { if (PL.gestureUnmuteAt && !PL.userMuted && PL.ready && PL.on >= 0 && PL.yt.getPlayerState() === 2) { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } } catch (e2) {} syncSoundPill(); }, 350);
        syncSoundPill();
        return;
      }
      if (PL.iosUnmuteAt && Date.now() - PL.iosUnmuteAt < (IS_IOS ? 900 : 1600) && !PL.userPaused) {
        PL.iosUnmuteAt = 0;
        if (PL.webUnlocked && !PL.userMuted) {   /* Build 1225f: the viewer already tapped, so keep sound on and resume instead of dropping back to muted */
          try { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } catch (er) {}
          setTimeout(function () { try { if (PL.webUnlocked && !PL.userMuted && PL.ready && PL.on >= 0 && PL.yt.getPlayerState() === 2) { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } } catch (e2) {} syncSoundPill(); }, 400);
          syncSoundPill();
          return;
        }
        setSound(false, true);
        try { PL.yt.mute(); PL.yt.playVideo(); } catch (er) {}
        syncSoundPill();
        return;
      }
      PL.paused = true; setPlayIcon();
      /* TA-86 item 12: only a pause the viewer chose keeps the play button up; an auto-pause (autoplay/unmute block right after a swipe) leaves the Reel clean, and the "Tap to Play" pill offers play */
      if (PL.userPaused) showCtl(true); else if (!ctl.classList.contains("hide") && !scrubbing) { clearTimeout(PL.ctlT); PL.ctlT = setTimeout(hideCtl, 2000); }
    } else if (d === 0) { if (Date.now() - PL.loadAt > 800) onEnded(PL.on); }
  }
  /* Build 1231b: yt_5 / start timeout -> move on to the next Reel after 4s instead of hanging */
  var FAILSKIP = { t: 0, i: -1 };
  function scheduleFailSkip(i, why, delay) {
    if (PL.ctx || PL.on !== i) return;
    if (PL.cur && (PL.cur.sharedLink || PL.cur.notStarted || PL.cur.unavailable)) return;
    clearTimeout(FAILSKIP.t); FAILSKIP.i = i;
    FAILSKIP.t = setTimeout(function () {
      FAILSKIP.t = 0;
      if (PL.ctx || PL.on !== i || PL.active !== i || (PL.playing && !PL.paused)) return;
      var n = i + 1;
      while (n < PL.items.length && PL.items[n] && (PL.items[n].type === "vibe" || PL.items[n].gi)) n++;
      if (n < PL.items.length && PL.items[n].type !== "end") { try { intelSend("play_err", PL.cur ? (PL.cur.v || PL.cur.id) : "", "", { code: "autoskip_" + why }); } catch (e) {} if (PL.fs) fsSwipe(1); else goTo(n); }
    }, delay == null ? 4000 : delay);
  }
  function onErr(e) {
    if (PL.on < 0 || !PL.cur) return; var i = PL.on, b = boxOf(i), code = e && e.data;
    if (JR_PE_SENT < 2 && !(PL.cur.notStarted && Date.now() < Date.parse(PL.cur.startAt || "") + 36e5)) { JR_PE_SENT++; intelSend("play_err", PL.cur.v || PL.cur.id, "", { code: "yt_" + String(code == null ? "err" : code), ds: isDataSaver() }); }
    /* TA-62 (?v=1218t): auto-skip dead/unavailable/invalid/embed-blocked videos (2, 100, 101, 150, 153); show Tap to Retry only for transient/HTML5 errors (e.g. 5). */
    if (PL.cur.notStarted || PL.cur.unavailable || PL.cur.missedStart) { lpRender(); return; }   /* TA-89: keep the honest state on a shared upcoming/unavailable video; never auto-skip away from the shared link */
    if (PL.cur.sharedLink && PL.cur.sharedWasUpcoming && (code === 2 || code === 100 || code === 101 || code === 150 || code === 153)) {
      /* TA-89: a shared scheduled live that ended without a kept recording: say unavailable, stay on this link */
      var su = PL.cur; su.unavailable = true; su.notStarted = false; su.missedStart = false; sharedRepaint(su); return;
    }   /* TA-89: keep the honest state on a shared upcoming/unavailable video; never auto-skip away from the shared link */
    if (!(code === 2 || code === 100 || code === 101 || code === 150 || code === 153)) {
      /* Build 1231c: iPhone yt_5 (HTML5 player error) - rebuild the player once right away instead of waiting for the 4 s auto-skip */
      if (code === 5 && !PL.ctx && (PL.yt5Retries || 0) < 1 && PL.cur) {
        PL.yt5Retries = (PL.yt5Retries || 0) + 1;
        try { intelSend("play_err", PL.cur.v || PL.cur.id, "", { code: "yt_5_retry" }); } catch (e0) {}
        var rv = PL.cur;
        setTimeout(function () { if (PL.on !== i || PL.cur !== rv) return; try { recreatePlayer(); } catch (e1) { scheduleFailSkip(i, "yt_5"); } }, 250);
        return;
      }
      lpError();
      if (code === 5 && !PL.ctx) scheduleFailSkip(i, "yt_5");   /* Build 1231b: don't hang on an HTML5 error */
      return;
    }
    if (b) b.classList.add("dead"); markDeadId(PL.cur.v);
    setTimeout(function () { if (PL.active === i) goTo(i + 1); }, 700);
  }
  /* park = pause + hide the layer; the player itself is NEVER destroyed (that is what keeps sound unlocked) */
  function parkPlayer(keepPip) {
    saveCurPos(true);
    if (!keepPip) { if (PL.pip) pipEnd(false); if (PL.fs) fsExit(false); }
    var b = boxOf(PL.on); if (b) b.classList.remove("playing");
    PL.on = -1; PL.cur = null; PL.playing = false; PL.sndTok = (PL.sndTok || 0) + 1;
    host.classList.remove("on"); ctl.classList.add("hide"); clearTimeout(PL.ctlT);
    lpHide();
    try { if (PL.ready) { PL.yt.mute(); PL.yt.pauseVideo(); } } catch (e) {}   /* TA-54: mute first so leaving a Reel is silent */
  }
  /* the proven /app/ audio lifecycle (watch.js ytSound): unMute + full volume, repeated while the video is still loading */
  function ytSound(y, on) {
    var tok = (PL.sndTok = (PL.sndTok || 0) + 1);
    var send = function () { if (PL.sndTok !== tok || PL.yt !== y || !PL.ready) return; try { if (on) { if (!PL.sound) return; if (y.isMuted && !y.isMuted()) return; y.unMute(); y.setVolume(100); } else y.mute(); } catch (e) {} };
    send(); setTimeout(send, 400); setTimeout(send, 1200);
  }
  PL.webUnlocked = false;
  function playerMuted() { try { return !!(PL.ready && PL.yt && PL.yt.isMuted && PL.yt.isMuted()); } catch (e) { return false; } }
  function gestureUnmute() { if (PL.tvHold) return;   /* Build 1231e */
    /* Build 1225f: a real tap/swipe turns sound on: unMute + full volume, keep playing, hide the pill */
    if (PL.userMuted || !PL.ready || PL.on < 0) return;
    var wasMuted = !PL.sound || playerMuted();
    if (!wasMuted) return;
    PL.webUnlocked = true; PL.gestureUnmuteAt = Date.now();
    setSound(true, true);
    try {
      var st = PL.yt.getPlayerState();
      if (st !== 1 && st !== 3) PL.yt.playVideo();
      PL.yt.unMute(); PL.yt.setVolume(100);
      if (st !== 1 && st !== 3) PL.yt.playVideo();
    } catch (e) {}
    syncSoundPill(); setTimeout(syncSoundPill, 300); setTimeout(syncSoundPill, 900);
  }
  function unlockSound(ev) {   /* the first real tap/swipe anywhere unlocks sound for the whole session (same player = stays unlocked) */
    if (PL.tvHold) return;   /* Build 1231e: taps inside TV never restart or unmute the Reel behind it */
    if (!PL.ready || PL.on < 0) return;
    if (ev && ev.target && ev.target.closest && ev.target.closest('[data-a="snd"]')) return;   /* the Sound button decides for itself */
    if (PL.userMuted) return;   /* TA-74b: only a mute tapped in THIS session keeps sound off */
    if (PL.webUnlocked && PL.sound && !playerMuted()) return;
    PL.webUnlocked = true;
    gestureUnmute();
  }
  ["pointerdown", "touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, unlockSound, { capture: true, passive: true }); });
  /* one 250 ms tick for the whole session: control bar time/progress, part end, sound-refused fallback, and safe stall recovery */
  setInterval(function () {
    if (!PL.ready && PL.yt && PL.on >= 0 && PL.cur && (PL.rebuilds || 0) < 2 && Date.now() - (PL.readyWaitAt || 0) > 8500) { recreatePlayer(); return; }
    if (PL.tvHold) { try { if (PL.ready && PL.yt && PL.yt.getPlayerState() === 1) PL.yt.pauseVideo(); } catch (eH) {} return; }   /* Build 1231e */
    if (!PL.ready || PL.on < 0 || !PL.cur) return; var v = PL.cur, t = 0, st = -1;
    try { t = PL.yt.getCurrentTime() || 0; st = PL.yt.getPlayerState(); } catch (e) { return; }
    var buffering = st === 3;
    if (IS_IOS && !PL.playing && !PL.paused && !buffering && Date.now() - PL.loadAt > 1500 && !PL.iosKick) { PL.iosKick = 1; try { PL.yt.mute(); PL.yt.playVideo(); } catch (e) {} }   /* iOS: unstarted/cued -> start muted */
    if (!PL.playing && PL.sound && !PL.webUnlocked && !buffering && Date.now() - PL.loadAt > 2200) { try { PL.yt.mute(); PL.yt.playVideo(); } catch (e) {} setSound(false, true); }   /* sound refused BEFORE any tap: muted until the first tap */
    /* TA-62 (?v=1218t): YouTube's embed player can deadlock permanently at st === -1 when cold-seeking start > 0 on long videos.
     * Give start > 0 a clean window (4.5s normal / 9s slow), then fall back ONCE to startSeconds: 0 (muted) so playback always starts instead of hanging forever. */
    if (!PL.playing && !PL.paused && ((v.start | 0) > 0 || PL.resumedFrom > 0) && !PL.startFb && Date.now() - PL.loadAt > (lightStart() ? 9000 : 4500)) {
      PL.resumedFrom = 0;
      PL.startFb = true; PL.loadAt = Date.now(); PL.kick = 1;
      try {
        var fb = { videoId: v.v, startSeconds: 0 };
        if (lightStart()) fb.suggestedQuality = "small";
        PL.yt.mute(); PL.yt.loadVideoById(fb);
      } catch (e) {}
    } else if (!PL.playing && !PL.paused && !buffering && PL.kick < 1 && Date.now() - PL.loadAt > 2500) {
      PL.kick = 1;
      try { PL.yt.mute(); PL.yt.playVideo(); } catch (e) {}
    }
    /* Build 1225f: after the viewer unlocked sound, a Reel that Chrome paused on unmute (e.g. the next Reel after a swipe) resumes with sound; if it still won't resume, keep it playing muted and show Tap for Sound again. */
    if (st === 2 && PL.webUnlocked && !PL.userMuted && !PL.userPaused && PL.sound && curTab === "reels") {
      PL.sndResume = (PL.sndResume || 0) + 1;
      if (PL.sndResume <= 6) { try { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } catch (e) {} }
      else if (PL.sndResume === 7) { try { PL.yt.mute(); PL.yt.playVideo(); } catch (e) {} setSound(false, true); }
    } else if (st === 1) PL.sndResume = 0;
    if (!PL.startFb && v.end && !PL.ended && PL.playing && t >= v.end - 0.3) onEnded(PL.on);
    ctlTick(t);
  }, 250);
  function onEnded(i) {
    if (PL.ended || PL.active !== i || PL.on !== i) return; PL.ended = true;
    var v = PL.items[i];
    if (v && !v._icomp) { v._icomp = 1; intelSend("complete", v.v || v.id); }
    if (PL.ctx && PL.ctx.sid) { var ec = (Number(localStorage.getItem("jrm_ep_done") || 0) || 0) + 1; try { localStorage.setItem("jrm_ep_done", String(ec)); } catch (e) {} if (ec >= 3) maybeRequestPlayReview("series_ep3"); }
    clearSavedPos(v);
    if (PL.ctx && PL.ctx.sid && i < PL.items.length - 1 && PL.items[i + 1] && PL.items[i + 1].type !== "end") {
      if (PL.fs) { fsSwipe(1); return; }
      return showUpNext(i + 1);
    }
    if (PL.ctx && PL.ctx.sid) { if (PL.items[i + 1] && PL.items[i + 1].type === "end") { if (PL.fs) fsExit(false); return goTo(i + 1); } toast("Series complete 🙏 Swipe down to rewatch", 1500); return; }
    /* Build 1231b: standalone / feed Reels auto-advance (was: loop). Series still uses showUpNext above. */
    if (PL.ctx && PL.ctx.sid) {
      try { PL.yt.seekTo(v.start || 0, true); PL.yt.playVideo(); } catch (e) {}
      setTimeout(function () { PL.ended = false; }, 1500);
      return;
    }
    showReelNext(i);
  }
  /* ---------- Build 1231b: Reels auto-next ---------- */
  var RN = { t: 0, from: -1 };
  function reelNextIndex(i) {
    var n = i + 1;
    while (n < PL.items.length && PL.items[n] && (PL.items[n].type === "vibe" || PL.items[n].gi)) n++;
    return n;
  }
  function reelAppendLocal() {
    var tail = [];
    try { tail = buildFeed({}) || []; } catch (e) { tail = []; }
    tail = tail.filter(function (x) { return x && x.type !== "end"; });
    if (!tail.length) return false;
    var base = PL.items.length;
    PL.items = PL.items.concat(tail);
    feedEl.insertAdjacentHTML("beforeend", tail.map(function (v, k) { return slideHTML(v, base + k); }).join(""));
    try { bindPosters(); } catch (e) {}
    return true;
  }
  function reelRefill(done) {
    var before = PL.items.length;
    if ((P && P.kids) || isTeen()) { reelAppendLocal(); done(); return; }
    var finished = false;
    var fin = function () { if (finished) return; finished = true; if (PL.items.length <= before) reelAppendLocal(); done(); };
    try { _moreEmptyAt = 0; maybeFetchMoreReels(); } catch (e) {}
    var tries = 0;
    var poll = function () {
      tries++;
      if (PL.items.length > before || tries > 16) return fin();
      setTimeout(poll, 250);
    };
    setTimeout(poll, 250);
  }
  function reelAdvance(i) {
    if (PL.tvHold) return;
    if (PL.ctx || PL.active !== i) return;
    var n = reelNextIndex(i);
    var step = function () {
      if (PL.ctx || PL.active !== i) return;
      n = reelNextIndex(i);
      hideReelNext();
      if (n < PL.items.length && PL.items[n] && PL.items[n].type === "end") {
        if (PL.fs) { try { fsExit(false); } catch (e) {} }
        goTo(n); return;
      }
      if (n >= PL.items.length) {
        var v = PL.items[i];
        PL.ended = false;
        try { PL.yt.seekTo((v && v.start) || 0, true); PL.yt.playVideo(); } catch (e) {}
        return;
      }
      if (PL.fs) {
        var guard = 0;
        while (guard++ < 3 && PL.items[PL.active + 1] && (PL.items[PL.active + 1].type === "vibe" || PL.items[PL.active + 1].gi)) fsSwipe(1);
        if (PL.active === i) fsSwipe(1);
      } else goTo(n);
    };
    if (n >= PL.items.length) reelRefill(step); else step();
  }
  function hideReelNext() {
    clearTimeout(RN.t); RN.t = 0; RN.from = -1;
    var u = $("#upNext");
    if (u && u.classList.contains("reel-next")) { u.classList.add("hidden"); u.classList.remove("reel-next"); }
  }
  function showReelNext(i) {
    if (PL.tvHold) return;
    var u = $("#upNext"); if (!u) { reelAdvance(i); return; }
    hideUpNext();
    u.classList.add("reel-next");
    u.innerHTML = '<span class="rn-tx">Up next</span><button data-u="replay" type="button" aria-label="Replay this Reel">↺ Replay</button><i class="bar"></i>';
    u.classList.remove("hidden");
    RN.from = i;
    clearTimeout(RN.t);
    RN.t = setTimeout(function () { RN.t = 0; reelAdvance(i); }, 2000);
    var n = reelNextIndex(i);
    if (n >= PL.items.length - 2) { try { if (!((P && P.kids) || isTeen())) maybeFetchMoreReels(); } catch (e) {} }
  }
  function showUpNext(n) {
    if (PL.tvHold) return;
    var it = PL.items[n], u = $("#upNext");
    u.innerHTML = "<span>Up Next · Part " + it.n + '</span><button data-u="skip" type="button">Skip ›</button><button data-u="replay" type="button">↺ Replay</button><i class="bar"></i>';
    u.classList.remove("hidden");
    clearTimeout(PL.unT); PL.unT = setTimeout(function () { hideUpNext(); if (PL.pip) { feedEl.scrollTop = n * feedEl.clientHeight; activate(n); } else goTo(n); }, 1200);
  }
  function hideUpNext() { clearTimeout(PL.unT); try { clearTimeout(RN.t); RN.t = 0; RN.from = -1; } catch (e) {} var u = $("#upNext"); u.classList.add("hidden"); u.classList.remove("reel-next"); }
  $("#upNext").addEventListener("click", function (e) {
    var b = e.target.closest("[data-u]"); if (!b) return;
    if (b.dataset.u === "skip") { hideUpNext(); goTo(PL.active + 1); }
    else { hideUpNext(); var v = PL.items[PL.active]; PL.ended = false; try { PL.yt.seekTo(v.start || 0, true); PL.yt.playVideo(); } catch (er) {} }
  });
  function refreshTail() {   /* For You adapts in real time: re-rank everything after the next 2 slides */
    var keep = PL.active + 3; if (keep > PL.items.length) keep = PL.items.length;   /* TA-85: viewer already at the end of the fast first feed -> append the full feed after it instead of never extending */
    var ex = {}; PL.items.slice(0, keep).forEach(function (v) { ex[v.id] = 1; });
    var tail = buildFeed(ex); while (feedEl.children.length > keep) feedEl.lastChild.remove();
    PL.items = PL.items.slice(0, keep).concat(tail);
    feedEl.insertAdjacentHTML("beforeend", tail.map(function (v, k) { return slideHTML(v, keep + k); }).join("")); bindPosters();
  }
  var _adaptT = 0;
  function scheduleTailAdapt() {
    if (PL.ctx || curTab !== "reels" || (P && P.kids)) return;
    clearTimeout(_adaptT);
    _adaptT = setTimeout(function () { if (!PL.ctx && curTab === "reels") refreshTail(); }, 350);
  }
  var _moreBusy = false, _moreEmptyAt = 0;
  function countUnseenAhead() {
    var seenM = getSeenReels(), n = 0;
    for (var j = PL.active + 1; j < PL.items.length; j++) {
      var it = PL.items[j];
      if (!it || it.type === "vibe" || it.type === "end" || it.gi) continue;
      if (!isReelSeen(it, seenM)) n++;
    }
    return n;
  }
  function maybeFetchMoreReels() {
    if (_moreBusy || PL.ctx || (P && P.kids) || isTeen()) return;
    if (_moreEmptyAt && Date.now() - _moreEmptyAt < 30000) return;
    if (countUnseenAhead() >= 10) return;
    _moreBusy = true;
    var seenM = getSeenReels(), keepM = getKeepReels();
    var body = {
      did: DID,
      seen: Object.keys(seenM).slice(0, 400),
      keep: Object.keys(keepM).slice(0, 200),
      taste: loadTaste(),
      lane: S.lane || "foryou",
      profile: "adult",
      limit: 24
    };
    postJSON("/watch/api/more", body).then(function (res) {
      _moreBusy = false;
      if (!res || !Array.isArray(res.videos) || !res.videos.length) { _moreEmptyAt = Date.now(); return; }
      var haveD = {}; D.reels.forEach(function (x) { if (x && x.v) haveD[x.v] = 1; });
      var havePL = {}; PL.items.forEach(function (x) { if (x && x.v) havePL[x.v] = 1; });
      var fresh = [];
      res.videos.forEach(function (raw) {
        if (!raw || raw.provider !== "youtube" || !raw.vidId || jrOut1231c(raw)) return;   /* Build 1231c */
        var mapped = mapFeedReel(raw);
        if (!haveD[mapped.v]) { D.reels.push(mapped); haveD[mapped.v] = 1; }
        if (!havePL[mapped.v] && !isReelSeen(mapped, seenM) && okForProfile(mapped)) {
          mapped.lanes = lanesOf(mapped); mapped.tier = tierOf(mapped); mapped.score = scoreOf(mapped);
          havePL[mapped.v] = 1;
          fresh.push(mapped);
        }
      });
      if (!fresh.length) { _moreEmptyAt = Date.now(); return; }
      var baseIdx = PL.items.length;
      PL.items = PL.items.concat(fresh);
      feedEl.insertAdjacentHTML("beforeend", fresh.map(function (v, k) { return slideHTML(v, baseIdx + k); }).join(""));
      bindPosters();
    }).catch(function () { _moreBusy = false; });
  }
  function iosTapPlay() {   /* TA-32 iPhone: a tap on the video is a user gesture -> start it (muted if sound is off) or turn sound on, synchronously */
    if (!IS_IOS || !PL.ready || PL.on < 0) return;
    try {
      var st = PL.yt.getPlayerState();
      if (!PL.playing || st === -1 || st === 5 || st === 2) { if (!PL.sound) PL.yt.mute(); PL.yt.playVideo(); }
      if ((!PL.sound || playerMuted()) && !PL.userMuted) { PL.webUnlocked = true; PL.gestureUnmuteAt = Date.now(); setSound(true, true); PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); setTimeout(syncSoundPill, 300); setTimeout(syncSoundPill, 900); }   /* Build 1225f */
    } catch (er) {}
  }
  function syncSoundPill() {
    var pill = $("#tapSoundPill");
    if (!pill) {
      pill = document.createElement("button");
      pill.id = "tapSoundPill";
      pill.className = "tap-sound-pill hidden";
      pill.type = "button";
      pill.setAttribute("aria-label", "Tap for sound");
      pill.innerHTML = '<span>🔇</span> Tap for Sound';
      pill.addEventListener("click", function (ev) {
        ev.stopPropagation();
        PL.webUnlocked = true; PL.userMuted = false; PL.gestureUnmuteAt = Date.now();   /* Build 1225f */
        LS.set("jrm_sound", "on");
        setSound(true, true);
        if (PL.ready && PL.yt) {
          try { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } catch (e) {}
        }
        setTimeout(syncSoundPill, 300); setTimeout(syncSoundPill, 900);
        try { ajTapThrough(null); } catch (e2) {}   /* Build 1224h: on iPhone this pill covers the top of the Accept Jesus video */
      });
      ($("#main") || document.body).appendChild(pill);
    }
    var ytM = false; try { ytM = !!(PL.ready && PL.yt.isMuted && PL.yt.isMuted()); } catch (er) {}
    var settling = PL.gestureUnmuteAt && Date.now() - PL.gestureUnmuteAt < 1200 && PL.sound && !PL.userMuted;   /* Build 1225f: YouTube reports muted for a moment after unMute() */
    var show = (!PL.sound || (ytM && !settling && !PL.userMuted && (PL.playing || PL.paused))) && curTab === "reels" && PL.on >= 0;   /* TA-74b: always offer the big Tap for Sound pill while muted */
    pill.classList.toggle("hidden", !show);
  }
  var SND_SVG_ON = '<svg class="rb-snd-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.2h3.4L12 5.4v13.2L7.4 14.8H4z"/><path d="M15.4 9a4.2 4.2 0 0 1 0 6"/><path d="M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>', SND_SVG_OFF = '<svg class="rb-snd-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.2h3.4L12 5.4v13.2L7.4 14.8H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
  function setSound(on, quiet) { PL.sound = on; feedEl.querySelectorAll(".rb.snd i").forEach(function (i) { i.innerHTML = on ? SND_SVG_ON : SND_SVG_OFF; }); syncSoundPill(); if (!quiet) toast(on ? "Sound on" : "Muted"); }
  document.addEventListener("visibilitychange", function () {   /* never play with the screen off / app hidden */
    try { if (document.hidden) { if (window.JRPip && JRPip.on) return; if (PL.ready && PL.on >= 0) PL.yt.pauseVideo(); } else if (!PL.tvHold && !document.body.classList.contains("tv-open") && PL.ready && PL.on >= 0 && (curTab === "reels" || PL.pip) && !PL.userPaused && $("#reader").classList.contains("hidden")) PL.yt.playVideo();   /* Build 1231e: never restart the Reel behind TV */ } catch (e) {}
  });

  /* ---------- gold control bar: ↺10 · play/pause · ↻10 · scrub · time · full screen · PiP (auto-hides after 3 s while playing) ---------- */
  var scrubbing = false;
  function fmtT(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = ("0" + (s % 60)).slice(-2); return h ? h + ":" + ("0" + m).slice(-2) + ":" + ss : m + ":" + ss; }
  function seg() { var v = PL.cur || {}, d = 0; try { d = PL.yt.getDuration() || 0; } catch (e) {} var a = PL.startFb ? 0 : (v.start || 0), b = (!PL.startFb && v.end && v.end > a) ? v.end : d; return { a: a, b: Math.max(a + 1, b) }; }
  function ctlTick(t) {
    var s = seg(), p = clamp((t - s.a) / (s.b - s.a), 0, 1);
    if (PL.playing && !PL.paused && !scrubbing) savePos(PL.cur, t, s.b, false);
    if (!scrubbing) { rng.value = Math.round(p * 1000); rng.style.setProperty("--p", (p * 100).toFixed(1) + "%"); tlab.textContent = fmtT(t - s.a) + " / " + fmtT(s.b - s.a); syncFsTimeW(); }
    hair.style.setProperty("--p", (p * 100).toFixed(1) + "%");
  }
  function setPlayIcon() { var b = ctl.querySelector('[data-c="play"]'); if (b) { b.textContent = PL.paused ? "▶" : "❚❚"; b.setAttribute("aria-label", PL.paused ? "Play" : "Pause"); } }
  function showCtl(stay) {
    if (PL.on < 0 || PL.pip) return;
    ctl.classList.remove("hide"); $("#fsExit").classList.remove("hide");
    var fn = $("#fsNav"); if (fn) fn.classList.remove("hide");
    clearTimeout(PL.ctlT);
    if (!stay) PL.ctlT = setTimeout(hideCtl, 2000);   /* TA-86 item 12: hide about 2 s after a tap */
  }
  function hideCtl() {
    if ((PL.paused && PL.userPaused) || scrubbing) return;   /* TA-86 item 12: paused = play button stays visible; never keep the bar up just because playback hasn't started */
    ctl.classList.add("hide"); $("#fsExit").classList.add("hide");
    var fn = $("#fsNav"), fs = $("#fsEpStrip");
    if (fn) fn.classList.add("hide");
    if (fs) fs.classList.add("hidden");
  }
  function seekBy(d) { if (!PL.ready || PL.on < 0) return; var s = seg(), t = 0; try { t = PL.yt.getCurrentTime() || 0; } catch (e) {} var n = clamp(t + d, s.a, s.b - 0.6); try { PL.yt.seekTo(n, true); } catch (e) {} PL.ended = false; ctlTick(n); }
  ctl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-c]"); if (!b) return; var c = b.dataset.c;
    if (c === "back") seekBy(-10); else if (c === "fwd") seekBy(10);
    else if (c === "play") { try { if (PL.paused) { PL.userPaused = false; PL.yt.playVideo(); PL.paused = false; } else { PL.userPaused = true; PL.yt.pauseVideo(); PL.paused = true; } } catch (er) {} setPlayIcon(); setTimeout(nativeReport, 0); }
    else if (c === "prev") { if (PL.fs) fsSwipe(-1); else goTo(PL.active - 1); }
    else if (c === "next") { if (PL.fs) fsSwipe(1); else goTo(PL.active + 1); }
    else if (c === "lock") { if (!SLK.on) { hintDismiss(); slkSet(true); } else slkPillTap(); return; }
    else if (c === "fs") { if (PL.fs) fsExit(false); else fsEnter(); }
    else if (c === "pip") { return; }   /* Play 1.0.19: PiP / mini player removed (YouTube API Terms) */
    else if (false) {
      /* TA-34 (?v=1217s, APK 1.0.15): inside the Android app, pop straight out into the floating OS PiP window over Home / other apps. */
      if (PL.on >= 0 && PL.cur && nativeApp() && window.JRNative && typeof JRNative.enterPip === "function") {
        if (PL.fs) fsExit(false);
        try { JRNative.setPlayback(true, PL.cur.type === "clip"); JRNative.enterPip(); } catch (e) {}
        return;
      }
      pipStart(); return;
    }
    showCtl(PL.paused);
  });
  rng.addEventListener("pointerdown", function () { scrubbing = true; showCtl(true); });
  rng.addEventListener("input", function () { scrubbing = true; var s = seg(), t = s.a + (s.b - s.a) * (+rng.value / 1000); rng.style.setProperty("--p", (+rng.value / 10) + "%"); tlab.textContent = fmtT(t - s.a) + " / " + fmtT(s.b - s.a); syncFsTimeW(); });
  rng.addEventListener("change", function () { var s = seg(), t = s.a + (s.b - s.a) * (+rng.value / 1000); try { PL.yt.seekTo(t, true); } catch (e) {} PL.ended = false; scrubbing = false; showCtl(); });
  hair.addEventListener("click", function () { showCtl(); });
  $("#fsTap").addEventListener("click", function () { if (ctl.classList.contains("hide")) showCtl(); else hideCtlNow(); });
  function hideCtlNow() {
    if (PL.paused && PL.userPaused) return; clearTimeout(PL.ctlT); ctl.classList.add("hide"); $("#fsExit").classList.add("hide");
    var fn = $("#fsNav"), fs = $("#fsEpStrip"); if (fn) fn.classList.add("hide"); if (fs) fs.classList.add("hidden");
  }
  function layoutFsTop() {
    if (!document.body.classList.contains("fs-mode")) return;
    var ex = $("#fsExit"), fn = $("#fsNav"), lb = $("#fsEpLabel");
    if (!ex || !fn || !lb) return;
    var w = ex.offsetWidth || 84;
    document.body.style.setProperty("--fs-exit-w", w + "px");
    fn.classList.remove("fs-nav-wrap");
    var prev = fn.querySelector('[data-fs="prev"]'), next = fn.querySelector('[data-fs="next"]');
    var avail = fn.clientWidth - w - 8 - (prev ? prev.offsetWidth + 6 : 0) - (next ? next.offsetWidth + 6 : 0);
    var need = 0; try { var rg = document.createRange(); rg.selectNodeContents(lb); need = rg.getBoundingClientRect().width + 26; } catch (e) { need = lb.scrollWidth; }
    if (need > avail) fn.classList.add("fs-nav-wrap");
    var wasHidden = fn.classList.contains("hide");
    var r = fn.getBoundingClientRect(), er = ex.getBoundingClientRect();
    document.body.style.setProperty("--fs-nav-bottom", Math.round(Math.max(r.bottom, er.bottom)) + "px");
  }
  window.addEventListener("resize", function () { setTimeout(layoutFsTop, 60); });
  function syncFsTimeW() { var w = tlab && tlab.offsetWidth; if (w) document.body.style.setProperty("--fs-time-w", Math.ceil(w) + "px"); }
  function syncFsNav() {
    var fn = $("#fsNav"), lb = $("#fsEpLabel"), st = $("#fsEpStrip");
    if (!fn || !lb) return;
    var i = PL.active, v = PL.items[i];
    if (!v) return;
    var hasPrev = false, hasNext = false;
    for (var k = i - 1; k >= 0; k--) if (PL.items[k] && PL.items[k].type !== "vibe") { hasPrev = true; break; }
    for (var j = i + 1; j < PL.items.length; j++) if (PL.items[j] && PL.items[j].type !== "vibe" && PL.items[j].type !== "end") { hasNext = true; break; }
    var bPrev = fn.querySelector('[data-fs="prev"]'), bNext = fn.querySelector('[data-fs="next"]');
    if (bPrev) bPrev.disabled = !hasPrev;
    if (bNext) bNext.disabled = !hasNext;
    var cPrev = ctl.querySelector('[data-c="prev"]'), cNext = ctl.querySelector('[data-c="next"]');
    if (cPrev) cPrev.disabled = !hasPrev;
    if (cNext) cNext.disabled = !hasNext;
    if (v.type === "clip" && v.n && v.m) {
      lb.textContent = (PL.ctx && dmSeriesOf(PL.ctx.sid) ? (v.fullMovie ? dmFullWord(PL.ctx.sid) : "Part " + v.n + " / " + dmClipCount(PL.items)) : (PL.ctx && PL.ctx.music ? "Track " : "Ep ") + v.n + " / " + v.m) + (v.series ? " · " + v.series : "") + " ▾";
    } else {
      lb.textContent = "Reel " + (i + 1) + " / " + PL.items.length + " ▾";
    }
    if (st && !st.classList.contains("hidden")) renderFsEpStrip();
    layoutFsTop();
  }
  function renderFsEpStrip() {
    var st = $("#fsEpStrip"); if (!st) return;
    var html = [];
    PL.items.forEach(function (it, idx) {
      if (!it || it.type === "vibe" || it.type === "end") return;
      var num = (it.type === "clip" && it.n) ? (it.fullMovie && PL.ctx && dmSeriesOf(PL.ctx.sid) ? dmFullWord(PL.ctx.sid) : (PL.ctx && PL.ctx.music ? "Track " : "Ep ") + it.n) : ("#" + (idx + 1));
      var title = it.t ? (" · " + String(it.t).slice(0, 28)) : "";
      html.push('<button type="button" data-fsidx="' + idx + '" class="' + (idx === PL.active ? "on" : "") + '">' + esc(num + title) + "</button>");
    });
    st.innerHTML = html.join("");
    var onBtn = st.querySelector("button.on");
    if (onBtn) try { onBtn.scrollIntoView({ inline: "center", block: "nearest" }); } catch (e) {}
  }
  function fsJump(idx) {
    if (!PL.fs || idx < 0 || idx >= PL.items.length) return;
    hideUpNext(); PL.fsT = Date.now(); feedEl.scrollTop = idx * feedEl.clientHeight; activate(idx); fsLandscape(); placeHostSoon(); syncFsNav(); if (PL.paused && PL.userPaused) showCtl(true);   /* TA-86 item 12 */ if (st) st.classList.add("hidden");
  }
  var fsNavEl = $("#fsNav");
  if (fsNavEl) fsNavEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-fs]"); if (!b) return;
    var act = b.dataset.fs;
    if (act === "prev") fsSwipe(-1);
    else if (act === "next") fsSwipe(1);
    else if (act === "list") {
      var st = $("#fsEpStrip"); if (!st) return;
      var open = st.classList.toggle("hidden");
      if (!open) { renderFsEpStrip(); showCtl(true); }
      else showCtl();
    }
  });
  var fsEpStripEl = $("#fsEpStrip");
  if (fsEpStripEl) fsEpStripEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-fsidx]"); if (!b) return;
    fsJump(parseInt(b.dataset.fsidx, 10));
  });

  /* ---------- full screen (ported from /app/ fullscreen.js: Fullscreen API + landscape lock for 16:9 parts, CSS fallback; nothing is re-parented) ---------- */
  function fsEnter() {
    if (PL.on < 0) return; if (PL.pip) pipEnd(false);
    PL.fs = true; PL.fsT = Date.now(); document.body.classList.add("fs-mode", "jr-fs-on"); host.classList.add("on"); fsRealign();
    var de = document.documentElement, f = de.requestFullscreen || de.webkitRequestFullscreen;
    if (f) { try { var pr = f.call(de, { navigationUI: "hide" }); if (pr && pr.then) pr.then(fsLandscape).catch(fsLandscape); else fsLandscape(); } catch (e) { fsLandscape(); } } else fsLandscape();
    try { history.pushState({ jrfs: 1 }, ""); PL.fsPushed = true; } catch (e) {}
    ctl.querySelector('[data-c="fs"]').textContent = "⤡"; syncFsNav(); showCtl();
  }
  /* keep the active slide snapped while the shell resizes into / out of full screen */
  function fsRealign() { var i = PL.active; [0, 80, 300].forEach(function (ms) { setTimeout(function () { if (i === PL.active && i >= 0) { feedEl.scrollTop = i * feedEl.clientHeight; placeHostSoon(); } }, ms); }); }
  /* 16:9 Series parts: lock landscape; if the lock isn't supported (iPhone, WebView), rotate the player 90 degrees (jr-fs-rot) */
  function fsLandscape() {
    var v = PL.cur; document.body.classList.remove("jr-fs-rot");
    if (!PL.fs || !v || v.type !== "clip") { try { if (PL.fs) screen.orientation.unlock(); } catch (e) {} return; }
    var rot = function () { if (PL.fs && PL.cur === v && innerHeight > innerWidth) document.body.classList.add("jr-fs-rot"); };
    try { var lk = screen.orientation.lock("landscape"); if (lk && lk.then) lk.then(function () {}, rot); else rot(); } catch (e) { rot(); }
  }
  function fsExit(fromPop) {
    if (!PL.fs) return; PL.fs = false; PL.fsT = Date.now(); document.body.classList.remove("fs-mode", "jr-fs-on", "jr-fs-rot"); fsRealign();
    var fe = document.fullscreenElement || document.webkitFullscreenElement, x = document.exitFullscreen || document.webkitExitFullscreen;
    if (fe && x) { try { var r = x.call(document); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    try { screen.orientation.unlock(); } catch (e) {}
    if (PL.fsPushed && !fromPop) { popSkip++; try { history.back(); } catch (e) {} } PL.fsPushed = false;
    var st = $("#fsEpStrip"); if (st) st.classList.add("hidden");
    ctl.querySelector('[data-c="fs"]').textContent = "⛶"; if (!PL.playing) host.classList.remove("on");
    placeHostSoon(); showCtl();
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (ev) { document.addEventListener(ev, function () { if (!(document.fullscreenElement || document.webkitFullscreenElement) && PL.fs) fsExit(false); }); });
  $("#fsExit").addEventListener("click", function () { fsExit(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && PL.fs) { e.preventDefault(); fsExit(false); } });

  /* TA-30: full screen = the WHOLE app shell (like the old /app/ fullscreen.js): chrome hidden, the scroll-snap feed stays live, so a
   * normal vertical swipe changes Reels / Series parts and the one persistent player follows the active slide (never re-muted).
   * fsSwipe() is the same move for arrow keys / PageUp/PageDown (and the test hook). */
  function fsSwipe(dir) {
    if (!PL.fs) return false;
    var n = PL.active + dir;
    while (n >= 0 && n < PL.items.length && PL.items[n].type === "vibe") n += dir;
    if (n < 0 || n >= PL.items.length || (PL.items[n] && PL.items[n].type === "end")) { toast(dir > 0 ? (PL.ctx ? "Series complete 🙏" : "That's all for now 🙏") : "You're at the first one", 1200); return false; }
    hideUpNext(); PL.fsT = Date.now(); feedEl.scrollTop = n * feedEl.clientHeight; activate(n); fsLandscape(); placeHostSoon(); syncFsNav(); if (PL.paused && PL.userPaused) showCtl(true);   /* TA-86 item 12: fullscreen swipe starts clean */
    var v = PL.items[n]; if (v && v.type === "clip") toast(PL.ctx && dmSeriesOf(PL.ctx.sid) ? (v.fullMovie ? dmFullWord(PL.ctx.sid) : dmItemLabel(n)) : "Part " + v.n + " of " + v.m, 1200);
    return true;
  }
  document.addEventListener("keydown", function (e) {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    var k = e.key, dir = (k === "ArrowDown" || k === "PageDown") ? 1 : (k === "ArrowUp" || k === "PageUp") ? -1 : 0; if (!dir) return;
    if (PL.fs) { e.preventDefault(); fsSwipe(dir); }
    else if (curTab === "reels" && !readerOpen() && $("#modal").classList.contains("hidden") && !$("#main").classList.contains("hidden")) { e.preventDefault(); if (PL.ctx && !PL.ctx.live && !PL.ctx.party && typeof stepSeriesVertical === "function") stepSeriesVertical(dir); else goTo(PL.active + dir); }
  });

  /* TA-86 item 7: in full screen (esp. landscape) the YouTube iframe swallows touches, so swipes on the video did nothing.
     A transparent pad over the video catches vertical swipes anywhere (left/right sides too) and turns them into next/prev.
     A plain tap passes through as a tap on the video (controls show/hide, same as before). */
  (function () {
    var pad = document.createElement("div"); pad.id = "fsSwipePad"; pad.setAttribute("aria-hidden", "true"); (document.getElementById("app") || document.body).appendChild(pad);   /* inside #app (a stacking context), so the pad stays under the full-screen Exit / nav / controls instead of covering them */
    var sx = 0, sy = 0, st = 0, moved = false, tracking = false;
    pad.addEventListener("touchstart", function (e) { if (e.touches.length !== 1) { tracking = false; return; } tracking = true; moved = false; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); }, { passive: true });
    pad.addEventListener("touchmove", function (e) { if (!tracking) return; var dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy; if (Math.abs(dy) > 10 || Math.abs(dx) > 10) moved = true; }, { passive: true });
    pad.addEventListener("touchend", function (e) {
      if (!tracking) return; tracking = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (!PL.fs) return;
      if (Math.abs(dy) >= 45 && Math.abs(dy) > Math.abs(dx) * 1.2) { fsSwipe(dy < 0 ? 1 : -1); return; }
      if (!moved && Date.now() - st < 400) { try { var sl = feedEl.children[PL.active]; if (sl && sl.querySelector(".vbox,.cap")) showCtl(); } catch (er) {} }
    }, { passive: true });
    var wy = 0, wt = 0;
    pad.addEventListener("wheel", function (e) { if (!PL.fs) return; var now = Date.now(); if (now - wt < 500) return; if (Math.abs(e.deltaY) < 20) return; wt = now; fsSwipe(e.deltaY > 0 ? 1 : -1); }, { passive: true });
    var my = 0, md = false;
    pad.addEventListener("mousedown", function (e) { md = true; my = e.clientY; });
    pad.addEventListener("mouseup", function (e) { if (!md) return; md = false; if (!PL.fs) return; var dy = e.clientY - my; if (Math.abs(dy) >= 45) fsSwipe(dy < 0 ? 1 : -1); else { try { showCtl(); } catch (er) {} } });
  })();

  /* ---------- PiP: floating, draggable mini player that keeps playing while you browse Series / Search / Profile ---------- */
  function pipStart() {
    return;   /* Play 1.0.19: in-app mini player disabled */
    if (PL.on < 0 || !PL.cur) return; if (PL.fs) fsExit(false);
    var wide = PL.cur.type === "clip";
    PL.pip = true; host.style.cssText = ""; host.classList.add("on");
    host.style.setProperty("--pw", wide ? "208px" : "128px"); host.style.setProperty("--ph", wide ? "117px" : "228px");
    host.style.setProperty("--dx", PL.dx + "px"); host.style.setProperty("--dy", PL.dy + "px");
    document.body.classList.add("pip-mode"); ctl.classList.add("hide");
    try { if (window.JRNative && JRNative.setPlayback) JRNative.setPlayback(true, wide); } catch (e) {}
    switchTab(curTab === "reels" ? "series" : curTab);
    toast("Mini player on · drag it anywhere, tap it to go back");
  }
  function pipEnd(stop) {
    if (!PL.pip) return; PL.pip = false; document.body.classList.remove("pip-mode"); host.style.cssText = "";
    if (!PL.playing) host.classList.remove("on");
    if (stop) { parkPlayer(false); PL.active = Math.max(0, PL.active); }
  }
  (function () {
    var dl = host.querySelector(".pip-drag"), drag = null;
    var dls = [host.querySelector(".pip-drag"), cueHost && cueHost.querySelector(".pip-drag")].filter(Boolean);
    dls.forEach(function (dl) {
    dl.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, dx: PL.dx, dy: PL.dy, moved: false }; try { dl.setPointerCapture(e.pointerId); } catch (er) {} });
    dl.addEventListener("pointermove", function (e) {
      if (!drag) return; var nx = drag.dx + e.clientX - drag.x, ny = drag.dy + e.clientY - drag.y;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 8) drag.moved = true;
      var w = host.offsetWidth, h = host.offsetHeight; nx = clamp(nx, -(innerWidth - w - 20), 0); ny = clamp(ny, -(innerHeight - h - 140), 0);
      PL.dx = nx; PL.dy = ny; host.style.setProperty("--dx", nx + "px"); host.style.setProperty("--dy", ny + "px");
    });
    dl.addEventListener("pointerup", function () { if (drag && !drag.moved) switchTab("reels"); drag = null; });
    dl.addEventListener("pointercancel", function () { drag = null; });
    });
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".pip-x")) { e.stopPropagation(); pipEnd(true); } });
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".pip-max")) { e.stopPropagation(); switchTab("reels"); } });
  })();

  /* ---------- Bible reader upgrade (cache tag 1226d): Bible Home, Books & Chapter picker, tap-a-verse Save/Share/Copy, My Verses. WEB text from /app/bible/en ---------- */
  var RD = { p: null, px: 18, wasPlaying: false, pushed: false, max: 0, view: "read", from: "reel", sel: null, back: "home", pick: null, test: "all", q: "", chapB: null };
  var RD_CH = { GEN: 50, EXO: 40, LEV: 27, NUM: 36, DEU: 34, JOS: 24, JDG: 21, RUT: 4, "1SA": 31, "2SA": 24, "1KI": 22, "2KI": 25, "1CH": 29, "2CH": 36, EZR: 10, NEH: 13, EST: 10, JOB: 42, PSA: 150, PRO: 31, ECC: 12, SNG: 8, ISA: 66, JER: 52, LAM: 5, EZK: 48, DAN: 12, HOS: 14, JOL: 3, AMO: 9, OBA: 1, JON: 4, MIC: 7, NAM: 3, HAB: 3, ZEP: 3, HAG: 2, ZEC: 14, MAL: 4, MAT: 28, MRK: 16, LUK: 24, JHN: 21, ACT: 28, ROM: 16, "1CO": 16, "2CO": 13, GAL: 6, EPH: 6, PHP: 4, COL: 4, "1TH": 5, "2TH": 3, "1TI": 6, "2TI": 4, TIT: 3, PHM: 1, HEB: 13, JAS: 5, "1PE": 5, "2PE": 3, "1JN": 5, "2JN": 1, "3JN": 1, JUD: 1, REV: 22 };
  var RD_ABBR = { gen: "GEN", ge: "GEN", gn: "GEN", ex: "EXO", exo: "EXO", exod: "EXO", lev: "LEV", lv: "LEV", num: "NUM", nu: "NUM", deut: "DEU", deu: "DEU", dt: "DEU", josh: "JOS", jos: "JOS", judg: "JDG", jdg: "JDG", ru: "RUT", rut: "RUT", "1sam": "1SA", "1sa": "1SA", "2sam": "2SA", "2sa": "2SA", "1kgs": "1KI", "1ki": "1KI", "2kgs": "2KI", "2ki": "2KI", "1chr": "1CH", "1ch": "1CH", "2chr": "2CH", "2ch": "2CH", ezr: "EZR", neh: "NEH", est: "EST", jb: "JOB", ps: "PSA", psa: "PSA", psm: "PSA", pss: "PSA", prov: "PRO", pro: "PRO", prv: "PRO", eccl: "ECC", ecc: "ECC", song: "SNG", sng: "SNG", isa: "ISA", is: "ISA", jer: "JER", lam: "LAM", ezek: "EZK", ezk: "EZK", dan: "DAN", dn: "DAN", hos: "HOS", joel: "JOL", jol: "JOL", amos: "AMO", amo: "AMO", obad: "OBA", oba: "OBA", jnh: "JON", jon: "JON", mic: "MIC", nah: "NAM", nam: "NAM", hab: "HAB", zeph: "ZEP", zep: "ZEP", hag: "HAG", zech: "ZEC", zec: "ZEC", mal: "MAL", matt: "MAT", mat: "MAT", mt: "MAT", mrk: "MRK", mk: "MRK", luk: "LUK", lk: "LUK", jhn: "JHN", jn: "JHN", joh: "JHN", act: "ACT", rom: "ROM", ro: "ROM", "1cor": "1CO", "1co": "1CO", "2cor": "2CO", "2co": "2CO", gal: "GAL", eph: "EPH", phil: "PHP", php: "PHP", col: "COL", "1thess": "1TH", "1th": "1TH", "2thess": "2TH", "2th": "2TH", "1tim": "1TI", "1ti": "1TI", "2tim": "2TI", "2ti": "2TI", tit: "TIT", phlm: "PHM", phm: "PHM", heb: "HEB", jas: "JAS", "1pet": "1PE", "1pe": "1PE", "2pet": "2PE", "2pe": "2PE", "1jn": "1JN", "2jn": "2JN", "3jn": "3JN", jude: "JUD", jud: "JUD", rev: "REV" };
  var RD_VOTD = ["John 3:16", "Psalm 23:1", "Philippians 4:13", "Jeremiah 29:11", "Romans 8:28", "Isaiah 41:10", "Proverbs 3:5", "Psalm 46:1", "Matthew 11:28", "Joshua 1:9", "Romans 15:13", "Psalm 119:105", "2 Corinthians 5:17", "Lamentations 3:22", "Psalm 34:8", "Isaiah 40:31", "John 14:6", "1 Peter 5:7", "Psalm 121:1", "Romans 12:2", "Galatians 5:22", "Hebrews 11:1", "Psalm 27:1", "Matthew 6:33", "John 16:33", "Ephesians 2:8", "Psalm 91:1", "Deuteronomy 31:6", "1 John 4:19", "Micah 6:8", "Psalm 37:4"];
  function rdKey(base) { return base + "_" + ((P && P.id) || "x"); }
  function rdPx() { var n = +LS.get("jrm_bible_px", 18); if (!(n >= 15 && n <= 24)) n = 18; return n; }
  function rdLast() { var x = LS.get(rdKey("jr_bible_last"), null); if (x && x.b && RD_CH[x.b] && x.c >= 1 && x.c <= RD_CH[x.b]) return x; return { b: "JHN", c: 3 }; }
  function rdSetLast(b, c) { LS.set(rdKey("jr_bible_last"), { b: b, c: c }); }
  function rdMyv() { var a = LS.get(rdKey("jr_bible_myv"), []); return Array.isArray(a) ? a : []; }
  function rdVid(b, c, v) { return b + "." + c + "." + v; }
  function rdSaved(b, c, v) { var id = rdVid(b, c, v); return rdMyv().some(function (x) { return x.id === id; }); }
  function rdRef(b, c, v) { return JRVerses.bookName(b) + " " + c + (v ? ":" + v : ""); }
  function readerOpen() { return !$("#reader").classList.contains("hidden"); }
  function rdShow() {
    RD.wasPlaying = PL.on >= 0 && PL.playing && !PL.paused;
    try { if (PL.ready && PL.on >= 0) PL.yt.pauseVideo(); } catch (e) {}
    RD.px = rdPx(); RD.sel = null;
    $("#reader").classList.remove("hidden");
    if (!RD.pushed) { try { history.pushState({ jrm: "reader" }, ""); RD.pushed = true; } catch (e) {} }
  }
  function openReader(ref) {
    var p = window.JRVerses && JRVerses.parse(ref); if (!p) { toast("Couldn't open that passage"); return; }
    RD.from = document.body.classList.contains("series-mode") ? "series" : (curTab === "reels" ? "reel" : "other");
    RD.view = "read"; RD.p = p; rdShow(); drawReader(true);
  }
  function openBibleHome() {
    RD.from = "home"; RD.view = "home"; RD.p = null; rdShow(); rdRender();
  }
  function closeReader(fromPop) {
    if (!readerOpen()) return; $("#reader").classList.add("hidden"); RD.sel = null;
    if (RD.pushed && !fromPop) { popSkip++; try { history.back(); } catch (e) {} } RD.pushed = false;
    if (RD.wasPlaying && PL.ready && PL.on >= 0) { try { PL.yt.playVideo(); } catch (e) {} }
  }
  /* Back inside the Bible: sub-views step back one screen; a chapter opened from Bible Home returns to Home; otherwise close. */
  function rdBack(fromPop) {
    if (RD.view === "chapters") { RD.view = "books"; rdRender(); return; }
    if (RD.view === "books" || RD.view === "verses") { RD.view = RD.back === "read" && RD.p ? "read" : "home"; rdRender(); return; }
    if (RD.view === "read" && RD.from === "home") { RD.view = RD.back === "verses" ? "verses" : (RD.back === "books" ? "books" : "home"); RD.sel = null; rdRender(); return; }
    closeReader(fromPop);
  }
  function rdOpenChapter(b, c, v1, v2, back) {
    RD.p = { b: b, c: Math.max(1, Math.min(RD_CH[b] || 1, c || 1)), v1: v1 || 0, v2: v2 || v1 || 0 };
    RD.from = "home";   /* reached from inside the Bible, so Back returns to Bible Home / the picker */
    RD.back = back || "home"; RD.view = "read"; RD.sel = null; drawReader(true);
  }
  function rdHead() {
    var back = $("#rdX"), title = $("#rdTitle"), sub = $("#rdSub"), tools = $("#rdTools");
    var v = RD.view, html = "";
    back.classList.toggle("rd-back", v !== "home");
    if (v === "home") { back.textContent = "✕"; back.setAttribute("aria-label", "Close Bible"); title.textContent = "Bible"; sub.textContent = "World English Bible"; }
    else {
      var lbl = "‹ Back";
      if (v === "read" && RD.from === "reel") lbl = "‹ Back to Reel";
      back.textContent = lbl; back.setAttribute("aria-label", lbl.replace("‹ ", ""));
      if (v === "read") { title.innerHTML = esc(JRVerses.bookName(RD.p.b) + " " + RD.p.c) + ' <span class="rd-caret" aria-hidden="true">▾</span>'; title.setAttribute("aria-label", "Choose book and chapter"); sub.textContent = "World English Bible"; }
      else { title.textContent = v === "books" ? (RD.pick ? "Books" : "Books") : v === "chapters" ? JRVerses.bookName(RD.chapB) : "My Verses"; title.removeAttribute("aria-label"); sub.textContent = v === "chapters" ? "Choose a chapter" : "World English Bible"; }
    }
    title.disabled = v !== "read";
    if (v === "read") html = '<button type="button" class="rd-tool" data-rd="books" aria-label="Books">📖<span>Books</span></button><button type="button" class="rd-tool" data-rd="verses" aria-label="My Verses">❤️<span>My Verses</span></button><button type="button" class="rd-fs" data-rd="minus" aria-label="Smaller text">A−</button><button type="button" class="rd-fs" data-rd="plus" aria-label="Larger text">A+</button>';
    tools.innerHTML = html;
  }
  function rdRender() {
    rdHead();
    var body = $("#rdBody"), nav = $("#rdNav"), act = $("#rdAct");
    body.className = "rd-body rd-v-" + RD.view; body.style.fontSize = "";
    nav.classList.toggle("hidden", RD.view !== "read"); act.classList.add("hidden");
    if (RD.view === "home") rdDrawHome(body);
    else if (RD.view === "books") rdDrawBooks(body);
    else if (RD.view === "chapters") rdDrawChapters(body);
    else if (RD.view === "verses") rdDrawVerses(body);
    else drawReader(true);
  }
  function rdDrawHome(body) {
    var last = rdLast(), n = rdMyv().length;
    body.innerHTML = '<div class="bh">' +
      '<section class="bh-card bh-cont"><div class="bh-k">Continue Reading</div><div class="bh-row"><div class="bh-tx"><b id="bhLastRef">' + esc(rdRef(last.b, last.c)) + '</b><span id="bhLastPrev" class="bh-prev">…</span></div><button type="button" class="bh-btn gold" data-rd="resume">Resume</button></div></section>' +
      '<section class="bh-card bh-votd"><div class="bh-k">Verse for Today</div><p id="bhVotd" class="bh-verse">…</p><div class="bh-ref" id="bhVotdRef"></div><div class="bh-acts"><button type="button" class="bh-btn" data-rd="votdread">Read Chapter</button><button type="button" class="bh-btn" data-rd="votdsave">Save</button></div></section>' +
      '<div class="bh-k bh-qk">Quick Jump</div><div class="bh-chips">' +
      [["Psalms", "PSA", 1, 0], ["Proverbs", "PRO", 1, 0], ["Gospels", "JHN", 1, 0], ["John 3:16", "JHN", 3, 16], ["Romans 8", "ROM", 8, 0], ["Genesis 1", "GEN", 1, 0]].map(function (q) { return '<button type="button" class="bh-chip" data-rd="jump" data-b="' + q[1] + '" data-c="' + q[2] + '" data-v="' + q[3] + '">' + q[0] + "</button>"; }).join("") + "</div>" +
      '<div class="bh-two"><button type="button" class="bh-big" data-rd="books">📖 Books</button><button type="button" class="bh-big" data-rd="verses">❤️ My Verses' + (n ? ' <span class="bh-count">' + n + "</span>" : "") + "</button></div>" +
      '<div class="rd-src">WEB (World English Bible), public domain</div></div>';
    JRVerses.load(last.b).then(function (d) { var e = $("#bhLastPrev"); if (!e) return; var t = ((d.c[last.c - 1] || [])[0] || ""); e.textContent = t.length > 90 ? t.slice(0, 88).replace(/\s+\S*$/, "") + "…" : t; }).catch(function () { var e = $("#bhLastPrev"); if (e) e.textContent = ""; });
    var dv = RD_VOTD[Math.floor(Date.now() / 86400000) % RD_VOTD.length], dp = JRVerses.parse(dv); RD.votd = { ref: dv, p: dp, text: "" };
    JRVerses.load(dp.b).then(function (d) { var t = ((d.c[dp.c - 1] || [])[dp.v1 - 1] || ""); RD.votd.text = t; var e = $("#bhVotd"), r = $("#bhVotdRef"), s = body.querySelector('[data-rd="votdsave"]'); if (e) e.textContent = "“" + t + "”"; if (r) r.textContent = dv; if (s) s.textContent = rdSaved(dp.b, dp.c, dp.v1) ? "Saved ✓" : "Save"; }).catch(function () { var e = $("#bhVotd"); if (e) e.textContent = dv; });
    body.scrollTop = 0;
  }
  function rdMatchBook(bk, q) {
    var name = bk[1].toLowerCase(), code = bk[0].toLowerCase();
    if (RD_ABBR[q] === bk[0]) return true;
    if (name.replace(/\s+/g, "").indexOf(q) === 0 || name.indexOf(q) === 0 || code.indexOf(q) === 0) return true;
    if (/^[1-3]/.test(q)) { var qq = q.replace(/^([1-3])\s*/, "$1"); if (code.indexOf(qq) === 0 || name.replace(/\s+/g, "").indexOf(qq) === 0) return true; var ab = RD_ABBR[qq]; if (ab === bk[0]) return true; }
    return false;
  }
  function rdDrawBooks(body) {
    var keep = body.querySelector("#bkQ") ? body.querySelector("#bkQ").value : null;
    body.innerHTML = '<div class="bk"><div class="bk-tabs" role="tablist"><button type="button" data-rd="test" data-t="all">All</button><button type="button" data-rd="test" data-t="ot">Old Testament</button><button type="button" data-rd="test" data-t="nt">New Testament</button></div>' +
      '<input id="bkQ" class="bk-q" type="search" placeholder="Search books (jn, psa)" autocomplete="off" enterkeyhint="search" aria-label="Search books">' +
      '<div id="bkList" class="bk-list"></div></div>';
    var inp = $("#bkQ"); if (keep != null) inp.value = keep; else inp.value = RD.q || "";
    inp.addEventListener("input", function () { RD.q = inp.value; rdFillBooks(); });
    rdFillBooks();
  }
  function rdFillBooks() {
    var list = $("#bkList"); if (!list) return;
    var q = String(RD.q || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    $("#rdBody").querySelectorAll('[data-rd="test"]').forEach(function (b) { b.classList.toggle("on", b.dataset.t === RD.test); });
    var books = JRVerses.books.filter(function (bk, i) { if (!q && RD.test === "ot" && i >= 39) return false; if (!q && RD.test === "nt" && i < 39) return false; return !q || rdMatchBook(bk, q.replace(/\s+/g, "")) || rdMatchBook(bk, q); });
    list.innerHTML = books.length ? books.map(function (bk) { var n = RD_CH[bk[0]] || 1; return '<button type="button" class="bk-row" data-rd="book" data-b="' + bk[0] + '"><span>' + esc(bk[1]) + '</span><small>' + n + (n === 1 ? " chapter" : " chapters") + '</small><i aria-hidden="true">›</i></button>'; }).join("") : '<div class="rd-load">No book matches “' + esc(RD.q) + "”.</div>";
  }
  function rdDrawChapters(body) {
    var b = RD.chapB, n = RD_CH[b] || 1, h = "";
    for (var i = 1; i <= n; i++) h += '<button type="button" class="ch-n" data-rd="chap" data-c="' + i + '">' + i + "</button>";
    body.innerHTML = '<div class="ch-grid">' + h + "</div>"; body.scrollTop = 0;
  }
  function rdDrawVerses(body) {
    var a = rdMyv().slice().sort(function (x, y) { return (y.ts || 0) - (x.ts || 0); });
    if (!a.length) { body.innerHTML = '<div class="mv-empty"><div class="mv-ico" aria-hidden="true">❤️</div><p>Tap any verse while reading to save it here.</p><button type="button" class="bh-btn gold" data-rd="john1">Start in John 1</button></div>'; return; }
    body.innerHTML = '<div class="mv-list">' + a.map(function (x) { return '<div class="mv-item"><button type="button" class="mv-open" data-rd="mvopen" data-id="' + esc(x.id) + '"><b>' + esc(rdRef(x.b, x.c, x.v)) + "</b><span>" + esc(x.text || "") + '</span></button><button type="button" class="mv-rm" data-rd="mvrm" data-id="' + esc(x.id) + '" aria-label="Remove ' + esc(rdRef(x.b, x.c, x.v)) + '">✕</button></div>'; }).join("") + "</div>";
    body.scrollTop = 0;
  }
  function drawReader(toVerse) {
    var p = RD.p, name = JRVerses.bookName(p.b), body = $("#rdBody");
    RD.view = "read"; rdHead();
    $("#rdNav").classList.remove("hidden");
    body.className = "rd-body rd-v-read"; body.style.fontSize = RD.px + "px";
    body.innerHTML = '<div class="rd-load">Opening ' + esc(name + " " + p.c) + "…</div>";
    rdSetLast(p.b, p.c);
    JRVerses.load(p.b).then(function (d) {
      if (RD.p !== p || RD.view !== "read") return; var ch = d.c[p.c - 1]; RD.max = d.c.length;
      if (!ch) { body.innerHTML = '<div class="rd-load">That chapter isn\'t available.</div>'; return; }
      var savedIds = {}; rdMyv().forEach(function (x) { savedIds[x.id] = 1; });
      body.innerHTML = (p.v1 && RD.from !== "home" ? '<div class="rd-ref">📖 ' + esc(name + " " + p.c + ":" + p.v1 + (p.v2 > p.v1 ? "–" + p.v2 : "")) + " · connected to this video</div>" : "") +
        ch.map(function (t, k) { var n = k + 1, hl = p.v1 && n >= p.v1 && n <= p.v2; return '<p class="rv' + (hl ? " hl" : "") + (savedIds[rdVid(p.b, p.c, n)] ? " saved" : "") + '" data-n="' + n + '" tabindex="0" role="button" aria-label="Verse ' + n + '"><sup>' + n + "</sup>" + esc(t) + "</p>"; }).join("") +
        '<div class="rd-src">WEB (World English Bible), public domain</div>';
      var bi = JRVerses.idx(p.b); $("#rdPrev").disabled = p.c <= 1 && bi <= 0; $("#rdNext").disabled = p.c >= RD.max && bi >= JRVerses.books.length - 1;
      rdSyncAct();
      var f = body.querySelector(".rv.hl"); if (f && toVerse) setTimeout(function () { f.scrollIntoView({ block: "center" }); }, 30); else body.scrollTop = 0;
    }).catch(function () { body.innerHTML = '<div class="rd-load">Couldn\'t load this chapter. Check your connection and try again.</div>'; });
  }
  function stepChapter(dir) {
    var p = RD.p, bi = JRVerses.idx(p.b); RD.sel = null;
    if (dir > 0) { if (p.c < RD.max) RD.p = { b: p.b, c: p.c + 1, v1: 0, v2: 0 }; else if (bi < JRVerses.books.length - 1) RD.p = { b: JRVerses.books[bi + 1][0], c: 1, v1: 0, v2: 0 }; else return; drawReader(false); }
    else { if (p.c > 1) { RD.p = { b: p.b, c: p.c - 1, v1: 0, v2: 0 }; drawReader(false); } else if (bi > 0) { var nb = JRVerses.books[bi - 1][0]; JRVerses.load(nb).then(function (d) { RD.p = { b: nb, c: d.c.length, v1: 0, v2: 0 }; drawReader(false); }).catch(function () {}); } }
  }
  function rdVerseText(n) { var el = $("#rdBody").querySelector('.rv[data-n="' + n + '"]'); if (!el) return ""; var s = el.querySelector("sup"); return el.textContent.slice(s ? s.textContent.length : 0).trim(); }
  function rdSyncAct() {
    var act = $("#rdAct"), body = $("#rdBody");
    body.querySelectorAll(".rv.sel").forEach(function (e) { e.classList.remove("sel"); });
    if (!RD.sel || RD.view !== "read") { act.classList.add("hidden"); return; }
    var row = body.querySelector('.rv[data-n="' + RD.sel + '"]'); if (row) row.classList.add("sel");
    var on = rdSaved(RD.p.b, RD.p.c, RD.sel);
    $("#rdActRef").textContent = rdRef(RD.p.b, RD.p.c, RD.sel);
    var sb = $("#rdSave"); sb.textContent = on ? "❤️ Saved" : "🤍 Save"; sb.classList.toggle("on", on); sb.setAttribute("aria-pressed", on ? "true" : "false");
    act.classList.remove("hidden");
  }
  function rdToggleSaveVerse(b, c, v, text) {
    var a = rdMyv(), id = rdVid(b, c, v), i = -1; a.forEach(function (x, k) { if (x.id === id) i = k; });
    if (i >= 0) { a.splice(i, 1); LS.set(rdKey("jr_bible_myv"), a); toast("Removed from My Verses"); return false; }
    a.push({ id: id, b: b, c: c, v: v, text: text || "", ts: Date.now() }); LS.set(rdKey("jr_bible_myv"), a); toast("Saved to My Verses"); return true;
  }
  function rdShareVerse(ref, text) {
    var url = "https://jesusreels.com/app/", txt = "“" + text + "” — " + ref + " (WEB)\n" + url;
    if (navigator.share) navigator.share({ title: ref + " — JesusTV.app", text: txt, url: url }).catch(function () {});
    else rdCopy(txt, "Verse + JesusTV.app link copied");
  }
  function rdCopy(txt, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast(msg); }, function () { toast(msg); });
    else toast(msg);
  }
  $("#rdX").addEventListener("click", function () { rdBack(false); });
  $("#rdTitle").addEventListener("click", function () { if (RD.view !== "read") return; RD.back = "read"; RD.q = ""; RD.view = "books"; rdRender(); });
  $("#rdPrev").addEventListener("click", function () { stepChapter(-1); });
  $("#rdNext").addEventListener("click", function () { stepChapter(1); });
  $("#rdTools").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rd]"); if (!b) return; var a = b.dataset.rd;
    if (a === "books") { RD.back = "read"; RD.q = ""; RD.view = "books"; RD.sel = null; rdRender(); }
    else if (a === "verses") { RD.back = "read"; RD.view = "verses"; RD.sel = null; rdRender(); }
    else if (a === "minus" || a === "plus") { RD.px = clamp(RD.px + (a === "plus" ? 1 : -1), 15, 24); LS.set("jrm_bible_px", RD.px); if (RD.view === "read") $("#rdBody").style.fontSize = RD.px + "px"; }
  });
  $("#rdBody").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rd]");
    if (b) {
      var a = b.dataset.rd;
      if (a === "resume") { var l = rdLast(); RD.back = "home"; rdOpenChapter(l.b, l.c, 0, 0, "home"); }
      else if (a === "votdread") { var d = RD.votd; if (d) rdOpenChapter(d.p.b, d.p.c, d.p.v1, d.p.v1, "home"); }
      else if (a === "votdsave") { var w = RD.votd; if (w && w.text) { rdToggleSaveVerse(w.p.b, w.p.c, w.p.v1, w.text); b.textContent = rdSaved(w.p.b, w.p.c, w.p.v1) ? "Saved ✓" : "Save"; } }
      else if (a === "jump") { rdOpenChapter(b.dataset.b, +b.dataset.c, +b.dataset.v, +b.dataset.v, "home"); }
      else if (a === "books") { RD.back = "home"; RD.q = ""; RD.view = "books"; rdRender(); }
      else if (a === "verses") { RD.back = "home"; RD.view = "verses"; rdRender(); }
      else if (a === "test") { RD.test = b.dataset.t; rdFillBooks(); }
      else if (a === "book") { RD.chapB = b.dataset.b; RD.view = "chapters"; rdRender(); }
      else if (a === "chap") { rdOpenChapter(RD.chapB, +b.dataset.c, 0, 0, "books"); }
      else if (a === "john1") { rdOpenChapter("JHN", 1, 0, 0, "verses"); }
      else if (a === "mvopen") { var it = rdMyv().filter(function (x) { return x.id === b.dataset.id; })[0]; if (it) { RD.from = "home"; rdOpenChapter(it.b, it.c, it.v, it.v, "verses"); } }
      else if (a === "mvrm") { var arr = rdMyv().filter(function (x) { return x.id !== b.dataset.id; }); LS.set(rdKey("jr_bible_myv"), arr); rdDrawVerses($("#rdBody")); toast("Removed from My Verses"); }
      return;
    }
    var rv = e.target.closest(".rv"); if (!rv || RD.view !== "read") return;
    var n = +rv.dataset.n; RD.sel = RD.sel === n ? null : n; rdSyncAct();
  });
  $("#rdAct").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ra]"); if (!b || !RD.sel) return;
    var p = RD.p, n = RD.sel, ref = rdRef(p.b, p.c, n), text = rdVerseText(n);
    if (b.dataset.ra === "save") { var on = rdToggleSaveVerse(p.b, p.c, n, text); var row = $("#rdBody").querySelector('.rv[data-n="' + n + '"]'); if (row) row.classList.toggle("saved", on); rdSyncAct(); }
    else if (b.dataset.ra === "share") rdShareVerse(ref, text);
    else if (b.dataset.ra === "copy") rdCopy("“" + text + "” — " + ref + " (WEB)", "Verse copied");
    else if (b.dataset.ra === "close") { RD.sel = null; rdSyncAct(); }
  });
  (function () {
    var bb = $("#bibleBtn"); if (bb) bb.addEventListener("click", function () { openBibleHome(); });
    $("#profileView").addEventListener("click", function (e) { if (e.target.closest('[data-p="bible"]')) openBibleHome(); });
  })();

  /* ---------- rail actions ---------- */
  var amenQ = {}, amenT = 0, holdT = 0, holdIv = 0, holdFired = false;
  function amen(sl, n) {
    var v = PL.items[slideIndex(sl)]; if (!v) return;
    S.am[v.id] = (S.am[v.id] || 0) + n; var before = S.amen; S.amen += n; save();
    if (!D.amens) D.amens = {};
    D.amens[v.id] = (D.amens[v.id] | 0) + n;
    var lbl = amenLabel(v);
    sl.querySelectorAll('.rb[data-a="amen"] span, .jr-act[data-a="amen"] span').forEach(function (sp) { sp.textContent = lbl; });
    var jab = sl.querySelector('.jr-act[data-a="amen"]');
    if (jab) { jab.classList.add("on"); jab.classList.remove("pop"); void jab.offsetWidth; jab.classList.add("pop"); try { if (window.JRSpawnAmenFloats) window.JRSpawnAmenFloats(jab); } catch (eF) {} }
    try { window.dispatchEvent(new CustomEvent("jr-amen-bump", { detail: { n: n } })); } catch (eB) {}
    spawnReactionBurst(sl, "🙏", Math.min(4, Math.max(2, n)));
    [10, 33, 77, 100, 250, 500, 1000].forEach(function (m) { if (before < m && S.amen >= m) toast("🏅 " + m + " Amens! " + (m >= 100 ? "Prayer Warrior" : "Faith Builder")); });
    if (v.type === "reel" || v.type === "clip") { amenQ[v.id] = (amenQ[v.id] || 0) + n; clearTimeout(amenT); amenT = setTimeout(flushAmen, 900); }   /* Build 1231i: Series parts in Reels send Amens too */
    trainLanes(v.lanes, 0.2);
  }
  function flushAmen() { Object.keys(amenQ).forEach(function (id) { var left = amenQ[id] | 0; delete amenQ[id]; while (left > 0) { var n = Math.min(60, left); left -= n; postJSON("boost", { did: DID, id: id, n: n, k: "amen" }).then(function (r) { if (r && r.ok) { if (typeof r.taps === "number") { if (!D.amens) D.amens = {}; D.amens[id] = Math.max(D.amens[id] | 0, r.taps | 0); try { refreshRails(); } catch (eR) {} } refreshAmenTotals(); try { if (window.JRRefreshCounters) window.JRRefreshCounters(); } catch (eC) {} } }); } }); }
  /* Build 1231i: community Amen totals refresh from the server so everyone sees everyone else's Amens (about every 45 s and after each flush). */
  var amenRefreshT = 0;
  function refreshAmenTotals() {
    var now = Date.now(); if (now - amenRefreshT < 4000) return; amenRefreshT = now;
    getJSON("votes").then(function (V) { if (V && V.amens) { D.amens = V.amens; try { refreshRails(); } catch (e) {} try { if (window.JRTVAmenRefresh) JRTVAmenRefresh(); } catch (e) {} } }).catch(function () {});
  }
  setInterval(function () { if (!document.hidden) refreshAmenTotals(); }, 45000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refreshAmenTotals(); });
  function vote(sl, dir) {
    var i = slideIndex(sl), v = PL.items[i]; if (!v) return;
    var cur = S.up[v.id] ? 1 : (S.down[v.id] ? -1 : 0), nd = cur === dir ? 0 : dir;
    delete S.up[v.id]; delete S.down[v.id];
    if (nd === 1) { S.up[v.id] = 1; trainLanes(v.lanes, 3); }
    if (nd === -1) { S.down[v.id] = 1; S.hidden[v.id] = 1; trainLanes(v.lanes, -3); }
    save();
    sl.querySelector(".rb.up").classList.toggle("on", nd === 1); sl.querySelector(".rb.down").classList.toggle("on", nd === -1);
    postJSON("vote", { did: DID + ":" + P.id, id: v.id, dir: nd }).then(function (r) {
      if (r && r.ok) { D.votes.scores[v.id] = { up: r.up, down: r.down }; var s = sl.querySelector(".rb.up span"); var sc2 = scoreOf(v); if (s) s.textContent = sc2.up ? fmtCount(sc2.up) : "Up"; var sd = sl.querySelector(".rb.down span"); if (sd) sd.textContent = sc2.down ? fmtCount(sc2.down) : "Not interested"; }
    });
    if (nd === 1) { toast("👍 Upvoted · more like this"); if (!PL.ctx && S.lane === "foryou") refreshTail(); }
    if (nd === -1) { toast("👎 Hidden for " + P.name); setTimeout(function () { if (PL.active === i) goTo(i + 1); }, 350); }
  }
  /* mock-v2: Share ALWAYS sends a JesusReels link (never youtube.com) */
  var JR_BASE = "https://jesusreels.com/app/";
  function cleanVidId(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    var m = s.match(/^(?:replay|live|yt|ms|vid|clip):([A-Za-z0-9_-]{11})$/i);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    var m2 = s.match(/:([A-Za-z0-9_-]{11})$/);
    if (m2) return m2[1];
    return s;
  }
  function shareUrl(v) {
    if (v && v.sid && /^[A-Za-z0-9_-]{2,48}$/.test(v.sid)) return JR_BASE + "?series=" + encodeURIComponent(v.sid) + "&part=" + Math.max(1, v.n | 0 || 1);
    var vid = cleanVidId(v && (v.v || v.id));
    return JR_BASE + "?v=" + encodeURIComponent(vid);
  }
  function shareText(v) {
    var url = shareUrl(v), vx = verseOf(v);
    var title = (v && v.t ? String(v.t).trim() : "");
    var who = (v && v.a ? String(v.a).trim() : "");
    var head = title ? (who && title.toLowerCase().indexOf(who.toLowerCase()) < 0 ? title + " · " + who : title) : (who || "Watch on JesusTV.app");
    if (v && v.fullMovie && dmSeriesOf(v.sid)) {   /* TA-86 item 9: the full item is "Full Movie"/"Full Episode", never a part number */
      var fw = dmFullWord(v.sid), ft = String(v.series || title.replace(/^Watch Full (Movie|Episode):\s*/i, "")).trim();
      head = fw + ": " + ft + (who && ft.toLowerCase().indexOf(who.toLowerCase()) < 0 ? " · " + who : "");
    }
    if (vx && vx.ref && vx.text) return head + "\n\u201c" + vx.text + "\u201d — " + vx.ref + "\nWatch on JesusTV.app: " + url;
    if (vx && vx.ref) return head + " (" + vx.ref + ")\nWatch on JesusTV.app: " + url;
    return "Watch \u201c" + head + "\u201d on JesusTV.app ✝\n" + url;
  }
  function share(v) {
    var url = shareUrl(v), txt = shareText(v);
    var d = { title: (v.t || "Watch") + " — JesusTV.app", text: txt, url: url };
    intelSend("share", v && (v.v || v.id));
    maybeRequestPlayReview("share");
    if (navigator.share) navigator.share(d).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Verse + JesusTV.app link copied ✝"); });
    else toast(url);
  }
  /* Build 1230a: 🙏 This helped me is a combo counter like the old Amen button: every tap adds 1 (never toggles off).
   * Taps are batched per clip and sent ~1.2 s after the last tap (one write per burst, free-tier friendly). Unsent taps stay in
   * localStorage and are retried; when the page is hidden they are flushed with keepalive. */
  var helpedT = 0, helpedBusy = false, helpedRetry = 0;
  var HELPED_PEND_KEY = "jrm_helped_pend";
  function helpedPendLoad() { var q = LS.get(HELPED_PEND_KEY, null); return q && typeof q === "object" ? q : {}; }
  function helpedPendSave(q) { Object.keys(q).forEach(function (k) { if (!(q[k] > 0)) delete q[k]; }); LS.set(HELPED_PEND_KEY, Object.keys(q).length ? q : {}); }
  function helpedPendingFor(v) { var q = helpedPendLoad(), n = 0; aliasIds(v).forEach(function (k) { n += q[k] | 0; }); return n; }
  function helpedShown(v) {
    var hMine = helpedMine(v), hn = sumOver(D.helped, v);
    var pend = helpedPendingFor(v);
    if (hn) return Math.max(hn + pend, hMine);
    if (pend) return Math.max(pend, hMine);
    return hMine;
  }
  function helpedMine(v) { var n = (S.helped && v && S.helped[v.id]) ? (S.helped[v.id] === true ? 1 : (S.helped[v.id] | 0)) : 0; return Math.max(0, n); }
  function helpedLabelFor() { return "🙏 Amen"; }
  function paintHelped(id) {
    document.querySelectorAll(".slide").forEach(function (sl) {
      var v = PL.items[slideIndex(sl)]; if (!v || aliasIds(v).indexOf(id) < 0) return;
      var mine = helpedMine(v), on = mine > 0;
      var btn = sl.querySelector(".helped-btn");
      if (btn) {
        btn.classList.toggle("on", on);
        btn.classList.toggle("full", mine >= 100);
        btn.style.setProperty("--fill", Math.min(100, mine) + "%");
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.setAttribute("data-mine", String(mine));
        btn.textContent = helpedLabelFor();
      }
      var rbA = sl.querySelector(".rail .rb.amen");
      if (rbA) {
        rbA.classList.toggle("on", on);
        var spA = rbA.querySelector("span");
        if (spA) { var anA = amenTotal(v); spA.textContent = anA ? fmtCount(anA) : "Amen"; }
        rbA.setAttribute("aria-pressed", on ? "true" : "false");
      }
    });
  }
  function flushHelped(leaving) {
    clearTimeout(helpedT); helpedT = 0;
    if (helpedBusy) return;   /* an in-flight send still owns its taps; it reschedules the rest */
    var q = helpedPendLoad(), ids = Object.keys(q).filter(function (k) { return q[k] > 0; });
    if (!ids.length || !P) return;
    var id = ids[0], n = Math.min(500, q[id] | 0), who = DID + ":" + P.id;
    if (leaving) {
      /* take the taps out now so a reload cannot send them twice; put them back if the request fails while still alive */
      q[id] = (q[id] | 0) - n; helpedPendSave(q);
      try {
        fetch(API + "helped", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ did: who, id: id, n: n }), keepalive: true })
          .then(function (r) { return r.json(); }).then(function (r) { if (!(r && (r.ok || r.error === "bad_request"))) throw new Error("no"); if (ids.length > 1) flushHelped(true); })
          .catch(function () { var q3 = helpedPendLoad(); q3[id] = (q3[id] | 0) + n; helpedPendSave(q3); });
      } catch (e) {}
      return;
    }
    helpedBusy = true;
    postJSON("helped", { did: who, id: id, n: n }).then(function (r) {
      helpedBusy = false;
      var more = false;
      if (r && (r.ok || r.error === "bad_request")) {
        helpedRetry = 0;
        var q2 = helpedPendLoad(); q2[id] = (q2[id] | 0) - n; helpedPendSave(q2);
        D.helped[id] = r.count | 0;
        paintHelped(id);
        var left = helpedPendLoad(); more = Object.keys(left).some(function (k) { return left[k] > 0; });
        if (more) helpedT = setTimeout(function () { flushHelped(false); }, 400);
      } else {
        helpedRetry = Math.min(6, helpedRetry + 1);
        helpedT = setTimeout(function () { flushHelped(false); }, 5000 * helpedRetry);
      }
    });
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) flushHelped(true); });
  window.addEventListener("pagehide", function () { flushHelped(true); });
  setTimeout(function () { flushHelped(false); }, 6000);   /* retry taps left unsent from a previous visit */
  function showHelpedFullShare(sl, v) {
    if (!sl || !v) return;
    var old = sl.querySelector(".hb-sharebar");
    if (old) old.remove();
    var bar = document.createElement("div");
    bar.className = "hb-sharebar";
    bar.innerHTML = '<span>💛 Send this to a friend</span><button type="button" class="hb-sgo">Share</button><button type="button" class="hb-sx" aria-label="Dismiss">✕</button>';
    bar.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (ev.target.closest(".hb-sgo")) { bar.remove(); recordTaste(v, 3); share(v); }
      else if (ev.target.closest(".hb-sx")) { bar.remove(); }
    });
    sl.appendChild(bar);
    setTimeout(function () { if (bar && bar.isConnected) bar.remove(); }, 9500);
  }
  function helpedToggle(sl) {
    var i = slideIndex(sl), v = PL.items[i]; if (!v) return;
    S.helped = S.helped || {};
    var prev = helpedMine(v);
    var first = prev === 0;
    var next = prev + 1;
    S.helped[v.id] = next;
    var pq = helpedPendLoad(); pq[v.id] = (pq[v.id] | 0) + 1; helpedPendSave(pq);
    save();
    clearTimeout(helpedT); helpedT = setTimeout(function () { flushHelped(false); }, 1200);
    var btn = sl.querySelector(".helped-btn");
    if (btn) {
      btn.classList.add("on");
      btn.classList.toggle("full", next >= 100);
      btn.style.setProperty("--fill", Math.min(100, next) + "%");
      btn.setAttribute("aria-pressed", "true");
      btn.setAttribute("data-mine", String(next));
      btn.textContent = helpedLabelFor();
    }
    /* Build 1226d/1230f: praying-hands burst on EVERY tap + 25/50/75 milestone pulse + 100% finish & JesusReels share prompt */
    if (sl) {
      var reduced = false;
      try { reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (eM) {}
      var isMile = prev < next && (next === 25 || next === 50 || next === 75);
      var hitFull = prev < 100 && next === 100;
      try { spawnReactionBurst(sl, hitFull ? "🕊️" : "🙏", hitFull ? 6 : (isMile ? 5 : 3), btn); } catch (eB) {}
      if (btn && !reduced) {
        btn.classList.remove("hb-pop", "hb-mile", "hb-finish");
        void btn.offsetWidth;
        btn.classList.add(hitFull ? "hb-finish" : (isMile ? "hb-mile" : "hb-pop"));
        setTimeout(function () { btn.classList.remove("hb-pop", "hb-mile", "hb-finish"); }, hitFull ? 1100 : 750);
      }
      if (hitFull) { try { maybeRequestPlayReview("helped100"); } catch (eR) {} }
      if (hitFull && btn) {
        btn.textContent = "🙏 Amen! This helped me";
        setTimeout(function () { if (btn && btn.isConnected) btn.textContent = helpedLabelFor(); }, 2200);
        showHelpedFullShare(sl, v);
      }
    }
    /* Build 1231f: Amen is the single positive reaction. Update the rail Amen button right away; first Amen offers "Send this to a friend". */
    try {
      var rbA = sl && sl.querySelector('.rail .rb.amen');
      if (rbA) { rbA.classList.add("on"); var spA = rbA.querySelector("span"); if (spA) { var anA = amenTotal(v); spA.textContent = anA ? fmtCount(anA) : "Amen"; } rbA.setAttribute("aria-pressed", "true"); }
    } catch (eA) {}
    if (first) { intelSend("helped", v && (v.v || v.id)); try { intelSend("amen", v && (v.v || v.id)); } catch (eI) {} try { showHelpedFullShare(sl, v); } catch (eS) {} maybeRequestPlayReview("helped"); }
  }
  feedEl.addEventListener("click", function (e) {
    var capT = e.target.closest && e.target.closest(".slide .cap");
    if (capT && !e.target.closest("button,a")) capT.classList.toggle("cap-open");   /* Build 1231f: collapsed caption expands on tap */
    var b = e.target.closest("[data-a],[data-vp],.vcard");
    if (!b) { var ajSl = e.target.closest(".slide.aj-top"); if (ajSl && e.target.closest(".vbox,.cap") && !e.target.closest("button,a") && ajEligible() && PL.items[slideIndex(ajSl)] && PL.items[slideIndex(ajSl)].ajTop) { ajStartGuide(ajSl); } }   /* Build 1224h: tapping the Accept Jesus Reel starts the guide */
    if (!b) {
      if (e.target.closest && e.target.closest(".jr-swipe-band")) {
        var nowT = Date.now(), slBand = e.target.closest(".slide");
        if (slBand && slBand._lastAmenTap && (nowT - slBand._lastAmenTap) < 340) {
          slBand._lastAmenTap = 0;
          var vBand = PL.items[slideIndex(slBand)];
          if (vBand) { recordTaste(vBand, 4); markReelKeep(vBand); scheduleTailAdapt(); helpedToggle(slBand); }
          return;
        }
        if (slBand) slBand._lastAmenTap = nowT;
      }
      if (LP.state !== "off" && LP.btn && !PL.playing && e.target.closest(".vbox")) { lpTap(); try { ajTapThrough(e.target.closest(".slide")); } catch (e5) {} return; }   /* Build 1224h: Tap to Play area on the Accept Jesus Reel also starts the guide */
      if (e.target.closest(".vbox,.cap")) { showCtl(); iosTapPlay(); }
      return;
    }   /* tap the video / caption = Tap to Play if stalled, else bring control bar back / iOS tap-to-sound */
    var sl = b.closest(".slide"); var v = sl && PL.items[slideIndex(sl)];
    if (b.classList.contains("vcard")) return openFromCard(b, true);
    if (b.dataset.a === "ecback") return closeSeries(false);
    if (b.dataset.a === "ecreplay") return goTo(0);
    if (b.dataset.a === "ecnext" && b.dataset.sid) { var nsid = b.dataset.sid; PL.ctx = null; document.body.classList.remove("series-mode"); openSeries(nsid, 0); return; }   /* TA-86 item 6 */
    if (b.dataset.vp) { sl.querySelectorAll(".vibe-pills button").forEach(function (x) { x.classList.toggle("on", x === b); }); sl.querySelector(".vibe-row").innerHTML = vibeCards(b.dataset.vp); return; }
    var a = b.dataset.a;
    if (a === "amen") { if (holdFired) { holdFired = false; return; } amen(sl, 1); recordTaste(v, 3); }
    else if (a === "up") { vote(sl, 1); recordTaste(v, 3); }
    else if (a === "down") vote(sl, -1);
    else if (a === "save") { var ix = S.saved.findIndex(function (x) { return x.id === v.id; }); if (ix >= 0) S.saved.splice(ix, 1); else { S.saved.unshift(Object.assign({}, v)); recordTaste(v, 3); scheduleTailAdapt(); } save(); b.classList.toggle("on", ix < 0); toast(ix < 0 ? "🔖 Saved to " + P.name + "'s list" : "Removed from list"); }
    else if (a === "share") { recordTaste(v, 4); markReelKeep(v); scheduleTailAdapt(); share(v); }
    else if (a === "watchparty") startWatchParty(v);
    else if (a === "snext") stepSeriesPart(v, 1);
    else if (a === "sprev") stepSeriesPart(v, -1);
    else if (a === "helped") { recordTaste(v, 4); markReelKeep(v); scheduleTailAdapt(); helpedToggle(sl); }
    else if (a === "verse") { if (sl && sl.classList.contains("aj-top")) { try { ajTapThrough(sl); } catch (e3) {} } openReader(b.dataset.ref); }   /* Build 1224h: verse tap on the Accept Jesus Reel also starts the guide */
    else if (a === "vspd") { e.stopPropagation(); cycleVSpeed(); }
    else if (a === "vx") { e.stopPropagation(); setVerseOff(true); toast("Bible verse hidden · tap 📖 to show it"); }
    else if (a === "von") { e.stopPropagation(); setVerseOff(false); }
    else if (a === "snd") { PL.webUnlocked = true; if ((!PL.sound || playerMuted()) && !PL.sound) PL.gestureUnmuteAt = Date.now(); if (!PL.sound || playerMuted()) { setSound(true); PL.userMuted = false; PL.gestureUnmuteAt = Date.now(); LS.set("jrm_sound", "on"); try { if (PL.ready && PL.on >= 0) { PL.yt.unMute(); PL.yt.setVolume(100); PL.yt.playVideo(); } } catch (e0) {} setTimeout(syncSoundPill, 300); setTimeout(syncSoundPill, 900); return; } setSound(!PL.sound);   /* Build 1225f */ PL.userMuted = !PL.sound; LS.set("jrm_sound", "on"); try { if (PL.ready && PL.on >= 0) { if (IS_IOS) { if (PL.sound) { PL.yt.unMute(); PL.yt.setVolume(100); } else PL.yt.mute(); PL.yt.playVideo(); } else { ytSound(PL.yt, PL.sound); PL.yt.playVideo(); } } } catch (er) {} }
    else if (a === "dmfull") { if (v.sid && D.dramaLocal[v.sid] && !(P && P.kids) && !isTeen()) openSeries(v.sid, (D.dramaLocal[v.sid].episodes.length - 1), false); }
    else if (a === "dmfullpart") { var dmx = PL.ctx && PL.ctx.sid && D.dramaLocal[PL.ctx.sid]; if (dmx) goTo(dmx.episodes.length - 1); }
    else if (a === "peel") { if (PL.ctx && PL.ctx.sid) return; trainLanes(v.lanes, 1); openSeries(v.sid, v.n - 1, v.kidSeries); }
    else if (a === "openmusic") { if (!v || !v.musicSeriesId) return; trainLanes(v.lanes, 1); openSeries(v.musicSeriesId, v.trackIdx || 0, false); }
    else if (a === "more") openMore(v);
    else if (a === "follow") { if (v && v.a && window.JRFollows) { var on = JRFollows.toggle(v.a); toast(on ? "Following " + v.a : "Unfollowed " + v.a); syncFollowButtons(); } }
    else if (a === "creator") openCreator(v);
    else if (a === "ajguide") ajStartGuide(sl);   /* Build 1224h */
  });
  feedEl.addEventListener("pointerdown", function (e) {
    var b = e.target.closest('[data-a="amen"]'); if (!b) return; var sl = b.closest(".slide");
    holdFired = false; clearTimeout(holdT); clearInterval(holdIv);
    holdT = setTimeout(function () { holdFired = true; holdIv = setInterval(function () { amen(sl, 1); }, 110); }, 350);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { feedEl.addEventListener(ev, function () { clearTimeout(holdT); clearInterval(holdIv); }); });

  /* ---------- Pick Your Next Vibe shelf ---------- */
  function topLane() { var best = null, bw = -1e9; (P.kids ? kidsLanes() : isTeen() ? LANES_TEEN : LANES_ADULT).forEach(function (l) { if (l[0] !== "foryou" && l[0] !== "trending" && (S.w[l[0]] || 0) > bw) { bw = S.w[l[0]] || 0; best = l[0]; } }); return S.lane !== "foryou" && S.lane !== "trending" ? S.lane : best; }
  var LANE_ROWS = { sermons: ["clips", "teaching"], testimonies: ["testimonies"], peace: ["clips", "worship"], bible: ["stories", "jesus", "teaching", "animated"], worship: ["worship"], stories: ["stories", "animated"], animations: ["animated"], heroes: ["stories", "animated"] };
  function vibeSeries(kind) {
    var all = seriesList().filter(function (s) { return !s.hidden; });
    if (P.kids) return kind === "kids2" ? all.slice().reverse().slice(0, 6) : all.slice(0, 6);
    if (kind === "church") return all.filter(function (s) { return s.by === "clip" && !/theme series/i.test(s.channel); }).slice(0, 6);
    var rows = LANE_ROWS[topLane()] || ["clips", "new"], seen = {};
    var pick = all.filter(function (s) { return rows.indexOf(s.row) >= 0; }).sort(function () { return Math.random() - 0.5; });
    return pick.concat(all).filter(function (s) { if (seen[s.id]) return false; seen[s.id] = 1; return true; }).slice(0, 6);
  }
  /* TA-86 item 9: drama/movie series = short clips + the full movie/episode. Only the short clips count as parts. */
  function dmSeriesOf(sid) { var s = sid && /^dm-/.test(sid) ? D.dramaLocal[sid] : null; return s || null; }
  function dmFullWord(sid) { var s = dmSeriesOf(sid); return s && s.kind === "series_ep" ? "Full Episode" : "Full Movie"; }
  function dmClipCount(list) { return (list || []).filter(function (x) { return x && x.type !== "end" && !x.fullMovie; }).length; }
  function seriesPlayableEps(s) {
    var eps = (s && s.episodes) || [];
    var seenFullV = {};
    return eps.filter(function (e) {
      if (!e || !e.v || DEAD.has(e.v)) return false;
      if (!e.dramaSlice && !e.fullMovie && !(s && s.dramaMovie)) {
        if (e.start != null || e.end != null) {
          if (seenFullV[e.v]) return false;
          seenFullV[e.v] = 1;
        }
      }
      return true;
    });
  }
  function dmCountLabel(s) {
    if (!s || !s.dramaMovie) return "";
    var eps = (s.episodes && s.episodes.length) ? seriesPlayableEps(s) : [], n = (s.episodes && s.episodes.length) ? dmClipCount(eps) : Math.max(0, (s.count | 0) - 1), hasFull = !(s.episodes && s.episodes.length) || eps.some(function (e) { return e && e.fullMovie; });
    var w = s.kind === "series_ep" ? "Full Episode" : "Full Movie";
    return (n ? n + (n === 1 ? " clip" : " clips") : "") + (hasFull ? (n ? " + " : "") + w : "");
  }
  function dmHasFullInPlayer(sid) { return !!dmSeriesOf(sid) && PL.items.some(function (x) { return x && x.fullMovie; }); }
  /* label for item index k (0-based) inside the open drama series player */
  function dmItemLabel(k) {
    var it = PL.items[k], sid = PL.ctx && PL.ctx.sid; if (!it || !dmSeriesOf(sid)) return "";
    if (it.fullMovie) return dmFullWord(sid);
    var n = dmClipCount(PL.items);
    return "Part " + (it.n || (k + 1)) + " of " + n;
  }
  function cardHTML(s, part) {
    var pic = s.poster || s.thumb || (s.episodes && s.episodes[0] && s.episodes[0].v) || s.v || "";
    var cnt = s.count || s.m || "";
    var badge = s.dramaMovie || dmSeriesOf(s.id) ? dmCountLabel(dmSeriesOf(s.id) || s) : (cnt ? cnt + " parts" : "");
    return '<button class="vcard" type="button" data-sid="' + esc(s.id) + '" data-part="' + (part || 0) + '" data-row="' + esc(s.row || "") + '"><div class="th' + (P.kids ? " k" : "") + '">' + thumbImgHTML(pic, "th-img", false) + (badge ? "<b>" + esc(badge) + "</b>" : "") + '</div><div class="t">' + esc(s.title || s.t) + '</div><div class="c">' + esc(s.channel || s.by || "") + "</div></button>";
  }
  function vibeCards(kind) { var l = vibeSeries(kind); return l.length ? l.map(function (s) { return cardHTML(s); }).join("") : '<div class="empty">Loading series…</div>'; }
  function vibeHTML(v, i) {
    if (v && v.gi) return giSlideHTML(v, i);
    var pills = P.kids ? '<button class="on" data-vp="kids" type="button">More Kid Series</button><button data-vp="kids2" type="button">Bible Heroes</button>'
      : '<button class="on" data-vp="like" type="button">More Like This</button><button data-vp="church" type="button">Popular Church Series</button>';
    return '<div class="slide vibe" data-i="' + i + '"><h2>Pick Your Next Vibe</h2><p class="sub">Swipe sideways to browse · tap a series to jump straight in</p><div class="vibe-pills">' + pills + '</div><div class="vibe-row">' + vibeCards(P.kids ? "kids" : "like") + '</div><p class="hint">↑ Swipe up to keep watching Reels</p></div>';
  }
  function openFromCard(b, fromVibe) {
    var sid = b.dataset.sid, row = b.dataset.row;
    var lane = Object.keys(LANE_ROWS).filter(function (l) { return LANE_ROWS[l].indexOf(row) >= 0; });
    if (lane.length) trainLanes(lane.slice(0, 2), fromVibe ? 3 : 1);
    recordTaste({ lanes: lane, row: row, a: b.querySelector(".c") ? b.querySelector(".c").textContent : "" }, 2);
    openSeries(sid, +b.dataset.part || 0, !!P.kids);
  }

  function m_skip(s) { return !!(s && s.musicTab) || !!(PL.ctx && (PL.ctx.live || PL.ctx.music)); }
  /* ---------- Series mode (same player) + peeled Series Lane ---------- */
  /* TA-80: size the gap under #seriesLane to its real height */
  function syncSeriesLaneTop() { var lane = $("#seriesLane"); if (!lane || lane.classList.contains("hidden")) return; var h = Math.ceil(lane.getBoundingClientRect().height); if (h > 0) document.body.style.setProperty("--sl-h", h + "px"); }
  window.addEventListener("resize", function () { requestAnimationFrame(syncSeriesLaneTop); });
  function openSeries(sid, part, kids, startSec) {
    if (!sid) return;
    if (!D.ready && (/^(mt-|dm-|music-|kids-|bs-|cs-)/.test(sid) || !D.series.length)) {
      ensureSecondaryData().then(function () { openSeries(sid, part, kids); });
      return;
    }
    if (/^mt-/.test(sid) && P && P.kids && sid !== "mt-kids-listener") { toast("That playlist isn't in Kid Mode"); return; }
    if (P.kids && !kids) kids = true;
    var comOk = !!(D.communityLocal[sid] && D.communityLocal[sid].audience !== "adult");
    if (isTeen() && !comOk && !D.teenLocal[sid] && !D.teenSeries.some(function (x) { return x.id === sid; })) { toast("That series isn't in the Teen catalog"); return; }
    getSeries(sid, kids).then(function (s) {
      if (!s) { toast("That series isn't available"); return; }
      var wholeEps = seriesPlayableEps(s);
      var items = wholeEps.map(function (e, i) {
        var pi = partItem(s, e, i, kids);
        if (!e.dramaSlice && !e.fullMovie && (e.start != null || e.end != null)) pi.t = wholeEps.length === 1 ? s.title : (e.t || s.title);
        pi.m = wholeEps.length;
        return pi;
      });
      items.forEach(function (x) { x.lanes = lanesOf(x); x.tier = 1; });
      var at = clamp(part || 0, 0, items.length - 1), m = items.length;
      if (startSec && startSec > 0 && items[at]) { items[at].start = startSec | 0; items[at].end = 0; }
      if (items.length) items = items.concat([{ type: "end", id: "end:" + sid, sid: sid, title: s.title, m: m }]);
      openList(items, at, s.title, sid);
      showDonate(s);
      if (!s.musicTab && !/^mt-/.test(sid)) pvCwSave(sid, at, m);   /* TA-70: Continue Watching row */
    });
  }
  /* TA-28: official external charitable donation link (data-driven: series.donate; opens the charity's own site, never in-app billing, no perks) */
  function showDonate(s) {
    var el = $("#slDonate"), d = s && s.donate, ok = !!(d && /^https:\/\//.test(d.url || ""));
    document.body.classList.toggle("series-donate", ok); el.classList.toggle("hidden", !ok);
    if (!ok) { el.innerHTML = ""; return; }
    var host = String(d.url).replace(/^https:\/\/(www\.)?/, "").replace(/\/.*$/, "");
    el.innerHTML = '<a class="sr-donate-btn" href="' + esc(d.url) + '" target="_blank" rel="noopener noreferrer">Donate directly to ' + esc((s.title || "").replace(/^Who Is |\?$/g, "") || d.org) + ' ↗</a>' +
      '<div class="sr-donate-cap">Opens ' + esc(host) + " · Goes straight to " + esc(d.org) + (d.ein ? " (501(c)(3), EIN " + esc(d.ein) + ")" : "") + ". No in-app perks.</div>";
  }
  function openList(items, idx, title, sid, mode) {
    if (!items.length) return;
    if (!PL.ctx) { leaveActive(); PL.feedItems = PL.items; PL.feedIdx = Math.max(0, PL.active); try { history.pushState({ jrm: "series" }, ""); } catch (e) {} }
    var mLoc = sid && ((D.teenLocal[sid] && D.teenLocal[sid].musicTab && D.teenLocal[sid]) || (D.kidLocal[sid] && D.kidLocal[sid].musicTab && D.kidLocal[sid])) || null;
    var fromTab = PL.ctx ? PL.ctx.from : (curTab === "music" ? "music" : null);
    var retTab = PL.ctx ? PL.ctx.ret : curTab;   /* TA-70: remember where the Series was opened from */
    PL.ctx = { sid: sid || null, title: title, music: !!mLoc, kind: mLoc ? mLoc.kind : null, from: fromTab, ret: retTab, live: mode === "live" }; showDonate(null);
    document.body.classList.toggle("music-player", !!mLoc);
    document.body.classList.add("series-mode"); $("#seriesLane").classList.remove("hidden");
    document.body.classList.toggle("live-mode", mode === "live");
    if (mLoc) $("#slTitle").innerHTML = '<span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>' + esc(title);
    else $("#slTitle").textContent = title;
    $("#slClose").classList.toggle("sl-back-series", !!(PL.ctx && PL.ctx.ret === "series" && sid && !mLoc && mode !== "live"));
    var nIt = items.filter(function (x) { return x.type !== "end"; }).length, unit = mLoc ? (mLoc.kind === "concert" || mLoc.kind === "sets" ? "videos" : mLoc.kind === "kids" ? "songs" : "tracks") : "parts";
    var dmHead = sid && !mLoc && dmSeriesOf(sid) ? dmCountLabel(Object.assign({}, dmSeriesOf(sid), { episodes: items.filter(function (x) { return x.type !== "end"; }) })) : "";
    $("#slSub").textContent = mode === "live" ? "Swipe up/down or tap a church" : sid ? (dmHead || nIt + " " + unit) + " · swipe up for next part" : "Swipe up for more";
    $("#slClose").setAttribute("aria-label", mode === "live" ? "Exit Live" : fromTab === "music" ? "Back to Music" : "Back from series");
    /* TA-80 (?b=1220e): the series header now wraps to show the full title - keep #views directly below the lane so the top of the video is never covered */
    requestAnimationFrame(syncSeriesLaneTop);
    $("#slStrip").innerHTML = items.map(function (v, i) { return v.type === "end" ? "" : '<button class="sl-part' + (sid && v.fullMovie && D.dramaLocal[sid] ? " sl-full" : "") + '" type="button" data-p="' + i + '" aria-label="' + esc(mode === "live" ? (v.a || v.t || "Church") : (sid ? (v.fullMovie && dmSeriesOf(sid) ? dmFullWord(sid) : pillWord() + " " + (i + 1)) : (v.a || "Video " + (i + 1)))) + '">' + (mode === "live" ? (v.replay ? "▶ " : "🔴 ") + esc((v.a || v.t || "Church").slice(0, 18)) : sid ? (v.fullMovie && D.dramaLocal[sid] ? "▶ " + esc((D.dramaLocal[sid].fullLabel || "Watch Full Movie").replace("Watch ", "")) : pillWord() + " " + (i + 1)) : esc((v.a || "").slice(0, 12) || "Video " + (i + 1))) + "</button>"; }).join("") + (sid && D.dramaLocal[sid] && !(P && P.kids) && !isTeen() && !items.some(function (x) { return x.fullMovie; }) ? '<button class="sl-part sl-full" type="button" data-full="1">▶ ' + esc((D.dramaLocal[sid].fullLabel || "Watch Full Movie").replace("Watch ", "")) + "</button>" : "");   /* TA-70 */
    setStripFold(false);
    switchTab("reels", true);
    var keepFs = !!PL.fs;
    requestAnimationFrame(function () { render(items, idx, keepFs); });
  }
  function pillWord() { var c = PL.ctx; if (!c || !c.music) return "Part"; return c.kind === "concert" || c.kind === "sets" ? "Video" : c.kind === "kids" ? "Song" : "Track"; }
  function syncLane() {
    var s = $("#slStrip"); s.querySelectorAll(".sl-part").forEach(function (b) { b.classList.toggle("on", +b.dataset.p === PL.active); });
    if (PL.items[PL.active] && PL.items[PL.active].type === "end") { var lp = s.querySelector('.sl-part[data-p="' + (PL.active - 1) + '"]'); if (lp) lp.classList.add("on"); }
    if (PL.ctx && PL.ctx.sid && !PL.ctx.live && !PL.ctx.music && PL.items[PL.active] && PL.items[PL.active].type !== "end") pvCwSave(PL.ctx.sid, PL.active, PL.items.filter(function (x) { return x.type !== "end"; }).length);   /* TA-70 */
    var on = s.querySelector(".sl-part.on"); if (on) s.scrollTo({ left: on.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2, behavior: "smooth" });
  }
  /* TA-49: always-visible ◀ / ▶ steppers in the player lane (Series, Music, lists and Live) — outside the YouTube player, never covering it */
  $("#slPrev").addEventListener("click", function () { if (PL.ctx && !PL.ctx.party) stepInPlayer(-1); });
  $("#slNext").addEventListener("click", function () { if (PL.ctx && !PL.ctx.party) stepInPlayer(1); });
  $("#slStrip").addEventListener("click", function (e) { var b = e.target.closest(".sl-part"); if (!b) return; if (b.dataset.full) { var dmx = PL.ctx && PL.ctx.sid && D.dramaLocal[PL.ctx.sid]; if (dmx) goTo(dmx.episodes.length - 1); return; } goTo(+b.dataset.p); });
  /* TA-37: nearest standalone Reel at or after (then before) index i; skips Series clips and vibe shelves */
  function reelIdx(items, i) {
    var ok = function (k) { var x = items[k]; return !!x && x.type !== "clip" && x.type !== "vibe" && x.type !== "end"; };
    i = clamp(i || 0, 0, Math.max(0, items.length - 1));
    for (var k = i; k < items.length; k++) if (ok(k)) return k;
    for (var j = i - 1; j >= 0; j--) if (ok(j)) return j;
    return 0;
  }
  function cleanSeriesUrl() { try { var u = new URL(location.href); if (u.searchParams.has("series") || u.searchParams.has("part")) { u.searchParams.delete("series"); u.searchParams.delete("part"); history.replaceState(history.state, "", u.pathname + (u.searchParams.toString() ? "?" + u.searchParams.toString() : "") + u.hash); } } catch (e) {} }
  var closeToMusic = false;
  function closeSeries(fromPop) {
    if (!PL.ctx) return; var retSeries = PL.ctx.ret === "series" && !PL.ctx.live; stopPartyPoll(); cleanPartyUrl(); closeToMusic = PL.ctx.from === "music"; leaveActive(); PL.ctx = null;
    document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode"); document.body.classList.remove("wp-mode"); document.body.classList.remove("music-player"); $("#seriesLane").classList.add("hidden");
    showDonate(null);
    /* TA-37: "Back to Reels" always lands on a standalone Reel of the main Reels feed. Before, it restored the saved feed spot, which is
     * often a Series-part clip woven into the feed (or a "Pick Your Next Vibe" shelf), so it looked like it opened another Series. */
    var items = PL.feedItems && PL.feedItems.length ? PL.feedItems : buildFeed(), i = Math.max(0, PL.feedIdx | 0); PL.feedItems = null;
    if (!items.some(function (x) { return x && x.type === "reel"; })) items = buildFeed();
    i = reelIdx(items, i);
    var backTo = closeToMusic ? "music" : (retSeries ? "series" : "reels"); closeToMusic = false;   /* TA-70: Back to Series */
    switchTab(backTo, true);
    requestAnimationFrame(function () { render(items, i); });
    if (!fromPop) { try { history.back(); } catch (e) {} }
    cleanSeriesUrl(); setTimeout(cleanSeriesUrl, 80);   /* history.back() is async: clean again once it lands */
  }
  $("#slClose").addEventListener("click", function () { closeSeries(false); });
  /* TA-31: ▲/▼ collapses only the Part thumbnail strip; the Series keeps playing on the same part */
  function setStripFold(off) { document.body.classList.toggle("series-strip-off", !!off); var f = $("#slFold"); f.textContent = off ? "▼" : "▲"; f.setAttribute("aria-expanded", off ? "false" : "true"); placeHostSoon(); requestAnimationFrame(syncSeriesLaneTop); }
  $("#slFold").addEventListener("click", function (e) { e.stopPropagation(); setStripFold(!document.body.classList.contains("series-strip-off")); });
  window.addEventListener("popstate", function () {
    if (document.body.classList.contains("kids-lock")) { try { history.pushState({ jrkl: 1 }, ""); } catch (e) {} return; }   /* TA-86 item 7: Kids lock blocks leaving the app */
    if (popSkip) { popSkip--; return; }
    if (window.__JRTvMore && window.__JRTvMore.active) { window.__JRTvMore.close(true); return; }
    if (window.JRTV && JRTV.isOpen && JRTV.isOpen()) { JRTV.close(true); return; }   /* Build 1231e: Back from TV closes TV */
    if (readerOpen()) return rdBack(true);
    if (PL.fs) return fsExit(true);
    if (!$("#modal").classList.contains("hidden")) return closeModal();
    if (PL.ctx) return closeSeries(true);
  });


  /* ---------- TA-40 (?v=1218a): Music tab (Workout, Dance Party, Rock, Dance/EDM, Rave & Techno, Concerts, Albums, Hip-Hop, Worship) ---------- */
  var MT = { chip: "all", dia: "all" };
  var LIVEF = { pick: "all" };
  var MT_CHIPS = [["all", "All"], ["workout", "🔥 Workout"], ["party", "🎉 Dance Party"], ["rock", "🎸 Rock & Metal"], ["dance", "⚡ Dance & EDM"], ["rave", "🔊 Rave & Techno"], ["concerts", "🎤 Concerts"], ["albums", "💿 Albums"], ["hiphop", "Hip-Hop"], ["worship", "🙌 Worship"], ["ph", "🌏 World / PH"]];
  function mtCard(pl) {
    var eps = pl.tracks || [], n = eps.length, k = pl.kind || "mix";
    var unit = k === "concert" || k === "sets" ? (n === 1 ? "video" : "videos") : n === 1 ? "track" : "tracks";
    var badge = k === "album" ? "💿 ALBUM" : k === "concert" || k === "sets" ? "🎤 LIVE" : k === "party" ? "🎉 PARTY" : "▶ MIX";
    return '<button class="mt-card" type="button" data-mt="' + esc(pl.id) + '"><div class="mt-th">' + thumbImgHTML(eps[0], "mt-img", false) + '<span class="mt-badge">' + badge + '</span><span class="mt-play">▶</span><b>' + n + " " + unit + '</b></div><div class="t">' + esc(pl.title) + '</div><div class="c">' + esc(pl.sub || "") + "</div></button>";
  }
  function renderMusicHome() {
    var el = $("#musicHome"); if (!el) return;
    if (!D.ready) { el.innerHTML = '<div class="empty">Loading music…</div>'; ensureSecondaryData().then(function () { if (curTab === "music") renderMusicHome(); }); return; }
    if (P && P.kids) {   /* Kid Mode: only verified official kids worship songs */
      var ks = D.kidLocal["mt-kids-listener"];
      var songs = ks ? ks.episodes : [];
      el.innerHTML = '<div class="mt-head"><h2>🎵 Kids Music</h2><p>Happy songs about Jesus for kids</p></div>' +
        (ks ? '<div class="shelf"><h4>🐑 Listener Kids Worship Songs</h4><div class="shelf-row"><button class="mt-card" type="button" data-mt="mt-kids-listener"><div class="mt-th">' + thumbImgHTML(songs[0].v, "mt-img", false) + '<span class="mt-play">▶</span><b>' + songs.length + ' songs</b></div><div class="t">Listener Kids Worship Songs</div><div class="c">Listener Kids · play all songs</div></button></div></div>' : "") +
        '<div class="mt-songs">' + songs.map(function (e, i) { return '<button class="mt-song" type="button" data-mt="mt-kids-listener" data-part="' + i + '">' + thumbImgHTML(e.v, "mt-simg", false) + "<span>" + esc(e.t) + "</span></button>"; }).join("") + "</div>";
      return;
    }
    var MS = D.mt;
    if (!MS) { el.innerHTML = '<div class="empty">Music is loading… pull down to refresh.</div>'; return; }
    var chip = MT.chip;
    var pls = MS.playlists.filter(function (pl) { return D.teenLocal[pl.id]; });
    if (!isTeen()) { renderMusicPrime(el, MS, pls.filter(mtEnPl)); return; }   /* TA-73: Prime-style Adult Music */
    var html = '<div class="mt-head"><h2><span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>Christian Music</h2><p>Real official artists · workout, dance party, rock, EDM, concerts & albums</p></div>' +
      '<div class="mt-chips" role="tablist">' + MT_CHIPS.map(function (c) { return '<button type="button" class="mt-chip' + (c[0] === chip ? " on" : "") + '" data-chip="' + c[0] + '" role="tab">' + c[1] + "</button>"; }).join("") + "</div>";
    var shown = 0;
    var diaSongs = function (plId, list, badge) {
      return (list || []).map(function (e, i) { return '<button class="mt-card" type="button" data-mt="' + plId + '" data-part="' + i + '"><div class="mt-th">' + thumbImgHTML(e.v, "mt-img", false) + '<span class="mt-badge">' + badge + '</span><span class="mt-play">▶</span></div><div class="t">' + esc(e.t) + '</div><div class="c">' + esc(e.a || "") + '</div></button>'; }).join("");
    };
    if (chip === "ph") {   /* TA-71: Philippines dialect hub, opt-in only (Adult & Teen Music). Default Music stays English. */
      var dm = D.dialectMusic || { bisaya: [], ilocano: [], kapampangan: [] };
      var twp = D.teenLocal["mt-tagalog-worship"];
      var dia = MT.dia || "all";
      html += '<div class="mt-ph-head"><b>🇵🇭 Philippines Worship</b><span>Official artists · Filipino, Bisaya, Ilocano &amp; Kapampangan</span></div>' + pvDiaBar(dia, "mtdia").replace("pv-dia-bar", "pv-dia-bar mt-dia-bar");
      var shelf = function (key, title, body) { return body ? '<div class="shelf mt-shelf" data-shelf="' + key + '"><h4>' + title + '</h4><div class="shelf-row">' + body + "</div></div>" : ""; };
      var byArtist = function (list, plId) {
        var order = [], groups = {};
        list.forEach(function (e, i) { var a = e.a || "Artist"; if (!groups[a]) { groups[a] = []; order.push(a); } groups[a].push([e, i]); });
        return order.map(function (a) { return '<div class="shelf mt-shelf" data-shelf="bisaya-artist"><h4>' + esc(a) + ' <small class="mt-dia-tag">Bisaya</small></h4><div class="shelf-row">' + groups[a].map(function (p) { return '<button class="mt-card" type="button" data-mt="' + plId + '" data-part="' + p[1] + '"><div class="mt-th">' + thumbImgHTML(p[0].v, "mt-img", false) + '<span class="mt-badge">🙌 FULL SONG</span><span class="mt-play">▶</span></div><div class="t">' + esc(p[0].t) + '</div><div class="c">' + esc(a) + '</div></button>'; }).join("") + "</div></div>"; }).join("");
      };
      var any = 0;
      if ((dia === "all" || dia === "tagalog") && twp && twp.episodes.length) { html += shelf("tagalog-worship", "🇵🇭 Filipino Worship", diaSongs("mt-tagalog-worship", twp.episodes, "🙌 FILIPINO")); any++; }
      if (dia === "all" && dm.bisaya.length) { html += shelf("bisaya-worship", "🇵🇭 Bisaya Worship <small class=\"mt-dia-tag\">" + dm.bisaya.length + " songs</small>", diaSongs("mt-bisaya-worship", dm.bisaya, "🙌 BISAYA")); any++; }
      if (dia === "bisaya" && dm.bisaya.length) { html += byArtist(dm.bisaya, "mt-bisaya-worship"); any++; }
      if ((dia === "all" || dia === "ilocano") && dm.ilocano.length) { html += shelf("ilocano-worship", "🇵🇭 Ilocano Worship <small class=\"mt-dia-tag\">ANCLA Gospel Music Singers</small>", diaSongs("mt-ilocano-worship", dm.ilocano, "🙌 ILOCANO")); any++; }
      if ((dia === "all" || dia === "more") && dm.kapampangan.length) { html += shelf("kapampangan-hymns", "🇵🇭 Kapampangan Hymns <small class=\"mt-dia-tag\">MayapAAnak</small>", diaSongs("mt-kapampangan-hymns", dm.kapampangan, "🙌 KAPAMPANGAN")); any++; }
      if (!any) html += '<div class="empty">Nothing here yet.</div>';
      html += '<p class="mt-foot">Every track is from a real official artist, band or label channel.</p>';
      el.innerHTML = html;
      return;
    }
    MS.shelves.forEach(function (sh) {
      var list = pls.filter(function (pl) { return pl.shelf === sh[0] && (chip === "all" || pl.shelf === chip || (pl.chips || []).indexOf(chip) >= 0); });
      if (chip !== "all") list = list.filter(function (pl) { return pl.shelf === chip; }).concat(list.filter(function (pl) { return pl.shelf !== chip; }));
      if (!list.length) return; shown += list.length;
      html += '<div class="shelf mt-shelf" data-shelf="' + sh[0] + '"><h4>' + esc(sh[1]) + '</h4><div class="shelf-row">' + list.map(mtCard).join("") + "</div></div>";
    });
    if (!shown) html += '<div class="empty">Nothing here yet.</div>';
    html += '<p class="mt-foot">Every track is from a real official artist, VEVO, label or Topic channel.</p>';
    el.innerHTML = html;
    var on = el.querySelector(".mt-chip.on"); if (on && chip !== "all") on.scrollIntoView({ inline: "center", block: "nearest" });
  }
  document.addEventListener("click", function (e) {
    if (HS.swiped && Date.now() - HS.swiped < 450 && e.target.closest && e.target.closest("#musicHome")) { HS.swiped = 0; e.preventDefault(); e.stopPropagation(); return; }
    var dpb = e.target.closest("#musicHome [data-mtdia]");
    if (dpb) { MT.dia = dpb.dataset.mtdia || "all"; renderMusicHome(); return; }
    var mc = e.target.closest("#musicHome [data-mchip]");
    if (mc) { MT.chip = mc.dataset.mchip || "all"; renderMusicHome(); $("#musicHome").scrollTop = 0; return; }
    var mn = e.target.closest("#musicHome [data-mtnav]");
    if (mn) { var hs = $("#mtHero"); mtHeroShow(mtHeroAt + (+mn.dataset.mtnav || 1)); return; }
    var md = e.target.closest("#musicHome [data-mtdot]");
    if (md) { mtHeroShow(+md.dataset.mtdot || 0); return; }
    var c = e.target.closest("#musicHome .mt-chip");
    if (c) { MT.chip = c.dataset.chip; renderMusicHome(); $("#musicHome").scrollTop = 0; return; }
    var b = e.target.closest("#musicHome [data-mt]");
    if (b) { if (/^mt-/.test(b.dataset.mt || "") && !/^mt-(kids|tagalog|bisaya|ilocano|kapampangan)/.test(b.dataset.mt)) mtRemember(b.dataset.mt); recordTaste({ lanes: ["worship"], a: b.querySelector(".t") ? b.querySelector(".t").textContent : "worship" }, 2); openSeries(b.dataset.mt, +b.dataset.part || 0, !!(P && P.kids)); }
  });


  /* ---------- TA-73 (?v=1219a): Prime-style Music tab (Adult) ---------- */
  var MT_PRIME = [["all", "All"], ["worship", "Worship"], ["workout", "Workout & EDM"], ["rock", "Rock & Hard Rock"], ["concerts", "Concerts & Live"], ["albums", "Albums"], ["ph", "🌏 World"]];
  var MT_WORK = { workout: 1, party: 1, dance: 1, rave: 1, hiphop: 1 };
  function mtEnPl(pl) { return !!pl && !/tagalog|bisaya|ilocano|kapampangan|dialect/i.test(pl.id) && !PV_NONEN_RE.test((pl.title || "") + " " + (pl.sub || "")) && !langNonEnText({ title: pl.title, channel: pl.sub }); }   /* TA-86: Spanish etc. off default Music */
  function mtKey() { return "jr_music_played_" + ((P && P.id) || "x"); }
  function mtRemember(id) { try { var a = LS.get(mtKey(), []); if (!Array.isArray(a)) a = []; a = [id].concat(a.filter(function (x) { return x !== id; })).slice(0, 12); LS.set(mtKey(), a); } catch (e) {} }
  function mtPlayed() { var a = []; try { a = LS.get(mtKey(), []); } catch (e) {} return Array.isArray(a) ? a : []; }
  function mtPvCard(pl, badge) {
    var eps = pl.tracks || [], k = pl.kind || "mix", n = eps.length;
    var b = badge || (k === "album" ? "💿 ALBUM" : k === "concert" || k === "sets" ? "🎤 LIVE" : n + (n === 1 ? " TRACK" : " TRACKS"));
    return '<button class="mt-card pv-card mt-pv" type="button" data-mt="' + esc(pl.id) + '"><div class="th mt-th">' + thumbImgHTML(eps[0], "th-img", false) + '<b class="mt-pvb">' + esc(b) + '</b><span class="pv-play" aria-hidden="true">▶</span></div><div class="t">' + esc(pl.title) + '</div><div class="c">' + esc(pl.sub || "") + "</div></button>";
  }
  function mtPvRow(title, list, see, key, badge, sub) {
    if (!list.length) return "";
    return '<section class="shelf pv-shelf" data-shelf="' + esc(key) + '"><div class="pv-rh"><div class="mt-rh-t"><h4>' + title + "</h4>" + (sub ? '<span class="mt-rh-s">' + esc(sub) + "</span>" : "") + "</div>" +
      (see ? '<button class="pv-see" type="button" data-mchip="' + esc(see) + '">See all <span aria-hidden="true">›</span></button>' : "") +
      '</div><div class="shelf-row pv-row">' + list.map(function (pl) { return mtPvCard(pl, badge); }).join("") + "</div></section>";
  }
  function mtMood() {
    var d = new Date().getDay();
    if (d === 0) return { label: "☀️ Sunday Worship Mix", sub: "Worship favorites & live worship sessions", pick: function (pl) { return pl.shelf === "worship" || (pl.chips || []).indexOf("worship") >= 0; } };
    if (d === 5 || d === 6) return { label: "🎉 Weekend Praise Party", sub: "Dance party & feel-good favorites for the weekend", pick: function (pl) { return pl.shelf === "party" || pl.shelf === "dance"; } };
    if (d === 1) return { label: "🔥 Monday Motivation", sub: "High-energy workout & rock mixes to start the week", pick: function (pl) { return pl.shelf === "workout" || pl.shelf === "rock"; } };
    if (d === 3) return { label: "🎸 Midweek Rock Recharge", sub: "Christian rock & hard rock anthems", pick: function (pl) { return pl.shelf === "rock" || (pl.chips || []).indexOf("rock") >= 0; } };
    return { label: "⚡ Weekday Energy Mix", sub: "Workout, EDM & dance to power your day", pick: function (pl) { return !!MT_WORK[pl.shelf]; } };
  }
  function mtHeroHTML(hero) {
    if (!hero.length) return "";
    return '<div class="pv-hero mt-hero" id="mtHero" aria-roledescription="carousel">' + hero.map(function (h, i) {
      var pl = h.pl, eps = pl.tracks || [];
      return '<div class="pv-slide mt-slide' + (i === 0 ? " on" : "") + '" data-mt="' + esc(pl.id) + '" data-hi="' + i + '" role="button" tabindex="0" aria-label="' + esc(pl.title) + '">' +
        thumbImgHTML(eps[0], "pv-hero-img", i === 0) +
        '<div class="pv-hero-ov"><span class="pv-tag">' + esc(h.tag) + "</span><h3>" + esc(pl.title) + '</h3><p class="pv-meta">' + esc((pl.sub || "Official artist") + " · " + eps.length + " tracks") + "</p>" +
        '<span class="pv-cta">▶ Play Now</span></div></div>';
    }).join("") +
      (hero.length > 1 ? '<button class="pv-hn pv-prev" type="button" data-mtnav="-1" aria-label="Previous featured">‹</button><button class="pv-hn pv-next" type="button" data-mtnav="1" aria-label="Next featured">›</button>' +
      '<div class="pv-dots">' + hero.map(function (h, i) { return '<button type="button" class="pv-dot' + (i === 0 ? " on" : "") + '" data-mtdot="' + i + '" aria-label="Featured ' + (i + 1) + '"></button>'; }).join("") + "</div>" : "") + "</div>";
  }
  var mtHeroTimer = 0, mtHeroAt = 0;
  function mtHeroShow(i) {
    var h = $("#mtHero"); if (!h) return;
    var s = h.querySelectorAll(".mt-slide"), d = h.querySelectorAll(".pv-dot"); if (!s.length) return;
    mtHeroAt = ((i % s.length) + s.length) % s.length;
    [].forEach.call(s, function (x, k) { x.classList.toggle("on", k === mtHeroAt); });
    [].forEach.call(d, function (x, k) { x.classList.toggle("on", k === mtHeroAt); });
  }
  function mtHeroAuto() {
    clearInterval(mtHeroTimer);
    mtHeroTimer = setInterval(function () { if (curTab !== "music" || document.hidden || !$("#mtHero")) return; mtHeroShow(mtHeroAt + 1); }, 7000);
  }
  function renderMusicPrime(el, MS, pls) {
    var chip = MT.chip;
    if (!MT_PRIME.some(function (p) { return p[0] === chip; }) && chip !== "ph") { chip = "all"; MT.chip = "all"; }
    var bar = '<nav class="pv-bar mt-bar" aria-label="Music categories">' + MT_PRIME.map(function (c) { return '<button type="button" class="pv-pill mt-chip' + (c[0] === chip ? " on" : "") + '" data-chip="' + c[0] + '" aria-pressed="' + (c[0] === chip) + '">' + c[1] + "</button>"; }).join("") + "</nav>";
    var html = bar, body = "";
    if (chip === "ph") {   /* unchanged TA-71 Philippines dialect hub, opt-in only */
      var dm = D.dialectMusic || { bisaya: [], ilocano: [], kapampangan: [] };
      var twp = D.teenLocal["mt-tagalog-worship"];
      var dia = MT.dia || "all";
      var diaSongs = function (plId, list, badge) {
        return (list || []).map(function (e, i) { return '<button class="mt-card" type="button" data-mt="' + plId + '" data-part="' + i + '"><div class="mt-th">' + thumbImgHTML(e.v, "mt-img", false) + '<span class="mt-badge">' + badge + '</span><span class="mt-play">▶</span></div><div class="t">' + esc(e.t) + '</div><div class="c">' + esc(e.a || "") + '</div></button>'; }).join("");
      };
      body += '<div class="mt-ph-head"><b>🇵🇭 Philippines Worship</b><span>Official artists · Filipino, Bisaya, Ilocano &amp; Kapampangan</span></div>' + pvDiaBar(dia, "mtdia").replace("pv-dia-bar", "pv-dia-bar mt-dia-bar");
      var shelf = function (key, title, b) { return b ? '<div class="shelf mt-shelf" data-shelf="' + key + '"><h4>' + title + '</h4><div class="shelf-row">' + b + "</div></div>" : ""; };
      var byArtist = function (list, plId) {
        var order = [], groups = {};
        list.forEach(function (e, i) { var a = e.a || "Artist"; if (!groups[a]) { groups[a] = []; order.push(a); } groups[a].push([e, i]); });
        return order.map(function (a) { return '<div class="shelf mt-shelf" data-shelf="bisaya-artist"><h4>' + esc(a) + ' <small class="mt-dia-tag">Bisaya</small></h4><div class="shelf-row">' + groups[a].map(function (p) { return '<button class="mt-card" type="button" data-mt="' + plId + '" data-part="' + p[1] + '"><div class="mt-th">' + thumbImgHTML(p[0].v, "mt-img", false) + '<span class="mt-badge">🙌 FULL SONG</span><span class="mt-play">▶</span></div><div class="t">' + esc(p[0].t) + '</div><div class="c">' + esc(a) + '</div></button>'; }).join("") + "</div></div>"; }).join("");
      };
      var any = 0;
      if ((dia === "all" || dia === "tagalog") && twp && twp.episodes.length) { body += shelf("tagalog-worship", "🇵🇭 Filipino Worship", diaSongs("mt-tagalog-worship", twp.episodes, "🙌 FILIPINO")); any++; }
      if (dia === "all" && dm.bisaya.length) { body += shelf("bisaya-worship", "🇵🇭 Bisaya Worship <small class=\"mt-dia-tag\">" + dm.bisaya.length + " songs</small>", diaSongs("mt-bisaya-worship", dm.bisaya, "🙌 BISAYA")); any++; }
      if (dia === "bisaya" && dm.bisaya.length) { body += byArtist(dm.bisaya, "mt-bisaya-worship"); any++; }
      if ((dia === "all" || dia === "ilocano") && dm.ilocano.length) { body += shelf("ilocano-worship", "🇵🇭 Ilocano Worship <small class=\"mt-dia-tag\">ANCLA Gospel Music Singers</small>", diaSongs("mt-ilocano-worship", dm.ilocano, "🙌 ILOCANO")); any++; }
      if ((dia === "all" || dia === "more") && dm.kapampangan.length) { body += shelf("kapampangan-hymns", "🇵🇭 Kapampangan Hymns <small class=\"mt-dia-tag\">MayapAAnak</small>", diaSongs("mt-kapampangan-hymns", dm.kapampangan, "🙌 KAPAMPANGAN")); any++; }
      if (!any) body += '<div class="empty">Nothing here yet.</div>';
    } else if (chip === "all") {
      var mood = mtMood(), wk = "w" + fzWeek();
      var seen = {};
      var take = function (list, n) { var out = []; list.forEach(function (pl) { if (out.length < n && !seen[pl.id]) { seen[pl.id] = 1; out.push(pl); } }); return out; };
      var rot = function (list, seed) { return list.slice().sort(function (a, b) { return fzHash(seed + "|" + a.id) - fzHash(seed + "|" + b.id); }); };
      var byShelf = function (names) { return pls.filter(function (pl) { return names.indexOf(pl.shelf) >= 0; }); };
      var heroPool = rot(pls.filter(function (pl) { return mood.pick(pl) || pl.shelf === "worship"; }), "mhero|" + wk + "|" + new Date().getDay());
      var hero = take(heroPool, 4).map(function (pl, i) { return { pl: pl, tag: i === 0 ? mood.label : "♫ Featured · Real Official Artists" }; });
      /* TA-76 (?b=1220c): Music slider expanded to up to 10 distinct official-artist playlists: worship/mood, live concerts & sessions, rock, EDM/dance, albums, hip-hop */
      [["worship", "🙌 Worship"], ["concerts", "🎤 Live Concerts & Sessions"], ["rock", "🎸 Christian Rock"], ["dance", "⚡ Dance / EDM"], ["albums", "💿 Full Albums"], ["party", "🎉 Praise Party"], ["hiphop", "🎧 Christian Hip-Hop"], ["rave", "⚡ Christian EDM"], ["workout", "🔥 Workout"]].forEach(function (sh) {
        var cand = rot(pls.filter(function (pl) { return pl.shelf === sh[0] || (pl.chips || []).indexOf(sh[0]) >= 0; }), "mhero76|" + sh[0] + "|" + wk + "|" + new Date().getDay());
        for (var ci = 0; ci < cand.length && hero.length < 10; ci++) { if (!seen[cand[ci].id]) { seen[cand[ci].id] = 1; hero.push({ pl: cand[ci], tag: sh[1] + " · Real Official Artists" }); break; } }
      });
      rot(pls, "mhero76|rest|" + wk).forEach(function (pl) { if (hero.length < 10 && !seen[pl.id]) { seen[pl.id] = 1; hero.push({ pl: pl, tag: "♫ Featured · Real Official Artists" }); } });
      hero.forEach(function (h, i) { h.tag = i === 0 ? mood.label : "♫ Featured · Real Official Artists"; });
      var moodItems = take(rot(pls.filter(mood.pick), "mood|" + wk + "|" + new Date().getDay()), 8);
      var fresh = take(rot(pls, "mnew|" + wk), 8);
      var played = mtPlayed().map(function (id) { return pls.filter(function (pl) { return pl.id === id; })[0]; }).filter(Boolean);
      var because = [];
      if (played.length) {
        var last = played[0], rel = pls.filter(function (pl) { return pl.shelf === last.shelf || (pl.chips || []).some(function (c) { return (last.chips || []).indexOf(c) >= 0; }); });
        because = take(played.slice(1).concat(rot(rel, "mbec|" + last.id)), 8);
      }
      var workout = take(byShelf(["workout", "party", "dance", "rave", "hiphop"]), 12);
      var rock = take(pls.filter(function (pl) { return pl.shelf === "rock" || (pl.shelf === "albums" && (pl.chips || []).indexOf("rock") >= 0) || (pl.shelf === "concerts" && (pl.chips || []).indexOf("rock") >= 0); }), 10);
      var concerts = take(byShelf(["concerts"]).concat(pls.filter(function (pl) { return pl.kind === "sets"; })), 8);
      var albums = take(byShelf(["albums", "worship"]), 12);
      var rest = take(pls, 40);
      body = '<div class="fz-mood mt-mood" data-mood="music"><span class="fz-mood-k">♫ Christian Music</span><span class="fz-mood-s">Real official artists, bands &amp; labels · ad-free</span></div>' +
        mtHeroHTML(hero) +
        mtPvRow(mood.label, moodItems, "", "mood-mix", "", mood.sub) +
        mtPvRow("✨ New This Week", fresh, "", "new-week", "NEW") +
        (because.length >= 3 ? mtPvRow("Because You Listened · " + esc(played[0].title), because, "", "because-listened") : "") +
        mtPvRow("🔥 Workout &amp; Dance / EDM", workout, "workout", "workout") +
        mtPvRow("🎸 Christian Rock &amp; Hard Rock", rock, "rock", "rock") +
        mtPvRow("🎤 Live Concerts &amp; Sessions", concerts, "concerts", "concerts") +
        mtPvRow("💿 Full Albums &amp; Worship", albums, "albums", "albums") +
        mtPvRow("More Music", rest, "", "more");
    } else {
      var match = function (pl) {
        var ch = pl.chips || [];
        if (chip === "workout") return !!MT_WORK[pl.shelf] || ch.indexOf("workout") >= 0 || ch.indexOf("dance") >= 0;
        if (chip === "rock") return pl.shelf === "rock" || ch.indexOf("rock") >= 0;
        if (chip === "worship") return pl.shelf === "worship" || ch.indexOf("worship") >= 0;
        return pl.shelf === chip || ch.indexOf(chip) >= 0;
      };
      var list = pls.filter(match), label = (MT_PRIME.filter(function (p) { return p[0] === chip; })[0] || ["", "Music"])[1];
      body = list.length ? '<section class="shelf pv-shelf pv-gridsec" data-shelf="' + esc(chip) + '"><div class="pv-rh"><h4>' + esc(label) + '</h4><span class="pv-count">' + list.length + '</span></div><div class="pv-grid mt-grid">' + list.map(function (pl) { return mtPvCard(pl); }).join("") + "</div></section>" : '<div class="empty">Nothing here yet.</div>';
    }
    html += '<div class="pv-body">' + body + '<p class="mt-foot">Every track is from a real official artist, VEVO, label or Topic channel.</p></div>';
    el.classList.add("pv-on", "mt-prime");
    if (html !== el.__jrHtml) { el.__jrHtml = html; el.innerHTML = html; }
    mtHeroAt = 0; mtHeroAuto();
    var on = el.querySelector(".mt-chip.on"); if (on && chip !== "all") try { on.parentElement.scrollTo({ left: Math.max(0, on.offsetLeft - (on.parentElement.clientWidth - on.offsetWidth) / 2) }); } catch (e) {}
  }


  /* ---------- TA-73 (?v=1219a): Reels Prime styling, Dramas pill, Browse sheet, freshness & taste tuning ---------- */
  var REEL_NONEN_RE = /\b(asia|tagalog|filipino|pinoy|pilipinas|bisaya|cebuano|ilocano|kapampangan|waray|hiligaynon|ilonggo|bicolano|dios|panginoon|salamat|opo)\b/i;
  function reelIsNonEn(v) { return !!(v && (v.lang || v.dialect || v.ph || REEL_NONEN_RE.test((v.t || "") + " " + (v.a || "") + " " + (v.series || "")))); }
  /* TA-76 (?b=1220c): also catch non-Latin scripts, common Tagalog words and other-language kids songs in default English Reels */
  var REEL_NONLATIN_RE = /[\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u0900-\u0DFF\u0E00-\u0EFF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
  var REEL_NONEN2_RE = /\b(kapag|mga|diyos|natin|kilalanin|bibliya|isaias|kumapit|bumangon|nanghihina)\b|louange|\btelugu\b|\bkutti\b/i;
  function reelNonEnDeep(v) { if (!v) return false; if (tlOptIn() && isTlItem(v)) return false; if (langNonEnText(v)) return true; if (reelIsNonEn(v)) return true; var tx = (v.t || "") + " " + (v.a || "") + " " + (v.series || ""); return REEL_NONLATIN_RE.test(tx) || REEL_NONEN2_RE.test(tx); }
  function reelIsDrama(v) { return !!(v && (v.dramaSlice || /^dm:/.test(v.id || "") || /^dm-/.test(v.sid || ""))); }
  function reelDayBoost(v) {
    var d = new Date().getDay(), tx = ((v.t || "") + " " + (v.a || "") + " " + (v.series || "") + " " + (v.lanes || []).join(" ")).toLowerCase();
    if (d === 0) return /worship|praise|church|sermon|hymn/.test(tx) ? 3 : 0;
    if (d === 5 || d === 6) return reelIsDrama(v) || /movie|film|drama/.test(tx) ? 3 : 0;
    if (d === 3) return /bible|jesus|gospel|parable/.test(tx) ? 2 : 0;
    return /testimon|story|stories/.test(tx) ? 1.5 : 0;
  }
  /* TA-86 items 5 + 10: viewer-response score for a clip (finish, share, helped, minus skips); 0 when unknown */
  function respOf(v) {
    var rs = D.intelBoosts && D.intelBoosts.resp; if (!rs || !v) return 0;
    var x = rs[v.id]; if (x == null) x = rs[v.v]; if (x == null && v.cid) x = rs[v.cid];
    return x == null ? 0 : x;
  }
  function reelTune(list) {
    if (!list || !list.length || (P && P.kids)) return list;
    var day = new Date().getDay();
    return list.map(function (v, i) { var am = (S.am && S.am[v.id]) || 0; return { v: v, i: i, k: reelDayBoost(v) * 0.4 + respOf(v) * 1.6 + Math.min(4, am * 1.5)   /* TA-86 5+10: response first, day/topic only a light hint */ + tasteScoreOf(v) * 0.5 + ((fzHash("d" + day + "|" + (v.id || v.v)) % 100) / 100) }; })
      .sort(function (a, b) { return (b.k - a.k) || (a.i - b.i); }).map(function (x) { return x.v; });
  }
  function reelTuneFeed(out) {
    if (!out || (P && P.kids)) return out;
    /* keep the 5-slot mix (series / music / other) but order each kind by day mood + Amen taste, fresh-first stays from prioritizeUnseen */
    var idx = { s: [], m: [], o: [] }, kinds = [];
    out.forEach(function (v) { if (!v || v.type === "vibe") { kinds.push(null); return; } var k = reelIsDrama(v) || v.sid ? "s" : v.music ? "m" : "o"; kinds.push(k); idx[k].push(v); });
    var seen = getSeenReels();
    ["s", "m", "o"].forEach(function (k) {
      var un = idx[k].filter(function (v) { return !isReelSeen(v, seen); }), sn = idx[k].filter(function (v) { return isReelSeen(v, seen); });
      idx[k] = reelTune(un).concat(sn);
    });
    var pos = { s: 0, m: 0, o: 0 };
    return out.map(function (v, i) { var k = kinds[i]; return k ? idx[k][pos[k]++] : v; });
  }
  function rbShelf(title, items, key) {
    if (!items.length) return "";
    return '<section class="shelf pv-shelf" data-shelf="' + key + '"><div class="pv-rh"><h4>' + title + '</h4><span class="pv-count">' + items.length + '</span></div><div class="shelf-row pv-row">' + items.map(function (v) {
      return '<button class="pv-card rb-card" type="button" data-rbv="' + esc(v.id || v.v) + '"><div class="th">' + thumbImgHTML(v.v, "th-img", false) + '<span class="pv-play" aria-hidden="true">▶</span></div><div class="t">' + esc(v.t || "") + '</div><div class="c">' + esc(v.a || v.series || "") + "</div></button>";
    }).join("") + "</div></section>";
  }
  var RB = { items: {} };
  function openReelBrowse() {
    var sh = $("#reelBrowse"); if (!sh || !D.ready) return;
    var pool = [], seen = {};
    var add = function (list) { (list || []).forEach(function (v) { var id = v && (v.id || v.v); if (!id || seen[id] || !v.v || DEAD.has(v.v) || blocked(v) || !okForProfile(v) || reelNonEnDeep(v) || (!(P && P.kids) && !isTeen() && pillKidsContent(v) && !pillIsMusic(v))) return; seen[id] = 1; pool.push(v); }); };
    if (P && P.kids) add(D.kidReels);
    else {
      if (!isTeen()) add(D.dramaClips);
      add(D.bibleClips); add(D.communityClips); add(D.clips); add(D.musicShorts); add(isTeen() ? D.teenReels : D.reels);
    }
    RB.items = {}; pool.forEach(function (v) { RB.items[v.id || v.v] = v; });
    var wk = "rb" + fzWeek(), day = new Date().getDay();
    var rot = function (l, seed) { return l.slice().sort(function (a, b) { return fzHash(seed + "|" + (a.id || a.v)) - fzHash(seed + "|" + (b.id || b.v)); }); };
    var used = {}, take = function (l, n) { var o = []; l.forEach(function (v) { var id = v.id || v.v; if (o.length < n && !used[id]) { used[id] = 1; o.push(v); } }); return o; };
    var seenMap = getSeenReels();
    var fresh = take(rot(pool.filter(function (v) { return !isReelSeen(v, seenMap); }), wk + "|new" + day), 10);
    var drama = take(rot(pool.filter(reelIsDrama), wk + "|dr"), 10);
    var worship = take(rot(pool.filter(function (v) { return pillIsMusic(v); }), wk + "|wo"), 10);   /* TA-76: official music only */
    var trend = take(rot(pool.filter(function (v) { return isTeen() ? (pillIsTeaching(v) && !pillIsBible(v)) || pillIsBible(v) : pillIsBible(v); }), wk + "|tb"), 10);   /* TA-76: matches the Bible Stories / Teaching pills */
    sh.innerHTML = '<div class="rb-sheet" role="dialog" aria-modal="true" aria-label="Browse Reels"><div class="rb-top"><b>Browse Reels</b><button type="button" class="rb-x" data-rbx="1" aria-label="Close browse">✕</button></div><div class="rb-body pv-on">' +
      rbShelf("✨ New Drops", fresh, "rb-new") + rbShelf("🎬 Drama Cliffhangers", drama, "rb-drama") + rbShelf("🙌 Worship Drops", worship, "rb-worship") + rbShelf(isTeen() ? "⛪ Teaching & Bible" : "📖 Bible Stories", trend, "rb-trend") +
      '</div></div>';
    sh.classList.remove("hidden");
    document.body.classList.add("rb-open");
  }
  function closeReelBrowse() { var sh = $("#reelBrowse"); if (sh) sh.classList.add("hidden"); document.body.classList.remove("rb-open"); }
  function playReelFromBrowse(id) {
    var v = RB.items[id]; closeReelBrowse(); if (!v) return;
    if (PL.ctx) { PL.ctx = null; PL.feedItems = null; document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode"); $("#seriesLane").classList.add("hidden"); }
    S.lane = "foryou"; save(); renderLanes();
    switchTab("reels", true);
    var base = (PL.feedItems && PL.feedItems.length && !PL.ctx) ? PL.feedItems : buildFeed();
    var feed = base.filter(function (x) { return x && (x.id || x.v) !== (v.id || v.v) && !(v.v && x.v === v.v); });
    PL.feedItems = null;
    render([v].concat(feed), 0);
  }


  /* ================= Build 1231b: Top 10 in <Country>, 🌍 language picker, slim adult Reels lanes ================= */
  var TOP = { country: "", reqCountry: "", items: [], loaded: 0, loading: false };
  var TOP_LANE = "top10";
  function jrCountryName(cc) {
    cc = String(cc || "").toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc) || cc === "XX" || cc === "T1") return "";
    try { var n = new Intl.DisplayNames(["en"], { type: "region" }).of(cc); if (n && n !== cc) return n; } catch (e) {}
    return cc;
  }
  function top10Label() {
    var cc = TOP.country || TOP.reqCountry, name = jrCountryName(cc);
    if (!name) return "Top 10";
    if (window.innerWidth < 700) return "Top 10 · " + cc;   /* slim row: keep 🌍 and More ▾ on screen */
    if (name.length > 12) return "Top 10 · " + cc;
    return "Top 10 in " + (/^(Philippines|United States|United Kingdom|Netherlands)$/.test(name) ? "the " + name : name);
  }
  function top10Adult() { return !(P && P.kids) && !isTeen(); }
  function top10Load(cb) {
    if (TOP.loading) return;
    if (TOP.loaded && Date.now() - TOP.loaded < 600000) { if (cb) cb(); return; }
    TOP.loading = true;
    fetch(API + "top").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      TOP.loading = false;
      if (d && d.ok) { TOP.country = d.country || ""; TOP.reqCountry = d.reqCountry || d.country || ""; TOP.items = Array.isArray(d.items) ? d.items : []; }
      TOP.loaded = Date.now();
      try { renderLanes(); } catch (e) {}
      if (cb) cb();
      try { if (!PL.ctx && S && S.lane === TOP_LANE && curTab === "reels") render(buildFeed(), 0); } catch (e) {}
      try { if (curTab === "series" && seriesTestOn()) renderSeriesHome(); } catch (e) {}
    }).catch(function () { TOP.loading = false; TOP.loaded = Date.now(); });
  }
  function top10FindReel(id) {
    var pool = reelPool(), hit = null;
    for (var i = 0; i < pool.length && !hit; i++) {
      var v = pool[i]; if (!v) continue;
      if (v.id === id || v.v === id) { hit = v; break; }
      try { if (aliasIds(v).indexOf(id) >= 0) hit = v; } catch (e) {}
    }
    return hit;
  }
  function top10English(v) {
    try { if (isTlItem(v)) return false; } catch (e) {}
    try { if (langNonEnText(v)) return false; } catch (e) {}
    try { if (reelIsNonEn(v)) return false; } catch (e) {}
    return true;
  }
  function buildTop10Feed() {
    if (!TOP.loaded) top10Load();
    var out = [], seen = {};
    (TOP.items || []).forEach(function (it) {
      if (out.length >= 10 || !it || !it.id) return;
      var v = top10FindReel(it.id); if (!v || !top10English(v)) return;
      var k = v.v || v.id; if (seen[k]) return; seen[k] = 1;
      out.push(v);
    });
    if (out.length < 10) {   /* never empty: fill with the strongest English Reels */
      var rest = reelPool().filter(function (v) { return v && !seen[v.v || v.id] && top10English(v) && okForProfile(v); });
      rest.forEach(function (v) { try { v._tr = trendScore(v); } catch (e) { v._tr = 0; } });
      rest.sort(function (a, b) { return (b._tr || 0) - (a._tr || 0); });
      rest.forEach(function (v) { if (out.length < 10) { seen[v.v || v.id] = 1; out.push(v); } });
    }
    return out.slice(0, 10).map(function (v, i) { var c = Object.assign({}, v); c.top10Rank = i + 1; return c; });
  }
  function seriesTestOn() { try { return new URLSearchParams(location.search).get("seriestest") === "1"; } catch (e) { return false; } }
  (function () {
    var sp = new URLSearchParams(location.search);
    var dSid = sp.get("sid"), dEp = Number(sp.get("ep") || 0) || 0, dT = Number(sp.get("t") || 0) || 0;
    if (dSid) {
      window.addEventListener("load", function () {
        setTimeout(function () {
          try { if (window.JRTV && window.JRTV.close) window.JRTV.close(); } catch (e) {}
          ensureSecondaryData().then(function () {
            if (seriesTestOn() && window.JRSTV) {
              switchTab("series", true);
              setTimeout(function () {
                var sh = pvFind(dSid);
                if (sh) window.JRSTV.playShow(sh, dEp, false, dT);
                else openSeries(dSid, dEp, false, dT);
              }, 350);
            } else {
              openSeries(dSid, dEp, false, dT);
            }
          });
        }, 300);
      });
    }
  })();
  if (seriesTestOn()) { window.addEventListener("load", function () { setTimeout(function () { try { if (window.JRTV && window.JRTV.close) window.JRTV.close(); } catch (e) {} try { switchTab("series", true); } catch (e) {} }, 250); }); }

  /* ---------- language packs (opt-in only; country only orders the list) ---------- */
  var LANG_PACKS = {
    tl: { label: "Filipino", picker: "Filipino (Tagalog)", native: "Filipino", flag: "🇵🇭" },
    bisaya: { label: "Bisaya", native: "Bisaya / Cebuano", flag: "🇵🇭" },
    ilocano: { label: "Ilocano", native: "Ilocano", flag: "🇵🇭" },
    kapampangan: { label: "Kapampangan", native: "Kapampangan", flag: "🇵🇭" },
    es: { label: "Spanish", native: "Español", flag: "🇪🇸" },
    te: { label: "Telugu", native: "తెలుగు", flag: "🇮🇳" },
    hi: { label: "Hindi", native: "हिन्दी", flag: "🇮🇳" }
  };
  var COUNTRY_PACKS = { PH: ["tl", "bisaya", "ilocano", "kapampangan"], ES: ["es"], MX: ["es"], US: [], AR: ["es"], CO: ["es"], PE: ["es"], CL: ["es"] };
  function langPackItems(code) {
    if (code === "tl") return (D.tlReels || []).map(function (x) { return x; });
    if (code === "es" || code === "te" || code === "hi") return (D[code + "Reels"] || []).map(function (x) { return x; });   /* Build 1231c */
    if (D.dialectMusic && D.dialectMusic[code]) return D.dialectMusic[code].map(function (t) { return { type: "reel", id: code + ":" + t.v, v: t.v, t: t.t || "", a: t.a || "", h: "", theme: "worship", lang: code, dialect: code, music: true }; });
    return [];
  }
  function langPacksAvailable() { return Object.keys(LANG_PACKS).filter(function (c) { return langPackItems(c).length > 0; }); }
  function langPackOrdered() {
    var avail = langPacksAvailable(), cc = String(TOP.reqCountry || TOP.country || "").toUpperCase();
    var local = (COUNTRY_PACKS[cc] || []).filter(function (c) { return avail.indexOf(c) >= 0; });
    return local.concat(avail.filter(function (c) { return local.indexOf(c) < 0; }));
  }
  function langAllowed() { return !(P && P.kids) && !isTeen(); }
  function langCurrent() { try { return langAllowed() ? langPref() : "en"; } catch (e) { return "en"; } }
  function langChoose(code) {
    if (!langAllowed()) return;
    var ok = code === "en" || (LANG_PACKS[code] && langPackItems(code).length);
    setLangPref(ok ? code : "en"); LS.set(langKey() + "_asked", true);
    langSheetClose();
    renderLanes();
    if (!PL.ctx) { switchTab("reels", true); render(buildFeed(), 0); }
    var nm = code === "en" || !ok ? "English" : LANG_PACKS[code].label;
    toast(code === "en" || !ok ? "🌐 English (default) for " + P.name : LANG_PACKS[code].flag + " " + nm + " added to your Reels · tap 🌍 to change");
  }
  function langSheetClose() { var s = $("#jrLangSheet"); if (s) s.remove(); }
  function langSheetOpen() {
    langSheetClose(); moreSheetClose();
    var cur = langCurrent();
    var row = function (code, flag, label, sub) {
      var on = cur === code;
      return '<button type="button" class="jr-sheet-row' + (on ? " on" : "") + '" data-langpick="' + code + '" role="menuitemradio" aria-checked="' + on + '"><span class="jr-sheet-flag" aria-hidden="true">' + flag + '</span><span class="jr-sheet-tx"><b>' + esc(label) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + '</span><span class="jr-sheet-ck" aria-hidden="true">' + (on ? "✓" : "") + "</span></button>";
    };
    var html = '<div class="jr-sheet-card" role="menu" aria-label="Reels language"><div class="jr-sheet-h"><b>🌍 Reels language</b><button type="button" class="jr-sheet-x" data-sheetclose="1" aria-label="Close">✕</button></div>' +
      row("en", "🌐", "English", "Default") +
      langPackOrdered().map(function (c) { var p = LANG_PACKS[c]; return row(c, p.flag, p.picker || p.label, p.picker ? "" : (p.native !== p.label ? p.native : "")); }).join("") +
      '<p class="jr-sheet-note">Your choice is saved on this device only.</p></div>';
    var s = document.createElement("div"); s.id = "jrLangSheet"; s.className = "jr-sheet"; s.innerHTML = html;
    ($("#main") || document.body).appendChild(s);
  }

  /* ---------- More ▾ sheet ---------- */
  function moreSheetClose() { var s = $("#jrMoreSheet"); if (s) s.remove(); }
  function moreLaneList() {
    var out = LANES_ADULT.filter(function (l) { return l[0] !== "foryou"; }).map(function (l) { return { lane: l[0], label: l[1] }; });
    out.splice(1, 0, { gi: true, label: "💛 Get Involved" });
    out.push({ browse: true, label: "▦ Browse" });
    out.push({ tv: "homeschool", label: "🏫 Homeschool" });
    return out;
  }
  function moreSheetOpen() {
    moreSheetClose(); langSheetClose();
    var s = document.createElement("div"); s.id = "jrMoreSheet"; s.className = "jr-sheet";
    s.innerHTML = '<div class="jr-sheet-card" role="menu" aria-label="More Reels lanes"><div class="jr-sheet-h"><b>More</b><button type="button" class="jr-sheet-x" data-sheetclose="1" aria-label="Close">✕</button></div>' +
      moreLaneList().map(function (o) {
        var on = o.lane && S.lane === o.lane;
        return '<button type="button" class="jr-sheet-row' + (on ? " on" : "") + '" role="menuitem"' + (o.gi ? ' data-gi="1"' : o.browse ? ' data-rbbrowse="1"' : o.tv ? ' data-open-tv="' + (o.tv === true ? '1' : o.tv) + '"' : ' data-lane="' + o.lane + '"') + '><span class="jr-sheet-tx"><b>' + esc(o.label) + '</b></span><span class="jr-sheet-ck" aria-hidden="true">' + (on ? "✓" : "") + "</span></button>";
      }).join("") + "</div>";
    ($("#main") || document.body).appendChild(s);
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest("#jrLangSheet") || t.closest("#jrMoreSheet")) {
      if (t.closest("[data-sheetclose]") || t.classList.contains("jr-sheet")) { langSheetClose(); moreSheetClose(); return; }
      var lp = t.closest("[data-langpick]"); if (lp) { langChoose(lp.dataset.langpick); return; }
      var inMore = t.closest("#jrMoreSheet");
      if (inMore) {
        if (t.closest("[data-gi]")) { moreSheetClose(); openGetInvolved("support"); return; }
        if (t.closest("[data-rbbrowse]")) { moreSheetClose(); openReelBrowse(); return; }
        var lb = t.closest("[data-lane]"); if (lb) { moreSheetClose(); jrPickLane(lb.dataset.lane); return; }
      }
      return;
    }
    if (t.closest("[data-langbtn]")) { langSheetOpen(); return; }
    if (t.closest("[data-morelanes]")) { moreSheetOpen(); return; }
    if (t.closest("[data-langen]")) { langChoose("en"); return; }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { langSheetClose(); moreSheetClose(); var md = $("#modal"); if (md && !md.classList.contains("hidden")) closeModal();   /* Build 1231e: Escape closes Share and More popups */ } });
  function jrPickLane(lane) {
    S.lane = lane; if (lane !== "foryou" && lane !== AJ_LANE) trainLanes([lane], 2); if (lane === AJ_LANE) AJ.on = true; save();
    renderLanes(); var b = $('.lane[data-lane="' + lane + '"]'); if (top10Adult()) { var Lf=$("#lanes"); if (Lf.scrollWidth <= Lf.clientWidth + 2) Lf.scrollLeft = 0; } else if (b) try { b.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); } catch (e) {}
    if (PL.ctx) { PL.ctx = null; PL.feedItems = null; document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode"); $("#seriesLane").classList.add("hidden"); }
    switchTab("reels", true); render(buildFeed(), 0);
  }
  function renderLanesSlim() {
    var btn = function (lane, label, cls) { return '<button class="lane' + (cls ? " " + cls : "") + (S.lane === lane ? " on" : "") + '" data-lane="' + lane + '" type="button" role="tab">' + label + "</button>"; };
    var html = btn("foryou", "For You");
    if (ajTabShown()) html += btn(AJ_LANE, "✝ " + ajPillLabel(), "lane-aj");
    html += btn(TOP_LANE, esc(top10Label()), "lane-top10");
    var cur = langCurrent();
    html += '<button class="lane lane-world' + (cur !== "en" ? " on" : "") + '" data-langbtn="1" type="button" aria-haspopup="menu" aria-label="Reels language: ' + esc(cur === "en" ? "English" : LANG_PACKS[cur].label) + '">🌍</button>';
    var moreIds = moreLaneList().filter(function (o) { return o.lane; }).map(function (o) { return o.lane; });
    if (moreIds.indexOf(S.lane) >= 0) {
      var lab = (LANES_ADULT.filter(function (l) { return l[0] === S.lane; })[0] || [S.lane, S.lane])[1];
      html += btn(S.lane, esc(lab), "lane-temp");
    }
    html += '<button class="lane lane-more" data-morelanes="1" type="button" aria-haspopup="menu">More ▾</button>';
    if (cur !== "en") html += '<button class="lane lane-tl on" data-langen="1" type="button" aria-label="' + esc(LANG_PACKS[cur].label) + ' on, tap to switch back to English">' + LANG_PACKS[cur].flag + " " + esc(LANG_PACKS[cur].label) + " · Switch to English</button>";
    $("#lanes").innerHTML = html;
    var Ls = $("#lanes");
    if (Ls) {
      Ls.classList.remove("lanes-tight");
      if (Ls.scrollWidth > Ls.clientWidth + 1) Ls.classList.add("lanes-tight");
      if (Ls.scrollWidth <= Ls.clientWidth + 2) Ls.scrollLeft = 0;
    }
    if (!TOP.loaded) top10Load();
  }
  /* ================= end Build 1231b block ================= */
  /* ---------- lanes bar ---------- */
  function renderLanes() {
    if (!(P && P.kids) && !isTeen()) return renderLanesSlim();   /* Build 1231b: slim adult lanes */
    var L = P.kids ? kidsLanes() : isTeen() ? LANES_TEEN : LANES_ADULT;
    var LL = L.slice();
    if (ajTabShown()) LL.splice(1, 0, [AJ_LANE, "✝ " + ajPillLabel()]);   /* Build 1225a: Accept Jesus tab right after For You (adult English only) */
    var giPill = !(P && (P.kids || isTeen())) ? '<button class="lane lane-gi" data-gi="1" type="button">💛 Get Involved</button>' : "";
    var laneBtns = LL.map(function (l) { return '<button class="lane' + (l[0] === AJ_LANE ? " lane-aj" : "") + (S.lane === l[0] ? " on" : "") + '" data-lane="' + l[0] + '" type="button" role="tab">' + l[1] + "</button>"; });
    if (giPill) laneBtns.splice(Math.min(2, laneBtns.length), 0, giPill);
    $("#lanes").innerHTML = laneBtns.join("") +
      '<button class="lane lane-browse" data-rbbrowse="1" type="button">▦ Browse</button>' +
      (false && !P.kids && langPref() !== "tl" ? '<button class="lane lane-tl" data-tlchip="1" type="button" aria-label="Show Filipino">🇵🇭 Filipino</button>' : (!P.kids && langPref() === "tl" ? '<button class="lane lane-tl on" data-tlchip="1" type="button" aria-label="Filipino on, tap to switch back to English">🇵🇭 Filipino · Switch to English</button>' : ""));   /* TA-86 item 2: opt-in chip, changes only this profile */
  }
  (function () { var lb = $("#lanesBar"); if (!lb) return; var tb = document.createElement("button"); tb.type = "button"; tb.id = "lanesToggle"; tb.className = "lanes-toggle"; tb.setAttribute("aria-label", "Show topics"); tb.textContent = "\u2630 Topics";
    tb.addEventListener("click", function () { document.body.classList.remove("lanes-collapsed"); }); lb.appendChild(tb); })();
  $("#lanes").addEventListener("click", function (e) {
    if (e.target.closest("[data-gi]")) { openGetInvolved("support"); return; }
    if (e.target.closest("[data-rbbrowse]")) { openReelBrowse(); return; }
    if (e.target.closest("[data-tlchip]")) {   /* TA-86 item 2 */
      var on = langPref() !== "tl"; setLangPref(on ? "tl" : "en"); LS.set(langKey() + "_asked", true);
      renderLanes(); if (!PL.ctx) render(buildFeed(), 0);
      toast(on ? "🇵🇭 Filipino on for " + P.name : "🌐 Switched back to English for " + P.name); return;
    }
    var b = e.target.closest(".lane"); if (!b || !b.dataset.lane) return;   /* Build 1231b: 🌍 / More ▾ pills have no lane */
    var lane = b.dataset.lane; S.lane = lane; if (lane !== "foryou" && lane !== AJ_LANE) trainLanes([lane], 2); if (lane === AJ_LANE) AJ.on = true; save();
    renderLanes(); b = $('.lane[data-lane="' + lane + '"]'); if (top10Adult()) { var L0 = $("#lanes"); if (L0.scrollWidth <= L0.clientWidth + 2) L0.scrollLeft = 0; } else if (b) b.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    if (PL.ctx) { PL.ctx = null; PL.feedItems = null; document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode"); $("#seriesLane").classList.add("hidden"); }
    switchTab("reels", true); render(buildFeed(), 0);
  });

  /* ---------- tabs (TA-51: Reels · Series · Live · Music · Profile + top-right 🔍 Search; Kid Mode hides Live) ---------- */
  window.JRStopAllPlayers = function (except) {
    if (except !== "reels") { try { if (PL && PL.yt) { PL.yt.pauseVideo(); PL.yt.mute(); PL.playing = false; } } catch (e) {} }
    if (except !== "tv") { try { if (window.JRTV && window.JRTV.pauseForOverlay) window.JRTV.pauseForOverlay(); } catch (e) {} }
    if (except !== "stv") { try { if (window.JRSTV && window.JRSTV.stop) window.JRSTV.stop(); } catch (e) {} }
  };
  var curTab = "reels", prevTab = "reels";
  function switchTab(t, silent) {
    try {
      var keep = t === "tv" ? "tv" : (t === "series" && /[?&]seriestest=1/.test(location.search) ? "stv" : (t === "profile" ? "none" : "reels"));
      window.JRStopAllPlayers(keep);
    } catch (e) {}
    if (t === "live" && P && P.kids) t = "reels";
    /* Build 1231e: the TV tab shows JesusReels TV as its own tab screen */
    if (t === "tv") {
      if (curTab !== "tv" && curTab !== "live" && window.JRTV && JRTV.setTabBack) JRTV.setTabBack(curTab);
      try { if (window.JRTV) JRTV.open({ tab: true, guide: false, guideHome: false }); } catch (e) {}
    } else if (window.JRTV && JRTV.isOpen && JRTV.isOpen()) {
      try { JRTV.close("tab"); } catch (e) {}
    }
    var wasPip = PL.pip;
    if (t === "reels" && PL.pip) pipEnd(false);
    if (t !== "search") prevTab = t;
    curTab = t;
    if (!silent || t !== "reels") { try { if (["reels", "series", "music", "tv", "profile"].indexOf(t) >= 0) LS.set("jrm_last_tab", t); } catch (eT) {} }   /* Build 1231f: returning users get their last tab */
    document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === t); });
    var sb = $("#searchBtn"); if (sb) sb.classList.toggle("on", t === "search");
    document.querySelectorAll(".view").forEach(function (v) { v.classList.toggle("active", v.id === "v" + t.charAt(0).toUpperCase() + t.slice(1)); });
    document.body.classList.toggle("on-reels", t === "reels");
    document.body.classList.toggle("on-series", t === "series"); document.body.classList.toggle("on-music", t === "music"); document.body.classList.toggle("on-live", t === "live"); if (t !== "reels") closeReelBrowse();   /* TA-70: wider Prime-style Series on desktop */
    $("#seriesLane").classList.toggle("hidden", !(PL.ctx && (PL.ctx.sid || PL.ctx.live) && t === "reels"));
    document.body.classList.toggle("series-mode", !!(PL.ctx && (PL.ctx.sid || PL.ctx.live) && t === "reels"));
    document.body.classList.toggle("live-mode", !!(PL.ctx && PL.ctx.live && t === "reels"));
    document.body.classList.toggle("wp-mode", !!(PL.ctx && PL.ctx.party && t === "reels"));
    if (t !== "reels") { if (!PL.pip) { parkPlayer(false); hideUpNext(); } }
    else if (wasPip) { feedEl.scrollTop = Math.max(0, PL.active) * feedEl.clientHeight; if (PL.playing) host.classList.add("on"); placeHostSoon(); showCtl(); }
    else if (!silent && PL.on < 0 && PL.active >= 0) { feedEl.scrollTop = PL.active * feedEl.clientHeight; mount(PL.active); }
    placeHostSoon();
    if (t === "series") renderSeriesHome();
    if (t === "live") renderLiveHome();
    if (t === "music") renderMusicHome();
    if (t === "search") { if (!D.ready) ensureSecondaryData().then(function () { if (curTab === "search") renderSearchHome(); }); renderSearchHome(); }
    if (t === "profile") renderProfile();
    if (t === "pulse") { renderPulse(); loadPulse(false); }
    var pbx = $("#pulseBtn"); if (pbx) pbx.classList.toggle("on", t === "pulse");
    syncSoundPill();
  }
  var searchBtnEl = $("#searchBtn");
  if (searchBtnEl) searchBtnEl.addEventListener("click", function () {
    if (curTab === "search") switchTab(prevTab && prevTab !== "search" ? prevTab : "reels");
    else switchTab("search");
  });
  var searchBackEl = $("#searchBack");
  if (searchBackEl) searchBackEl.addEventListener("click", function () {
    switchTab(prevTab && prevTab !== "search" ? prevTab : "reels");
  });
  /* TA-45 (?v=1218g): the Reels bottom tab ALWAYS leaves Series / Live Now / Music player / Saved list / Watch Party and restores the full Reels feed */
  function exitModesToReels() {
    var hadSeriesPush = !!(history.state && history.state.jrm === "series");
    stopPartyPoll(); cleanPartyUrl();
    leaveActive(); PL.ctx = null; closeToMusic = false;
    document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode"); document.body.classList.remove("music-player"); document.body.classList.remove("series-strip-off");
    $("#seriesLane").classList.add("hidden");
    showDonate(null);
    feedEl.style.overflowY = ""; feedEl.style.touchAction = "";
    var items = PL.feedItems && PL.feedItems.length > 1 ? PL.feedItems : null, i = Math.max(0, PL.feedIdx | 0);
    PL.feedItems = null;
    if (!items || !items.some(function (x) { return x && x.type === "reel"; })) { items = buildFeed(); i = 0; }
    i = reelIdx(items, i);
    switchTab("reels", true);
    requestAnimationFrame(function () { render(items, i); });
    if (hadSeriesPush) { popSkip++; try { history.back(); } catch (e) {} }
    cleanSeriesUrl(); setTimeout(cleanSeriesUrl, 80);
  }
  $("#tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tab === "reels" && PL.ctx) return exitModesToReels();
    switchTab(b.dataset.tab);
  });

  /* ---------- Series tab (Netflix shelves; every card opens the unified player) ---------- */
  function byIds(ids, list) { var m = {}; list.forEach(function (s) { m[s.id] = s; }); return (ids || []).map(function (id) { return m[id]; }).filter(Boolean); }
  /* ---------- TA-51 (?v=1218k): Dedicated Live Tab (Two-Tier Verified Allowlist + Latest Sunday Services + More Live Churches) ---------- */
  var FAKE_LIVE_UI_RE = /(?:\blive\s+recorded\b|\brecorded\s+(?:service|live|stream|broadcast|sermon)\b|\bpre-?recorded\b|\bre-?broadcast(?:ing)?\b|\b24\s*\/\s*7\b|\b24x7\b|\b24\s*hours?\b|\b24\s*hrs?\b|\bnon-?stop\b|\bloop(?:ed|ing)?\b|\bre-?run\b|\breplay\s+stream\b|\bm-?pesa\b|\blipa\s+na\b|\bpaybill\b|\btill\s+number\b|\bworld\s+evangelism\s+tv\b|\bgcash\b|\bcash\s*app\b)/i;
  function isCleanLiveStream(x) {
    if (!x || !x.id || DEAD.has(x.id)) return false;
    var hay = (x.title || "") + " " + (x.author || "");
    if (FAKE_LIVE_UI_RE.test(hay)) return false;
    return true;
  }
  var liveP = null;
  function fmtServiceDate(iso) {
    if (!iso) return "";
    try {
      var dt = new Date(iso);
      if (isNaN(dt.getTime())) return "";
      return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch (e) { return ""; }
  }
  function loadLiveChurches() {
    if (P && P.kids) return;
    if (D.liveFetchedAt && Date.now() - D.liveFetchedAt < 4 * 60000) return;
    if (liveP) return;
    liveP = getJSON("live-churches").then(function (d) {
      liveP = null;
      var feat = (d && Array.isArray(d.featured) ? d.featured : (d && Array.isArray(d.live) ? d.live : [])).filter(isCleanLiveStream);
      var reps = (d && Array.isArray(d.replays) ? d.replays : []).filter(isCleanLiveStream);
      if (d) D.sharedLiveRaw = [].concat(d.featured || d.live || [], d.moreLive || [], d.replays || []);   /* TA-89 */
      D.liveChurches = feat;
      D.moreLiveChurches = [];
      D.verifiedReplays = reps;
      D.liveFetchedAt = Date.now();
      if (curTab === "live" && !(P && P.kids)) renderLiveHome();
    }).catch(function () { liveP = null; });
  }
  function dialectLiveItems() {
    return (D.dialectLive || []).filter(function (r) { return r && r.id && !DEAD.has(r.id); }).map(function (r) { return { type: "reel", id: "replay:" + r.id, v: r.id, start: 0, end: 0, t: r.title || "Sunday Service", a: r.author || "Church", published: r.published || "", replay: true, ph: true, tier: 1 }; });
  }
  function churchReplayItems(exclude) {
    var ex = {}; (exclude || []).forEach(function (id) { ex[id] = 1; });
    var out = [];
    (D.verifiedReplays || []).forEach(function (r) {
      if (!r || !r.id || ex[r.id] || DEAD.has(r.id)) return;
      ex[r.id] = 1;
      var ds = fmtServiceDate(r.published);
      out.push({ type: "reel", id: "replay:" + r.id, v: r.id, start: 0, end: 0, t: r.title || "Sunday Service", a: r.author || "Church", published: r.published || "", serviceDate: ds, theme: "church worship sermon", live: false, replay: true, liveLabel: "Latest Service" + (ds ? " · " + ds : "") + " · " + (r.author || "Church"), tier: 1 });
    });
    return out;
  }
  function buildLiveItems(startId) {
    var seen = {}, items = [];
    var allLive = (D.liveChurches || []);
    allLive.forEach(function (x) {
      if (!isCleanLiveStream(x) || seen[x.id]) return;
      seen[x.id] = 1;
      items.push({
        type: "reel", id: "live:" + x.id, v: x.id, start: 0, end: 0,
        t: x.title || "Live Church Service", a: x.author || "Church",
        theme: "church worship live", live: true,
        liveLabel: "🔴 LIVE · " + (x.author || "Church") + (x.viewers >= 2 ? " · " + x.viewers + " watching" : ""),
        tier: 1
      });
    });
    var liveN = items.length;
    items = items.concat(churchReplayItems(Object.keys(seen)));
    var at = 0;
    if (startId) { var k = items.findIndex(function (x) { return x.v === startId; }); if (k >= 0) at = k; }
    return { items: items, at: at, liveN: liveN };
  }
  function openLiveFeed(startId, startObj) {
    if (P && P.kids) return;
    var go = function () {
      var b = buildLiveItems(startId);
      if (!b.items.length && startObj && startObj.id) {
        b.items = [{
          type: "reel", id: "live:" + startObj.id, v: startObj.id, start: 0, end: 0,
          t: startObj.title || "Live Church Service", a: startObj.author || "Church",
          theme: "church worship live", live: !startObj.replay, replay: !!startObj.replay,
          liveLabel: (startObj.replay ? "Latest Service · " : "🔴 LIVE · ") + (startObj.author || "Church"),
          tier: 1
        }];
        b.at = 0;
      }
      if (!b.items.length) { toast("No streams ready yet 🙏"); return; }
      openList(b.items, b.at, "Live & Sunday Services", null, "live");
    };
    if (D.liveFetchedAt) return go();
    getJSON("live-churches").then(function (d) {
      D.liveChurches = (d && Array.isArray(d.featured) ? d.featured : (d && Array.isArray(d.live) ? d.live : [])).filter(isCleanLiveStream);
      D.moreLiveChurches = [];
      D.verifiedReplays = (d && Array.isArray(d.replays) ? d.replays : []).filter(isCleanLiveStream);
      D.liveFetchedAt = Date.now();
      go();
    }).catch(go);
  }
  function liveStepToast(dir, np) {
    var it = PL.items[np];
    toast((dir > 0 ? "▶ " : "◀ ") + (it && it.replay ? "Latest Service · " : "🔴 LIVE · ") + ((it && it.a) || "Church"), 1300);
  }
  function liveTileHTML(x, isReplay) {
    var ds = isReplay ? (x.serviceDate || fmtServiceDate(x.published)) : "";
    var badge = isReplay
      ? '<span class="lt-badge is-replay">' + (ds ? "Sunday · " + esc(ds) : "Latest Service") + '</span>'
      : '<span class="lt-badge"><span class="live-pulse-dot" aria-hidden="true"></span> LIVE' + (x.viewers >= 2 ? " · " + x.viewers + " watching" : "") + '</span>';
    return '<button class="live-tile" type="button" data-live-vid="' + esc(x.v || x.id) + '" data-live-rep="' + (isReplay ? "1" : "0") + '" aria-label="' + esc((isReplay ? "Watch latest service from " : "Watch live from ") + (x.author || x.a || "Church")) + '">' +
      '<div class="lt-thumb">' + thumbImgHTML(x.v || x.id || x.thumb, "lt-img", false) + badge + '</div>' +
      '<div class="lt-body"><b>' + esc(x.title || x.t || "Church Service") + '</b><small>' + esc(x.author || x.a || "Church") + (ds ? " · " + esc(ds) : "") + '</small></div></button>';
  }
  function renderLiveHome() {
    var el = $("#liveHome");
    if (!el || (P && P.kids)) return;
    loadLiveChurches();
    var PH_LIVE_RE = /\b(CCF|Christ's Commission Fellowship|The Feast|Feast TV|Bradford Church Cebu|Knox UMC)\b/i;
    var isPhLive = function (x) { return !!(x && (x.ph || PH_LIVE_RE.test((x.author || x.a || "") + " " + (x.title || x.t || "")) || PV_NONEN_RE.test((x.author || x.a || "") + " " + (x.title || x.t || "")))); };
    var pick = LIVEF.pick || "all";
    if (!LV_PILLS.some(function (p) { return p[0] === pick; })) pick = "all";
    var allLive = (D.liveChurches || []).filter(isCleanLiveStream);
    var feat = allLive.filter(function (x) { return !isPhLive(x); });
    var phLive = allLive.filter(isPhLive);
    var replays = churchReplayItems(allLive.map(function (x) { return x.id; }));
    var phRep = [], enRep = [];
    replays.forEach(function (x) { (isPhLive(x) ? phRep : enRep).push(x); });
    var diaSeen = {}; phRep.forEach(function (x) { diaSeen[x.v] = 1; });
    (D.dialectLive || []).forEach(function (r) {
      if (!r || !r.id || diaSeen[r.id] || DEAD.has(r.id)) return; diaSeen[r.id] = 1;
      var ds = fmtServiceDate(r.published);
      phRep.push({ type: "reel", id: "replay:" + r.id, v: r.id, start: 0, end: 0, t: r.title || "Sunday Service", a: r.author || "Church", published: r.published || "", serviceDate: ds, replay: true, ph: true, dialectLabel: r.label || "", tier: 1 });
    });
    phRep.sort(function (a, b) { return (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0); });
    enRep.sort(function (a, b) { return (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0); });

    var bar = '<nav class="pv-bar lv-bar" aria-label="Live filters">' + LV_PILLS.map(function (p) { return '<button type="button" class="pv-pill live-fpill' + (p[0] === pick ? " on" : "") + '" data-livef="' + p[0] + '" aria-pressed="' + (p[0] === pick) + '">' + p[1] + "</button>"; }).join("") + "</nav>";
    var head = '<div class="live-hero-head lv-head"><div><h2><span class="live-pulse-dot" aria-hidden="true"></span>Live &amp; Sunday Services</h2><p>' +
      (feat.length ? feat.length + (feat.length === 1 ? " verified church" : " verified churches") + " streaming live right now" : "Verified churches only · no reruns or 24/7 loops") + '</p></div><button class="live-add" type="button" data-open-vol="church">+ Add church</button></div>';
    var noneLive = D.liveFetchedAt ? "No verified churches are live right now. Live services usually start Sunday mornings. Watch the latest Sunday services below 🙏" : "Checking verified churches streaming live right now…";
    var body = "";
    if (pick === "ph") {
      body = '<div class="mt-ph-head"><b>🇵🇭 Philippines Churches</b><span>CCF · The Feast · Bradford Church Cebu · Knox UMC</span></div>' +
        lvRow("🔴 Live Now", phLive, false, "ph-live", "", D.liveFetchedAt ? "No verified Philippine church is live right now · latest full Sunday services are below" : "Checking…") +
        lvRow("⛪ Latest Sunday Services", phRep, true, "ph-sunday", "", D.liveFetchedAt ? sundayEmptyNote() : "");
    } else if (pick === "now") {
      body = lvRow("🔴 Live Now", feat, false, "live-now", "", noneLive) + (feat.length ? "" : lvRow("⛪ Latest Sunday Services", enRep, true, "sunday", ""));
    } else if (pick === "sunday") {
      body = lvRow("⛪ Latest Sunday Services", enRep, true, "sunday", "", D.liveFetchedAt ? sundayEmptyNote() : "Loading…");
    } else if (pick === "churches") {
      var cc = lvChurches(feat, enRep);
      body = cc.length ? '<section class="shelf pv-shelf pv-gridsec" data-shelf="churches"><div class="pv-rh"><h4>⛪ Verified Churches</h4><span class="pv-count">' + cc.length + '</span></div><div class="pv-grid lv-grid">' + cc.join("") + "</div></section>" : '<div class="live-empty">Verified churches are loading…</div>';
    } else {
      var hero = feat.length ? [feat[0], false] : enRep.length ? [enRep[0], true] : null;
      if (hero && hero[1]) {   /* prefer a real Sunday service over recaps / specials / invitations for the spotlight */
        var svc = enRep.filter(function (x) { return /\b(service|sermon|worship|gathering|sunday|message)\b/i.test(x.t || x.title || "") && !/\b(recap|invited|invitation|special)\b/i.test(x.t || x.title || ""); });
        if (svc.length) hero = [svc[0], true];
      }
      var heroList = [];
      if (hero) {
        heroList.push(hero);
        feat.concat(enRep).forEach(function (x) {   /* TA-73b: swipeable Live hero (live streams first, then latest Sunday services) */
          if (heroList.length >= 8) return;   /* TA-76 (?b=1220c): Live slider up to 8 verified slides */
          var id = x.v || x.id; if (heroList.some(function (h) { return (h[0].v || h[0].id) === id; })) return;
          heroList.push([x, feat.indexOf(x) < 0]);
        });
      }
      var heroIds = {}; heroList.forEach(function (h) { heroIds[h[0].v || h[0].id] = 1; });
      var liveRow = feat.filter(function (x) { return !heroIds[x.v || x.id]; });
      var sunRow = enRep.filter(function (x) { return !heroIds[x.v || x.id]; });
      var churches = lvChurches(feat, enRep);
      body = (hero ? lvHeroHTML(heroList) : "") +
        lvRow("🔴 Live Now", liveRow, false, "live-now", feat.length > 1 ? "now" : "", feat.length ? "" : noneLive) +
        lvRow("⛪ Latest Sunday Services", sunRow, true, "sunday", "sunday", D.liveFetchedAt ? sundayEmptyNote() : "") +
        (churches.length ? '<section class="shelf pv-shelf" data-shelf="churches"><div class="pv-rh"><h4>⛪ Verified Churches</h4><button class="pv-see" type="button" data-livef="churches">See all <span aria-hidden="true">›</span></button></div><div class="shelf-row pv-row">' + churches.join("") + "</div></section>" : "");
    }
    var html = bar + '<div class="pv-body">' + head + body + "</div>";
    el.classList.add("pv-on", "lv-prime");
    lvHeroAuto();
    if (html !== el.__jrHtml) {
      var keepY = el.scrollTop;
      el.__jrHtml = html;
      el.innerHTML = html;
      if (keepY) el.scrollTop = keepY;
    }
  }
  var liveHomeEl = $("#liveHome");
  if (liveHomeEl) liveHomeEl.addEventListener("click", function (e) {
    var lf = e.target.closest("[data-livef]");
    if (lf) { LIVEF.pick = lf.dataset.livef || "all"; renderLiveHome(); return; }
    var ov = e.target.closest("[data-open-vol]");
    if (ov) { openVolunteerModal(ov.dataset.openVol || "church"); return; }
    var jp = e.target.closest("[data-party-id]");
    if (jp) { openWatchParty(jp.dataset.partyId); return; }
    var sw = e.target.closest("[data-start-wt]");
    if (sw) {
      var vid = sw.dataset.startWt;
      var all = (D.liveChurches || []).concat(D.moreLiveChurches || [], (churchReplayItems([]).concat(dialectLiveItems())));
      var found = all.find(function (x) { return (x.v || x.id) === vid; });
      startWatchParty({ v: vid, t: (found && (found.title || found.t)) || "Sunday Service", a: (found && (found.author || found.a)) || "Church", live: !!(found && !found.replay) });
      return;
    }
    var ln = e.target.closest("#liveHome [data-lvnav]"); if (ln) { lvHeroShow(LVH.at + (+ln.dataset.lvnav || 1)); return; }
    var ld = e.target.closest("#liveHome [data-lvdot]"); if (ld) { lvHeroShow(+ld.dataset.lvdot || 0); return; }
    if (HS.swiped && Date.now() - HS.swiped < 450) { HS.swiped = 0; return; }
    var lt = e.target.closest("[data-live-vid], #liveHome .lv-slide");
    if (lt) {
      var vid2 = lt.dataset.liveVid;
      var isRep = lt.dataset.liveRep === "1";
      var pool = (D.liveChurches || []).concat(D.moreLiveChurches || [], (churchReplayItems([]).concat(dialectLiveItems())));
      var match = pool.find(function (x) { return (x.v || x.id) === vid2; });
      openLiveFeed(vid2, match ? { id: vid2, title: match.title || match.t, author: match.author || match.a, replay: isRep } : { id: vid2, replay: isRep });
    }
  });


  /* ---------- TA-73 (?v=1219a): Prime-style Live tab ---------- */
  var LV_PILLS = [["all", "All"], ["now", "Live Now"], ["sunday", "Sunday Services"], ["churches", "Churches"], ["ph", "🇵🇭 Philippines"]];
  function lvCard(x, isReplay) {
    var ds = isReplay ? (x.serviceDate || fmtServiceDate(x.published)) : "";
    var badge = isReplay ? '<b class="lv-b rep">' + (ds ? "Sunday · " + esc(ds) : "Latest Service") + "</b>" : '<b class="lv-b"><span class="live-pulse-dot" aria-hidden="true"></span> LIVE</b>';
    return '<button class="live-tile pv-card lv-card" type="button" data-live-vid="' + esc(x.v || x.id) + '" data-live-rep="' + (isReplay ? "1" : "0") + '" aria-label="' + esc((isReplay ? "Watch latest service from " : "Watch live from ") + (x.author || x.a || "Church")) + '">' +
      '<div class="th lt-thumb">' + thumbImgHTML(x.v || x.id || x.thumb, "th-img", false) + badge + '<span class="pv-play" aria-hidden="true">▶</span></div>' +
      '<div class="t">' + esc(x.author || x.a || "Church") + '</div><div class="c">' + esc(x.title || x.t || "Church Service") + "</div></button>";
  }
  /* Build 1224c: never leave "Latest Sunday Services" stuck on "refreshing" after the list has loaded */
  function sundayEmptyNote() { return D.liveFetchedAt ? (D.verifiedReplays && D.verifiedReplays.length ? "The latest Sunday services are featured above 🙏" : "No Sunday services are available right now. Please check back later 🙏") : ""; }
  function lvRow(title, items, isReplay, key, see, note) {
    if (!items.length && !note) return "";
    return '<section class="shelf pv-shelf" data-shelf="' + esc(key) + '"><div class="pv-rh"><h4>' + title + "</h4>" + (see ? '<button class="pv-see" type="button" data-livef="' + see + '">See all <span aria-hidden="true">›</span></button>' : "") + "</div>" +
      (items.length ? '<div class="shelf-row pv-row">' + items.map(function (x) { return lvCard(x, isReplay); }).join("") + "</div>" : '<div class="live-empty lv-empty-row">' + note + "</div>") + "</section>";
  }
  function lvChurches(live, reps) {
    var m = {}, order = [];
    live.forEach(function (x) { var a = x.author || "Church"; if (!m[a]) { m[a] = { x: x, live: true, n: 0 }; order.push(a); } });
    reps.forEach(function (x) { var a = x.author || x.a || "Church"; if (!m[a]) { m[a] = { x: x, live: false, n: 0 }; order.push(a); } m[a].n++; });
    return order.map(function (a) { var c = m[a], x = c.x; return '<button class="pv-card lv-church" type="button" data-live-vid="' + esc(x.v || x.id) + '" data-live-rep="' + (c.live ? "0" : "1") + '"><div class="th">' + thumbImgHTML(x.v || x.id, "th-img", false) + (c.live ? '<b class="lv-b"><span class="live-pulse-dot" aria-hidden="true"></span> LIVE</b>' : "") + '</div><div class="t">' + esc(a) + '</div><div class="c">' + (c.live ? "Streaming live now" : "Verified church · latest Sunday service") + "</div></button>"; });
  }
  var LVH = { at: 0, timer: 0 };
  function lvHeroHTML(list) {
    if (!list || !list.length) return "";
    var idx = LVH.at % list.length;
    return '<div class="pv-hero lv-hero" id="lvHero" aria-roledescription="carousel">' + list.map(function (h, i) {
      var x = h[0], isReplay = h[1];
      var ds = isReplay ? (x.serviceDate || fmtServiceDate(x.published)) : "";
      return '<div class="pv-slide lv-slide' + (i === idx ? " on" : "") + '" data-live-vid="' + esc(x.v || x.id) + '" data-live-rep="' + (isReplay ? "1" : "0") + '" role="button" tabindex="0" aria-label="' + esc(x.author || x.a || "Church") + '">' +
      thumbImgHTML(x.v || x.id, "pv-hero-img", i === idx) +
      '<div class="pv-hero-ov"><span class="pv-tag lv-tag' + (isReplay ? " rep" : "") + '">' + (isReplay ? "⛪ SUNDAY SERVICE" + (ds ? " · " + esc(ds) : "") : '<span class="live-pulse-dot" aria-hidden="true"></span> LIVE NOW') + "</span><h3>" + esc(x.author || x.a || "Church") + '</h3><p class="pv-meta">' + esc(x.title || x.t || "Sunday Service") + "</p>" +
      '<span class="pv-cta">▶ Watch Now</span></div></div>';
    }).join("") + (list.length > 1 ? '<button class="pv-hn pv-prev" type="button" data-lvnav="-1" aria-label="Previous featured">‹</button><button class="pv-hn pv-next" type="button" data-lvnav="1" aria-label="Next featured">›</button>' +
      '<div class="pv-dots">' + list.map(function (h, i) { return '<button type="button" class="pv-dot' + (i === idx ? " on" : "") + '" data-lvdot="' + i + '" aria-label="Featured ' + (i + 1) + '"></button>'; }).join("") + "</div>" : "") + "</div>";
  }
  function lvHeroShow(i) {
    var h = $("#lvHero"); if (!h) return;
    var sl = h.querySelectorAll(".lv-slide"), d = h.querySelectorAll(".pv-dot"); if (!sl.length) return;
    LVH.at = ((i % sl.length) + sl.length) % sl.length;
    [].forEach.call(sl, function (x, k) { x.classList.toggle("on", k === LVH.at); });
    [].forEach.call(d, function (x, k) { x.classList.toggle("on", k === LVH.at); });
  }
  function lvHeroAuto() {
    clearInterval(LVH.timer);
    LVH.timer = setInterval(function () { if (curTab !== "live" || document.hidden || !$("#lvHero")) return; lvHeroShow(LVH.at + 1); }, 7500);
  }

  /* ---------- TA-70 (?v=1218y): Amazon Prime Video–style Series tab ----------
   * Sticky category pills, featured hero carousel, Continue Watching, consolidated Prime rows with "See all ›",
   * consistent 16:9 cards. Adult: All · Dramas · Full Movies · AI Bible · Teachings · World
   * Teen: All · Series · Stories · Teachings      Kids: All · Superbook · Bible Stories · Learning · Tagalog
   * Kids/Teen only ever read their own catalogs (seriesList + their bible/community shelves), never D.dramaLocal. */
  var PV = { cat: "all", tier: "", hero: 0, timer: 0, sx: 0, sy: 0, swiped: 0 };
  function pvTier() { return P && P.kids ? "kids" : isTeen() ? "teen" : "adult"; }
  function pvCwKey() { return "jr_cw_" + ((P && P.id) || "x") + "_" + pvTier(); }
  function pvCwSave(sid, part, total) {
    if (!sid || !P) return;
    try {
      var arr = LS.get(pvCwKey(), []); if (!Array.isArray(arr)) arr = [];
      arr = arr.filter(function (x) { return x && x.sid !== sid; });
      arr.unshift({ sid: sid, part: part | 0, total: total | 0, at: Date.now() });
      LS.set(pvCwKey(), arr.slice(0, 12));
    } catch (e) {}
  }
  function pvFind(sid) {
    var tier = pvTier(), i, l;
    if (tier === "kids") { if (D.kidLocal[sid]) return D.kidLocal[sid]; if (sid === "torchlighters") return D.series.filter(function (x) { return x.id === "torchlighters"; })[0] || null; if (D.bibleLocal[sid] && D.bibleLocal[sid].audience === "kids") return D.bibleLocal[sid]; return null; }
    if (tier === "teen") { l = D.teenSeries || []; for (i = 0; i < l.length; i++) if (l[i].id === sid) return D.teenLocal[sid] || l[i]; if (D.teenLocal[sid]) return D.teenLocal[sid]; if (D.bibleLocal[sid] && D.bibleLocal[sid].audience !== "kids") return D.bibleLocal[sid]; if (D.communityLocal[sid] && D.communityLocal[sid].audience !== "adult") return D.communityLocal[sid]; return null; }
    if (D.dramaLocal[sid]) return D.dramaLocal[sid];
    if (D.bibleLocal[sid] && D.bibleLocal[sid].audience !== "kids") return D.bibleLocal[sid];
    if (D.communityLocal[sid]) return D.communityLocal[sid];
    l = D.series || []; for (i = 0; i < l.length; i++) if (l[i].id === sid) return l[i];
    return null;
  }
  function pvUniq(list) { var seen = {}, out = []; (list || []).forEach(function (s) { if (s && s.id && !seen[s.id] && !s.musicTab && !/^mt-/.test(s.id)) { seen[s.id] = 1; out.push(s); } }); return out; }
  function pvPic(s) { return s.poster || s.thumb || (s.episodes && s.episodes[0] && s.episodes[0].v) || s.v || ""; }
  function pvMins(sec) { sec = sec | 0; if (!sec) return ""; var m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60 ? (m % 60) + "m" : "") : m + "m"; }
  function pvBadge(s) {
    if (s.dramaMovie) {
      if (s.episodes && s.episodes.some(function (e) { return e && e.fullMovie; })) return dmCountLabel(s);   /* TA-86 item 9 */
      if (s.kind === "series_ep") return "Full Episode";
      if (s.kind === "short_film") return "Short Film" + (s.durationSec ? " · " + pvMins(s.durationSec) : "");
      return "Full Movie" + (s.durationSec && s.durationSec >= 3600 ? " · " + pvMins(s.durationSec) : "");
    }
    var n = (s.episodes && s.episodes.length) ? seriesPlayableEps(s).length : (s.count || s.m || 0);
    return n ? n + (n === 1 ? " Part" : " Parts") : "";
  }
  function pvSub(s) {
    var ch = s.channel || s.by || "";
    if (s.dramaMovie) return [ch, s.category].filter(Boolean).join(" · ");
    return ch;
  }
  function pvCard(s, o) {
    o = o || {};
    var badge = pvBadge(s), prog = "";
    if (o.cw) { var pct = o.total ? Math.max(8, Math.min(100, Math.round(((o.part + 1) / o.total) * 100))) : 8; prog = '<i class="pv-prog"><i style="width:' + pct + '%"></i></i>'; }
    var dia = o.dialect || s.dialectLabel || "";
    return '<button class="vcard pv-card' + (o.rank ? " pv-ranked" : "") + '" type="button" data-sid="' + esc(s.id) + '" data-part="' + (o.cw ? (o.part | 0) : (s.part || 0)) + '" data-row="' + esc(s.row || "") + '">' +
      '<div class="th' + (P && P.kids ? " k" : "") + '">' + thumbImgHTML(pvPic(s), "th-img", !!o.eager) + (badge ? "<b>" + esc(badge) + "</b>" : "") + (dia ? '<span class="pv-dia">' + esc(dia) + "</span>" : "") + '<span class="pv-play" aria-hidden="true">▶</span>' + prog + "</div>" +
      '<div class="t">' + esc(s.title || s.t || "") + '</div><div class="c">' + esc(o.cw ? (s.dramaMovie && s.episodes && s.episodes[o.part | 0] && s.episodes[o.part | 0].fullMovie ? dmFullWord(s.id) || (s.kind === "series_ep" ? "Full Episode" : "Full Movie") : "Part " + ((o.part | 0) + 1) + (o.total ? " of " + (s.dramaMovie && s.episodes && s.episodes.some(function (e) { return e.fullMovie; }) ? dmClipCount(s.episodes) : o.total) : "")) + (pvSub(s) ? " · " + pvSub(s) : "") : pvSub(s)) + "</div></button>";
  }
  function pvRow(title, items, o) {
    o = o || {}; items = pvUniq(items); if (!items.length) return "";
    return '<section class="shelf pv-shelf' + (o.rank ? " pv-top10" : "") + '"' + (o.key ? ' data-shelf="' + esc(o.key) + '"' : "") + '><div class="pv-rh"><h4>' + esc(title) + "</h4>" +
      (o.see ? '<button class="pv-see" type="button" data-pvcat="' + esc(o.see) + '">See all <span aria-hidden="true">›</span></button>' : (items.length > 1 ? '<span class="pv-count">' + items.length + "</span>" : "")) +
      '</div><div class="shelf-row pv-row">' + items.slice(0, o.max || 20).map(function (x, i) { return pvCard(x, o.rank ? { rank: i + 1 } : (o.cw ? { cw: true, part: x.__cwPart, total: x.__cwTotal } : {})); }).join("") + "</div></section>";
  }
  function pvGrid(title, items, key) {
    items = pvUniq(items); if (!items.length) return "";
    return '<section class="shelf pv-shelf pv-gridsec"' + (key ? ' data-shelf="' + esc(key) + '"' : "") + '><div class="pv-rh"><h4>' + esc(title) + '</h4><span class="pv-count">' + items.length + '</span></div><div class="pv-grid">' + items.map(function (x) { return pvCard(x); }).join("") + "</div></section>";
  }
  function pvGroupHead(label, sub) { return '<div class="pv-group"><span class="pv-group-k">World Languages</span><h3>' + esc(label) + "</h3>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div>"; }

  /* ---------- TA-71 (?v=1218z): Netflix / Prime freshness & retention engine (Series, zero server cost, English by default) ---------- */
  function fzHash(str) { var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function fzWeek(d, offset) {   /* ISO-like week index, weeks start Sunday-midnight local (the "drop" moment) */
    d = d || new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    t.setDate(t.getDate() - t.getDay() + 7 * (offset || 0));
    return Math.floor((t.getTime() - new Date(2024, 0, 7).getTime()) / 604800000);
  }
  function fzRotate(list, seed, n) {
    var arr = pvUniq(list).slice();
    arr.sort(function (a, b) { return fzHash(seed + "|" + a.id) - fzHash(seed + "|" + b.id); });
    return n ? arr.slice(0, n) : arr;
  }
  function fzMood() {
    var day = new Date().getDay();
    if (day === 5 || day === 6) return { key: "weekend", label: day === 5 ? "🍿 Friday Movie Night" : "🍿 Weekend Movie Night", sub: "Top dramas & full movies for the weekend" };
    if (day === 0) return { key: "sunday", label: "☀️ Sunday Morning Spotlight", sub: "Uplifting films, Bible stories & family picks" };
    return { key: "midweek", label: "⚡ Midweek Quick Watch", sub: "Gripping stories & cliffhanger series" };
  }
  function fzSaveKey() { return "jr_coming_saved_" + ((P && P.id) || "x") + "_" + pvTier(); }
  function fzSaved() { var a = []; try { a = LS.get(fzSaveKey(), []); } catch (e) {} return Array.isArray(a) ? a : []; }
  function fzAmen(s) {
    var sc = (D.votes && D.votes.scores) || {}, n = 0, vid = /^dm-([\w-]{11})$/.test(s.id) ? s.id.slice(3) : "";
    Object.keys(sc).forEach(function (k) {
      if (k === s.id || k.indexOf("s:" + s.id + ":") === 0 || (vid && (k.indexOf(":" + vid + ":") >= 0 || k === vid || k.indexOf("dm:" + vid) === 0))) n += Math.max(0, ((sc[k] && sc[k].up) | 0) - ((sc[k] && sc[k].down) | 0));
    });
    ((D.trends && D.trends.daily) || []).forEach(function (x) { if (x && (x.sid === s.id || (vid && x.v === vid))) n += Math.max(0, x.score || 0); });
    return n;
  }
  function fzLocalPlays(sid) { try { var a = LS.get(pvCwKey(), []); return Array.isArray(a) && a.some(function (x) { return x && x.sid === sid; }) ? 1 : 0; } catch (e) { return 0; } }
  function fzTop10(pool, week) {
    var arr = pvUniq(pool);
    var scored = arr.map(function (s, i) { return { s: s, real: fzAmen(s) + fzLocalPlays(s.id) * 0.5, base: arr.length - i, j: fzHash(week + "|top|" + s.id) % 1000 }; });
    var anyReal = scored.some(function (x) { return x.real > 0; });
    scored.sort(function (a, b) {
      if (anyReal && b.real !== a.real) return b.real - a.real;
      var wa = a.base + ((a.j % 7) - 3) * 1.5, wb = b.base + ((b.j % 7) - 3) * 1.5;   /* weekly-seeded shuffle within the curated order */
      return wb - wa;
    });
    return scored.slice(0, 10).map(function (x) { return x.s; });
  }
  function fzCard(s, kind, label) {
    var html = pvCard(s);
    var pill = '<span class="fz-pill fz-' + kind + '">' + esc(label) + "</span>";
    return html.replace('<span class="pv-play"', pill + '<span class="pv-play"');
  }
  function fzRow(title, items, kind, labelFn, key, sub) {
    items = pvUniq(items); if (!items.length) return "";
    return '<section class="shelf pv-shelf fz-shelf" data-shelf="' + esc(key) + '"><div class="pv-rh"><h4>' + esc(title) + "</h4>" + (sub ? '<span class="pv-count">' + esc(sub) + "</span>" : '<span class="pv-count">' + items.length + "</span>") +
      '</div><div class="shelf-row pv-row">' + items.map(function (x) { return fzCard(x, kind, labelFn(x)); }).join("") + "</div></section>";
  }
  /* TA-127: honest weekly-rotating shelf (replaces the fake "Coming This Week" / "Drops Friday" previews). Bright, playable cards + a Save bookmark. */
  function fzComingRow(items) {
    items = pvUniq(items); if (!items.length) return "";
    var saved = fzSaved();
    return '<section class="shelf pv-shelf fz-shelf fz-coming" data-shelf="worth-watching"><div class="pv-rh"><h4>💛 Worth Watching</h4><span class="pv-count">This week\'s picks</span></div><div class="shelf-row pv-row">' +
      items.map(function (s) {
        var on = saved.indexOf(s.id) >= 0;
        return '<div class="pv-card fz-soon" data-soon="' + esc(s.id) + '">' + fzCard(s, "worth", "Worth Watching") +
          '<button class="fz-save' + (on ? " on" : "") + '" type="button" data-fzsave="' + esc(s.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Saved: " : "Save ") + esc(s.title || "") + '">' + (on ? "✓ Saved" : "🔖 Save") + "</button></div>";
      }).join("") + "</div></section>";
  }
  function fzThemeOf(s) {
    if (!s) return "";
    if (s.category) return s.category;
    if (/^bs-/.test(s.id)) return "bible";
    return s.row || s.kind || "";
  }
  function fzBecause(C) {
    var arr = []; try { arr = LS.get(pvCwKey(), []); } catch (e) {}
    if (!Array.isArray(arr) || !arr.length) return "";
    var last = null, src = null;
    for (var i = 0; i < arr.length && !src; i++) { src = arr[i] && pvFind(arr[i].sid); if (src && (src.musicTab || /^mt-/.test(src.id))) src = null; if (src) last = arr[i]; }
    if (!src) return "";
    if (pvTier() === "adult" && (src.lang || src.dialect)) return "";   /* never recommend dialect titles from an English default view */
    var theme = fzThemeOf(src), pool = [];
    C.rows.forEach(function (r) { pool = pool.concat(r.items || []); });
    if (pvTier() === "adult") Object.keys(D.dramaLocal).forEach(function (k) { var x = D.dramaLocal[k]; if (x && !x.lang) pool.push(x); });
    pool = pvUniq(pool).filter(function (x) { return x.id !== src.id && !x.lang; });
    var same = pool.filter(function (x) { return fzThemeOf(x) === theme; });
    var pick = same.length >= 4 ? same : same.concat(pool.filter(function (x) { return same.indexOf(x) < 0; }));
    pick = fzRotate(pick.slice(0, Math.max(12, same.length)), "byw|" + src.id, 10);
    if (pick.length < 3) return "";
    var t = String(src.title || "").replace(/\s*\(\d{4}\)\s*$/, "");
        return pvRow("Because You Watched " + t, pick, { key: "because-watched" });
  }
  function fzEngine(C, tier) {
    var mood = fzMood(), wk = fzWeek();
    var pool = [], newReal = [];
    C.rows.forEach(function (r) {
      if (r.key === "just-added") { newReal = newReal.concat(r.items || []); return; }
      if (r.rank) return;
      pool = pool.concat(r.items || []);
    });
    pool = pvEn(pvUniq(pool)).filter(function (x) { return !/^mt-/.test(x.id); });
    var moodPool = pool;
    if (tier === "adult") {
      var dm = Object.keys(D.dramaLocal).map(function (k) { return D.dramaLocal[k]; }).filter(function (x) { return x && !x.lang; });
      if (mood.key === "weekend") moodPool = dm.filter(function (x) { return x.category !== "Cinematic AI Bible Movies & Stories"; });
      else if (mood.key === "sunday") moodPool = dm.filter(function (x) { return /Wholesome|Family/.test(x.category || ""); }).concat(pool.filter(function (x) { return /^bs-/.test(x.id); }));
      else moodPool = dm.filter(function (x) { return x.kind === "series_ep" || x.kind === "short_film" || (x.durationSec && x.durationSec <= 5400 && x.category !== "Wholesome Full Movies"); }).concat(pool.filter(function (x) { return !x.dramaMovie; }));
      if (moodPool.length < 5) moodPool = pool;
    }
    var spot = fzRotate(moodPool, "mood|" + wk + "|" + mood.key, 5);
    /* TA-76 (?b=1220c): Featured slider expanded to up to 10 distinct English slides: mood spotlight first, then a round-robin mix of
       top dramas/movies, flagship Bible series, fresh picks and sermons/teachings (Kids/Teen: their own rows). */
    (function () {
      var groups = [], seenS = {};
      spot.forEach(function (x) { if (x && x.id) seenS[x.id] = 1; });
      if (tier === "adult") {
        var dmH = Object.keys(D.dramaLocal).map(function (k) { return D.dramaLocal[k]; }).filter(function (x) { return x && !x.lang; });
        groups = [
          fzRotate(dmH.filter(function (x) { return /Marriage|Betrayed|Money|Family/.test(x.category || ""); }), "h76d|" + wk),
          fzRotate(dmH.filter(function (x) { return /Wholesome|Cinematic AI Bible/.test(x.category || ""); }), "h76m|" + wk),
          pool.filter(function (x) { return /^bs-/.test(x.id); }),
          pvUniq(newReal.filter(function (x) { return !x.lang; }).concat(fzRotate(pool, "new|" + wk, 8))),
          pool.filter(function (x) { return !x.dramaMovie && !/^bs-/.test(x.id); })
        ];
      } else groups = C.rows.filter(function (r) { return r.cat !== "tagalog"; }).map(function (r) { return pvEn(r.items || []); });
      var idx = groups.map(function () { return 0; }), more = true;
      while (spot.length < 10 && more) {
        more = false;
        for (var g = 0; g < groups.length && spot.length < 10; g++) {
          var arr = groups[g] || [];
          while (idx[g] < arr.length) {
            var c = arr[idx[g]++];
            if (!c || !c.id || seenS[c.id] || c.lang || c.dialect || c.musicTab || /^mt-/.test(c.id) || pvIsNonEn(c)) continue;
            seenS[c.id] = 1; spot.push(c); more = true; break;
          }
          if (idx[g] < arr.length) more = true;
        }
      }
    })();
    var fresh = pvEn(pvUniq(newReal.filter(function (x) { return !x.lang; }).concat(fzRotate(pool, "new|" + wk, 8)))).slice(0, 8);   /* TA-86: default Series stays English */
    /* TA-127: Hidden Gems + Worth Watching rotate WEEKLY on the same fzWeek() seed as the rest of Series (stable all week, fresh each Sunday), English only. */
    var gemsSkip = {}; fresh.forEach(function (x) { gemsSkip[x.id] = 1; }); fzSaved().forEach(function (id) { gemsSkip[id] = 1; });
    var last = fzRotate(pool.filter(function (x) { return !gemsSkip[x.id] && !x.lang && !pvIsNonEn(x); }), "gems|" + wk, 6);
    var coming = fzRotate(pool.filter(function (x) { return !gemsSkip[x.id] && last.indexOf(x) < 0 && !x.lang && !pvIsNonEn(x); }), "worth|" + wk, 4);
    /* saved "Coming" titles that unlocked this week pin to the front of New This Week */
    var saved = fzSaved().map(function (id) { return pvFind(id); }).filter(function (x) { return x && !x.lang && !pvIsNonEn(x); });
    fresh = pvUniq(saved.concat(fresh)).slice(0, 8);
    var hero = spot.map(function (s, i) { return { s: s, tag: (i === 0 ? mood.label.replace(/^\S+\s/, "") + " · " : "") + (s.dramaMovie ? (s.kind === "series_ep" ? "Full Episode" : s.category === "Cinematic AI Bible Movies & Stories" ? "AI Bible Film" : "Featured") : "Featured") }; });
    if (hero.length < 3) hero = C.hero;
    var top = null;
    C.rows.forEach(function (r) { if (r.rank) top = r; });
    return { mood: mood, hero: hero, fresh: fresh, last: last, coming: coming, top: top ? fzTop10(top.items.concat(tier === "adult" ? pool.filter(function (x) { return x.dramaMovie; }) : []), wk) : null };
  }

  /* TA-71: English-default guard. Non-English series that arrive through the worker catalog (e.g. "The 700 Club Asia: Testimonies") never appear on default English rows. */
  var PV_NONEN_RE = /\b(asia|tagalog|filipino|pinoy|pilipinas|bisaya|cebuano|ilocano|kapampangan|waray|hiligaynon|ilonggo|bicolano)\b/i;
  /* TA-86 follow-up: Spanish / Portuguese / French channel labels and clearly Spanish titles. English titles that merely mention a language ("Spanish", "in Tagalog") are not matched. */
  var NONEN_LANG_RE = /espa[nñ]ol|portugu[eê]s|fran[cç]ais|\bdeutsch\b|\b(dios|se[nñ]or|iglesia|oraci[oó]n|pel[ií]cula|testimonio|milagro|porque|cuando|tambi[eé]n|c[oó]mo|qui[eé]n)\b|[¿¡]/i;
  function langNonEnText(x) { if (!x) return false; var tx = (x.title || x.t || "") + " " + (x.channel || x.by || x.a || "") + " " + (x.series || ""); return NONEN_LANG_RE.test(tx) || REEL_NONLATIN_RE.test(tx); }
  function pvIsNonEn(x) { return !!(x && (x.lang || x.dialect || PV_NONEN_RE.test((x.title || x.t || "") + " " + (x.channel || x.by || "")) || langNonEnText(x))); }
  function pvEn(list) { return (list || []).filter(function (x) { return !pvIsNonEn(x); }); }
  function pvCatalog() {
    var list = seriesList(), rows = P && P.kids ? D.kidsRows : D.rows, tier = pvTier();
    var row = function (k) { var r = (rows || []).find(function (x) { return x.key === k; }); return r ? byIds(r.ids, list) : []; };
    var comShelf = function (key) {
      if (!D.community || !Array.isArray(D.community.shelves)) return [];
      var sh = D.community.shelves.find(function (x) { return x.key === key; });
      if (!sh) return [];
      return (sh.ids || []).map(function (id) { return D.communityLocal[id]; }).filter(Boolean).filter(function (x) { return tier !== "teen" || x.audience !== "adult"; });
    };
    var bibleShelf = function (key) {
      if (!D.bibleStories || !Array.isArray(D.bibleStories.shelves)) return [];
      var sh = D.bibleStories.shelves.find(function (x) { return x.key === key; });
      if (!sh) return [];
      return (sh.ids || []).map(function (id) { return D.bibleLocal[id]; }).filter(Boolean).filter(function (x) { return tier === "kids" ? x.audience === "kids" : x.audience !== "kids"; });
    };
    var freshReplays = function () {
      var auto = (D.series || []).filter(function (s) { return s && (s.source === "clip-series" || /^(lr-|auto-)/.test(s.id)); });
      return pvUniq(auto.concat(row("clips"))).slice(0, 10);
    };
    var C = { tier: tier, pills: [], rows: [], hero: [] };
    var byId = function (arr, id) { return (arr || []).filter(function (s) { return s && s.id === id; })[0] || null; };
    if (tier === "kids") {
      var kStories = list.filter(function (s) { return s.row === "stories" || (!s.row && s.kind !== "learning"); });
      var kEarly = list.filter(function (s) { return s.row === "early"; });
      var kSongs = list.filter(function (s) { return s.row === "songs"; });
      var kLearn = kidsMix() === "100" ? [] : list.filter(function (s) { return s.row === "learning" || s.kind === "learning"; });
      var kBible = bibleShelf("kids_bible_stories");
      var kSbTl = D.kidLocal["kids-superbook-tagalog"] ? [D.kidLocal["kids-superbook-tagalog"]] : [];
      var kSb = list.filter(function (s) { return /superbook/i.test((s.title || "") + " " + (s.channel || "")) && s.id !== "kids-superbook-tagalog"; });
      var kExtra = []; (rows || []).forEach(function (r) { kExtra.push([r.title, byIds(r.ids, list)]); });
      var kSbBs = D.kidLocal["kids-superbook-bisaya"] ? [D.kidLocal["kids-superbook-bisaya"]] : [];
      var kPh = kSbTl.length || kSbBs.length;
      C.pills = [["all", "All"], ["superbook", "Superbook"], ["bible", "Bible Stories"], ["learning", "Learning"]].concat(kPh ? [["tagalog", "🇵🇭 Philippines"]] : []);   /* TA-71: Tagalog + Bisaya only behind this opt-in pill */
      C.rows = [
        { t: "⭐ Superbook", items: kSb, cat: "superbook" },
        { t: "📖 Christian Bible Stories", items: kStories.concat(kBible).filter(function (s) { return kSb.indexOf(s) < 0; }), cat: "bible" },
        { t: "🌱 Christian Early Learning (2–6)", items: kEarly, cat: "learning" },
        { t: "🎵 Kids Worship & Songs", items: kSongs, cat: "bible" },
        { t: "🔬 Science, Math & Art", items: kLearn, cat: "learning" }
      ].concat(kExtra.map(function (x) { return { t: x[0], items: x[1], cat: "bible" }; }));
      C.filtered = function (cat) {
        if (cat === "superbook") return pvGrid("⭐ Superbook", kSb, "superbook") + pvRow("📖 More Bible Adventures", kStories.filter(function (s) { return kSb.indexOf(s) < 0; }).slice(0, 8));
        if (cat === "bible") return pvGrid("📖 Christian Bible Stories", kStories.concat(kBible).filter(function (s) { return kSb.indexOf(s) < 0; })) + pvRow("🎵 Kids Worship & Songs", kSongs);
        if (cat === "learning") return pvGrid("🌱 Christian Early Learning (2–6)", kEarly) + pvGrid("🔬 Science, Math & Art", kLearn);
        if (cat === "tagalog") return pvGroupHead("🇵🇭 Philippines · Filipino & Bisaya", "Full Superbook episodes in Filipino languages.") + pvRow("🇵🇭 Superbook Filipino", kSbTl, { key: "superbook-tagalog" }) + pvRow("🇵🇭 Superbook Bisaya", kSbBs, { key: "superbook-bisaya" });
        return "";
      };
      var kh = [byId(list, "kids-superbook"), kBible[0], byId(list, "kids-the-chosen-adventures"), byId(list, "kids-veggietales-official"), kBible[1]].filter(Boolean);
      C.hero = pvUniq(kh.concat(kStories)).slice(0, 5).map(function (s, i) { return { s: s, tag: i === 0 && /superbook/i.test(s.title) ? "Kids Favorite" : "Bible Story" }; });
    } else if (tier === "teen") {
      var tFaith = list.filter(function (s) { return s.row === "teen_faith"; });
      var tLife = list.filter(function (s) { return s.row === "teen_life"; });
      var tBible = bibleShelf("bible_stories");
      var tFight = comShelf("fighting"), tStreet = comShelf("streetqa"), tSerm = freshReplays();
      var tMusic = list.filter(function (s) { return s.row === "teen_music"; });
      C.pills = [["all", "All"], ["series", "Series"], ["stories", "Stories"], ["teachings", "Teachings"]];
      C.rows = [
        { t: "🔥 Teen Faith & Big Questions", items: tFaith, cat: "series" },
        { t: "📖 Epic Bible Stories", items: tBible, cat: "stories" },
        { t: "⚡ Clean Fun & Teen Life", items: tLife, cat: "series" },
        { t: "🎵 Teen Worship & Hip-Hop", items: tMusic, cat: "series" },
        { t: "🛡 What Are You Fighting?", items: tFight, cat: "teachings" },
        { t: "🎤 Street & Campus Q&A", items: tStreet, cat: "teachings" },
        { t: "⛪ Fresh Sermons & Teachings", items: tSerm, cat: "teachings" }
      ];
      C.filtered = function (cat) {
        if (cat === "series") return pvGrid("🔥 Teen Faith & Big Questions", tFaith) + pvGrid("⚡ Clean Fun & Teen Life", tLife) + pvGrid("🎵 Teen Worship & Hip-Hop", tMusic);
        if (cat === "stories") return pvGrid("📖 Epic Bible Stories", tBible);
        if (cat === "teachings") return pvGrid("⛪ Fresh Sermons & Teachings", pvUniq(tSerm.concat(tFight, tStreet)));
        return "";
      };
      var th = [byId(list, "teen-the-chosen"), tBible[0], byId(list, "teen-bibleproject"), byId(list, "teen-impact-video-ministries"), tFight[0]].filter(Boolean);
      C.hero = pvUniq(th.concat(tFaith)).slice(0, 5).map(function (s) { return { s: s, tag: /^bs-/.test(s.id) ? "Bible Story" : "Teen Series" }; });
    } else {
      var dmAll = Object.keys(D.dramaLocal).map(function (k) { return D.dramaLocal[k]; });
      var dmCat = function (c) { return dmAll.filter(function (x) { return x.category === c; }); };
      var marriage = dmCat("Marriage on the Edge"), money = dmCat("Money & Pressure"), betray = dmCat("Betrayed & Second Chance"), family = dmCat("Family Drama");
      var wholesome = dmCat("Wholesome Full Movies"), ai = dmCat("Cinematic AI Bible Movies & Stories");
      var tl = dmCat("Filipino Dramas & Movies"), fil = dmCat("Filipino Real-Life Stories");
      var dramas = pvUniq(marriage.concat(betray, money, family));
      var diaFilms = dmCat("Philippine Dialects");
      var bisFilm = diaFilms.filter(function (x) { return x.dialect === "bisaya"; }), moreFilms = diaFilms.filter(function (x) { return x.dialect !== "bisaya"; });
      var epic = pvEn(bibleShelf("bible_stories"));
      var sermons = freshReplays(), testi = row("testimonies"), fight = comShelf("fighting"), unexp = comShelf("unexpected"), street = comShelf("streetqa");
      var teachAll = pvEn(pvUniq(sermons.concat(testi, fight, unexp, street)));
      sermons = pvEn(sermons); testi = pvEn(testi); fight = pvEn(fight); unexp = pvEn(unexp); street = pvEn(street);
      var justNew = pvEn(row("new")), worship = row("worship").filter(function (s) { return !/^music-/.test(s.id); });
      var bibleMovies = row("stories").concat(row("animated"), row("jesus"));
      var tr = pvEn(((D.trends && D.trends.daily) || []).filter(function (x) { return x.k === "series" || x.k === "clip"; }).map(function (x) {
        var sid = x.sid || (x.k === "series" ? x.id : null); var s = list.find(function (y) { return y.id === sid; });
        return sid ? { id: sid, title: x.t, channel: x.by || (s && s.channel), poster: x.thumb || (s && s.poster), count: x.m || (s && s.count), row: s && s.row, part: x.k === "clip" ? Math.max(0, (x.n || 1) - 1) : 0 } : null;
      }).filter(Boolean));
      C.pills = [["all", "All"], ["dramas", "Dramas"], ["movies", "Full Movies"], ["ai", "AI Bible"], ["teachings", "Teachings"], ["world", "World"]];
      C.world = { tl: tl, fil: fil, bis: bisFilm, more: moreFilms };
      C.rows = [
        { t: "Top 10 Christian Dramas", items: dramas, cat: "dramas", rank: true, max: 10 },
        { t: "💍 Marriage on the Edge", items: marriage, cat: "dramas" },
        { t: "💔 Betrayed & Second Chances", items: betray, cat: "dramas" },
        { t: "💵 Money & Pressure", items: money, cat: "dramas" },
        { t: "👨‍👩‍👧 Family Drama", items: family, cat: "dramas" },
        { t: "🎬 Wholesome Full Movies", items: wholesome, cat: "movies" },
        { t: "✨ Cinematic AI Bible Movies & Stories", items: ai, cat: "ai" },
        { t: "📖 Epic Bible Stories", items: epic, cat: "ai" },
        { t: "⛪ Sermons, Testimonies & Teachings", items: teachAll, cat: "teachings" },
        { t: "🔥 Trending Today", items: tr, cat: "teachings" },
        { t: "🆕 Just Added", items: justNew, cat: "teachings", key: "just-added" },
        { t: "🎵 Worship", items: worship, cat: "teachings" }
      ];
      C.filtered = function (cat) {
        if (cat === "dramas") return pvGrid("💍 Marriage on the Edge", marriage) + pvGrid("💔 Betrayed & Second Chances", betray) + pvGrid("💵 Money & Pressure", money) + pvGrid("👨‍👩‍👧 Family Drama", family);
        if (cat === "movies") return pvGrid("🎬 Wholesome Full Movies", wholesome);
        if (cat === "ai") return pvGrid("✨ Cinematic AI Bible Movies & Stories", ai) + pvGrid("📖 Epic Bible Stories", epic) + (pvUniq(bibleMovies).length ? pvGrid("🎞 Bible & Movies", bibleMovies) : "");
        if (cat === "teachings") return pvGrid("⛪ Sermons & Teachings", sermons) + pvGrid("🙌 Testimonies", testi) + pvGrid("🛡 What Are You Fighting?", fight) + pvGrid("🎙 Unexpected Voices", unexp) + pvGrid("🎤 Street & Campus Q&A", street);
        if (cat === "world") return pvWorldHub(tl, fil, bisFilm, moreFilms);
        return "";
      };
      var pick = function (arr, id) { return byId(arr, id) || arr[0] || null; };
      var heroSrc = [
        [pick(marriage, "dm-BtqDuMF7VGA"), "Featured Drama"],
        [pick(wholesome, "dm-5p5CVviX1dE"), "Full Movie"],
        [pick(ai, "dm-nfpMvVE8LGU"), "AI Bible Film"],
        [epic[0], "Epic Bible Story"]
      ];
      C.hero = heroSrc.filter(function (x) { return x[0]; }).map(function (x) { return { s: x[0], tag: x[1] }; });
    }
    return C;
  }
  var PV_DIA = [["all", "All PH"], ["tagalog", "Filipino"], ["bisaya", "Bisaya"], ["ilocano", "Ilocano"], ["more", "More Dialects"]];
  function pvDiaBar(cur, attr) {
    return '<div class="pv-dia-bar" role="tablist">' + PV_DIA.map(function (p) { return '<button type="button" class="pv-dia-pill' + (p[0] === cur ? " on" : "") + '" data-' + attr + '="' + p[0] + '" aria-pressed="' + (p[0] === cur) + '">' + p[1] + "</button>"; }).join("") + "</div>";
  }
  function pvWorldHub(tl, fil, bis, more) {
    var d = PV.dia || "all";
    var tagalog = pvRow("Filipino Dramas & Movies", tl, { key: "tagalog-dramas" }) + pvRow("Filipino Real-Life Stories", fil, { key: "filipino-stories" });
    var bisaya = pvRow("Bisaya · The Jesus Film (Cebuano)", bis, { key: "bisaya-film" }) +
      '<div class="pv-links"><button type="button" class="pv-link" data-gobridge="music-bisaya">🎵 Bisaya Worship in Music <span>›</span></button><button type="button" class="pv-link" data-gobridge="live-ph">⛪ Cebuano &amp; Ilocano Sunday Services in Live <span>›</span></button></div>';
    var moreD = pvRow("More Dialects · Kapampangan & Waray", more, { key: "more-dialects" });
    var body = "";
    if (d === "tagalog") body = tagalog;
    else if (d === "bisaya") body = bisaya;
    else if (d === "ilocano") body = '<div class="pv-links"><p class="pv-note">Ilocano picks are worship songs and Sunday services.</p><button type="button" class="pv-link" data-gobridge="music-ilocano">🎵 Ilocano Worship in Music <span>›</span></button><button type="button" class="pv-link" data-gobridge="live-ph">⛪ Ilocano Sunday Services in Live <span>›</span></button></div>';
    else if (d === "more") body = moreD;
    else body = tagalog + bisaya + moreD;
    return '<section class="pv-world">' + pvGroupHead("🇵🇭 Philippines", "Filipino, Bisaya, Ilocano, Kapampangan & Waray · official channels only") + pvDiaBar(d, "pvdia") + body + "</section>";
  }
  function pvHeroMeta(s) {
    if (s.dramaMovie) {
      var bits = [];
      if (s.kind === "series_ep") bits.push("Full Episode"); else if (s.kind === "short_film") bits.push("Short Film"); else bits.push("Full Movie");
      if (s.durationSec) bits.push(pvMins(s.durationSec));
      bits.push("3 Clips + Full " + (s.kind === "series_ep" ? "Episode" : "Movie"));
      return bits.join(" · ");
    }
    var n = s.count || (s.episodes && s.episodes.length) || 0;
    return (s.channel || "") + (n ? (s.channel ? " · " : "") + n + " parts" : "");
  }
  /* TA-86 item 6: easier start. If this profile already started the featured Series, the hero offers Resume at that part. */
  function pvHeroResume(s) {
    try { var arr = LS.get(pvCwKey(), []); if (!Array.isArray(arr)) return 0; for (var i = 0; i < arr.length; i++) { var x = arr[i]; if (x && x.sid === s.id && (x.part | 0) > 0 && (!(x.total | 0) || (x.part | 0) < (x.total | 0) - 1)) return x.part | 0; } } catch (e) {}
    return 0;
  }
  function pvHeroHTML(hero) {
    if (!hero.length) return "";
    var idx = PV.hero % hero.length;
    return '<div class="pv-hero" id="pvHero" aria-roledescription="carousel">' + hero.map(function (h, i) {
      var s = h.s;
      return '<div class="pv-slide' + (i === idx ? " on" : "") + '" data-sid="' + esc(s.id) + '" data-part="0" data-row="' + esc(s.row || "") + '" data-hi="' + i + '" role="button" tabindex="0" aria-label="' + esc(s.title) + '">' +
        thumbImgHTML(pvPic(s), "pv-hero-img", i === idx) +
        '<div class="pv-hero-ov"><span class="pv-tag">' + esc(h.tag) + "</span><h3>" + esc(s.title) + '</h3><p class="pv-meta">' + esc(pvHeroMeta(s)) + "</p>" +
        '<span class="pv-cta" data-sid="' + esc(s.id) + '" data-part="' + pvHeroResume(s) + '">&#9654; ' + (pvHeroResume(s) ? 'Resume · Part ' + (pvHeroResume(s) + 1) : 'Watch Now') + '</span></div></div>';
    }).join("") +
      (hero.length > 1 ? '<button class="pv-hn pv-prev" type="button" data-pvnav="-1" aria-label="Previous featured">‹</button><button class="pv-hn pv-next" type="button" data-pvnav="1" aria-label="Next featured">›</button>' +
      '<div class="pv-dots">' + hero.map(function (h, i) { return '<button type="button" class="pv-dot' + (i === idx ? " on" : "") + '" data-pvdot="' + i + '" aria-label="Featured ' + (i + 1) + '"></button>'; }).join("") + "</div>" : "") + "</div>";
  }
  function pvContinue() {
    var arr = []; try { arr = LS.get(pvCwKey(), []); } catch (e) {}
    if (!Array.isArray(arr)) return [];
    var out = [];
    arr.forEach(function (x) {
      if (!x || !x.sid) return; var s = pvFind(x.sid); if (!s || s.musicTab) return;
      var c = Object.assign({}, s); c.__cwPart = x.part | 0; c.__cwTotal = x.total || s.count || (s.episodes && s.episodes.length) || 0; out.push(c);
    });
    return out.slice(0, 10);
  }
  function renderSeriesHome() {
    var el = $("#seriesHome");
    if (!D.ready) { el.innerHTML = '<div class="empty">Loading series…</div>'; ensureSecondaryData().then(function () { if (curTab === "series") renderSeriesHome(); }); return; }
    var C = pvCatalog(), tier = C.tier;
    if (PV.tier !== tier) { PV.tier = tier; PV.cat = "all"; PV.hero = 0; }
    if (!C.pills.some(function (p) { return p[0] === PV.cat; })) PV.cat = "all";
    var isSeriesTest = /[?&]seriestest=1/.test(location.search);
    if (isSeriesTest && window.JRSTV && window.JRSTV.mount) {
      var cwT = pvContinue();
      var fzT = fzEngine(C, tier);
      window.JRSTV.mount(el, { catalog: C, cw: cwT, top: fzT.top || [], pvFind: pvFind, pvPic: pvPic, getSeries: function (id) { return getSeries(id, P && P.kids); }, saveCw: pvCwSave });
      return;
    }
    var stBanner = isSeriesTest ? '<div class="st-banner"><div class="st-b-badge">SERIES TEST PREVIEW</div><h2>Premium Series Showcase</h2><p>Compare this redesigned Series layout with the live Series tab. Larger readable cards, quick topic jump, and zero clutter.</p><div class="st-b-acts"><a class="st-b-link" href="/app/#series">Back to live Series</a></div></div>' : "";
    var bar = stBanner + '<nav class="pv-bar' + (isSeriesTest ? ' st-bar' : '') + '" aria-label="Series categories">' + C.pills.map(function (p) { return '<button class="pv-pill' + (p[0] === PV.cat ? " on" : "") + '" type="button" data-pvcat="' + p[0] + '" aria-pressed="' + (p[0] === PV.cat) + '">' + esc(p[1]) + "</button>"; }).join("") + "</nav>";
    var body = "";
    if (PV.cat === "all") {
      var cw = pvContinue();
      var FZ = fzEngine(C, tier);
      /* TA-71 visual fix: every title appears AT MOST ONCE across the visible rows on All (hero slides count too). */
      var seenAll = {};
      FZ.hero.forEach(function (h) { if (h && h.s) seenAll[h.s.id] = 1; });
      var take = function (items, n, min) {
        var out = [];
        pvUniq(items).forEach(function (x) { if (out.length < n && !seenAll[x.id]) { seenAll[x.id] = 1; out.push(x); } });
        return out.length >= (min || 1) ? out : [];
      };
      var topItems = [];
      if (FZ.top) {
        if (tier === "adult") {
          var dmA = Object.keys(D.dramaLocal).map(function (k) { return D.dramaLocal[k]; }).filter(function (x) { return x && !x.lang; });
          var buckets = ["Marriage on the Edge", "Betrayed & Second Chance", "Money & Pressure", "Family Drama", "Wholesome Full Movies", "Cinematic AI Bible Movies & Stories"].map(function (c, bi) {
            return fzRotate(dmA.filter(function (x) { return x.category === c; }), "top10|" + fzWeek() + "|" + bi);
          });
          var quota = [2, 2, 2, 2, 1, 1], mix = [];
          for (var pass = 0; pass < 2; pass++) buckets.forEach(function (b, bi) { if (pass < quota[bi] && b.length) mix.push(b.shift()); });
          buckets.forEach(function (b) { mix = mix.concat(b); });
          topItems = take(mix.concat(FZ.top), 10, 5);
        } else topItems = take(FZ.top, 10, 3);
        /* live signals can reorder, but never let a title already shown above lead the row twice in a row visually */
      }
      var byw = fzBecause(C);
      if (byw) {   /* dedupe Because You Watched against hero */
        var tmp = document.createElement("div"); tmp.innerHTML = byw;
        var keepIds = []; [].forEach.call(tmp.querySelectorAll("[data-sid]"), function (b) { if (!seenAll[b.dataset.sid]) { seenAll[b.dataset.sid] = 1; keepIds.push(b.dataset.sid); } });
        var srcItems = keepIds.map(function (id) { return pvFind(id); }).filter(Boolean);
        var h4 = tmp.querySelector("h4");
        byw = srcItems.length >= 3 ? pvRow(h4 ? h4.textContent : "Because You Watched", srcItems, { key: "because-watched" }) : "";
      }
      var freshItems = take(FZ.fresh, 8, 3);
      var comingItems = take(FZ.coming, 4, 2);
      var lastItems = take(FZ.last, 6, 3);
      body = '<div class="fz-mood" data-mood="' + FZ.mood.key + '"><span class="fz-mood-k">' + esc(FZ.mood.label) + '</span><span class="fz-mood-s">' + esc(FZ.mood.sub) + "</span></div>" +
        pvHeroHTML(FZ.hero) + (cw.length ? pvRow("Continue Watching", cw, { cw: true, key: "continue" }) : "") + byw +
        fzRow("✨ New This Week", freshItems, "new", function () { return "NEW"; }, "new-week") +
        (topItems.length ? pvRow("Top 10 " + (tier === "adult" ? "Christian Dramas & Movies" : "This Week"), topItems, { rank: true, max: 10, key: "top10" }) : "") +
        fzComingRow(comingItems) +
        fzRow("✨ Hidden Gems", lastItems, "gem", function () { return "Hidden Gem"; }, "hidden-gems", "This week's finds") +
        C.rows.filter(function (r) { return !r.rank && r.key !== "just-added"; }).map(function (r) {
          var rest = pvUniq(r.items).filter(function (x) { return !seenAll[x.id]; });
          rest.forEach(function (x) { seenAll[x.id] = 1; });
          return rest.length ? pvRow(r.t, rest, { see: r.cat, max: r.max, key: r.key }) : "";
        }).join("");
    } else {
      body = '<div class="pv-filtered" data-cat="' + esc(PV.cat) + '">' + C.filtered(PV.cat) + "</div>";
    }
    if (!body.replace(/<div class="pv-filtered"[^>]*><\/div>/, "")) body = '<div class="empty">Nothing here yet.</div>';
    try {   /* Build 1231b: "Top 10 in <Country>" Series row ONLY on the separate test view ?seriestest=1 (live Series tab unchanged) */
      if (seriesTestOn() && top10Adult() && PV.cat === "all") {
        if (!TOP.loaded) top10Load();
        var t10 = [], t10seen = {};
        (TOP.items || []).forEach(function (it) {
          if (t10.length >= 10 || !it || !it.id) return;
          var sid = String(it.id), m = /^(?:s|cs|bs):(.+):(\d+)$/.exec(sid); if (m) sid = m[1];
          var sx = null; try { sx = pvFind(sid); } catch (e) {}
          if (!sx || t10seen[sx.id] || !top10English(sx)) return;
          t10seen[sx.id] = 1; t10.push(sx);
        });
        if (t10.length < 10) {
          var cat = null; try { cat = seriesList(); } catch (e) {}
          (cat || []).forEach(function (sx) { if (t10.length < 10 && sx && !t10seen[sx.id] && top10English(sx)) { t10seen[sx.id] = 1; t10.push(sx); } });
        }
        if (t10.length) body = pvRow(top10Label(), t10, { rank: true, max: 10, key: "top10-country-test" }) + body;
      }
    } catch (eT10) {}
    var html = bar + '<div class="pv-body">' + body + "</div>";
    el.classList.add("pv-on");
    if (html !== el.__jrHtml) {
      var keepBar = el.querySelector(".pv-bar"), keepBarX = keepBar ? keepBar.scrollLeft : 0;
      var sameCat = el.dataset.pvstate === PV.cat + tier + (PV.dia || "all"), keepY = sameCat ? el.scrollTop : 0;
      var keepX = sameCat ? [].map.call(el.querySelectorAll(".shelf-row"), function (r) { return r.scrollLeft; }) : [];
      el.__jrHtml = html; el.innerHTML = html; el.dataset.pvstate = PV.cat + tier + (PV.dia || "all");
      var nb = el.querySelector(".pv-bar"); if (nb && keepBarX) nb.scrollLeft = keepBarX;
      [].forEach.call(el.querySelectorAll(".shelf-row"), function (r, i) { if (keepX[i]) r.scrollLeft = keepX[i]; });
      el.scrollTop = keepY;
    }
    pvHeroAuto();
  }
  function pvHeroShow(i) {
    var h = $("#pvHero"); if (!h) return;
    var slides = h.querySelectorAll(".pv-slide"), dots = h.querySelectorAll(".pv-dot"); if (!slides.length) return;
    PV.hero = ((i % slides.length) + slides.length) % slides.length;
    [].forEach.call(slides, function (s, k) { s.classList.toggle("on", k === PV.hero); });
    [].forEach.call(dots, function (d, k) { d.classList.toggle("on", k === PV.hero); });
  }
  function pvHeroAuto() {
    clearInterval(PV.timer);
    PV.timer = setInterval(function () {
      if (curTab !== "series" || document.hidden || PV.cat !== "all") return;
      var h = $("#pvHero"); if (!h || h.matches(":hover")) return;
      pvHeroShow(PV.hero + 1);
    }, 7000);
  }
  (function () {
    var el = $("#seriesHome");
    el.addEventListener("click", function (e) {
      if (PV.swiped && Date.now() - PV.swiped < 400) { PV.swiped = 0; return; }
      if (HS.swiped && Date.now() - HS.swiped < 450) { HS.swiped = 0; return; }
      var dp = e.target.closest("[data-pvdia]");
      if (dp) { PV.dia = dp.dataset.pvdia || "all"; renderSeriesHome(); return; }
      var sv = e.target.closest("[data-fzsave]");
      if (sv) {
        var sid = sv.dataset.fzsave, arr = fzSaved(), on = arr.indexOf(sid) >= 0;
        arr = on ? arr.filter(function (x) { return x !== sid; }) : [sid].concat(arr).slice(0, 40);
        try { LS.set(fzSaveKey(), arr); } catch (er) {}
        sv.classList.toggle("on", !on); sv.textContent = on ? "🔖 Save" : "✓ Saved"; sv.setAttribute("aria-pressed", String(!on));
        if (!on) { try { var ml = LS.get("jr_mylist_" + ((P && P.id) || "x"), []); if (Array.isArray(ml) && ml.indexOf(sid) < 0) { ml.unshift(sid); LS.set("jr_mylist_" + ((P && P.id) || "x"), ml.slice(0, 100)); } } catch (er2) {} }
        return;
      }
      var gb = e.target.closest("[data-gobridge]");
      if (gb) { var g = gb.dataset.gobridge; if (g === "live-ph") { LIVEF.pick = "ph"; switchTab("live"); } else { MT.chip = "ph"; MT.dia = g === "music-ilocano" ? "ilocano" : "bisaya"; switchTab("music"); } return; }
      var pill = e.target.closest(".pv-pill[data-pvcat], .pv-see[data-pvcat]");
      if (pill) { PV.cat = pill.dataset.pvcat || "all"; el.__jrHtml = ""; renderSeriesHome(); el.scrollTop = 0; var on = el.querySelector(".pv-pill.on"); var bar = on && on.parentElement; if (bar) try { bar.scrollTo({ left: Math.max(0, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2), behavior: "smooth" }); } catch (er) {}   /* never scroll #seriesHome sideways */ return; }
      var nav = e.target.closest("[data-pvnav]"); if (nav) { pvHeroShow(PV.hero + (+nav.dataset.pvnav)); return; }
      var dot = e.target.closest("[data-pvdot]"); if (dot) { pvHeroShow(+dot.dataset.pvdot); return; }
      var b = e.target.closest("[data-sid]"); if (b) openFromCard(b, false);
    });
    el.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("pv-slide")) { e.preventDefault(); openFromCard(e.target, false); } });
    /* TA-73b: Series hero swipe now handled by the shared pointer-event handler (HS) below */

  })();

  /* ---------- Search + voice ---------- */
  function renderSearchHome() {
    $("#addChBtn").classList.remove("fb-hide");
    var chips = P.kids ? ["David", "Noah", "Jesus", "Moses", "Daniel", "Worship songs"] : isTeen() ? ["Forgiveness", "Anxiety", "Peace", "BibleProject", "Christian rock", "Worship"] : ["Forgiveness", "Anxiety", "Peace", "Kids Bible Stories", "Healing", "Worship", "Christian rock", "Prayer", "Hope"];
    $("#chips").innerHTML = chips.map(function (c) { return '<button type="button">' + esc(c) + "</button>"; }).join("");
    $("#addChBtn").classList.toggle("hidden", !!P.kids);
    $("#q").placeholder = P.kids ? "Search Bible stories…" : isTeen() ? "Search Bible questions, teen talks, music…" : "Search Jesus, worship, Christian rock, dance…";
    if (!$("#q").value) $("#results").innerHTML = '<div class="empty">' + (P.kids ? "Tap 🎤 and say a Bible story!" : "Tap 🎤 to search with your voice") + "</div>";
  }
  /* ---------- TA-39 (?v=1217x): music / genre Search stays Christian music ----------
   * A genre query (metal, rock, hard rock, dance, edm, hip hop, rap, pop, worship, music, songs, band, punk, acoustic, folk, gospel ...)
   * shows the matching curated Christian music tracks first, asks the live server search with "christian" added, and drops off-topic
   * hits (metal detecting, gaming, dance trends, "rock god" clips, devotionals that only say "my rock"...). Kids search is unchanged. */
  var MUSIC_Q = /^(?:christian\s+)?(?:music|songs?|band|worship(?:\s+(?:songs?|music))?|metal|heavy\s+metal|christian\s+metal|rock|hard\s*rock|hardrock|punk|dance|edm|electronic|house|hip\s*hop|hiphop|rap|pop|acoustic|folk|gospel|rave|techno|hardstyle|trance|dubstep|dance\s*party|party|workout|gym|cardio|concerts?|albums?)(?:\s+(?:music|songs?|mix|mixes))?$/i;
  function isMusicQ(q) { return !(P && P.kids) && MUSIC_Q.test(String(q || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim()); }
  function musicLiveQ(q) { return isMusicQ(q) && !/christian/i.test(q) ? "christian " + String(q).trim() : q; }
  var MUS_GENRE = /\b(rock|metal|metalcore|hardcore|punk|dance|edm|house|electronic|electro|rave|techno|hardstyle|hip ?hop|hiphop|rap|pop|worship|songs?|music|band|acoustic|folk|gospel|praise|lyrics?|sing(?:s|ing|er)?|choir|hymns?|anthem|remix|dj|guitar|drums?|beats?|cover)\b|#\w*(rock|metal|worship|music|song|dance|rap|edm)/i;
  var MUS_ART = /skillet|thousand foot|\btfk\b|disciple|demon ?hunter|stryper|\bp\.?o\.?d\b|flyleaf|switchfoot|needtobreathe|third day|capital kings|forrest frank|toby ?mac|tauren wells|gawvi|lecrae|\bhulvey\b|brandon lake|phil wickham|josiah queen|elevation|lauren daigle|crowder|hillsong|bethel|casting crowns|mercyme|chris tomlin|andy mineo|social club|petra|newsboys|audio ?adren|kutless|hawk nelson|pillar|project 86|august burns|wolves at the gate|fit for a king|oh sleeper|jesus culture|maverick|passion|kari jobe|for king|sidewalk prophets|jeremy camp|matthew west|zach williams|anne wilson|cody carnes|chandler moore|naomi raine|family force|\bnf\b|kj-?52|reach records|solid state|tooth & nail|gotee|provident|capitol cmg|vevo|red - topic|redvevo/i;
  var MUS_FAITH = /\b(jesus|christ|christian\w*|god|bible|biblical|pastor|church|faith|gospel|lord|holy|worship|praise|amen|scripture|psalm\w*|yahusha|yeshua|yah)\b/i;
  var MUS_OFF = /detector\w*|detecting|metalwork\w*|\bmetallica\b|metallic|coffin|which metal|gold metal|\bmeta\b|meta[- ]?narrative|meta glasses|roblox|minecraft|tiny universe|morph world|\bgames?\b|gaming|video game|\bscp\b|judas priest|kid rock|joe rogan|the ?voice\b|blind audition|funko|unboxing|pop the balloon|dating show|hard rock cafe|rock crawl|offroad|off-road|\bkrx|\brust\b|leggings|workout|pop-?up|\bkpop\b|demon hunters|huntrix|king of pop|michael ?jackson|\bcrafts?\b|\bdiy\b|\breaction|rate my|is it a sin|good or evil|\bvs\.?\b|versus|\btrends?\b|challenge|compilation|jingle bell|rudiment|mahadev|odissi|\bshiva\b|seal pop|pop the tyre|podcast|interview|#edit\b|\bedits?\b|\bai\b|\bdreamtrack|artwork|wall art|home decor|bible find|hidden family|translation bible|accelerated|left ear|physical media|comedy|look like jesus|mid show|does this to it|means in the bible|hidden meaning|still stands|saved thousands|chose this rock|rivers out of rock|higher rock|anime|rock creek|\bchrisean|pope leo|god of war|bloodpop|praypop|popcaan|need prayer|needs prayer|bon jovi|emoji|scripture short|danced|got kicked|surprised u|why get rock|rock stuck|dance bible|printed|decor/i;
  var MUS_GOD = /\b(rock|metal|pop|dance) god\b|\brock star\b|\brock hero\b|god in \d+ seconds/i;
  var MUS_ROCKWORD = /\b(the|my|our|your|his|a|this) rock\b|rock of ages|rock and (my )?fortress|rock higher|higher than i|solid rock|rock i stand on|build your life on the rock|jesus'? rock/i;
  var MUS_MUSICWORD = /\b(songs?|music|worship|lyrics?|hymns?|band|rock version|christian rock|gospel|praise|sing\w*|anthem|cover|album)\b/i;
  var MUS_FAM = {
    rock: /\brock|metal|punk|hardcore|\balternative\b|skillet|thousand foot|\btfk\b|disciple|demon ?hunter|stryper|p\.?o\.?d\b|flyleaf|switchfoot|needtobreathe|third day|petra|newsboys|kutless|audio ?adren|pillar|august burns|wolves at the gate|fit for a king|oh sleeper|project 86|red - topic|redvevo/i,
    dance: /\bdance|\bedm\b|electronic|\bhouse\b|remix|\brave\b|techno|hardstyle|trance|capital kings|forrest frank|toby ?mac|tauren wells|gawvi|andy mineo|family force|matthew parker|\blz7\b|gui brazil|neon feather|david thulin|flubbel|andy hunter/i,
    hiphop: /hip ?hop|hiphop|\brap\b|lecrae|hulvey|gawvi|reach records|andy mineo|social club|kj-?52|\bnf\b/i,
    pop: /\bpop\b|forrest frank|toby ?mac|tauren wells|gawvi|capital kings/i,
    worship: /worship|praise|hymn|brandon lake|phil wickham|josiah queen|elevation|lauren daigle|crowder|hillsong|bethel|jesus culture|maverick|passion/i
  };
  function musicFam(q) {
    var m = String(q || "").toLowerCase();
    if (/metal|rock|punk/.test(m)) return "rock";
    if (/dance|edm|electronic|house|rave|techno|hardstyle|trance|dubstep|party/.test(m)) return "dance";
    if (/hip ?hop|rap/.test(m)) return "hiphop";
    if (/\bpop\b/.test(m)) return "pop";
    if (/worship|gospel/.test(m)) return "worship";
    return "";
  }
  function musicHitOk(v, q) {
    if (!v) return false;
    if (v.music) return true;
    var hay = ((v.t || "") + " " + (v.a || "") + " " + (v.series || "") + " " + (v.tags || []).join(" ")).replace(/\s+/g, " ");
    if (AI_MUSIC_CH.test(hay) || MUS_OFF.test(hay) || MUS_GOD.test(hay)) return false;
    if (MUS_ROCKWORD.test(hay) && !MUS_MUSICWORD.test(hay.replace(MUS_ROCKWORD, " "))) return false;
    if (!(MUS_GENRE.test(hay) || MUS_ART.test(hay) || /^music-/.test(v.sid || v.id || ""))) return false;
    if (v.live && !MUS_FAITH.test(hay) && !MUS_ART.test(hay)) return false;
    var fam = musicFam(q != null ? q : SQ.q);
    if (fam && !MUS_FAM[fam].test(hay + " " + (v.g || "") + " " + (v.theme || ""))) return false;   /* "hard rock" keeps rock/metal, not unrelated worship/EDM */
    return true;
  }
  var TOPIC_VERSES = [
    { re: /\b(forgiv\w*|pardon|mercy)\b/i, label: "Forgiveness", ref: "Ephesians 4:32", text: "Be kind to one another, tender hearted, forgiving each other, just as God also in Christ forgave you." },
    { re: /\b(anxiet\w*|anxious|worr\w*|stress\w*|panic)\b/i, label: "Anxiety & Worry", ref: "Philippians 4:6-7", text: "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus." },
    { re: /\b(peace|calm|rest|sleep)\b/i, label: "Peace", ref: "John 14:27", text: "Peace I leave with you. My peace I give to you; not as the world gives, I give to you. Don’t let your heart be troubled, neither let it be fearful." },
    { re: /\b(hope|future|discourag\w*)\b/i, label: "Hope", ref: "Jeremiah 29:11", text: "For I know the thoughts that I think toward you, says the LORD, thoughts of peace, and not of evil, to give you hope and a future." },
    { re: /\b(fear\w*|afraid|scared|courage)\b/i, label: "Courage over Fear", ref: "Isaiah 41:10", text: "Don’t you be afraid, for I am with you. Don’t be dismayed, for I am your God. I will strengthen you. Yes, I will help you." },
    { re: /\b(heal\w*|sick\w*|health|pain)\b/i, label: "Healing", ref: "Psalm 147:3", text: "He heals the broken in heart, and binds up their wounds." },
    { re: /\b(grief|griev\w*|loss|mourn\w*|sad\w*|depress\w*|lonely)\b/i, label: "Comfort", ref: "Psalm 34:18", text: "The LORD is near to those who have a broken heart, and saves those who have a crushed spirit." },
    { re: /\b(strength|strong|tired|weary|endur\w*)\b/i, label: "Strength", ref: "Isaiah 40:31", text: "Those who wait for the LORD will renew their strength. They will mount up with wings like eagles." },
    { re: /\b(marriage|husband|wife|family)\b/i, label: "Marriage & Love", ref: "1 Corinthians 13:4-5", text: "Love is patient and is kind. Love doesn’t envy. Love doesn’t brag, is not proud, doesn’t behave itself inappropriately, doesn’t seek its own way." },
    { re: /\b(pray\w*)\b/i, label: "Prayer", ref: "1 Thessalonians 5:16-18", text: "Always rejoice. Pray without ceasing. In everything give thanks, for this is the will of God in Christ Jesus toward you." },
    { re: /\b(faith|trust|believ\w*)\b/i, label: "Faith", ref: "Hebrews 11:1", text: "Now faith is assurance of things hoped for, proof of things not seen." },
    { re: /\b(salvation|saved|gospel|eternal)\b/i, label: "Salvation", ref: "John 3:16", text: "For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life." },
    { re: /\b(jesus|christ)\b/i, label: "Jesus", ref: "John 14:6", text: "Jesus said to him, “I am the way, the truth, and the life. No one comes to the Father, except through me.”" }
  ];
  function searchTopicVerse(q) {
    var s = String(q || "").trim();
    if (!s) return null;
    for (var i = 0; i < TOPIC_VERSES.length; i++) if (TOPIC_VERSES[i].re.test(s)) return TOPIC_VERSES[i];
    return null;
  }
  /* TA-86 item 2: Tagalog / Filipino is OPT-IN only. English stays the default worldwide; never chosen by country or IP.
   * Stored per profile on this device: "tl" = keep showing Tagalog. */
  var TL_QUERY_RE = /\b(tagalog|pilipino|filipino|filipina|pinoy|pilat|bisaya|cebuano|ilocano|kapampangan)\b/i;
  function langKey() { return "jr_lang_" + ((P && P.id) || "dad"); }
  function tlOptIn() { try { return tlAllowedProfile() && langPref() === "tl"; } catch (e) { return false; } }
  function langPref() { var v = LS.get(langKey(), "en"); return /^(tl|bisaya|ilocano|kapampangan|es|te|hi)$/.test(v) ? v : "en"; }   /* Build 1231b: language packs */
  function setLangPref(v) { var nv = /^(tl|bisaya|ilocano|kapampangan|es|te|hi)$/.test(v) ? v : "en"; LS.set(langKey(), nv); try { document.dispatchEvent(new CustomEvent("jr-lang-change", { detail: { lang: nv } })); } catch (e) {} }
  function tlAllowedProfile() { return !(P && P.kids); }
  function isTlItem(x) { if (!x) return false; if (x.lang === "tl" || x.dialect || x.lang === "bisaya" || x.lang === "ceb") return true; return /\b(tagalog|filipino|pinoy|pilipino|bisaya|ilocano|cbn asia)\b/i.test((x.title || x.t || "") + " " + (x.channel || x.a || "") + " " + (x.category || "")); }
  function tlSectionHTML(q) {
    var list = [], seen = {};
    var add = function (x, kind) { if (!x || seen[x.id]) return; seen[x.id] = 1; list.push({ x: x, kind: kind }); };
    var ql = q.toLowerCase().trim();
    Object.keys(D.dramaLocal).forEach(function (k) { var x = D.dramaLocal[k]; if (x && isTlItem(x)) add(x, "series"); });
    ["kids-superbook-tagalog"].forEach(function (id) { if (D.kidLocal[id] && (P && P.kids)) add(D.kidLocal[id], "series"); });
    if (D.teenLocal["mt-tagalog-worship"] && !P.kids) add(D.teenLocal["mt-tagalog-worship"], "series");
    /* titles matching the query first (e.g. "pilat" -> Pilat), then the rest of the Filipino shelf */
    var words = ql.split(/\s+/).filter(function (w) { return !TL_QUERY_RE.test(w); });
    var score = function (o) { var t = String(o.x.title || o.x.t || "").toLowerCase(); var sc = 0; if (ql === "pilat" && /^pilat\b/.test(t)) sc += 100; words.forEach(function (w) { if (t.indexOf(w) >= 0) sc += 10; }); return sc; };
    list = list.map(function (o, i) { return [o, i, score(o)]; }).sort(function (a, b) { return (b[2] - a[2]) || (a[1] - b[1]); }).map(function (p) { return p[0]; });
    if (!list.length) return "";
    return '<section class="tl-sec" data-tl-sec="1"><h5>🇵🇭 Tagalog &amp; Filipino</h5><div class="shelf-row" style="padding:0">' + list.slice(0, 16).map(function (o) { return cardHTML(o.x); }).join("") + "</div></section>";
  }
  function tlAskHTML() {
    if (!tlAllowedProfile() || langPref() === "tl" || LS.get(langKey() + "_asked", false)) return "";
    return '<div class="tl-ask" id="tlAsk" role="status"><span>Keep showing Tagalog?</span><button type="button" data-tl="yes">Yes</button><button type="button" data-tl="no">No</button></div>';
  }
  function runSearchLocal(q) {
    q = String(q || "").trim(); var el = $("#results"); if (!q) return renderSearchHome();
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var hit = function (tx) { tx = tx.toLowerCase(); return words.every(function (w) { return tx.indexOf(w) >= 0; }); };
    var ser = seriesList().filter(function (s) { return hit(s.title + " " + s.channel + " " + (s.desc || "") + " " + (s.row || "")); }).slice(0, 10);
    var reels = reelPool().filter(function (v) { return okForProfile(v, true) && hit(v.t + " " + v.a + " " + v.theme + " " + (v.g || "")); }).slice(0, 30);
    if (!P.kids && !isTeen()) {   /* TA-68: dramas & movies (incl. Tagalog shelf) discoverable in Search for adult profiles */
      var dmHit = Object.keys(D.dramaLocal).map(function (k) { return D.dramaLocal[k]; }).filter(function (x) { return hit(x.title + " " + x.channel + " " + (x.category || "") + " " + (x.summary || "") + (x.lang === "tl" ? " tagalog filipino pinoy" : "")); });
      if (dmHit.length) { var haveS = {}; ser.forEach(function (x) { haveS[x.id] = 1; }); ser = dmHit.filter(function (x) { return !haveS[x.id]; }).concat(ser).slice(0, 16); }
    }
    if (!P.kids && !isTeen()) reels = reels.concat(D.clips.filter(function (c) { return okForProfile(c, true) && hit(c.t + " " + c.series + " " + c.a + " " + c.tags.join(" ")); })).slice(0, 36);
    if (isMusicQ(q)) {   /* TA-39: curated Christian music first, then other genuinely-music matches */
      var mq = q.toLowerCase().replace(/\s+/g, " ").trim().replace(/^christian\s+/, "").replace(/\s+(music|songs?)$/, "");
      var alias = { metal: "metal rock", "heavy metal": "metal rock", "hard rock": "rock", hardrock: "rock", hiphop: "hip hop", rap: "hip hop", songs: "", song: "", music: "", band: "", edm: "dance pop", electronic: "dance", house: "dance", dance: "dance pop" };
      var gw = (alias[mq] != null ? alias[mq] : mq).split(" ").filter(Boolean);
      var mtq = mq.replace(/\s+(mix|mixes)$/, "");
      var chipFor = /workout|gym|cardio/.test(mtq) ? "workout" : /rave|techno|hardstyle|trance|dubstep/.test(mtq) ? "rave" : /party/.test(mtq) ? "party" : /concert/.test(mtq) ? "concerts" : /album/.test(mtq) ? "albums" : /metal|rock|punk/.test(mtq) ? "rock" : /dance|edm|electronic|house|pop/.test(mtq) ? "dance" : /hip ?hop|rap/.test(mtq) ? "hiphop" : /worship|gospel/.test(mtq) ? "worship" : "";
      var mus = (P.kids ? [] : D.music).filter(function (m) { return okForProfile(m, true) && (!gw.length || (mq === "hip hop" || mq === "hiphop" || mq === "rap" ? m.g === "hip hop" : mq === "worship" || mq === "gospel" ? m.g === "worship" : gw.some(function (w) { return m.g.indexOf(w) >= 0; }))); });
      if (!P.kids && D.mtSearch.length) {   /* TA-40: official Music tab tracks (incl. rave / techno / dance party / workout) */
        var extra = D.mtSearch.filter(function (m) { return !chipFor || m.g === chipFor || (m.mtChips || []).indexOf(chipFor) >= 0 || (chipFor === "dance" && /pop|edm/.test(m.g)) || (chipFor === "rave" && /edm/.test(m.g)); });
        if (chipFor === "rave" || chipFor === "concerts") extra = extra.filter(function (m) { return m.g === "rave" || m.g === "techno"; }).concat(extra.filter(function (m) { return !(m.g === "rave" || m.g === "techno"); }));
        mus = (chipFor === "rave" || chipFor === "party" || chipFor === "concerts" || chipFor === "albums") ? extra.concat(mus) : mus.concat(extra);
      }
      var mh = {}; mus = mus.filter(function (m) { if (mh[m.v]) return false; mh[m.v] = 1; return true; });
      reels = mus.concat(reels.filter(function (v) { return !mh[v.v] && musicHitOk(v, q); }));
      ser = ser.filter(function (s) { return /^music-/.test(s.id) || /music|worship|rock|song/i.test(s.title + " " + s.channel); });
    }
    reels.forEach(function (v) { v.lanes = lanesOf(v); v.tier = v.type === "clip" ? 1 : tierOf(v); });
    searchHits = reels;
    searchHits = reels;
    var sv = searchTopicVerse(q);
    var tlSec = "";
    /* TA-86 follow-up: default Search stays English. Spanish/other-language series and clips stay out unless this person opted into Tagalog and the item is Tagalog/Filipino. */
    if (!TL_QUERY_RE.test(q)) {
      var keepEn = function (x) { try { if (tlOptIn() && isTlItem(x)) return true; } catch (e) {} return !pvIsNonEn(x) && !reelNonEnDeep({ t: x.title || x.t, a: x.channel || x.a, series: x.series, lang: x.lang, dialect: x.dialect, ph: x.ph }); };
      ser = ser.filter(keepEn); reels = reels.filter(keepEn);
    }
    if (TL_QUERY_RE.test(q) && tlAllowedProfile()) {
      tlSec = tlSectionHTML(q);
      if (tlSec) {
        /* Filipino titles go in the Tagalog section at the top; Pontius Pilate and other English matches stay below */
        var tlIds = {}; Object.keys(D.dramaLocal).forEach(function (k) { if (isTlItem(D.dramaLocal[k])) tlIds[k] = 1; });
        ser = ser.filter(function (x) { return !tlIds[x.id]; });
        tlSec += tlAskHTML();
      }
    }
    var vCard = sv ? '<button class="sr-verse" type="button" data-sr-ref="' + esc(sv.ref) + '"><div class="srv-k">📖 Scripture for ' + esc(sv.label) + '</div><div class="srv-t">“' + esc(sv.text) + '”</div><div class="srv-r">' + esc(sv.ref) + ' · Read chapter ›</div></button>' : "";
    el.innerHTML = tlSec + vCard + (ser.length ? '<h5>Series</h5><div class="shelf-row" style="padding:0">' + ser.map(function (s) { return cardHTML(s); }).join("") + "</div>" : "") +
      (reels.length ? "<h5>Reels</h5>" + reels.map(function (v, i) { return '<button class="rrow" type="button" data-r="' + i + '"><img alt="" loading="lazy" src="' + esc(thumbOf(v.v)) + '"><div><b>' + esc(dispTitle(v.t)) + "</b><span>" + esc(v.a) + (v.type === "clip" ? " · Part " + v.n + " of " + (dmSeriesOf(v.sid) && v.m > 1 ? v.m - 1 : v.m) : "") + "</span></div></button>"; }).join("") : "") ||
      "";
  }
  var searchHits = [];
  $("#results").addEventListener("click", function (e) {
    var sv = e.target.closest("[data-sr-ref]"); if (sv) { openReader(sv.dataset.srRef); return; }
    var c = e.target.closest(".vcard"); if (c) return openFromCard(c, false);
    var r = e.target.closest("[data-r]"); if (r) openList(searchHits.slice(), +r.dataset.r, "Search · " + $("#q").value.trim(), null);
  });
  $("#chips").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { $("#q").value = b.textContent; runSearch(b.textContent); } });
  var qT = 0; $("#q").addEventListener("input", function () { clearTimeout(qT); qT = setTimeout(function () { runSearch($("#q").value); }, 250); });
  $("#q").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); runSearch($("#q").value); $("#q").blur(); } });
  var rec = null;
  $("#micBtn").addEventListener("click", function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast("Voice search isn't available in this browser. Type instead ✍️", 2600); $("#q").focus(); return; }
    if (rec) { try { rec.stop(); } catch (e) {} return; }
    rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.maxAlternatives = 1;
    var stopUI = function () { rec = null; $("#micBtn").classList.remove("live"); $("#listening").classList.add("hidden"); };
    rec.onresult = function (e) { var r = e.results[e.results.length - 1]; $("#q").value = r[0].transcript; if (r.isFinal) runSearch(r[0].transcript); };
    rec.onerror = function (e) { if (e.error === "not-allowed") toast("Allow the microphone to use voice search"); };
    rec.onend = stopUI;
    try { rec.start(); $("#micBtn").classList.add("live"); $("#listening").classList.remove("hidden"); } catch (e) { stopUI(); }
  });


  /* ---------- TA-33 (?v=1217r): branded profile avatars (JesusReels logo + gold emblem set), no OS emojis for new profiles ---------- */
  var AV_SVG = {
    cross: '<path d="M12 3v18M6.5 8.5h11"/>',
    bible: '<path d="M12 6.5C10 5 7.5 4.6 4 5v13c3.5-.4 6 0 8 1.5 2-1.5 4.5-1.9 8-1.5V5c-3.5-.4-6 0-8 1.5z"/><path d="M12 6.5v13"/>',
    dove: '<path d="M3.5 12.5c3-.3 5-1.6 6.3-3.6C11 6.8 12.6 5.5 15 5.5c1.6 0 2.8.7 3.4 1.8l2.6.9-2.2 1.1c-.2 4.6-3.4 7.7-7.8 7.7-2.6 0-4.9-1-6.5-2.6z"/><path d="M10.5 10.5c1.2 1.6 3 2.4 5 2.2"/><path d="M19.5 18.5h-4"/>',
    crown: '<path d="M4 17.5 3 7.5l5 4L12 5l4 6.5 5-4-1 10z"/><path d="M5 20h14"/>',
    fish: '<path d="M3 12c3.2-4.6 8.4-5.6 12.6-2.6L21 5.5v13l-5.4-3.9C11.4 17.6 6.2 16.6 3 12z"/><circle cx="8" cy="11" r=".6" fill="currentColor"/>',
    pray: '<path d="M12 3.2c-1.1 1.9-1.9 4.3-1.9 6.6v6.4c0 1.6.8 3 1.9 3.8 1.1-.8 1.9-2.2 1.9-3.8V9.8c0-2.3-.8-4.7-1.9-6.6z"/><path d="M10.1 11.2c-1.6.3-3 1.5-3.3 3.3l-.6 3c-.3 1.6.8 3 2.4 3h1.5"/><path d="M13.9 11.2c1.6.3 3 1.5 3.3 3.3l.6 3c.3 1.6-.8 3-2.4 3h-1.5"/>',
    flame: '<path d="M12 3c.6 3 3.2 4.4 4.4 6.8a5.6 5.6 0 0 1-1 6.6A5 5 0 0 1 12 18a5 5 0 0 1-3.4-1.6 5.6 5.6 0 0 1-1-6.6C8.4 8.6 9.6 7.6 10 6c.8.8 1.4 1.8 1.6 3C12 7 12.2 5 12 3z"/><path d="M12 18c-1.2-.8-1.6-2-1.1-3.2.3-.7.8-1.1 1.1-1.8.3.7.8 1.1 1.1 1.8.5 1.2.1 2.4-1.1 3.2z"/>',
    /* TA-39 (?v=1217x): more gold emblems for kids, teens and adults (same 24x24 stroke style) */
    lamb: '<circle cx="12" cy="10.2" r="3.6"/><ellipse cx="6.9" cy="9.6" rx="2.1" ry="1.1" transform="rotate(-20 6.9 9.6)"/><ellipse cx="17.1" cy="9.6" rx="2.1" ry="1.1" transform="rotate(20 17.1 9.6)"/><path d="M10.6 9.8h.01M13.4 9.8h.01"/><path d="M11.2 11.8q.8.7 1.6 0"/><path d="M7.6 14.4c-1.5.3-2.6 1.5-2.6 3v2.6h14v-2.6c0-1.5-1.1-2.7-2.6-3"/><path d="M10.2 17.4v2.6M13.8 17.4v2.6"/>',
    anchor: '<circle cx="12" cy="4.8" r="1.9"/><path d="M12 6.7V21"/><path d="M8 9.6h8"/><path d="M4 13.6c0 4.2 3.6 7.4 8 7.4s8-3.2 8-7.4"/><path d="M4 13.6 2.4 15M20 13.6l1.6 1.4"/>',
    olive: '<path d="M4.5 20c4-2.5 8.5-7 12-14.5"/><path d="M8.2 16.4c-2.4.3-4-1-4.3-3.3 2.4-.3 4 1 4.3 3.3zM11.3 13.1c-.3-2.4.9-4.1 3.2-4.6.3 2.4-.9 4.1-3.2 4.6zM14.2 9.3c-2.2-1-3-2.9-2.2-5.1 2.2 1 3 2.9 2.2 5.1zM16.4 6.2c1-2.2 2.8-3 5-2.3-.9 2.2-2.8 3-5 2.3zM11.8 13.6c2.3.6 3.4 2.2 3.1 4.6-2.3-.6-3.4-2.2-3.1-4.6zM7.9 17.3c2-.9 3.8-.4 5 1.5-2 .9-3.8.4-5-1.5z"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
    shield: '<path d="M12 3 4.5 5.8v5.6c0 4.6 3.1 8.2 7.5 9.6 4.4-1.4 7.5-5 7.5-9.6V5.8z"/><path d="M12 7.6v8.2M8.8 10.6h6.4"/>',
    music: '<path d="M9 17.5V5.2l10-2v12.3"/><ellipse cx="6.6" cy="17.6" rx="2.5" ry="2"/><ellipse cx="16.6" cy="15.6" rx="2.5" ry="2"/><path d="M9 8.6l10-2"/>',
    ark: '<path d="M3 14.2h18l-2.4 4.3H5.4z"/><path d="M6.2 14.2V9.3h11.6v4.9"/><path d="m4.8 9.3 7.2-4.6 7.2 4.6"/><path d="M10.4 14.2v-2.8h3.2v2.8"/><path d="M2.5 20.6c1.6-.9 3.1-.9 4.7 0s3.1.9 4.8 0 3.1-.9 4.7 0 3.1.9 4.8 0"/>',
    sunrise: '<path d="M3 17.5h18"/><path d="M7.2 17.5a4.8 4.8 0 0 1 9.6 0"/><path d="M12 4v3M5.4 7.3l1.8 1.8M18.6 7.3l-1.8 1.8M2.8 12.8h2.6M18.6 12.8h2.6"/><path d="M3 20.6h18"/>',
    lamp: '<path d="M12 3.2c2 2.5 3 4.1 3 5.6a3 3 0 0 1-6 0c0-1.5 1-3.1 3-5.6z"/><path d="M8.6 13.2h6.8l1.4 2.6c.5 1-.2 2.2-1.3 2.2H8.5c-1.1 0-1.8-1.2-1.3-2.2z"/><path d="M4.2 14.6c-.9.3-1.4 1-1.2 1.9"/><path d="M9.6 20.6h4.8"/>',
    staff: '<path d="M14.8 21V8.2c0-2.7-1.4-4.4-3.4-4.4S8 5.3 8 7.4c0 1.5 1 2.6 2.4 2.6"/>',
    heart: '<path d="M12 20.4S3.6 15.3 3.6 9.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.4 2.3c0 5.7-8.4 10.8-8.4 10.8z"/><path d="M12 9.2v5M10 11.2h4"/>',
    wheat: '<path d="M12 21V6.5"/><path d="M12 6.5c-1.6-1-1.9-2.6-1.2-4.3 1.6 1 1.9 2.6 1.2 4.3zM12 6.5c1.6-1 1.9-2.6 1.2-4.3-1.6 1-1.9 2.6-1.2 4.3z"/><path d="M12 11c-2.3-.3-3.6-1.7-3.7-3.9 2.3.3 3.6 1.7 3.7 3.9zM12 11c2.3-.3 3.6-1.7 3.7-3.9-2.3.3-3.6 1.7-3.7 3.9zM12 15.4c-2.3-.3-3.6-1.7-3.7-3.9 2.3.3 3.6 1.7 3.7 3.9zM12 15.4c2.3-.3 3.6-1.7 3.7-3.9-2.3.3-3.6 1.7-3.7 3.9z"/>',
    mountain: '<path d="m2.8 19.5 6.4-11 3.3 5.4 2.2-3.3 6.5 8.9z"/><path d="m7.3 12.2 1.9 1.6 1.6-1.4"/><path d="M17.5 3v4M15.5 5h4"/>',
    rainbow: '<path d="M3 18a9 9 0 0 1 18 0"/><path d="M6.2 18a5.8 5.8 0 0 1 11.6 0"/><path d="M9.4 18a2.6 2.6 0 0 1 5.2 0"/><path d="M2 20.8h3.2M18.8 20.8H22"/>',
    harp: '<path d="M6 20.5 8.2 4.2c4.8.4 8.6 3.4 9.6 8.2.6 3-.4 5.9-2.6 8.1z"/><path d="M8.2 4.2c-.9-1-2.3-1-3.1-.1"/><path d="M9.4 8.2 8 20M11.6 9.6l-1.1 10.4M13.8 11.6 13 20M15.8 14.2l-.4 5.8"/>',
    compass: '<circle cx="12" cy="12" r="8.8"/><path d="m15.6 8.4-2 5.2-5.2 2 2-5.2z"/><path d="M12 2v1.4M12 20.6V22M2 12h1.4M20.6 12H22"/>',
    scroll: '<path d="M7 4.5h11.5v13.2a2.3 2.3 0 0 1-2.3 2.3H6"/><path d="M7 4.5A2.2 2.2 0 0 0 4.8 6.7v1.6H7z"/><path d="M6 20a2.2 2.2 0 0 0 2.2-2.2v-1.6H3.9v1.6A2.2 2.2 0 0 0 6 20z"/><path d="M10 9h5.5M10 12.2h5.5"/>',
    lighthouse: '<path d="M9.4 9.2 8.2 20.5h7.6L14.6 9.2"/><path d="M8.8 9.2h6.4V6.4H8.8z"/><path d="m8.2 6.4 3.8-3 3.8 3"/><path d="M12 2v1.4M5.6 5.2l1.8 1M18.4 5.2l-1.8 1"/><path d="M9 13.4h6M8.6 16.8h6.8"/><path d="M5.5 20.5h13"/>',
    sword: '<path d="M12 2.6 14 5v9.2h-4V5z"/><path d="M7.4 14.2h9.2"/><path d="M12 14.2v5.2"/><circle cx="12" cy="20.4" r="1.1"/>',
    butterfly: '<path d="M12 8.2v9.6"/><path d="M12 9.4C10.6 5.6 7.6 3.6 5.4 4.6c-2 1-1.8 4.6.4 6.6 1.6 1.5 4 1.4 6.2-.2"/><path d="M12 9.4c1.4-3.8 4.4-5.8 6.6-4.8 2 1 1.8 4.6-.4 6.6-1.6 1.5-4 1.4-6.2-.2"/><path d="M12 12.4c-1.6-1-4.4-.8-5.6 1.2-1.2 2 .2 4.6 2.3 4.6 1.7 0 3-1.8 3.3-4"/><path d="M12 12.4c1.6-1 4.4-.8 5.6 1.2 1.2 2-.2 4.6-2.3 4.6-1.7 0-3-1.8-3.3-4"/><path d="M12 8.2c-.6-1.6-1.4-2.6-2.4-3.2M12 8.2c.6-1.6 1.4-2.6 2.4-3.2"/>',
    lion: '<path d="M12 3.2c1.2 0 2 .6 2.6 1.2.8-.3 1.8-.2 2.5.5s.8 1.7.5 2.5c.6.6 1.2 1.4 1.2 2.6s-.6 2-1.2 2.6c.3.8.2 1.8-.5 2.5s-1.7.8-2.5.5c-.6.6-1.4 1.2-2.6 1.2s-2-.6-2.6-1.2c-.8.3-1.8.2-2.5-.5s-.8-1.7-.5-2.5C5.8 12 5.2 11.2 5.2 10s.6-2 1.2-2.6c-.3-.8-.2-1.8.5-2.5s1.7-.8 2.5-.5C10 3.8 10.8 3.2 12 3.2z"/><path d="M9.3 9.6c.4-.4 1-.4 1.4 0M13.3 9.6c.4-.4 1-.4 1.4 0"/><path d="M10.8 12.2h2.4L12 13.4z"/><path d="M12 13.4v.8m0 0c-.5.6-1.2.6-1.7.2m1.7-.2c.5.6 1.2.6 1.7.2"/><path d="M8.5 19.5c1-.8 2.2-1.2 3.5-1.2s2.5.4 3.5 1.2"/>'
  };
  /* Rich multi-tone filled profile emblems (Me = radiant sunrise, Family = three people + gold heart). Drawn by avInner in place of the thin outline versions. */
  var AV_RICH = {
    sunrise: '<defs> <radialGradient id="jrsg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffbe8" stop-opacity=".9"/><stop offset=".6" stop-color="#fff1b8" stop-opacity=".35"/><stop offset="1" stop-color="#fff1b8" stop-opacity="0"/></radialGradient> <linearGradient id="jrss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#fff4cf"/><stop offset="1" stop-color="#ffdf8a"/></linearGradient> <linearGradient id="jrsr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#ffe39a"/></linearGradient> </defs> <circle cx="32" cy="40" r="26" fill="url(#jrsg)"/> <g fill="#8a5a00" opacity=".28" transform="translate(0,1.2)"><path d="M15.83 35.99 L6.14 37.28 L15.35 40.56Z"/><path d="M18.34 30.46 L8.83 28.20 L16.25 34.56Z"/><path d="M22.67 26.20 L14.60 20.68 L19.25 29.28Z"/><path d="M28.23 23.77 L22.68 15.73 L23.94 25.42Z"/><path d="M34.30 23.50 L32.00 14.00 L29.70 23.50Z"/><path d="M40.06 25.42 L41.32 15.73 L35.77 23.77Z"/><path d="M44.75 29.28 L49.40 20.68 L41.33 26.20Z"/><path d="M47.75 34.56 L55.17 28.20 L45.66 30.46Z"/><path d="M48.65 40.56 L57.86 37.28 L48.17 35.99Z"/></g> <g fill="url(#jrsr)"><path d="M15.83 35.99 L6.14 37.28 L15.35 40.56Z"/><path d="M18.34 30.46 L8.83 28.20 L16.25 34.56Z"/><path d="M22.67 26.20 L14.60 20.68 L19.25 29.28Z"/><path d="M28.23 23.77 L22.68 15.73 L23.94 25.42Z"/><path d="M34.30 23.50 L32.00 14.00 L29.70 23.50Z"/><path d="M40.06 25.42 L41.32 15.73 L35.77 23.77Z"/><path d="M44.75 29.28 L49.40 20.68 L41.33 26.20Z"/><path d="M47.75 34.56 L55.17 28.20 L45.66 30.46Z"/><path d="M48.65 40.56 L57.86 37.28 L48.17 35.99Z"/></g> <path d="M18 40a14 14 0 0 1 28 0Z" fill="#9a6500" opacity=".35" transform="translate(0,1.5)"/> <path d="M18 40a14 14 0 0 1 28 0Z" fill="url(#jrss)"/> <path d="M22.5 38.5a9.5 9.5 0 0 1 6.5-8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".95"/> <rect x="7" y="42.6" width="50" height="4.4" rx="2.2" fill="#fffdf4"/> <rect x="15" y="50" width="34" height="3.4" rx="1.7" fill="#fff4d2" opacity=".9"/>',
    family: '<defs> <linearGradient id="jrfw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3f3ff"/></linearGradient> <linearGradient id="jrfs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f9ff"/><stop offset="1" stop-color="#c9e8fc"/></linearGradient> <linearGradient id="jrfh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe38a"/><stop offset="1" stop-color="#f5b21a"/></linearGradient> </defs> <ellipse cx="32" cy="55.5" rx="24" ry="2.8" fill="#034a78" opacity=".28"/> <g fill="url(#jrfs)"> <circle cx="14" cy="24.5" r="6.2"/> <path d="M14 32c-6.2 0-9.8 4.3-9.8 10.8V53.5h19.6V42.8C23.8 36.3 20.2 32 14 32z"/> <circle cx="50" cy="24.5" r="6.2"/> <path d="M50 32c-6.2 0-9.8 4.3-9.8 10.8V53.5h19.6V42.8C59.8 36.3 56.2 32 50 32z"/> </g> <g fill="url(#jrfw)"> <circle cx="32" cy="19.5" r="7.4"/> <path d="M32 28.8c-7.2 0-11.3 4.9-11.3 12.3v12.4h22.6V41.1c0-7.4-4.1-12.3-11.3-12.3z"/> </g> <path d="M32 47.2c-1.4-1.3-6.3-4.3-6.3-7.9 0-2.1 1.6-3.7 3.6-3.7 1.2 0 2.2.6 2.7 1.5.5-.9 1.5-1.5 2.7-1.5 2 0 3.6 1.6 3.6 3.7 0 3.6-4.9 6.6-6.3 7.9z" fill="url(#jrfh)"/> <path d="M28.3 38.2c.2-1 1-1.6 1.9-1.6" stroke="#fff6d6" stroke-width="1" stroke-linecap="round" fill="none" opacity=".9"/>'
  };
  var AV_LOGO = "jr:logo";
  var AV_PICKS = [[AV_LOGO, "JesusTV.app logo"], ["jr:cross", "Cross"], ["jr:bible", "Open Bible"], ["jr:dove", "Dove"], ["jr:crown", "Crown"], ["jr:fish", "Fish"], ["jr:pray", "Praying hands"], ["jr:flame", "Flame"],
    ["jr:lion", "Lion of Judah"], ["jr:lamb", "Lamb"], ["jr:anchor", "Anchor"], ["jr:olive", "Olive branch"], ["jr:star", "Star"], ["jr:shield", "Shield of Faith"], ["jr:music", "Music"], ["jr:ark", "Ark"], ["jr:sunrise", "Sunrise"], ["jr:family", "Family"], ["jr:lamp", "Lamp"],
    ["jr:staff", "Shepherd's staff"], ["jr:heart", "Heart"], ["jr:wheat", "Wheat"], ["jr:mountain", "Mountain"], ["jr:rainbow", "Rainbow"], ["jr:harp", "Harp"], ["jr:compass", "Compass"], ["jr:scroll", "Scroll"], ["jr:lighthouse", "Lighthouse"], ["jr:sword", "Sword of the Spirit"], ["jr:butterfly", "Butterfly"]];
  function avInner(icon) {
    icon = String(icon == null ? "" : icon);
    if (icon === AV_LOGO) return '<img class="av-img av-logo" src="icons/icon-192.png" alt="" draggable="false">';
    if (icon.indexOf("jr:") === 0 && AV_RICH[icon.slice(3)]) return '<svg class="av-svg av-rich" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="none">' + AV_RICH[icon.slice(3)] + "</svg>";
    if (icon.indexOf("jr:") === 0 && AV_SVG[icon.slice(3)]) return '<svg class="av-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + AV_SVG[icon.slice(3)] + "</svg>";
    return esc(icon);   /* older saved profiles keep their emoji avatar */
  }
  var AV_COLORS = ["gold", "blue", "emerald", "crimson", "purple", "coral"];
  /* ---------- Profile tab ---------- */
  function avHTML(p, cls) { return '<div class="pk-av av-' + esc(p.color) + (cls ? " " + cls : "") + '" data-av="' + esc(p.icon) + '">' + avInner(p.icon) + "</div>"; }
  function renderProfile() {
    var el = $("#profileView"), lt = topLane(), L = (P.kids ? kidsLanes() : isTeen() ? LANES_TEEN : LANES_ADULT).find(function (l) { return l[0] === lt; });
    el.innerHTML = '<div class="pcard">' + avHTML(P) + "<div><b>" + esc(P.name) + (!P.kids && isSupporter() ? '<span class="sup-badge">💛 Supporter</span>' : "") + "</b><span>" + (P.kids ? "🔒 Kid Mode · " + esc(kidsMixLabel()) + " · " + esc(kidsAgeLabel()) : isTeen() ? "Teen profile · Christian content for teens" : "Adult profile") + "</span><span>Top vibe: " + esc(L ? L[1] : "For You") + " · " + S.amen + " Amens · " + Object.keys(S.up).length + " upvotes</span></div></div>" +
      '<button class="prow" data-p="switch" type="button">👤 Switch profile · Who\'s watching? <small>' + (P.kids && pinEnabled() ? "🔒 PIN" : "›") + "</small></button>" +
      '<button class="prow" data-p="bible" type="button">📖 Bible · Read &amp; My Verses <small>›</small></button>' +
      '<button class="prow" data-p="saved" type="button">🔖 Saved · My List <small>' + S.saved.length + " ›</small></button>" +
      (typeof renderProfileFollowing === "function" ? renderProfileFollowing() : "") +
      '<button class="prow" data-p="hist" type="button">🕘 Watch history <small>' + S.hist.length + " ›</small></button>" +
      (P.kids || isTeen() ? "" : '<button class="prow prow-gi" data-p="getinvolved" type="button">💛 Get Involved <small>Partner, feedback &amp; support ›</small></button>') +
      (P.kids || isTeen() ? "" : '<button class="prow prow-sv" data-p="sharevid" type="button">📤 Share a video that helped you <small>Submit a YouTube link ›</small></button>') +
      (P.kids ? "" : volProfileCardHTML()) +
      (P.kids || isTeen() ? "" : pifProfileCardHTML()) +
      (isTeen() ? "" : '<div class="psec">' + (P.kids ? "Kids Feed Balance" : "Kids &amp; Parental Settings") + "</div>" + kidsControlsCardHTML()) +
      (P.kids ? "" : '<div class="prow pin-row"><button class="pin-main" data-p="pin" type="button">Parent PIN <small>' + (pinEnabled() ? "On · tap to change PIN" : "Off · switching profiles is one tap") + "</small></button><button class=\"pin-toggle" + (pinEnabled() ? " on" : "") + '" data-p="pintoggle" type="button">' + (pinEnabled() ? "Turn Off" : "Turn On") + "</button></div>") +
      (P.kids ? "" : '<button class="prow" data-p="lang" type="button">🌐 Language <small>' + (langPref() === "tl" ? "Tagalog &amp; Filipino" : "English (default)") + " ›</small></button>") +
      '<button class="prow" data-p="datasaver" type="button">📶 Data Saver <small>' + esc(dataSaverLabel()) + " ›</small></button>" +
      '<button class="prow" data-p="versebar" type="button">📖 Bible verse bar <small>' + (verseOff() ? "Off" : "On") + " ›</small></button>" +
      (P.kids ? "" : '<button class="prow" data-p="bug" type="button">🐛 Report an Issue <small>2 taps ›</small></button>') +
      '<button class="prow" data-p="tv" type="button">📺 TV <small>›</small></button>' +
      '<button class="prow" data-p="homeschool" type="button">🏫 Homeschool <small>›</small></button>' +
      '<button class="prow" data-p="rateapp" type="button">⭐ Rate JesusTV.app <small>›</small></button>' +
      '<button class="prow" data-p="reset" type="button">↺ Reset my feed <small>only ' + esc(P.name) + "</small></button>" +
      '<div class="about">JesusTV.app <b>' + VERSION + " · " + BUILD + "</b> · free, ad-free short Christian videos for the whole family. Each profile keeps its own feed, votes, history and list on this device.</div>";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-tl]"); if (!b) return;
    var yes = b.dataset.tl === "yes"; LS.set(langKey() + "_asked", true);
    if (yes) setLangPref("tl");
    var box = $("#tlAsk"); if (box) box.remove();
    toast(yes ? "🇵🇭 Tagalog will keep showing for " + ((P && P.name) || "you") : "OK, English stays the default");
    if (yes) { renderLanes(); if (curTab === "reels" && !PL.ctx) refreshTail(); }
  });
  $("#profileView").addEventListener("click", function (e) {
    var km = e.target.closest("[data-kmix]");
    if (km) {
      var nv = setKidsMix(km.dataset.kmix);
      if (P && P.kids) {
        if (nv === "100" && S.lane === "learning") { S.lane = "foryou"; save(); }
        renderLanes(); render(buildFeed(), 0);
        if (curTab === "series") renderSeriesHome();
      }
      renderProfile();
      toast("Kids mix: " + kidsMixLabel(nv));
      return;
    }
    var ka = e.target.closest("[data-kage]");
    if (ka) {
      var na = setKidsAge(ka.dataset.kage);
      if (P && P.kids) { render(buildFeed(), 0); }
      renderProfile();
      toast("Kids age focus: " + kidsAgeLabel(na));
      return;
    }
    var b = e.target.closest("[data-p]"); if (!b) return; var a = b.dataset.p;
    if (a === "bug") { openBugModal(); }
    else     if (a === "datasaver") { cycleDataSaver(); }
    else if (a === "lang") { var nl = langPref() === "tl" ? "en" : "tl"; setLangPref(nl); LS.set(langKey() + "_asked", true); renderProfile(); renderLanes(); toast(nl === "tl" ? "🇵🇭 Filipino on for " + P.name : "🌐 English (default) for " + P.name); }   /* TA-86 item 2 */
    else     if (a === "versebar") { setVerseOff(!verseOff()); renderProfile(); toast(verseOff() ? "Bible verse bar off" : "Bible verse bar on"); }
    else    if (a === "addch" || a === "volunteer") openVolunteerModal("video");
    else if (a === "tv") { if (window.JRTV) JRTV.open(); }
    else if (a === "homeschool") { if (window.JRTV) JRTV.open({ guide: "homeschool" }); }
    else if (a === "rateapp") {
      var native = !!(window.JRPlayReview && typeof window.JRPlayReview.requestReview === "function");
      if (native) { try { sessionStorage.setItem("jr_review_session", "1"); } catch (e) {} try { window.JRPlayReview.requestReview(); } catch (e) { window.open(PLAY_STORE_URL, "_blank", "noopener,noreferrer"); } }
      else window.open("https://play.google.com/store/apps/details?id=com.vumda.jr", "_blank", "noopener,noreferrer");
    }
    else if (a === "getinvolved") openGetInvolved("support");
    else if (a === "sharevid") openGetInvolved("sharevid");
    else if (a === "pif") openPayItForwardModal();
    else if (a === "pif-restore") restorePayItForward();
    else if (a === "switch") requestSwitch();
    else if (a === "saved") { if (!S.saved.length) return toast("Nothing saved yet · tap 🔖 on a Reel"); openList(S.saved.filter(function (v) { return (!P.kids || kidSafe(v)) && (!isTeen() || teenSafe(v)); }).map(function (v) { return Object.assign({}, v); }), 0, P.name + "'s List", null); }
    else if (a === "hist") { if (!S.hist.length) return toast("No history yet"); var seen = {}; openList(S.hist.filter(function (h) { if (seen[h.id]) return false; seen[h.id] = 1; return true; }).map(function (h) { return { type: "reel", id: h.id, v: h.v, t: h.t, a: h.a, tier: 2 }; }), 0, "Watch history", null); }
    else if (a === "pin") changePin();
    else if (a === "pintoggle") togglePin();
    else if (a === "reset") { if (confirm("Reset " + P.name + "'s feed? Taste, lanes, history and hidden videos start fresh.")) { var keep = S.saved; S = loadState("__none__"); S.saved = keep; LS.set("jrm_p_" + P.id, S); renderLanes(); render(buildFeed(), 0); switchTab("reels"); toast("Feed reset for " + P.name); } }
  });


  /* ---------- TA-45 (?v=1218g): In-app "Report an Issue" bug reporter (hidden in Kid Mode) ---------- */
  var BUG_CATS = [["playback", "Playback / Video"], ["scroll", "Scrolling / Tabs"], ["layout", "Layout / Design"], ["content", "Content"], ["other", "Other"]];
  function bugMode() {
    var c = PL.ctx;
    if (c && c.party) return "party";
    if (c && c.music) return "music-player";
    if (c && c.sid) return "series";
    if (c) return c.title && /Live/i.test(c.title) ? "live" : "list";
    return (P && P.kids) ? "kids" : isTeen() ? "teen" : "adult";
  }
  function openBugModal() {
    if (P && P.kids) return;
    var cat = "";
    openModal('<h3>🐛 Report an Issue</h3><p>Pick what went wrong (optional note), then tap Submit.</p>' +
      '<div class="bug-cats" role="group" aria-label="Issue category">' + BUG_CATS.map(function (c) { return '<button type="button" class="bug-cat" data-bug-cat="' + c[0] + '">' + c[1] + '</button>'; }).join("") + '</div>' +
      '<input class="bug-note" id="bugNote" type="text" maxlength="200" placeholder="Short note (optional)" autocomplete="off">' +
      '<div class="bug-acts"><button type="button" class="bug-cancel" data-bug-act="cancel">Cancel</button><button type="button" class="bug-send" data-bug-act="send">Submit</button></div>');
    var card = $("#modalCard");
    card.onclick = function (e) {
      var c = e.target.closest("[data-bug-cat]");
      if (c) { cat = c.dataset.bugCat; card.querySelectorAll(".bug-cat").forEach(function (b) { b.classList.toggle("on", b === c); }); return; }
      var a = e.target.closest("[data-bug-act]"); if (!a) return;
      if (a.dataset.bugAct === "cancel") return closeModal();
      if (!cat) cat = "other";
      var note = (card.querySelector("#bugNote") || {}).value || "";
      a.disabled = true;
      var body = { cat: cat, note: String(note).slice(0, 200), version: BUILD, tab: curTab, mode: bugMode(), viewport: (window.innerWidth | 0) + "x" + (window.innerHeight | 0), ua: String(navigator.userAgent || "").slice(0, 220), ts: new Date().toISOString() };
      fetch(API + "intel/bug", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); })
        .then(function (r) { closeModal(); toast(r && r.ok ? "Thanks! Issue reported 🙏" : "Couldn't send report · try again", 1800); })
        .catch(function () { closeModal(); toast("Couldn't send report · check connection", 1800); });
    };
  }

  /* ---------- modal helpers ---------- */
  var modalOnClose = null;
  function openModal(html, onClose) { $("#modalCard").innerHTML = html; $("#modal").classList.remove("hidden"); modalOnClose = onClose || null; }
  function closeModal() { $("#modalCard").classList.remove("np-card"); $("#modal").classList.add("hidden"); $("#modalCard").innerHTML = ""; var f = modalOnClose; modalOnClose = null; if (f) f(); }
  $("#modal").addEventListener("click", function (e) { if (e.target.id === "modal") closeModal(); });
  function pinPad(title, sub, ok) {
    var val = "";
    openModal("<h3>" + esc(title) + "</h3><p>" + esc(sub) + '</p><div class="pin-dots"><i></i><i></i><i></i><i></i></div><div class="pin-pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, "✕", 0, "⌫"].map(function (k) { return '<button type="button" data-k="' + k + '">' + k + "</button>"; }).join("") + "</div>");
    var dots = $("#modalCard .pin-dots");
    $("#modalCard .pin-pad").addEventListener("click", function (e) {
      var b = e.target.closest("[data-k]"); if (!b) return; var k = b.dataset.k;
      if (k === "✕") return closeModal(); if (k === "⌫") val = val.slice(0, -1); else if (val.length < 4) val += k;
      dots.querySelectorAll("i").forEach(function (d, i) { d.classList.toggle("f", i < val.length); });
      if (val.length === 4) { if (ok(val)) closeModal(); else { dots.classList.remove("bad"); void dots.offsetWidth; dots.classList.add("bad"); val = ""; setTimeout(function () { dots.querySelectorAll("i").forEach(function (d) { d.classList.remove("f"); }); }, 200); } }
    });
  }
  function askNewPin() {
    pinPad("New Parent PIN", "Choose 4 digits to lock leaving Kids Mode", function (n) { LS.set("jrm_pin", n); setPinEnabled(true); toast("Parent PIN is on"); if (curTab === "profile") renderProfile(); return true; });
  }
  function togglePin() {
    if (!pinEnabled()) return askNewPin();
    pinPad("Parent PIN", "Enter your Parent PIN to turn it off", function (v) { if (v !== pin()) return false; setPinEnabled(false); toast("Parent PIN is off · switching profiles is one tap"); setTimeout(function () { if (curTab === "profile") renderProfile(); }, 30); return true; });
  }
  function changePin() {
    if (!pinEnabled()) return askNewPin();
    pinPad("Current Parent PIN", "Enter your current Parent PIN", function (v) {
      if (v !== pin()) return false;
      setTimeout(function () { pinPad("New Parent PIN", "Choose 4 digits to lock Family", function (n) { LS.set("jrm_pin", n); toast("Parent PIN updated"); if (curTab === "profile") renderProfile(); return true; }); }, 50);
      return true;
    });
  }

  /* ---------- profile picker ---------- */
  function lockedPicker() { if (!pinEnabled()) return false; var last = profiles.find(function (p) { return p.id === LS.get("jrm_last", ""); }); return !!(last && last.kids); }
  function showPicker(unlocked) {
    parkPlayer(false); hideUpNext();
    var lock = !unlocked && lockedPicker();
    $("#pkGrid").innerHTML = profiles.map(function (p) {
      return '<button class="pk-card" type="button" data-id="' + esc(p.id) + '">' + avHTML(p) + (tierOfProfile(p) === "kids" ? '<span class="pk-badge pk-family">FAMILY</span>' : tierOfProfile(p) === "teen" ? '<span class="pk-badge pk-teen">TEEN</span>' : "") + (lock && !p.kids ? '<span class="pk-lock">🔒</span>' : "") + '<span class="pk-name">' + esc(p.name) + "</span></button>";
    }).join("") + '<button class="pk-card pk-add" type="button" data-id="__add"><div class="pk-av">+</div><span class="pk-name">Add Profile</span></button>';
    $("#pkGrid").dataset.lock = lock ? "1" : "";
    $("#picker").classList.remove("hidden"); $("#main").classList.add("hidden");
  }
  $("#pkGrid").addEventListener("click", function (e) {
    var b = e.target.closest(".pk-card"); if (!b) return; var id = b.dataset.id, lock = $("#pkGrid").dataset.lock === "1";
    var p = profiles.find(function (x) { return x.id === id; });
    var go = function () { if (id === "__add") addProfile(); else choose(p); };
    if (lock && (id === "__add" || !p.kids)) pinPad("Parent PIN", "Kids Mode was on. Enter the Parent PIN to switch.", function (v) { if (v !== pin()) return false; $("#pkGrid").dataset.lock = ""; setTimeout(go, 30); return true; });
    else go();
  });
  var mgRenaming = null;
  var mgIconFor = null;   /* icon fix: profile whose icon is being changed in Manage profiles */
  function mgShow(focus) { $("#modalCard").innerHTML = manageHTML(); if (focus) { var inp = $("#modalCard .mg-input"); if (inp) { inp.focus(); try { inp.select(); } catch (er) {} } } }
  function mgSaveRename(id) {
    var inp = $("#modalCard .mg-input"); if (!inp) return;
    var name = String(inp.value || "").replace(/\s+/g, " ").trim().slice(0, 18);
    if (!name) { inp.focus(); return; }
    var p = profiles.find(function (x) { return x.id === id; });
    if (p) { p.name = name; if (P && P.id === id) P.name = name; LS.set("jrm_profiles", profiles); }
    mgRenaming = null; mgShow(false); showPicker(true);
    if (P && curTab === "profile") renderProfile();
  }
  function manageHTML() {
    return '<div data-manage="1"><h3>Manage profiles</h3><p>Tap ▲ ▼ to change the order on Who\'s watching?. Me, Dad, Mom, Teen and Family are built in; tap a profile\'s icon to change it, tap Rename to give any profile your own name, and profiles you added can also be removed here.</p>' +
      profiles.map(function (p, i) {
        var built = DEFAULTS.some(function (d) { return d.id === p.id; });
        return '<div class="toggle mg-row"><span class="mg-name"><button type="button" class="mg-avbtn" data-avpick="' + esc(p.id) + '" aria-label="Change icon for ' + esc(p.name) + '" aria-expanded="' + (mgIconFor === p.id ? "true" : "false") + '">' + avHTML(p, "mg-av") + '</button> ' + esc(p.name) + (tierOfProfile(p) === "kids" ? " · FAMILY" : tierOfProfile(p) === "teen" ? " · TEEN" : "") + '</span><span class="mg-acts">' +
          '<button type="button" class="mg-ren" data-ren="' + esc(p.id) + '" aria-label="Rename ' + esc(p.name) + '">Rename</button>' +
          '<button type="button" class="mg-mv" data-mv="' + esc(p.id) + '" data-dir="-1" aria-label="Move ' + esc(p.name) + ' up"' + (i === 0 ? " disabled" : "") + '>▲</button>' +
          '<button type="button" class="mg-mv" data-mv="' + esc(p.id) + '" data-dir="1" aria-label="Move ' + esc(p.name) + ' down"' + (i === profiles.length - 1 ? " disabled" : "") + '>▼</button>' +
          (built ? "" : '<button type="button" data-del="' + esc(p.id) + '">🗑</button>') + "</span>" +
        (mgIconFor === p.id ? '<div class="mg-icons"><div class="np-avs mg-avgrid" role="radiogroup" aria-label="Icon for ' + esc(p.name) + '">' + AV_PICKS.map(function (x) { var on = p.icon === x[0]; return '<button type="button" role="radio" aria-checked="' + (on ? "true" : "false") + '" aria-label="' + esc(x[1]) + '" title="' + esc(x[1]) + '" class="np-av av-' + esc(p.color) + (on ? " on" : "") + '" data-avset="' + esc(p.id) + '" data-v="' + esc(x[0]) + '">' + avInner(x[0]) + "</button>"; }).join("") + '</div><div class="np-sws mg-sws" role="radiogroup" aria-label="Color for ' + esc(p.name) + '">' + AV_COLORS.map(function (c) { var on = p.color === c; return '<button type="button" role="radio" aria-checked="' + (on ? "true" : "false") + '" aria-label="' + c + '" class="sw av-' + c + (on ? " on" : "") + '" data-avcolor="' + esc(p.id) + '" data-v="' + c + '"></button>'; }).join("") + "</div></div>" : "") +
        (mgRenaming === p.id ? '<div class="mg-edit"><input type="text" class="mg-input" maxlength="18" value="' + esc(p.name) + '" aria-label="New name for ' + esc(p.name) + '" autocomplete="off" enterkeyhint="done"><button type="button" class="mg-save" data-ren-save="' + esc(p.id) + '">Save</button><button type="button" class="mg-cancel" data-ren-cancel="1">Cancel</button></div>' : "") + "</div>";
      }).join("") + '<div class="mbtns"><button type="button" data-x="1">Done</button></div></div>';
  }
  /* TA-53 (?v=1218m): Manage profiles lists every profile with ▲ ▼ reorder (one delegated listener, so reopening never stacks handlers). */
  $("#modalCard").addEventListener("click", function (e) {
    if (!e.currentTarget.querySelector("[data-manage]")) return;
    var mv = e.target.closest("[data-mv]");
    if (mv && !mv.disabled) {
      var a = profiles.findIndex(function (p) { return p.id === mv.dataset.mv; }), b = a + (+mv.dataset.dir);
      if (a >= 0 && b >= 0 && b < profiles.length) { var t = profiles[a]; profiles[a] = profiles[b]; profiles[b] = t; LS.set("jrm_profiles", profiles); $("#modalCard").innerHTML = manageHTML(); showPicker(true); }
      return;
    }
    var d = e.target.closest("[data-del]");
    if (d && !DEFAULTS.some(function (x) { return x.id === d.dataset.del; })) { profiles = profiles.filter(function (p) { return p.id !== d.dataset.del; }); LS.set("jrm_profiles", profiles); try { localStorage.removeItem("jrm_p_" + d.dataset.del); } catch (er) {} closeModal(); showPicker(true); return; }
    if (e.target.closest("[data-x]")) closeModal();
  });
  $("#pkManage").addEventListener("click", function () { mgRenaming = null; mgIconFor = null; openModal(manageHTML()); });
  $("#modalCard").addEventListener("click", function (e) {
    if (!e.currentTarget.querySelector("[data-manage]")) return;
    var ab = e.target.closest("[data-avpick]");
    if (ab) { mgIconFor = mgIconFor === ab.dataset.avpick ? null : ab.dataset.avpick; mgRenaming = null; mgShow(false); return; }
    var as_ = e.target.closest("[data-avset]"), ac = e.target.closest("[data-avcolor]");
    if (as_ || ac) {
      var pid = (as_ || ac).dataset[as_ ? "avset" : "avcolor"];
      var pp = profiles.find(function (x) { return x.id === pid; });
      if (pp) {
        if (as_) pp.icon = as_.dataset.v; else pp.color = ac.dataset.v;
        if (P && P.id === pid) { P.icon = pp.icon; P.color = pp.color; }
        LS.set("jrm_profiles", profiles);
        mgShow(false); showPicker(true);
        try { if (P && P.id === pid) { var avp = $("#avatarPill .av-ico"); if (avp) { avp.className = "av-ico av-" + P.color; avp.setAttribute("data-av", P.icon); avp.innerHTML = avInner(P.icon); } if (curTab === "profile") renderProfile(); } } catch (er) {}
      }
      return;
    }
    var rb = e.target.closest("[data-ren]");
    if (rb) { mgRenaming = rb.dataset.ren; mgShow(true); return; }
    var rs = e.target.closest("[data-ren-save]");
    if (rs) { mgSaveRename(rs.dataset.renSave); return; }
    if (e.target.closest("[data-ren-cancel]")) { mgRenaming = null; mgShow(false); }
  });
  $("#modalCard").addEventListener("keydown", function (e) {
    if (!e.target.classList || !e.target.classList.contains("mg-input")) return;
    if (e.key === "Enter") { e.preventDefault(); var sv = $("#modalCard [data-ren-save]"); if (sv) mgSaveRename(sv.dataset.renSave); }
    else if (e.key === "Escape") { mgRenaming = null; mgShow(false); }
  });
  function addProfile() {
    var icons = AV_PICKS, colors = AV_COLORS, sel = { icon: icons[0][0], color: colors[0], tier: "adult" };
    openModal('<div class="np-head"><div class="np-prev" id="npPrev"></div><div><h3>Add Profile</h3><p>Every profile gets its own feed, lanes, votes and list.</p></div></div><label class="field">Name<input id="npName" maxlength="14" placeholder="e.g. Grandma" autocomplete="off"></label>' +
      '<div class="field">Avatar <small class="np-swipe">swipe for more ›</small><div class="np-avs np-tray" id="npIcons" role="radiogroup" aria-label="Avatar">' + icons.map(function (x, i) { return '<button type="button" role="radio" aria-checked="' + (i ? "false" : "true") + '" aria-label="' + x[1] + '" title="' + x[1] + '" class="np-av av-' + sel.color + (i ? "" : " on") + '" data-v="' + x[0] + '">' + avInner(x[0]) + "</button>"; }).join("") + "</div></div>" +
      '<div class="field">Color<div class="np-sws" id="npColors" role="radiogroup" aria-label="Color">' + colors.map(function (c, i) { return '<button type="button" role="radio" aria-checked="' + (i ? "false" : "true") + '" aria-label="' + c + '" class="sw av-' + c + (i ? "" : " on") + '" data-v="' + c + '"></button>'; }).join("") + "</div></div>" +
      '<div class="field np-tier-f">Profile type<div class="np-tier" id="npTier" role="radiogroup" aria-label="Profile type"><button type="button" role="radio" aria-checked="false" data-v="kids">Kids<small>Locked · kid-safe</small></button><button type="button" role="radio" aria-checked="false" data-v="teen">Teen<small>Ages 13–17</small></button><button type="button" role="radio" aria-checked="true" class="on" data-v="adult">Adult<small>Full catalog</small></button></div></div><div class="mbtns"><button type="button" data-x="1">Cancel</button><button type="button" class="pri" data-ok="1">Save</button></div>');
    var card = $("#modalCard"); card.classList.add("np-card");
    (function () {   /* TA-39: fade the swipe hint once the user swipes the emblem tray */
      var tray = $("#npIcons"), hint = card.querySelector(".np-swipe"); if (!tray) return;
      var upd = function () { tray.classList.toggle("at-end", tray.scrollLeft + tray.clientWidth >= tray.scrollWidth - 4); if (hint && tray.scrollLeft > 8) hint.classList.add("seen"); };
      tray.addEventListener("scroll", upd, { passive: true }); setTimeout(upd, 0);
    })();
    function paint() {
      var pv = $("#npPrev"); if (!pv) return;
      pv.className = "np-prev av-" + sel.color; pv.innerHTML = avInner(sel.icon);
      card.querySelectorAll("#npIcons .np-av").forEach(function (b) { AV_COLORS.forEach(function (c) { b.classList.remove("av-" + c); }); b.classList.add("av-" + sel.color); });
    }
    paint();
    card.addEventListener("click", function (e) {
      var tb = e.target.closest("#npTier button");
      if (tb) { sel.tier = tb.dataset.v; tb.parentNode.querySelectorAll("button").forEach(function (x) { var on = x === tb; x.classList.toggle("on", on); x.setAttribute("aria-checked", on ? "true" : "false"); }); return; }
      var o = e.target.closest("#npIcons button, #npColors button");
      if (o) {
        o.parentNode.querySelectorAll("button").forEach(function (x) { var on = x === o; x.classList.toggle("on", on); x.setAttribute("aria-checked", on ? "true" : "false"); });
        sel[o.parentNode.id === "npIcons" ? "icon" : "color"] = o.dataset.v; paint(); return;
      }
      if (e.target.closest("[data-x]")) return closeModal();
      if (e.target.closest("[data-ok]")) {
        var name = $("#npName").value.trim(); if (!name) { $("#npName").focus(); return; }
        profiles.push({ id: "p" + Math.random().toString(36).slice(2, 9), name: name.slice(0, 14), icon: sel.icon, color: sel.color, kids: sel.tier === "kids", tier: sel.tier || "adult" });
        LS.set("jrm_profiles", profiles); closeModal(); showPicker(true);
      }
    });
  }
  function choose(p) {
    P = p; S = loadState(p.id); LS.set("jrm_last", p.id);
    PL.webUnlocked = PL.webUnlocked || !!(navigator.userActivation ? navigator.userActivation.hasBeenActive : true);   /* picking a profile IS a tap */
    /* TA-74b (?b=1220b): Sound ALWAYS starts ON for a fresh open / profile tap. An old saved mute (jrm_sound=off) never traps the user in silence again; muting lasts only for this session. */
    PL.userMuted = false; LS.set("jrm_sound", "on");
    PL.sound = true;
    if (IS_IOS) PL.sound = false;   /* iOS blocks unmuted autoplay: start muted so the video plays inline right away; the next tap turns sound on */
    PL.ctx = null; PL.feedItems = null; document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode"); document.body.classList.remove("wp-mode"); document.body.classList.toggle("kids-mode", !!(P && P.kids)); $("#seriesLane").classList.add("hidden");
    var lanes = (P.kids ? kidsLanes() : isTeen() ? LANES_TEEN : LANES_ADULT).map(function (l) { return l[0]; }); if (lanes.indexOf(S.lane) < 0) S.lane = "foryou";
    var av = $("#avatarPill .av-ico"); av.className = "av-ico av-" + p.color; av.setAttribute("data-av", p.icon); av.innerHTML = avInner(p.icon);
    $("#picker").classList.add("hidden"); $("#main").classList.remove("hidden");
    $("#q").value = ""; renderLanes(); switchTab("reels", true); render([], 0);
    /* Build 0101h: TV (CH1 in Guide) is the flagship front door on every plain open (new & returning users alike, regardless of last tab or profile); deep links still open their content. */
    try {
      var lq0 = new URLSearchParams(location.search);
      var shared = !!DL || lq0.get("tv") === "1" || lq0.get("tab") === "live" || /\/live\/?$/.test(location.pathname) || lq0.get("lang") === "tl" || lq0.has("moment");
      if (!shared) {
        LS.set("jrm_seen_app", "1");
        setTimeout(function () { try { switchTab("tv"); } catch (eW) {} }, 0);
      }
    } catch (eLand) {}
    /* Build 1231e: old Live deep links (?tab=live, /live) open TV on CH 1 Live Church after the profile is picked */
    try { var lq = new URLSearchParams(location.search); if (lq.get("tab") === "live" || /\/live\/?$/.test(location.pathname)) setTimeout(function () { switchTab("tv"); try { if (window.JRTV) JRTV.open({ tab: true, channel: 1 }); } catch (eT) {} }, 0); } catch (eL) {}
    var needFull = !!(DL && DL.sid);
    var ready = needFull ? ensureSecondaryData() : (P.kids ? ensureKidsFast() : (isTeen() ? ensureTeenFast() : fastFeedP));
    intelSend("visit");
    ready.then(function () {
      if (P !== p || PL.ctx) return;
      if (!consumeDeepLink()) render(buildFeed(), 0);
      if (P.kids && !isDataSaver()) setTimeout(loadKidParts, 1500);
    });
    setTimeout(hintMaybeShow, 900);
    toast((p.kids ? "Family · " : tierOfProfile(p) === "teen" ? "🔥 Teen · " : "Welcome, ") + p.name);
  }
  /* avatar pill: tap = profile picker (Kids asks for the Parent PIN only if a parent turned it on); hold 2 s = picker */
  var pill = $("#avatarPill"), hold = { t: 0, raf: 0, done: false };
  function holdReset() { cancelAnimationFrame(hold.raf); hold.t = 0; pill.style.setProperty("--hold", "0%"); }
  /* TA-61 (?v=1218q): Parent PIN is OFF by default - leaving Kids Mode is an instant tap. Only when a parent turns the PIN on (jr_pin_enabled="1" + a user-set PIN) is it asked. */
  function pinEnabled() { try { return localStorage.getItem("jr_pin_enabled") === "1" && /^\d{4}$/.test(String(LS.get("jrm_pin", "") || "")); } catch (e) { return false; } }
  function setPinEnabled(on) { try { if (on) localStorage.setItem("jr_pin_enabled", "1"); else localStorage.removeItem("jr_pin_enabled"); } catch (e) {} }
  function requestSwitch() { if (P.kids && pinEnabled()) pinPad("Parent PIN", "Enter your Parent PIN to switch profiles", function (v) { if (v !== pin()) return false; setTimeout(function () { showPicker(true); }, 30); return true; }); else showPicker(true); }
  pill.addEventListener("pointerdown", function (e) {
    e.preventDefault(); hold.done = false; hold.t = performance.now();
    var step = function () { if (!hold.t) return; var p = (performance.now() - hold.t) / 2000; pill.style.setProperty("--hold", Math.min(100, p * 100) + "%"); if (p >= 1) { hold.done = true; holdReset(); showPicker(true); return; } hold.raf = requestAnimationFrame(step); };
    hold.raf = requestAnimationFrame(step);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { pill.addEventListener(ev, holdReset); });
  pill.addEventListener("click", function () { if (hold.done) { hold.done = false; return; } requestSwitch(); });
  pill.addEventListener("contextmenu", function (e) { e.preventDefault(); });


  /* ================= TA-30 (main app) additions ================= */

  /* ---------- Search: instant local matches + live server / YouTube Christian search (/watch/api/search), endless pages ---------- */
  var SQ = { seq: 0, t: 0, q: "", page: 0, busy: false, done: true, empty: 0 };
  function liveItem(x) {
    if (!x || !x.vidId || (x.provider && x.provider !== "youtube")) return null;
    var vx = x.verse || {}, rq = x.reaction || {};
    var vr = rq.ref && rq.quote && rq.quote.en ? { ref: rq.ref, text: rq.quote.en } : (vx.ref && vx.en ? { ref: vx.ref, text: vx.en } : null);
    var it = { type: "reel", id: x.id || ("yt:" + x.vidId), v: x.vidId, t: x.title || "", a: x.author || "", h: x.handle || "", theme: x.theme || "", ts: x.ts || 0, verse: vr, live: true };
    if (x.clip && x.clip.end > x.clip.start) { it.start = x.clip.start | 0; it.end = x.clip.end | 0; }
    return it;
  }
  function liveRowHTML(v, i) {
    return '<button class="rrow" type="button" data-r="' + i + '"><img alt="" loading="lazy" src="' + esc(thumbOf(v.v)) + '"><div><b>' + esc(dispTitle(v.t)) + "</b><span>" + esc(v.a) + "</span></div></button>";
  }
  function addLive(d, seq) {
    if (seq !== SQ.seq) return 0;
    /* TA-40: a "no exact match" fallback must not wipe curated Christian music results already shown (e.g. techno, workout) */
    if (d && d.fallback && SQ.music && searchHits.length) { var sp0 = $("#results .sr-spin"); if (sp0) sp0.remove(); SQ.done = true; SQ.more = false; return 0; }
    var el = $("#results"), have = {}; searchHits.forEach(function (v) { have[v.v] = 1; have[v.id] = 1; });
    var add = (d && d.fallback ? [] : (d && d.results) || []).map(liveItem).filter(function (v) {
      if (!v || have[v.v] || have[v.id] || !okForProfile(v, true)) return false;
      if (SQ.music && !musicHitOk(v)) return false;   /* TA-39: genre search keeps Christian music only */
      have[v.v] = 1; v.lanes = lanesOf(v); v.tier = tierOf(v); return true;
    });
    var spin = el.querySelector(".sr-spin"); if (spin) spin.remove();
    var fb = el.querySelector(".sr-fallback"); if (fb) fb.remove();
    var hd = el.querySelector(".sr-head"); if (!hd && SQ.q && (add.length || searchHits.length || el.querySelector(".vcard"))) { var vEl = el.querySelector(".sr-verse"); if (vEl) vEl.insertAdjacentHTML("afterend", '<h5 class="sr-head">Results for “' + esc(SQ.q) + '”</h5>'); else el.insertAdjacentHTML("afterbegin", '<h5 class="sr-head">Results for “' + esc(SQ.q) + '”</h5>'); }
    if (d && d.smart && d.smart.corrected && d.smart.corrected !== SQ.q.toLowerCase() && !el.querySelector(".sr-also") && add.length) { var hh = el.querySelector(".sr-head"); if (hh) hh.insertAdjacentHTML("afterend", '<div class="sr-also">Showing Christian videos for “' + esc(d.smart.corrected) + '”</div>'); }
    if (add.length) {
      var emp = el.querySelector(":scope > .empty"); if (emp) emp.remove();
      if (!el.querySelector("h5.reels-h")) el.insertAdjacentHTML("beforeend", '<h5 class="reels-h">Reels</h5>');
      var start = searchHits.length; add.forEach(function (v) { searchHits.push(v); });
      var box = el.querySelector("#srLive"); if (!box) { el.insertAdjacentHTML("beforeend", '<div id="srLive"></div>'); box = el.querySelector("#srLive"); }
      box.insertAdjacentHTML("beforeend", add.map(function (v, k) { return liveRowHTML(v, start + k); }).join(""));
    } else if ((d && d.fallback && SQ.page === 0) || (!searchHits.length && !el.querySelector(".vcard") && SQ.page === 0)) {
      if (d && d.fallback) { searchHits = []; el.innerHTML = ""; }

      renderFallback(d);
    }
    var sent = el.querySelector(".sr-more"); if (sent) sent.remove();
    var lm = el.querySelector(".sr-loadmore"); if (lm) lm.remove();
    SQ.more = !SQ.done;
    if (!SQ.done && !el.querySelector(".sr-fallback")) {
      el.insertAdjacentHTML("beforeend", '<div class="sr-more" aria-hidden="true"></div><button class="sr-loadmore" type="button">Load more videos</button>');
      watchMore(); nearBottomSoon();
    }
    return add.length;
  }
  var moreObs = null;
  function srScroller() { return $("#vSearch .scroll"); }
  function nearBottom() { var sc = srScroller(); return sc && curTab === "search" && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 450; }
  function nearBottomSoon() { setTimeout(function () { if (!SQ.busy && !SQ.done && nearBottom()) searchMore(); }, 60); }
  $("#vSearch .scroll").addEventListener("scroll", function () { if (!SQ.busy && !SQ.done && SQ.q && nearBottom()) searchMore(); }, { passive: true });
  $("#results").addEventListener("click", function (e) {
    var lm = e.target.closest(".sr-loadmore"); if (lm) { searchMore(); return; }
    var ch = e.target.closest("[data-sq]"); if (ch) { $("#q").value = ch.dataset.sq; runSearch(ch.dataset.sq); return; }
    var ac = e.target.closest(".sr-addch"); if (ac) { openAddChannel("search-fallback"); return; }
    var pk = e.target.closest("[data-pick]"); if (pk) { var i = +pk.dataset.pick; if (FB.picks[i]) openList(FB.picks.slice(), i, "Related · " + SQ.q, null); }
  });
  var FB = { picks: [] };
  function renderFallback(d) {
    var el = $("#results"); SQ.done = true; SQ.more = false;
    var picks = ((d && d.results) || []).map(liveItem).filter(function (v) { return v && okForProfile(v, true) && !(SQ.music && !musicHitOk(v)); }).slice(0, 6);
    if (picks.length < 4 && SQ.music && !(P && P.kids)) D.music.filter(function (v) { return okForProfile(v, true) && !picks.some(function (x) { return x.v === v.v; }); }).slice(0, 6 - picks.length).forEach(function (v) { picks.push(v); });
    if (picks.length < 4) reelPool().filter(function (v) { return !(SQ.music && !musicHitOk(v)); }).filter(function (v) { return okForProfile(v, true) && !picks.some(function (x) { return x.v === v.v; }); }).slice(0, 6 - picks.length).forEach(function (v) { picks.push(v); });
    picks.forEach(function (v) { v.lanes = lanesOf(v); v.tier = tierOf(v); }); FB.picks = picks;
    var topics = P.kids ? ["David", "Noah", "Jesus", "Moses", "Daniel", "Worship"] : isTeen() ? ["BibleProject", "Jesus", "Faith", "Worship", "Christian rock", "Hope"] : ["Healing", "Prayer", "Testimony", "Peace", "Marriage", "Scripture"];
    $("#addChBtn").classList.add("fb-hide");   /* the fallback has its own Add a Channel button */
    el.insertAdjacentHTML("beforeend", '<div class="sr-fallback"><div class="sr-fb-h">No exact match for “' + esc(SQ.q) + '” — try these related videos or topics</div>' +
      '<div class="chips sr-fb-chips">' + topics.map(function (t) { return '<button type="button" data-sq="' + esc(t) + '">' + esc(t) + "</button>"; }).join("") + "</div>" +
      (P.kids ? "" : '<button class="addch-btn sr-addch" type="button"><b>➕ Add a Channel or Preacher</b><span>Looking for a pastor or ministry we don\'t have yet? Suggest them</span></button>') +
      (picks.length ? '<h5>Related videos</h5>' + picks.map(function (v, i) { return '<button class="rrow" type="button" data-pick="' + i + '"><img alt="" loading="lazy" src="' + esc(thumbOf(v.v)) + '"><div><b>' + esc(dispTitle(v.t)) + "</b><span>" + esc(v.a) + "</span></div></button>"; }).join("") : "") + "</div>");
  }
  function watchMore() {
    var s = $("#results .sr-more"); if (!s) return;
    if (!moreObs && window.IntersectionObserver) moreObs = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) searchMore(); }); }, { root: $("#vSearch .scroll"), rootMargin: "450px 0px" });
    if (moreObs) { moreObs.disconnect(); moreObs.observe(s); }
  }
  function searchMore() {
    if (SQ.busy || SQ.done || !SQ.q) return; var seq = SQ.seq; SQ.page++; if (SQ.page > 8) { SQ.done = true; return; } SQ.busy = true;
    var el = $("#results"); if (!el.querySelector(".sr-spin")) el.insertAdjacentHTML("beforeend", '<div class="sr-spin">Finding more…</div>');
    getJSON("search?q=" + encodeURIComponent(SQ.lq || SQ.q) + "&page=" + SQ.page).then(function (d) {
      SQ.busy = false; if (seq !== SQ.seq) return;
      if (!(d && d.more)) SQ.done = true;
      var n = addLive(d, seq);
      if (!n) { SQ.empty++; if (SQ.empty >= 2) { SQ.done = true; SQ.more = false; $("#results").querySelectorAll(".sr-more,.sr-loadmore").forEach(function (s) { s.remove(); }); } else searchMore(); } else { SQ.empty = 0; nearBottomSoon(); }
    });
  }
  function runSearch(q) {
    q = String(q || "").trim(); var seq = ++SQ.seq; clearTimeout(SQ.t);
    runSearchLocal(q); $("#addChBtn").classList.remove("fb-hide"); if (!q || q.length < 2) { SQ.done = true; return; }
    SQ.q = q; SQ.music = isMusicQ(q); SQ.lq = musicLiveQ(q); SQ.page = 0; SQ.busy = false; SQ.done = false; SQ.empty = 0; SQ.more = true;
    var el = $("#results"); el.insertAdjacentHTML("beforeend", '<div class="sr-spin">Searching all of JesusTV.app…</div>');
    SQ.t = setTimeout(function () {
      getJSON("search?q=" + encodeURIComponent(SQ.lq || q)).then(function (d) {
        if (seq !== SQ.seq) return;
        if (!d || d.fallback) SQ.done = true;
        var n = addLive(d, seq);
        if (d && !d.fallback && !SQ.done && !searchHits.length && !$("#results .vcard")) { SQ.done = true; renderFallback(d); }
        try { postJSON("searchlog", { term: q.slice(0, 60), results: !!(n || searchHits.length) }); intelSend("search", "", q.slice(0, 60)); } catch (e) {}
      });
    }, 350);
  }

  /* ---------- Android home-screen PiP bridge (ported from /app/pip.js; APK 1.0.14 MainActivity + JRNative) ----------
   * Reports (playing, landscape) to JRNative.setPlayback every 500 ms and on play/pause/slide change, so pressing Home floats
   * the video only while one plays. Native calls JRPip.set(true/false) on PiP enter/exit: body.native-pip-mode shows only the
   * player, and the hidden-page pause is skipped while the PiP window is visible. Leaving PiP while hidden pauses at once. */
  var JP = window.JRPip = { on: false };
  function nativeApp() { try { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; } }
  function pipState() {
    /* TA-34: loaded and not paused (Reels and Series clips share the one PL player); a video still buffering counts as playing. */
    var playing = PL.on >= 0 && !!PL.cur && (PL.playing || !PL.paused) && !PL.paused && !readerOpen() && (curTab === "reels" || PL.pip || PL.fs);
    if (document.hidden && !JP.on) playing = false;
    return [!!playing, !!(PL.cur && PL.cur.type === "clip")];
  }
  var lastRep = "";
  function nativeReport() {
    if (!nativeApp() || !window.JRNative || !JRNative.setPlayback) return;
    var s = pipState(), k = s[0] + "|" + s[1]; if (k === lastRep) return; lastRep = k;
    try { JRNative.setPlayback(s[0], s[1]); } catch (e) {}
  }
  setInterval(nativeReport, 500);
  JP.state = pipState; JP.report = nativeReport;
  JP.set = function (on) {
    on = !!on; JP.on = on;
    document.body.classList.toggle("native-pip-mode", on);
    if (on) { hideUpNext(); ctl.classList.add("hide"); }
    else {
      placeHostSoon();
      if (document.hidden) { try { if (PL.ready && PL.on >= 0) PL.yt.pauseVideo(); } catch (e) {} }   /* PiP closed / screen off: never play hidden */
    }
    try { window.dispatchEvent(new CustomEvent("jr-pip", { detail: { on: on } })); } catch (e) {}
  };

  /* ---------- phone Back button (APK MainActivity calls window.jrHandleBack(); false = leave the app) ---------- */
  var backAt = 0;
  function backVisible(el) { if (!el || el.classList.contains("hidden") || el.hidden) return false; var cs = getComputedStyle(el); return cs.display !== "none" && cs.visibility !== "hidden"; }
  window.__jrHandleBack = function () {
    try {
      /* (a) open overlays: full screen, reader, modal / sheet / creator / Manage profiles, search, series detail/sheet */
      if (PL.fs) { fsExit(false); return true; }
      if (readerOpen()) { rdBack(false); return true; }
      if (!$("#modal").classList.contains("hidden")) { $("#modal").classList.remove("cr-modal"); closeModal(); return true; }
      var intel = document.getElementById("intelOverlay"); if (intel) { intel.remove(); return true; }
      if (window.Series && Series.sheetOpen && Series.sheetOpen()) { Series.closeSheet(); return true; }
      var det = document.getElementById("srDetail"); if (det) { det.classList.remove("on"); setTimeout(function () { det.remove(); }, 220); return true; }
      if (curTab === "search") { switchTab(typeof prevTab !== "undefined" && prevTab && prevTab !== "search" ? prevTab : "reels"); return true; }
      if ($("#main").classList.contains("hidden")) return false;   /* Who's watching? */
      /* (b) Series / Full Movie / Music player -> previous tab/feed */
      if (PL.ctx) { closeSeries(false); return true; }
      /* (c) other tabs -> Reels */
      if (curTab !== "reels") { switchTab("reels"); return true; }
      /* (d) Reels: step back to the previous Reel */
      var idx = Math.round(feedEl.scrollTop / Math.max(1, feedEl.clientHeight));
      if (idx > 0 || PL.active > 0) { goTo(Math.max(0, (idx > 0 ? idx : PL.active) - 1)); return true; }
      /* (e) root: double Back to exit */
      if (Date.now() - backAt < 2000) return false;
      backAt = Date.now(); toast("Press back again to exit", 2000); return true;
    } catch (e) { return false; }
  };
  window.jrHandleBack = function () { return window.__jrHandleBack(); };

  /* ---------- JesusReels share / deep links: /app/?v=<id>, /app/?series=<id>&part=N, /app/v/<id>, JRDeepLink.open(id) ---------- */
  var DL = (function () {
    try {
      var q = new URLSearchParams(location.search), sid = q.get("series") || q.get("sid"), v = q.get("v"), party = q.get("party"), langTl = q.get("lang") === "tl";
      if (langTl) {
        try { window.__JR_LANG_TL_LINK = true; } catch (eL) {}
      }
      if (!v) { var m = location.pathname.match(/\/v\/([\w:.-]{4,60})/); if (m) v = m[1]; }
      /* TA-74 (?v=1220a): ?v=<build> cache-busters (e.g. ?v=1219b, ?v=1220a) are NOT shared-video links. Only a real YouTube id
         (11 chars, optionally prefixed replay:/live:/yt:/ms:/vid:/clip: or x:<11>) opens as a deep link; otherwise show Who's watching? so the profile tap unlocks sound. */
      if (v && !/^(?:(?:replay|live|yt|ms|vid|clip):)?[A-Za-z0-9_-]{11}$/i.test(String(v).trim()) && !/:[A-Za-z0-9_-]{11}$/.test(String(v).trim())) v = null;
      if (v) v = cleanVidId(v);
      if (v && !/^[\w:.-]{4,60}$/.test(v)) v = null;
      if (party && !/^[A-Za-z0-9]{4,12}$/.test(party)) party = null;
      return party || sid || v || langTl ? { party: party ? party.toUpperCase() : null, sid: sid, part: Math.max(1, parseInt(q.get("part") || "1", 10) || 1), v: v, langTl: langTl } : null;
    } catch (e) { return null; }
  })();
  function defaultAdultProfile() {
    var lastId = LS.get("jrm_last", "");
    var last = profiles.find(function (p) { return p.id === lastId && !p.kids && tierOfProfile(p) === "adult"; });
    return last || profiles.find(function (p) { return p.id === "dad"; }) || profiles.find(function (p) { return !p.kids; }) || profiles[0];
  }
  function consumeDeepLink() {
    var d = DL; DL = null; if (!d || !P) return false;
    if (d.langTl && !P.kids) {
      setLangPref("tl"); LS.set(langKey() + "_asked", true);
      renderLanes();
      toast("🇵🇭 Tagalog on · tap Switch to English anytime");
      if (!d.party && !d.sid && !d.v) { switchTab("reels", true); render(buildFeed(), 0); return true; }
    }
    if (d.party) {   /* Build 1230a: shared Watch Together invite links (?party=CODE) were dropped here while loading */
      if (P.kids) { cleanPartyUrl(); return false; }
      switchTab("reels", true); render(buildFeed(), 0);
      openWatchParty(d.party);
      return true;
    }
    if (d.sid && /^[A-Za-z0-9_-]{2,48}$/.test(d.sid)) { render(buildFeed(), 0); openSeries(d.sid, d.part - 1, !!P.kids); return true; }
    if (!d.v) return false;
    var vid = cleanVidId(d.v);
    var hit = D.reels.concat(D.clips).filter(function (x) { return x.v === vid || x.id === vid || x.id === d.v; })[0];
    var missing = !hit;
    if (!hit && /^[A-Za-z0-9_-]{11}$/.test(vid)) hit = { type: "reel", id: "yt:" + vid, v: vid, t: "Shared on JesusTV.app", a: "", tier: 1, sharedMissing: true, noVerse: true };
    if (!hit) return false;
    hit = Object.assign({}, hit); hit.lanes = lanesOf(hit); hit.tier = hit.tier || tierOf(hit);
    if (/^[A-Za-z0-9_-]{11}$/.test(vid)) hit.sharedLink = true;
    var items = buildFeed().filter(function (x) { return x.v !== hit.v; }); items.unshift(hit);
    render(items, 0);
    if (/^[A-Za-z0-9_-]{11}$/.test(vid)) resolveShared(hit, vid, missing);
    return true;
  }

  /* ---------- TA-89: shared ?v= links ----------
   * A shared video that is not in the loaded Reels/Series catalog used to show the placeholder "Shared on JesusReels" and a
   * hash-picked verse (unrelated to the verse in the share text). Now:
   *  - look the id up in every catalog the app has (Reels, Series clips, Music, Music tracks, Live churches + Sunday replays)
   *  - otherwise ask /watch/api/share-meta for the real YouTube title/channel (never invented)
   *  - verse: use the catalog item's own verse when found (same verse the sharer saw); otherwise, if the real title/channel
   *    matches a verse keyword, use that; otherwise show no verse instead of an unrelated one.
   *  - upcoming scheduled live: honest "hasn't started yet" state with the scheduled start, instead of Tap to Retry. */
  var SHARED_META = {};
  function sharedFetchJSON(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function sharedLocalFind(vid) {
    var pools = [D.reels, D.clips, D.kidReels, D.teenReels, D.music, D.mtSearch, D.musicShorts, D.kidParts, D.bibleClips, D.kidsBibleClips, D.communityClips, D.dramaClips];
    for (var p = 0; p < pools.length; p++) { var arr = pools[p] || []; for (var i = 0; i < arr.length; i++) { var x = arr[i]; if (x && x.v === vid && x.t) return x; } }
    var lists = [];
    [D.series, D.teenSeries, D.kidsSeries].forEach(function (L) { (L || []).forEach(function (sr) { if (sr && Array.isArray(sr.episodes)) lists.push(sr); }); });
    Object.keys(D.teenLocal || {}).concat(Object.keys(D.dramaLocal || {})).forEach(function (k) { var sr = (D.teenLocal || {})[k] || (D.dramaLocal || {})[k]; if (sr && Array.isArray(sr.episodes)) lists.push(sr); });
    if (D.mt && D.mt.tracks && D.mt.tracks[vid]) { var t = D.mt.tracks[vid]; return { type: "reel", id: "mt:" + vid, v: vid, t: t.t || "", a: t.a || "", theme: "music christian music " + (t.g || ""), verse: t.verse || null, music: true, tier: 1 }; }
    for (var q = 0; q < lists.length; q++) { var sr2 = lists[q]; for (var j = 0; j < sr2.episodes.length; j++) { var e = sr2.episodes[j]; if (e && e.v === vid) return partItem(sr2, e, j, false); } }
    return null;
  }
  function sharedLiveFind(vid) {
    var live = (D.liveChurches || []).filter(function (x) { return x && x.id === vid; })[0];
    if (live) return { type: "reel", id: "live:" + vid, v: vid, t: live.title || "Live Church Service", a: live.author || "Church", theme: "church worship live", tier: 1 };
    var rep = (D.verifiedReplays || []).concat(D.moreLiveChurches || [], D.dialectLive || []).filter(function (x) { return x && (x.id || x.v) === vid; })[0];
    if (rep) return { type: "reel", id: "replay:" + vid, v: vid, t: rep.title || rep.t || "Sunday Service", a: rep.author || rep.a || "Church", theme: "church worship sermon", tier: 1 };
    /* TA-89: a shared church stream the player already marked dead on this device is still the same church item (same verse as shared) */
    var raw = (D.sharedLiveRaw || []).filter(function (x) { return x && x.id === vid; })[0];
    if (raw) return { type: "reel", id: "replay:" + vid, v: vid, t: raw.title || "Sunday Service", a: raw.author || "Church", theme: raw.replay ? "church worship sermon" : "church worship live", tier: 1 };
    return null;
  }
  function verseKeywordHit(v) { try { return !!(window.JRVerses && JRVerses.keywordHit && JRVerses.keywordHit(v)); } catch (e) { return false; } }
  function sharedFmtStart(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) return "";
    try { return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return d.toLocaleString(); }
  }
  function sharedSlide(v) { var i = PL.items.indexOf(v); if (i < 0) i = 0; var el = feedEl.children[i]; return el && el.classList.contains("slide") ? el : null; }
  function sharedRepaint(v) {
    var el = sharedSlide(v); if (!el) return;
    var cap = el.querySelector(".cap"); if (!cap) return;
    var ttl = cap.querySelector(".ttl"); if (ttl) ttl.textContent = dispTitle(v.t || "");
    var who = cap.querySelector(".who");
    if (v.a && who && who.tagName !== "BUTTON") {
      var tier = v.tier === 1 ? '<span class="tier t1">TOP</span>' : "";
      who.outerHTML = '<button class="who" data-a="creator" type="button" aria-label="More from ' + esc(v.a) + '">' + esc(v.a) + tier + '<span class="who-go">›</span></button>';
    } else if (v.a && who && who.childNodes[0] && who.childNodes[0].nodeType === 3) { who.childNodes[0].nodeValue = v.a; who.setAttribute("aria-label", "More from " + v.a); }
    var oldBar = cap.querySelector(".vbar"); var vh = verseHTML(v);
    if (oldBar) { if (vh) oldBar.outerHTML = vh; else oldBar.remove(); } else if (vh) cap.insertAdjacentHTML("afterbegin", vh);
    var note = cap.querySelector(".shared-state");
    if (v.notStarted || v.unavailable || v.missedStart) {
      var txt = v.unavailable ? "This video isn't available on JesusTV.app right now." : v.missedStart ? "This live didn't start." + (v.startAt && sharedFmtStart(v.startAt) ? " It was scheduled for " + sharedFmtStart(v.startAt) + "." : "") : "This live hasn't started yet." + (v.startAt && sharedFmtStart(v.startAt) ? " It starts " + sharedFmtStart(v.startAt) + "." : " Check back at the scheduled time.");
      if (!note) { note = document.createElement("div"); note.className = "shared-state"; note.setAttribute("role", "status"); cap.insertBefore(note, cap.querySelector(".ttl")); }
      note.textContent = txt;
    } else if (note) note.remove();
    fillVerses(el); setTimeout(tuneVerses, 60);
    if (PL.cur === v || PL.items[PL.active] === v) lpRenderSafe();
  }
  function lpRenderSafe() { try { var it = PL.cur || PL.items[PL.active]; if (LP.state !== "off" || (it && (it.notStarted || it.unavailable) && PL.on >= 0)) lpRender(); } catch (e) {} }
  /* TA-89 later live cases (YouTube approach), always staying on the same shared video:
   *  - scheduled live not started yet -> "hasn't started yet" + start time
   *  - still not started 1 hour after its scheduled start -> "This live didn't start."
   *  - live started / ended with the recording kept (same id plays) -> normal playback
   *  - removed / private / recording not kept -> "unavailable" */
  var SHARED_MISSED_MS = 60 * 60 * 1000, SHARED_POLL = {};
  function sharedApplyState(hit, vid, meta, missing) {
    var st = meta.state, start = meta.startAt ? Date.parse(meta.startAt) : NaN;
    if (st === "upcoming") {
      hit.startAt = meta.startAt || hit.startAt || null;
      if (isFinite(start) && Date.now() > start + SHARED_MISSED_MS) { hit.missedStart = true; hit.notStarted = false; }
      else if (!hit.notStarted) { hit.notStarted = true; hit.missedStart = false; intelSend("play_err", vid, "", { code: "upcoming" }); }
      sharedPoll(hit, vid);
    } else if (st === "unavailable" && !hit.unavailable) {   /* shared link only: resolveShared runs only for ?v= links */
      hit.unavailable = true; hit.notStarted = false; hit.missedStart = false;
      intelSend("play_err", vid, "", { code: "unavailable" });
    } else if ((st === "ok" || st === "live") && (hit.notStarted || hit.missedStart)) {
      hit.notStarted = false; hit.missedStart = false; hit.unavailable = false;
      try { if (PL.cur === hit && PL.yt && PL.yt.loadVideoById) PL.yt.loadVideoById(vid); } catch (e) {}
    }
    if (st === "upcoming") hit.sharedWasUpcoming = true;
  }
  function sharedPoll(hit, vid) {
    if (SHARED_POLL[vid]) return;
    SHARED_POLL[vid] = setInterval(function () {
      if (PL.items.indexOf(hit) < 0 || hit.unavailable) { clearInterval(SHARED_POLL[vid]); delete SHARED_POLL[vid]; return; }
      getJSON("share-meta?id=" + encodeURIComponent(vid) + "&fresh=" + Math.floor(Date.now() / 60000)).then(function (m) {
        if (!m || !m.ok) return;
        var before = [hit.notStarted, hit.missedStart, hit.unavailable].join();
        sharedApplyState(hit, vid, m, !!hit.sharedMissing);
        if (before !== [hit.notStarted, hit.missedStart, hit.unavailable].join()) sharedRepaint(hit);
        if (m.state !== "upcoming") { clearInterval(SHARED_POLL[vid]); delete SHARED_POLL[vid]; }
      });
    }, 60000);
  }
  function resolveShared(hit, vid, missing) {
    var meta = null, metaDone = false, catDone = !missing;
    var apply = function () {
      if (missing) {
        var found = catDone ? (sharedLocalFind(vid) || sharedLiveFind(vid)) : null;
        if (found) {
          hit.t = found.t || hit.t; hit.a = found.a || hit.a;
          if (found.theme) hit.theme = found.theme;
          if (found.verse && found.verse.ref) hit.verse = found.verse;
          if (found.tags) hit.tags = found.tags;
          hit.sharedMissing = false; hit.noVerse = false;
        } else if (meta && meta.title && hit.sharedMissing !== false) {
          hit.t = meta.title; hit.a = meta.author || hit.a || "";
        }
        if (found || metaDone) {
          if (hit.sharedMissing) { var known = !!(hit.verse && hit.verse.ref) || verseKeywordHit(hit); hit.noVerse = !known; }
          else hit.noVerse = false;
        }
        if (hit.t === "Shared on JesusTV.app" && meta && meta.state === "unavailable") hit.t = "Video unavailable";
      }
      if (metaDone && meta) sharedApplyState(hit, vid, meta, missing);
      if (metaDone) SHARED_META[vid] = meta;
      sharedRepaint(hit);
    };
    /* TA-89: the real title + upcoming state come from share-meta alone; do not wait for the slower catalog / Live requests */
    getJSON("share-meta?id=" + encodeURIComponent(vid)).then(function (m) { meta = m && m.ok ? m : null; metaDone = true; apply(); });
    if (missing) {
      var secP = ensureSecondaryData().catch(function () {});
      var liveP2 = getJSON("live-churches").then(function (d) {
        if (!d) return;
        D.sharedLiveRaw = [].concat(d.featured || d.live || [], d.moreLive || [], d.replays || []);
        if (D.liveFetchedAt) return;
        D.liveChurches = (Array.isArray(d.featured) ? d.featured : (Array.isArray(d.live) ? d.live : [])).filter(isCleanLiveStream);
        D.verifiedReplays = (Array.isArray(d.replays) ? d.replays : []).filter(isCleanLiveStream);
      }).catch(function () {});
      /* verse: church/music catalog match can arrive before the full catalog; repaint as each lands */
      liveP2.then(function () { if (!catDone) apply(); });
      Promise.all([secP, liveP2]).then(function () { catDone = true; apply(); });
    }
  }
  window.JRDeepLink = { open: function (id) {
    var vid = cleanVidId(id);
    DL = /^[\w:.-]{4,60}$/.test(vid) ? { v: vid } : null;
    if (!P && DL) { choose(defaultAdultProfile()); return; }
    if (P && D.ready) { if (PL.ctx) closeSeries(true); switchTab("reels", true); consumeDeepLink(); }
  } };

  /* ---------- ➕ Add a Channel or Preacher (Search + Profile) -> POST /watch/api/church-submit (validated, rate-limited, deduped) ---------- */
  function ytLinkKind(u) {
    u = String(u || "").trim(); if (!u) return null;
    if (/^@[\w.-]{3,60}$/.test(u)) return "channel";
    if (/^UC[\w-]{22}$/.test(u)) return "channel";
    var x; try { x = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u); } catch (e) { return null; }
    var h = x.hostname.toLowerCase().replace(/^(www|m|music)\./, ""), p = x.pathname.replace(/\/+$/, "");
    if (h === "youtu.be") return /^\/[\w-]{11}$/.test(p) ? "video" : null;
    if (h !== "youtube.com") return null;
    if (/^\/channel\/UC[\w-]{22}(\/|$)/.test(p) || /^\/@[\w.-]{3,60}(\/|$)/.test(p) || /^\/(c|user)\/[\w.-]{2,60}(\/|$)/i.test(p)) return "channel";
    if (p === "/watch" && /^[\w-]{11}$/.test(x.searchParams.get("v") || "")) return "video";
    if (/^\/(shorts|live|embed)\/[\w-]{11}$/.test(p)) return "video";
    return null;
  }
  function volStats() { return LS.get("jr_vol_stats", { total: 0, videos: 0, churches: 0, verses: 0, flags: 0, name: "" }); }
  function volProfileCardHTML() {
    var vs = volStats(), n = vs.total | 0;
    var parts = [];
    if (vs.churches) parts.push(vs.churches + (vs.churches === 1 ? " church" : " churches"));
    if (vs.videos) parts.push(vs.videos + (vs.videos === 1 ? " video" : " videos"));
    if (vs.verses) parts.push(vs.verses + (vs.verses === 1 ? " verse" : " verses"));
    if (vs.flags) parts.push(vs.flags + (vs.flags === 1 ? " flag" : " flags"));
    var badge = n ? '<span class="vol-badge">🏅 JesusTV.app Volunteer · ' + n + ' shared' + (parts.length ? ' (' + parts.join(" · ") + ')' : '') + '</span>' : '<span class="vol-badge">🤝 Join the Volunteer Team</span>';
    return '<button class="vol-card" data-p="volunteer" type="button"><div><b>🤝 Serve · Add a Church or Video</b><span>Help grow JesusTV.app — add a church, match a Bible verse, or flag a clip</span>' + badge + '</div><small style="color:var(--gold);font-size:18px">›</small></button>';
  }
  function openVolunteerModal(initialTab) {
    if (P && P.kids) return;
    var tab = initialTab === "verse" ? "verse" : (initialTab === "flag" ? "flag" : "video");
    var defCat = initialTab === "church" ? "Live Church" : "Adult";
    var cur = PL.items[PL.active];
    var curId = (cur && (cur.v || cur.id)) || "";
    var curTitle = (cur && cur.t) || "";
    var vs = volStats();
    function draw() {
      var body = "";
      if (tab === "video") {
        body =
          '<label class="vol-lbl" for="volUrl">YouTube video or church channel URL</label>' +
          '<input id="volUrl" class="vol-in" type="url" placeholder="Paste a YouTube link" autocomplete="off">' +
          '<label class="vol-lbl" for="volCat">Category</label>' +
          '<select id="volCat" class="vol-sel">' +
            ["Adult", "Teen", "Kids", "Music", "Live Church"].map(function (c) { return '<option value="' + c + '"' + (c === defCat ? " selected" : "") + '>' + c + "</option>"; }).join("") +
          "</select>" +
          '<label class="vol-lbl" for="volName">Your first name (optional · for "Shared by" credit)</label>' +
          '<input id="volName" class="vol-in" type="text" maxlength="40" value="' + esc(vs.name || "") + '" placeholder="e.g. Mark">' +
          '<label class="vol-lbl" for="volNote">Note (optional)</label>' +
          '<input id="volNote" class="vol-in" type="text" maxlength="240" placeholder="Service, testimony, song…">';
      } else if (tab === "verse") {
        body =
          (curTitle ? '<p class="sub" style="margin:0 0 6px">Current clip: <b>' + esc(curTitle) + "</b></p>" : "") +
          '<label class="vol-lbl" for="volVid">Video ID or URL</label>' +
          '<input id="volVid" class="vol-in" type="text" value="' + esc(curId) + '" placeholder="YouTube ID or link">' +
          '<label class="vol-lbl" for="volRef">Better Bible verse reference</label>' +
          '<input id="volRef" class="vol-in" type="text" maxlength="60" placeholder="e.g. Psalm 23:1">' +
          '<label class="vol-lbl" for="volNote">Why this verse fits (optional)</label>' +
          '<input id="volNote" class="vol-in" type="text" maxlength="240" placeholder="Optional note">';
      } else {
        body =
          (curTitle ? '<p class="sub" style="margin:0 0 6px">Flagging: <b>' + esc(curTitle) + "</b></p>" : "") +
          '<label class="vol-lbl" for="volVid">Video ID or URL</label>' +
          '<input id="volVid" class="vol-in" type="text" value="' + esc(curId) + '" placeholder="YouTube ID or link">' +
          '<label class="vol-lbl" for="volReason">Reason</label>' +
          '<select id="volReason" class="vol-sel">' +
            '<option value="broken">Broken / won’t play</option>' +
            '<option value="off_topic">Off-topic / not about Jesus</option>' +
            '<option value="ai_slop">AI slop / AI music farm</option>' +
            '<option value="inappropriate">Inappropriate</option>' +
          "</select>" +
          '<label class="vol-lbl" for="volNote">Details (optional)</label>' +
          '<input id="volNote" class="vol-in" type="text" maxlength="240" placeholder="What’s wrong with this clip?">';
      }
      openModal(
        '<h3>🤝 JesusTV.app Volunteer Team</h3>' +
        '<p class="sub">Every link is verified live. Reliable volunteers earn Trusted Volunteer status.</p>' +
        '<div class="vol-tabs">' +
          '<button class="vol-tab' + (tab === "video" ? " on" : "") + '" data-vt="video" type="button">➕ Church / Video</button>' +
          '<button class="vol-tab' + (tab === "verse" ? " on" : "") + '" data-vt="verse" type="button">📖 Match Verse</button>' +
          '<button class="vol-tab' + (tab === "flag" ? " on" : "") + '" data-vt="flag" type="button">🚩 Flag Clip</button>' +
        "</div>" +
        '<form id="volForm">' + body +
          '<div id="volMsg" class="vol-msg hidden"></div>' +
          '<button id="volSubmit" class="mbtn gold" type="submit" style="margin-top:12px">Submit</button>' +
          '<button class="mbtn" type="button" id="volCancel">Close</button>' +
        "</form>"
      );
      $("#modal").querySelectorAll("[data-vt]").forEach(function (b) {
        b.addEventListener("click", function () { tab = b.dataset.vt; draw(); });
      });
      var can = $("#volCancel"); if (can) can.addEventListener("click", closeModal);
      var frm = $("#volForm");
      if (frm) frm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var msg = $("#volMsg"), btn = $("#volSubmit");
        msg.className = "vol-msg hidden"; msg.textContent = "";
        var payload = { did: DID + ":" + P.id };
        if (tab === "video") {
          var cat = $("#volCat").value;
          payload.kind = cat === "Live Church" ? "church" : "video";
          payload.url = ($("#volUrl").value || "").trim();
          payload.category = cat;
          payload.name = ($("#volName").value || "").trim();
          payload.note = ($("#volNote").value || "").trim();
        } else if (tab === "verse") {
          payload.kind = "verse";
          payload.vidId = ($("#volVid").value || "").trim();
          payload.verseRef = ($("#volRef").value || "").trim();
          payload.note = ($("#volNote").value || "").trim();
        } else {
          payload.kind = "flag";
          payload.vidId = ($("#volVid").value || "").trim();
          payload.reason = $("#volReason").value;
          payload.note = ($("#volNote").value || "").trim();
        }
        btn.disabled = true; btn.textContent = "Verifying…";
        postJSON("volunteer/submit", payload).then(function (r) {
          btn.disabled = false; btn.textContent = "Submit";
          if (!r || !r.ok) {
            msg.className = "vol-msg err";
            msg.textContent = (r && r.message) || "Could not submit — check the link and try again.";
            return;
          }
          var st = r.stats || volStats();
          if (!r.stats) {
            st.total = (st.total | 0) + 1;
            if (payload.kind === "video") st.videos = (st.videos | 0) + 1;
            else if (payload.kind === "church") st.churches = (st.churches | 0) + 1;
            else if (payload.kind === "verse") st.verses = (st.verses | 0) + 1;
            else if (payload.kind === "flag") st.flags = (st.flags | 0) + 1;
            if (payload.name) st.name = payload.name;
          }
          LS.set("jr_vol_stats", st);
          if (curTab === "profile") renderProfile();
          var e = r.entry || {};
          msg.className = "vol-msg ok";
          msg.textContent = payload.kind === "video" || payload.kind === "church"
            ? "✅ Verified & queued" + (e.status === "trusted" ? " (Trusted channel!)" : "") + ": " + (e.title || e.author || e.url) + (e.author ? " — " + e.author : "")
            : (payload.kind === "verse" ? "✅ Verse suggestion saved! Thank you for serving." : "✅ Clip flagged for review. Thank you for keeping JesusTV.app clean!");
          if (tab === "video") $("#volUrl").value = "";
        });
      });
    }
    draw();
  }
  function openAddChannel(from) {
    if (P && P.kids) { toast("Ask a grown-up to suggest channels 🙂"); return; }
    var type = "church";
    openModal('<div class="ac"><div class="ac-ic">➕</div><h3>Add a Channel or Preacher</h3>' +
      "<p>Know a church, pastor or Christian creator who points people to Jesus? Paste their YouTube link. Every suggestion is checked for Bible-based, family-safe content before anything goes live.</p>" +
      '<div class="ac-kind" role="radiogroup"><button type="button" class="on" data-k="church">⛪ Church</button><button type="button" data-k="preacher">🎤 Preacher / Creator</button></div>' +
      '<label class="ac-l" for="acUrl">YouTube @handle, channel or sermon link</label>' +
      '<input id="acUrl" class="ac-in" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="@yourchurch  or  youtube.com/@pastor">' +
      '<div id="acHint" class="ac-hint"></div>' +
      '<input id="acName" class="ac-in" type="text" maxlength="80" placeholder="Name (optional)">' +
      '<textarea id="acNote" class="ac-in" rows="2" maxlength="200" placeholder="Why recommend? (optional)"></textarea>' +
      '<label class="ac-perm" for="acPerm"><input id="acPerm" type="checkbox"><span>I own or represent this channel and give JesusTV.app permission to share clips on social media with credit.</span></label>' +
      '<div id="acPermBox" class="ac-permbox hidden"><label class="ac-l" for="acContact">Your handle or email for credit (optional)</label><input id="acContact" class="ac-in" type="text" maxlength="120" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="@yourhandle or email@church.org"></div>' +
      '<input id="acHp" class="ac-hp" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div id="acMsg" class="ac-msg" role="status"></div>' +
      '<div class="mbtns"><button type="button" data-ac="x">Cancel</button><button type="button" class="pri" data-ac="go">Submit</button></div></div>',
      function () { $("#modal").classList.remove("ac-modal"); });
    $("#modal").classList.add("ac-modal");
    var card = $("#modalCard"), u = $("#acUrl"), hint = $("#acHint"), msg = $("#acMsg"), go = card.querySelector('[data-ac="go"]');
    var check = function () {
      var k = ytLinkKind(u.value); if (k) { msg.textContent = ""; msg.className = "ac-msg"; } u.classList.toggle("ok", !!k); u.classList.toggle("bad", !!u.value.trim() && !k);
      hint.textContent = !u.value.trim() ? "" : k === "video" ? "✓ YouTube sermon / video link" : k ? "✓ YouTube channel" : "That doesn't look like a YouTube channel or video link yet";
      hint.className = "ac-hint" + (k ? " ok" : u.value.trim() ? " bad" : ""); return k;
    };
    u.addEventListener("input", check);
    $("#acPerm").addEventListener("change", function () { $("#acPermBox").classList.toggle("hidden", !this.checked); if (this.checked) setTimeout(function () { try { $("#acContact").focus(); } catch (e) {} }, 50); });
    card.addEventListener("click", function (e) {
      var kb = e.target.closest("[data-k]"); if (kb) { type = kb.dataset.k; card.querySelectorAll("[data-k]").forEach(function (b) { b.classList.toggle("on", b === kb); }); return; }
      var b = e.target.closest("[data-ac]"); if (!b) return;
      if (b.dataset.ac === "x") return closeModal();
      if (b.dataset.ac === "done") return closeModal();
      if (!check()) { msg.textContent = "Please paste a YouTube @handle, channel link or sermon video link."; msg.className = "ac-msg err"; u.focus(); return; }
      go.disabled = true; go.textContent = "Checking…"; msg.textContent = ""; msg.className = "ac-msg";
      var body = { url: u.value.trim(), name: $("#acName").value.trim(), note: $("#acNote").value.trim(), type: type, src: "app-" + BUILD + "-" + (from || ""), hp: $("#acHp").value, socialMediaPermission: !!$("#acPerm").checked };
      if (body.socialMediaPermission && $("#acContact").value.trim()) body.permissionContact = $("#acContact").value.trim().slice(0, 120);
      if (window.JRM_AC_DRY) body.dry = true;
      fetch(API + "church-submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j || {} }; }); })
        .then(function (x) {
          if (x.ok && x.j.ok) {
            card.innerHTML = '<div class="ac ac-done"><div class="ac-ic">🙏</div><h3>' + (x.j.duplicate ? "Already on our list" : x.j.dry ? "Link checked ✓" : "Thank you!") + "</h3><p>" +
              esc(x.j.duplicate ? "Someone already suggested this channel. We bumped it up the list." : (x.j.message || "We'll check their videos and add the best ones to JesusTV.app.")) +
              (x.j.resolved ? "<br><b>" + esc(x.j.resolved) + "</b>" : "") + '</p><div class="mbtns"><button type="button" class="pri" data-ac="done">Done</button></div></div>';
          } else { msg.textContent = (x.j && x.j.message) || (x.j && x.j.error === "slow_down" ? "Too many suggestions for now. Please try again later." : "Couldn't submit right now. Please try again."); msg.className = "ac-msg err"; go.disabled = false; go.textContent = "Submit"; }
        })
        .catch(function () { msg.textContent = "Couldn't submit. Check your connection."; msg.className = "ac-msg err"; go.disabled = false; go.textContent = "Submit"; });
    });
    setTimeout(function () { try { u.focus(); } catch (e) {} }, 250);
  }
  $("#addChBtn").addEventListener("click", function () { openAddChannel("search"); });

  /* ---------- TA-28: ⋯ sheet, Report video (Google Play UGC moderation), More from this creator ---------- */
  function sheet(html) { openModal('<div class="ac jr-sheet">' + html + "</div>", function () { $("#modal").classList.remove("ac-modal"); }); $("#modal").classList.add("ac-modal"); return $("#modalCard"); }
  function openMore(v) {
    if (!v) return;
    var canShareVid = !(P && (P.kids || isTeen()));
    var card = sheet("<h3>" + esc((v.t || "This video").slice(0, 60)) + "</h3>" +
      '<div class="sh-list sh-actions"><button type="button" data-sh="down"><i>👎</i><span>Not interested</span></button><button type="button" data-sh="snd"><i>' + (PL.sound ? "🔊" : "🔇") + '</i><span>' + (PL.sound ? "Turn sound off" : "Turn sound on") + '</span></button></div>' +
      '<div class="sh-list">' + (v.a ? '<button type="button" data-sh="creator"><i>👤</i><span>More from ' + esc(v.a) + "</span></button>" : "") +
      (canShareVid ? '<button type="button" data-sh="sharevid"><i>📤</i><span>Share a video that helped you</span></button>' : "") +
      '<button type="button" data-sh="report"><i>🚩</i><span>Report video</span></button></div>' +
      '<div class="mbtns"><button type="button" data-sh="x">Cancel</button></div>');
    card.addEventListener("click", function (e) { var b = e.target.closest("[data-sh]"); if (!b) return; var k = b.dataset.sh; if (k === "x") return closeModal(); if (k === "down" || k === "snd") { closeModal(); var slM = document.querySelector('#feed .slide[data-i="' + PL.active + '"]'); if (k === "down" && slM) vote(slM, -1); if (k === "snd") { var sbM = document.querySelector('.rb.snd'); if (sbM) sbM.click(); else { PL.webUnlocked = true; setSound(!PL.sound); } } return; } if (k === "creator") return openCreator(v); if (k === "sharevid") { closeModal(); return openGetInvolved("sharevid"); } if (k === "report") return openReport(v); });
  }
  var RP_REASONS = [["misleading", "Not Bible-based / misleading"], ["ai", "AI-generated or fake"], ["family", "Not family-safe"], ["hate", "Hateful or harassing"], ["spam", "Spam or clickbait"], ["broken", "Video won't play"], ["other", "Something else"]];
  function openReport(v) {
    if (!v) return;
    var reason = "";
    var card = sheet('<div class="ac-ic">🚩</div><h3>Report this video</h3><p>' + esc((v.t || "").slice(0, 80)) + (v.a ? " · " + esc(v.a) : "") + "</p>" +
      '<div class="rp-list" role="radiogroup">' + RP_REASONS.map(function (r) { return '<button type="button" role="radio" data-rp="' + r[0] + '">' + esc(r[1]) + "</button>"; }).join("") + "</div>" +
      '<textarea id="rpNote" class="ac-in" rows="2" maxlength="240" placeholder="Optional details"></textarea>' +
      '<div id="rpMsg" class="ac-msg" role="status"></div>' +
      '<div class="mbtns"><button type="button" data-rpa="x">Cancel</button><button type="button" class="pri" data-rpa="go" disabled>Report</button></div>');
    var go = card.querySelector('[data-rpa="go"]');
    card.addEventListener("click", function (e) {
      var rb = e.target.closest("[data-rp]"); if (rb) { reason = rb.dataset.rp; card.querySelectorAll("[data-rp]").forEach(function (x) { x.classList.toggle("on", x === rb); x.setAttribute("aria-checked", x === rb ? "true" : "false"); }); go.disabled = false; return; }
      var b = e.target.closest("[data-rpa]"); if (!b) return;
      if (b.dataset.rpa === "x" || b.dataset.rpa === "done") return closeModal();
      if (!reason) return;
      go.disabled = true; go.textContent = "Sending…";
      var note = ($("#rpNote").value || "").trim().slice(0, 240);
      var p = window.JRM_RP_DRY ? Promise.resolve({ ok: true, dry: true }) : postJSON("report", { did: DID, id: v.id, reason: reason, note: (v.type === "clip" ? "[clip " + v.v + " " + v.start + "-" + v.end + "] " : (/^yt:/.test(v.id) ? "[yt " + v.v + "] " : "")) + note });
      p.then(function () {
        S.hidden[v.id] = 1; save();
        card.innerHTML = '<div class="ac ac-done jr-sheet"><div class="ac-ic">🙏</div><h3>Thanks for reporting</h3><p>We hid this video for you, and a moderator will review it. Reports help keep JesusTV.app safe for families.</p><div class="mbtns"><button type="button" class="pri" data-rpa="done">Done</button></div></div>';
        var i = PL.items.indexOf(v); if (i >= 0 && PL.active === i) setTimeout(function () { goTo(i + 1); }, 400);
      });
    });
  }
  function creatorKey(a) { return String(a || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
  function creatorItems(v) {
    var k = creatorKey(v.a), seen = {}, out = [];
    if (!k) return out;
    [].concat(D.reels, P && P.kids ? D.kidReels : [], isTeen() ? D.teenReels : [], P && !P.kids ? D.music : [], D.clips, P && P.kids ? D.kidsBibleClips : [].concat(D.bibleClips, D.communityClips, isTeen() ? [] : D.dramaClips), PL.feedItems || [], PL.items).forEach(function (x) {
      if (!x || x.type === "vibe" || creatorKey(x.a) !== k || blocked(x)) return;
      if (P && P.kids && !kidSafe(x)) return;
      if (isTeen() && !teenSafe(x)) return;
      if (P && !P.kids && !isTeen() && adultWeak(x)) return;
      var id = x.v + ":" + (x.start | 0); if (seen[id]) return; seen[id] = 1;
      if (S.hidden[x.id] || D.votes.hidden.indexOf(x.id) >= 0) return;
      out.push(x);
    });
    return out.sort(function (a, b) { return (a.type === "clip") - (b.type === "clip") || (a.sid === b.sid ? (a.n | 0) - (b.n | 0) : 0) || (b.ts || 0) - (a.ts || 0); });
  }
  /* Play 1.0.19: "More from [creator]" groups multi-part Series into ONE card per series (clean title + parts badge). */
  var CR_PART_RE = /^\s*(?:part|ep(?:isode)?)\s*\d+\s*[\u00b7:\-\u2013|]\s*/i;
  function crCleanTitle(t) { return String(t || "").replace(CR_PART_RE, "").trim(); }
  function crSeriesKey(x) {
    if (x.sid) return "sid:" + x.sid;
    if (x.seriesId) return "sid:" + x.seriesId;
    if (x.series) return "ser:" + String(x.series).trim().toLowerCase();
    if (CR_PART_RE.test(String(x.t || ""))) return "ser:" + crCleanTitle(x.t).toLowerCase();
    return "";
  }
  function creatorGroups(items) {
    var groups = [], byKey = {}, seenV = {}, seriesVids = {};
    items.forEach(function (x) {
      var k = crSeriesKey(x); if (!k) return;
      var g = byKey[k];
      if (!g) { g = byKey[k] = { series: true, key: k, sid: x.sid || x.seriesId || "", parts: [], vids: {} }; groups.push(g); }
      if (!g.sid && (x.sid || x.seriesId)) g.sid = x.sid || x.seriesId;
      var pk = x.v + ":" + (x.start | 0); if (g.vids[pk]) return; g.vids[pk] = 1;
      g.parts.push(x); seriesVids[x.v] = 1;
    });
    groups.forEach(function (g) {
      g.parts.sort(function (a, b) { return (a.n | 0) - (b.n | 0); });
      var f = g.parts[0];
      g.title = crCleanTitle(f.series || "") || crCleanTitle(f.t) || "Series";
      g.v = f.v;
    });
    items.forEach(function (x) {
      if (crSeriesKey(x) || !x.v || seenV[x.v] || seriesVids[x.v]) return;   /* standalone: dedupe by video ID, skip videos already shown as a series */
      seenV[x.v] = 1;
      groups.push({ series: false, item: x, title: crCleanTitle(x.t) || x.t || "", v: x.v });
    });
    return groups;
  }
  function creatorCountLabel(groups) {
    var ns = 0, np = 0, nv = 0;
    groups.forEach(function (g) { if (g.series) { ns++; np += g.parts.length; } else nv++; });
    var bits = [];
    if (ns) bits.push(ns + " series", np + " part" + (np === 1 ? "" : "s"));
    if (nv) bits.push(nv + " video" + (nv === 1 ? "" : "s"));
    return (bits.join(" \u00b7 ") || "0 videos") + " on JesusTV.app";
  }
  function openCreator(v) {
    if (!v || !v.a) return;
    var items = creatorItems(v), groups = creatorGroups(items);
    var card = sheet('<div class="cr-head"><div class="cr-av">' + esc(v.a.charAt(0).toUpperCase()) + '</div><div><h3>More from ' + esc(v.a) + "</h3><p>" + esc(creatorCountLabel(groups)) + "</p></div></div>" +
      '<div class="cr-grid">' + (groups.length ? groups.map(function (g, i) {
        var badge = g.series && g.parts.length > 1 ? '<span class="cr-badge">Series \u00b7 ' + g.parts.length + " parts</span>" : "";
        return '<button type="button" class="cr-card' + (g.series ? " cr-series" : "") + '" data-ci="' + i + '" aria-label="' + esc(g.title + (g.series && g.parts.length > 1 ? ", series, " + g.parts.length + " parts" : "")) + '"><img alt="" loading="lazy" src="' + esc(thumbOf(g.v)) + '">' + badge + '<span class="cr-t">' + esc(g.title) + "</span></button>";
      }).join("") : '<div class="empty">No other videos yet.</div>') + "</div>" +
      '<div class="mbtns"><button type="button" data-ci="x">Close</button></div>');
    $("#modal").classList.add("cr-modal");
    card.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ci]"); if (!b) return;
      if (b.dataset.ci === "x") { $("#modal").classList.remove("cr-modal"); return closeModal(); }
      var g = groups[+b.dataset.ci]; if (!g) return;
      $("#modal").classList.remove("cr-modal"); closeModal();
      if (g.series && g.sid) { openSeries(g.sid, 0, !!(P && P.kids)); return; }
      if (g.series) {
        var parts = g.parts.map(function (x) { var y = Object.assign({}, x); y.lanes = y.lanes || lanesOf(y); return y; });
        openList(parts, 0, g.title, null); return;
      }
      var singles = groups.filter(function (q) { return !q.series; }).map(function (q) { var y = Object.assign({}, q.item); y.lanes = y.lanes || lanesOf(y); return y; });
      var at = Math.max(0, singles.findIndex(function (y) { return y.v === g.v; }));
      openList(singles, at, "More from " + v.a, null);
    });
  }

  /* ---------- TA-28: Android Volume-Up unmutes the active player (MainActivity calls JRAudio.volumeUp(); old app hook = Watch.volumeUp) ---------- */
  function volumeUp() {
    PL.webUnlocked = true;
    if (!PL.sound) { setSound(true); LS.set("jrm_sound", "on"); }
    try { if (PL.ready && PL.on >= 0) { ytSound(PL.yt, true); PL.yt.playVideo(); } } catch (e) {}
    return true;
  }
  window.Watch = window.Watch || {}; window.Watch.volumeUp = volumeUp;
  window.JRSwitchTab = function (t) { switchTab(t); };
  window.JRShowLiveList = function () { switchTab("live"); };
  window.JRAudio = window.JRAudio || {}; window.JRAudio.volumeUp = volumeUp;

  /* expose a tiny test hook (read-only state) */

  /* ---------- TA-43 (?v=1218d): Live User Intel beacon (zero-PII, fire-and-forget) ---------- */
  var JR_SID = (function () {
    try {
      var s = sessionStorage.getItem("jr_sid");
      if (!s) { s = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); sessionStorage.setItem("jr_sid", s); }
      return s;
    } catch (e) { return "s" + Math.random().toString(36).slice(2, 12); }
  })();
  function intelPlatform() {
    if (nativeApp() || /Android/i.test(navigator.userAgent)) return "android";
    if (IS_IOS) return "ios";
    return "web";
  }
  function intelMode() { return P && P.kids ? "kids" : isTeen() ? "teen" : "adult"; }
  var JR_BOOT_T0 = (typeof performance !== "undefined" && performance.timeOrigin) ? performance.timeOrigin : Date.now();
  var JR_FP_SENT = false, JR_FIRST_MOUNT_AT = 0, JR_FP_TIMEOUT = 0, JR_PE_SENT = 0, JR_JE_SENT = 0;
  function intelMadeForKids(vid) {
    try {
      var id = String(vid || "");
      var lists = [PL && PL.items, PL && PL.cur ? [PL.cur] : null];
      for (var L = 0; L < lists.length; L++) { var a = lists[L]; if (!a) continue; for (var i = 0; i < a.length; i++) { var v = a[i]; if (v && (v.v === id || v.id === id) && (v.madeForKids === true || v.mfk === true)) return true; } }
    } catch (e) {}
    return false;
  }
  function intelSend(ev, vid, q, extra) {
    try {
      if (P && P.kids) return;   /* Play build 1.0.18: no analytics pings in Kids Mode */
      if (vid && intelMadeForKids(vid)) return;   /* Play build 1.0.18: no analytics pings for Made for Kids videos */
      var body = { sid: JR_SID, did: (typeof DID === "string" ? DID : ""), platform: intelPlatform(), mode: intelMode(), ev: ev, vid: vid || "", q: q || "" };
      if (extra && typeof extra === "object") {
        if (typeof extra.ms === "number") body.ms = Math.round(extra.ms);
        if (extra.code != null) body.code = String(extra.code).slice(0, 24);
        if (extra.msg != null) body.msg = String(extra.msg).slice(0, 100);
        if (extra.ds) body.ds = 1;
      }
      var payload = JSON.stringify(body);
      var url = API + "intel/event";
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }));
      } else {
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }

  /* TA-83: Lightweight issue telemetry (abandoned before first play + uncaught JS errors, zero PII, max 2/session) */
  function cleanErrMsg(m) { return String(m || "error").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 96); }
  window.addEventListener("error", function (ev) {
    if (JR_JE_SENT >= 2) return; JR_JE_SENT++;
    intelSend("js_err", "", "", { msg: cleanErrMsg((ev && ev.message) || "js_error") });
  });
  window.addEventListener("unhandledrejection", function (ev) {
    if (JR_JE_SENT >= 2) return; JR_JE_SENT++;
    var r = ev && ev.reason;
    intelSend("js_err", "", "", { msg: cleanErrMsg((r && r.message) || r || "promise_rejection") });
  });
  window.addEventListener("pagehide", function () {
    if (JR_FIRST_MOUNT_AT && !JR_FP_SENT && JR_PE_SENT < 2 && Date.now() - JR_FIRST_MOUNT_AT >= 1500) {
      JR_PE_SENT++;
      intelSend("play_err", PL.cur ? (PL.cur.v || PL.cur.id) : "", "", { code: "abandoned", ms: Date.now() - JR_BOOT_T0, ds: isDataSaver() });
    }
  });

  /* ---------- TA-51 (?v=1218k): Watch Together (invite-first, never trapped, floating bursts, presets, moderation, host toggle) ---------- */
  var WP = { id: null, timer: 0, state: null, synced: false, hiddenMsgs: {} };
  var partyListP = null;
  function loadWatchParties() {
    if (P && P.kids) return;
    if (D.partiesFetchedAt && Date.now() - D.partiesFetchedAt < (isDataSaver() ? 60000 : 25000)) return;
    if (partyListP) return;
    partyListP = getJSON("party/list").then(function (d) {
      partyListP = null;
      var next = (d && Array.isArray(d.parties)) ? d.parties.filter(function (x) { return x && (x.viewers | 0) >= 3; }) : [];
      var changed = JSON.stringify(next) !== JSON.stringify(D.watchParties || []);
      D.watchParties = next;
      D.partiesFetchedAt = Date.now();
      if (changed && curTab === "live" && !(P && P.kids)) renderLiveHome();
    }).catch(function () { partyListP = null; });
  }
  function stopPartyPoll() {
    if (WP.timer) { clearInterval(WP.timer); WP.timer = 0; }
    WP.id = null; WP.state = null; WP.synced = false;
    document.body.classList.remove("wp-mode");
  }
  function cleanPartyUrl() {
    try {
      var u = new URL(location.href);
      if (u.searchParams.has("party")) {
        u.searchParams.delete("party");
        history.replaceState(history.state, "", u.pathname + (u.searchParams.toString() ? "?" + u.searchParams.toString() : "") + u.hash);
      }
    } catch (e) {}
  }
  function partyInviteUrl(pid) { return JR_BASE + "?party=" + encodeURIComponent(pid); }
  function copyPartyLink(pid) {
    var url = partyInviteUrl(pid);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast("🎉 Invite link copied!"); }).catch(function () { toast("🎉 Invite: " + url); });
    } else {
      toast("🎉 Invite: " + url);
    }
    if (navigator.share) navigator.share({ title: "Watch Together on JesusTV.app", text: "Come watch & pray together on JesusTV.app 🙏", url: url }).catch(function () {});
  }
  var WP_PRESETS = ["Amen! 🙏", "Praying for you", "Needed this", "Praise God"];
  function wpMessagesHTML(prayers) {
    var list = (prayers || []).filter(function (m) { return m && !WP.hiddenMsgs[m.id]; });
    if (!list.length) return '<div class="wp-empty">✨ Tap a reaction or preset below to lift up the moment!</div>';
    return list.map(function (m) {
      return '<div class="wp-msg"><span class="wp-msg-t"><b>' + esc(m.name || "Friend") + '</b>' + esc(m.text || "") + '</span>' +
        '<button class="wp-rep" type="button" data-wp-report="' + esc(m.id) + '" aria-label="Hide or report message" title="Hide / report">🚩</button></div>';
    }).join("");
  }
  function wpCountTag(id, n) {
    return '<b id="' + id + '">' + ((n | 0) > 0 ? String(n | 0) : "") + '</b>';
  }
  function partySlideHTML(v, i) {
    var st = WP.state || v.party || { id: v.partyId, title: v.t, hostName: "Friend", viewers: 1, reactions: { amen: 0, fire: 0, praise: 0, love: 0 }, prayers: [], reactionsOnly: false, isHost: false };
    var rx = st.reactions || { amen: 0, fire: 0, praise: 0, love: 0 };
    var viewerTxt = (st.viewers | 0) >= 2 ? ("👥 " + (st.viewers | 0) + " watching") : "✨ Watch Together · Invite friends";
    var presetsHTML = '<div class="wp-presets">' + WP_PRESETS.map(function (p) { return '<button class="wp-preset" type="button" data-wp-preset="' + esc(p) + '">' + esc(p) + '</button>'; }).join("") + '</div>';
    var chatArea = st.reactionsOnly
      ? '<div class="wp-rx-note"><span>🙏 Reactions &amp; presets mode · Safe &amp; troll-free</span>' + (st.isHost ? '<button class="wp-host-tog" data-wp="toggle-chat" type="button">💬 Turn Chat On</button>' : '') + '</div>'
      : '<form class="wp-form" id="wpForm"><input id="wpPrayIn" type="text" maxlength="160" placeholder="Share a prayer or encouragement…" autocomplete="off"><button type="submit">Send</button></form>' +
        (st.isHost ? '<div class="wp-rx-note"><span>Private prayer chat is on</span><button class="wp-host-tog" data-wp="toggle-chat" type="button">🔒 Reactions Only</button></div>' : '');
    return '<div class="slide wp-slide" data-i="' + i + '">' +
      '<div class="vbox"><img class="poster" alt="" src="' + esc(thumbOf(v.v)) + '"></div>' +
      '<div class="wp-dock">' +
        '<div class="wp-head">' +
          '<div class="wp-head-l"><b>🎉 ' + esc(st.title || v.t || "Watch Together") + '</b><small><span id="wpViewers">' + viewerTxt + '</span><span>· Room ' + esc(st.id || v.partyId) + '</span></small></div>' +
          '<div class="wp-head-acts">' +
            '<button class="wp-nav-btn" data-wp="next-live" type="button">Next Live ▶</button>' +
            '<button class="wp-nav-btn" data-wp="all-live" type="button">All Live</button>' +
            '<button class="wp-copy" data-wp="copy" type="button">📋 Invite</button>' +
            '<button class="wp-leave" data-wp="leave" type="button">✕ Leave</button>' +
          '</div>' +
        '</div>' +
        '<div class="wp-reacts">' +
          '<button type="button" data-wp-react="amen">🙏 Amen ' + wpCountTag("wpRAmen", rx.amen) + '</button>' +
          '<button type="button" data-wp-react="fire">🔥 Fire ' + wpCountTag("wpRFire", rx.fire) + '</button>' +
          '<button type="button" data-wp-react="praise">🙌 Praise ' + wpCountTag("wpRPraise", rx.praise) + '</button>' +
          '<button type="button" data-wp-react="love">❤️ Love ' + wpCountTag("wpRLove", rx.love) + '</button>' +
        '</div>' +
        presetsHTML +
        '<div class="wp-prayers" id="wpPrayers">' + wpMessagesHTML(st.prayers) + '</div>' +
        chatArea +
      '</div></div>';
  }
  function updatePartyDom(st) {
    if (!st) return;
    var prevRxOnly = WP.state ? !!WP.state.reactionsOnly : !!st.reactionsOnly;
    WP.state = st;
    if (prevRxOnly !== !!st.reactionsOnly) {
      var cur = PL.items[PL.active];
      if (cur && cur.type === "party") { cur.party = st; render([cur], 0); return; }
    }
    var vw = $("#wpViewers");
    if (vw) vw.textContent = (st.viewers | 0) >= 2 ? ("👥 " + (st.viewers | 0) + " watching") : "✨ Watch Together · Invite friends";
    var rx = st.reactions || {};
    var setC = function (sel, val) { var el = $(sel); if (el) el.textContent = (val | 0) > 0 ? String(val | 0) : ""; };
    setC("#wpRAmen", rx.amen); setC("#wpRFire", rx.fire); setC("#wpRPraise", rx.praise); setC("#wpRLove", rx.love);
    var pr = $("#wpPrayers");
    if (pr) {
      var atBot = pr.scrollHeight - pr.scrollTop - pr.clientHeight < 40;
      pr.innerHTML = wpMessagesHTML(st.prayers);
      if (atBot) pr.scrollTop = pr.scrollHeight;
    }
  }
  /* Build 1230a: playback sync. The host's player position rides along on its normal state poll (no extra requests or writes);
   * guests (and a host who reloaded) follow it: seek when more than 3 s off, pause/resume with the host. */
  function partyPosQuery() {
    try {
      if (!WP.state || !WP.state.isHost || WP.state.isLive || !PL.ready || !PL.yt || PL.on < 0) return "";
      var cur = PL.items[PL.active]; if (!cur || cur.type !== "party") return "";
      var t = PL.yt.getCurrentTime(); if (typeof t !== "number" || !isFinite(t)) return "";
      var ps = PL.yt.getPlayerState ? PL.yt.getPlayerState() : -1;
      if (ps === 3 || ps === -1 || ps === 5) return "";   /* buffering / unstarted: don't publish a stale position */
      return "&pos=" + t.toFixed(1) + "&playing=" + (ps === 1 ? 1 : 0);
    } catch (e) { return ""; }
  }
  function partyFollowHost(st) {
    try {
      if (!st || st.isLive || typeof st.pos !== "number") return;
      if (st.isHost && !WP.rejoin) return;   /* the active host is the clock; a host who reloaded rejoins at the saved position once */
      if (!PL.ready || !PL.yt || PL.on < 0) return;
      var cur = PL.items[PL.active]; if (!cur || cur.type !== "party" || cur.v !== st.videoId) return;
      var target = st.pos + (st.playing ? Math.max(0, Math.min(30, st.posAge || 0)) : 0);
      var t = PL.yt.getCurrentTime() || 0;
      var ps = PL.yt.getPlayerState ? PL.yt.getPlayerState() : -1;
      if (Math.abs(t - target) > 3) PL.yt.seekTo(target, true);
      if (st.playing && ps !== 1 && ps !== 3) PL.yt.playVideo();
      if (!st.playing && ps === 1) PL.yt.pauseVideo();
    } catch (e) {}
  }
  function renderWatchParty(st, rejoin) {
    stopPartyPoll();
    WP.rejoin = !!rejoin;
    WP.id = st.id; WP.state = st; WP.synced = false;
    if (!PL.ctx) { PL.feedItems = PL.items; PL.feedIdx = Math.max(0, PL.active); }
    PL.ctx = { party: true, partyId: st.id, from: curTab };
    document.body.classList.remove("series-mode"); document.body.classList.remove("live-mode");
    document.body.classList.add("wp-mode");
    $("#seriesLane").classList.add("hidden");
    try {
      var u = new URL(location.href);
      u.searchParams.set("party", st.id);
      history.replaceState(history.state, "", u.pathname + "?" + u.searchParams.toString() + u.hash);
    } catch (e) {}
    var startSec = !st.isLive && st.elapsedSec > 3 ? st.elapsedSec : 0;
    var item = { type: "party", id: "party:" + st.id, partyId: st.id, party: st, v: st.videoId, start: startSec, end: 0, t: st.title, a: st.author || st.hostName || "Friend", theme: "worship prayer", tier: 1 };
    switchTab("reels", true);
    render([item], 0);
    intelSend("party_join", st.videoId);
    WP.timer = setInterval(function () {
      if (!WP.id || !PL.ctx || !PL.ctx.party) { stopPartyPoll(); return; }
      getJSON("party/state?id=" + encodeURIComponent(WP.id) + "&sid=" + encodeURIComponent(JR_SID) + partyPosQuery()).then(function (r) {
        if (r && r.ok && r.party) { updatePartyDom(r.party); partyFollowHost(r.party); }
      });
    }, isDataSaver() ? 15000 : 5000);
  }
  function startWatchParty(v, opts) {
    if ((P && P.kids) || !v || !v.v) return;
    toast("🎉 Creating private Watch Together room…");
    postJSON("party/create", {
      videoId: v.v,
      title: v.t || v.series || "Watch Together",
      author: v.a || "",
      hostName: (P && P.name) || "Friend",
      seriesId: v.sid || "",
      part: v.n ? Math.max(0, (v.n | 0) - 1) : 0,
      isLive: !!v.live,
      isPublic: !!(opts && opts.isPublic === true),
      sid: JR_SID
    }).then(function (r) {
      if (!r || !r.ok || !r.party) { toast((r && r.message) || "Could not start Watch Together"); return; }
      renderWatchParty(r.party);
      copyPartyLink(r.partyId);
    });
  }
  function openWatchParty(pid) {
    if (P && P.kids) return;
    pid = String(pid || "").trim().toUpperCase();
    if (!pid) return;
    getJSON("party/state?id=" + encodeURIComponent(pid) + "&sid=" + encodeURIComponent(JR_SID)).then(function (r) {
      if (!r || !r.ok || !r.party) { toast((r && r.message) || "Watch Together room has ended"); cleanPartyUrl(); render(buildFeed(), 0); return; }
      renderWatchParty(r.party, true);
      setTimeout(function () { if (WP.id === r.party.id) { partyFollowHost(WP.state || r.party); WP.rejoin = false; } }, 2500);
    });
  }
  feedEl.addEventListener("click", function (e) {
    var wb = e.target.closest("[data-wp]");
    if (wb && WP.id) {
      var act = wb.dataset.wp;
      if (act === "copy") copyPartyLink(WP.id);
      else if (act === "leave") closeSeries(false);
      else if (act === "next-live") leavePartyToLive(1);
      else if (act === "all-live") { stopPartyPoll(); cleanPartyUrl(); PL.ctx = null; switchTab("live"); }
      else if (act === "toggle-chat" && WP.state) {
        postJSON("party/settings", { id: WP.id, sid: JR_SID, reactionsOnly: !WP.state.reactionsOnly }).then(function (r) {
          if (r && r.ok && r.party) { updatePartyDom(r.party); toast(r.party.reactionsOnly ? "🔒 Reactions-only mode on" : "💬 Prayer chat enabled"); }
        });
      }
      return;
    }
    var rb = e.target.closest("[data-wp-react]");
    if (rb && WP.id) {
      var kind = rb.dataset.wpReact;
      var em = kind === "amen" ? "🙏" : kind === "fire" ? "🔥" : kind === "praise" ? "🙌" : "❤️";
      var sl = rb.closest(".wp-slide") || feedEl;
      spawnReactionBurst(sl, em, 3);
      postJSON("party/react", { id: WP.id, kind: kind }).then(function (r) {
        if (r && r.ok && r.reactions && WP.state) { WP.state.reactions = r.reactions; updatePartyDom(WP.state); }
      });
      return;
    }
    var pb = e.target.closest("[data-wp-preset]");
    if (pb && WP.id) {
      var ptxt = pb.dataset.wpPreset;
      var sl2 = pb.closest(".wp-slide") || feedEl;
      spawnReactionBurst(sl2, "🙏", 2);
      postJSON("party/pray", { id: WP.id, sid: JR_SID, name: (P && P.name) || "Friend", text: ptxt }).then(function (r) {
        if (!r || !r.ok) { toast((r && r.message) || "Wait a few seconds 🙏"); return; }
        if (WP.state) { WP.state.prayers = r.prayers || []; updatePartyDom(WP.state); }
      });
      return;
    }
    var repb = e.target.closest("[data-wp-report]");
    if (repb && WP.id) {
      var mid = repb.dataset.wpReport;
      WP.hiddenMsgs[mid] = 1;
      if (WP.state) updatePartyDom(WP.state);
      toast("Message hidden & reported 🙏");
      postJSON("party/report", { id: WP.id, msgId: mid, sid: JR_SID });
      return;
    }
  });
  feedEl.addEventListener("submit", function (e) {
    if (!e.target || e.target.id !== "wpForm" || !WP.id) return;
    e.preventDefault();
    var inp = $("#wpPrayIn");
    var txt = inp ? inp.value.trim() : "";
    if (!txt) return;
    inp.value = "";
    postJSON("party/pray", { id: WP.id, sid: JR_SID, name: (P && P.name) || "Friend", text: txt }).then(function (r) {
      if (!r || !r.ok) { toast((r && r.message) || "Could not send message"); return; }
      if (WP.state) { WP.state.prayers = r.prayers || []; updatePartyDom(WP.state); }
    });
  });

  /* ---------- TA-43 (?v=1218d) + TA-45 (?v=1218g): horizontal swipe on ANYTHING with episodes/parts ----------
   * Main Reels feed: a multi-part Series clip -> left = next part, right = previous part (opens that part in the Series).
   * Inside Series player mode (Series, Bible Stories, Sermons, Unexpected Voices, Fighting/Topics, Q&A, Music playlists, saved/history lists)
   * -> left = next episode/part, right = previous episode/part, staying inside the player. Watch Party: no part stepping. */
  function stepSeriesPart(v, dir) {
    if (!v || v.type !== "clip" || !v.sid) return;
    var total = Math.max(1, v.m | 0), cur = Math.max(0, (v.n | 0) - 1);
    var target = dir > 0 ? (cur + 1 < total ? cur + 1 : 0) : (cur > 0 ? cur - 1 : 0);
    openSeries(v.sid, target, !!(P && P.kids));
    var dms = dmSeriesOf(v.sid), dmFull = !!(dms && dms.episodes && dms.episodes[target] && dms.episodes[target].fullMovie);
    toast((dir > 0 ? "▶ " : "◀ ") + (v.series || "Series") + " · " + (dmFull ? (dms.kind === "series_ep" ? "Full Episode" : "Full Movie") : "Part " + (target + 1) + " of " + (dms && dms.episodes ? dmClipCount(dms.episodes) : total)), 1300);
  }
  function stepInPlayer(dir) {
    var parts = PL.items.map(function (x, k) { return x && x.type !== "end" ? k : -1; }).filter(function (k) { return k >= 0; });
    if (parts.length < 2) return;
    var pos = parts.indexOf(PL.active), last = parts.length - 1;
    if (pos < 0) pos = dir > 0 ? last : 0;   /* on the Series-complete card: right = last part, left = first part */
    var np = dir > 0 ? pos + 1 : pos - 1;
    var liveM = !!(PL.ctx && PL.ctx.live);
    if (np > last) { if (liveM) { np = 0; } else { toast("You're on the last " + pillWord().toLowerCase() + " 🙏", 1300); return; } }
    if (np < 0) { if (liveM) { np = last; } else { toast("You're at the first " + pillWord().toLowerCase(), 1300); return; } }
    goTo(parts[np]);
    /* Build 0101a: Series swipe animation */
    try {
      var targetSl = feedEl.children[parts[np]];
      if (targetSl) {
        var cls = dir > 0 ? "jr-s-anim-next" : "jr-s-anim-prev";
        targetSl.classList.remove("jr-s-anim-next", "jr-s-anim-prev");
        void targetSl.offsetWidth;
        targetSl.classList.add(cls);
        setTimeout(function () { targetSl.classList.remove(cls); }, 260);
      }
    } catch (eAnim) {}
    if (liveM) liveStepToast(dir, np); else { var dmp = PL.ctx && dmSeriesOf(PL.ctx.sid); toast((dir > 0 ? "▶ " : "◀ ") + (dmp ? dmItemLabel(parts[np]) : pillWord() + " " + (np + 1) + " of " + parts.length), 1300); }
  }
  function feedIsMultiPart(v) {
    if (!v) return false;
    if (v.type === "clip" && v.sid) return true;
    return !!(v.sid && (v.m | 0) > 1);
  }
  var swX = 0, swY = 0, swT = 0, swV = null, swIn = false, swLock = "";
  function partyIsLive() { return !!(PL.ctx && PL.ctx.party && WP.state && WP.state.isLive && !(P && P.kids)); }
  function leavePartyToLive(dir) {
    var vid = WP.state && WP.state.videoId;
    stopPartyPoll(); cleanPartyUrl();
    var b = buildLiveItems(vid);
    if (!b.items.length) { PL.ctx = null; switchTab("live"); return; }
    var at = b.items.length > 1 ? (b.at + dir) : 0;
    if (at >= b.items.length) at = 0; if (at < 0) at = b.items.length - 1;
    PL.ctx = null;
    openList(b.items, at, "Live & Sunday Services", null, "live");
    liveStepToast(dir, at);
  }
  var SW_IGNORE = "input,textarea,select,.vbar.ticker,.sr-row,.mt-chips,.sl-strip,.shelf-row,input[type=range],.wp-dock,.wp-prayers";
  feedEl.addEventListener("touchstart", function (e) {
    swV = null; swIn = false;
    if (e.touches.length !== 1) return;
    if (PL.ctx && PL.ctx.party && !partyIsLive()) return;
    var ign = e.target.closest(SW_IGNORE); if (ign && (!ign.classList.contains("sl-strip") || ign.scrollWidth > ign.clientWidth + 4)) return;
    var sl = e.target.closest(".slide");
    var v = sl && PL.items[slideIndex(sl)];
    if (PL.ctx && PL.ctx.party) {
      swIn = true;
    } else if (PL.ctx) {
      var multi = PL.items.filter(function (x) { return x && x.type !== "end"; }).length > 1;
      if (!multi) return;
      swIn = true;
    } else {
      if (!feedIsMultiPart(v)) return;
      swV = v;
    }
    swX = e.touches[0].clientX; swY = e.touches[0].clientY; swT = Date.now(); swLock = "";
  }, { passive: true });
  /* TA-49: axis lock — once the finger clearly moves vertically, this gesture is a vertical scroll and never becomes a sideways step */
  feedEl.addEventListener("touchmove", function (e) {
    if ((!swV && !swIn) || swLock || !e.touches || e.touches.length !== 1) return;
    var dx = e.touches[0].clientX - swX, dy = e.touches[0].clientY - swY;
    if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.2) swLock = "v";
    else if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) swLock = "h";
  }, { passive: true });
  function swEnd(e) {
    var v = swV, inP = swIn, lock = swLock; swV = null; swIn = false; swLock = "";
    if ((!e.changedTouches || !e.changedTouches.length) && swLast) e = { changedTouches: [{ clientX: swLast.x, clientY: swLast.y }] };
    if ((!v && !inP) || !e.changedTouches || !e.changedTouches.length) return;
    if (lock === "v") return;
    var t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY;
    if (Date.now() - swT > 1200) return;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (inP && PL.ctx && PL.ctx.party) { if (partyIsLive()) leavePartyToLive(dx < 0 ? 1 : -1); }
      else if (inP) { if (PL.ctx && !PL.ctx.party) stepInPlayer(dx < 0 ? 1 : -1); }
      else if (!PL.ctx) stepSeriesPart(v, dx < 0 ? 1 : -1);
    }
  }
  feedEl.addEventListener("touchend", swEnd, { passive: true });
  /* Build 0101e: ReelShort/DramaBox vertical Series navigation (Part 1 -> 2 -> 3 -> Full Movie -> Next Series; down from Part 1 -> Prev Series) */
  function seriesCatalogOrder(sid) {
    if (!sid) return [];
    if (dmSeriesOf(sid)) {
      return Object.keys(D.dramaLocal || {}).map(function (k) { return D.dramaLocal[k]; }).filter(function (x) { return x && x.id; });
    }
    if (PL.ctx && PL.ctx.music) {
      var src = (P && P.kids) ? (D.kidLocal || {}) : (D.teenLocal || {});
      return Object.keys(src).map(function (k) { return src[k]; }).filter(function (x) { return x && x.id && x.musicTab; });
    }
    var list = (P && P.kids) ? (D.kidSeries || []) : isTeen() ? (D.teenSeries || []) : (typeof seriesForMode === "function" ? seriesForMode() : (D.series || []));
    return list.filter(function (x) { return x && x.id; });
  }
  function stepSeriesBoundary(dir) {
    if (!PL.ctx || PL.ctx.live || PL.ctx.party) return false;
    var sid = PL.ctx.sid;
    var list = seriesCatalogOrder(sid);
    var idx = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].id === sid) { idx = i; break; } }
    if (idx >= 0) {
      var nextIdx = idx + (dir > 0 ? 1 : -1);
      if (nextIdx >= 0 && nextIdx < list.length) {
        var nxt = list[nextIdx];
        openSeries(nxt.id, 0);
        toast((dir > 0 ? "▶ Next: " : "◀ ") + (nxt.title || (dir > 0 ? "Next series" : "Previous series")), 1500);
        return true;
      }
    }
    if (PL.feedItems && PL.feedItems.length > 1) {
      var fi = clamp((PL.feedIdx || 0) + (dir > 0 ? 1 : -1), 0, PL.feedItems.length - 1);
      if (fi !== PL.feedIdx) {
        closeSeries();
        goTo(fi);
        return true;
      }
    }
    return false;
  }
  function stepSeriesVertical(dir) {
    if (!PL.ctx || PL.ctx.live || PL.ctx.party) return false;
    var parts = [];
    for (var i = 0; i < PL.items.length; i++) if (PL.items[i] && PL.items[i].type !== "end") parts.push(i);
    if (!parts.length) return false;
    var cur = PL.active;
    var pos = parts.indexOf(cur);
    if (pos < 0) pos = (PL.items[cur] && PL.items[cur].type === "end") ? parts.length - 1 : 0;
    if (dir > 0) {
      if (pos < parts.length - 1) {
        var ni = parts[pos + 1];
        goTo(ni);
        var dmp = PL.ctx && dmSeriesOf(PL.ctx.sid);
        toast("▶ " + (dmp ? dmItemLabel(ni) : pillWord() + " " + (pos + 2) + " of " + parts.length), 1300);
        return true;
      }
      return stepSeriesBoundary(1);
    } else {
      if (pos > 0) {
        var pi = parts[pos - 1];
        goTo(pi);
        var dmp2 = PL.ctx && dmSeriesOf(PL.ctx.sid);
        toast("◀ " + (dmp2 ? dmItemLabel(pi) : pillWord() + " " + pos + " of " + parts.length), 1300);
        return true;
      }
      return stepSeriesBoundary(-1);
    }
  }
  /* Build 0101e: Desktop wheel navigation in Series mode (debounced, boundary-aware) */
  var srWheelT = 0;
  feedEl.addEventListener("wheel", function (e) {
    if (!PL.ctx || PL.ctx.live || PL.ctx.party || curTab !== "reels") return;
    if (Math.abs(e.deltaY) < 18 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    e.preventDefault();
    var now = Date.now();
    if (now - srWheelT < 360) return;
    srWheelT = now;
    stepSeriesVertical(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  /* Build 0101e: Vertical + sideways swipe on #seriesLane header (non-player area, zero iframe overlap) */
  (function bindSeriesLaneSwipe() {
    var slEl = $("#seriesLane");
    if (!slEl) return;
    var hx = 0, hy = 0, ht = 0, hOn = false;
    slEl.addEventListener("touchstart", function (e) {
      hOn = false;
      if (!PL.ctx || (PL.ctx.party && !partyIsLive()) || e.touches.length !== 1) return;
      var strip = e.target.closest && e.target.closest(".sl-strip");
      if (strip && strip.scrollWidth > strip.clientWidth + 4) return;
      hOn = true; hx = e.touches[0].clientX; hy = e.touches[0].clientY; ht = Date.now();
    }, { passive: true });
    slEl.addEventListener("touchend", function (e) {
      if (!hOn || !e.changedTouches || !e.changedTouches.length) return;
      hOn = false;
      var t = e.changedTouches[0], dx = t.clientX - hx, dy = t.clientY - hy;
      if (Date.now() - ht > 1200) return;
      if (Math.abs(dy) > 44 && Math.abs(dy) > Math.abs(dx) * 1.2 && !PL.ctx.live && !PL.ctx.party) stepSeriesVertical(dy < 0 ? 1 : -1);
      else if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) stepInPlayer(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();
  feedEl.addEventListener("touchcancel", function (e) { if (swLast && (swV || swIn)) swEnd(e); swV = null; swIn = false; swLock = ""; }, { passive: true });

  /* Play 1.0.19: swipes that start on the bottom caption/info area (verse pill, creator row, This helped me, part pill...).
     Some Android WebViews never start the native feed scroll when the finger lands on a <button>, and a touch that the browser
     turns into a click can end as touchcancel. 1) Vertical Reels swipe: if the feed did not move natively, step to the next/previous Reel.
     2) Sideways Series swipe: remember the last finger position so a touchcancel can still finish the swipe. */
  var capVS = null, swLast = null;
  function capInModal(t) { return !!(t && t.closest && t.closest("#modal,.sheet,.sr-sheet,.nx-sheet,.intel-overlay,#picker")); }
  feedEl.addEventListener("touchstart", function (e) {
    capVS = null; swLast = null;
    if (e.touches.length !== 1) return;
    if (capInModal(e.target)) return;
    if (PL.ctx) {
      if (PL.ctx.live || PL.ctx.party) return;
      if (e.target.closest && e.target.closest("#ytHost, .vbox iframe")) return;
      if (!e.target.closest || !e.target.closest(".slide")) return;
      capVS = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), top: feedEl.scrollTop, moved: false, series: true, startIdx: PL.active };
      return;
    }
    if (!e.target.closest || !e.target.closest(".slide .cap, .slide .series-bar, .slide .music-bar")) return;
    capVS = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), top: feedEl.scrollTop, moved: false, series: false };
  }, { passive: true });
  feedEl.addEventListener("touchmove", function (e) {
    if (e.touches && e.touches.length === 1) swLast = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (capVS && Math.abs(feedEl.scrollTop - capVS.top) > 4) capVS.moved = true;
  }, { passive: true });
  function capVerticalEnd(e) {
    var c = capVS; capVS = null;
    if (!c) return;
    var t = e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : (swLast ? { clientX: swLast.x, clientY: swLast.y } : null);
    if (!t) return;
    var dx = t.clientX - c.x, dy = t.clientY - c.y;
    if (Date.now() - c.t > 1200) return;
    if (Math.abs(dy) < 48 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
    if (c.series && PL.ctx && !PL.ctx.live && !PL.ctx.party) {
      var dir = dy < 0 ? 1 : -1;
      var moved = c.moved || Math.abs(feedEl.scrollTop - c.top) > 4;
      if (moved) {
        /* If native scroll landed on the end slide on swipe up, seamlessly continue to next series */
        var curI = Math.round(feedEl.scrollTop / Math.max(1, feedEl.clientHeight));
        if (dir > 0 && PL.items[curI] && PL.items[curI].type === "end") stepSeriesBoundary(1);
        return;
      }
      stepSeriesVertical(dir);
      return;
    }
    if (PL.ctx) return;
    if (c.moved || Math.abs(feedEl.scrollTop - c.top) > 4) return;   /* native scroll already moved the feed */
    var h = Math.max(1, feedEl.clientHeight), i = Math.round(c.top / h);
    goTo(dy < 0 ? i + 1 : i - 1);
  }
  feedEl.addEventListener("touchend", capVerticalEnd, { passive: true });
  feedEl.addEventListener("touchcancel", capVerticalEnd, { passive: true });

  /* ---------- TA-44 (?v=1218e): Owner Live Intel Dashboard (?intel=1) ---------- */
  function openIntelModal() {
    var old = document.getElementById("intelOverlay");
    if (old) old.remove();
    var ov = document.createElement("div");
    ov.id = "intelOverlay";
    ov.className = "intel-overlay";
    ov.innerHTML = '<div class="intel-sheet" role="dialog" aria-label="Live Intel">' +
      '<div class="intel-hdr"><h3>📊 JesusTV.app Live Intel</h3><div class="ih-acts">' +
      '<button class="primary" type="button" id="intelRefresh">🔄 Refresh</button>' +
      '<button type="button" id="intelClose">✕ Close</button></div></div>' +
      '<div class="intel-body" id="intelBody"><div class="empty">Loading live telemetry…</div></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    ov.querySelector("#intelClose").addEventListener("click", function () { ov.remove(); });
    function fmtMap(obj, emptyTxt) {
      var entries = Object.entries(obj || {}).sort(function (a, b) { return b[1] - a[1]; });
      if (!entries.length) return '<span class="intel-tag">' + esc(emptyTxt || "None yet") + '</span>';
      return entries.slice(0, 16).map(function (kv) { return '<span class="intel-tag"><b>' + esc(kv[0]) + '</b>: ' + (kv[1] | 0) + '</span>'; }).join("");
    }
    function clipLabel(id) {
      var m = findClipMetaById(id);
      return m ? m.title : id;
    }
    function loadIntelData() {
      var body = ov.querySelector("#intelBody");
      body.innerHTML = '<div class="empty">Refreshing live telemetry…</div>';
      Promise.all([
        getJSON("intel/summary").catch(function () { return null; }),
        getJSON("intel/boosts").catch(function () { return null; }),
        getJSON("volunteer/queue").catch(function () { return null; })
      ]).then(function (res) {
        var sum = res[0] || {}, boosts = res[1] || {}, vol = res[2] || {};
        var rising = (sum.topClips && sum.topClips.length) ? sum.topClips : (boosts.top || []);
        var skips = (sum.highSkipClips && sum.highSkipClips.length) ? sum.highSkipClips : (boosts.demoted || []);
        var vItems = Array.isArray(vol.items) ? vol.items : [];
        body.innerHTML =
          '<div class="intel-kpis">' +
            '<div class="intel-kpi"><b>' + (sum.activeNow | 0) + '</b><span>Active Now (5m)</span></div>' +
            '<div class="intel-kpi"><b>' + (sum.visitsToday | 0) + '</b><span>Visits Today (' + (sum.uniqueToday | 0) + ' uniq)</span></div>' +
            '<div class="intel-kpi"><b>' + (sum.visits7d | 0) + '</b><span>Visits (7 Days)</span></div>' +
          '</div>' +
          '<div class="intel-sec"><h4>🌍 Countries</h4><div class="intel-tags">' + fmtMap(sum.byCountry, "No visits yet") + '</div></div>' +
          '<div class="intel-sec"><h4>📱 Platforms &amp; Modes</h4><div class="intel-tags">' + fmtMap(sum.byPlatform, "Web") + fmtMap(sum.byMode, "Adult") + '</div></div>' +
          '<div class="intel-sec"><h4>⚡ Events Today</h4><div class="intel-tags">' + fmtMap(sum.eventsToday, "No events yet") + '</div></div>' +
          (function () {
            var t = sum.telemetry7d || {};
            var fmtS = function (ms) { return ms ? (ms / 1000).toFixed(1) + "s" : "—"; };
            var grpRows = function (obj) {
              var ks = Object.keys(obj || {});
              if (!ks.length) return '<span class="intel-tag">Collecting…</span>';
              return ks.map(function (k) {
                var r = obj[k] || {};
                return '<span class="intel-tag">' + esc(k) + ': ' + fmtS(r.medianMs) + ' med (' + (r.n | 0) + ')' + (r.slow8s ? ' · 🐢' + r.slow8s : '') + (r.playErrs ? ' · ⚠️' + r.playErrs : '') + (r.jsErrs ? ' · 💥' + r.jsErrs : '') + '</span>';
              }).join("");
            };
            var codes = Object.keys(t.playErrCodes || {}).map(function (k) { return esc(k) + ' (' + (t.playErrCodes[k] | 0) + ')'; }).join(", ");
            var jsList = (t.topJsErrors || []).slice(0, 5).map(function (x) { return '<div class="intel-row"><span class="ir-t">' + esc(x.msg) + '</span><span class="ir-m ir-bad">' + (x.count | 0) + '</span></div>'; }).join("");
            return '<div class="intel-sec"><h4>🚀 First-Play Speed &amp; Issues (7d)</h4>' +
              '<div class="intel-tags">' +
                '<span class="intel-tag">Median: ' + fmtS(t.medianMs) + ' (' + (t.firstPlayCount | 0) + ' plays)</span>' +
                '<span class="intel-tag">P90: ' + fmtS(t.p90Ms) + '</span>' +
                '<span class="intel-tag">Slow (&gt;8s): ' + (t.slow8sCount | 0) + '</span>' +
                '<span class="intel-tag">Play Fails: ' + (t.playErrsTotal | 0) + (codes ? ' [' + codes + ']' : '') + '</span>' +
                '<span class="intel-tag">JS Errors: ' + (t.jsErrsTotal | 0) + '</span>' +
              '</div>' +
              '<div class="intel-tags" style="margin-top:6px">' + grpRows(t.byCountry) + '</div>' +
              '<div class="intel-tags" style="margin-top:6px">' + grpRows(t.byPlatform) + '</div>' +
              (jsList ? '<div class="intel-list" style="margin-top:6px">' + jsList + '</div>' : '') +
            '</div>' +
            (Array.isArray(sum.dailyVisits) && sum.dailyVisits.length
              ? '<div class="intel-sec"><h4>📅 Daily Visits</h4><div class="intel-tags">' +
                  sum.dailyVisits.slice(-14).map(function (x) { return '<span class="intel-tag">' + esc(x.day.slice(5)) + ': ' + (x.visits | 0) + ' (' + (x.unique | 0) + 'u)</span>'; }).join("") +
                '</div></div>'
              : '');
          })() +
          '<div class="intel-sec"><h4>🔍 Top Searches</h4><div class="intel-tags">' +
            ((sum.topSearches && sum.topSearches.length)
              ? sum.topSearches.map(function (s) { return '<span class="intel-tag">' + esc(s.q) + ' (' + (s.count | 0) + ')</span>'; }).join("")
              : '<span class="intel-tag">No searches yet</span>') +
          '</div></div>' +
          '<div class="intel-sec"><h4>🚀 Top Rising Clips (Auto-Boosted)</h4><div class="intel-list">' +
            (rising.length
              ? rising.slice(0, 8).map(function (c) { return '<div class="intel-row"><span class="ir-t">' + esc(clipLabel(c.id)) + '</span><span class="ir-m">+' + c.score + (c.helped ? ' · 🙏' + c.helped : '') + '</span></div>'; }).join("")
              : '<div class="intel-row"><span class="ir-t">Collecting engagement signals…</span><span class="ir-m">Active</span></div>') +
          '</div></div>' +
          '<div class="intel-sec"><h4>⬇️ High-Skip Clips (Auto-Demoted)</h4><div class="intel-list">' +
            (skips.length
              ? skips.slice(0, 6).map(function (c) { return '<div class="intel-row"><span class="ir-t">' + esc(clipLabel(c.id)) + '</span><span class="ir-m ir-bad">' + c.score + ' (' + (c.skips | 0) + ' skips)</span></div>'; }).join("")
              : '<div class="intel-row"><span class="ir-t">No high-skip clips demoted yet</span><span class="ir-m">Clean</span></div>') +
          '</div></div>' +
          '<div class="intel-sec"><h4>🐛 Recent Bug Reports (' + ((sum.bugReports && sum.bugReports.length) | 0) + ')</h4><div class="intel-list">' +
            ((sum.bugReports && sum.bugReports.length)
              ? sum.bugReports.slice(0, 12).map(function (b) {
                  var when = ""; try { when = new Date(b.ts).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { when = b.ts || ""; }
                  return '<div class="intel-bug"><div class="ib-top"><b>' + esc(b.catLabel || b.cat || "Other") + '</b><span>' + esc(when) + ' PHT</span></div>' +
                    (b.note ? '<div class="ib-note">' + esc(b.note) + '</div>' : '') +
                    '<div class="ib-meta">v' + esc(b.version || "?") + ' · tab ' + esc(b.tab || "?") + ' · ' + esc(b.mode || "?") + ' · ' + esc(b.viewport || "?") + (b.country ? ' · ' + esc(b.country) : '') + '</div></div>';
                }).join("")
              : '<div class="intel-row"><span class="ir-t">No bug reports yet</span><span class="ir-m">Clean</span></div>') +
          '</div></div>' +
          '<div class="intel-sec"><h4>🤝 Volunteer Queue (' + (vol.total | 0) + ' total · ' + (vol.pending | 0) + ' pending · ' + (vol.trusted | 0) + ' trusted · ' + (vol.live | 0) + ' live)</h4><div class="intel-list">' +
            (vItems.length
              ? vItems.slice(0, 8).map(function (it) {
                  var st = it.status || "pending";
                  return '<div class="intel-row"><span class="ir-t">' + esc(it.title || it.author || it.verseRef || it.kind) + (it.name ? ' · ' + esc(it.name) : '') + '</span><span class="intel-pill ' + esc(st) + '">' + esc(st) + '</span></div>';
                }).join("")
              : '<div class="intel-row"><span class="ir-t">No volunteer submissions yet</span><span class="ir-m">Ready</span></div>') +
          '</div></div>' +
          '<div style="font-size:11px;color:rgba(255,255,255,.5);text-align:center">Updated: ' + esc(sum.updatedAt || new Date().toISOString()) + '</div>';
      });
    }
    ov.querySelector("#intelRefresh").addEventListener("click", loadIntelData);
    loadIntelData();
  }

  /* ---------- Phase 3 (?v=1218f): Happy-Moment Play Review + Optional "Pay It Forward" Google Play Billing ---------- */
  (function initSessionCounter() {
    try {
      var n = (Number(localStorage.getItem("jrm_sessions") || 0) || 0) + 1;
      localStorage.setItem("jrm_sessions", String(n));
    } catch (e) {}
  })();

  function maybeRequestPlayReview(reason) {
    try {
      if (P && P.kids) return false;
      if (!window.JRPlayReview || typeof window.JRPlayReview.requestReview !== "function") return false;
      try { if (sessionStorage.getItem("jr_fb_session") === "1") return false; } catch (e0) {}
      var last = Number(localStorage.getItem("jrm_review_last") || 0) || 0;
      if (last && (Date.now() - last) < 30 * 86400 * 1000) return false;
      var sessions = Number(localStorage.getItem("jrm_sessions") || 0) || 0;
      var epDone = Number(localStorage.getItem("jrm_ep_done") || 0) || 0;
      var firstUse = Number(localStorage.getItem("jrm_first_use") || 0) || 0;
      var watched = Number(localStorage.getItem("jrm_reels_watched") || 0) || 0;
      var ok = (reason === "series_ep3" && epDone >= 3) || (reason === "helped100") || (reason === "week7" && firstUse && Date.now() - firstUse >= 7 * 86400000 && watched >= 20) || ((reason === "helped" || reason === "share") && sessions >= 2);
      if (!ok) return false;
      localStorage.setItem("jrm_review_last", String(Date.now()));
      try { sessionStorage.setItem("jr_review_session", "1"); } catch (e1) {}
      setTimeout(function () {
        try { window.JRPlayReview.requestReview(); } catch (e) {}
      }, 900);
      return true;
    } catch (e) { return false; }
  }

  /* Promise wrapper over Android native BillingClient bridge (window.JRPlayBillingNative) */
  (function initPlayBillingBridge() {
    var cbs = {}, seq = 0;
    window.__jrBillingCb = function (id, jsonStr) {
      var fn = cbs[id]; if (!fn) return;
      delete cbs[id];
      try { fn(JSON.parse(jsonStr)); } catch (e) { fn({ ok: false, error: "parse_error" }); }
    };
    if (window.JRPlayBillingNative && typeof window.JRPlayBillingNative.isAvailable === "function") {
      window.JRPlayBilling = {
        isAvailable: function () { try { return !!window.JRPlayBillingNative.isAvailable(); } catch (e) { return false; } },
        queryProducts: function () {
          return new Promise(function (resolve) {
            var id = "b" + (++seq);
            cbs[id] = resolve;
            try { window.JRPlayBillingNative.queryProducts(id); } catch (e) { delete cbs[id]; resolve({ ok: false, products: [] }); }
          });
        },
        purchase: function (productId, type) {
          return new Promise(function (resolve) {
            var id = "b" + (++seq);
            cbs[id] = resolve;
            try { window.JRPlayBillingNative.purchase(String(productId), String(type || "inapp"), id); } catch (e) { delete cbs[id]; resolve({ ok: false, error: "bridge_error" }); }
          });
        },
        restorePurchases: function () {
          return new Promise(function (resolve) {
            var id = "b" + (++seq);
            cbs[id] = resolve;
            try { window.JRPlayBillingNative.restorePurchases(id); } catch (e) { delete cbs[id]; resolve({ ok: false, active: false, products: [] }); }
          });
        },
        openSubscriptions: function () {
          try {
            if (window.JRPlayBillingNative && typeof window.JRPlayBillingNative.openSubscriptions === "function") {
              window.JRPlayBillingNative.openSubscriptions();
              return true;
            }
          } catch (e) {}
          window.open("https://play.google.com/store/account/subscriptions", "_blank", "noopener,noreferrer");
          return false;
        }
      };
    }
  })();

  /* Google Play Billing tiers (localized prices come ONLY from Play ProductDetails — never hardcoded) */
  var PIF_SUBS = [
    { id: "jr_sup_199", label: "Kingdom Friend", verse: 'John 15:15 "I have called you friends"', desc: "Keep every Reel, song and Amen free for the next person.", featured: true },
    { id: "jr_sup_999", label: "Kingdom Sower", verse: 'Mark 4:14 "The sower sows the word"', desc: "Plant the Word in new feeds through ads.", featured: true, popular: true },
    { id: "jr_sup_2499", label: "Cheerful Giver", verse: '2 Corinthians 9:7 "God loves a cheerful giver"', desc: "Give with joy so people find Jesus who'd never search for Him." },
    { id: "jr_sup_4999", label: "Kingdom Fisher", verse: 'Matthew 4:19 "I will make you fishers of men"', desc: "Cast the net wider with ads that bring new people in." },
    { id: "jr_sup_9999", label: "Harvest Worker", verse: 'Matthew 9:37 "The harvest is plentiful, but the laborers are few"', desc: "Help build new ways to share Jesus on JesusTV.app." },
    { id: "jr_sup_24999", label: "Kingdom Shepherd", verse: 'John 21:16 "Tend my sheep"', desc: "Keep Live Church and prayer open for the hurting and lost." },
    { id: "jr_sup_49999", label: "Kingdom Messenger", verse: 'Romans 10:15 "How beautiful are the feet of those who bring good news"', desc: "Carry the Gospel to new nations through ads and new features." },
    { id: "jr_sup_99999", label: "KINGDOM HEAVEN SENT", verse: 'John 20:21 "As the Father has sent me, I also send you"', desc: "Sent with Jesus to reach the whole world, one Reel at a time." }
  ];
  var PIF_INAPP = [
    { id: "jr_pif_199", label: "Seed Gift", featured: true },
    { id: "jr_pif_499", label: "Blessing Gift", featured: true, popular: true },
    { id: "jr_pif_999", label: "Encourager Gift", featured: true },
    { id: "jr_pif_2499", label: "Builder Gift" },
    { id: "jr_pif_4999", label: "Kingdom Gift" },
    { id: "jr_pif_9999", label: "Mission Gift" },
    { id: "jr_pif_24999", label: "Founding Gift" },
    { id: "jr_pif_49999", label: "Legacy Gift" },
    { id: "jr_pif_99999", label: "Vision Gift" }
  ];
  var pifPriceCache = {};

  function hasPlayBilling() {
    try { return !!(window.JRPlayBilling && typeof window.JRPlayBilling.isAvailable === "function" && window.JRPlayBilling.isAvailable()); } catch (e) { return false; }
  }
  function isSupporter() {
    try { var v = LS.get("jrm_supporter", null); return !!(v && v.active); } catch (e) { return false; }
  }
  function markSupporter(productId, tier) {
    try { LS.set("jrm_supporter", { active: true, productId: productId || "", tier: tier || "supporter", ts: Date.now() }); } catch (e) {}
    if (curTab === "profile") renderProfile();
  }
  function pifProfileCardHTML() {
    return "";   /* Play build 1.0.18 beta: Shop / Pay It Forward hidden until Play Console products exist */
    if (P && (P.kids || isTeen())) return "";
    var sup = isSupporter();
    var nativePlay = hasPlayBilling();
    return '<div class="pif-card" id="pifCard">' +
      '<h4>💛 Pay It Forward · Keep JesusTV.app Free' + (sup ? ' <span class="sup-badge">💛 Supporter</span>' : '') + '</h4>' +
      '<p>100% free &amp; ad-free for everyone. Every video, song, and church service stays free — optionally Pay It Forward to keep JesusTV.app free worldwide.</p>' +
      (nativePlay
        ? '<div class="pif-acts"><button class="pif-btn" data-p="pif" type="button">💛 Pay It Forward</button><button class="pif-btn sec" data-p="pif-restore" type="button">Restore</button></div>'
        : '<div class="pif-note">100% Free &amp; Ad-Free · Optional Pay It Forward Supporter tiers available in the Google Play app.</div>') +
      '</div>';
  }

  function openPayItForwardModal() { return openGetInvolved("support"); }
  function _legacyOpenPayItForwardModalUnused() {
    if (P && (P.kids || isTeen())) return;
    if (!hasPlayBilling()) { toast("Available in the Google Play app 💛"); return; }
    var mode = "inapp";
    function draw() {
      var list = mode === "inapp" ? PIF_INAPP : PIF_SUBS;
      var grid = list.map(function (t) {
        var pr = pifPriceCache[t.id] || t.price;
        return '<button class="pif-tier" data-sku="' + esc(t.id) + '" data-type="' + mode + '" type="button"><b>' + esc(pr) + '</b><span>' + esc(t.label) + '</span></button>';
      }).join("");
      openModal(
        '<h3>💛 Pay It Forward</h3>' +
        '<p class="sub">100% optional · Zero paywalls. Every video, song &amp; church service stays free for everyone.</p>' +
        '<div class="pif-tabs">' +
          '<button data-pif-tab="inapp" class="' + (mode === "inapp" ? "on" : "") + '" type="button">One-Time Gift</button>' +
          '<button data-pif-tab="subs" class="' + (mode === "subs" ? "on" : "") + '" type="button">Monthly Supporter</button>' +
        '</div>' +
        '<div class="pif-grid">' + grid + '</div>' +
        '<div class="pif-foot"><button data-pif-act="restore" type="button">Restore purchases</button><button data-pif-act="close" type="button">Not now</button></div>'
      );
      var card = $("#modal .modal-card");
      if (!card) return;
      card.addEventListener("click", function (ev) {
        var tb = ev.target.closest("[data-pif-tab]");
        if (tb) { mode = tb.dataset.pifTab; draw(); return; }
        var ac = ev.target.closest("[data-pif-act]");
        if (ac) {
          if (ac.dataset.pifAct === "close") closeModal();
          else restorePayItForward();
          return;
        }
        var sk = ev.target.closest("[data-sku]");
        if (sk) {
          var sku = sk.dataset.sku, tp = sk.dataset.type;
          toast("Opening Google Play…");
          window.JRPlayBilling.purchase(sku, tp).then(function (res) {
            if (res && res.ok) {
              markSupporter(res.productId || sku, res.tier || tp);
              closeModal();
              toast("💛 Thank you for Paying It Forward! Supporter badge unlocked.");
            } else if (res && res.canceled) {
              toast("Canceled — JesusTV.app is always 100% free ✝");
            } else {
              toast((res && res.message) || "Google Play billing isn't ready yet — try again soon");
            }
          });
        }
      });
    }
    draw();
    window.JRPlayBilling.queryProducts().then(function (r) {
      if (r && r.ok && Array.isArray(r.products) && r.products.length) {
        r.products.forEach(function (p) { if (p && p.productId && p.formattedPrice) pifPriceCache[p.productId] = p.formattedPrice; });
        if (!$("#modal").classList.contains("hidden")) draw();
      }
    }).catch(function () {});
  }

  function restorePayItForward() {
    if (!hasPlayBilling()) return;
    toast("Checking Google Play purchases…");
    window.JRPlayBilling.restorePurchases().then(function (r) {
      if (r && r.ok && r.active) {
        var first = (r.products && r.products[0]) || "";
        markSupporter(first, "restored");
        toast("💛 Supporter badge restored!");
      } else {
        toast("No previous Google Play Supporter purchases found");
      }
    }).catch(function () { toast("Could not reach Google Play right now"); });
  }

  /* ---------- TA-75 (Build 1230b): Get Involved Hub + Gentle In-Feed Cards (Adult only) ---------- */
  var PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.vumda.jr";
  var GI_APP_SHARE_URL = "https://jesusreels.com/app/";
  var GI_FEED_KEY = "jrm_gi_feed_v1";
  var giSeenSlides = {};

  function isIOSDevice() {
    try {
      var ua = navigator.userAgent || "";
      return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    } catch (e) { return false; }
  }
  function isAndroidDevice() {
    try {
      if (isIOSDevice()) return false;
      return /Android/i.test(navigator.userAgent || "") || hasPlayBilling() || !!(window.JRPlayReview || window.JRNative);
    } catch (e) { return false; }
  }
  function giTodayKey() {
    try { return new Date().toISOString().slice(0, 10); } catch (e) { return "today"; }
  }
  function giFeedState() {
    var d = giTodayKey();
    var s = LS.get(GI_FEED_KEY, null);
    if (!s || s.day !== d) s = { day: d, shown: 0, cursor: (s && typeof s.cursor === "number") ? s.cursor : 0 };
    return s;
  }
  var GI_SUP_DISMISS_KEY = "jr_sup_dismiss_until";
  var GI_SHARE_DISMISS_KEY = "jr_sharecard_dismiss_until";
  var GI_SHARE_IDX_KEY = "jr_sharecard_idx";
  var FRIEND_SHARE_CARDS = [
    { ico: "✨", title: "Swipe into hope", body: "Swipe uplifting faith videos, worship and live church. Free, no sign-up." },
    { ico: "⛪", title: "Watch live church free", body: "Join real church services live, plus sermons and Bible stories." },
    { ico: "🎵", title: "Christian music and Reels", body: "Official Christian artists, short faith videos and series. Free to watch." },
    { ico: "✝", title: "Stories of Jesus that move you", body: "Testimonies, prayer and Bible stories that point people to Jesus." },
    { ico: "💛", title: "Help us cast a wider net", body: "Share JesusTV.app so more people can find Jesus. Everything stays free." }
  ];
  function giSupportSuppressed() {
    try { return Date.now() < (Number(LS.get(GI_SUP_DISMISS_KEY, 0)) || 0); } catch (e) { return false; }
  }
  function giShareSuppressed() {
    try { return Date.now() < (Number(LS.get(GI_SHARE_DISMISS_KEY, 0)) || 0); } catch (e) { return false; }
  }
  function giDismissSupportCards(sl) {
    LS.set(GI_SUP_DISMISS_KEY, Date.now() + 7 * 86400000);
    toast("Got it — we won't ask again for a week ✝");
    if (sl) {
      var idx = slideIndex(sl);
      if (idx >= 0 && idx + 1 < PL.items.length) goTo(idx + 1);
    }
  }
  function giDismissShareCards(sl) {
    LS.set(GI_SHARE_DISMISS_KEY, Date.now() + 7 * 86400000);
    toast("Got it — we won't show share cards for a week ✝");
    if (sl) {
      var idx = slideIndex(sl);
      if (idx >= 0 && idx + 1 < PL.items.length) goTo(idx + 1);
    }
  }
  function giShareFriendCard(cardIdx) {
    var c = FRIEND_SHARE_CARDS[(cardIdx | 0) % FRIEND_SHARE_CARDS.length] || FRIEND_SHARE_CARDS[0];
    var title = "JesusTV.app · " + c.title;
    if (navigator.share) {
      navigator.share({ title: title, text: c.body, url: GI_APP_SHARE_URL }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(GI_APP_SHARE_URL).then(function () { toast("Link copied: jesusreels.com/app/ ✝"); }).catch(function () { toast(GI_APP_SHARE_URL); });
    } else {
      toast(GI_APP_SHARE_URL);
    }
  }
  /* Build 1231b: occasional "How's JesusReels for you?" card */
  var FB_SHOWN_KEY = "jr_fb_mood_shown", FB_DONE_KEY = "jr_fb_mood_done";
  function fbMoodEligible() {
    if (P && P.kids) return false;
    try {
      if (sessionStorage.getItem("jr_review_session") === "1") return false;
      var done = Number(LS.get(FB_DONE_KEY, 0)) || 0;
      if (done && Date.now() - done < 30 * 86400000) return false;
      var shown = Number(LS.get(FB_SHOWN_KEY, 0)) || 0;
      if (shown && Date.now() - shown < 7 * 86400000) return false;
    } catch (e) {}
    return true;
  }
  function fbPlatform() {
    try {
      if (window.JRPlayReview || window.JRNative || window.JRPlayBillingNative) return "android-app";
      if (isIOSDevice()) return "ios";
      if (isAndroidDevice()) return "android-web";
    } catch (e) {}
    return "web";
  }
  function fbMoodHTML(v, i) {
    return '<div class="slide vibe gi-slide" data-i="' + i + '" data-gi-card="mood">' +
      '<div class="gi-scard fb-card">' +
        '<button class="gi-sx" type="button" data-fb="close" aria-label="Close feedback">✕</button>' +
        '<h2>How\'s JesusTV.app for you?</h2>' +
        '<div class="fb-emos" role="group" aria-label="How is JesusTV.app for you?">' +
          '<button type="button" class="fb-emo" data-fb="emo" data-emo="😍" aria-label="Love it">😍</button>' +
          '<button type="button" class="fb-emo" data-fb="emo" data-emo="🙂" aria-label="Good">🙂</button>' +
          '<button type="button" class="fb-emo" data-fb="emo" data-emo="😐" aria-label="Okay">😐</button>' +
          '<button type="button" class="fb-emo" data-fb="emo" data-emo="😕" aria-label="Not great">😕</button>' +
        '</div>' +
        '<div class="fb-more">' +
          '<label class="fb-lab" for="fbText' + i + '">Tell us more</label>' +
          '<textarea id="fbText' + i + '" class="fb-text" maxlength="500" rows="3" placeholder="Tell us more (optional)"></textarea>' +
          '<button type="button" class="gi-sbtn fb-send" data-fb="send">Send</button>' +
        '</div>' +
        '<p class="fb-thanks hidden">Thank you ✝</p>' +
        '<p class="hint">↑ Swipe up to keep watching Reels</p>' +
      '</div></div>';
  }
  function fbSend(emoji, text) {
    var body = {
      kind: "feedback",
      emoji: emoji || "",
      message: String(text || "").slice(0, 500),
      fbType: emoji === "😕" || emoji === "😐" ? "bug" : "idea",
      platform: fbPlatform(),
      profileType: tierOfProfile(P),
      version: String((window.APP && APP.VERSION) || "") + " " + String(typeof BUILD !== "undefined" ? BUILD : ""),
      source: "feed-card"
    };
    try { LS.set(FB_DONE_KEY, Date.now()); } catch (e) {}
    return postJSON("/watch/api/involve", body);
  }
  function giEligibleCards() {
    if (P && (P.kids || isTeen())) return [];
    var cards = ["sharevid", "partner", "feedback"];
    if (fbMoodEligible()) cards.push("mood");
    if (!giShareSuppressed()) cards.splice(0, 0, "share");
    if (isAndroidDevice()) cards.push("rate");
    if (hasPlayBilling() && !giSupportSuppressed()) cards.splice(1, 0, "payitforward", "support");
    return cards;
  }
  function insertGiSlides(list) {
    if (!list || !list.length || (P && (P.kids || isTeen()))) return list;
    var cards = giEligibleCards();
    if (!cards.length) return list;
    var st = giFeedState();
    var remaining = Math.max(0, 2 - (st.shown | 0));
    if (remaining <= 0) return list;
    /* Never in first 15 Reels; at most 1 every ~25 swipes; max 2 per day */
    var slots = [18, 44];
    var out = [], reelCount = 0, inserted = 0, cur = (st.cursor | 0) % cards.length;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      out.push(item);
      if (item && item.type !== "vibe" && item.type !== "end") {
        reelCount++;
        if (inserted < remaining && inserted < slots.length && reelCount === slots[inserted]) {
          var kind = cards[(cur + inserted) % cards.length];
          out.push({ type: "vibe", gi: kind, id: "gi-" + kind + "-" + inserted });
          inserted++;
        }
      }
    }
    return out;
  }
  function markGiSlideShown(v) {
    if (!v || !v.gi || giSeenSlides[v.id]) return;
    giSeenSlides[v.id] = 1;
    var cards = giEligibleCards();
    var st = giFeedState();
    st.shown = Math.min(2, (st.shown | 0) + 1);
    st.cursor = cards.length ? ((st.cursor | 0) + 1) % cards.length : 0;
    LS.set(GI_FEED_KEY, st);
    if (v.gi === "mood") { try { LS.set(FB_SHOWN_KEY, Date.now()); sessionStorage.setItem("jr_fb_session", "1"); } catch (e) {} }
    if (v.gi === "share") {
      var nextSi = ((Number(LS.get(GI_SHARE_IDX_KEY, 0)) || 0) + 1) % FRIEND_SHARE_CARDS.length;
      LS.set(GI_SHARE_IDX_KEY, nextSi);
    }
  }
  function giShareApp() {
    var title = "JesusTV.app";
    var text = "Watch free, ad-free short Christian videos, worship & Bible stories on JesusTV.app ✝";
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: GI_APP_SHARE_URL }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(GI_APP_SHARE_URL).then(function () { toast("Link copied: jesusreels.com/app/ ✝"); }).catch(function () { toast(GI_APP_SHARE_URL); });
    } else {
      toast(GI_APP_SHARE_URL);
    }
  }
  function giOpenRate() {
    if (window.JRPlayReview && typeof window.JRPlayReview.openPlayStoreListing === "function") {
      try { window.JRPlayReview.openPlayStoreListing(); return; } catch (e) {}
    }
    window.open(PLAY_STORE_URL, "_blank", "noopener,noreferrer");
  }
  function giPurchaseSku(sku, type) {
    if (!hasPlayBilling()) { toast("Available in our Google Play Android app 💛"); return; }
    toast("Opening Google Play…");
    window.JRPlayBilling.purchase(sku, type).then(function (res) {
      if (res && res.ok) {
        markSupporter(res.productId || sku, res.tier || type);
        toast("💛 Thank you for supporting JesusTV.app! Supporter badge unlocked.");
        if (!$("#modal").classList.contains("hidden")) openGetInvolved("support");
      } else if (res && res.canceled) {
        toast("Canceled — JesusTV.app is always 100% free ✝");
      } else {
        toast((res && res.message) || "Google Play billing isn't ready yet — try again soon");
      }
    });
  }
  function giSlideHTML(v, i) {
    if (v.gi === "mood") return fbMoodHTML(v, i);
    if (v.gi === "share") {
      var sIdx = (Number(LS.get(GI_SHARE_IDX_KEY, 0)) || 0) % FRIEND_SHARE_CARDS.length;
      if (v.shareIdx == null) v.shareIdx = sIdx;
      var sc = FRIEND_SHARE_CARDS[v.shareIdx % FRIEND_SHARE_CARDS.length];
      return '<div class="slide vibe gi-slide" data-i="' + i + '" data-gi-card="share" data-share-idx="' + (v.shareIdx % FRIEND_SHARE_CARDS.length) + '">' +
        '<div class="gi-scard">' +
          '<button class="gi-sx" type="button" data-gi-act="dismiss-share" aria-label="Dismiss share card">✕</button>' +
          '<div class="gi-sico" aria-hidden="true">' + sc.ico + '</div>' +
          '<p class="gi-skicker">Send JesusTV.app to a friend</p>' +
          '<h2>' + esc(sc.title) + '</h2>' +
          '<p class="gi-sbody">' + esc(sc.body) + '</p>' +
          '<div class="gi-sacts">' +
            '<button class="gi-sbtn gi-sbtn-big" type="button" data-gi-act="share-friend" data-sidx="' + (v.shareIdx % FRIEND_SHARE_CARDS.length) + '">📤 Share JesusTV.app</button>' +
          '</div>' +
          '<p class="gi-snote">jesusreels.com · Always 100% free &amp; ad-free</p>' +
          '<p class="hint">↑ Swipe up to keep watching Reels</p>' +
        '</div></div>';
    }
    var meta = {
      payitforward: { ico: "💛", title: "Pay It Forward", body: "JesusTV.app is 100% free & ad-free for everyone. Optionally Pay It Forward through Google Play to help keep it free worldwide.", cta: "💛 Pay It Forward", act: "pif" },
      support: { ico: "✝", title: "Support JesusTV.app", body: "Every video, song & church service stays 100% free. Become a monthly Supporter through Google Play to help reach more hearts.", cta: "💛 Become a Supporter", act: "sub" },
      partner: { ico: "🤝", title: "Partner with JesusTV.app", body: "Lead a church, ministry, or Christian channel? Partner with us to share uplifting videos with families worldwide.", cta: "Partner with us", act: "partner" },
      sharevid: { ico: "📤", title: "Did a video help you this week?", body: "Share a YouTube video, Short, or series that blessed you so it can encourage someone else.", cta: "📤 Share a video", act: "sharevid", where: "Find this anytime in Profile → Share a video" },
      share: { ico: "📤", title: "Share JesusTV.app", body: "Know someone who needs hope today? Share JesusTV.app with a friend or family member — always free, no account needed.", cta: "Share JesusTV.app", act: "share" },
      feedback: { ico: "💬", title: "Help Us Make It Better", body: "Have an idea, spot a bug, or want to share encouragement? Send a quick note directly to the JesusTV.app team.", cta: "Send feedback", act: "feedback" },
      rate: { ico: "⭐", title: "⭐ Rate JesusTV.app on Google Play", body: "A rating on Google Play helps more people find uplifting Christian videos.", cta: "Rate on Google Play", act: "rate" }   /* Build 1231c: neutral wording, no sentiment question before rating */
    }[v.gi] || { ico: "💛", title: "Get Involved", body: "Help share the love of Jesus — partner, volunteer, share, or send feedback.", cta: "Open Get Involved", act: "hub" };
    return '<div class="slide vibe gi-slide" data-i="' + i + '" data-gi-card="' + esc(v.gi) + '">' +
      '<div class="gi-scard">' +
        ((v.gi === "support" || v.gi === "payitforward") ? '<button class="gi-sx" type="button" data-gi-act="dismiss-sup" aria-label="Dismiss support card">✕</button>' : '') +
        '<div class="gi-sico" aria-hidden="true">' + meta.ico + '</div>' +
        '<h2>' + esc(meta.title) + '</h2>' +
        '<p class="gi-sbody">' + esc(meta.body) + '</p>' +
        '<div class="gi-sacts">' +
          '<button class="gi-sbtn" type="button" data-gi-act="' + esc(meta.act) + '">' + esc(meta.cta) + '</button>' +
          '<button class="gi-sbtn sec" type="button" data-gi-act="hub">All ways to help</button>' +
        '</div>' +
        (meta.where ? '<p class="gi-swhere">' + esc(meta.where) + '</p>' : '') +
        '<p class="gi-snote">All videos stay 100% free &amp; ad-free</p>' +
        '<p class="hint">↑ Swipe up to keep watching Reels</p>' +
      '</div></div>';
  }
  feedEl.addEventListener("click", function (e) {
    var fb = e.target.closest && e.target.closest("[data-fb]");
    if (!fb) return;
    var card = fb.closest(".fb-card"); if (!card) return;
    var act = fb.dataset.fb;
    if (act === "close") {
      var sl = fb.closest(".slide");
      var idx = sl ? slideIndex(sl) : -1;
      if (idx >= 0 && idx + 1 < PL.items.length) goTo(idx + 1);
      return;
    }
    if (act === "emo") {
      var emo = fb.dataset.emo;
      card.dataset.emo = emo;
      card.querySelectorAll(".fb-emo").forEach(function (x) { x.classList.toggle("on", x === fb); });
      var more = card.querySelector(".fb-more");
      var lab = card.querySelector(".fb-lab");
      var ta = card.querySelector(".fb-text");
      if (more) more.classList.add("open");
      if (emo === "😕" || emo === "😐") {
        if (lab) lab.textContent = "What should we fix?";
        if (ta) { ta.placeholder = "What should we fix?"; try { ta.focus(); } catch (er) {} }
      } else {
        if (lab) lab.textContent = "Tell us more";
        if (ta) ta.placeholder = "Tell us more (optional)";
        fbSend(emo, "");
        var th = card.querySelector(".fb-thanks"); if (th) th.classList.remove("hidden");
      }
      return;
    }
    if (act === "send") {
      var emo2 = card.dataset.emo || "";
      var ta2 = card.querySelector(".fb-text");
      var txt = ta2 ? ta2.value : "";
      if (!emo2 && !String(txt).trim()) { toast("Pick an emoji or write a note"); return; }
      fbSend(emo2, txt);
      var th2 = card.querySelector(".fb-thanks"); if (th2) th2.classList.remove("hidden");
      var more2 = card.querySelector(".fb-more"); if (more2) more2.classList.remove("open");
      toast("Thank you for the feedback ✝");
    }
  });
  feedEl.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-gi-act]");
    if (!b) return;
    var act = b.dataset.giAct;
    if (act === "dismiss-sup") { giDismissSupportCards(b.closest(".slide")); return; }
    if (act === "dismiss-share") { giDismissShareCards(b.closest(".slide")); return; }
    if (act === "share-friend") { giShareFriendCard(Number(b.dataset.sidx || 0)); return; }
    if (act === "share") giShareApp();
    else if (act === "sharevid") openGetInvolved("sharevid");
    else if (act === "rate") giOpenRate();
    else if (act === "sub" || act === "pif") openGetInvolved("support");
    else if (act === "partner") openGetInvolved("partner");
    else if (act === "feedback") openGetInvolved("feedback");
    else openGetInvolved("support");
  });

  function openGetInvolved(initialTab) {
    if (P && (P.kids || isTeen())) return;
    var tab = initialTab || "support";
    var fbType = "idea";
    var volRole = "suggest";
    var supMode = "subs";
    var showMoreTiers = false;
    var nativePlay = hasPlayBilling();
    var showAndroidRate = isAndroidDevice();
    var sup = isSupporter();
    var pricesLoaded = Object.keys(pifPriceCache).length > 0;

    function loadPlayPrices() {
      if (!nativePlay || !window.JRPlayBilling || typeof window.JRPlayBilling.queryProducts !== "function") return;
      window.JRPlayBilling.queryProducts().then(function (r) {
        if (r && r.ok && Array.isArray(r.products)) {
          r.products.forEach(function (p) { if (p && p.id && p.price) pifPriceCache[p.id] = p.price; });
        }
        pricesLoaded = true;
        if (!$("#modal").classList.contains("hidden") && tab === "support") draw();
      }).catch(function () { pricesLoaded = true; });
    }
    if (nativePlay && !pricesLoaded) loadPlayPrices();

    function tierBtnHtml(item, type) {
      var webEst = { jr_sup_199: "$1.99", jr_sup_999: "$9.99", jr_sup_2499: "$24.99", jr_sup_4999: "$49.99", jr_sup_9999: "$99.99", jr_sup_24999: "$249.99", jr_sup_49999: "$499.99", jr_sup_99999: "$999.99", jr_pif_199: "$1.99", jr_pif_499: "$4.99", jr_pif_999: "$9.99", jr_pif_2499: "$24.99", jr_pif_4999: "$49.99", jr_pif_9999: "$99.99", jr_pif_24999: "$249.99", jr_pif_49999: "$499.99", jr_pif_99999: "$999.99" }; var locPrice = pifPriceCache[item.id] || (!nativePlay && webEst[item.id] ? webEst[item.id] + (type === "subs" ? "/mo" : "") : (pricesLoaded ? "Price in Play" : "Loading…"));
      var priceText = esc(locPrice) + (type === "subs" && pifPriceCache[item.id] && !/\//.test(pifPriceCache[item.id]) ? '/mo' : '');
      if (type === "subs") {
        return '<button class="gi-tier gi-tier-sub' + (item.popular ? ' pop' : '') + '" type="button" data-gi-sku="' + esc(item.id) + '" data-gi-type="subs">' +
          '<div class="gi-t-top"><span class="gi-t-name">' + esc(item.label) + (item.popular ? ' <em class="gi-pop-inline">Most chosen</em>' : '') + '</span><span class="gi-t-price">' + priceText + '</span></div>' +
          (item.verse ? '<div class="gi-t-verse">' + esc(item.verse) + '</div>' : '') +
          (item.desc ? '<div class="gi-t-desc">' + esc(item.desc) + '</div>' : '') +
        '</button>';
      }
      return '<button class="gi-tier' + (item.popular ? ' pop' : '') + '" type="button" data-gi-sku="' + esc(item.id) + '" data-gi-type="' + esc(type) + '">' +
        (item.popular ? '<span class="gi-pop-tag">Most chosen</span>' : '') +
        '<span class="gi-t-name">' + esc(item.label) + '</span>' +
        '<span class="gi-t-price">' + priceText + '</span>' +
      '</button>';
    }

    function draw() {
      var tabsHtml =
        '<div class="gi-tabs" role="tablist">' +
          '<button type="button" role="tab" data-gi-tab="sharevid" class="' + (tab === "sharevid" ? "on" : "") + '">📤 Share Video</button>' +
          '<button type="button" role="tab" data-gi-tab="support" class="' + (tab === "support" ? "on" : "") + '">💛 Support</button>' +
          '<button type="button" role="tab" data-gi-tab="partner" class="' + (tab === "partner" ? "on" : "") + '">🤝 Partner</button>' +
          '<button type="button" role="tab" data-gi-tab="volunteer" class="' + (tab === "volunteer" ? "on" : "") + '">🙌 Give Time</button>' +
          '<button type="button" role="tab" data-gi-tab="feedback" class="' + (tab === "feedback" ? "on" : "") + '">💬 Feedback</button>' +
        '</div>';

      var bodyHtml = "";
      if (tab === "sharevid") {
        bodyHtml =
          '<div class="gi-card">' +
            '<h4>📤 Share a video that helped you</h4>' +
            '<p>Paste a YouTube video, Short, or playlist/series link that encouraged your faith. Trusted Christian channels go live right away; others are reviewed quickly.</p>' +
            '<form id="giShareForm" class="gi-form" novalidate>' +
              '<input type="text" name="hp" tabindex="-1" autocomplete="off" class="gi-hp" aria-hidden="true">' +
              '<label><span>YouTube link (Short, video, or playlist) *</span><input name="url" type="url" maxlength="320" required placeholder="Paste a YouTube link"></label>' +
              '<label><span>One line on why it helped you *</span><input name="note" type="text" maxlength="140" required placeholder="e.g. God met me in a hard time"></label>' +
              '<label><span>First name or initial (optional)</span><input name="name" type="text" maxlength="24" placeholder="e.g. Sarah or M."></label>' +
              '<button class="gi-primary" type="submit">📤 Share with JesusTV.app</button>' +
              '<div id="giShareMsg" class="gi-sv-msg" role="status"></div>' +
            '</form>' +
            '<p class="gi-sv-find">Find this anytime in Profile → Share a video, or any Reel&apos;s ⋯ More menu.</p>' +
          '</div>';
      } else if (tab === "support") {
        var list = supMode === "subs" ? PIF_SUBS : PIF_INAPP;
        var primaryTiers = list.filter(function (x) { return x.featured; });
        var extraTiers = list.filter(function (x) { return !x.featured; });

        var supportBlock = nativePlay
          ? '<div class="gi-card">' +
              '<h4>💛 Help us cast a wider net.' + (sup ? ' <span class="sup-badge">💛 Supporter</span>' : '') + '</h4>' +
              '<p>Your support reaches new people and builds what&apos;s next. Every supporter gets the same thanks, and everything stays free.</p>' +
              '<p class="gi-perks">Same appreciation at every level · 💛 Supporter badge · Zero paywalls, ever.</p>' +
              '<div class="gi-chips">' +
                '<button type="button" class="gi-chip' + (supMode === "subs" ? " on" : "") + '" data-gi-supmode="subs">Monthly Supporter</button>' +
                '<button type="button" class="gi-chip' + (supMode === "inapp" ? " on" : "") + '" data-gi-supmode="inapp">Pay It Forward (One-Time)</button>' +
              '</div>' +
              '<div class="' + (supMode === "subs" ? 'gi-tiers-list' : 'gi-tiers') + '">' + primaryTiers.map(function (it) { return tierBtnHtml(it, supMode); }).join("") + '</div>' +
              '<button class="gi-more-btn" type="button" data-gi-moretiers="1" aria-expanded="' + (showMoreTiers ? "true" : "false") + '">' + (showMoreTiers ? 'Hide more amounts ▲' : 'More amounts ›') + '</button>' +
              (showMoreTiers ? '<div class="' + (supMode === "subs" ? 'gi-tiers-list' : 'gi-tiers gi-tiers-extra') + '">' + extraTiers.map(function (it) { return tierBtnHtml(it, supMode); }).join("") + '</div>' : '') +
              '<div class="gi-inline-links">' +
                '<button class="gi-linkbtn" type="button" data-gi-buy="manage">Manage / Cancel subscription</button>' +
                '<span class="gi-dot">·</span>' +
                '<button class="gi-linkbtn" type="button" data-gi-buy="restore">Restore purchases</button>' +
              '</div>' +
            '</div>'
          : '<div class="gi-card">' +
              '<h4>💛 Help us cast a wider net.' + (sup ? ' <span class="sup-badge">💛 Supporter</span>' : '') + '</h4>' +
              '<p>Your support reaches new people and builds what&apos;s next. Every supporter gets the same thanks, and everything stays free. Optional Monthly Supporter &amp; Pay It Forward levels are available exclusively through Google Play inside our Android app.</p>' +
              '<div class="gi-chips">' +
                '<button type="button" class="gi-chip' + (supMode === "subs" ? " on" : "") + '" data-gi-supmode="subs">Monthly Supporter</button>' +
                '<button type="button" class="gi-chip' + (supMode === "inapp" ? " on" : "") + '" data-gi-supmode="inapp">Pay It Forward (One-Time)</button>' +
              '</div>' +
              '<div class="' + (supMode === "subs" ? 'gi-tiers-list' : 'gi-tiers') + '">' + primaryTiers.map(function (it) { return tierBtnHtml(it, supMode); }).join("") + '</div>' +
              '<button class="gi-more-btn" type="button" data-gi-moretiers="1" aria-expanded="' + (showMoreTiers ? "true" : "false") + '">' + (showMoreTiers ? 'Hide more amounts ▲' : 'More amounts ›') + '</button>' +
              (showMoreTiers ? '<div class="' + (supMode === "subs" ? 'gi-tiers-list' : 'gi-tiers gi-tiers-extra') + '">' + extraTiers.map(function (it) { return tierBtnHtml(it, supMode); }).join("") + '</div>' : '') +
              '<a class="gi-primary gi-a" href="' + PLAY_STORE_URL + '" target="_blank" rel="noopener noreferrer">Get JesusTV.app on Google Play ↗</a>' +
              '<div class="gi-inline-links"><button class="gi-linkbtn" type="button" data-gi-buy="restore">Restore purchases</button></div>' +
            '</div>';

        var rateBlock = showAndroidRate
          ? '<div class="gi-card">' +
              '<h4>⭐ Rate JesusTV.app on Google Play</h4>' +
              '<p>A rating on Google Play helps more people discover uplifting Christian videos.</p>' +
              '<button class="gi-secondary" type="button" data-gi-rate="1">Rate us on Google Play</button>' +
            '</div>'
          : "";

        var shareBlock =
          '<div class="gi-card">' +
            '<h4>📤 Share JesusTV.app</h4>' +
            '<p>Can&apos;t give financially? Sharing JesusTV.app with one friend or church group is a huge help.</p>' +
            '<button class="gi-secondary" type="button" data-gi-share="1">Share jesusreels.com/app/</button>' +
          '</div>';

        bodyHtml = supportBlock + rateBlock + shareBlock;
      } else if (tab === "partner") {
        bodyHtml =
          '<div class="gi-card">' +
            '<h4>🤝 Partner with JesusTV.app</h4>' +
            '<p>For churches, ministries, and Christian creators. Tell us about your ministry below, or email <a class="gi-mail" href="mailto:support@vumda.com">support@vumda.com</a>.</p>' +
            '<form id="giForm" class="gi-form" novalidate>' +
              '<input type="text" name="hp" tabindex="-1" autocomplete="off" class="gi-hp" aria-hidden="true">' +
              '<label><span>Your name *</span><input name="name" type="text" maxlength="80" required placeholder="Your name"></label>' +
              '<label><span>Church, ministry, or channel *</span><input name="org" type="text" maxlength="120" required placeholder="Church or @channel"></label>' +
              '<label><span>Email *</span><input name="email" type="email" maxlength="120" required placeholder="you@church.org"></label>' +
              '<label><span>How would you like to partner? *</span><textarea name="message" rows="3" maxlength="600" required placeholder="How can we partner?"></textarea></label>' +
              '<button class="gi-primary" type="submit">Send partnership request</button>' +
            '</form>' +
          '</div>';
      } else if (tab === "volunteer") {
        var roles = [
          ["suggest", "📹 Suggest great videos"],
          ["promote", "📣 Promote / Share with church"],
          ["translate", "🌍 Translation / Subtitles"],
          ["dev", "💻 Tech / Design / QA"],
          ["pray", "🙏 Prayer team"]
        ];
        bodyHtml =
          '<div class="gi-card">' +
            '<h4>🙌 Give Time or Help Spread the Word</h4>' +
            '<p>You don&apos;t need to give money to make an impact. Pick how you&apos;d love to help:</p>' +
            '<div class="gi-chips">' + roles.map(function (r) { return '<button type="button" class="gi-chip' + (volRole === r[0] ? " on" : "") + '" data-gi-role="' + r[0] + '">' + r[1] + '</button>'; }).join("") + '</div>' +
            '<form id="giForm" class="gi-form" novalidate>' +
              '<input type="text" name="hp" tabindex="-1" autocomplete="off" class="gi-hp" aria-hidden="true">' +
              '<label><span>Your name *</span><input name="name" type="text" maxlength="80" required placeholder="Your name"></label>' +
              '<label><span>Email *</span><input name="email" type="email" maxlength="120" required placeholder="you@example.com"></label>' +
              '<label><span>How would you like to help?</span><textarea name="message" rows="3" maxlength="600" placeholder="Optional note or skills"></textarea></label>' +
              '<button class="gi-primary" type="submit">Count me in</button>' +
            '</form>' +
            '<div class="gi-inline-links"><button class="gi-linkbtn" type="button" data-gi-tab="sharevid">Or share a YouTube video right now →</button></div>' +
          '</div>';
      } else {
        var fbs = [["idea", "💡 Idea"], ["bug", "🐞 Bug"], ["encouragement", "🙏 Encouragement"]];
        bodyHtml =
          '<div class="gi-card">' +
            '<h4>💬 Direct Feedback</h4>' +
            '<p>Tell us what&apos;s working, what&apos;s broken, or what would bless your family most.</p>' +
            '<div class="gi-chips">' + fbs.map(function (f) { return '<button type="button" class="gi-chip' + (fbType === f[0] ? " on" : "") + '" data-gi-fb="' + f[0] + '">' + f[1] + '</button>'; }).join("") + '</div>' +
            '<form id="giForm" class="gi-form" novalidate>' +
              '<input type="text" name="hp" tabindex="-1" autocomplete="off" class="gi-hp" aria-hidden="true">' +
              '<label><span>Your message *</span><textarea name="message" rows="4" maxlength="600" required placeholder="Write your idea or note…"></textarea></label>' +
              '<label><span>Email (optional)</span><input name="email" type="email" maxlength="120" placeholder="Optional email for reply"></label>' +
              '<button class="gi-primary" type="submit">Send feedback</button>' +
            '</form>' +
          '</div>';
      }

      openModal(
        '<div class="gi-hub">' +
          '<div class="gi-head"><div><h3>💛 Get Involved</h3><p class="gi-sub">100% free &amp; ad-free · Every video stays free</p></div><button class="gi-x" type="button" data-gi-close="1" aria-label="Close">✕</button></div>' +
          tabsHtml +
          '<div class="gi-body">' + bodyHtml + '</div>' +
        '</div>'
      );

      var card = $("#modalCard");
      if (!card) return;
      card.onclick = function (ev) {
        if (ev.target.closest("[data-gi-close]")) { closeModal(); return; }
        var tb = ev.target.closest("[data-gi-tab]");
        if (tb) { tab = tb.dataset.giTab; draw(); return; }
        var sm = ev.target.closest("[data-gi-supmode]");
        if (sm) { supMode = sm.dataset.giSupmode; showMoreTiers = false; draw(); return; }
        if (ev.target.closest("[data-gi-moretiers]")) { showMoreTiers = !showMoreTiers; draw(); return; }
        var skuBtn = ev.target.closest("[data-gi-sku]");
        if (skuBtn) { giPurchaseSku(skuBtn.dataset.giSku, skuBtn.dataset.giType || "subs"); return; }
        var rl = ev.target.closest("[data-gi-role]");
        if (rl) { volRole = rl.dataset.giRole; draw(); return; }
        var fb = ev.target.closest("[data-gi-fb]");
        if (fb) { fbType = fb.dataset.giFb; draw(); return; }
        if (ev.target.closest("[data-gi-share]")) { giShareApp(); return; }
        if (ev.target.closest("[data-gi-rate]")) { giOpenRate(); return; }
        var by = ev.target.closest("[data-gi-buy]");
        if (by) {
          var k = by.dataset.giBuy;
          if (k === "manage") {
            if (window.JRPlayBilling && typeof window.JRPlayBilling.openSubscriptions === "function") window.JRPlayBilling.openSubscriptions();
            else window.open("https://play.google.com/store/account/subscriptions", "_blank", "noopener,noreferrer");
          } else {
            restorePayItForward();
          }
          return;
        }
      };

      var svForm = card.querySelector("#giShareForm");
      if (svForm) {
        svForm.onsubmit = function (ev) {
          ev.preventDefault();
          var fd = new FormData(svForm);
          var urlVal = String(fd.get("url") || "").trim();
          var noteVal = String(fd.get("note") || "").trim();
          var nameVal = String(fd.get("name") || "").trim();
          var msgEl = card.querySelector("#giShareMsg");
          if (!urlVal || noteVal.length < 3) {
            if (msgEl) msgEl.textContent = "Please paste a YouTube link and write a short line on why it helped.";
            return;
          }
          var btn = svForm.querySelector('button[type="submit"]');
          if (btn) { btn.disabled = true; btn.textContent = "Checking video…"; }
          if (msgEl) msgEl.textContent = "";
          fetch(API + "share/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              did: DID,
              url: urlVal,
              note: noteVal,
              name: nameVal,
              hp: String(fd.get("hp") || "")
            })
          }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (res) {
            if (res && res.ok) {
              toast(res.message || "💛 Thank you for sharing!");
              svForm.reset();
              if (msgEl) { msgEl.className = "gi-sv-msg ok"; msgEl.textContent = res.message || "💛 Thank you for sharing!"; }
            } else {
              var m = (res && res.message) || "Thanks! This one isn't a fit for JesusTV.app";
              if (msgEl) { msgEl.className = "gi-sv-msg"; msgEl.textContent = m; }
              toast(m);
            }
          }).catch(function () {
            if (msgEl) { msgEl.className = "gi-sv-msg"; msgEl.textContent = "Connection error — please try again."; }
          }).finally(function () {
            if (btn) { btn.disabled = false; btn.textContent = "📤 Share with JesusTV.app"; }
          });
        };
      }

      var form = card.querySelector("#giForm");
      if (form) {
        form.onsubmit = function (ev) {
          ev.preventDefault();
          var fd = new FormData(form);
          var payload = {
            kind: tab,
            name: String(fd.get("name") || "").trim(),
            org: String(fd.get("org") || "").trim(),
            email: String(fd.get("email") || "").trim(),
            message: String(fd.get("message") || "").trim(),
            role: volRole,
            fbType: fbType,
            hp: String(fd.get("hp") || ""),
            version: BUILD
          };
          if (tab === "partner" && (!payload.name || !payload.org || !payload.email || !payload.message)) { toast("Please fill in all fields"); return; }
          if (tab === "volunteer" && (!payload.name || !payload.email)) { toast("Please enter your name and email"); return; }
          if (tab === "feedback" && !payload.message) { toast("Please write your message first"); return; }
          var btn = form.querySelector('button[type="submit"]');
          if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
          fetch(API + "involve", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (res) {
            if (res && res.ok) {
              toast("💛 Received! Thank you for reaching out.");
              closeModal();
            } else {
              toast((res && res.message) || "Please check your details and try again");
              if (btn) { btn.disabled = false; btn.textContent = "Try again"; }
            }
          }).catch(function () {
            toast("Connection error — please try again");
            if (btn) { btn.disabled = false; btn.textContent = "Try again"; }
          });
        };
      }
    }
    draw();
  }
  /* Build 1231i: TV action row reuses Reels share / creator / save logic. */
  window.JRActions = {
    share: function (v) { try { share({ type: "reel", id: v, v: v, t: "", a: "" }); } catch (e) {} },
    creator: function (name, v) { try { openCreator({ type: "reel", id: v, v: v, t: "", a: name }); } catch (e) {} },
    saved: function (v) { try { return S.saved.some(function (x) { return x.id === v || x.v === v; }); } catch (e) { return false; } },
    toggleSave: function (v, t, a) { try { var ix = S.saved.findIndex(function (x) { return x.id === v || x.v === v; }); if (ix >= 0) S.saved.splice(ix, 1); else S.saved.unshift({ type: "reel", id: v, v: v, t: t || "", a: a || "" }); save(); return ix < 0; } catch (e) { return false; } },
    tvMore: function (name, curV) { openTvMoreFeed(name, curV); }
  };

  /* Build 1231k: sync Follow state across Reels, Series, TV, and Profile */
  function syncFollowButtons() {
    if (!window.JRFollows) return;
    document.querySelectorAll('.jr-act-follow[data-author]').forEach(function (b) {
      var a = b.dataset.author || "";
      var on = JRFollows.has(a);
      b.classList.toggle("on", on);
      var ic = b.querySelector("i"); if (ic) ic.textContent = on ? "✓" : "＋";
      var sp = b.querySelector("span"); if (sp) sp.textContent = on ? "Following" : "Follow";
      b.setAttribute("aria-label", (on ? "Following " : "Follow ") + a);
    });
    if (curTab === "profile") { try { renderProfile(); } catch (e) {} }
  }
  window.addEventListener("jr-follows-change", syncFollowButtons);

  function prettyCreatorName(raw) {
    var s = String(raw || "").trim().replace(/^@+/, "");
    if (!s) return "";
    /* Split concatenated CamelCase handles like "FrancescaBattistelli" -> "Francesca Battistelli" */
    if (!/\s/.test(s) && /[a-z][A-Z]/.test(s)) s = s.replace(/([a-z])([A-Z])/g, "$1 $2");
    return s;
  }
  var CREATOR_CACHE = {};
  function fetchCreatorApi(creatorName, sampleVid) {
    var key = String(creatorName || "").trim().toLowerCase();
    if (!key) return Promise.resolve(null);
    if (CREATOR_CACHE[key]) return Promise.resolve(CREATOR_CACHE[key]);
    var q = "creator?ch=" + encodeURIComponent(creatorName) + (sampleVid ? "&v=" + encodeURIComponent(sampleVid) : "");
    return getJSONTimeout(q, 6500).then(function (d) {
      if (d && d.ok && Array.isArray(d.videos)) { CREATOR_CACHE[key] = d; return d; }
      return null;
    }).catch(function () { return null; });
  }
  function collectCreatorCatalog(creatorName) {
    var key = String(creatorName || "").trim().toLowerCase();
    var out = [], seen = {};
    function pushItem(x) {
      if (!x || !x.v || seen[x.v]) return;
      var ax = String(x.a || x.author || x.channel || "").trim().toLowerCase();
      if (!ax || (ax !== key && ax.indexOf(key) < 0 && key.indexOf(ax) < 0)) return;
      seen[x.v] = 1;
      out.push({ type: "reel", id: x.id || ("yt:" + x.v), v: x.v, t: x.t || x.title || "", a: x.a || x.author || creatorName, ts: Number(x.ts || x.addedAt || 0) || 0, verse: x.verse || null });
    }
    (D.videos || []).forEach(pushItem);
    (D.series || []).forEach(function (s) {
      var eps = (D.full["a:" + s.id] && D.full["a:" + s.id].episodes) || s.episodes || [];
      eps.forEach(function (e) { pushItem({ v: e.v, t: e.t || s.title, a: s.channel || s.author || "", ts: s.addedAt || 0 }); });
    });
    if (window.JRTV && JRTV.allItems) JRTV.allItems().forEach(pushItem);
    out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return out;
  }

  function renderProfileFollowing() {
    if (!window.JRFollows) return "";
    var list = JRFollows.list();
    if (!list.length) return '<div class="pf-follow-sec"><div class="pf-follow-h"><b>Following</b><span>Follow creators on TV, Reels or Series to see their newest videos here.</span></div></div>';
    var cards = list.map(function (name) {
      var vids = collectCreatorCatalog(name).slice(0, 6);
      var thumbs = vids.length ? '<div class="pf-follow-vids">' + vids.map(function (v) {
        return '<a class="pf-fv" href="/app/?v=' + encodeURIComponent(v.v) + '" data-pfv="' + esc(v.v) + '" data-pfa="' + esc(name) + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + esc(v.v) + '/mqdefault.jpg"><span>' + esc(dispTitle(v.t || name)) + '</span></a>';
      }).join("") + '</div>' : '<div class="pf-follow-empty">Tap creator to browse videos on JesusTV.app</div>';
      return '<div class="pf-follow-card"><div class="pf-fc-top"><button type="button" class="pf-fc-name" data-pfcr="' + esc(name) + '"><span class="pf-fc-av">' + esc(prettyCreatorName(name).charAt(0).toUpperCase()) + '</span><b>' + esc(prettyCreatorName(name)) + '</b><small>More ›</small></button><button type="button" class="pf-fc-un" data-pfun="' + esc(name) + '">Following</button></div>' + thumbs + '</div>';
    }).join("");
    return '<div class="pf-follow-sec"><div class="pf-follow-h"><b>Following (' + list.length + ')</b></div>' + cards + '</div>';
  }
  document.addEventListener("click", function (e) {
    var cr = e.target.closest("[data-pfcr]");
    if (cr) { e.preventDefault(); openTvMoreFeed(cr.dataset.pfcr, "", true); return; }
    var un = e.target.closest("[data-pfun]");
    if (un && window.JRFollows) { e.preventDefault(); JRFollows.toggle(un.dataset.pfun); renderProfile(); return; }
    var pv = e.target.closest("[data-pfv]");
    if (pv) {
      e.preventDefault();
      var vid = pv.dataset.pfv, crName = pv.dataset.pfa || "";
      openTvMoreFeed(crName, vid, true);
    }
  });

  /* Build 1231k: TV "More from <creator>" swipeable Reels-style feed with header chip, Back to TV, hardware Back, and Similar on JesusReels */
  var TVMORE = { active: false, tvState: null, prevItems: null, prevIdx: 0, prevTab: "reels", pushed: false };
  function closeTvMoreFeed(fromPop) {
    if (!TVMORE.active) return;
    TVMORE.active = false;
    var bar = document.getElementById("jrTvMoreBar"); if (bar) bar.remove();
    document.body.classList.remove("tv-more-mode");
    if (TVMORE.pushed && !fromPop) { popSkip++; try { history.back(); } catch (e) {} }
    TVMORE.pushed = false;
    if (TVMORE.tvState && TVMORE.tvState.open && window.JRTV && JRTV.resumeFromOverlay) {
      try { parkPlayer(false); } catch (e) {}
      JRTV.resumeFromOverlay(TVMORE.tvState);
      TVMORE.tvState = null;
      return;
    }
    if (TVMORE.prevItems && TVMORE.prevItems.length) {
      render(TVMORE.prevItems, TVMORE.prevIdx || 0);
    }
    if (TVMORE.prevTab && TVMORE.prevTab !== curTab) switchTab(TVMORE.prevTab);
    TVMORE.tvState = null;
  }
  window.__JRTvMore = { get active() { return TVMORE.active; }, close: closeTvMoreFeed };

  function openTvMoreFeed(creatorName, curV, fromProfile) {
    if (!creatorName) return;
    var tvSt = (!fromProfile && window.JRTV && JRTV.isOpen && JRTV.isOpen() && JRTV.pauseForOverlay) ? JRTV.pauseForOverlay() : null;
    TVMORE.tvState = tvSt;
    TVMORE.prevItems = PL.items ? PL.items.slice() : [];
    TVMORE.prevIdx = Math.max(0, PL.active || 0);
    TVMORE.prevTab = curTab;
    TVMORE.active = true;

    var items = collectCreatorCatalog(creatorName);
    if (curV && items.length > 1) {
      var ci = items.findIndex(function (x) { return x.v === curV; });
      if (ci > 0) { var picked = items.splice(ci, 1)[0]; items.unshift(picked); }
    }
    var seenV = {}; items.forEach(function (x) { seenV[x.v] = 1; });
    /* Continue with "Similar on JesusReels" after creator's videos run out (with gentle boost for followed creators) */
    var flSet = {};
    if (window.JRFollows) JRFollows.list().forEach(function (n) { flSet[n.toLowerCase()] = 1; });
    var pool = (D.videos || []).concat(window.JRTV && JRTV.allItems ? JRTV.allItems() : []).filter(function (x) { return x && x.v && !seenV[x.v]; });
    pool.sort(function (a, b) {
      var fa = flSet[String(a.a || "").toLowerCase()] ? 1 : 0;
      var fb = flSet[String(b.a || "").toLowerCase()] ? 1 : 0;
      return fb - fa;
    });
    var sim = pool.slice(0, 18).map(function (x) {
      seenV[x.v] = 1;
      return { type: "reel", id: x.id || ("yt:" + x.v), v: x.v, t: x.t || "", a: x.a || "", ts: x.ts || 0, verse: x.verse || null, similarFrom: creatorName };
    });
    var combined = items.concat(sim);
    if (!combined.length) { toast("No more videos found for " + creatorName); if (tvSt && window.JRTV) JRTV.resumeFromOverlay(tvSt); TVMORE.active = false; return; }

    document.body.classList.add("tv-more-mode");
    switchTab("reels");
    render(combined, 0);

    var oldBar = document.getElementById("jrTvMoreBar"); if (oldBar) oldBar.remove();
    var dispCreator = prettyCreatorName(creatorName);
    var bar = document.createElement("div");
    bar.id = "jrTvMoreBar";
    bar.className = "jr-tvmore-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "More from " + dispCreator);
    bar.innerHTML =
      '<button type="button" class="jr-tvm-back" data-tvm="back">' + (tvSt ? '◀ Back to TV' : '◀ Back') + '</button>' +
      '<span class="jr-tvm-chip">More from ' + esc(dispCreator) + (items.length ? ' · ' + items.length : '') + '</span>' +
      '<button type="button" class="jr-tvm-x" data-tvm="back" aria-label="Close">✕</button>';
    /* Hydrate from server-side /watch/api/creator index (proper display name + up to 30 official uploads) */
    fetchCreatorApi(creatorName, curV).then(function (apiData) {
      if (!apiData || !TVMORE.active) return;
      var realName = apiData.displayName ? prettyCreatorName(apiData.displayName) : dispCreator;
      var apiVids = (apiData.videos || []).map(function (x) {
        return { type: "reel", id: "yt:" + x.v, v: x.v, t: x.t || "", a: realName, ts: x.ts || 0 };
      });
      var merged = [], seenM = {};
      apiVids.concat(items).forEach(function (x) { if (x && x.v && !seenM[x.v]) { seenM[x.v] = 1; merged.push(x); } });
      var chipEl = bar.querySelector(".jr-tvm-chip");
      if (chipEl) chipEl.textContent = "More from " + realName + (merged.length ? " · " + merged.length : "");
      if (merged.length > items.length) {
        var extraSim = sim.filter(function (x) { return !seenM[x.v]; });
        var curIdx = Math.max(0, PL.active || 0);
        if (curIdx === 0) render(merged.concat(extraSim), 0);
      }
    });
    bar.addEventListener("click", function (e) { if (e.target.closest("[data-tvm=back]")) closeTvMoreFeed(false); });
    var mainEl = document.getElementById("main");
    if (mainEl) mainEl.appendChild(bar);
    try { history.pushState({ jrtvmore: 1 }, ""); TVMORE.pushed = true; } catch (e) {}
  }

  /* Build 1231k: keep Reels/Series/Music/Watch player rock-solid on rotation & resize */
  function realignOnRotate() {
    if (PL.active >= 0 && feedEl && feedEl.clientHeight > 0) {
      feedEl.scrollTop = PL.active * feedEl.clientHeight;
      placeHostSoon();
      setTimeout(function () { if (PL.active >= 0 && feedEl.clientHeight > 0) { feedEl.scrollTop = PL.active * feedEl.clientHeight; placeHostSoon(); } }, 140);
      setTimeout(function () { if (PL.active >= 0 && feedEl.clientHeight > 0) { feedEl.scrollTop = PL.active * feedEl.clientHeight; placeHostSoon(); } }, 360);
    }
  }
  window.addEventListener("resize", realignOnRotate);
  window.addEventListener("orientationchange", function () { setTimeout(realignOnRotate, 80); });
  window.JRM = { version: VERSION,
    state: function () { var m = null, st = null; try { if (PL.ready) { m = PL.yt.isMuted(); st = PL.yt.getPlayerState(); } } catch (e) {} return { sound: PL.sound, ytMuted: m, ytState: st, ytVideo: PL.ready ? curVid() : null, iframes: document.querySelectorAll("iframe").length, loads: PL.loads, startMs: PL.startMs, profile: P && P.id, kids: !!(P && P.kids), lane: S && S.lane, tab: curTab, active: PL.active, on: PL.on, pip: PL.pip, fs: PL.fs, ctlHidden: ctl.classList.contains("hide"), reader: readerOpen(), series: PL.ctx && PL.ctx.sid, items: PL.items.map(function (v) { return v.type + ":" + (v.sid || v.id); }) }; },
    iframe: function () { return PL.ready && PL.yt.getIframe ? PL.yt.getIframe() : null; },
    taste: function () { return loadTaste(); },
    dataSaver: function () { return isDataSaver(); },
    dataSaverMode: function () { return dataSaverMode(); },
    dataSaverLabel: function () { return dataSaverLabel(); },
    detectLowData: function () { return detectLowData(); },
    setDataSaverMode: setDataSaverMode,
    setDataSaver: setDataSaver,
    goTo: function (i) { goTo(i); }, fsSwipe: function (d) { return fsSwipe(d); }, openAddChannel: function () { openAddChannel("test"); }, openReport: function () { openReport(PL.items[PL.active]); }, openMore: function () { openMore(PL.items[PL.active]); }, openCreator: function () { openCreator(PL.items[PL.active]); }, closeModal: function () { closeModal(); }, openSeries: function (id, part) { openSeries(id, part || 0, !!(P && P.kids)); }, shareUrl: function (i) { var v = PL.items[i == null ? PL.active : i]; return v ? shareUrl(v) : ""; }, shareText: function (i) { var v = PL.items[i == null ? PL.active : i]; return v ? shareText(v) : ""; }, openVolunteer: function (t) { openVolunteerModal(t || "video"); }, openGetInvolved: function (t) { openGetInvolved(t || "support"); }, giState: function () { return { cards: giEligibleCards(), feed: giFeedState() }; }, startWatchParty: function (i) { var v = PL.items[i == null ? PL.active : i]; if (v) startWatchParty(v); }, openWatchParty: function (id) { openWatchParty(id); }, openIntel: openIntelModal, ended: function () { onEnded(PL.active); } };
  /* ---------- TA-61 (?v=1218q): Screen Lock on every profile + one-time swipe hint ---------- */
  var SLK = { on: false, armedAt: 0, t: 0 };
  function slkPill() {
    var p = $("#slkPill");
    if (!p) { p = document.createElement("button"); p.id = "slkPill"; p.type = "button"; p.className = "slk-pill"; document.body.appendChild(p); p.addEventListener("click", slkPillTap); }
    return p;
  }
  function slkSet(on) {
    SLK.on = !!on; SLK.armedAt = 0; clearTimeout(SLK.t);
    document.body.classList.toggle("screen-lock", SLK.on);
    var klNow = SLK.on && !!(P && P.kids);
    document.body.classList.toggle("kids-lock", klNow);   /* TA-86 item 7 */
    try { if (klNow && !(history.state && history.state.jrkl)) history.pushState({ jrkl: 1 }, ""); } catch (e) {}   /* Back button stays in the app while Kids locked */
    var b = $("#lockBtn"); if (b) { b.setAttribute("aria-pressed", SLK.on ? "true" : "false"); b.classList.toggle("on", SLK.on); }
    var p = slkPill(); p.classList.remove("armed", "pulse");
    if (SLK.on) { p.textContent = "🔒 Locked · Tap twice to unlock"; p.classList.add("show"); }
    else p.classList.remove("show");
  }
  function slkPillTap() {
    if (!SLK.on) return;
    var now = Date.now();
    if (SLK.armedAt && now - SLK.armedAt <= 2500) { slkSet(false); toast("🔓 Unlocked", 1200); return; }
    SLK.armedAt = now;
    var p = slkPill(); p.textContent = "🔒 Tap again to unlock"; p.classList.add("armed", "pulse");
    clearTimeout(SLK.t);
    SLK.t = setTimeout(function () { if (!SLK.on) return; SLK.armedAt = 0; p.classList.remove("armed", "pulse"); p.textContent = "🔒 Locked · Tap twice to unlock"; }, 2500);
  }
  $("#lockBtn").addEventListener("click", function () { if (!SLK.on) { hintDismiss(); slkSet(true); } else slkPillTap(); });
  /* Lock guard: while locked, swallow swipes/scrolls/keys and chrome taps on the Reels feed; the YouTube player keeps its own controls. */
  (function () {
    var guard = function (e) {
      if (!SLK.on) return;
      if (e.target && e.target.closest && (e.target.closest("#slkPill") || e.target.closest("#lockBtn") || e.target.closest("#fsLockBtn"))) return;
      if (e.target && e.target.closest && e.target.closest(".vbox")) return;   /* let the video player itself work */
      if (document.body.classList.contains("kids-lock") && /^(touchstart|touchmove|touchend|wheel)$/.test(e.type) && e.target && e.target.closest && e.target.closest("#feed") && !(e.target.closest("a[href]"))) return;   /* TA-86 item 7: Kids lock keeps swipe between Reels */
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    };
    ["touchstart", "touchmove", "touchend", "wheel", "pointerdown", "click"].forEach(function (ev) { document.addEventListener(ev, guard, { capture: true, passive: false }); });
    document.addEventListener("keydown", function (e) { if (SLK.on && /^(ArrowDown|ArrowUp|ArrowLeft|ArrowRight|PageDown|PageUp| )$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); } }, true);
  })();

  var HINT = { t: 0 };
  function hintDismiss() { var h = $("#swipeHint"); if (h) h.classList.remove("show"); clearTimeout(HINT.t); try { localStorage.setItem("jr_swipe_hint_v1", "1"); } catch (e) {} }
  function hintMaybeShow() {
    var seen = "1"; try { seen = localStorage.getItem("jr_swipe_hint_v1") || ""; } catch (e) {}
    if (seen || !P || SLK.on || PL.fs) return;
    var h = $("#swipeHint");
    if (!h) { h = document.createElement("div"); h.id = "swipeHint"; h.className = "swipe-hint"; h.setAttribute("role", "status"); h.textContent = "↕ Swipe up/down for Reels · ↔ left/right for categories"; $("#main").appendChild(h); }
    h.classList.add("show");
    try { localStorage.setItem("jr_swipe_hint_v1", "1"); } catch (e) {}
    clearTimeout(HINT.t); HINT.t = setTimeout(hintDismiss, 1500);
  }
  feedEl.addEventListener("touchstart", function () { var h = $("#swipeHint"); if (h && h.classList.contains("show")) hintDismiss(); }, { passive: true, capture: true });
  $("#lanes").addEventListener("click", function () { var h = $("#swipeHint"); if (h && h.classList.contains("show")) hintDismiss(); }, true);

  /* ---------- TA-62 (?v=1218r): Loading pill + tappable "Tap to Play" / "Tap to Retry" while the active Reel connects ---------- */
  var LP = { t0: 0, iv: 0, state: "off", err: false, btn: false, lastT: 0, lastPos: -1 };
  function lpEl() {
    var el = $("#loadPill");
    if (!el) {
      el = document.createElement("button"); el.id = "loadPill"; el.type = "button"; el.className = "load-pill"; el.setAttribute("aria-live", "polite");
      mainEl.appendChild(el);
      el.addEventListener("click", function (e) { e.stopPropagation(); if (LP.btn) lpTap(); try { ajTapThrough(null); } catch (e4) {} });   /* Build 1224h: on iPhone the "Tap to Play" pill can sit on the Accept Jesus video after swiping back; playing still works, and the tap also starts the guide */
    }
    return el;
  }
  function lpPlace() {
    var el = lpEl(); if (!host || host.classList.contains("away")) return;
    var r = host.getBoundingClientRect(), m = mainEl.getBoundingClientRect();
    if (!r.height) return;
    el.style.left = (r.left - m.left + r.width / 2) + "px";
    var top = r.top - m.top + r.height * 0.72;
    /* TA-89: the wrapped verse makes the caption taller; keep the loading / Tap to Play / Tap to Retry pill above the caption so it never covers the title or verse */
    try { var slp = feedEl.children[PL.active], capP = slp && slp.querySelector ? slp.querySelector(".cap") : null;
      if (capP) { var kids = [].slice.call(capP.children).filter(function (k) { var kr = k.getBoundingClientRect(); return kr.height > 0 && kr.width > 0; });
        if (kids.length) { var ct = Math.min.apply(null, kids.map(function (k) { return k.getBoundingClientRect().top; })); var ph = el.offsetHeight || 40; var limit = ct - m.top - ph / 2 - 10; if (top > limit) top = Math.max(r.top - m.top + ph / 2 + 8, limit); } } } catch (e) {}
    el.style.top = top + "px";
    /* Build 1224d: never sit on the Tap for Sound pill (short landscape Series video on iPhone). If they overlap, move this pill beside it, or above it. */
    try { var sp = document.getElementById("tapSoundPill");
      if (sp && !sp.classList.contains("hidden") && el.__lbl !== "") { var sr = sp.getBoundingClientRect(), er = el.getBoundingClientRect();
        if (er.width && sr.width && er.left < sr.right + 6 && er.right > sr.left - 6 && er.top < sr.bottom + 6 && er.bottom > sr.top - 6) {
          var pw = er.width, ph2 = er.height, hl = r.left - m.left, hr = hl + r.width, cx = null;
          if (sr.right + 8 + pw <= hr - 4) cx = sr.right - m.left + 8 + pw / 2;
          else if (sr.left - 8 - pw >= hl + 4) cx = sr.left - m.left - 8 - pw / 2;
          if (cx !== null) { el.style.left = cx + "px"; el.style.top = (sr.top - m.top + sr.height / 2) + "px"; }
          else { el.style.top = Math.max(sr.top - m.top - ph2 / 2 - 6, ph2 / 2 + 2) + "px"; }
        } } } catch (e) {}
  }
  function lpRender() {
    var el = lpEl(), waited = Date.now() - LP.t0;
    var light = false; try { light = lightStart(); } catch (e) {}
    var label, btn = false;
    var lpItem = PL.cur || PL.items[PL.active];
    /* TA-89: trust the visible slide too (its honest-state note), so a swapped item object can never bring back Tap to Retry */
    var lpNote = null; try { var lpSl = feedEl.children[PL.active]; lpNote = lpSl && lpSl.querySelector ? lpSl.querySelector(".cap .shared-state") : null; } catch (e) {}
    if (lpNote && !(lpItem && (lpItem.notStarted || lpItem.unavailable || lpItem.missedStart))) lpItem = { notStarted: !/available/.test(lpNote.textContent), unavailable: /available/.test(lpNote.textContent) };
    var lpSharedNote = !!(lpNote && lpItem && (lpItem.notStarted || lpItem.unavailable || lpItem.missedStart));   /* TA-89: the caption note already says it; the center pill sat on top of that note on iPhone */
    if (lpSharedNote && !(PL.playing && !PL.paused)) label = "";
    else if (lpItem && lpItem.notStarted && !(PL.playing && !PL.paused)) label = "Live hasn't started yet";   /* TA-89: scheduled live, not a failure */
    else if (lpItem && lpItem.unavailable && !(PL.playing && !PL.paused)) label = "Video unavailable";
    else if (LP.state === "starting" && waited < 6000 && !LP.err) label = "Starting…";
    else if (LP.err || waited >= 6000) { label = "↻ Tap to Retry"; btn = true; }
    else if (waited >= 2500) { label = "▶ Tap to Play"; btn = true; }
    else label = '<i class="lp-spin" aria-hidden="true"></i>' + (light ? "Loading (Light Data)…" : "Loading video…");
    if (el.__lbl !== label) { el.innerHTML = label; el.__lbl = label; }
    LP.btn = btn;
    el.classList.toggle("btn", btn);
    el.classList.toggle("spin", !btn && LP.state !== "starting");
    el.setAttribute("aria-label", btn ? label.replace(/^[▶↻]\s*/, "") : "Loading video");
    lpPlace();
    if (label === "") el.classList.remove("show"); else el.classList.add("show");   /* TA-89 */
  }
  function lpStart() {
    LP.t0 = Date.now(); LP.err = false; LP.state = "loading"; LP.lastPos = -1;
    lpRender();
    clearInterval(LP.iv);
    LP.iv = setInterval(function () {
      if (LP.state === "off" || PL.on < 0 || !PL.cur) return lpHide();
      if (PL.playing && !PL.paused) { if (PL.cur && PL.cur.notStarted) { PL.cur.notStarted = false; sharedRepaint(PL.cur); } return lpHide(); }
      if (!PL.ctx && !PL.playing && !PL.userPaused && !(PL.cur && (PL.cur.sharedLink || PL.cur.notStarted || PL.cur.unavailable))) {
        var pst = -9; try { pst = PL.ready && PL.yt && PL.yt.getPlayerState ? PL.yt.getPlayerState() : -1; } catch (e3) {}
        var stalled = LP.err || (Date.now() - LP.t0 >= 4000 && pst !== 2 && pst !== 1);
        if (stalled && (!FAILSKIP.t || FAILSKIP.i !== PL.on)) scheduleFailSkip(PL.on, LP.err ? "err" : "timeout", LP.err ? 4000 : 0);
      }
      if (PL.paused && PL.userPaused && !LP.err && LP.state !== "starting") return lpHide();   /* TA-86 item 12: an auto-pause still gets "Tap to Play" */   /* user paused on purpose: the normal play button handles it */
      lpRender();
    }, 250);
  }
  function lpHide() {
    LP.state = "off"; LP.err = false; clearInterval(LP.iv); LP.iv = 0;
    var el = $("#loadPill"); if (el) { el.classList.remove("show", "btn"); }
  }
  function lpState(d) {
    if (d === 1) { lpHide(); setTimeout(cueNext, 600); setTimeout(cueSecond, 1400); setTimeout(warmNextPosters, 300); return; }
    if (LP.state === "off") return;
    if (d === 3) { /* buffering: keep showing */ }
  }
  function lpError() { LP.lastErr = true; if (PL.on < 0) return; LP.err = true; if (LP.state === "off") lpStart(); LP.err = true; lpRender(); }
  function lpTap() {
    if (PL.on < 0 || !PL.cur) return;
    var v = PL.cur, waited = Date.now() - LP.t0, retry = LP.err || waited >= 6000;
    LP.state = "starting"; LP.err = false; LP.t0 = Date.now() - (retry ? 0 : 2500); lpRender();
    PL.webUnlocked = true;
    try {
      if (!PL.yt) { createPlayer(); return; }
      if (!PL.ready) { recreatePlayer(); return; }
      /* Never restart a download that is still buffering on a slow link: reload only after an error, or if the player is still unstarted/cued. */
      var ps = -1; try { ps = PL.yt.getPlayerState(); } catch (er) {}
      if (LP.lastErr || (retry && (ps === -1 || ps === 5))) {
        var o = { videoId: v.v, startSeconds: v.start || 0 }; if (v.end) o.endSeconds = v.end; o.suggestedQuality = "small";
        PL.loadAt = Date.now(); PL.kick = 0; LP.lastErr = false; PL.yt.mute(); PL.yt.loadVideoById(o);
      }
      if (IS_IOS) {
        if (LS.get("jrm_sound", "on") !== "off") { setSound(true, true); PL.yt.unMute(); PL.yt.setVolume(100); }
        else PL.yt.mute();
        PL.yt.playVideo();
      } else {
        if (!PL.sound) PL.yt.mute();
        PL.yt.playVideo();
        if (PL.sound) setTimeout(function () { if (PL.playing && PL.sound) ytSound(PL.yt, true); }, 600);
      }
    } catch (e) {}
  }


  /* ---------- TA-66 (?v=1218u): 100% in-house 3-tier Community Pulse + Adult Shared Discovery Q&A ---------- */
  var CP = { tier: "", data: null, at: 0, busy: false };
  function cpTier() { return P && P.kids ? "kids" : isTeen() ? "teen" : "adult"; }
  function cpCid() {
    var c = LS.get("jr_pulse_cid", "");
    if (!/^[a-z0-9]{12,40}$/i.test(c)) { c = ""; var abc = "abcdefghijklmnopqrstuvwxyz0123456789"; for (var i = 0; i < 20; i++) c += abc.charAt(Math.floor(Math.random() * abc.length)); LS.set("jr_pulse_cid", c); }
    return c;
  }
  function cpPost(p, body) { return fetch(API + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return { ok: false }; }); }).catch(function () { return { ok: false, message: "Couldn't connect. Please try again." }; }); }
  /* Client-side mirror of the server moderation (the server always checks again) */
  function cpClientCheck(q) {
    q = String(q || "").trim();
    if (q.length < 3) return "Please type a short question (3–160 characters).";
    if (q.length > 160) return "Please keep your question under 160 characters.";
    if (/[a-z0-9._%+-]+\s*@\s*[a-z0-9-]+\s*\.\s*[a-z]{2,}/i.test(q)) return "Email addresses aren't allowed here.";
    if (/(https?:|www\s*\.|\b[a-z0-9-]{2,}\s*\.\s*(?:com|net|org|io|co|ly|me|tv|app|xyz|info|biz|ph)\b)/i.test(q)) return "Links aren't allowed here. Please ask without a link.";
    if (/(^|[\s(,;:!?])@[a-z0-9_.]{2,}/i.test(q)) return "@handles aren't allowed here.";
    if (/(?:\+?\d[\s().-]*){7,}/.test(q)) return "Phone numbers aren't allowed here.";
    if (typeof ATTACK_UI_RE !== "undefined" && ATTACK_UI_RE.test(q)) return "JesusTV.app keeps this space encouraging. Attack, callout, or drama questions aren't posted.";
    return "";
  }
  var CP_PROMPTS = ["Bible verse for anxiety", "Encouraging series for a hard week", "Worship songs for morning prayer", "Marriage encouragement"];
  function cpKindLabel(x) { return x.kind === "series" ? "Series" : x.kind === "music" ? "Music" : x.kind === "live" ? (x.replay ? "Sunday Service" : "Live") : (CP.tier === "kids" ? "Kids" : CP.tier === "teen" ? "Teen" : "Reel"); }
  function cpCardHTML(x, i, src) {
    return '<button class="cp-card" type="button" data-cp-src="' + src + '" data-cp-i="' + i + '" aria-label="Play ' + esc(x.t || "video") + '">' +
      '<span class="cp-th"><img alt="" loading="lazy" src="' + esc(x.thumb || thumbOf(x.v)) + '"><span class="cp-kind k-' + esc(x.kind || "reel") + '">' + esc(x.label || cpKindLabel(x)) + '</span></span>' +
      '<span class="cp-tx"><b>' + esc(x.t || "") + '</b><small>' + esc(x.a || "") + '</small></span></button>';
  }
  function cpPickHTML(p, qi, pi) {
    return '<button class="cp-pick" type="button" data-cp-q="' + qi + '" data-cp-p="' + pi + '"><img alt="" loading="lazy" src="' + esc(p.thumb || thumbOf(p.v)) + '"><span><b>' + esc(dispTitle(p.t || "")) + '</b><small>' + esc((p.kind === "series" ? "Series · " : p.kind === "music" ? "Music · " : "") + (p.a || "")) + '</small></span><i aria-hidden="true">▶</i></button>';
  }
  function cpQaHTML(it, qi) {
    var v = it.verse || {};
    return '<article class="cp-qa" data-cp-id="' + esc(it.id) + '"><div class="cp-qa-top"><span class="cp-q">“' + esc(it.q) + '”</span><button class="cp-report" type="button" data-cp-report="' + esc(it.id) + '" aria-label="Report and hide this question">⚑ Report &amp; hide</button></div>' +
      (v.ref ? '<button class="cp-verse" type="button" data-sr-ref="' + esc(v.ref) + '"><span class="cp-vt">“' + esc(v.text || "") + '”</span><span class="cp-vr">📖 ' + esc(v.ref) + ' · Read chapter ›</span></button>' : "") +
      ((it.picks || []).length ? '<div class="cp-picks">' + it.picks.map(function (p, pi) { return cpPickHTML(p, qi, pi); }).join("") + '</div>' : "") + '</article>';
  }
  function renderPulse() {
    var el = $("#pulseHome"); if (!el) return;
    var tier = cpTier(); CP.tier = tier;
    var title = tier === "kids" ? "Kids Discoveries" : tier === "teen" ? "Teen Discoveries" : "Community Pulse";
    var sub = tier === "kids" ? "Bible stories and songs kids are enjoying on JesusTV.app" : tier === "teen" ? "What teens are discovering across JesusTV.app" : "What people are discovering right now across JesusTV.app";
    var d = CP.data && CP.data.tier === tier ? CP.data : null;
    var html = '<div class="cp-head"><div><h2><span class="cp-dot" aria-hidden="true"></span>' + title + '</h2><p>' + sub + '</p></div><button class="cp-refresh" type="button" data-cp-refresh aria-label="Refresh">↻</button></div>';
    if (tier === "adult") {
      html += '<section class="cp-ask"><h3>Ask for encouragement</h3><p>Ask a short question and get a Scripture verse with JesusTV.app picks.</p>' +
        '<form id="cpForm" class="cp-form" autocomplete="off"><input id="cpInput" type="text" maxlength="160" placeholder="e.g. Bible verse for anxiety" aria-label="Your question" enterkeyhint="send"><button type="submit" id="cpSend">Ask</button></form>' +
        '<div class="cp-prompts">' + CP_PROMPTS.map(function (t) { return '<button type="button" data-cp-prompt="' + esc(t) + '">' + esc(t) + '</button>'; }).join("") + '</div>' +
        '<div id="cpMsg" class="cp-msg" role="status" aria-live="polite"></div></section>';
      var qa = d ? (d.qa || []).filter(function (x) { return !/^\s*["\u201c]?\s*test\s*["\u201d]?\s*[.!?]*\s*$/i.test(String((x && x.q) || "")); }) : [];   /* Build 1224c: hide the public "Test" post (data kept on the server) */
      html += '<h4 class="cp-sec">Shared Discoveries</h4>' + (qa.length ? qa.map(cpQaHTML).join("") : '<div class="cp-empty">' + (d ? "No questions yet. Be the first to ask 🙏" : "Loading…") + '</div>');
    }
    var disc = d ? (d.discoveries || []) : [];
    html += '<h4 class="cp-sec">' + (tier === "adult" ? "Live Discoveries" : "Discoveries") + '</h4>' +
      (disc.length ? '<div class="cp-grid">' + disc.map(function (x, i) { return cpCardHTML(x, i, "d"); }).join("") + '</div>' : '<div class="cp-empty">' + (d ? "Nothing to show yet." : "Loading discoveries…") + '</div>');
    el.innerHTML = html;
  }
  function loadPulse(force) {
    var tier = cpTier();
    if (!force && CP.data && CP.data.tier === tier && Date.now() - CP.at < 60000) return;
    if (CP.busy) return; CP.busy = true;
    getJSON("community?tier=" + tier + "&cid=" + encodeURIComponent(cpCid())).then(function (d) {
      CP.busy = false;
      if (d && d.ok) { CP.data = d; CP.at = Date.now(); }
      if (curTab === "pulse") renderPulse();
    });
  }
  function cpOpen(x) {
    if (!x) return;
    if (x.kind === "series" && x.sid) return openSeries(x.sid, 0, !!(P && P.kids));
    if (x.kind === "live" && !(P && P.kids) && !isTeen()) return openLiveFeed(x.v, { id: x.v, title: x.t, author: x.a, replay: !!x.replay });
    if (!/^[\w-]{11}$/.test(x.v || "")) return;
    var it = { type: "reel", id: (P && P.kids ? "kid:" : "pulse:") + x.v, v: x.v, t: x.t || "", a: x.a || "", start: 0, end: 0, tier: 1, music: x.kind === "music" };
    if (P && P.kids) it.kidCurated = true;
    if (isTeen()) it.teenCurated = true;
    it.lanes = lanesOf(it); openList([it], 0, "Pulse · " + (x.t || "JesusTV.app"), null);
  }
  (function () {
    var pb = $("#pulseBtn"); if (pb) pb.addEventListener("click", function () { if (curTab === "pulse") switchTab("reels"); else switchTab("pulse"); });
    var el = $("#pulseHome"); if (!el) return;
    el.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("[data-cp-refresh]")) { CP.at = 0; loadPulse(true); return; }
      var pr = t.closest("[data-cp-prompt]"); if (pr) { var inp = $("#cpInput"); if (inp) { inp.value = pr.dataset.cpPrompt; inp.focus(); } return; }
      var rp = t.closest("[data-cp-report]");
      if (rp) {
        var id = rp.dataset.cpReport;
        cpPost("community/report", { tier: "adult", id: id, cid: cpCid() }).then(function () {
          if (CP.data && CP.data.qa) CP.data.qa = CP.data.qa.filter(function (x) { return x.id !== id; });
          var card = el.querySelector('.cp-qa[data-cp-id="' + id + '"]'); if (card) card.remove();
          toast("Thanks — hidden for you", 1400);
        });
        return;
      }
      var vr = t.closest("[data-sr-ref]"); if (vr) { openReader(vr.dataset.srRef); return; }
      var pk = t.closest("[data-cp-p]");
      if (pk && CP.data) { var q = (CP.data.qa || [])[+pk.dataset.cpQ]; if (q) cpOpen((q.picks || [])[+pk.dataset.cpP]); return; }
      var cd = t.closest("[data-cp-src]");
      if (cd && CP.data) cpOpen((CP.data.discoveries || [])[+cd.dataset.cpI]);
    });
    el.addEventListener("submit", function (e) {
      if (!e.target || e.target.id !== "cpForm") return;
      e.preventDefault();
      if (cpTier() !== "adult") return;
      var inp = $("#cpInput"), msg = $("#cpMsg"), q = inp ? inp.value.trim() : "";
      var bad = cpClientCheck(q);
      if (bad) { if (msg) { msg.textContent = bad; msg.className = "cp-msg err"; } return; }
      var btn = $("#cpSend"); if (btn) btn.disabled = true;
      if (msg) { msg.textContent = "Finding Scripture and picks…"; msg.className = "cp-msg"; }
      cpPost("community/ask", { tier: "adult", q: q, cid: cpCid() }).then(function (r) {
        if (btn) btn.disabled = false;
        if (!r || !r.ok) { if (msg) { msg.textContent = (r && r.message) || "Couldn't post that question."; msg.className = "cp-msg err"; } return; }
        if (inp) inp.value = "";
        if (msg) { msg.textContent = ""; }
        if (CP.data && CP.data.tier === "adult") { CP.data.qa = [r.item].concat((CP.data.qa || []).filter(function (x) { return x.id !== r.item.id; })); }
        renderPulse();
      });
    });
  })();

  /* TA-62 (?v=1218t): if opened via a shared link (?v=, ?series=, ?party=), skip "Who's watching?" and open directly in the last-used adult (or default Dad) profile */
  var LAND = false; try { LAND = new URLSearchParams(location.search).get("land") === "1"; } catch (e) {}
  /* TA-86 item 11: visitors from jesusreels.com/ land straight in a playing Reel (last adult profile, or Dad); never auto-opens Kid Mode */
  if (DL && (DL.v || DL.sid || DL.party)) choose(defaultAdultProfile());
  else if (LAND) choose(defaultAdultProfile());
  else {
    /* Build 0101f: no startup "Who's watching?" picker for anyone; intro -> straight into content (defaulting to last-used or main profile). Profile switching lives in the Profile tab (and top-bar avatar). */
    var lastP = null; try { var lid = LS.get("jrm_last", ""); lastP = lid ? profiles.find(function (p) { return p.id === lid; }) : null; } catch (e) {}
    choose(lastP || defaultAdultProfile());
  }
  try { if (new URLSearchParams(location.search).get("intel") === "1") openIntelModal(); } catch (e) {}

  (function () {
    var sh = document.getElementById("reelBrowse"); if (!sh) return;
    sh.addEventListener("click", function (e) {
      if (e.target === sh || e.target.closest("[data-rbx]")) { closeReelBrowse(); return; }
      var c = e.target.closest("[data-rbv]"); if (c) playReelFromBrowse(c.dataset.rbv);
    });
  })();


  /* ---------- TA-73b (?v=1219b): reliable left/right touch swipe on Music, Live & Series hero carousels ----------
   * Pointer events cover touch, pen and mouse on Android Chrome & iOS Safari; touch-action: pan-y keeps vertical page scroll
   * native while horizontal drags reach us. A swipe never opens the slide (click is swallowed for 450 ms). */
  var HS = { el: null, id: -1, x: 0, y: 0, swiped: 0, moved: false };
  (function () {
    var heroOf = function (t) { return t && t.closest ? t.closest("#mtHero, #lvHero, #pvHero") : null; };
    var activeIdx = function (h) { var sl = h.querySelectorAll(".pv-slide"), k = 0; [].forEach.call(sl, function (x, i) { if (x.classList.contains("on")) k = i; }); return k; };
    document.addEventListener("pointerdown", function (e) {
      var h = heroOf(e.target); if (!h || (e.pointerType === "mouse" && e.button !== 0)) { HS.el = null; return; }
      HS.el = h; HS.id = e.pointerId; HS.x = e.clientX; HS.y = e.clientY; HS.moved = false;
    }, { passive: true, capture: true });
    document.addEventListener("pointermove", function (e) {
      if (!HS.el || e.pointerId !== HS.id) return;
      if (Math.abs(e.clientX - HS.x) > 10 && Math.abs(e.clientX - HS.x) > Math.abs(e.clientY - HS.y)) HS.moved = true;
    }, { passive: true, capture: true });
    var end = function (e) {
      var h = HS.el; if (!h || e.pointerId !== HS.id) return; HS.el = null;
      if (!h.isConnected) return;
      var dx = e.clientX - HS.x, dy = e.clientY - HS.y;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      HS.swiped = Date.now();
      var dir = dx < 0 ? 1 : -1, cur = activeIdx(h);
      if (h.id === "mtHero") { mtHeroShow(cur + dir); mtHeroAuto(); }
      else if (h.id === "lvHero") { lvHeroShow(cur + dir); lvHeroAuto(); }
      else { pvHeroShow(cur + dir); pvHeroAuto(); }
    };
    document.addEventListener("pointerup", end, { passive: true, capture: true });
    document.addEventListener("pointercancel", function (e) { if (e.pointerId === HS.id) HS.el = null; }, { passive: true, capture: true });
    document.addEventListener("dragstart", function (e) { if (heroOf(e.target)) e.preventDefault(); }, true);
  })();

  /* ---------- Build 1231e: TV takes over audio; Reels pause and stay put until TV closes ---------- */
  PL.tvHold = false;
  function tvSuspendReels() {
    if (PL.tvHold) return;
    var snap = { active: PL.active, on: PL.on, tab: curTab, t: 0, playing: false, sound: PL.sound, userPaused: !!PL.userPaused };
    try { if (PL.ready && PL.yt && PL.on >= 0) { snap.t = PL.yt.getCurrentTime() || 0; var ps = PL.yt.getPlayerState(); snap.playing = ps === 1 || ps === 3; } } catch (e) {}
    PL.tvSnap = snap;
    PL.tvHold = true;
    try { saveCurPos(true); } catch (e) {}
    try { hideUpNext(); } catch (e) {}
    try { clearTimeout(FAILSKIP.t); FAILSKIP.t = 0; } catch (e) {}
    PL.sndTok = (PL.sndTok || 0) + 1;
    try { if (PL.yt && PL.ready) PL.yt.pauseVideo(); } catch (e) {}
    try { if (CUE.yt && CUE.ready) { CUE.yt.mute(); CUE.yt.pauseVideo(); } } catch (e) {}
    /* Build 1231e: unmount the Reels iframes while TV is open (no hidden players left behind) */
    try { if (snap.t > 0 && PL.cur) savePos(PL.cur, snap.t, 0, true); } catch (e) {}
    try { if (PL.yt && PL.yt.destroy) PL.yt.destroy(); } catch (e) {}
    try { if (CUE.yt && CUE.yt.destroy) CUE.yt.destroy(); } catch (e) {}
    PL.yt = null; PL.ready = false; PL.iframe = null;
    CUE.yt = null; CUE.ready = false; CUE.v = ""; CUE.start = 0; CUE.building = false;
    try { if (CUE2.yt) { CUE2.yt.mute(); CUE2.yt.stopVideo(); if (CUE2.yt.destroy) CUE2.yt.destroy(); } } catch (e) {}   /* Build 1231i: second cued Reel must not stay alive under TV */
    CUE2.yt = null; CUE2.ready = false; CUE2.v = ""; CUE2.building = false;
    try { var h2 = document.getElementById("ytCue2Host"); if (h2) h2.querySelectorAll("iframe").forEach(function (f) { f.remove(); }); } catch (e) {}
    try { ["ytHost", "ytCueHost"].forEach(function (hid) { var h = document.getElementById(hid); if (!h) return; h.querySelectorAll("iframe").forEach(function (f) { f.remove(); }); h.classList.remove("on"); var sid = hid === "ytHost" ? "ytOne" : "ytCue"; if (!document.getElementById(sid)) { var d = document.createElement("div"); d.id = sid; h.appendChild(d); } }); } catch (e) {}
    PL.tvUnloaded = true;
  }
  function tvApplyResume(snap) {
    try {
      if (!PL.ready || !PL.yt || PL.tvHold) return;
      if (snap.t > 0) { var now = 0; try { now = PL.yt.getCurrentTime() || 0; } catch (e) {} if (Math.abs(now - snap.t) > 1.5) PL.yt.seekTo(snap.t, true); }
      if (PL.sound && !PL.userMuted) { PL.yt.unMute(); PL.yt.setVolume(100); } else PL.yt.mute();
      if (snap.playing && !snap.userPaused) { PL.userPaused = false; PL.yt.playVideo(); }
      setTimeout(function () { try { if (PL.tvHold || !PL.ready) return; if (PL.sound && !PL.userMuted) { PL.yt.unMute(); PL.yt.setVolume(100); } else PL.yt.mute(); } catch (e) {} syncSoundPill(); }, 500);
    } catch (e) {}
  }
  function tvResumeReels() {
    if (!PL.tvHold) return;
    PL.tvHold = false;
    var snap = PL.tvSnap; PL.tvSnap = null;
    if (!snap || snap.on < 0 || PL.on < 0 || !PL.cur) { PL.tvUnloaded = false; return; }
    if (document.hidden) { PL.tvResumePending = true; return; }
    if (!(curTab === "reels" || PL.pip)) { PL.tvUnloaded = false; return; }
    try {
      if (!PL.ready || !PL.yt) {
        if (PL.tvUnloaded) {
          PL.tvUnloaded = false;
          PL.tvResumeSnap = snap;
          recreatePlayer();
          var tries = 0;
          var waitReady = function () {
            if (PL.tvHold) return;
            if (PL.ready && PL.yt) { tvApplyResume(snap); return; }
            if (++tries < 60) setTimeout(waitReady, 150);
          };
          setTimeout(waitReady, 150);
        }
        return;
      }
      tvApplyResume(snap);
    } catch (e) {}
  }
  if (window.JRAudio && JRAudio.registerReels) JRAudio.registerReels({ suspend: tvSuspendReels, resume: tvResumeReels });

})();

/* TA-89: keep the Reels area below the (possibly wrapped) category chip row */
(function () { var lb = document.getElementById("lanesBar"); if (!lb) return;
  var set = function () { var h = lb.offsetHeight; if (h > 0) document.documentElement.style.setProperty("--lanes-h", h + "px"); };
  if (window.ResizeObserver) new ResizeObserver(set).observe(lb); window.addEventListener("resize", set); setInterval(set, 1000); set();
})();

/* jr_sw_rb_1231w */try{if("serviceWorker"in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.update().catch(function(){});});});}}catch(e){}
