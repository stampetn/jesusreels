/* web bundle ?v=1218b (TA-40: dedicated Christian Music tab; TA-39: clean music genre Search + emblem tray; TA-34: Android 12+ auto Picture-in-Picture like Prime Video, in-app PiP button pops out of the APK; TA-33 Add Profile avatars) */
/* live-update.js - Build 9 auto-update for the Android app.
 * The APK opens its bundled copy instantly (origin https://localhost, so saved progress stays).
 * In the background it fetches the live /app/ page from the Worker (max 1.5 s wait for the page). If the live version
 * differs from the one running, it saves the live HTML + its JS/CSS (Cache Storage) and reloads once; the service worker
 * (sw-live.js) then serves that saved copy, so later opens show the newest web app instantly, even offline.
 * Offline / timeout: keep what is running. Only web content (HTML/JS/CSS) is fetched; never native code.
 * Rollback of a bad web deploy: redeploy the previous Worker version; installed apps pick that up the same way. */
(function(){
  return;   /* Play build 1.0.18: Play builds run only their bundled assets; no download-and-swap of web code. */
  var C = window.Capacitor; if (!(C && C.isNativePlatform && C.isNativePlatform())) return;
  if (location.hostname !== "localhost") return;
  var LIVE = "https://jesusreels.com/app/";   /* Play build 1.0.17: jesusreels.com allows the app origin https://localhost */
  function hash(s){ var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); }
  function saveBundle(b){
    if (typeof caches !== "undefined") return caches.open("jr-live").then(function(c){ return c.put("/__jr_live_bundle", new Response(JSON.stringify(b))); });
    try { localStorage.setItem("jr_live_bundle", JSON.stringify(b)); } catch(e) {}
    return Promise.resolve();
  }
  function check(){
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var to = setTimeout(function(){ try { ctl && ctl.abort(); } catch(e) {} }, 1500);
    fetch(LIVE + "index.html", { cache: "no-store", signal: ctl ? ctl.signal : undefined }).then(function(r){ clearTimeout(to); return r.ok ? r.text() : null; }).then(function(html){
      if (!html) return;
      var files = [], re = /(?:src|href)="([\w.\/-]+\.(?:js|css))(?:\?[\w.=-]*)?"/g, m;   /* ignore ?v= cache-busting */
      while ((m = re.exec(html))) if (files.indexOf(m[1]) < 0 && !/^https?:/.test(m[1])) files.push(m[1]);
      return Promise.all(files.map(function(f){ return fetch(LIVE + f, { cache: "no-store" }).then(function(r){ return r.ok ? r.text() : Promise.reject(f); }).then(function(t){ return [f, t]; }); })).then(function(pairs){
        var assets = {}; pairs.forEach(function(p){ assets[p[0]] = p[1]; });
        var ver = hash(html + pairs.map(function(p){ return p[1]; }).join(""));
        var running = window.__JR_RUNNING_VER || "bundled";
        if (ver === running) return;
        return saveBundle({ ver: ver, html: html, assets: assets, ts: Date.now() }).then(function(){
          var sw = navigator.serviceWorker;
          if (!sw) return;
          return sw.register("sw-live.js").then(function(){ return sw.ready; }).then(function(){
            var flag = "jr_live_reloaded_" + ver;
            if (!sessionStorage.getItem(flag)) { sessionStorage.setItem(flag, "1"); location.reload(); }
          });
        });
      });
    }).catch(function(){ clearTimeout(to); });
  }
  if (navigator.serviceWorker) { try { navigator.serviceWorker.register("sw-live.js"); } catch(e) {} }
  setTimeout(check, 2500);
})();
