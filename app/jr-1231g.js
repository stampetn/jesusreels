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
    if (host) host.appendChild(b); else { b.classList.add("jr-large-float"); document.body.appendChild(b); }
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
  var AMEN_MIN = 10, COUNTRY_MIN = 2;
  function counters() {
    fetch(API + "stats/today", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.ok) return;
      var parts = [];
      if (d.amens >= AMEN_MIN) parts.push(d.amens.toLocaleString("en-US") + " Amens today");
      if (d.countries >= COUNTRY_MIN) parts.push(d.countries + " countries watching");
      var old = $("#jrCounters");
      if (!parts.length) { if (old) old.remove(); return; }
      var el = old || document.createElement("div");
      el.id = "jrCounters"; el.className = "jr-counters"; el.setAttribute("role", "status");
      el.textContent = parts.join(" · ");
      if (!old) { var tv = $("#jrTv .tv-top"); (tv || document.body).appendChild(el); }
    }).catch(function () {});
  }

  /* TV: New this week row (series added in the last 7 days), adult profiles only see adult series. */
  function tvNewRow() {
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
      chs.parentNode.insertBefore(row, chs.nextSibling);
    }).catch(function () {});
  }

  function boot() { addLargeToggle(); labelButtons(); counters(); setTimeout(tvNewRow, 2500); setInterval(function(){ tvNewRow(); addLargeToggle(); }, 4000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setInterval(labelButtons, 8000);
})();
