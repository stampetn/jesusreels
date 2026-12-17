/* ===== Tampo core: state, i18n, progress (XP/levels/streak/badges), Home (meter + Buddy), tabs, Safe Mode ===== */
var $ = function(s){ return document.querySelector(s); };
var lang = "en";   /* English only */
var level = 60, scanned = false, scanTimer = null, curTab = "watch", roomStarted = false;
function li(){ return 0; }
/* Child profiles (JesusReels+): progress, feed learning, walk journal, parent settings, saved videos and the weekly log are stored per profile.
 * The main profile uses the plain keys (so existing installs keep their data); other profiles use key@profileId. */
var PROFILE_KEYS = { tampo_prog:1, jesus_feed:1, jesus_walk:1, tampo_rx:1, jr_parent:1, jr_log:1, jr_saved:1 };
var PROFILE_ID = (function(){ try{ return localStorage.getItem("jr_prof")||"main"; }catch(e){ return "main"; } })();
function pk(k){ return PROFILE_ID!=="main" && PROFILE_KEYS[k] ? k+"@"+PROFILE_ID : k; }
function lsGet(k,d){ try{ var v=localStorage.getItem(pk(k)); return v?JSON.parse(v):d; }catch(e){ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(pk(k),JSON.stringify(v)); }catch(e){} }
function el(tag,cls,txt){ var e=document.createElement(tag); if(cls) e.className=cls; if(txt!==undefined&&txt!==null) e.textContent=txt; return e; }
function L2(o){ if(!o) return ""; if(typeof o==="string") return o; return o[lang]||o.en||""; }
function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var x=a[i]; a[i]=a[j]; a[j]=x; } return a; }
function verseTxt(id,l){ var v=V[id]; if(!v) return {ref:"",text:""}; return {ref:v[0],text:(l||lang)==="en"?v[1]:v[2]}; }
function hexId(){ var a=new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a,function(b){return ("0"+b.toString(16)).slice(-2);}).join(""); }
function deviceId(){ var d=lsGet("tampo_did",null); if(!d){ d=hexId(); lsSet("tampo_did",d); } return d; }
function apiUrl(p){ return APP.BASE + p; }

