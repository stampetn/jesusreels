/* sw-live.js - Build 9: inside the Android app, serves the saved live web app (HTML/JS/CSS) so updates apply without reinstall.
 * Only handles the app's own localhost files. With no saved live copy, the bundled files are used. */
var BUNDLE = "/__jr_live_bundle";
self.addEventListener("install", function(e){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });
function bundle(){
  return caches.open("jr-live").then(function(c){ return c.match(BUNDLE); }).then(function(r){ return r ? r.json() : null; }).catch(function(){ return null; });
}
self.addEventListener("fetch", function(e){
  var req = e.request; if (req.method !== "GET") return;
  var url = new URL(req.url); if (url.origin !== self.location.origin) return;
  var path = url.pathname.replace(/^\//, "");
  if (path === "sw-live.js" || path === "live-update.js") return;
  var isDoc = req.mode === "navigate" || path === "" || path === "index.html";
  if (!isDoc && !/\.(js|css)$/.test(path)) return;
  e.respondWith(bundle().then(function(b){
    if (!b) return fetch(req);
    if (isDoc) {
      var html = String(b.html || "");
      if (html.indexOf("live-update.js") < 0) html = html.replace("</body>", '<script src="live-update.js"><\/script></body>');
      html = html.replace("<head>", "<head><script>window.__JR_RUNNING_VER=" + JSON.stringify(String(b.ver)) + ";<\/script>");
      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    if (b.assets && Object.prototype.hasOwnProperty.call(b.assets, path)) {
      return new Response(b.assets[path], { headers: { "Content-Type": /\.css$/.test(path) ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" } });
    }
    return fetch(req);
  }).catch(function(){ return fetch(req); }));
});
