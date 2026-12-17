/* fullscreen.js - JesusReels full-screen option (Dec 17).
 * YouTube controls are hidden (controls=0), so the feed and Series mode get our own Full screen button (right action column + the ... menu).
 * The button never sits on the YouTube player: it lives in the right-side action column / menus, and the exit control sits outside the
 * player box (feed: the top bar area above the video is not used; the exit is a small pill in the top-left corner over the black letterbox
 * area for landscape video, and for vertical video in the corner where our own header already sits).
 * Browser: element.requestFullscreen (+ webkit / moz / ms fallbacks). For landscape (16:9) videos it tries screen.orientation.lock("landscape").
 * If the Fullscreen API is missing or refused (iPhone Safari, Android WebView where Capacitor cancels custom-view fullscreen),
 * a CSS full-screen mode fills the app instead; a landscape video on a portrait screen is rotated 90 degrees so it fills the screen.
 * Nothing is reloaded or moved in the DOM, so playback and sound continue.
 * Exit: the exit pill, the Back button / gesture (a history entry is pushed), or leaving browser full screen. */
(function(){
  var FS = window.JRFull = { on: false, el: null, landscape: false, css: false, pushed: false, exitBtn: null };

  function fsElement(){ return document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || null; }
  function reqFS(e){ var f = e.requestFullscreen || e.webkitRequestFullscreen || e.webkitRequestFullScreen || e.mozRequestFullScreen || e.msRequestFullscreen; if(!f) return Promise.reject(new Error("nofullscreen")); try{ return Promise.resolve(f.call(e, { navigationUI: "hide" })); }catch(x){ return Promise.reject(x); } }
  function exitFS(){ var f = document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen || document.mozCancelFullScreen || document.msExitFullscreen; if(f && fsElement()){ try{ var p = f.call(document); if(p && p.catch) p.catch(function(){}); }catch(x){} } }
  function lockLandscape(){ try{ var o = screen.orientation; if(o && o.lock){ var p = o.lock("landscape"); if(p && p.catch) p.catch(function(){}); } }catch(x){} }
  function unlockOrientation(){ try{ var o = screen.orientation; if(o && o.unlock) o.unlock(); }catch(x){} }
  function portraitScreen(){ return window.innerHeight >= window.innerWidth; }

  FS.supported = function(){ return true; };

  /* Lay out the CSS fallback. Landscape video + portrait screen => rotate the container. */
  FS.layout = function(){
    if(!FS.on || !FS.el) return;
    var rot = FS.landscape && portraitScreen();
    FS.el.classList.toggle("jr-fs-rot", !!rot);
    if(rot){ FS.el.style.width = window.innerHeight + "px"; FS.el.style.height = window.innerWidth + "px"; }
    else { FS.el.style.width = ""; FS.el.style.height = ""; }
  };

  FS.enter = function(container, landscape){
    if(!container) return;
    if(FS.on) FS.exit(true);
    FS.on = true; FS.enteredAt = Date.now(); FS.el = container; FS.landscape = !!landscape; FS.css = false;
    container.classList.add("jr-fs");
    document.body.classList.add("jr-fs-on");
    var b = document.createElement("button"); b.className = "jr-fs-exit"; b.type = "button"; b.setAttribute("aria-label", "Exit full screen");
    b.innerHTML = "<svg viewBox='0 0 24 24' width='18' height='18' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'><path d='M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6'/></svg><span>Exit full screen</span>";
    b.addEventListener("click", function(e){ e.stopPropagation(); FS.exit(); });
    container.appendChild(b); FS.exitBtn = b;
    try{ history.pushState({ jrfs: 1 }, ""); FS.pushed = true; }catch(x){ FS.pushed = false; }
    reqFS(container).then(function(){ FS.css = false; if(FS.landscape) lockLandscape(); FS.layout();
      /* A full-screen element cannot be CSS-rotated. If a landscape video is still on a portrait screen shortly after
         (orientation lock unsupported), switch to CSS full screen and rotate it. */
      if(FS.landscape) setTimeout(function(){ if(FS.on && !FS.css && portraitScreen()){ FS.css = true; FS.switching = true; exitFS(); setTimeout(function(){ FS.switching = false; FS.layout(); }, 80); } }, 700); },
                          function(){ FS.css = true; FS.layout(); });
    FS.layout();
    try{ if(window.Watch && Watch.diag) Watch.diag("fullscreen", "enter" + (landscape ? " landscape" : "")); }catch(x){}
  };

  FS.exit = function(silent, fromPop){
    if(!FS.on) return;
    var c = FS.el;
    FS.on = false;
    unlockOrientation();
    FS.exiting = true; exitFS(); setTimeout(function(){ FS.exiting = false; }, 400);
    if(c){ c.classList.remove("jr-fs"); c.classList.remove("jr-fs-rot"); c.style.width = ""; c.style.height = ""; }
    if(FS.exitBtn){ FS.exitBtn.remove(); FS.exitBtn = null; }
    document.body.classList.remove("jr-fs-on");
    FS.el = null;
    var pushed = FS.pushed; FS.pushed = false;
    if(pushed && !fromPop){ FS.ignorePop = true; try{ history.back(); }catch(x){ FS.ignorePop = false; } }
    try{ if(window.Watch && Watch.diag) Watch.diag("fullscreen", "exit"); }catch(x){}
  };

  FS.toggle = function(container, landscape){ if(FS.on) FS.exit(); else FS.enter(container, landscape); };

  /* Back button / gesture: the pushed history entry pops -> leave full screen only (stay on the same video). */
  window.addEventListener("popstate", function(e){
    if(FS.ignorePop){ FS.ignorePop = false; e.stopImmediatePropagation(); return; }
    if(FS.on){ e.stopImmediatePropagation(); FS.pushed = false; FS.exit(false, true); }
  }, true);

  /* Leaving browser full screen (system gesture, Esc) -> clean up our state. */
  function onFsChange(){ if(FS.switching || FS.exiting) return;
    if(FS.on && !FS.css && !fsElement()){
      /* Android app (Capacitor cancels custom-view full screen right away) or a refused request: keep our full screen in CSS mode. */
      if(Date.now() - (FS.enteredAt || 0) < 1500){ FS.css = true; FS.layout(); return; }
      FS.exit(); return; }
    FS.layout(); }
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);
  window.addEventListener("resize", function(){ FS.layout(); });
  window.addEventListener("orientationchange", function(){ setTimeout(FS.layout, 200); });

  /* Feed helpers */
  FS.isLandscapeVideo = function(v){ return !!v && v.provider === "youtube" && !/\/shorts\//.test(String(v.url || "")); };
  var ICON = "<svg viewBox='0 0 24 24' width='24' height='24' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'/></svg>";
  FS.feedButton = function(side, slide, v){ slide = document.getElementById("v-watch") || slide;
    var b = document.createElement("button"); b.className = "rb fsbtn"; b.setAttribute("aria-label", "Full screen");
    b.innerHTML = "<span class=ri>" + ICON + "</span><small>Full screen</small>";
    b.addEventListener("click", function(e){ e.stopPropagation(); if(window.Watch && Watch.hap) Watch.hap(8); FS.toggle(slide, FS.isLandscapeVideo(v)); });
    side.appendChild(b);
    return b;
  };
  FS.feedToggle = function(v){
    var it = window.Watch && Watch.items ? Watch.items[Watch.active] : null;
    if(v && it && it.v && it.v.id !== v.id){ for(var i=0;i<Watch.items.length;i++) if(Watch.items[i].v && Watch.items[i].v.id===v.id && Watch.items[i].node){ it = Watch.items[i]; break; } }
    if(it && it.node) FS.toggle(document.getElementById("v-watch") || it.node, FS.isLandscapeVideo(it.v));
  };

  /* Series mode: full-screen the series player overlay. Landscape unless the series is vertical (Shorts). */
  FS.seriesButton = function(ov, s){
    var b = document.createElement("button"); b.className = "srp-fs"; b.type = "button"; b.setAttribute("aria-label", "Full screen");
    b.innerHTML = ICON;
    b.addEventListener("click", function(e){ e.stopPropagation(); FS.toggle(ov, !(s && s.vertical)); });
    ov.appendChild(b);
    return b;
  };
})();