var S = { en:{
  tHome:"Home", tLearn:"Learn", tWatch:"Buddy Watch", tWatchS:"Watch", tCircle:"Circle", tRoom:"Room",
  sub:"Grow with Jesus, one small step a day",
  hello:"Hi! I'm Buddy, your coach. Slide the meter to show how your heart feels today. I'll check in 5 seconds after you stop.",
  scanning:"Buddy is reading your meter…",
  pickTopic:"What's behind it? Tap one:", recLesson:"Lesson for you: {t}", startLesson:"▶ Start lesson", talk:"💬 Talk to Buddy", pray:"🙏 Pray", chillMsg:"You're doing okay today. Let's grow a little with Jesus!",
  today:"Today's lesson", todayDone:"Done today ✓ Keep going?", min:"3-5 min", start:"Start", cont:"Continue",
  streakDays:"day streak", lvl:"Level", xp:"XP", review:"🔁 Review verses ({n})", reviewNone:"No verses due. 🙌",
  votd:"Verse of the day", badgeGot:"🏅 New badge: {b}", levelUp:"⭐ Level {n}! ", skinUnlocked:"New Buddy skin: {s}", xpPlus:"+{n} XP",
  chatTitle:"Talk to Buddy", chatPh:"Type how you feel…", chatHint:"Bible-based encouragement, not medical or counselling care.",
  sendBtn:"Send", amen:"Amen", close:"Close", cancel:"Cancel", save:"Save", ok:"OK",
  safeOn:"Family Safe Mode is on", pinTitle:"Parent PIN", pinAsk:"Enter the parent PIN", pinWrong:"Wrong PIN", pinSet:"Set a 4-6 digit parent PIN", pinAgain:"Enter it again", pinMismatch:"PINs don't match", parentOk:"Parent unlocked for 10 minutes",
  offline:"You're offline. Try again later.", copied:"Copied ✓", shareInvite:"Share",
  b_first_lesson:"First Lesson", b_streak7:"7-Day Streak", b_path_jesus:"Walked with Jesus", b_path_feelings:"Feelings God's Way", b_path_prayer:"Prayer Path", b_memory_master:"Memory Master", b_sharer:"Sharer", b_encourager:"Encourager", b_prayer_warrior:"Prayer Warrior", b_watcher:"Story Watcher",
  bd_first_lesson:"Finish a lesson", bd_streak7:"Learn 7 days in a row", bd_path_jesus:"Finish Walk with Jesus", bd_path_feelings:"Finish Feelings God's Way", bd_path_prayer:"Finish Learn to Pray", bd_memory_master:"Master 10 verses", bd_sharer:"A video you shared was approved", bd_encourager:"Send 3 encouragements", bd_prayer_warrior:"Pray 10 times for others", bd_watcher:"Answer 10 Buddy cards in Watch"
}, tl:{
  tHome:"Home", tLearn:"Aral", tWatch:"Buddy Watch", tWatchS:"Panood", tCircle:"Circle", tRoom:"Room",
  sub:"Lumago kay Jesus, isang maliit na hakbang araw-araw",
  hello:"Hi! Ako si Buddy, ang coach mo. I-slide ang meter para ipakita ang nararamdaman ng puso mo ngayon. Titingnan ko ito 5 segundo pagkatapos mong huminto.",
  scanning:"Binabasa ni Buddy ang meter mo…",
  pickTopic:"Ano ang dahilan? Pumili ng isa:", recLesson:"Lesson para sa iyo: {t}", startLesson:"▶ Simulan ang lesson", talk:"💬 Kausapin si Buddy", pray:"🙏 Magdasal", chillMsg:"Okay ka ngayon. Lumago pa tayo nang kaunti kay Jesus!",
  today:"Lesson ngayon", todayDone:"Tapos na ngayon ✓ Tuloy pa?", min:"3-5 min", start:"Simulan", cont:"Ituloy",
  streakDays:"araw na sunod-sunod", lvl:"Level", xp:"XP", review:"🔁 Balikan ang verses ({n})", reviewNone:"Walang verse na babalikan. 🙌",
  votd:"Verse ng araw", badgeGot:"🏅 Bagong badge: {b}", levelUp:"⭐ Level {n}! ", skinUnlocked:"Bagong Buddy skin: {s}", xpPlus:"+{n} XP",
  chatTitle:"Kausapin si Buddy", chatPh:"I-type ang nararamdaman mo…", chatHint:"Pampalakas-loob mula sa Bibliya, hindi medikal o counselling.",
  sendBtn:"Send", amen:"Amen", close:"Isara", cancel:"Kanselahin", save:"I-save", ok:"OK",
  safeOn:"Naka-on ang Family Safe Mode", pinTitle:"PIN ng magulang", pinAsk:"Ilagay ang PIN ng magulang", pinWrong:"Mali ang PIN", pinSet:"Maglagay ng 4-6 digit na PIN ng magulang", pinAgain:"Ulitin ang PIN", pinMismatch:"Hindi magkapareho ang PIN", parentOk:"Bukas para sa magulang nang 10 minuto",
  offline:"Offline ka. Subukan ulit mamaya.", copied:"Nakopya ✓", shareInvite:"I-share",
  b_first_lesson:"Unang Lesson", b_streak7:"7 Araw na Sunod", b_path_jesus:"Lumakad kasama si Jesus", b_path_feelings:"Damdamin sa Paraan ng Diyos", b_path_prayer:"Landas ng Panalangin", b_memory_master:"Memory Master", b_sharer:"Tagabahagi", b_encourager:"Tagapagpalakas-loob", b_prayer_warrior:"Mandirigma ng Panalangin", b_watcher:"Manonood ng Kuwento",
  bd_first_lesson:"Tapusin ang isang lesson", bd_streak7:"Mag-aral 7 araw nang sunod", bd_path_jesus:"Tapusin ang Lakad kasama si Jesus", bd_path_feelings:"Tapusin ang Damdamin sa Paraan ng Diyos", bd_path_prayer:"Tapusin ang Matutong Manalangin", bd_memory_master:"Makabisado ang 10 verse", bd_sharer:"Na-approve ang video na ibinahagi mo", bd_encourager:"Magpadala ng 3 pampalakas-loob", bd_prayer_warrior:"Magdasal nang 10 beses para sa iba", bd_watcher:"Sagutin ang 10 Buddy card sa Panood"
}};
function t(k){ if(S[lang][k]!==undefined) return S[lang][k]; if(S.en[k]!==undefined) return S.en[k]; if(T[lang]&&T[lang][k]!==undefined) return T[lang][k]; return (T.en&&T.en[k]!==undefined)?T.en[k]:k; }
function timeStr(d){ return d.toLocaleTimeString(lang==="en"?"en-US":"fil-PH",{hour:"numeric",minute:"2-digit"}); }
function avatar(extra){ var a=el("div","av"+(extra||"")); mascotInto(a); return a; }
var toastT; function toast(s){ var n=$("#toast"); n.textContent=s; n.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(function(){ n.classList.remove("show"); },3200); }
function danceAll(){ document.querySelectorAll(".anim").forEach(function(n){ n.classList.remove("dance"); void n.offsetWidth; n.classList.add("dance"); setTimeout(function(){ n.classList.remove("dance"); },3800); }); }
function buddyReact(){ document.querySelectorAll(".anim").forEach(function(n){ n.classList.remove("react"); void n.offsetWidth; n.classList.add("react"); setTimeout(function(){ n.classList.remove("react"); },3000); }); }
function copyText(s){ try{ navigator.clipboard.writeText(s).then(function(){ toast(t("copied")); }); }catch(e){} }
function nativeShare(){ var C=window.Capacitor; if(C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.Share) return C.Plugins.Share; if(navigator.share) return {share:function(o){ return navigator.share(o); }}; return null; }
function shareText(title,text,url){ var ns=nativeShare(); if(ns) ns.share({title:title,text:text,url:url}).catch(function(){}); else if(window.Watch&&Watch.shareSheet) Watch.shareSheet(title,text,url||""); else copyText(text+(url?" "+url:"")); }

/* ===== lessons ===== */
var LS = { paths:[], lessons:[], byId:{}, ready:false };
function loadLessons(){
  return fetch("lessons.json").then(function(r){ return r.json(); }).then(function(d){ LS.paths=d.paths; LS.lessons=d.lessons; d.lessons.forEach(function(x){ LS.byId[x.id]=x; }); LS.ready=true; });
}
function pathById(id){ for(var i=0;i<LS.paths.length;i++) if(LS.paths[i].id===id) return LS.paths[i]; return null; }

