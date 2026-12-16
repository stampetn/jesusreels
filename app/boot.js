/* ===== boot ===== */
/* Android share target: JesusReels appears in the Share menu (Facebook, TikTok, YouTube...). A shared link opens Submit, prefilled. */
var ShareIn = { init: function(){ var C=window.Capacitor, P_=C&&C.Plugins&&C.Plugins.CapacitorShareTarget; if(!P_||!P_.addListener) return;
  P_.addListener("shareReceived", function(e){ var all=[e&&e.title||""].concat((e&&e.texts)||[]).join(" "); var m=all.match(/https?:\/\/[^\s"'<>]+/i); if(!m){ toast(t("e_unsupported_link")); return; }
    if(Onboard.needed()){ lsSet("tampo_onb",{ts:Date.now(),who:"share"}); var o=document.getElementById("onb"); if(o) o.remove(); }
    switchTab("watch"); }); } };   /* Build 9: shared links no longer open the removed submit sheet */
/* Test builds: gentle "new version" banner. Android app only (the web preview always runs the newest files). Never shown in Family Safe Mode. */
var Upd = { init: function(){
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
  if(P.lastLv){ level=clamp(P.lastLv); $("#range").value=level; }
  updateMeter(); drawHeader(); drawBuddy();
  var rg=$("#range"); rg.addEventListener("input",function(){ level=clamp(rg.value); updateMeter(); scheduleScan(); });
  document.querySelectorAll("#lang button").forEach(function(b){ b.addEventListener("click",function(){ lang=b.getAttribute("data-l")==="en"?"en":"tl"; try{ localStorage.setItem("tampo_lang",lang); }catch(e){} applyLang(); }); });
  document.querySelectorAll("#tabs button").forEach(function(b){ b.addEventListener("click",function(){ switchTab(b.getAttribute("data-tab")); }); });
  $("#hdrAv").addEventListener("click",function(){ var n=$("#hdrAv"); n.classList.remove("tapb"); void n.offsetWidth; n.classList.add("tapb"); var v=verseTxt(pick(CHEER)); toast("📖 "+v.ref+" “"+v.text+"”"); });
  $("#shopBtn").addEventListener("click",function(){ Shop.open(); });
  $("#sheet").addEventListener("click",function(e){ if(e.target.id==="sheet") closeSheet(); });
  document.querySelectorAll(".subback").forEach(function(x){ x.addEventListener("click",function(){ switchTab("me"); }); });
  wireRoomComposer(); Watch.init(); switchTab("watch"); Safe.apply(); Billing.loadPrices();
  var lastFlag=null; setInterval(function(){ var f=Circle.safeFlag(); if(lastFlag!==null&&f!==lastFlag){ Circle.sendMode(); if(curTab==="circle") Circle.render(); } lastFlag=f; }, 15000);
  loadLessons().then(function(){
    applyLang(); checkBadges(); Circle.init(); drawHome();
    if(Onboard.needed()) lsSet("tampo_onb",{ts:Date.now(),who:"auto"});   /* Build 9: no intro/age wall; the app opens straight into the reels */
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
