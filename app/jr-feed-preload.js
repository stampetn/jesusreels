/* Build 1231j: smart early preload — TV lite lineup when opening #tv, lightweight 30-item feed otherwise (with 8s timeout). */
(function () {
  try {
    var fetchT = function (u) {
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} }, 8000);
      return fetch(u, ctl ? { signal: ctl.signal } : undefined).then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; }).catch(function () { clearTimeout(to); return null; });
    };
    if (location.hash === "#tv" || /[?&]tv=1/.test(location.search)) {
      window.__JR_TV_LITE_P = fetchT("tv-lineup-lite.json?b=1231j");
    } else {
      var api = (/\.workers\.dev$|^(www\.)?jesusreels\.com$/i.test(location.hostname) ? "" : ((window.APP && APP.BASE) || "https://jesusreels.com")) + "/watch/api/";
      window.__JR_FEED_P = fetchT(api + "feed?limit=30");
    }
  } catch (e) {}
})();