/* ===== progress: XP, levels, streak, badges ===== */
var P = lsGet("tampo_prog", null) || { xp:0, done:{}, streak:{last:0,n:0,best:0}, badges:{}, mem:{}, enc:0, prayers:0, cards:0, sharer:0, checkDay:0, path:"jesus", journal:{} };
["done","badges","mem","journal"].forEach(function(k){ if(!P[k]) P[k]={}; }); if(!P.streak) P.streak={last:0,n:0,best:0};
function saveP(){ lsSet("tampo_prog",P); }
function xpForLevel(n){ return 50*n*(n-1); }
function levelOf(xp){ var n=1; while(xpForLevel(n+1)<=xp) n++; return n; }
function streakNow(){ return P.streak.last>=phDayNum()-1 ? P.streak.n : 0; }
function touchStreak(){ var d=phDayNum(), s=P.streak; if(s.last===d) return false; s.n = s.last===d-1 ? s.n+1 : 1; s.last=d; s.best=Math.max(s.best||0,s.n); saveP(); checkBadges(); drawHeader(); return true; }
function addXP(n){
  var before=levelOf(P.xp); P.xp+=n; saveP(); var after=levelOf(P.xp);
  if(after>before){ var msg=fmt(t("levelUp"),{n:after}); Object.keys(SKINS).forEach(function(k){ if(SKINS[k].level===after) msg+=fmt(t("skinUnlocked"),{s:SKINS[k].lab[li()]}); }); setTimeout(function(){ toast(msg); danceAll(); },900); }
  drawHeader(); if(window.Circle&&Circle.syncProgress) Circle.syncProgress();
}
var BADGES = [["first_lesson","🌱"],["streak7","🔥"],["path_jesus","✝️"],["path_feelings","💛"],["path_prayer","🙏"],["memory_master","🧠"],["sharer","📣"],["encourager","🤝"],["prayer_warrior","🛡️"],["watcher","🎬"]];
function award(id){ if(P.badges[id]) return; P.badges[id]=Date.now(); saveP(); toast(fmt(t("badgeGot"),{b:t("b_"+id)})); P.xp+=25; saveP(); drawHeader(); }
function doneCount(path){ return Object.keys(P.done).filter(function(id){ return !path || (LS.byId[id]&&LS.byId[id].path===path); }).length; }
function mastered(){ return Object.keys(P.mem).filter(function(k){ return P.mem[k].box>=4; }).length; }
function checkBadges(){
  if(doneCount()>=1) award("first_lesson");
  if(streakNow()>=7) award("streak7");
  LS.paths.forEach(function(p){ if(p.lessons.length&&p.lessons.every(function(id){ return P.done[id]; })) award("path_"+p.id); });
  if(mastered()>=10) award("memory_master");
  if(P.sharer>=1) award("sharer");
  if(P.enc>=3) award("encourager");
  if(P.prayers>=10) award("prayer_warrior");
  if(P.cards>=10) award("watcher");
}
function countEnc(){ P.enc++; saveP(); checkBadges(); }
function countPrayer(){ P.prayers++; saveP(); checkBadges(); }

/* ===== Family Safe Mode (per device; PIN hash only) ===== */
var Safe = { s: lsGet("tampo_safe",{on:false}), until:0 };
function sha256hex(s){ return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function(b){ return Array.prototype.map.call(new Uint8Array(b),function(x){ return ("0"+x.toString(16)).slice(-2); }).join(""); }); }
Safe.on = function(){ return !!Safe.s.on; };
Safe.locked = function(){ return Safe.on() && Date.now()>Safe.until; };
Safe.cartoonsOnly = function(){ return Safe.on() && !!Safe.s.cartoons; };
Safe.apply = function(){
  document.body.classList.toggle("safe", Safe.on());
  if(Safe.on() && curTab==="room") switchTab("home");
  drawHeader();
};
Safe.pinSheet = function(title, cb){
  openSheet(function(b){
    b.appendChild(el("h3","","🔒 "+title));
    var i=el("input","field pin"); i.type="password"; i.inputMode="numeric"; i.maxLength=6; i.autocomplete="off"; b.appendChild(i);
    var e=el("div","mut"); e.style.minHeight="18px"; e.style.marginTop="6px"; b.appendChild(e);
    var r=el("div","row2"); r.style.marginTop="10px"; var ok=el("button","btn fire",t("ok")), cn=el("button","btn",t("cancel")); r.appendChild(ok); r.appendChild(cn); b.appendChild(r);
    cn.addEventListener("click",closeSheet);
    ok.addEventListener("click",function(){ var v=(i.value||"").trim(); if(!/^\d{4,6}$/.test(v)){ e.textContent=t("pinSet"); return; } cb(v,e); });
    setTimeout(function(){ i.focus(); },100);
  });
};
Safe.setup = function(done){
  Safe.pinSheet(t("pinSet"), function(p1){
    Safe.pinSheet(t("pinAgain"), function(p2,e){
      if(p1!==p2){ e.textContent=t("pinMismatch"); return; }
      var salt=hexId(); sha256hex(salt+"|"+p1).then(function(h){ Safe.s={on:true,salt:salt,hash:h,cartoons:false}; lsSet("tampo_safe",Safe.s); Safe.until=0; closeSheet(); Safe.apply(); toast("🛡️ "+t("safeOn")); if(done) done(); });
    });
  });
};
Safe.unlock = function(cb){
  if(!Safe.locked()){ cb(); return; }
  Safe.pinSheet(t("pinAsk"), function(p,e){
    sha256hex(Safe.s.salt+"|"+p).then(function(h){ if(h!==Safe.s.hash){ e.textContent=t("pinWrong"); return; } Safe.until=Date.now()+10*60000; closeSheet(); toast("🔓 "+t("parentOk")); cb(); });
  });
};
Safe.disable = function(){ Safe.unlock(function(){ Safe.s={on:false}; lsSet("tampo_safe",Safe.s); Safe.apply(); if(window.Circle) Circle.sendMode(); if(window.Watch) Watch.reload(); }); };
Safe.setCartoons = function(on){ Safe.unlock(function(){ Safe.s.cartoons=!!on; lsSet("tampo_safe",Safe.s); if(window.Watch) Watch.reload(); if(window.Circle) Circle.render(); }); };
/* external links: always the system browser; behind the PIN in Safe Mode */
function openExternal(url){
  var go=function(){ try{ var B=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Browser; if(B&&window.Capacitor.isNativePlatform()){ B.open({url:url}); return; } }catch(e){} window.open(url,"_blank","noopener"); };
  if(Safe.on()) Safe.unlock(go); else go();
}

