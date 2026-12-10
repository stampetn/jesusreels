/* ===== boot ===== */
/* Android share target: JesusReels appears in the Share menu (Facebook, TikTok, YouTube...). A shared link opens Submit, prefilled. */
var ShareIn = { init: function(){ var C=window.Capacitor, P_=C&&C.Plugins&&C.Plugins.CapacitorShareTarget; if(!P_||!P_.addListener) return;
  P_.addListener("shareReceived", function(e){ var all=[e&&e.title||""].concat((e&&e.texts)||[]).join(" "); var m=all.match(/https?:\/\/[^\s"'<>]+/i); if(!m){ toast(t("e_unsupported_link")); return; }
    if(Onboard.needed()){ lsSet("tampo_onb",{ts:Date.now(),who:"share"}); var o=document.getElementById("onb"); if(o) o.remove(); }
    switchTab("watch"); setTimeout(function(){ Watch.submit(m[0]); }, 300); }); } };
/* Test builds: gentle "new version" banner. Android app only (the web preview always runs the newest files). Never shown in Family Safe Mode. */
var Upd = { init: function(){
  var C=window.Capacitor; if(!(C&&C.isNativePlatform&&C.isNativePlatform())) return;
  fetch(APP.BASE+"/get/version.json",{cache:"no-store"}).then(function(r){ return r.ok?r.json():null; }).then(function(v){
    if(!v||!(v.versionCode>APP.VERSION_CODE)||Safe.on()||sessionStorage.getItem("upd_"+v.versionCode)) return;
    var bar=el("button","updbar"); bar.textContent="⬆️ "+t("updAvail")+(v.versionName?" ("+v.versionName+")":""); bar.addEventListener("click",function(){ sessionStorage.setItem("upd_"+v.versionCode,"1"); bar.remove(); openExternal(APP.BASE+"/get"); });
    var x=el("span","x","✕"); x.addEventListener("click",function(e){ e.stopPropagation(); sessionStorage.setItem("upd_"+v.versionCode,"1"); bar.remove(); }); bar.appendChild(x);
    var app=document.getElementById("app"); app.insertBefore(bar, app.children[1]||null); }).catch(function(){}); } };
Object.assign(S.en,{ updAvail:"New test version available, tap to update" });
Object.assign(S.tl,{ updAvail:"May bagong test version, i-tap para mag-update" });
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
  wireRoomComposer(); Watch.init(); Safe.apply(); Billing.loadPrices();
  var lastFlag=null; setInterval(function(){ var f=Circle.safeFlag(); if(lastFlag!==null&&f!==lastFlag){ Circle.sendMode(); if(curTab==="circle") Circle.render(); } lastFlag=f; }, 15000);
  loadLessons().then(function(){
    applyLang(); checkBadges(); Circle.init(); drawHome();
    if(Onboard.needed()) Onboard.show();
    ShareIn.init(); setTimeout(Upd.init,2500);
    if(lsGet("tampo_nick",null)&&!Safe.on()){ startRoom(); setTimeout(function(){ Watch.checkMine(); },3000); }
  }).catch(function(e){ console.error(e); applyLang(); });
})();
