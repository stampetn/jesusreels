/* Build 0102b: keep installed web/PWA clients fresh WITHOUT ever interrupting an active video. */
(function () {
  "use strict";
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return;
  var appEl = document.getElementById("app");
  var running = (appEl && appEl.getAttribute("data-build")) || "";
  var swReg = null;
  var checking = false;
  var pendingReload = false;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) {
        var url = (r.active && r.active.scriptURL) || (r.waiting && r.waiting.scriptURL) || (r.installing && r.installing.scriptURL) || "";
        if (url && url.indexOf("sw-live.js") < 0) {
          try { r.unregister(); } catch (e) {}
        }
      });
    }).catch(function () {});
    navigator.serviceWorker.register("sw-live.js", { updateViaCache: "none" }).then(function (r) {
      swReg = r;
      try { r.update(); } catch (e) {}
    }).catch(function () {});
  }

  function checkVersion() {
    if (checking || !running) return;
    checking = true;
    fetch("version.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.build || d.build === running) return;
        var flag = "jr_upd_reloaded_" + d.build;
        if (sessionStorage.getItem(flag)) return;
        sessionStorage.setItem(flag, "1");
        var tasks = [];
        if (swReg && swReg.update) tasks.push(swReg.update().catch(function () {}));
        if (typeof caches !== "undefined") {
          tasks.push(caches.keys().then(function (ks) {
            return Promise.all(ks.filter(function (k) { return k !== d.sw && k !== "jr-live"; }).map(function (k) { return caches.delete(k); }));
          }).catch(function () {}));
        }
        return Promise.all(tasks).then(function () {
          /* Never interrupt playback: defer reload until the user leaves/backgrounds the app or next launch. */
          pendingReload = true;
        });
      })
      .catch(function () {})
      .finally(function () { checking = false; });
  }

  setTimeout(checkVersion, 1200);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && pendingReload) {
      pendingReload = false;
      try { location.reload(); } catch (e) {}
      return;
    }
    if (document.visibilityState === "visible") {
      if (swReg && swReg.update) { try { swReg.update(); } catch (e) {} }
      checkVersion();
    }
  });
})();