/* ===== header + tabs ===== */
function drawHeader(){
  if(!document.getElementById("brand")) return;
  var n=APP.NAME, h=Math.ceil(n.length/2), b=$("#brand"); b.innerHTML=""; b.appendChild(el("span","ice",n.slice(0,h).toUpperCase())); b.appendChild(el("span","fire",n.slice(h).toUpperCase()));
  $("#hdrSub").textContent = Safe.on() ? "🛡️ "+t("safeOn") : t("lvl")+" "+levelOf(P.xp)+" · "+P.xp+" "+t("xp");
  $("#hdrStreak").textContent = "🔥 "+streakNow();
  mascotInto($("#hdrAv"));
}
/* ===== Dec 17e: strict single-audio kill switch. keep = "reels" | "series-player" | "series-preview" | "none" =====
 * Removing an iframe after pointing it at about:blank is the only reliable way to silence a YouTube embed that is still loading. */
/* ===== TA-19: soft teardown. On Android WebView / mobile Chrome, blanking or removing an UNMUTED, actively decoding
 * YouTube iframe mid audio buffer makes an audible pop/crackle. So: mute + pause first (postMessage), fade the iframe out
 * (poster stays visible underneath), then blank + remove after a ~100 ms buffer drain. <=120 ms keeps tab-switch checks clean. */
window.__jrSoftKill = function(fr, ms){
  if(!fr || fr.__jrDying) return;
  fr.__jrDying = true; try{ fr.classList.add("jr-dying"); }catch(e){}
  try{ var w=fr.contentWindow; if(w){
    w.postMessage(JSON.stringify({event:"command",func:"mute",args:[]}),"*");
    w.postMessage(JSON.stringify({event:"command",func:"pauseVideo",args:[]}),"*");
    w.postMessage(JSON.stringify({method:"setVolume",value:0}),"*");   /* Vimeo */
    w.postMessage(JSON.stringify({method:"pause"}),"*");
    w.postMessage({type:"mute","x-tiktok-player":true},"*"); w.postMessage({type:"pause","x-tiktok-player":true},"*");
  } }catch(e){}
  try{ fr.style.transition="opacity .08s linear"; fr.style.opacity="0"; fr.style.pointerEvents="none"; }catch(e){}
  setTimeout(function(){ try{ fr.src="about:blank"; }catch(e){} try{ fr.remove(); }catch(e){} }, ms==null?100:ms);
};
window.__jrKillMedia = function(keep){
  keep = keep || "none";
  function blank(fr){ window.__jrSoftKill(fr, 100); }
  if(keep!=="reels" && window.Watch){
    try{ clearTimeout(Watch.wdT); clearTimeout(Watch.sfT); }catch(e){}
    (Watch.items||[]).forEach(function(it){ if(it && it.type==="video"){ it.playing=false; it.framed=null; it.ready=false; if(it.node){ it.node.classList.remove("playing","loading"); } } });
    Array.prototype.forEach.call(document.querySelectorAll("#v-watch iframe, #wfeed iframe"), blank);
  }
  if(keep==="none-reels") return;
  if(keep!=="series-preview" && window.Series && Series.pv && Series.stopPreview) Series.stopPreview();
  if(keep!=="series-player"){
    if(window.Series && Series.player){ try{ Series.closePlayer(true); }catch(e){} }
    Array.prototype.forEach.call(document.querySelectorAll(".srp iframe"), blank);
  }
  if(keep!=="series-preview") Array.prototype.forEach.call(document.querySelectorAll("iframe.pv-fr, #v-series iframe, .sr-detail iframe"), blank);
};
function switchTab(id){
  if(id==="plus") return;   /* Build 9: "Share a video that blessed you" removed (broken) */
  if(id==="me") id="home";
  if(id==="discover") id="watch";   /* v1.0.14: Discover tab removed (search lives in the Reels top bar) */
  /* v1.0.14: only ONE player may ever make sound: a tab switch always closes the Series player first */
  if(window.Series&&Series.player){ try{ Series.closePlayer(true); }catch(e){} }
  if(id==="room"&&!APP.HEALING_ROOM) id="watch";   /* TA-22: Healing Room hidden for now -> old links / calls land on Reels */
  if(id==="room"&&Safe.on()) id="home";
  var prev=curTab; curTab=id;
  document.querySelectorAll(".view").forEach(function(v){ v.classList.toggle("on", v.id==="v-"+id); });
  document.querySelectorAll("#tabs button").forEach(function(b){ var tb=b.getAttribute("data-tab"); b.classList.toggle("on", tb===id || (tb==="me" && (id==="home"||id==="circle"||id==="room"))); });
  document.body.classList.toggle("watching", id==="watch");
  if(id!=="watch") window.__jrKillMedia(id==="series"?"series-preview":"none");
  else if(prev!=="watch") window.__jrKillMedia("reels");
  if(prev==="watch"&&id!=="watch"&&window.Watch) Watch.leave();
  /* TA-24: arriving on Reels clears any Series overlay / detail / sheet / scroll lock left behind, so swipes always work */
  if(id==="watch"&&window.Series&&Series.releaseReels) Series.releaseReels(prev!=="watch");
  if(id==="watch"&&window.Watch) Watch.enter();
  if(prev==="series"&&id!=="series"&&window.Series) Series.leave();
  if(id==="series"&&window.Series) Series.enter();
  if(id==="learn"&&window.Learn) Learn.render();
  if(id==="circle"&&window.Circle) Circle.render();
  if(id==="home"){ drawHome(); drawMeTop(); }
  if(id==="room") startRoom();
}
function startRoom(){ if(roomStarted||Safe.on()) return; roomStarted=true; Room.init(); drawChips(); Room.drawMode(); if(APP.HEALING_ROOM) $("#bellBtn").hidden=false; }   /* TA-22 */

