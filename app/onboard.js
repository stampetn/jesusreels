/* ===== Theme verses, first-open welcome (13+ and language), About ===== */
/* EN: KJV (public domain, as the owner chose). TL: Ang Dating Biblia 1905 (public domain), the same text as the in-app reader. */
var THEME_VERSE = { ref:{en:"Proverbs 22:6 (KJV)",tl:"Kawikaan 22:6 (ADB 1905)"}, text:{en:"Train up a child in the way he should go: and when he is old, he will not depart from it.",tl:"Turuan mo ang bata sa daan na dapat niyang lakaran, at pagka tumanda man siya ay hindi niya hihiwalayan."} };
var HOUSE_VERSE = { ref:{en:"Joshua 24:15 (KJV)",tl:"Josue 24:15 (ADB 1905)"}, text:{en:"As for me and my house, we will serve the LORD.",tl:"Sa ganang akin at ng aking sangbahayan ay maglilingkod kami sa Panginoon."} };
Object.assign(S.en,{ obHi:"Welcome to "+APP.NAME+"!", obTag:"Buddy Watch: watch with a purpose. Plus Bible lessons, Buddy and a family circle. Free, no ads.", obAge:"I'm 13 or older", obKid:"I'm under 13", obKidMsg:"Please use "+APP.NAME+" with a parent or guardian. A parent can turn on Family Safe Mode in the Circle tab.", obParent:"I'm a parent setting this up", obLang:"Language", obGo:"Start Buddy Watch ▶",
  watchNowT:"Buddy Watch", watchNowB:"Watch with a purpose. Christian cartoons, worship and Bible videos, with Buddy and a verse on every video.", watchNowBtn:"▶ Watch now", aboutT:"About "+APP.NAME, aboutB:"A Jesus-centered, Bible-based app for everyone 13+, with families welcome. Lessons, verses and comfort are free forever. No ads.", aboutVids:"Videos are official embeds from their creators (YouTube, TikTok, Facebook). We never download or re-host them.", aboutTl:"Bible reader: WEB (World English Bible) and Ang Dating Biblia 1905, both public domain. Some Tagalog lesson wording is still being checked.", aboutPriv:"Privacy policy", aboutContact:"Contact", aboutVer:"Version", aboutBuddy:"Buddy is a helper who always points to Jesus and never speaks as Jesus. Buddy's motto: “He must increase, but I must decrease.” (John 3:30)" });
Object.assign(S.tl,{ obHi:"Maligayang pagdating sa "+APP.NAME+"!", obTag:"Buddy Watch: manood nang may layunin. May Bible lessons, si Buddy at family circle. Libre, walang ads.", obAge:"13 taong gulang o higit pa ako", obKid:"Wala pa akong 13", obKidMsg:"Gamitin ang "+APP.NAME+" kasama ang magulang o guardian. Puwedeng i-on ng magulang ang Family Safe Mode sa Circle tab.", obParent:"Magulang ako na nagse-set up", obLang:"Wika", obGo:"Simulan ang Buddy Watch ▶",
  watchNowT:"Buddy Watch", watchNowB:"Manood nang may layunin. Kristiyanong cartoons, worship at Bible videos, kasama si Buddy at may verse sa bawat video.", watchNowBtn:"▶ Manood ngayon", aboutT:"Tungkol sa "+APP.NAME, aboutB:"App na nakasentro kay Jesus at batay sa Bibliya, para sa lahat ng 13+, malugod ang mga pamilya. Libre habambuhay ang lessons, verses at pampalakas-loob. Walang ads.", aboutVids:"Ang mga video ay opisyal na embed mula sa mga creator (YouTube, TikTok, Facebook). Hindi namin ito dina-download o nire-rehost.", aboutTl:"Bible reader: WEB (World English Bible) at Ang Dating Biblia 1905, parehong public domain. Sinusuri pa ang ilang Tagalog na salita sa lessons.", aboutPriv:"Privacy policy", aboutContact:"Contact", aboutVer:"Bersyon", aboutBuddy:"Si Buddy ay katulong na laging nagtuturo kay Jesus at hindi kailanman nagsasalita bilang si Jesus. Motto ni Buddy: “Siya'y kinakailangang dumakila, nguni't ako'y kinakailangang bumaba.” (Juan 3:30, ADB 1905)" });
