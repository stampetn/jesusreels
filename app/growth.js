/* JesusReels TA-46 (?v=1218h, web-only): in-app self-marketing growth engine - zero ads, zero spam, user-chosen options.
 * 1) Share-to-Install slim banner (web browsers only; hidden in the Android APK, standalone PWA and Kid Mode; "Keep Watching" hides it 7 days)
 * 2) "📣 Share JesusReels" hub: 5 options (Friend · Church/Youth · Kid Mode for Parents · Today's Verse · QR Code) + one-tap
 *    Native Share / WhatsApp / SMS / X / Facebook / Copy. Opened from Profile or the Reel Share sheet. Every link is jesusreels.com.
 * 3) Happy-moment prompt after 5+ Reels or 2+ Amens/Helped (max once per 14 days). Everything here is hidden in Kid Mode.
 * Standalone: talks to the app only through the DOM and window.JRM, so jr-main.js stays untouched. */
(function () {
  "use strict";
  var APP_URL = "https://jesusreels.com/app/", GET_URL = "https://jesusreels.com/get";
  var DAY = 86400000;
  function $(s, r) { return (r || document).querySelector(s); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ua() { return navigator.userAgent || ""; }
  var IS_IOS = /iPad|iPhone|iPod/.test(ua()) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var IS_ANDROID = /Android/i.test(ua());
  function isNative() {
    try { if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) return true; } catch (e) {}
    if (window.JRNative || window.JRPlayReview || window.JRPlayBillingNative) return true;
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.protocol !== "http:") return true;
    if (location.protocol === "capacitor:" || location.protocol === "file:") return true;
    if (/;\s*wv\)/.test(ua())) return true;   /* Android WebView */
    return false;
  }
  function isStandalone() {
    try { if (navigator.standalone === true) return true; if (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches)) return true; } catch (e) {}
    return false;
  }
  function st() { try { return window.JRM && JRM.state ? JRM.state() : null; } catch (e) { return null; } }
  function kidsNow() {
    var s = st(); if (s && s.profile) return !!s.kids;
    try { var id = localStorage.getItem("jrm_last"); if (id && /kid/i.test(id)) return true; } catch (e) {}
    return false;
  }
  function inApp() { var m = $("#main"); return !!m && !m.classList.contains("hidden"); }
  function modalOpen() { var m = $("#modal"); return !!m && !m.classList.contains("hidden"); }
  var toastT = 0;
  function toast(msg, ms) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.add("hidden"); }, ms || 1800);
  }
  function copyText(txt, okMsg) {
    function fallback() {
      try { var ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove(); toast(ok ? okMsg : "Copy failed · long-press to copy", 2000); } catch (e) { toast("Copy failed · long-press to copy", 2000); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast(okMsg, 2000); }, fallback);
    else fallback();
  }

  /* ---------- QR (inline SVG, offline) ---------- */
  /* Minimal QR encoder: byte mode, ECC level M, versions 1-6 (single block) -> boolean matrix. */
  (function (root) {
    "use strict";
    var SPECM = { 1: [10, 16], 2: [16, 28], 3: [26, 44], 4: [18, 32], 5: [24, 43], 6: [16, 27] }; /* [ecPerBlock, dataCodewords total] ; v4-6 have 2 blocks */
    var BLOCKS = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2 };
    var ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };
    var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255]; })();
    function mul(a, b) { return (a && b) ? EXP[LOG[a] + LOG[b]] : 0; }
    function rsGen(n) { var g = [1]; for (var i = 0; i < n; i++) { var ng = new Array(g.length + 1).fill(0); for (var j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; } return g; }
    function rsEnc(data, n) {
      var g = rsGen(n), res = new Array(n).fill(0);
      for (var i = 0; i < data.length; i++) { var f = data[i] ^ res[0]; res.shift(); res.push(0); if (f) for (var j = 0; j < n; j++) res[j] ^= mul(g[j + 1], f); }
      return res;
    }
    function utf8(s) { var o = [], e = unescape(encodeURIComponent(s)); for (var i = 0; i < e.length; i++) o.push(e.charCodeAt(i)); return o; }
    function encode(text) {
      var bytes = utf8(text), ver = 0;
      for (var v = 1; v <= 6; v++) { if (4 + 8 + bytes.length * 8 <= SPECM[v][1] * 8) { ver = v; break; } }
      if (!ver) throw new Error("too long");
      var totalData = SPECM[ver][1], bits = [];
      function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
      put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
      var cap = totalData * 8;
      put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
      var data = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; data.push(b); }
      for (var p = 0; data.length < totalData; p++) data.push(p % 2 ? 0x11 : 0xec);
      var nb = BLOCKS[ver], ecLen = SPECM[ver][0], per = totalData / nb, dblocks = [], eblocks = [];
      for (var bI = 0; bI < nb; bI++) { var db = data.slice(bI * per, (bI + 1) * per); dblocks.push(db); eblocks.push(rsEnc(db, ecLen)); }
      var all = [];
      for (var c = 0; c < per; c++) for (var b2 = 0; b2 < nb; b2++) all.push(dblocks[b2][c]);
      for (var c2 = 0; c2 < ecLen; c2++) for (var b3 = 0; b3 < nb; b3++) all.push(eblocks[b3][c2]);
      var size = ver * 4 + 17, m = [], fn = [];
      for (var r = 0; r < size; r++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
      function setF(x, y, val) { if (x < 0 || y < 0 || x >= size || y >= size) return; m[y][x] = val; fn[y][x] = true; }
      function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)); setF(cx + dx, cy + dy, d !== 2 && d !== 4); } }
      finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
      for (var t = 8; t < size - 8; t++) { setF(t, 6, t % 2 === 0); setF(6, t, t % 2 === 0); }
      var al = ALIGN[ver];
      for (var a = 0; a < al.length; a++) for (var b4 = 0; b4 < al.length; b4++) {
        var ax = al[a], ay = al[b4];
        if ((ax === 6 && ay === 6) || (ax === 6 && ay === size - 7) || (ax === size - 7 && ay === 6)) continue;
        for (var dy2 = -2; dy2 <= 2; dy2++) for (var dx2 = -2; dx2 <= 2; dx2++) setF(ax + dx2, ay + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
      }
      /* reserve format areas */
      for (var f = 0; f <= 8; f++) { if (f !== 6) { setF(f, 8, false); setF(8, f, false); } }
      setF(8, 8, false);
      for (var f2 = 0; f2 < 8; f2++) { setF(size - 1 - f2, 8, false); setF(8, size - 1 - f2, false); }
      setF(8, size - 8, true); /* dark module */
      /* data placement */
      var bitIdx = 0, totalBits = all.length * 8;
      for (var right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (var vert = 0; vert < size; vert++) {
          for (var jj = 0; jj < 2; jj++) {
            var x = right - jj, upward = ((right + 1) & 2) === 0, y = upward ? size - 1 - vert : vert;
            if (!fn[y][x] && bitIdx < totalBits) { m[y][x] = ((all[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1; bitIdx++; }
          }
        }
      }
      function maskFn(k, x, y) {
        switch (k) { case 0: return (x + y) % 2 === 0; case 1: return y % 2 === 0; case 2: return x % 3 === 0; case 3: return (x + y) % 3 === 0;
          case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; case 5: return (x * y) % 2 + (x * y) % 3 === 0;
          case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0; default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0; }
      }
      function drawFormat(mm, mask) {
        var d = (0 << 3) | mask, rem = d; /* ECC M = 00 */
        for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
        var bitsF = ((d << 10) | rem) ^ 0x5412;
        function gb(i) { return ((bitsF >> i) & 1) === 1; }
        for (var i2 = 0; i2 <= 5; i2++) mm[i2][8] = gb(i2);
        mm[7][8] = gb(6); mm[8][8] = gb(7); mm[8][7] = gb(8);
        for (var i3 = 9; i3 < 15; i3++) mm[8][14 - i3] = gb(i3);
        for (var i4 = 0; i4 < 8; i4++) mm[8][size - 1 - i4] = gb(i4);
        for (var i5 = 8; i5 < 15; i5++) mm[size - 15 + i5][8] = gb(i5);
        mm[size - 8][8] = true;
      }
      function penalty(mm) {
        var p = 0, n = size;
        function line(get) {
          for (var i = 0; i < n; i++) { var run = 1; for (var j = 1; j < n; j++) { if (get(i, j) === get(i, j - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
        }
        line(function (i, j) { return mm[i][j]; }); line(function (i, j) { return mm[j][i]; });
        for (var y = 0; y < n - 1; y++) for (var x = 0; x < n - 1; x++) { var c = mm[y][x]; if (c === mm[y][x + 1] && c === mm[y + 1][x] && c === mm[y + 1][x + 1]) p += 3; }
        var pat1 = [true, false, true, true, true, false, true, false, false, false, false], pat2 = [false, false, false, false, true, false, true, true, true, false, true];
        function chk(get) {
          for (var i = 0; i < n; i++) for (var j = 0; j + 11 <= n; j++) {
            var ok1 = true, ok2 = true;
            for (var k = 0; k < 11; k++) { var val = get(i, j + k); if (val !== pat1[k]) ok1 = false; if (val !== pat2[k]) ok2 = false; }
            if (ok1) p += 40; if (ok2) p += 40;
          }
        }
        chk(function (i, j) { return mm[i][j]; }); chk(function (i, j) { return mm[j][i]; });
        var dark = 0; for (var yy = 0; yy < n; yy++) for (var xx = 0; xx < n; xx++) if (mm[yy][xx]) dark++;
        var tot = n * n, kk = Math.ceil(Math.abs(dark * 20 - tot * 10) / tot) - 1; p += kk * 10;
        return p;
      }
      var best = null, bestP = Infinity, bestMask = 0;
      for (var mk = 0; mk < 8; mk++) {
        var mm = m.map(function (row) { return row.slice(); });
        for (var y3 = 0; y3 < size; y3++) for (var x3 = 0; x3 < size; x3++) if (!fn[y3][x3] && maskFn(mk, x3, y3)) mm[y3][x3] = !mm[y3][x3];
        drawFormat(mm, mk);
        var pen = penalty(mm);
        if (pen < bestP) { bestP = pen; best = mm; bestMask = mk; }
      }
      return { size: size, m: best, version: ver, mask: bestMask };
    }
    function svg(text, px) {
      var q = encode(text), n = q.size, quiet = 3, dim = n + quiet * 2, d = "";
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.m[y][x]) d += "M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z";
      return '<svg xmlns="http://www.w3.org/2000/svg" class="gr-qr-svg" viewBox="0 0 ' + dim + " " + dim + '" width="' + (px || 180) + '" height="' + (px || 180) + '" shape-rendering="crispEdges" role="img" aria-label="QR code for ' + text.replace(/"/g, "") + '"><rect width="' + dim + '" height="' + dim + '" fill="#fff"/><path d="' + d + '" fill="#07080c"/></svg>';
    }
    root.JRQR = { encode: encode, svg: svg };
  })(typeof window !== "undefined" ? window : globalThis);
  

  /* ---------- 2) Share JesusReels hub ---------- */
  var OPTS = [
    { id: "friend", ico: "🤝", label: "Share with a Friend", sub: "A warm, simple invite" },
    { id: "church", ico: "⛪", label: "Share with Your Church / Youth Group", sub: "For pastors & youth leaders" },
    { id: "parents", ico: "👨‍👩‍👧", label: "Share Kid Mode with Parents", sub: "For Christian parents & homeschool families" },
    { id: "verse", ico: "📖", label: "Share Today's Verse", sub: "A Bible verse to brighten someone's day" },
    { id: "qr", ico: "🔳", label: "Show QR Code", sub: "Scan in person · church screens & youth nights" }
  ];
  var FALLBACK_VERSES = [
    ["John 3:16", "For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life."],
    ["Philippians 4:13", "I can do all things through Christ, who strengthens me."],
    ["Psalms 23:1", "Yahweh is my shepherd: I shall lack nothing."],
    ["Jeremiah 29:11", "For I know the thoughts that I think toward you,” says Yahweh, “thoughts of peace, and not of evil, to give you hope and a future."],
    ["Isaiah 41:10", "Don’t you be afraid, for I am with you. Don’t be dismayed, for I am your God. I will strengthen you. Yes, I will help you. Yes, I will uphold you with the right hand of my righteousness."],
    ["Romans 8:28", "We know that all things work together for good for those who love God, for those who are called according to his purpose."],
    ["Proverbs 3:5", "Trust in Yahweh with all your heart, and don’t lean on your own understanding."]
  ];
  function todayVerse() {
    var now = new Date(), day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
    var fb = FALLBACK_VERSES[day % FALLBACK_VERSES.length];
    try {
      if (window.JRVerses && JRVerses.verseFor) {
        var x = JRVerses.verseFor({ id: "jr-verse-of-day-" + day, t: "" });
        if (x && x.ref && x.text && x.text.length > 12) return { ref: x.ref, text: x.text.replace(/\s+/g, " ").trim() };
      }
    } catch (e) {}
    return { ref: fb[0], text: fb[1] };
  }
  function messageFor(id) {
    if (id === "church") return { text: "Pastors & youth leaders 👋 JesusTV.app is a 100% free, zero-ads Christian video app for your church and youth group: Live Sunday Church services, Bible Stories & Series, worship music, and a locked Kid Mode for children. Safe to share with your congregation:", url: GET_URL };
    if (id === "parents") return { text: "Christian parents 👨‍👩‍👧 JesusTV.app has a locked Kid Mode with kid-safe Bible stories, songs and cartoons only — 100% free, zero ads, no random videos. Great for family time and homeschool:", url: APP_URL };
    if (id === "verse") { var v = todayVerse(); return { text: "Today's verse 📖 “" + v.text + "” — " + v.ref + " (WEB)\nWatch faith-filled Reels, Bible Stories & worship on JesusTV.app — free & ad-free:", url: APP_URL }; }
    if (id === "qr") return { text: "Scan to get JesusTV.app ✝ Free, ad-free Christian Reels, Bible Stories, worship music & Live Sunday Church:", url: GET_URL };
    return { text: "Hey! I've been enjoying JesusTV.app ✝ — short Christian videos, Bible stories, worship music and live church, 100% free and ad-free. Come watch with me:", url: APP_URL };
  }
  function fullText(id) { var m = messageFor(id); return m.text + "\n" + m.url; }
  function hubHTML(sel) {
    var h = '<div class="gr-hub"><div class="gr-hub-head"><h3>📣 Share JesusTV.app</h3><button type="button" class="gr-x" data-gr="close" aria-label="Close">✕</button></div>' +
      '<p class="gr-lead">Spread the Word — pick the message that fits who you\'re sharing with.</p>' +
      '<div class="gr-opts" role="tablist" aria-label="Share options">' + OPTS.map(function (o) {
        return '<button type="button" class="gr-opt' + (o.id === sel ? " on" : "") + '" role="tab" aria-selected="' + (o.id === sel ? "true" : "false") + '" data-gr-opt="' + o.id + '"><i>' + o.ico + '</i><span><b>' + esc(o.label) + '</b><small>' + esc(o.sub) + '</small></span></button>';
      }).join("") + '</div><div class="gr-detail" id="grDetail">' + detailHTML(sel) + '</div></div>';
    return h;
  }
  function detailHTML(sel) {
    var m = messageFor(sel);
    var body = sel === "qr"
      ? '<div class="gr-qr" id="grQR">' + window.JRQR.svg(GET_URL, 150) + '</div><div class="gr-qr-url">' + esc(GET_URL) + '</div><p class="gr-qr-tip">Point a phone camera at the code to open JesusTV.app.</p>'
      : '<div class="gr-msg" id="grMsg">' + esc(m.text).replace(/\n/g, "<br>") + '<br><a class="gr-link" href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.url) + '</a></div>';
    var nat = !!navigator.share;
    return body + '<div class="gr-acts">' +
      (nat ? '<button type="button" class="gr-act gr-native" data-gr-share="native">↗ Share…</button>' : "") +
      '<button type="button" class="gr-act gr-wa" data-gr-share="whatsapp">WhatsApp</button>' +
      '<button type="button" class="gr-act" data-gr-share="sms">SMS</button>' +
      '<button type="button" class="gr-act" data-gr-share="x">𝕏</button>' +
      '<button type="button" class="gr-act" data-gr-share="facebook">Facebook</button>' +
      '<button type="button" class="gr-act gr-copy" data-gr-share="copy">⧉ Copy Message + Link</button>' +
      '</div>';
  }
  var hubSel = "friend", hubReturn = null;
  function openHub(sel, fromSheet) {
    if (kidsNow()) return;
    hubSel = sel || hubSel || "friend";
    hubReturn = fromSheet || null;
    var modal = $("#modal"), card = $("#modalCard"); if (!modal || !card) return;
    modal.classList.add("gr-modal");
    card.innerHTML = hubHTML(hubSel);
    modal.classList.remove("hidden");
    card.onclick = onHubClick;
  }
  function closeHub() {
    var modal = $("#modal"); if (!modal) return;
    modal.classList.add("hidden"); modal.classList.remove("gr-modal"); $("#modalCard").innerHTML = ""; $("#modalCard").onclick = null;
  }
  function onHubClick(e) {
    var o = e.target.closest("[data-gr-opt]");
    if (o) { hubSel = o.dataset.grOpt; var card = $("#modalCard"); card.querySelectorAll(".gr-opt").forEach(function (b) { var on = b === o; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); }); $("#grDetail").innerHTML = detailHTML(hubSel); return; }
    if (e.target.closest('[data-gr="close"]')) return closeHub();
    var s = e.target.closest("[data-gr-share]"); if (!s) return;
    doShare(s.dataset.grShare, hubSel);
  }
  function doShare(kind, sel) {
    var m = messageFor(sel), txt = fullText(sel), u;
    if (/youtu/i.test(txt)) return;   /* never share a YouTube URL */
    if (kind === "native") { navigator.share({ title: "JesusTV.app", text: m.text, url: m.url }).catch(function () {}); return; }
    if (kind === "copy") return copyText(txt, sel === "qr" ? "Message + JesusTV.app link copied ✝" : "Message + JesusTV.app link copied ✝");
    if (kind === "whatsapp") u = "https://wa.me/?text=" + encodeURIComponent(txt);
    else if (kind === "sms") u = (IS_IOS ? "sms:&body=" : "sms:?body=") + encodeURIComponent(txt);
    else if (kind === "x") u = "https://x.com/intent/post?text=" + encodeURIComponent(m.text) + "&url=" + encodeURIComponent(m.url);
    else if (kind === "facebook") u = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(m.url) + "&quote=" + encodeURIComponent(m.text);
    if (!u) return;
    if (kind === "sms") location.href = u; else window.open(u, "_blank", "noopener");
  }
  /* close cleanup: if the modal is closed by backdrop tap, drop our class */
  document.addEventListener("click", function (e) { if (e.target && e.target.id === "modal") $("#modal").classList.remove("gr-modal"); }, true);

  /* ---------- Reel Share sheet (adds "📣 Share JesusReels" next to sharing this video) ---------- */
  var pendingVideoShare = null;
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest('.rb[data-a="share"], [data-a="share"]');
    if (!b || kidsNow() || !inApp()) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var s = st(), idx = s ? s.active : null, vurl = "", vtxt = "";
    try { vurl = JRM.shareUrl(idx) || APP_URL; vtxt = JRM.shareText(idx) || ""; } catch (er) { vurl = APP_URL; }
    if (!/^https:\/\/jesusreels\.com\//.test(vurl)) vurl = APP_URL;
    if (/youtu/i.test(vtxt)) vtxt = "Watch on JesusTV.app ✝\n" + vurl;
    pendingVideoShare = { url: vurl, text: vtxt || ("Watch on JesusTV.app ✝\n" + vurl) };
    var modal = $("#modal"), card = $("#modalCard");
    modal.classList.add("gr-modal");
    card.innerHTML = '<div class="gr-hub gr-sheet"><div class="gr-hub-head"><h3>↗ Share</h3><button type="button" class="gr-x" data-gs="close" aria-label="Close">✕</button></div>' +
      '<button type="button" class="gr-sheet-row" data-gs="video"><i>↗</i><span><b>Share this video</b><small>' + esc(vurl) + '</small></span></button>' +
      '<button type="button" class="gr-sheet-row" data-gs="copy"><i>⧉</i><span><b>Copy video link</b><small>JesusTV.app link + verse</small></span></button>' +
      '<button type="button" class="gr-sheet-row" data-gs="party"><i>🎉</i><span><b>Watch Together</b><small>Start a private room &amp; invite friends</small></span></button>' +
      '<button type="button" class="gr-sheet-row gr-sheet-gold" data-gs="hub"><i>📣</i><span><b>Share JesusTV.app · Spread the Word</b><small>Invite a friend, your church, or parents · QR code</small></span></button></div>';
    modal.classList.remove("hidden");
    card.onclick = function (ev) {
      var a = ev.target.closest("[data-gs]"); if (!a) return;
      var k = a.dataset.gs, p = pendingVideoShare;
      if (k === "close") return closeHub();
      if (k === "hub") return openHub("friend");
      if (k === "party") { closeHub(); try { if (JRM.startWatchParty) JRM.startWatchParty(idx); } catch (er) {} return; }
      if (k === "copy") { copyText(p.text, "Verse + JesusTV.app link copied ✝"); return closeHub(); }
      if (k === "video") {
        closeHub();
        if (navigator.share) navigator.share({ title: "JesusTV.app", text: p.text, url: p.url }).catch(function () {});
        else copyText(p.text, "Verse + JesusTV.app link copied ✝");
      }
    };
  }, true);

  /* ---------- Profile card ---------- */
  function syncProfileCard() {
    var pv = $("#profileView"); if (!pv) return;
    var card = pv.querySelector(".gr-pcard");
    if (kidsNow() || !pv.querySelector(".pcard")) { if (card) card.remove(); return; }
    if (card) return;
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "gr-pcard"; btn.setAttribute("data-gr-open", "hub");
    btn.innerHTML = '<i>📣</i><span><b>Share JesusTV.app · Invite Friends &amp; Church</b><small>Spread the Word · 5 easy ways · QR code</small></span><em>›</em>';
    var anchor = pv.querySelector(".pcard");
    anchor.parentNode.insertBefore(btn, anchor.nextSibling);
  }
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-gr-open]")) { e.preventDefault(); openHub("friend"); } });

  /* ---------- 1) Share-to-Install banner ---------- */
  var deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredPrompt = e; var b = $("#grBanner"); if (b) updateInstallBtn(b); });
  window.addEventListener("appinstalled", function () { hideBanner(); lsSet("jrg_install_until", Date.now() + 365 * DAY); });
  function bannerAllowed() {
    if (isNative() || isStandalone()) return false;
    if (kidsNow() || !inApp()) return false;
    var until = Number(lsGet("jrg_install_until") || 0) || 0;
    if (until && Date.now() < until) return false;
    if (location.search.indexOf("intel=1") >= 0) return false;
    return true;
  }
  function installKind() { return IS_ANDROID ? "android" : "home"; }
  function updateInstallBtn(b) {
    var btn = b.querySelector(".gr-b-get"); if (!btn) return;
    if (installKind() === "android") { btn.textContent = "Get Android App"; btn.dataset.grB = "get"; }
    else { btn.textContent = deferredPrompt ? "Install App" : "Add to Home Screen"; btn.dataset.grB = "home"; }
  }
  function showBanner() { hideBanner(); /* TA-47 (?v=1218l): never float install banner over video controls; install option lives cleanly in Profile */ }
  function hideBanner() { var b = $("#grBanner"); if (b) b.remove(); document.body.classList.remove("gr-banner-on"); var s = $("#grA2HS"); if (s) s.remove(); }
  function showA2HS() {
    var old = $("#grA2HS"); if (old) old.remove();
    var s = document.createElement("div"); s.id = "grA2HS"; s.className = "gr-a2hs"; s.setAttribute("role", "dialog"); s.setAttribute("aria-label", "Add JesusTV.app to your Home Screen");
    var steps = IS_IOS
      ? '<li>Tap the <b>Share</b> button (square with an arrow) in Safari\'s toolbar.</li><li>Scroll and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b> — JesusTV.app appears like an app. ✝</li>'
      : '<li>Open your browser\'s menu <b>⋮</b> (top right).</li><li>Click <b>Install JesusTV.app</b> or <b>Save and share → Create shortcut</b>.</li><li>JesusTV.app opens like an app. ✝</li>';
    s.innerHTML = '<div class="gr-a2hs-card"><div class="gr-hub-head"><h3>📲 Add to Home Screen</h3><button type="button" class="gr-x" data-gr-b="a2hs-close" aria-label="Close">✕</button></div><ol>' + steps + '</ol><button type="button" class="gr-b-keep gr-a2hs-ok" data-gr-b="a2hs-close">Got it</button></div>';
    document.body.appendChild(s);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gr-b]"); if (!t) return;
    var k = t.dataset.grB;
    if (k === "keep") { lsSet("jrg_install_until", Date.now() + 7 * DAY); hideBanner(); return; }
    if (k === "get") { window.open(GET_URL, "_blank", "noopener"); return; }
    if (k === "home") {
      if (deferredPrompt) { var p = deferredPrompt; deferredPrompt = null; try { p.prompt(); p.userChoice.then(function (c) { if (c && c.outcome === "accepted") { hideBanner(); lsSet("jrg_install_until", Date.now() + 365 * DAY); } else updateInstallBtn($("#grBanner") || document.createElement("div")); }); } catch (er) { showA2HS(); } return; }
      showA2HS(); return;
    }
    if (k === "a2hs-close") { var s = $("#grA2HS"); if (s) s.remove(); }
  });

  /* ---------- 3) Happy-moment prompt ---------- */
  var reelsSeen = {}, happyShown = false;
  function happyAllowed() {
    if (happyShown || kidsNow() || !inApp() || modalOpen()) return false;
    if ($("#reader") && !$("#reader").classList.contains("hidden")) return false;
    if (document.body.classList.contains("fs-mode") || document.body.classList.contains("pip-mode")) return false;
    var until = Number(lsGet("jrg_happy_until") || 0) || 0;
    return !(until && Date.now() < until);
  }
  var amenHelped = 0;
  function maybeHappy() {
    if (!happyAllowed()) return;
    if (Object.keys(reelsSeen).length >= 5 || amenHelped >= 2) showHappy();
  }
  function showHappy() {
    happyShown = true;
    lsSet("jrg_happy_until", Date.now() + 14 * DAY);
    var c = document.createElement("div"); c.id = "grHappy"; c.className = "gr-happy"; c.setAttribute("role", "status");
    var canReview = !!(window.JRPlayReview && typeof JRPlayReview.requestReview === "function");
    c.innerHTML = '<div class="gr-happy-txt">⭐ Rate JesusTV.app on Google Play, or share it with a friend 🙏</div><div class="gr-happy-acts">' +
      '<button type="button" data-gr-h="rate">⭐ Rate JesusTV.app</button>' +
      '<button type="button" data-gr-h="share">📣 Share with a Friend</button>' +
      '<button type="button" class="gr-h-later" data-gr-h="later">Not Now</button></div>';
    c.dataset.review = canReview ? "1" : "";
    ($("#main") || document.body).appendChild(c);
    setTimeout(function () { if (c.parentNode && !c.dataset.acted) c.remove(); }, 20000);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gr-h]");
    if (t) {
      var c = $("#grHappy"), k = t.dataset.grH; if (c) { c.dataset.acted = "1"; c.remove(); }
      if (k === "rate") {
        /* Play 1.0.19: manual Rate always opens the Google Play listing (In-App Review silently shows nothing on testing tracks). */
        if (window.JRPlayReview && typeof JRPlayReview.openPlayStoreListing === "function") { try { JRPlayReview.openPlayStoreListing(); } catch (er) { window.open("https://play.google.com/store/apps/details?id=com.vumda.jr", "_blank", "noopener"); } }
        else { try { window.open("https://play.google.com/store/apps/details?id=com.vumda.jr", "_blank", "noopener"); } catch (er) {} }
      } else if (k === "share") { if (!kidsNow()) openHub("friend"); }
      return;
    }
    var a = e.target.closest && e.target.closest('[data-a="amen"], [data-a="helped"]');
    if (a && !kidsNow()) {
      if (a.dataset.a === "amen") amenHelped++;
      else if (!a.classList.contains("on")) amenHelped++;
      setTimeout(maybeHappy, 1200);
    }
  }, false);


  /* ---------- TA-86 item 11 add-on: small "Add to Home Screen and get notified" prompt after the first Reel starts ----------
   * Never blocks playback, never in Kid Mode, never in the Android app. Notifications: web push needs VAPID keys on the server
   * (GET /watch/api/push/key). Until that exists, the prompt only offers the Home Screen / install step and never asks for notifications. */
  var PUSH = { key: null, checked: false };
  function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function b64ToU8(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var raw = atob(s), a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
  function pushKeyCheck(cb) {
    if (PUSH.checked) return cb(PUSH.key);
    var base = ""; try { base = (/\.workers\.dev$|^(www\.)?jesusreels\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")); } catch (e) {}
    fetch(base + "/watch/api/push/key", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { PUSH.key = j && j.ok && j.key ? j.key : null; PUSH.checked = true; cb(PUSH.key); }).catch(function () { PUSH.checked = true; cb(null); });
  }
  function askNotify() {
    if (!pushSupported() || kidsNow()) return Promise.resolve("unsupported");
    if (IS_IOS && !isStandalone()) return Promise.resolve("needs-home-screen");
    return new Promise(function (res) { pushKeyCheck(res); }).then(function () {
      if (!PUSH.key) return "not-configured";
      return Notification.requestPermission().then(function (perm) {
        if (perm !== "granted") return perm;
        return (navigator.serviceWorker.getRegistration().then(function (r) { return r || navigator.serviceWorker.register("sw-live.js"); })).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(PUSH.key) });
        }).then(function (sub) {
          return fetch("/watch/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON(), standalone: isStandalone(), kids: kidsNow(), tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })() }) }).then(function () { return "granted"; });
        });
      });
    }).catch(function () { return "error"; });
  }
  var hsShown = false;
  function sharedLinkOpen() { try { var q = new URLSearchParams(location.search), v = q.get("v"); return !!((v && !/^\d{3,5}[a-z]?$/i.test(v)) || q.get("series") || /\/v\/[\w:.-]{4,60}/.test(location.pathname)); } catch (e) { return false; } }
  function hsAllowed() {
    if (hsShown || isNative() || kidsNow() || !inApp()) return false;
    if (location.search.indexOf("intel=1") >= 0) return false;
    if (sharedLinkOpen()) return false;   /* TA-89: never cover a shared ?v= link with the Home Screen prompt */
    var until = Number(lsGet("jrg_hs_until") || 0) || 0;
    if (until && Date.now() < until) return false;
    if (isStandalone() && (!pushSupported() || (window.Notification && Notification.permission !== "default"))) return false;
    if (isStandalone()) return false;   /* Build 1224c: notifications are not configured yet, so never promise them */
    return true;
  }
  function firstReelPlaying() {
    var s = st(); if (!s || !inApp() || s.tab !== "reels") return false;
    var sl = document.querySelector("#feed .slide.playing, #feed .slide .playing");
    if (sl) return true;
    var h = $("#ytHost"); if (h && h.classList.contains("on")) return true;
    /* iPhone: autoplay can be blocked or still loading (Tap to Play). Once the first Reel is shown on screen, count it after a short wait. */
    var sl0 = document.querySelector("#feed .slide");
    if (!sl0) { hsShownAt = 0; return false; }
    if (!hsShownAt) { hsShownAt = Date.now(); return false; }
    return Date.now() - hsShownAt > 4000;
  }
  var hsShownAt = 0;
  function hsRemove() { var c = $("#grHome"); if (c) c.remove(); }
  function hsShow() {
    if (!hsAllowed() || !firstReelPlaying()) return;
    hsShown = true;
    var c = document.createElement("div"); c.id = "grHome"; c.className = "gr-home"; c.setAttribute("role", "status");
    var label = isStandalone() ? "🔔 Get gentle notifications" : "📲 Add to Home Screen";   /* Build 1224c: no notification promise until notifications actually work */
    c.innerHTML = '<button type="button" class="gr-home-main" data-gr-hs="go">' + label + '</button><button type="button" class="gr-home-x" data-gr-hs="later" aria-label="Not now">✕</button>';
    ($("#main") || document.body).appendChild(c);
    try { var lb = $("#lanesBar"), top = 0; if (lb) { var lr = lb.getBoundingClientRect(); if (lr.bottom > 0) top = lr.bottom; }
      var lane = $("#seriesLane"); if (lane && !lane.classList.contains("hidden")) { var sr = lane.getBoundingClientRect(); if (sr.bottom > top) top = sr.bottom; }   /* series mode: sit below the episode strip */
      if (top) c.style.top = Math.round(top + 10) + "px"; } catch (e) {}
    setTimeout(function () { if (c.parentNode && !c.dataset.acted) { c.remove(); lsSet("jrg_hs_until", Date.now() + 3 * DAY); } }, 12000);
  }
  function hsSteps(extra) {
    var old = $("#grA2HS"); if (old) old.remove();
    showA2HS();
    if (extra) { var s = $("#grA2HS ol"); if (s) { var li = document.createElement("li"); li.innerHTML = extra; s.appendChild(li); } }
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gr-hs]"); if (!t) return;
    var c = $("#grHome"); if (c) c.dataset.acted = "1";
    var k = t.dataset.grHs;
    if (k === "later") { hsRemove(); lsSet("jrg_hs_until", Date.now() + 14 * DAY); return; }
    hsRemove(); lsSet("jrg_hs_until", Date.now() + 30 * DAY);
    if (isStandalone()) { askNotify().then(function (r) { if (r === "granted") toast("🔔 Notifications on"); else if (r === "not-configured") toast("Notifications are coming soon 🙏"); }); return; }
    if (IS_ANDROID && deferredPrompt) {
      var p = deferredPrompt; deferredPrompt = null;
      try { p.prompt(); p.userChoice.then(function (ch) { if (ch && ch.outcome === "accepted") { lsSet("jrg_install_until", Date.now() + 365 * DAY); askNotify(); } }); } catch (er) { hsSteps(""); }
      return;
    }
    if (IS_ANDROID) {   /* no install prompt available (e.g. in-app browser): show steps + APK link, stay on the Reel */
      hsSteps(""); var card = $("#grA2HS .gr-a2hs-card");
      if (card) { var a = document.createElement("a"); a.href = GET_URL; a.target = "_blank"; a.rel = "noopener"; a.className = "gr-b-keep gr-a2hs-ok"; a.style.display = "inline-block"; a.style.marginLeft = "6px"; a.textContent = "\u2b07 Get Android App"; card.appendChild(a); }
      return;
    }
    if (IS_IOS) { hsSteps("Open JesusTV.app from the new Home Screen icon."); return; }
    hsSteps("");
  });
  /* iPhone: when opened from the Home Screen icon, offer the one notification ask (only if push is configured) */
  function hsStandaloneAsk() {
    if (!IS_IOS || !isStandalone() || kidsNow() || !pushSupported() || Notification.permission !== "default") return;
    if (lsGet("jrg_ios_push_asked")) return;
    pushKeyCheck(function (key) { if (!key || !hsAllowed()) return; hsShown = false; hsShow(); });
  }
  setInterval(function () { try { if (!hsShown && firstReelPlaying()) { if (IS_IOS && isStandalone()) hsStandaloneAsk(); else hsShow(); } if (kidsNow()) hsRemove(); var st0 = st(); if ($("#grHome") && st0 && st0.tab !== "reels") hsRemove(); } catch (e) {} }, 1500);   /* hide off the Reels tab (it covered the Search box) */
  /* ---------- Build 1224c: gentle daily moment - today's verse + one moving pick, once per day, docked under the top bar (never over the video, verse or title) ----------
     Build 1231b: auto-dismiss after 5 s (gold countdown bar + grab handle), swipe the card up to close, closes the moment the Reels feed is swiped,
     X stays (44px), timer pauses while the card is touched, at most once per day per device, never stacked with other cards,
     Today's pick from proven ministry / testimony / worship episodes (never podcast or celebrity clips), clean titles with a 2-line clamp. */
  function dmDay() { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); }
  var dmTried = false, DM_MS = 5000;
  var DM_SKIP_SERIES = /^(uv-joe-rogan|uv-kid-rock|uv-mainstream)$/i;   /* podcast / celebrity interview series */
  var DM_SKIP_TEXT = /\b(joe rogan|jre|kid rock|podcast|interview|celebrity|celebrities|actors?|rockers?|athletes)\b/i;
  var DM_GOOD_TEXT = /\b(testimon\w*|ministry|ministries|worship|sermon|preach\w*|pastor|prayer|pray\w*|deliver\w*|jesus|god|christ|gospel|bible|biblical|saved|hope|faith|grace|healing|freedom)\b/i;
  function dmCleanTitle(t) {
    t = String(t == null ? "" : t);
    t = t.replace(/(^|\s)#[^\s#|]*[^\s#|\d][^\s#|]*/g, "$1");                 /* hashtags incl. #shorts; "(JRE #2106)" keeps its number */
    t = t.replace(/\s*\|\s*/g, " | ").replace(/\s{2,}/g, " ").trim();
    /* drop an unbalanced "(" or "[" (and what follows it), or an unmatched closer */
    var open = [], cut = -1;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (ch === "(" || ch === "[") open.push(i);
      else if (ch === ")" || ch === "]") { if (open.length) open.pop(); else { t = t.slice(0, i) + t.slice(i + 1); i--; } }
    }
    if (open.length) { cut = open[0]; t = t.slice(0, cut); }
    t = t.replace(/[\s|\-\u2013\u2014,:;]+$/, "").replace(/^[\s|\-\u2013\u2014,:;]+/, "").replace(/\s{2,}/g, " ").trim();
    return t;
  }
  function dmScore(sx, e, i, helped) {
    var n = 0;
    try { n += (helped["cs:" + sx.id + ":" + i] | 0) + (helped[e.v] | 0); } catch (er) {}
    return n;
  }
  function dmPick(cb) {
    var getJSON = function (u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    Promise.all([getJSON("community-series.json"), getJSON(API_BASE() + "helped")]).then(function (rs) {
      var d = rs[0], helped = (rs[1] && rs[1].counts) || {};
      var list = (d && d.series) || [];
      var pool = [];
      list.forEach(function (sx) {
        if (!sx || !Array.isArray(sx.episodes) || sx.audience === "kids") return;
        if (window.JRIsKidsContent && JRIsKidsContent({ a: sx.channel, t: sx.title })) return;   /* Build 1231f: no kids picks for adults */
        if (DM_SKIP_SERIES.test(String(sx.id || ""))) return;
        if (DM_SKIP_TEXT.test(String(sx.title || "") + " " + String(sx.channel || ""))) return;
        sx.episodes.forEach(function (e, i) {
          if (!e || !e.v || !e.verse || !e.verse.ref) return;
          var t = dmCleanTitle(e.t || sx.title);
          if (!t || DM_SKIP_TEXT.test(t + " " + String(e.a || ""))) return;
          if (window.JRIsKidsContent && JRIsKidsContent({ a: e.a || sx.channel, t: t, v: e.v })) return;
          var good = DM_GOOD_TEXT.test(t + " " + String(sx.title || "") + " " + String(sx.shelf || "")) ? 1 : 0;
          pool.push({ sid: sx.id, part: i + 1, t: t, a: e.a || sx.channel || "", score: dmScore(sx, e, i, helped), good: good });
        });
      });
      if (!pool.length) return cb(null);
      var best = Math.max.apply(null, pool.map(function (p) { return p.score; }));
      var top = pool.filter(function (p) { return p.score === best && (best > 0 || p.good); });
      if (!top.length) top = pool;
      var day = dmDay(), h = 2166136261; for (var k = 0; k < day.length; k++) { h ^= day.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
      cb(top[h % top.length]);
    }).catch(function () { cb(null); });
  }
  function API_BASE() { try { return (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/"; } catch (e) { return "/watch/api/"; } }
  function escH(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); }
  function dmOtherCard() { return !!($("#grHome") || $("#grHappy") || $("#grBanner")); }
  /* timer that can pause while the card is touched */
  var dmT = { left: DM_MS, started: 0, id: 0, paused: false };
  function dmArm() { clearTimeout(dmT.id); dmT.started = Date.now(); dmT.id = setTimeout(function () { dmClose(true); }, dmT.left); }
  function dmPause() { var c = $("#jrDaily"); if (!c || dmT.paused || c.dataset.closing) return; dmT.paused = true; clearTimeout(dmT.id); dmT.left = Math.max(0, dmT.left - (Date.now() - dmT.started)); c.classList.add("jr-daily-hold"); }
  function dmResume() { var c = $("#jrDaily"); if (!c || !dmT.paused || c.dataset.closing) return; dmT.paused = false; c.classList.remove("jr-daily-hold"); dmArm(); }
  function dmClose(animate) {
    var c = $("#jrDaily"); if (!c || c.dataset.closing) return;
    c.dataset.closing = "1"; clearTimeout(dmT.id);
    var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (animate && !reduce) { c.classList.add("jr-daily-out"); setTimeout(function () { if (c.parentNode) c.remove(); }, 280); }
    else c.remove();
  }
  function dmFeedTop() { var fd = $("#feed"); return fd ? fd.scrollTop : 0; }
  function dmShow() {
    if (dmTried || kidsNow() || !inApp()) return;
    var s0 = st(); if (!s0 || s0.tab !== "reels" || s0.series) return;
    if (sharedLinkOpen()) { return; }
    if (lsGet("jrg_daily_" + dmDay())) { dmTried = true; return; }
    if (dmOtherCard()) return;   /* never stacked with the Home Screen banner or Rate card: try again on the next tick */
    if (!firstReelPlaying()) return;
    dmTried = true;
    dmPick(function (pick) {
      if (kidsNow() || $("#jrDaily")) return;
      if (dmOtherCard()) { dmTried = false; return; }
      var s2 = st(); if (!s2 || s2.tab !== "reels" || s2.series) { dmTried = false; return; }
      var v = todayVerse();
      var c = document.createElement("div"); c.id = "jrDaily"; c.className = "jr-daily"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", "Today on JesusTV.app");
      c.innerHTML = '<span class="jr-daily-handle" aria-hidden="true"></span>' +
        '<div class="jr-daily-h"><b>\u2600\uFE0F Today on JesusTV.app</b><button type="button" class="jr-daily-x" data-dm="close" aria-label="Close">\u2715</button></div>' +
        '<div class="jr-daily-v">\u201C' + escH(v.text) + '\u201D <span>' + escH(v.ref) + '</span></div>' +
        (pick ? '<button type="button" class="jr-daily-pick" data-dm="pick"><span class="jr-daily-pick-t">\u25B6 Today\u2019s pick: ' + escH(pick.t) + '</span>' + (pick.a && String(pick.t).toLowerCase().indexOf(String(pick.a).toLowerCase()) < 0 ? ' <small>\u00B7 ' + escH(pick.a) + '</small>' : '') + '</button>' : '');
      c.insertAdjacentHTML("beforeend", '<span class="jr-daily-bar" aria-hidden="true"><i></i></span>');
      c._pick = pick;
      ($("#main") || document.body).appendChild(c);
      lsSet("jrg_daily_" + dmDay(), "1");
      dmT.left = DM_MS; dmT.paused = false; dmArm();
      c._feedTop = dmFeedTop(); c._shownAt = Date.now();
      setTimeout(function () { if (c.parentNode && !c._userMoved) c._feedTop = dmFeedTop(); }, 900);   /* dock resize re-snaps the feed: re-baseline once settled */
      dmBindSwipe(c);
    });
  }
  function dmBindSwipe(c) {
    var y0 = 0, x0 = 0, active = false, pid = null, dy = 0;
    c.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      active = true; pid = e.pointerId; y0 = e.clientY; x0 = e.clientX; dy = 0; c._dragged = false;
      dmPause();
    });
    c.addEventListener("pointermove", function (e) {
      if (!active || e.pointerId !== pid) return;
      dy = e.clientY - y0; var dx = e.clientX - x0;
      if (dy < -6 && Math.abs(dy) > Math.abs(dx)) {
        c._dragged = true; c.classList.add("jr-daily-drag");
        c.style.transform = "translateY(" + Math.max(dy, -160) + "px)";
        try { if (!c.hasPointerCapture(pid)) c.setPointerCapture(pid); } catch (er) {}
      }
    });
    function end(e) {
      if (!active || (e && e.pointerId !== pid)) return;
      active = false;
      c.classList.remove("jr-daily-drag"); c.style.transform = "";
      var up = -dy;
      if (c._dragged && up >= 40) { dmClose(true); return; }
      dmResume();
    }
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("lostpointercapture", function (e) { if (active) end(e); });
  }
  /* a tap that ended a drag must not open Today's pick */
  document.addEventListener("click", function (e) {
    var c = $("#jrDaily"); if (c && c._dragged && e.target.closest && e.target.closest("#jrDaily")) { c._dragged = false; e.stopPropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-dm]"); if (!b) return;
    var c = $("#jrDaily"); if (!c) return;
    if (b.dataset.dm === "pick" && c._pick && window.JRM && JRM.openSeries) { var pk = c._pick; dmClose(false); try { JRM.openSeries(pk.sid, pk.part - 1); } catch (er) {} return; }
    dmClose(true);
  });
  /* the card steps aside the moment the Reels feed is swiped (next or previous Reel) */
  function dmFeedMoved() {
    var c = $("#jrDaily"); if (!c || c.dataset.closing) return;
    if (Math.abs(dmFeedTop() - (c._feedTop || 0)) > 24) { c._userMoved = true; dmClose(true); }
  }
  var dmGestureAt = 0;
  ["touchstart", "touchmove", "wheel", "pointerdown", "keydown"].forEach(function (ev) { document.addEventListener(ev, function (e) { if (e.target && e.target.closest && e.target.closest("#feed") && !e.target.closest("#jrDaily")) dmGestureAt = Date.now(); }, { passive: true, capture: true }); });
  document.addEventListener("scroll", function (e) { var fd = $("#feed"); if (fd && e.target === fd && Date.now() - dmGestureAt < 1500) dmFeedMoved(); }, true);   /* only user swipes, never the dock's own re-snap */
  document.addEventListener("wheel", function (e) { if (e.target.closest && e.target.closest("#feed") && Math.abs(e.deltaY) > 4) { var c = $("#jrDaily"); if (c) dmClose(true); } }, { passive: true, capture: true });
  var dmTouchY = null;
  document.addEventListener("touchstart", function (e) { dmTouchY = (e.target.closest && e.target.closest("#feed") && !e.target.closest("#jrDaily")) ? e.touches[0].clientY : null; }, { passive: true, capture: true });
  document.addEventListener("touchmove", function (e) { if (dmTouchY != null && Math.abs(e.touches[0].clientY - dmTouchY) > 30) { var c = $("#jrDaily"); if (c) { c._userMoved = true; dmClose(true); } dmTouchY = null; } }, { passive: true, capture: true });
  setInterval(function () { try { dmShow(); var c = $("#jrDaily"), s1 = st(); var fd = $("#feed"); if (c && (kidsNow() || (s1 && s1.tab !== "reels") || (s1 && s1.series) || (fd && fd.clientHeight && Math.abs(fd.scrollTop - (c._feedTop || 0)) > fd.clientHeight * 0.5))) dmClose(false); } catch (e) {} }, 1800);

  /* ---------- Build 1224c: dock strip - daily moment / Home Screen banner / Rate card sit between the topic pills and the Reels ---------- */
  var dockLast = "";
  function dockSync() {
    var main = $("#main"); if (!main) return;
    var dock = $("#jrDock");
    if (!dock) { dock = document.createElement("div"); dock.id = "jrDock"; main.appendChild(dock); }
    var d = $("#jrDaily"), h = $("#grHome"), hp = $("#grHappy");
    if (d && h) h.style.display = "none"; else if (h && h.style.display === "none") h.style.display = "";
    if (d && hp) hp.style.display = "none"; else if (hp && hp.style.display === "none") hp.style.display = "";   /* Build 1231b: never stacked with the Rate card */   /* one prompt at a time: daily moment first */
    [d, h, hp].forEach(function (el) { if (el && el.parentNode !== dock) dock.appendChild(el); });
    var on = !!(dock.children.length) && document.body.classList.contains("on-reels");
    var lb = $("#lanesBar"); var lh = lb && lb.offsetParent !== null ? lb.offsetHeight : 0;
    if (lh > 0) document.body.style.setProperty("--lanes-h", lh + "px"); else document.body.style.removeProperty("--lanes-h");   /* Build 1224c: Series/Live hide the topic pills; keep the last real height so the Tap for Sound pill stays below the Series title */
    var feed0 = $("#feed"); var hBefore = feed0 ? feed0.clientHeight : 0;
    document.body.classList.toggle("jr-docked", on);
    var dh = on ? dock.offsetHeight : 0;
    document.body.style.setProperty("--jr-dock", dh + "px");
    var sig = on + ":" + dh + ":" + lh;
    if (sig !== dockLast) {
      dockLast = sig;
      var feed = $("#feed");
      if (feed && feed.clientHeight) { var idx = Math.round(feed.scrollTop / (hBefore || feed.clientHeight)); requestAnimationFrame(function () { feed.scrollTop = idx * feed.clientHeight; feed._jrH = feed.clientHeight; try { window.dispatchEvent(new Event("resize")); } catch (e) {} }); }
    }
  }
  setInterval(function () { try { dockSync(); } catch (e) {} }, 300);

  /* ---------- watchers ---------- */
  function tick() {
    syncProfileCard();
    if (kidsNow()) { hideBanner(); var h = $("#grHappy"); if (h) h.remove(); var md = $("#modal"); if (md && md.classList.contains("gr-modal")) closeHub(); }
    else showBanner();
    var s = st();
    if (s && s.tab === "reels" && !s.series && s.ytVideo && inApp() && !kidsNow()) { reelsSeen[s.ytVideo] = 1; maybeHappy(); }
  }
  function start() {
    var pv = $("#profileView");
    if (pv && window.MutationObserver) new MutationObserver(function () { syncProfileCard(); }).observe(pv, { childList: true });
    var main = $("#main");
    if (main && window.MutationObserver) new MutationObserver(function () { setTimeout(tick, 50); }).observe(main, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#tabs button, #pkGrid .pk-card, #avatarPill")) setTimeout(tick, 120); }, true);
    setInterval(tick, 2500);
    tick();
  }
  window.JRGrowth = { openHub: openHub, showBanner: showBanner, qr: function (t) { return window.JRQR.svg(t || GET_URL, 150); }, message: fullText, state: function () { return { native: isNative(), standalone: isStandalone(), kids: kidsNow(), banner: !!$("#grBanner"), reels: Object.keys(reelsSeen).length, amenHelped: amenHelped }; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