/* ===== Home: meter + Buddy ===== */
function updateMeter(){
  if(!document.getElementById("lvNum")) return;
  var b=band(level);
  $("#lvNum").textContent=level; $("#lvLab").textContent=bandLabel(level); $("#lvEmoji").textContent=level>=61?"🔥":b.em;
  $("#range").setAttribute("aria-valuetext",level+"/120");
  var idx=Math.min(5,Math.floor((level-1)/20)); document.querySelectorAll("#ticks span").forEach(function(s,i){ s.classList.toggle("on",i===idx); });
  snowTint();
}
function drawTicks(){
  if(!document.getElementById("ticks")) return;   /* old Tampo home removed */ var tk=$("#ticks"); tk.innerHTML=""; BANDS.forEach(function(b){ tk.appendChild(el("span","",b.lab[li()])); }); }
function scheduleScan(){ clearTimeout(scanTimer); var sb=$("#scanBar"); sb.classList.remove("run"); void sb.offsetWidth; sb.classList.add("run"); $("#buddySay").textContent=t("scanning"); scanTimer=setTimeout(doScan,5000); }
var recTopic=null;
function topicForLevel(lv){ return lv>=81?"anger":lv>=61?"makeup":lv>=41?"ignored":lv>=21?"tired":null; }
function nextInTopic(tp){ var l=LS.lessons.filter(function(x){ return x.topic===tp; }); for(var i=0;i<l.length;i++) if(!P.done[l[i].id]) return l[i]; return l[0]||null; }
function doScan(){
  scanned=true; $("#scanBar").classList.remove("run");
  recTopic=topicForLevel(level); buddyReact(); drawBuddy();
  if(P.checkDay!==phDayNum()){ P.checkDay=phDayNum(); saveP(); addXP(5); }
  P.lastLv=level; saveP();
  if(window.Circle) Circle.checkin(level);
}
function drawBuddy(){
  if(!document.getElementById("buddySay")) return;   /* old Tampo home removed */
  var say=$("#buddySay"), row=$("#topicRow"), acts=$("#buddyActs"); say.innerHTML=""; row.innerHTML=""; acts.innerHTML="";
  mascotInto($("#buddyAv"));
  if(!scanned){ say.textContent=t("hello"); return; }
  var l=lang, lv=level, s=fmt(T[l].scan,{n:lv,l:bandLabel(lv,l)});
  var tp=recTopic?TOPIC_BY_ID[recTopic]:null, lesson=null;
  if(tp){
    lesson=nextInTopic(tp.id);
    say.appendChild(document.createTextNode(s+"\n\n"+tp.comfort[li()]+"\n\n"));
    var v=verseTxt(tp.v[0]); var vb=el("b","",v.ref+" "); say.appendChild(vb); say.appendChild(document.createTextNode("“"+v.text+"”"));
    if(lv>=80) say.appendChild(document.createTextNode("\n\n"+GENTLE[li()]));
  } else {
    lesson=nextLesson(P.path||"jesus");
    say.appendChild(document.createTextNode(T[l].scanCheer+" "+s+"\n\n"+t("chillMsg")+"\n\n"));
    var cv=verseTxt(pick(CHEER)); say.appendChild(el("b","",cv.ref+" ")); say.appendChild(document.createTextNode("“"+cv.text+"”"));
  }
  row.appendChild(el("span","mut",t("pickTopic")));
  CHIP_TOPICS.forEach(function(id){ var b=el("button",recTopic===id?"on":"",TOPIC_BY_ID[id].lab[li()]); b.addEventListener("click",function(){ recTopic=id; buddyReact(); drawBuddy(); }); row.appendChild(b); });
  if(lesson){ var st=el("button","btn fire",t("startLesson")); st.title=L2(lesson.title); st.addEventListener("click",function(){ Learn.open(lesson.id); }); acts.appendChild(st); acts.appendChild(el("span","mut",fmt(t("recLesson"),{t:L2(lesson.title)}))); }
  if(APP.JESUS_AI){ var tk=el("button","btn",t("talk")); tk.addEventListener("click",openChat); acts.appendChild(tk); }   /* TA-27: Jesus AI chat removed */
  var pr=el("button","btn",t("pray")); pr.addEventListener("click",function(){ prayerSheet("level"); }); acts.appendChild(pr);
}
function nextLesson(pathId){ var p=pathById(pathId); if(!p) return null; for(var i=0;i<p.lessons.length;i++) if(!P.done[p.lessons[i]]) return LS.byId[p.lessons[i]]; return LS.byId[p.lessons[p.lessons.length-1]]; }
function drawHome(){
  if(!document.getElementById("todayCard")) return;   /* old Tampo home cards removed */
  var hw=$("#homeWalk"); if(!hw){ hw=el("div"); hw.id="homeWalk"; var vh=$("#v-home"), tc0=$("#todayCard"); vh.insertBefore(hw, tc0); }
  hw.innerHTML="";
  if(window.Parent){ var asg=Parent.assign(), av=(asg.videos||[]), al=(asg.lessons||[]);
    if(av.length||al.length){ var ac=el("div","card assign"); ac.appendChild(el("h3","","📌 "+t("assignT")));
      al.forEach(function(id){ var l=LS.byId[id]; if(!l) return; var r=el("button","asg"); r.appendChild(el("span","","📖 "+L2(l.title))); r.addEventListener("click",function(){ Learn.open(id); }); ac.appendChild(r); });
      if(av.length){ var rv=el("button","asg"); rv.appendChild(el("span","","🎬 "+t("wTitle")+" ("+av.length+")")); rv.addEventListener("click",function(){ switchTab("watch"); }); ac.appendChild(rv); }
      hw.appendChild(ac); } }
  if(window.Walk) hw.appendChild(Walk.card());
  drawBuddy();
  var tc=$("#todayCard"); tc.innerHTML="";
  if(LS.ready){
    var p=pathById(P.path||"jesus")||LS.paths[0], ls=nextLesson(p.id), didToday=Object.keys(P.done).some(function(id){ return phDayNum(P.done[id])===phDayNum(); });
    var h=el("div","hrow"); h.appendChild(el("h3","","📖 "+t("today"))); h.appendChild(el("span","sp")); h.appendChild(el("span","chip ice",t("min"))); tc.appendChild(h);
    var lc=el("button","lessonCard"); lc.style.width="100%"; lc.style.textAlign="left";
    var ic=el("div","ico"); ic.appendChild(avatar()); ic.firstChild.style.width="40px"; ic.firstChild.style.height="40px"; lc.appendChild(ic);
    var tx=el("div","tx"); tx.appendChild(el("b","",L2(ls.title))); tx.appendChild(el("span","mut",ls.ref+" · "+L2(p.title)+" "+ls.n+"/"+p.lessons.length)); lc.appendChild(tx);
    lc.appendChild(el("span","btn fire",didToday?t("cont"):t("start")));
    lc.addEventListener("click",function(){ Learn.open(ls.id); }); tc.appendChild(lc);
    if(didToday) tc.appendChild(el("div","mut",t("todayDone")));
    var pb=el("div","bar"); pb.style.marginTop="8px"; var pi=el("i"); pi.style.width=Math.round(100*doneCount(p.id)/p.lessons.length)+"%"; pb.appendChild(pi); tc.appendChild(pb);
  }
  var sc=$("#statsCard"); sc.innerHTML="";
  var g=el("div","stats3"); [[ "🔥 "+streakNow(), t("streakDays")],["⭐ "+levelOf(P.xp), t("lvl")],["🏅 "+Object.keys(P.badges).length, "Badges"]].forEach(function(x){ var d=el("div"); d.appendChild(el("b","",x[0])); d.appendChild(el("span","",x[1])); g.appendChild(d); }); sc.appendChild(g);
  var lv=levelOf(P.xp), a=xpForLevel(lv), z=xpForLevel(lv+1); var xb=el("div","bar"); xb.style.marginTop="8px"; var xi=el("i"); xi.style.width=Math.round(100*(P.xp-a)/(z-a))+"%"; xb.appendChild(xi); sc.appendChild(xb);
  sc.appendChild(el("div","mut",P.xp+" / "+z+" "+t("xp")));
  var due=window.Learn?Learn.dueList().length:0; var rb=el("button","btn"+(due?" ice":""),due?fmt(t("review"),{n:due}):t("reviewNone")); rb.style.marginTop="8px"; rb.disabled=!due; rb.addEventListener("click",function(){ Learn.review(); }); sc.appendChild(rb);
  var vc=$("#votdCard"); vc.innerHTML=""; var vid=dailyVerseId(), v=verseTxt(vid);
  var vh=el("div","hrow"); vh.appendChild(el("h3","","✨ "+t("votd"))); vh.appendChild(el("span","sp"));
  var season=liturgical(), sea=SEASONS[season]; if(season!=="ordinary"&&sea) vh.appendChild(el("span","chip gold",sea.em+" "+sea.lab[li()]));
  var sg=simbangGabi(); if(sg&&sg.night) vh.appendChild(el("span","chip fire","⭐ Simbang Gabi "+sg.night+"/9"));
  vc.appendChild(vh); var vp=el("div"); vp.appendChild(el("span","vr",v.ref+" ")); vp.appendChild(document.createTextNode("“"+v.text+"”")); vc.appendChild(vp);
  var sh=el("button","btn",t("shareInvite")); sh.style.marginTop="8px"; sh.classList.add("unsafe-only"); sh.addEventListener("click",function(){ shareText(APP.NAME, v.ref+" “"+v.text+"” · "+APP.NAME, ""); }); vc.appendChild(sh);
}
function prayerSheet(k){
  openSheet(function(b){ var a=avatar(" anim"); a.style.width="64px"; a.style.height="64px"; a.style.margin="0 auto"; b.appendChild(a);
    b.appendChild(el("h3","","🙏 "+t("pray"))); var p=el("p","",PRAYER[k]?PRAYER[k][lang]:PRAYER.level[lang]); p.style.lineHeight="1.5"; b.appendChild(p);
    var am=el("button","btn fire big",t("amen")); am.addEventListener("click",function(){ closeSheet(); danceAll(); if(touchStreak()){} }); b.appendChild(am); });
}