function themeVerseNode(vv, cls){ var q=el("div","quote "+(cls||"")); q.appendChild(document.createTextNode("“"+L2(vv.text)+"”")); q.appendChild(el("span","ref",L2(vv.ref))); return q; }
var Onboard = {
  needed: function(){ return !lsGet("tampo_onb",null); },
  show: function(){
    var o=el("div","onb"); o.id="onb"; var box=el("div","obox");
    var a=el("div","av anim big"); a.innerHTML=skinSvg(currentSkin()); box.appendChild(a);
    var h=el("h2",""), tg=el("p","mut"); box.appendChild(h); box.appendChild(tg);
    var vbox=el("div"); box.appendChild(vbox);
    var lr=el("div","obl"); var ll=el("span","mut"); lr.appendChild(ll); var be=el("button","btn","English"), bt=el("button","btn","Tagalog"); lr.appendChild(be); lr.appendChild(bt); lr.hidden=true; box.appendChild(lr); /* English only */
    var ages=el("div","obages"); var y=el("button","btn fire big"), p=el("button","btn"), k=el("button","btn"); ages.appendChild(y); ages.appendChild(p); ages.appendChild(k); box.appendChild(ages);
    var km=el("div","note"); km.hidden=true; box.appendChild(km);
    var draw=function(){ h.textContent=t("obHi"); tg.textContent=t("obTag"); vbox.innerHTML=""; vbox.appendChild(themeVerseNode(THEME_VERSE,"theme")); ll.textContent=t("obLang")+":"; be.classList.toggle("fire",lang==="en"); bt.classList.toggle("fire",lang!=="en"); y.textContent="✅ "+t("obAge")+" · "+t("obGo"); p.textContent="👨‍👩‍👧 "+t("obParent"); k.textContent=t("obKid"); km.textContent=t("obKidMsg"); };
    var setL=function(l){ lang="en"; try{ localStorage.setItem("tampo_lang",l); }catch(e){} applyLang(); draw(); };
    be.addEventListener("click",function(){ setL("en"); }); bt.addEventListener("click",function(){ setL("tl"); });
    var done=function(who){ lsSet("tampo_onb",{ts:Date.now(),who:who}); o.remove(); };
    y.addEventListener("click",function(){ done("13plus"); switchTab("watch"); });
    p.addEventListener("click",function(){ done("parent"); switchTab("watch"); });
    k.addEventListener("click",function(){ km.hidden=false; p.classList.add("fire"); });
    draw(); o.appendChild(box); document.body.appendChild(o);
  },
  about: function(){ openSheet(function(b){
    b.appendChild(el("h3","","ℹ️ "+t("aboutT"))); b.appendChild(themeVerseNode(THEME_VERSE,"theme")); b.appendChild(el("p","",t("aboutB"))); b.appendChild(el("p","note",t("aboutBuddy"))); b.appendChild(el("p","mut",t("aboutVids")));
    if(lang!=="en") b.appendChild(el("p","mut",t("aboutTl")));
    var r=el("div","row2"); var pv=el("button","btn",t("aboutPriv")); pv.addEventListener("click",function(){ openExternal(APP.PRIVACY); }); r.appendChild(pv);
    var fr=el("div","feedreset"); fr.appendChild(el("b","","🎛️ "+t("feedReset"))); fr.appendChild(el("div","mut",t("feedResetB")));
    var fb=el("button","btn",t("feedReset")); fb.addEventListener("click",function(){ Watch.resetFeed(); }); fr.appendChild(fb); b.appendChild(fr);
    var ct=el("button","btn",t("aboutContact")+": "+APP.SUPPORT); ct.addEventListener("click",function(){ copyText(APP.SUPPORT); }); r.appendChild(ct); b.appendChild(r);
    b.appendChild(el("div","mut",t("aboutVer")+" "+APP.VERSION));
  }); }
};
function drawWatchNow(){
  var home=$("#v-home"); var c=$("#watchNow"); if(!c){ c=el("div","card toon watchnow"); c.id="watchNow"; home.insertBefore(c, home.firstChild); }
  c.innerHTML=""; var row=el("div","wnrow"); var a=el("div","av anim"); a.innerHTML=skinSvg(currentSkin()); row.appendChild(a); var tx=el("div","tx"); tx.appendChild(el("b","",t("watchNowT"))); tx.appendChild(el("span","mut",t("watchNowB"))); row.appendChild(tx); c.appendChild(row);
  var go=el("button","btn fire big",t("watchNowBtn")); go.addEventListener("click",function(){ switchTab("watch"); }); c.appendChild(go);
  var ab=$("#aboutLink"); if(!ab){ ab=el("button","btn ghost"); ab.id="aboutLink"; home.appendChild(ab); ab.addEventListener("click",Onboard.about); } ab.textContent="ℹ️ "+t("aboutT");
}
