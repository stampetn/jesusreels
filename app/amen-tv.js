/* Build 1231k: TV actions + shared JRFollows + custom TV Amen animation (never over YouTube iframe) + TV More -> creator Reels feed. */
(function () {
  "use strict";
  var API = "/watch/api/";
  var amens = null, lastFetch = 0, mine = {}, tapSeq = 0;

  /* Shared local Follows store used across TV, Reels, Series, and Profile */
  function normName(a) { return String(a || "").trim(); }
  function followsList() {
    try {
      var raw = JSON.parse(localStorage.getItem("jr_follows") || "[]");
      if (!Array.isArray(raw)) return [];
      var out = [], seen = {};
      raw.forEach(function (x) {
        var s = normName(x), k = s.toLowerCase();
        if (s && !seen[k]) { seen[k] = 1; out.push(s); }
      });
      return out;
    } catch (e) { return []; }
  }
  function saveFollows(list) {
    try { localStorage.setItem("jr_follows", JSON.stringify(list)); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("jr-follows-change", { detail: { list: list } })); } catch (e) {}
  }
  function hasFollow(a) {
    var k = normName(a).toLowerCase(); if (!k) return false;
    return followsList().some(function (x) { return x.toLowerCase() === k; });
  }
  function toggleFollow(a) {
    var s = normName(a), k = s.toLowerCase(); if (!k) return false;
    var f = followsList();
    var idx = f.findIndex(function (x) { return x.toLowerCase() === k; });
    var on;
    if (idx >= 0) { f.splice(idx, 1); on = false; }
    else { f.unshift(s); on = true; }
    saveFollows(f);
    return on;
  }
  window.JRFollows = { list: followsList, has: hasFollow, toggle: toggleFollow };

  function fmt(n) { n = n | 0; return n >= 10000 ? Math.round(n / 1000) + "K" : n >= 1000 ? (Math.round(n / 100) / 10) + "K" : String(n); }
  function did() { var d = ""; try { d = localStorage.getItem("jrm_did") || ""; } catch (e) {} if (!/^[a-f0-9]{32}$/.test(d)) { d = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); try { localStorage.setItem("jrm_did", d); } catch (e) {} } return d; }
  function keys(v) { return [v, "yt:" + v, "yt_" + v, "seed_" + v]; }
  function count(v) { if (!v) return 0; var n = 0; if (amens) keys(v).forEach(function (k) { n += amens[k] | 0; }); return Math.max(n, mine[v] | 0); }
  function curVid() {
    try {
      if (window.JRTV && typeof window.JRTV.currentVid === "function") {
        var jv = window.JRTV.currentVid();
        if (jv && /^[\w-]{11}$/.test(jv)) return jv;
      }
    } catch (_) {}
    var f = document.querySelector("#jrTv iframe");
    if (!f) return "";
    var m = /\/embed\/([\w-]{11})/.exec(f.src || "");
    return m ? m[1] : "";
  }
  function meta() {
    var it = null;
    try { if (window.JRTV && typeof window.JRTV.currentItem === "function") it = window.JRTV.currentItem(); } catch (_) {}
    var v = curVid();
    var t = (it && it.t) || (document.getElementById("tvNow") ? document.getElementById("tvNow").textContent : "") || "";
    var a = (it && it.a) || (document.getElementById("tvAuthor") ? document.getElementById("tvAuthor").textContent : "") || "";
    return { v: v, t: t.trim(), a: a.trim() };
  }
  function toast(msg) { try { var el = document.getElementById("tvToast"); if (!el) { el = document.createElement("div"); el.id = "tvToast"; document.body.appendChild(el); } el.textContent = msg; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("show"); }, 2200); } catch (e) {} }
  function fetchTotals(force) {
    var now = Date.now(); if (!force && now - lastFetch < 10000) return; lastFetch = now;
    fetch(API + "votes", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.amens) { amens = d.amens; paint(); } }).catch(function () {});
  }
  window.JRTVAmenRefresh = function () { fetchTotals(true); };

  /* Build 0101l: TV Amen burst matches the big, joyful Reels burst (size, spread, particles, streak, +1 Amen)
     across the lower screen (action bar + guide), strictly clipped BELOW the YouTube player iframe (never over it). */
  var _tvBurstTs = 0, _tvBurstStreak = 0;
  function getTvAmenStage() {
    var tv = document.getElementById("jrTv");
    if (!tv) return null;
    var safeTop = 0;
    tv.querySelectorAll("iframe, .tv-screen, .tv-mini, .tv-g-vid").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.bottom > safeTop) safeTop = Math.ceil(r.bottom);
    });
    var tr = tv.getBoundingClientRect();
    var stage = document.getElementById("tvAmenStage");
    if (!stage) {
      stage = document.createElement("div");
      stage.id = "tvAmenStage";
      stage.className = "tv-amen-stage";
      stage.setAttribute("aria-hidden", "true");
      document.body.appendChild(stage);
    }
    var left = Math.max(0, Math.floor(tr.left));
    var width = tr.width > 0 ? Math.ceil(tr.width) : window.innerWidth;
    var top = Math.max(safeTop, Math.ceil(tr.top));
    stage.style.left = left + "px";
    stage.style.width = width + "px";
    stage.style.top = top + "px";
    stage.style.bottom = "0px";
    return { stage: stage, top: top, left: left, width: width, height: Math.max(80, window.innerHeight - top) };
  }

  function spawnTvAmenFx(btn) {
    if (document.body.classList.contains("fs-mode") || document.fullscreenElement || document.webkitFullscreenElement) return;
    if (!btn) return;
    var reduce = false;
    try { reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}

    /* Soft gold glow on the button & strip */
    btn.classList.remove("tv-amen-glow"); void btn.offsetWidth; btn.classList.add("tv-amen-glow");
    var setF = document.querySelector("#jrTv .tv-set-f");
    if (setF) { setF.classList.remove("tv-amen-strip-glow"); void setF.offsetWidth; setF.classList.add("tv-amen-strip-glow"); }

    var box = getTvAmenStage();
    if (!box) return;
    var stage = box.stage;
    var br = btn.getBoundingClientRect();

    /* Cap live nodes for smooth 60fps on cheap Android phones */
    while (stage.childElementCount > 24 && stage.firstElementChild) stage.firstElementChild.remove();

    /* Crisp "+1 Amen" badge rising from the tapped button (strictly inside stage below iframe) */
    var plus = document.createElement("span");
    plus.className = "tv-amen-plus-fl" + (reduce ? " reduce" : "");
    var px = Math.max(52, Math.min(box.width - 52, (br.left - box.left) + br.width * 0.5 + (((tapSeq % 3) - 1) * 14)));
    var py = Math.max(28, Math.min(box.height - 28, (br.top - box.top) + br.height * 0.5));
    plus.style.left = px.toFixed(0) + "px";
    plus.style.top = py.toFixed(0) + "px";
    plus.textContent = "+1 Amen";
    stage.appendChild(plus);
    setTimeout(function () { try { plus.remove(); } catch (e) {} }, reduce ? 600 : 1050);

    tapSeq++;
    if (reduce) return;

    /* Same big, springy Reels burst: streak 3..7 emojis spreading wide across the lower screen */
    var now = Date.now();
    if (now - _tvBurstTs < 900) _tvBurstStreak = Math.min(5, _tvBurstStreak + 1);
    else _tvBurstStreak = 1;
    _tvBurstTs = now;

    var n = Math.min(7, 3 + (_tvBurstStreak >= 3 ? 3 : 0));
    var palette = ["🙏", "✨", "💛", "🕊️"];
    var baseTop = Math.min(box.height - 40, Math.max(py + 36, Math.round(box.height * 0.48)));
    for (var k = 0; k < n; k++) {
      var sp = document.createElement("span");
      sp.className = "tv-amen-em";
      sp.textContent = k === 0 ? "🙏" : palette[(Math.random() * palette.length) | 0];
      sp.style.left = (12 + Math.random() * 76).toFixed(1) + "%";
      sp.style.top = Math.min(box.height - 26, Math.max(48, baseTop + (Math.random() * 140 - 40))).toFixed(0) + "px";
      sp.style.setProperty("--dx1", (-24 + Math.random() * 48).toFixed(0) + "px");
      sp.style.setProperty("--dx2", (-52 + Math.random() * 104).toFixed(0) + "px");
      sp.style.animationDelay = (k * 55) + "ms";
      stage.appendChild(sp);
      setTimeout(sp.remove.bind(sp), 1450 + k * 60);
    }
  }

  function amen(b) {
    var v = curVid(); if (!v) return;
    mine[v] = count(v) + 1; paint();
    b.classList.add("on");
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    spawnTvAmenFx(b); try { if (window.JRSpawnAmenFloats) window.JRSpawnAmenFloats(b); } catch (eF) {}
    try { window.dispatchEvent(new CustomEvent("jr-amen-bump", { detail: { n: 1 } })); } catch (eB) {}
    fetch(API + "boost", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ did: did(), id: v, n: 1, k: "amen" }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (r && r.ok && typeof r.taps === "number") { if (!amens) amens = {}; amens[v] = Math.max(amens[v] | 0, r.taps); mine[v] = Math.max(mine[v] | 0, r.taps); paint(); }
      try { if (window.JRRefreshCounters) setTimeout(window.JRRefreshCounters, 400); } catch (eC) {}
    }).catch(function () {});
  }
  function share() {
    var ch = window.JRTV && JRTV.currentChan ? JRTV.currentChan() : null;
    if (ch && (ch.grp === "tl" || /^(60|64|65|66)$/.test(String(ch.n)))) {
      var chUrl = location.origin + "/app/?tv=1&ch=" + encodeURIComponent(String(ch.n));
      var chNm = (ch.name || "🇵🇭 Filipino") + " · JesusTV.app";
      if (navigator.share) return navigator.share({ title: chNm, url: chUrl }).catch(function () {});
      if (navigator.clipboard) return navigator.clipboard.writeText(chUrl).then(function () { toast((ch.name || "Channel") + " link copied"); });
    }
    var v = curVid(); if (!v) return;
    if (window.JRActions && JRActions.share) return JRActions.share(v);
    var url = location.origin + "/app/?v=" + encodeURIComponent(v);
    if (navigator.share) navigator.share({ title: "JesusTV.app", url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("JesusTV.app link copied"); });
  }
  function follow() {
    var a = meta().a; if (!a) return;
    var on = toggleFollow(a);
    toast(on ? "Following " + a : "Unfollowed " + a);
    paint();
  }
  function closeMoreMenu() { var m = document.getElementById("tvMoreMenu"); if (m) m.remove(); }
  function openCreatorMore() {
    var m = meta(); var v = curVid();
    if (!m.a) return;
    if (window.JRActions && JRActions.tvMore) return JRActions.tvMore(m.a, v);
    if (window.JRActions && JRActions.creator) JRActions.creator(m.a, v);
  }
  function more() {
    var existing = document.getElementById("tvMoreMenu");
    if (existing) { existing.remove(); return; }
    var m = meta(); var v = curVid(); if (!v) return;
    var fl = m.a && hasFollow(m.a);
    var sv = window.JRActions && JRActions.saved ? JRActions.saved(v) : false;
    var menu = document.createElement("div");
    menu.id = "tvMoreMenu";
    menu.className = "tv-more-menu";
    menu.setAttribute("role", "menu");
    if (m.a) {
      menu.appendChild(btn("tv-mm-item" + (fl ? " on" : ""), (fl ? "✓ Following " : "＋ Follow ") + m.a.slice(0, 26), "Follow", function () { follow(); closeMoreMenu(); }));
    }
    menu.appendChild(btn("tv-mm-item" + (sv ? " on" : ""), sv ? "🔖 Saved to My List" : "🔖 Save to My List", "Save", function () { saveB(); closeMoreMenu(); }));
    if (m.a) {
      menu.appendChild(btn("tv-mm-item", "▦ More from " + m.a.slice(0, 24), "More from creator", function () { closeMoreMenu(); openCreatorMore(); }));
    }
    var host = document.querySelector("#jrTv .tv-acts-watch");
    if (host) { host.style.position = "relative"; host.appendChild(menu); }
    setTimeout(function () { document.addEventListener("click", closeMoreMenu, { once: true }); }, 0);
  }
  function saveB() { var m = meta(); var v = curVid(); if (!v || !window.JRActions) return; var on = JRActions.toggleSave(v, m.t, m.a); toast(on ? "Saved to My List" : "Removed from My List"); paint(); }
  function btn(cls, html, label, fn) {
    var b = document.createElement("button"); b.type = "button"; b.className = "tv-act " + cls; b.setAttribute("aria-label", label); b.innerHTML = html;
    b.addEventListener("click", function (e) { e.stopPropagation(); try { fn(b); } catch (x) {} });
    return b;
  }
  function row(where) {
    var r = document.createElement("div"); r.className = "tv-acts tv-acts-" + where; r.setAttribute("role", "toolbar"); r.setAttribute("aria-label", "Video actions");
    r.appendChild(btn("tv-act-amen", '<i aria-hidden="true">🙏</i><span class="tv-act-l">Amen</span> <b class="tv-amen-n"></b>', "Amen", amen));
    r.appendChild(btn("tv-act-share", '<i aria-hidden="true">↗</i><span class="tv-act-l">Share</span>', "Share", share));
    if (where === "watch") {
      r.appendChild(btn("tv-act-more", '<i aria-hidden="true">⋯</i><span class="tv-act-l tv-act-more-l">More</span>', "More options (Follow, Save, Creator)", more));
    }
    return r;
  }
  function place() {
    var tv = document.getElementById("jrTv"); if (!tv) return;
    var set = tv.querySelector(".tv-set");
    if (set && !tv.querySelector(".tv-acts-watch")) { var rw = row("watch"); set.parentNode.insertBefore(rw, set.nextSibling); }
    var bar = document.getElementById("tvGpvBar");
    var info = document.getElementById("tvGpvInfo");
    if (bar && !bar.querySelector(".tv-acts-guide")) { var snd = document.getElementById("tvSndChip"); if (snd && snd.parentNode === bar) bar.insertBefore(row("guide"), snd); else bar.appendChild(row("guide")); }
    else if (!bar && info && info.parentNode && !info.parentNode.querySelector(".tv-acts-guide")) info.parentNode.insertBefore(row("guide"), info.nextSibling);
  }
  function paint() {
    var v = curVid(), m = meta(), n = count(v);
    var fl = m.a && hasFollow(m.a);
    var sv = v && window.JRActions && JRActions.saved ? JRActions.saved(v) : false;
    document.querySelectorAll(".tv-acts").forEach(function (r) {
      r.hidden = !v;
      var ab = r.querySelector(".tv-act-amen");
      var al = ab ? ab.querySelector(".tv-act-l") : null;
      var an = r.querySelector(".tv-amen-n");
      if (al) al.textContent = n ? "Amen · " + fmt(n) : "Amen";
      if (an) an.textContent = "";
      if (ab) ab.classList.toggle("on", (mine[v] | 0) > 0);
      var fb = r.querySelector(".tv-act-follow"); if (fb) { fb.classList.toggle("on", !!fl); fb.querySelector(".tv-act-l").textContent = fl ? "Following" : "Follow"; fb.hidden = !m.a; }
      var mb = r.querySelector(".tv-act-more"); if (mb) { mb.hidden = false; var l = mb.querySelector(".tv-act-more-l"); l.textContent = "More"; mb.setAttribute("aria-label", m.a ? "More from " + m.a : "More from this creator"); }
      var sb = r.querySelector(".tv-act-save"); if (sb) { sb.classList.toggle("on", !!sv); sb.querySelector(".tv-act-l").textContent = sv ? "Saved" : "Save"; }
    });
  }
  function tick() { try { place(); paint(); fetchTotals(false); } catch (e) { } }
  window.addEventListener("jr-follows-change", paint);
  setInterval(tick, 1500);
  setInterval(function () { if (!document.hidden) fetchTotals(true); }, 45000);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tick); else tick();

  try { document.addEventListener("jr-tv-item", function () { if (typeof sync === "function") sync(); else if (typeof refresh === "function") refresh(); }); } catch (_) {}
})();