/* ===== Talk to Buddy (Bible-100% fallback; optional AI at /ai) ===== */
var chatLog=[];
function callAI(text){
  if(!window.fetch) return Promise.resolve(null);
  var ctl=(typeof AbortController!=="undefined")?new AbortController():null; var to=setTimeout(function(){ if(ctl) ctl.abort(); },12000);
  return fetch(apiUrl("/ai"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:text,level:level,lang:lang,topic:(detectTopic(text)||{}).id}),signal:ctl?ctl.signal:undefined})
    .then(function(r){ clearTimeout(to); return r.ok?r.json():null; }).then(function(d){ return d&&typeof d.reply==="string"&&d.reply.trim()?d.reply.trim():null; }).catch(function(){ clearTimeout(to); return null; });
}
function openChat(){
  if(!APP.JESUS_AI) return;   /* TA-27: Jesus AI chat removed */
  openSheet(function(b){
    b.appendChild(el("h3","","💬 "+t("chatTitle")));
    var box=el("div","bchat"); b.appendChild(box);
    var draw=function(){ box.innerHTML=""; if(!chatLog.length) box.appendChild(el("div","bm b",T[lang].welcomeS||t("hello"))); chatLog.forEach(function(m){ box.appendChild(el("div","bm "+m.w,m.s)); }); box.scrollTop=box.scrollHeight; };
    draw();
    var row=el("div","cin"); row.style.marginTop="8px"; var i=el("input"); i.type="text"; i.maxLength=400; i.placeholder=t("chatPh"); var s=el("button","btn fire",t("sendBtn")); row.appendChild(i); row.appendChild(s); b.appendChild(row);
    b.appendChild(el("div","mut",t("chatHint")));
    var go=function(){ var txt=(i.value||"").trim(); if(!txt) return; i.value=""; chatLog.push({w:"u",s:txt}); draw(); var ty=el("div","bm b","…"); box.appendChild(ty);
      callAI(txt).then(function(ai){ ty.remove(); chatLog.push({w:"b",s:ai||getReply(txt,level,lang)}); draw(); }); };
    s.addEventListener("click",go); i.addEventListener("keydown",function(e){ if(e.key==="Enter") go(); });
  });
}

