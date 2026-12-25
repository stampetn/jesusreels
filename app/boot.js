/* ===== boot ===== */
/* Android share target: JesusReels appears in the Share menu (Facebook, TikTok, YouTube...). A shared link opens Submit, prefilled. */
var ShareIn = { init: function(){ var C=window.Capacitor, P_=C&&C.Plugins&&C.Plugins.CapacitorShareTarget; if(!P_||!P_.addListener) return;
  P_.addListener("shareReceived", function(e){ var all=[e&&e.title||""].concat((e&&e.texts)||[]).join(" "); var m=all.match(/https?:\/\/[^\s"'<>]+/i); if(!m){ toast(t("e_unsupported_link")); return; }
    if(Onboard.needed()){ lsSet("jr_onb",{ts:Date.now(),who:"share"}); var o=document.getElementById("onb"); if(o) o.remove(); }
    switchTab("watch"); }); } };   /* Build 9: shared links no longer open the removed submit sheet */
/* Test builds: gentle "new version" banner. Android app only (the web preview always runs the newest files). Never shown in Family Safe Mode. */
var Upd = { init: function(){
  return;   /* Play Store build: never show an off-Play APK download prompt (Google Play updates only). */
  var C=window.Capacitor; if(!(C&&C.isNativePlatform&&C.isNativePlatform())) return;
  fetch(APP.BASE+"/get/version.json",{cache:"no-store"}).then(function(r){ return r.ok?r.json():null; }).then(function(v){
    if(!v||!(v.versionCode>APP.VERSION_CODE)||Safe.on()||sessionStorage.getItem("upd_"+v.versionCode)) return;
    var bar=el("button","updbar"); bar.textContent="⬆️ "+t("updAvail")+" (Build "+v.versionCode+"). "+t("updHow"); bar.addEventListener("click",function(){ sessionStorage.setItem("upd_"+v.versionCode,"1"); bar.remove(); openExternal(APP.BASE+"/get/jesusreels.apk"); });
    var x=el("span","x","✕"); x.addEventListener("click",function(e){ e.stopPropagation(); sessionStorage.setItem("upd_"+v.versionCode,"1"); bar.remove(); }); bar.appendChild(x);
    var app=document.getElementById("app"); app.insertBefore(bar, app.children[1]||null); }).catch(function(){}); } };
Object.assign(S.en,{ updAvail:"New version available, tap to download", updHow:"Then open jesusreels.apk, tap Update, and reopen the app." });
Object.assign(S.tl,{ updAvail:"May bagong version, i-tap para i-download", updHow:"Tapos buksan ang jesusreels.apk, i-tap ang Update, at buksan ulit ang app." });
(function(){
  snowInit(); drawTicks();
  if(P.lastLv){ level=clamp(P.lastLv); if($("#range")) $("#range").value=level; }
  updateMeter(); drawHeader(); drawBuddy();
  var rg=$("#range"); if(rg) rg.addEventListener("input",function(){ level=clamp(rg.value); updateMeter(); scheduleScan(); });
  document.querySelectorAll("#lang button").forEach(function(b){ b.addEventListener("click",function(){ lang="en"; try{ localStorage.setItem("jr_lang",lang); }catch(e){} applyLang(); }); });
  document.querySelectorAll("#tabs button").forEach(function(b){ b.addEventListener("click",function(){ var tb=b.getAttribute("data-tab"); /* Dec 17: Reels tab while on Reels = pause / play */ if(tb==="watch" && curTab==="watch" && window.Watch && Watch.tabTogglePlay && Watch.tabTogglePlay()) return; switchTab(tb); try{ Watch.syncTabPP(); }catch(e){} }); });
  if($("#hdrAv")) $("#hdrAv").addEventListener("click",function(){ var n=$("#hdrAv"); n.classList.remove("tapb"); void n.offsetWidth; n.classList.add("tapb"); var v=verseTxt(pick(CHEER)); toast("📖 "+v.ref+" “"+v.text+"”"); });
  if($("#shopBtn")) $("#shopBtn").addEventListener("click",function(){ Shop.open(); });
  $("#sheet").addEventListener("click",function(e){ if(e.target.id==="sheet") closeSheet(); });
  document.querySelectorAll(".subback").forEach(function(x){ x.addEventListener("click",function(){ switchTab("me"); }); });
  wireRoomComposer(); Watch.init(); switchTab("watch"); Safe.apply(); Billing.loadPrices();
  var lastFlag=null; setInterval(function(){ var f=Circle.safeFlag(); if(lastFlag!==null&&f!==lastFlag){ Circle.sendMode(); if(curTab==="circle") Circle.render(); } lastFlag=f; }, 15000);
  loadLessons().then(function(){
    applyLang(); checkBadges(); Circle.init(); drawHome();
    if(Onboard.needed()) lsSet("jr_onb",{ts:Date.now(),who:"auto"});   /* Build 9: no intro/age wall; the app opens straight into the reels */
    ShareIn.init(); setTimeout(Upd.init,2500);
  
  }).catch(function(e){ console.error(e); applyLang(); });
})();

/* Browser only: one gentle "Add to Home screen" hint (never in the Android app, never in Family Safe Mode, shown once). */
(function(){
  var C=window.Capacitor; if(C&&C.isNativePlatform&&C.isNativePlatform()) return;
  var standalone=(window.matchMedia&&(matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches))||navigator.standalone;
  return;   /* TikTok-style declutter: the Add-to-Home-screen hint now lives in the Me tab (no banner over the feed) */
  setTimeout(function(){ if(Onboard.needed()||Safe.on()) return;
    var n=el("div","a2hs"); n.appendChild(el("span","tx","📲 "+t("a2hs")));
    var how=el("button","btn ice",t("a2hsBtn")); how.addEventListener("click",function(){ openSheet(function(b){ b.appendChild(el("h3","","📲 "+t("a2hsBtn"))); b.appendChild(el("p","",t("a2hsHow"))); }); });
    var x=el("button","btn","✕"); x.addEventListener("click",function(){ lsSet("jr_a2hs",true); n.remove(); });
    n.appendChild(how); n.appendChild(x); document.body.appendChild(n); lsSet("jr_a2hs",true);
    setTimeout(function(){ if(n.isConnected) n.remove(); },20000);
  },9000);
})();

/* Build 9: deep links. /v/<id> opens the app (App Links) or the web app with ?v=<id>; jump straight to that video. */
window.JRDeepLink = { open: function(id){
  if(!id || !/^[\w-]{4,40}$/.test(id)) return;
  var tries=0;
  var go=function(){
    tries++;
    if(window.Watch && Watch.items && Watch.items.length){
      switchTab("watch");
      if(Watch.openVideo(id)) return;
      fetch(apiUrl("/watch/api/video?id="+encodeURIComponent(id))).then(function(r){ return r.ok?r.json():null; }).then(function(d){
        if(!d||!d.video) return;
        var at=Math.max(0,Watch.active);
        Watch.feed=(Watch.feed||[]); if(!Watch.feed.some(function(x){ return x.id===d.video.id; })) Watch.feed.unshift(d.video);
        Watch.items.splice(at,0,{type:"video",v:d.video});
        var keep=Watch.items.slice(); Watch.render=Watch.render;
        var f=document.getElementById("wfeed");
        if(Watch.obs) Watch.obs.disconnect(); f.innerHTML=""; Watch.active=-1; Watch.items=keep;
        Watch.obs=new IntersectionObserver(function(es){ es.forEach(function(e){ var j=+e.target.getAttribute("data-i"); if(e.isIntersecting&&e.intersectionRatio>=0.6) Watch.setActive(j); }); },{root:f,threshold:[0,0.15,0.4,0.6,0.85,1]});
        Watch.items.forEach(function(it,i){ var sl=el("div","slide"+(it.type!=="video"?" bcard":"")); sl.setAttribute("data-i",i); it.node=sl; if(it.type==="video") sl.setAttribute("data-vid",it.v.id);
          if(it.type==="video") Watch.videoSlide(sl,it.v); else Watch.emptySlide(sl); f.appendChild(sl); Watch.obs.observe(sl); });
        var idx=-1; Watch.items.forEach(function(x,i){ if(idx<0 && x.type==="video" && x.v.id===id) idx=i; });
        if(idx>=0 && Watch.items[idx].node){ Watch.items[idx].node.scrollIntoView(); Watch.setActive(idx); }
      }).catch(function(){});
      return;
    }
    if(tries<40) setTimeout(go,250);
  };
  go();
} };
(function(){ try{ var q=new URLSearchParams(location.search); var id=q.get("v"); if(!id){ var m=location.pathname.match(/\/v\/([\w-]{4,40})/); if(m) id=m[1]; } if(id) JRDeepLink.open(id); }catch(e){} })();
