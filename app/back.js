/* back.js - phone Back button / back gesture and browser Back behave like YouTube/TikTok/Prime (1.0.13).
 * window.jrHandleBack() checks, in order: full screen -> open sheet/menu/search/reader -> Series player -> Series detail
 * -> other tab -> Reels feed (first Back: "Press back again to exit", second Back within 2 s: return false = leave).
 * Android (MainActivity) calls it from its back callback. Mobile browsers: one guard history entry; popstate runs the same steps. */
(function(){
  var lastRootBack = 0;
  function visible(e){ return !!e && !e.hidden && e.offsetParent !== null || (!!e && !e.hidden && getComputedStyle(e).position === "fixed"); }
  function closeOverlays(){
    if(window.Series && Series.sheetOpen && Series.sheetOpen()){ Series.closeSheet(); return true; }
    var sh = document.getElementById("sheet");
    if(sh && sh.classList.contains("open")){ if(typeof closeSheet === "function") closeSheet(); else sh.classList.remove("open"); return true; }
    var fu = document.getElementById("full");
    if(fu && fu.classList.contains("open")){ if(typeof closeFull === "function") closeFull(); else fu.classList.remove("open"); return true; }
    var br = document.getElementById("bibleR");
    if(br && !br.hidden){ br.hidden = true; br.innerHTML = ""; if(window.Watch && typeof curTab !== "undefined" && curTab === "watch") Watch.enter(); return true; }
    if(document.getElementById("trSheet")){ if(window.JRTrends) JRTrends.close(); else document.getElementById("trSheet").remove(); return true; }
    if(document.getElementById("wfind")){ if(window.Watch) Watch.closeFind(); return true; }
    if(window.Watch && Watch.S && Watch.S.active){ Watch.exitSearch(); return true; }
    return false;
  }
  function onReels(){ try{ return typeof curTab === "undefined" || curTab === "watch"; }catch(e){ return true; } }

  window.jrHandleBack = function(){
    try{
      /* a) full screen */
      if(window.JRFull && JRFull.on){ JRFull.exit(); return true; }
      /* b) overlays */
      if(closeOverlays()) return true;
      /* c) Series player */
      if(window.Series && Series.player){ Series.closePlayer(); return true; }
      /* d) Series detail */
      var d = document.getElementById("srDetail");
      if(d){ d.classList.remove("on"); setTimeout(function(){ d.remove(); }, 220); return true; }
      /* e) other tab -> Reels */
      if(!onReels()){ if(typeof switchTab === "function") switchTab("watch"); return true; }
      /* f) Reels root: double Back to exit */
      var now = Date.now();
      if(now - lastRootBack < 2000){ lastRootBack = 0; return false; }
      lastRootBack = now;
      try{ toast("Press back again to exit"); var t = document.getElementById("toast"); clearTimeout(window.__jrBackToast); window.__jrBackToast = setTimeout(function(){ if(t) t.classList.remove("show"); }, 2000); }catch(e){}
      return true;
    }catch(e){ return false; }
  };

  /* ---- browser Back ---- */
  var native = false; try{ native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); }catch(e){}
  if(native) return;
  var ignore = 0;
  function guard(){ try{ history.pushState({ jrBackGuard: 1 }, ""); }catch(e){} }
  function arm(){ if(!(history.state && history.state.jrBackGuard)) guard(); }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", arm); else arm();

  window.addEventListener("popstate", function(e){
    if(ignore > 0){ ignore--; return; }
    var st = e.state;
    if(st && (st.jrBackGuard || st.jrfs || st.srp || st.jrFind)){
      /* An entry above our guard was popped (full screen / Series player / search). Their own handlers close them.
         Search results keep their entry on purpose; nothing else to do. Re-arm if we are back at the guard-less base. */
      return;
    }
    /* Our guard entry was popped: run the same Back steps. */
    var handled = window.jrHandleBack();
    if(handled){
      /* Closing search/full screen may itself call history.back(); keep the guard in place either way. */
      setTimeout(function(){ if(!(history.state && (history.state.jrfs || history.state.srp || history.state.jrFind))) arm(); }, 0);
    } else {
      /* Second Back within 2 s on the Reels feed: leave the site. */
      ignore++;
      try{ history.back(); }catch(x){}
      setTimeout(function(){ ignore = 0; }, 500);
    }
  }, false);
})();