/* ===== Healing Room glue (room.js expects these) ===== */
var BTN_DEF = {talk:"bTalk",pray:"bPray",verse:"bVerse"};
function act(id){ if(id==="talk") openChat(); else if(id==="pray") prayerSheet("level"); else if(id==="verse"){ var v=verseTxt(band(level).v); toast("📖 "+v.ref+" “"+v.text+"”"); } }
function scrollDown(){ var m=$("#msgs"); if(m) m.scrollTop=m.scrollHeight; }
function syncSend(){ var s=$("#send"); if(s) s.classList.toggle("hot", !!($("#inp").value||"").trim()); }
function pushLocalUser(text){ Room.addLocal({who:"user",gen:function(){ return text; }}); }
function botSay(gen,opts,delay){ return new Promise(function(res){ setTimeout(function(){ var m={who:"bot",gen:gen}; if(opts) for(var k in opts) m[k]=opts[k]; Room.addLocal(m); res(); }, delay===undefined?600:delay); }); }
function cheerLocal(){ var v=verseTxt(pick(CHEER)); toast("🌈 "+v.ref+" “"+v.text+"”"); }
function drawChips(){
  var c=$("#chips"); if(!c) return; c.innerHTML="";
  var ch=el("button","","🌈 "+t("cheer")); ch.addEventListener("click",function(){ Room.cheer(); }); c.appendChild(ch);
  var boost=Room.boostUntil>Date.now();
  var en=el("button",boost?"boost":"",R[lang].encChip); en.addEventListener("click",function(){ Room.mode="encourage"; Room.drawMode(); $("#inp").focus(); }); c.appendChild(en);
  var bl=el("button",boost?"boost":"",R[lang].blessChip); bl.addEventListener("click",function(){ Room.mode="praise"; Room.drawMode(); $("#inp").focus(); }); c.appendChild(bl);
  CHIP_TOPICS.forEach(function(id){ var b=el("button","","🙏 "+TOPIC_BY_ID[id].lab[li()]); b.addEventListener("click",function(){ Room.postTopic(id); }); c.appendChild(b); });
}
function wireRoomComposer(){
  var inp=$("#inp"), lastTy=0;
  $("#send").addEventListener("click",function(){ Room.composerSend(inp.value); if(Room.mode==="encourage") countEnc(); });
  inp.addEventListener("keydown",function(e){ if(e.key==="Enter"){ e.preventDefault(); $("#send").click(); } });
  inp.addEventListener("input",function(){
    syncSend();
    if(Room.live()&&Room.me.nick&&Date.now()-lastTy>3000){ lastTy=Date.now(); Room.send({t:"typing"}); }
    var mb=$("#mentionBox"), m=inp.value.match(/@([\p{L}\p{N}_.-]*)$/u); mb.innerHTML=""; mb.classList.remove("on");
    if(m){ var q=m[1].toLowerCase(), names=["Buddy"]; (Room.people||[]).forEach(function(p){ if(p.nick&&p.nick!==Room.me.nick&&names.indexOf(p.nick)<0) names.push(p.nick); });
      names.filter(function(n){ return n.toLowerCase().indexOf(q)===0; }).slice(0,5).forEach(function(n){ var b=el("button","","@"+n); b.addEventListener("click",function(){ inp.value=inp.value.replace(/@[\p{L}\p{N}_.-]*$/u,"@"+n+" "); mb.classList.remove("on"); inp.focus(); }); mb.appendChild(b); });
      if(mb.children.length) mb.classList.add("on"); }
  });
  $("#plus").addEventListener("click",function(e){ e.stopPropagation(); var m=$("#roomMenu"); m.innerHTML="";
    [["🙂 "+(R[lang].stickers||"Stickers"),function(){ Room.stickerSheet(); }],["📖 "+t("mVerse"),function(){ Room.requireJoin(function(){ Room.versePicker(function(vid){ Room.post({kind:"verse",vid:vid}); countEnc(); }); }); }],["🔗 Invite",function(){ invite(); }],["📜 "+(R[lang].rules||"Rules"),function(){ Room.openRules(); }]].forEach(function(x){ var b=el("button","",x[0]); b.addEventListener("click",function(){ m.classList.remove("open"); x[1](); }); m.appendChild(b); });
    m.classList.toggle("open"); });
  document.addEventListener("click",function(e){ if(!e.target.closest("#roomMenu")) $("#roomMenu").classList.remove("open"); });
  $("#rulesBtn").addEventListener("click",function(){ Room.openRules(); });
  $("#bellBtn").addEventListener("click",function(){ Room.openBell(); });
}

