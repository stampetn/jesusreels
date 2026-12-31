/* Build 1231i: TV actions. Amen (community count), Share (JesusReels ?v= link), Follow, More from creator, Save. Watch screen row + compact Guide card actions. */
(function () {
  "use strict";
  var API = "/watch/api/";
  var amens = null, lastFetch = 0, mine = {};
  function fmt(n) { n = n | 0; return n >= 10000 ? Math.round(n / 1000) + "K" : n >= 1000 ? (Math.round(n / 100) / 10) + "K" : String(n); }
  function did() { var d = ""; try { d = localStorage.getItem("jrm_did") || ""; } catch (e) {} if (!/^[a-f0-9]{32}$/.test(d)) { d = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); try { localStorage.setItem("jrm_did", d); } catch (e) {} } return d; }
  function keys(v) { return [v, "yt:" + v, "yt_" + v, "seed_" + v]; }
  function count(v) { if (!v) return 0; var n = 0; if (amens) keys(v).forEach(function (k) { n += amens[k] | 0; }); return Math.max(n, mine[v] | 0); }
  function curVid() {
    var f = document.querySelector("#jrTv .tv-screen iframe"); if (!f) return "";
    var m = /\/embed\/([A-Za-z0-9_-]{11})/.exec(f.src || ""); return m ? m[1] : "";
  }
  function meta() {
    var now = document.getElementById("tvNow"); var t = now ? (now.textContent || "").trim() : "";
    var parts = t.split(" · "); var author = parts.length > 1 ? parts[parts.length - 1].trim() : "";
    if (!author) { var info = document.getElementById("tvGpvInfo"); var ms = info ? info.querySelectorAll(".tv-gpv-m") : []; if (ms.length > 1) { var p2 = (ms[ms.length - 1].textContent || "").split(" · "); author = p2[p2.length - 1].trim(); } }
    return { t: parts[0] || t, a: author };
  }
  function follows() { try { return JSON.parse(localStorage.getItem("jr_follows") || "[]") || []; } catch (e) { return []; } }
  function toast(msg) { try { var el = document.getElementById("tvToast"); if (!el) { el = document.createElement("div"); el.id = "tvToast"; document.body.appendChild(el); } el.textContent = msg; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("show"); }, 2200); } catch (e) {} }
  function fetchTotals(force) {
    var now = Date.now(); if (!force && now - lastFetch < 10000) return; lastFetch = now;
    fetch(API + "votes", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.amens) { amens = d.amens; paint(); } }).catch(function () {});
  }
  window.JRTVAmenRefresh = function () { fetchTotals(true); };
  function amen(b) {
    var v = curVid(); if (!v) return;
    mine[v] = count(v) + 1; paint();
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    fetch(API + "boost", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ did: did(), id: v, n: 1, k: "amen" }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (r && r.ok && typeof r.taps === "number") { if (!amens) amens = {}; amens[v] = Math.max(amens[v] | 0, r.taps); mine[v] = Math.max(mine[v] | 0, r.taps); paint(); }
    }).catch(function () {});
  }
  function share() {
    var v = curVid(); if (!v) return;
    if (window.JRActions && JRActions.share) return JRActions.share(v);
    var url = location.origin + "/app/?v=" + encodeURIComponent(v);
    if (navigator.share) navigator.share({ title: "JesusReels", url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("JesusReels link copied"); });
  }
  function follow() {
    var a = meta().a; if (!a) return;
    var f = follows(); var i = f.indexOf(a);
    if (i >= 0) { f.splice(i, 1); toast("Unfollowed " + a); } else { f.push(a); toast("Following " + a); }
    try { localStorage.setItem("jr_follows", JSON.stringify(f)); } catch (e) {}
    paint();
  }
  function more() { var m = meta(); var v = curVid(); if (m.a && window.JRActions && JRActions.creator) JRActions.creator(m.a, v); }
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
      r.appendChild(btn("tv-act-follow", '<i aria-hidden="true">＋</i><span class="tv-act-l">Follow</span>', "Follow", follow));
      r.appendChild(btn("tv-act-more", '<i aria-hidden="true">▦</i><span class="tv-act-l tv-act-more-l">More</span>', "More from this creator", more));
      r.appendChild(btn("tv-act-save", '<i aria-hidden="true">🔖</i><span class="tv-act-l">Save</span>', "Save", saveB));
    }
    return r;
  }
  function place() {
    var tv = document.getElementById("jrTv"); if (!tv) return;
    var set = tv.querySelector(".tv-set");
    if (set && !tv.querySelector(".tv-acts-watch")) { var rw = row("watch"); set.parentNode.insertBefore(rw, set.nextSibling); }
    var info = document.getElementById("tvGpvInfo");
    if (info && info.parentNode && !info.parentNode.querySelector(".tv-acts-guide")) info.parentNode.insertBefore(row("guide"), info.nextSibling);   /* outside the card so Guide re-renders never remove it */
  }
  function paint() {
    var v = curVid(), m = meta(), n = count(v);
    var fl = m.a && follows().indexOf(m.a) >= 0;
    var sv = v && window.JRActions && JRActions.saved ? JRActions.saved(v) : false;
    document.querySelectorAll(".tv-acts").forEach(function (r) {
      r.hidden = !v;
      var an = r.querySelector(".tv-amen-n"); if (an) an.textContent = n ? fmt(n) : "";
      var fb = r.querySelector(".tv-act-follow"); if (fb) { fb.classList.toggle("on", !!fl); fb.querySelector(".tv-act-l").textContent = fl ? "Following" : "Follow"; fb.hidden = !m.a; }
      var mb = r.querySelector(".tv-act-more"); if (mb) { mb.hidden = !m.a; var l = mb.querySelector(".tv-act-more-l"); l.textContent = "More"; mb.setAttribute("aria-label", m.a ? "More from " + m.a : "More from this creator"); }
      var sb = r.querySelector(".tv-act-save"); if (sb) { sb.classList.toggle("on", !!sv); sb.querySelector(".tv-act-l").textContent = sv ? "Saved" : "Save"; }
    });
  }
  function tick() { try { place(); paint(); fetchTotals(false); } catch (e) { } }
  setInterval(tick, 1500);
  setInterval(function () { if (!document.hidden) fetchTotals(true); }, 45000);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tick); else tick();
})();
