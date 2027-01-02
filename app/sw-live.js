/* sw-live.js - Build 1231j: versioned cache, immediate skipWaiting/claim, purge old caches, never hang or serve stale shell on jesusreels.com */
var CACHE_VER = "jr-live-v0102k";
var BUNDLE = "/__jr_live_bundle";
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_VER && k !== "jr-live"; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
function bundle() {
  return caches.open("jr-live").then(function (c) { return c.match(BUNDLE); }).then(function (r) { return r ? r.json() : null; }).catch(function () { return null; });
}
function netWithTimeout(req, ms) {
  var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  var to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} }, ms || 6000);
  return fetch(req, ctl ? { signal: ctl.signal } : undefined).then(function (r) { clearTimeout(to); return r; }, function (err) { clearTimeout(to); throw err; });
}
self.addEventListener("fetch", function (e) {
  var req = e.request; if (req.method !== "GET") return;
  var url = new URL(req.url); if (url.origin !== self.location.origin) return;
  /* On jesusreels.com web: network-first (no-store) for HTML navigations so installed PWAs never stick on stale HTML */
  if (url.hostname !== "localhost") {
    var webPath = url.pathname;
    var webNav = req.mode === "navigate" || webPath === "/app" || webPath === "/app/" || webPath === "/app/index.html";
    if (!webNav) return;
    e.respondWith(
      netWithTimeout(new Request(req.url, { cache: "no-store", credentials: "same-origin" }), 6000)
        .then(function (r) {
          if (r && r.ok) {
            var copy = r.clone();
            caches.open(CACHE_VER).then(function (c) { c.put(req, copy); }).catch(function () {});
          }
          return r;
        })
        .catch(function () {
          return caches.match(req).then(function (c) { return c || fetch(req); });
        })
    );
    return;
  }
  var path = url.pathname.replace(/^\//, "");
  if (path === "sw-live.js" || path === "live-update.js") return;
  var isDoc = req.mode === "navigate" || path === "" || path === "index.html";
  if (!isDoc && !/\.(js|css)$/.test(path)) return;
  e.respondWith(bundle().then(function (b) {
    if (!b) return netWithTimeout(req, 6000);
    if (isDoc) {
      var html = String(b.html || "");
      if (html.indexOf("live-update.js") < 0) html = html.replace("</body>", '<script src="live-update.js"><\/script></body>');
      html = html.replace("<head>", "<head><script>window.__JR_RUNNING_VER=" + JSON.stringify(String(b.ver)) + ";<\/script>");
      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    if (b.assets && Object.prototype.hasOwnProperty.call(b.assets, path)) {
      return new Response(b.assets[path], { headers: { "Content-Type": /\.css$/.test(path) ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" } });
    }
    return netWithTimeout(req, 6000);
  }).catch(function () { return fetch(req); }));
});

self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  var url = typeof d.url === "string" && /^https:\/\/jesusreels\.com\//.test(d.url) ? d.url : "/app/";
  e.waitUntil(self.registration.showNotification(d.title || "JesusTV.app", { body: d.body || "", icon: "/app/icons/icon-192.png", badge: "/app/icons/icon-192.png", tag: d.tag || "jr-gentle", data: { url: url } }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "/app/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (ws) {
    for (var i = 0; i < ws.length; i++) if ("focus" in ws[i]) return ws[i].focus();
    return self.clients.openWindow(url);
  }));
});