/* ===== snow ===== */
var snow={cv:null,cx:null,fl:[],w:0,h:0,col:"255,255,255",last:0,raf:0};
function snowTint(){ var p=Math.max(0,(level-60)/60); snow.col=Math.round(235+20*p)+","+Math.round(245-110*p)+","+Math.round(255-200*p); }
function snowInit(){
  var cv=$("#snow"); snow.cv=cv; snow.cx=cv.getContext("2d");
  var low=(navigator.hardwareConcurrency||4)<=2 || (navigator.deviceMemory&&navigator.deviceMemory<=2);
  if(low) document.body.classList.add("lowfx");
  function size(){ snow.w=cv.width=window.innerWidth; snow.h=cv.height=window.innerHeight; }
  size(); window.addEventListener("resize",size);
  var N=low?0:Math.min(70,Math.round(snow.w*snow.h/9000));
  for(var i=0;i<N;i++) snow.fl.push({x:Math.random()*snow.w,y:Math.random()*snow.h,r:Math.random()*2.2+.8,s:Math.random()*.6+.35,d:Math.random()*Math.PI*2,a:Math.random()*.5+.35});
  function frame(ts){ snow.raf=requestAnimationFrame(frame); if(curTab==="watch") return; if(ts-snow.last<33) return; var dt=Math.min(3,(ts-snow.last)/16.7); snow.last=ts;
    var c=snow.cx; c.clearRect(0,0,snow.w,snow.h);
    for(var i=0;i<snow.fl.length;i++){ var f=snow.fl[i]; f.d+=.012*dt; f.y+=f.s*dt*1.1; f.x+=Math.sin(f.d)*.35*dt+.12*dt; if(f.y>snow.h+4){f.y=-4;f.x=Math.random()*snow.w;} if(f.x>snow.w+4)f.x=-4; c.beginPath(); c.fillStyle="rgba("+snow.col+","+f.a+")"; c.arc(f.x,f.y,f.r,0,6.283); c.fill(); } }
  if(N&&!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)) snow.raf=requestAnimationFrame(frame);
  document.addEventListener("visibilitychange",function(){ if(document.hidden) cancelAnimationFrame(snow.raf); else if(N){ snow.last=0; snow.raf=requestAnimationFrame(frame); } });
}

/* ===== language ===== */
function applyLang(){
  lang = "en"; document.documentElement.lang = "en";
  document.querySelectorAll("[data-i18n]").forEach(function(n){ n.textContent=t(n.getAttribute("data-i18n")); });
  document.querySelectorAll("[data-s]").forEach(function(n){ n.textContent=t(n.getAttribute("data-s")); });
  document.querySelectorAll("#lang button").forEach(function(b){ b.classList.toggle("on",b.getAttribute("data-l")===lang); });
  $("#send").textContent=t("sendBtn");
  drawTicks(); updateMeter(); drawHeader();
  if(curTab==="home") drawHome();
  if(window.Learn&&curTab==="learn") Learn.render();
  if(window.Watch) Watch.relabel();
  if(window.Circle&&curTab==="circle") Circle.render();
  if(roomStarted){ Room.drawLive(); Room.renderFeed(); Room.drawMode(); drawChips(); Room.tick(); Room.send({t:"lang",lang:lang}); }
}

/* ===== Me tab: profile + the things that used to crowd the header and the feed (relocated, not removed) ===== */
function drawMeTop(){
  /* Dec 16 cleanup: the Me tab keeps only JesusReels items. Removed: Buddy profile + streak/level/XP, Circle, Room,
   * prayer journal, Parent Mode, Buddy Shop, Notifications, and the old Tampo mood meter with the Buddy coach card. */
  var m=$("#meTop"); if(!m) return; m.innerHTML="";
  var prof=el("div","card meprof jrprof"); var row=el("div","merow");
  var a=el("img","jrlogo"); a.src="icons/icon-192.png"; a.alt="JesusReels"; row.appendChild(a);
  var tx=el("div","tx"); tx.appendChild(el("b","","JesusReels")); tx.appendChild(el("div","mut","Watch with a purpose. Christian videos with a Bible verse."));
  row.appendChild(tx); prof.appendChild(row); m.appendChild(prof);
  var list=el("div","card melist");
  var item=function(ic,label,fn){ var b=el("button","merowbtn"); b.appendChild(el("span","ic",ic)); b.appendChild(el("span","lb",label)); b.appendChild(el("span","ch","›")); b.addEventListener("click",fn); list.appendChild(b); };
  item("\ud83d\udcd6","Saved verses",function(){ switchTab("learn"); setTimeout(function(){ var b=document.querySelector("#learnBody .myverses, #learnBody [data-myv]"); if(b) b.scrollIntoView({behavior:"smooth"}); },300); });
  item("\u2139\ufe0f",t("aboutT"),function(){ Onboard.about(); });
  (function(){ var C=window.Capacitor; if(C&&C.isNativePlatform&&C.isNativePlatform()) return; var sa=(window.matchMedia&&(matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches))||navigator.standalone; if(sa) return;
    item("\ud83d\udcf2",t("a2hsMe"),function(){ openSheet(function(b){ b.appendChild(el("h3","",t("a2hsBtn"))); b.appendChild(el("p","",t("a2hsHow"))); }); }); })();
  m.appendChild(list);
  var bl=el("div","mut buildlbl","JesusReels "+APP.VERSION+" \u00b7 Build "+APP.VERSION_CODE); bl.style.textAlign="center"; bl.style.fontSize="11px"; bl.style.opacity=".6"; m.appendChild(bl);
}
Object.assign(S.en,{ tReels:"Reels", tDiscover:"Discover", tBible:"Bible", tMe:"Me", meParent:"Parent Mode", meBell:"Notifications", sAll:"{n} videos to watch", sHidden:"Search is turned off by a parent. Browse by topic:", bibleReader:"Bible reader", bibleMyV:"My Verses", a2hsMe:"Add to Home screen" });
Object.assign(S.tl,{ tReels:"Reels", tDiscover:"Tuklasin", tBible:"Bibliya", tMe:"Ako", meParent:"Parent Mode", meBell:"Mga abiso", sAll:"{n} video na mapapanood", sHidden:"Naka-off ang search ayon sa magulang. Pumili ng paksa:", bibleReader:"Bible reader", bibleMyV:"Aking mga Talata", a2hsMe:"Idagdag sa Home screen" });
