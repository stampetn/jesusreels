function jrReelsOff(){ return !document.body.classList.contains("watching") || !!(window.Series && (Series.player || Series.pv)); }
/* ===== Watch: curated vertical feed (official TikTok, YouTube-nocookie and Facebook plugin embeds only) with Buddy reactions + cards ===== */
Object.assign(S.en,{ wTitle:"Buddy Watch", wTag:"Watch with a purpose.", chAll:"✨ For you", chToons:"🎨 Kingdom Swipe", chFamily:"🛡️ Family list", wEmpty:"No videos here yet. Your family can add some from the Circle tab.", wEmptyAll:"Videos are coming soon. Meanwhile, here's a Buddy card!",
  credit:"Creator", report:"Report", verse:"Verse", sharedBy:"shared by {n}", story:"Bible story: {s}", tapPlay:"Tap to play",
  bcQuiz:"Buddy quiz", bcVerse:"Buddy verse", bcGame:"Memory mini game", bcStory:"Story check", openLesson:"📖 Open the lesson", amenXP:"Amen (+5 XP)", swipe:"Swipe up for more ↑", genQ:"Which word completes the verse?",
  subT:"Share a video that blessed you", subUrl:"TikTok, YouTube or Facebook video link", subVerse:"Bible verse (optional), e.g. John 3:16", subNote:"Why it blessed you (optional, 140 chars)", subSend:"Send for review", subInfo:"An admin checks every video before anyone sees it. Up to 3 a day.",
  subOk:"Thank you! Sent for review. 🙏", e_daily_limit:"You've shared 3 videos today. Try again tomorrow.", e_duplicate:"Someone already shared this video.", e_only_tiktok_or_youtube:"Only TikTok or YouTube links.", e_oembed_failed:"We couldn't check that video (private or embedding off).", e_note_blocked:"Please remove links or personal info from the note.", e_nickname_required:"Choose a nickname first (13+).", e_slow_down:"Slow down a bit and try again.",
  mineT:"My shared videos", st_pending:"⏳ Waiting for review", st_approved:"✅ Approved", st_rejected:"Not approved", st_hidden:"Hidden for review", sharerXP:"📣 Your video was approved! +50 XP", reported:"Thanks. We'll review it.", reasonT:"Why are you reporting this?",
  e_unsupported_link:"Only TikTok, YouTube or public Facebook video links.", e_facebook_not_public:"We couldn't open that Facebook video. Is it public?", fbHint:"Got this from Facebook? If it's a TikTok repost, paste the original TikTok link instead so the creator gets the credit. 🙏",
  rx_amen:"Amen", rx_pray:"Praying", rx_bless:"Blessed", rx_heart:"Heart", tkT:"Takeaways", tkPh:"What did God show you? (140 max)", tkSend:"Share", tkNone:"No takeaways yet. Be the first!", tkSafe:"Takeaways are hidden in Family Safe Mode.", e_too_long:"Keep it to 140 characters.", e_blocked_words:"Please keep it kind (no bad words, links or personal info).", e_already_shared:"You already shared a takeaway here.", e_empty:"Write something first.",
  block:"Block", blocked:"Blocked. You won't see their takeaways.", buddySays:"Buddy", tapMore:"tap for more", fbFail:"This Facebook video can't play inside the app.", fbOpen:"Watch on Facebook", fbTrouble:"Not loading?",
  hiT:"Hi, I'm Buddy! 👋", hiB:"Swipe up for more videos. After a few, I'll pop in with a quick Bible question. Your Tampo Meter and lessons are one tap away below.", hiMeter:"📊 Meter", hiLearn:"📚 Lessons", hiGo:"Let's watch ▶" });
Object.assign(S.tl,{ wTitle:"Buddy Watch", wTag:"Manood nang may layunin", chAll:"✨ Para sa iyo", chToons:"🎨 Kingdom Swipe", chFamily:"🛡️ Listahan ng pamilya", wEmpty:"Wala pang video dito. Puwedeng magdagdag ang pamilya mo mula sa Circle tab.", wEmptyAll:"Parating na ang mga video. Habang naghihintay, heto ang Buddy card!",
  credit:"Creator", report:"I-report", verse:"Verse", sharedBy:"ibinahagi ni {n}", story:"Kuwento sa Bibliya: {s}", tapPlay:"I-tap para i-play",
  bcQuiz:"Buddy quiz", bcVerse:"Buddy verse", bcGame:"Memory mini game", bcStory:"Tanong sa kuwento", openLesson:"📖 Buksan ang lesson", amenXP:"Amen (+5 XP)", swipe:"Mag-swipe pataas ↑", genQ:"Anong salita ang kukumpleto sa verse?",
  subT:"Ibahagi ang video na nagpala sa iyo", subUrl:"Link ng TikTok, YouTube o Facebook video", subVerse:"Verse (opsyonal), hal. Juan 3:16", subNote:"Bakit ka napagpala (opsyonal, 140 letra)", subSend:"Ipadala para i-review", subInfo:"Sinusuri ng admin ang bawat video bago makita ng iba. Hanggang 3 bawat araw.",
  subOk:"Salamat! Ipinadala para i-review. 🙏", e_daily_limit:"Nakapag-share ka na ng 3 video ngayon. Bukas ulit.", e_duplicate:"May nakapag-share na ng video na ito.", e_only_tiktok_or_youtube:"TikTok o YouTube lang.", e_oembed_failed:"Hindi namin ma-check ang video (private o naka-off ang embed).", e_note_blocked:"Alisin ang link o personal na info sa note.", e_nickname_required:"Pumili muna ng nickname (13+).", e_slow_down:"Dahan-dahan muna, subukan ulit.",
  mineT:"Mga video na ibinahagi ko", st_pending:"⏳ Hinihintay ang review", st_approved:"✅ Approved", st_rejected:"Hindi na-approve", st_hidden:"Nakatago para i-review", sharerXP:"📣 Na-approve ang video mo! +50 XP", reported:"Salamat. Susuriin namin.", reasonT:"Bakit mo ito ini-report?",
  e_unsupported_link:"TikTok, YouTube o pampublikong Facebook video lang.", e_facebook_not_public:"Hindi mabuksan ang Facebook video. Public ba ito?", fbHint:"Galing ba ito sa Facebook? Kung repost ito ng TikTok, i-paste ang orihinal na TikTok link para ma-credit ang creator. 🙏",
  rx_amen:"Amen", rx_pray:"Nagdarasal", rx_bless:"Pinagpala", rx_heart:"Puso", tkT:"Mga natutunan", tkPh:"Ano ang ipinakita sa iyo ng Diyos? (140 max)", tkSend:"Ibahagi", tkNone:"Wala pang natutunan dito. Ikaw na ang mauna!", tkSafe:"Nakatago ang mga natutunan sa Family Safe Mode.", e_too_long:"Hanggang 140 letra lang.", e_blocked_words:"Panatilihing mabait (walang mura, link o personal na info).", e_already_shared:"Nakapagbahagi ka na rito.", e_empty:"Magsulat muna.",
  block:"I-block", blocked:"Na-block. Hindi mo na makikita ang mga sinulat niya.", buddySays:"Buddy", tapMore:"i-tap para sa higit pa", fbFail:"Hindi mapatugtog ang Facebook video sa loob ng app.", fbOpen:"Panoorin sa Facebook", fbTrouble:"Ayaw mag-load?",
  hiT:"Hi, ako si Buddy! 👋", hiB:"Mag-swipe pataas para sa iba pang video. Paminsan-minsan, may maikling tanong ako tungkol sa Bibliya. Isang tap lang ang Tampo Meter at lessons sa ibaba.", hiMeter:"📊 Meter", hiLearn:"📚 Lessons", hiGo:"Manood na ▶" });

Object.assign(S.en,{ sndOff:"Tap for sound", sndOn:"Sound on" });
Object.assign(S.tl,{ sndOff:"I-tap para sa tunog", sndOn:"May tunog" });
var Watch = { feed:null, toons:null, items:[], active:-1, loaded:false, channel: lsGet("tampo_wch","all"), obs:null };
Watch.mode = function(){ if(Safe.on()) return Safe.cartoonsOnly() ? "cartoons" : "family"; return Watch.channel==="cartoons" ? "cartoons" : "all"; };
Watch.fetchFeed = function(){
  var local = fetch("cartoons.json").then(function(r){ return r.json(); }).then(function(d){ Watch.toons=(d.userVideos||[]).concat(d.videos||[]).map(function(v){ return Object.assign({bundled:true},v); }); }).catch(function(){ Watch.toons=[]; });
  var remote = fetch(apiUrl("/watch/api/feed")).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.videos){ Watch.feed=d.videos; Watch.boostN=d.taps||d.boosts||Watch.boostN||{}; if(d.popular) Watch.popular=d.popular; if(d.lq) Watch.lq=d.lq; Watch.hot=d.hot||[]; Watch.hotw=d.hotw||[]; lsSet("tampo_feed",d.videos.slice(0,120)); } }).catch(function(){});
  var clips = fetch(apiUrl("/watch/api/series/clips")).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&Array.isArray(d.clips)){ Watch.clipPromos=d.clips; lsSet("jr_clip_promos",d.clips); setTimeout(Watch.injectClips,1500); } }).catch(function(){});
  return Promise.all([local, remote, clips]).then(function(){ if(!Watch.feed) Watch.feed=lsGet("tampo_feed",null); if(!Watch.clipPromos) Watch.clipPromos=lsGet("jr_clip_promos",[]); });
};
Watch.sources = function(){
  var m=Watch.mode(), all=(Watch.feed&&Watch.feed.length)?Watch.feed:(Watch.toons||[]), toons=all.filter(function(v){ return v.channel==="cartoons"; });
  if(!toons.length) toons=(Watch.toons||[]).filter(function(v){ return v.channel==="cartoons"; });
  if(m==="cartoons") return Watch.rankFeed(toons);
  if(m==="family") return Watch.rankFeed((window.Circle?Circle.okVideos():[]).map(function(v){ return Object.assign({circle:true},v); }));
  var pool=all.filter(function(v){ return !(window.JRMulti && v && JRMulti.spam(v)); }).slice(); if(window.JRMulti) JRMulti.mixFeed(pool); var extra=window.Circle?Circle.okVideos().map(function(v){ return Object.assign({circle:true},v); }):[];
  extra.forEach(function(v){ if(!pool.some(function(x){ return x.id===v.id; })) pool.push(v); });
  return Watch.promoteHot(Watch.rankFeed(pool));
};
/* TA-20: community-boosted Reels (rolling 24h first, then 7d; server list d.hot / d.hotw) move near the top: slots 2 and 4 after any
 * owner pins, max 2, never one this device already watched, never two from the same creator. The rest of the For You order stays. */
Watch.promoteHot = function(list){ try{
  var H=(Watch.hot||[]).concat(Watch.hotw||[]); if(!H.length||!list||list.length<6) return list;
  var seen=(Watch.profile&&Watch.profile.seen)||{}, pick=[], who={};
  H.forEach(function(id){ if(pick.length>=2||seen[id]) return; var v=null; for(var i=0;i<list.length;i++) if(list[i]&&list[i].id===id){ v=list[i]; break; }
    if(!v||v.pinned) return; var c=Watch.creatorOf(v); if(c&&who[c]) return; who[c]=1; pick.push(v); });
  if(!pick.length) return list;
  var out=list.filter(function(v){ return pick.indexOf(v)<0; }), base=0; while(base<out.length&&out[base].pinned) base++;
  pick.forEach(function(v,i){ out.splice(Math.min(out.length,base+1+i*2),0,v); });
  return out;
}catch(e){ return list; } };
/* On-device "For You" ranking (feed-algo.js). Parent Mode topics are a hard filter inside it; assignments and owner pins come first. */
Watch.profile = lsGet("jesus_feed",null) || FeedAlgo.emptyProfile();
Watch.creatorOf = function(v){ return v.handle || v.author || v.authorUrl || ""; };
Watch.rankFeed = function(list){
  var items=list.filter(function(v){ return Parent.allows(v); }).map(function(v){ return { id:v.id, v:v, topics:tagsOf(v), creator:Watch.creatorOf(v), pinned:!!v.pinned, pinOrder:v.pinOrder, ts:v.ts||0, channel:v.channel, gq:(Watch.lq&&Watch.lq[v.id])||null }; });
  var lesson=null; try{ if(LS.ready){ var nl=nextLesson(P.path||"jesus"); lesson=nl?tagsOf(nl):null; } }catch(e){}
  var ranked=FeedAlgo.rank(items,{ profile:Watch.profile, parentTopics:Parent.active()?Parent.topics():null, assignedIds:Parent.assign().videos||[], popular:Watch.popular||{}, lessonTopics:lesson||[], allTopics:TOPIC_IDS });
  return ranked.map(function(x){ return x.v; });
};
/* ===== Learning feed: anonymous batched signals to POST /watch/api/signals (no device id, no account) ===== */
Watch.learnQ = [];
Watch.learnPush = function(t, v, extra){
  if(!v || v.circle) return;
  var e = { t:t, id:String(v.id).slice(0,40) }; if(extra) for(var k in extra) e[k]=extra[k];
  Watch.learnQ.push(e); if(Watch.learnQ.length>50) Watch.learnQ.splice(0, Watch.learnQ.length-50);
  if(!Watch.learnT) Watch.learnT=setTimeout(Watch.learnFlush, 15000);
};
Watch.learnFlush = function(){
  Watch.learnT=null; var q=Watch.learnQ.splice(0,50); if(!q.length) return;
  try{ fetch(apiUrl("/watch/api/signals"), { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ events:q }), keepalive:true }).catch(function(){}); }catch(e){}
};
document.addEventListener("visibilitychange", function(){ if(document.hidden) Watch.learnFlush(); });
window.addEventListener("pagehide", function(){ Watch.learnFlush(); });
Watch.signal = function(action, v){
  if(!v) return; Watch.profile=FeedAlgo.record(Watch.profile,{ action:action, topics:tagsOf(v), creator:Watch.creatorOf(v), id:v.id });
  clearTimeout(Watch.profT); Watch.profT=setTimeout(function(){ lsSet("jesus_feed",Watch.profile); },800);
  if(action==="view"||action==="complete"||action==="rewatch"||action==="share"||action==="like") Watch.learnPush(action==="rewatch"?"replay":action, v);
  if((action==="view"||action==="complete") && !v.circle && !v.bundled && !v.clip) fetch(apiUrl("/watch/api/pop"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id,k:action})}).catch(function(){});
};
Watch.resetFeed = function(){ Watch.profile=FeedAlgo.reset(); lsSet("jesus_feed",Watch.profile); toast(t("feedResetOk")); };
Watch.build = function(){
  if(Watch.S && Watch.S.active && Watch.S.active.list){ Watch.items=Watch.S.active.list.map(function(v){ return {type:"video",v:v}; }); return; }
  var vids=Watch.sources(), items=[], gap=3, since=0, k=0;
  vids.forEach(function(v){ items.push({type:"video",v:v}); since++; if(APP.FEED_BUDDY_CARDS && since>=gap){ items.push({type:"card",after:v,k:k++}); since=0; gap=gap===3?2:3; } });
  if(!vids.length) items.push({type:"empty"});
  else if(APP.FEED_BUDDY_CARDS) items.push({type:"card",after:vids[vids.length-1]||null,k:k++});
  try{ var badL=JSON.parse(localStorage.getItem("jr_unplayable")||"{}"); items=items.filter(function(x){ return !(x.type==="video"&&badL[x.v.id]); }); }catch(e){}
  try{ items=Watch.mixClips(items); }catch(e){}
  Watch.items=items;
};
/* ===== Clip-series parts in the main Reels feed (server picks them: /watch/api/series/clips; weak parts sink by themselves) =====
 * A promoted part plays like any Reel through the official embed with start/end, carries the same anonymous learning signals
 * under its stable id clip:<videoId>:<start>-<end>, and shows a gold "Part N of M" pill in the caption that opens its series. */
Watch.clipVideo = function(c){
  return { id:c.id, provider:"youtube", vidId:c.v, title:String(c.t||"").replace(/^part\s*\d+\s*[:.\-–]\s*/i,""), author:c.channel, handle:"", channel:"all", status:"approved",
    url:"https://www.youtube.com/watch?v="+encodeURIComponent(c.v)+"&t="+(c.start|0)+"s", thumb:"https://i.ytimg.com/vi/"+encodeURIComponent(c.v)+"/hqdefault.jpg",
    clip:{ start:c.start, end:c.end, sid:c.sid, n:c.n, m:c.m, series:c.series, best:!!c.best } };
};
/* Dec 17g: church clip parts that arrive after the feed already rendered are spliced in below the current Reel (no jump, no restart) */
Watch.injectClips = function(){ try{
  if(!Watch.items||!Watch.items.length||(Watch.S&&Watch.S.active)||!(Watch.clipPromos||[]).length) return;
  if(Watch.items.some(function(x){ return x.v&&x.v.clip; })) return;
  var f=document.getElementById("wfeed"); if(!f) return; var cut=Math.max(0,Watch.active)+2; if(cut>=Watch.items.length) return;
  var head=Watch.items.slice(0,cut), tail=Watch.mixClips(Watch.items.slice(cut)); if(tail.length===Watch.items.length-cut) return;
  Watch.items=head.concat(tail);
  Watch.items.forEach(function(it,i){ if(!it.node){ var s=el("div","slide"); it.node=s; s.setAttribute("data-vid",it.v.id); Watch.videoSlide(s,it.v); var nx=null; for(var k=i+1;k<Watch.items.length;k++){ if(Watch.items[k].node&&Watch.items[k].node.parentNode===f){ nx=Watch.items[k].node; break; } } f.insertBefore(s,nx); if(Watch.obs) Watch.obs.observe(s); } it.node.setAttribute("data-i",i); });
}catch(e){} };
Watch.clipOff = function(it){ return it&&it.v&&it.v.clip ? it.v.clip.start : 0; };
Watch.mixClips = function(items){
  var P=Watch.clipPromos||[]; if(!P.length || Watch.mode()!=="all" || (window.Parent&&Parent.active&&Parent.active())) return items;
  var seen=(Watch.profile&&Watch.profile.seen)||{}, have={}; items.forEach(function(x){ if(x.type==="video") have[x.v.id]=1; });
  var fresh=P.filter(function(c){ return !have[c.id] && !seen[c.id]; }), old=P.filter(function(c){ return !have[c.id] && seen[c.id]; });
  var pool=fresh.concat(old).slice(0,14); if(!pool.length) return items;
  var out=[], vids=0, gap=(pool[0]&&(pool[0].hot||pool[0].featured))?3:4, last="";   /* TA-20: a boosted / featured church clip lands near the top */
  items.forEach(function(x){ out.push(x); if(x.type!=="video") return; vids++;
    if(vids>=gap && pool.length){ var k=0; while(k<pool.length-1 && pool[k].sid===last) k++; var c=pool.splice(k,1)[0]; last=c.sid; out.push({type:"video", v:Watch.clipVideo(c)}); vids=0; gap=gap===4?6:7; } });
  return out;
};
Watch.clipPill = function(m, v){
  if(!v||!v.clip) return; var c=v.clip;
  var b=el("button","clippill"); b.appendChild(el("span","cpn","Part "+c.n+"/"+c.m)); b.appendChild(el("b","","Watch Full Series \u203A")); b.setAttribute("aria-label","Watch the full series: "+(c.series||"")+", part "+c.n+" of "+c.m);
  try{ if(window.Series && Series.isNewId && Series.isNewId(c.sid)) b.insertBefore(el("span","cpnew","NEW"), b.firstChild); }catch(x){}
  b.addEventListener("click",function(e){ e.stopPropagation(); try{ Watch.learnPush("series", {id:v.vidId}, {s:c.sid, done:false}); }catch(x){} if(window.Series&&Series.play) Series.play(c.sid, c.n-1, "feed"); });
  m.insertBefore(b, m.firstChild);
  if(c.series) m.appendChild(el("div","clipfrom","From \u201C"+c.series+"\u201D"));
};
Watch.render = function(){
  var f=$("#wfeed"); if(Watch.obs) Watch.obs.disconnect(); f.innerHTML=""; Watch.active=-1; Watch.build();
  Watch.obs=new IntersectionObserver(function(es){ es.forEach(function(e){
      var j=+e.target.getAttribute("data-i");
      if(e.isIntersecting&&e.intersectionRatio>=0.6){ if(jrReelsOff()) return; Watch.setActive(j); return; }
      if(j===Watch.active && e.intersectionRatio<0.85){ var it=Watch.items[j]; if(it&&it.type==="video"&&it.framed){ if(window.JRMulti && JRMulti.native(it.v.provider)) Watch.dropFrame(it); Watch.cmd(it,"pause"); if(it.v.provider==="youtube") Watch.cmd(it,"mute"); } }   /* swipe started: silence the old player right away */
    }); },{root:f,threshold:[0,0.15,0.4,0.6,0.85,1]});
  Watch.items.forEach(function(it,i){ var s=el("div","slide"+(it.type!=="video"?" bcard":"")); s.setAttribute("data-i",i); it.node=s; if(it.type==="video") s.setAttribute("data-vid",it.v.id);
    if(it.type==="video") Watch.videoSlide(s,it.v); else if(it.type==="card") Watch.cardSlide(s,it); else Watch.emptySlide(s);
    f.appendChild(s); Watch.obs.observe(s); });
  Watch.relabel();
  Watch.greet=false;   /* no welcome popup over the Reels feed (TikTok-style) */
};
/* Autoplay: the active card plays by itself, always starting MUTED (browsers and the Android WebView block autoplay with sound).
 * The user taps "Tap for sound" once; that choice is remembered for the session (Watch.sound) and later cards start with sound.
 * Facebook has no playback API in its plugin, so for Facebook "pause" = unload the iframe, and a sound change = reload it. */
/* Build 9 sound (Dec 16): default UNMUTED. The user's mute choice is remembered locally (jr_sound = on/off).
 * Native Android app: WebView allows autoplay with sound, so the first video starts with sound.
 * Plain web/PWA: browsers block unmuted autoplay, so start muted and the first tap anywhere unlocks sound for the session
 * (unless the user chose muted). If a player still refuses unmuted autoplay, fall back to muted + one Tap for sound. */

/* ===== 1.0.11 remote diagnostics: anonymous player events, batched to POST /api/diag (no ids, no IP stored) ===== */
Watch.diagQ = []; Watch.diagSid = Math.random().toString(36).slice(2, 8);
Watch.diag = function(ev, detail, who){
  try{
    var it = Watch.items && Watch.items[Watch.active];
    Watch.diagQ.push({ t: Date.now(), ev: String(ev).slice(0,24), d: detail==null ? undefined : String(detail).slice(0,80), who: who ? String(who).slice(0,24) : undefined,
      nat: !!Watch.isNative, ver: (window.APP && APP.VERSION) || "", snd: !!Watch.sound, blk: !!Watch.soundBlocked, unl: !!Watch.appUnlocked,
      vid: it && it.v ? String(it.v.id).slice(0,40) : undefined, muted: it ? it.mutedNow : undefined, playing: it ? !!it.playing : undefined, vis: document.visibilityState });
    if (Watch.diagQ.length > 60) Watch.diagQ.splice(0, Watch.diagQ.length - 60);
    if (!Watch.diagT) Watch.diagT = setTimeout(Watch.diagFlush, 4000);
  }catch(e){}
};
Watch.diagFlush = function(){
  Watch.diagT = null; var q = Watch.diagQ.splice(0, 60); if (!q.length) return;
  try{ fetch(apiUrl("/api/diag"), { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ sid: Watch.diagSid, events: q }), keepalive: true }).catch(function(){}); }catch(e){}
};
document.addEventListener("visibilitychange", function(){ Watch.diag("visibility", document.visibilityState); });
window.addEventListener("pagehide", function(){ Watch.diagFlush(); });
Watch.isNative = (function(){ try{ var C=window.Capacitor; return !!(C&&C.isNativePlatform&&C.isNativePlatform()); }catch(e){ return false; } })();
Watch.soundPref = (function(){ try{ return localStorage.getItem("jr_sound"); }catch(e){ return null; } })();
/* 1.0.11: the installed app also starts MUTED and waits for one real tap (the muted badge) before sound, like the browser.
   Unmuted autoplay without a gesture played ~1 s and was then re-muted/paused by the player on the owner's phone. */
Watch.appUnlocked = false;
Watch.sound = Watch.isNative ? false : (Watch.soundPref ? Watch.soundPref==="on" : false);
Watch.nativeWantsSound = !!Watch.isNative && Watch.soundPref !== "off";
Watch.webUnlocked = false;
Watch.soundBlocked = !!Watch.nativeWantsSound;   /* 1.0.11: app first open shows the "Tap for sound" badge */
Watch.saveSoundPref = function(){ try{ localStorage.setItem("jr_sound", Watch.sound?"on":"off"); }catch(e){} Watch.soundPref = Watch.sound?"on":"off"; };
Watch.unlockWebSound = function(){
  if(Watch.isNative){ return; }   /* native: unlock only from the badge tap (a tap inside the YouTube iframe never reaches us) */
  if(Watch.webUnlocked) return;
  Watch.webUnlocked = true; Watch.unlockAt = Date.now();   /* 1.0.10: the unlocking tap must not also pause the video */
  if(Watch.soundPref==="off") return;
  if(!Watch.sound){ Watch.sound = true; Watch.soundBlocked=false; var it=Watch.items[Watch.active]; if(it&&it.type==="video"){ if(it.v.provider==="facebook"){ Watch.dropFrame(it,true); Watch.ensureFrame(it,true); } else Watch.applySound(it); Watch.cmd(it,"play"); } Watch.syncSoundBtns(); }
};
["pointerdown","touchend","click","keydown"].forEach(function(ev){ document.addEventListener(ev, function(){ Watch.unlockWebSound(); }, {capture:true, passive:true}); });
Watch.soundFallback = function(it){
  if(!Watch.sound || !it) return;   /* 1.0.10: also when it IS playing but stuck muted (was: bailed out if playing) */
  Watch.sound=false; Watch.soundBlocked=true;
  if(it.v.provider==="facebook"){ Watch.dropFrame(it,true); Watch.ensureFrame(it,true); } else { Watch.applySound(it); Watch.cmd(it,"play"); }
  Watch.syncSoundBtns();
};
Watch.embedUrl = function(v, auto){
  var muted = !Watch.sound;
  if(v.provider==="facebook") return "https://www.facebook.com/plugins/video.php?href="+encodeURIComponent(v.url)+"&show_text=false&autoplay="+(auto?"true":"false")+(muted?"&mute=1":"")+"&allowfullscreen=true";
  if(window.JRMulti && JRMulti.has(v.provider)) return JRMulti.embed(v, auto, muted);
  if(v.provider==="tiktok") return "https://www.tiktok.com/player/v1/"+encodeURIComponent(v.vidId)+"?autoplay="+(auto?1:0)+(muted?"&muted=1":"")+"&music_info=1&description=1&rel=0&controls=1&loop=1";
  return "https://www.youtube-nocookie.com/embed/"+encodeURIComponent(v.vidId)+"?playsinline=1&rel=0&modestbranding=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&enablejsapi=1&autoplay="+(auto?1:0)+"&mute="+(muted?1:0)+"&vq=hd1080&hd=1"+(v.clip?"&start="+Math.floor(v.clip.start)+"&end="+Math.floor(v.clip.end):"")+"&origin="+encodeURIComponent(location.origin);
};
Watch.cmd = function(it, what, args, who){ if((what==="play"||what==="playVideo"||what==="unMute") && jrReelsOff()) return; if(!it||it.v.provider==="facebook") return; if(what!=="seekTo") Watch.diag("cmd", what+(args?" "+JSON.stringify(args):"")+(Watch.items[Watch.active]===it?"":" [neighbour]"), who || (Watch.cmdWho||"")); var fr=it.node&&Watch.ifr(it.node); if(!fr||!fr.contentWindow) return; try{
  if(window.JRMulti && JRMulti.has(it.v.provider)){ JRMulti.cmd(fr, it.v.provider, what, args); return; }
  if(it.v.provider==="tiktok") fr.contentWindow.postMessage(what==="seekTo"?{type:"seekTo",value:args,"x-tiktok-player":true}:{type:what,"x-tiktok-player":true},"*");
  else { var w=fr.contentWindow;
    if(!fr.ytListening){ fr.ytListening=true; w.postMessage(JSON.stringify({event:"listening",id:1,channel:"widget"}),"*"); }   /* YouTube IFrame API: subscribe so commands are accepted */
    var func={play:"playVideo",pause:"pauseVideo",mute:"mute",unMute:"unMute",setVolume:"setVolume",setPlaybackQuality:"setPlaybackQuality"}[what]||what;
    w.postMessage(JSON.stringify({event:"command",func:func,args:args||[]}),"*"); } }catch(e){} };
/* Sound on the active YouTube player: unMute + full volume (or mute). Repeated shortly after, in case the player was still loading. */
Watch.ytSound = function(it, on){
  if(!it||it.v.provider!=="youtube") return;
  var tok=(it.sndTok=(it.sndTok||0)+1);
  var send=function(){
    if(it.sndTok!==tok) return;                                   /* a newer sound command replaced this one */
    var active=Watch.items[Watch.active]===it;
    if(on){
      if(!active || !Watch.sound) return;                         /* never unmute a player that is no longer active / wanted */
      Watch.cmd(it,"unMute"); Watch.cmd(it,"setVolume",[100]);   /* full volume: never lower unless levelling a loud clip */
    } else Watch.cmd(it,"mute");
  };
  send(); setTimeout(send,400); setTimeout(send,1200);
};
/* Highest quality the embed allows (best-effort; YouTube may ignore it, but a full-size player gets high quality anyway). */
Watch.ytQuality = function(it){ if(it&&it.v.provider==="youtube"){ Watch.cmd(it,"setPlaybackQuality",["highres"]); } };
/* TA-19: the iframe of a slide that is still alive (a soft-killed one is .jr-dying for ~100 ms while its audio drains). */
Watch.ifr = function(node){ if(!node) return null; var fs=node.querySelectorAll("iframe"); for(var k=0;k<fs.length;k++){ if(!fs[k].__jrDying) return fs[k]; } return null; };
Watch.ensureFrame = function(it, auto){ if(jrReelsOff()) return;
  if(!it||it.type!=="video") return; var s=it.node; if(Watch.ifr(s)) return;
  var fr=document.createElement("iframe"); fr.src=Watch.embedUrl(it.v,auto); it.framed={auto:!!auto,sound:!!Watch.sound}; s.classList.add("loading");
  fr.addEventListener("load",function(){ setTimeout(function(){ s.classList.remove("loading"); var pp=s.querySelector(".poster"); if(pp) pp.classList.remove("shimmer"); },1200); });
  fr.addEventListener("load",function(){
    if(it.v.provider==="vimeo" && window.JRMulti) JRMulti.vimeoListen(fr);
    if(it.v.provider==="youtube"){ try{ fr.contentWindow.postMessage(JSON.stringify({event:"listening",id:1,channel:"widget"}),"*"); fr.ytListening=true; }catch(e){} setTimeout(function(){ Watch.ytQuality(it); },600); }
    if(auto && Watch.items[Watch.active]===it){ Watch.applySound(it); Watch.cmd(it,"play"); setTimeout(function(){ if(Watch.items[Watch.active]===it && !it.playing) Watch.cmd(it,"play"); },900); }
    else if(it.v.provider!=="facebook"){ Watch.cmd(it,"pause"); }   /* cued neighbour: loaded but paused */
    if(window.JRMulti && JRMulti.native(it.v.provider) && auto){ setTimeout(function(){ if(!fr.isConnected) return; it.playing=true; if(Watch.items[Watch.active]===it) s.classList.add("playing"); },1500); }   /* Dailymotion/Rumble send no state: reveal shortly after load */
    if(it.v.provider==="facebook" && auto){ setTimeout(function(){ if(!fr.isConnected) return; it.playing=true; if(Watch.items[Watch.active]===it) s.classList.add("playing"); },1500); }   /* Facebook sends no state: reveal the player shortly after it loads */
  }); fr.setAttribute("allow","autoplay; encrypted-media; picture-in-picture; fullscreen"); fr.setAttribute("allowfullscreen",""); fr.setAttribute("referrerpolicy","strict-origin-when-cross-origin"); fr.title=it.v.title||"video"; fr.classList.add("vf"); if(it.v.provider==="facebook") fr.classList.add("fbf");
  s.insertBefore(fr, s.firstChild);
  /* TA-19: fallback fade-in (~1400 ms) if the player never reports PLAYING, so a working video is never left hidden behind its poster */
  fr.__jrBorn=Date.now(); clearTimeout(it.revealT); (function fb(){ it.revealT=setTimeout(function(){ if(!fr.isConnected || fr.__jrDying) return; if(!(auto && Watch.items[Watch.active]===it && !jrReelsOff())) return;
    if(it.v.provider==="youtube" && !it.playing) return;   /* YouTube: poster stays until PLAYING */   /* YouTube: keep the poster until it really plays */
    it.playing=true; s.classList.add("playing"); },1400); })();
  if(it.v.provider==="facebook"){ var loaded=false; fr.addEventListener("load",function(){ loaded=true; }); fr.addEventListener("error",function(){ Watch.fbFallback(it); }); setTimeout(function(){ if(!loaded&&fr.isConnected) Watch.unplayable(it,"fb_load_timeout"); },9000); }
};
/* Build 9: a video that can't play inside the app (Facebook blocked / not embeddable, removed, embed error) is never shown as a dead card
 * and never offers an exit link: it is skipped quietly and reported so the server stops serving it. */
Watch.unplayable = function(it, why){
  if(!it||it.type!=="video"||it.unplayable) return; it.unplayable=true;
  try{ var bad=JSON.parse(localStorage.getItem("jr_unplayable")||"{}"); bad[it.v.id]=Date.now(); localStorage.setItem("jr_unplayable",JSON.stringify(bad)); }catch(e){}
  try{ fetch(apiUrl("/watch/api/unplayable"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:it.v.id,why:String(why||"").slice(0,40)})}).catch(function(){}); }catch(e){}
  if(Watch.items[Watch.active]!==it){ Watch.dropFrame(it); return; }
  var idx=Watch.items.indexOf(it), next=-1;
  for(var k=idx+1;k<Watch.items.length;k++){ if(Watch.items[k].type==="video"&&!Watch.items[k].unplayable){ next=k; break; } }
  if(next<0) for(var k2=idx-1;k2>=0;k2--){ if(Watch.items[k2].type==="video"&&!Watch.items[k2].unplayable){ next=k2; break; } }
  it.node.style.display="none"; Watch.dropFrame(it);
  if(next>=0 && Watch.items[next].node){ Watch.items[next].node.scrollIntoView(); Watch.setActive(next); }
};
Watch.fbFallback = function(it){ Watch.unplayable(it,"facebook"); };
Watch.dropFrame = function(it){ if(it&&it.node){ var fr=Watch.ifr(it.node); if(fr){ if(window.__jrSoftKill) window.__jrSoftKill(fr, 100); else { try{ fr.src="about:blank"; }catch(x){} fr.remove(); } } it.framed=null; it.playing=false; it.node.classList.remove("playing"); var p=it.node.querySelector(".poster"), b=it.node.querySelector(".play"); if(p) p.style.display=""; if(b) b.style.display=""; } };
Watch.setActive = function(i){
  if(i===Watch.active) return; var prev=Watch.items[Watch.active]; if(prev&&prev.type==="video"){ Watch.cmd(prev,"pause"); Watch.savePos(prev); }
  if(prev&&prev.type==="video"&&Watch.activeSince){ var dwell=(Date.now()-Watch.activeSince)/1000;
    if(dwell<3) Watch.signal("skip",prev.v); else if(dwell>=20) Watch.signal("complete",prev.v);
    try{ var pct=Math.min(1, dwell/(prev.dur>5?prev.dur:45)); if(dwell<2) Watch.learnPush("skip", prev.v, {p:pct}); else if(dwell<20) Watch.learnPush("watch", prev.v, {p:pct}); else Watch.learnPush("watch", prev.v, {p:pct}); }catch(e){}
    try{ var frac=Math.min(1,dwell/45); Watch.sessSignal(prev.v, dwell<2 ? -1.5 : (dwell<3 ? -0.6 : (dwell>=20 ? 1.2 : 0.2+frac))); }catch(e){}
    var sn0=(Watch.profile.seen||{})[prev.v.id]; if(sn0&&sn0.n>1&&dwell>=8) Watch.signal("rewatch",prev.v);
    if(dwell>=3){ Watch.profile=FeedAlgo.record(Watch.profile,{ action:"watch", secs:dwell, topics:tagsOf(prev.v), creator:Watch.creatorOf(prev.v), id:prev.v.id }); clearTimeout(Watch.profT); Watch.profT=setTimeout(function(){ lsSet("jesus_feed",Watch.profile); },800); }
  }
  var cur=Watch.items[i]; Watch.activeSince=Date.now();
  var pb=document.querySelector("#wprog i"); if(pb&&Watch.items.length){ var nv=Watch.items.filter(function(x){ return x.type==="video"; }).length, seen=Watch.items.slice(0,i+1).filter(function(x){ return x.type==="video"; }).length; pb.style.width=(nv?Math.round(100*seen/nv):0)+"%"; }
  if(cur&&cur.type==="video") Watch.signal("view",cur.v);
  clearTimeout(Watch.wdT);
  if(cur&&cur.type==="video") Watch.wdT=setTimeout(function(){ if(Watch.items[Watch.active]===cur && !cur.playing && cur.v.provider!=="youtube") Watch.unplayable(cur,"no_playback"); if(Watch.items[Watch.active]===cur && !cur.playing && cur.v.provider==="youtube" && cur.framed){ Watch.cmd(cur,"play"); } },12000);
  Watch.scrubBind(cur);
  try{ Watch.flushBoosts(); }catch(e){} Watch.active=i; setTimeout(function(){ try{ Watch.syncTabPP(); }catch(e){} },0); Watch.maxSeen=Math.max(Watch.maxSeen||0, i); try{ Watch.rerankUpcoming(); }catch(e){}
  /* TA-19: swipe-settle debounce. Silence every non-active player right away, but mount/preload/tear down players only
   * ~130 ms after the swipe settles, so a fast fling glides across crisp posters instead of spawning + killing decoders. */
  Watch.items.forEach(function(it,j){ if(it.type!=="video" || j===i || !it.framed) return;
    if(window.JRMulti && JRMulti.native(it.v.provider)){ Watch.dropFrame(it); return; }
    Watch.cmd(it,"pause"); if(it.v.provider==="youtube") Watch.cmd(it,"mute"); it.playing=false; it.node.classList.remove("playing"); });
  clearTimeout(Watch.settleT);
  Watch.settleT=setTimeout(function(){ Watch.settleT=null; Watch.applyPool(); }, Watch.settledOnce ? 130 : 0); Watch.settledOnce=true;
};
Watch.applyPool = function(){
  if(jrReelsOff()) return; var i=Watch.active; var cur=Watch.items[i]; if(!cur) return;
  var low=document.body.classList.contains("lowfx"); i=Watch.active;
  /* Player pool: keep the previous video and the next 2 videos' players loaded (cued, paused). Destroy players further away. */
  var vids=Watch.items.map(function(x,j){ return x.type==="video"?j:-1; }).filter(function(j){ return j>=0; });
  var pos=vids.indexOf(i); var keep={};
  if(pos>=0){ [pos-1,pos,pos+1,pos+2].forEach(function(k){ if(k>=0&&k<vids.length) keep[vids[k]]=1; }); } else { keep[i]=1; }
  var prevVid=-1, nextVids=[];
  if(pos>=0){ if(pos>0) prevVid=vids[pos-1]; nextVids=vids.slice(pos+1,pos+3); }
  Watch.items.forEach(function(it,j){
    if(it.type!=="video") return;
    if(j===i){ Watch.activateFrame(it); return; }
    if(it.framed){ if(window.JRMulti && JRMulti.native(it.v.provider)){ Watch.dropFrame(it); return; } Watch.cmd(it,"pause"); if(it.v.provider==="youtube") Watch.cmd(it,"mute"); it.playing=false; it.node.classList.remove("playing"); }   /* never two players playing or audible */
    if(!keep[j] || (low && j!==prevVid && nextVids.indexOf(j)<0)){ Watch.dropFrame(it); return; }
    if(low && j!==nextVids[0]) return;
    if(!Watch.ifr(it.node)) Watch.preloadFrame(it);
  });
  Watch.syncSoundBtns();
};
/* Load (or restart) the active card's player with autoplay. */
Watch.activateFrame = function(it){ if(jrReelsOff()) return;
  if(curTab!=="watch" || (window.Series&&Series.player)) return;   /* v1.0.14: never start a Reel while Series (or another tab) is showing */
  var fr=it.node&&Watch.ifr(it.node);
  var pv=it.v.provider;
  if(fr && it.framed && !it.framed.auto && pv==="youtube" && !it.ready){ Watch.dropFrame(it); fr=null; }   /* 1.0.10: cued preload never got ready -> fresh autoplay player */
  else if(fr && it.framed && it.framed.sound===!!Watch.sound && !it.framed.auto && pv!=="facebook" && pv!=="tiktok"){ it.framed.auto=true; Watch.applySound(it); Watch.cmd(it,"play"); setTimeout(function(){ Watch.cmd(it,"play"); },700); }   /* YouTube preloaded: reuse the loaded player (fast, no reload) */
  else if(fr && (!it.framed || (!it.framed.auto && (pv==="facebook")))) Watch.dropFrame(it,true);   /* Facebook preloaded without autoplay: rebuild once with autoplay */
  fr=it.node&&Watch.ifr(it.node);
  if(fr){ Watch.applySound(it); Watch.resumePos(it); Watch.cmd(it,"play"); }
  else Watch.ensureFrame(it,true);
  if(it.playing) it.node.classList.add("playing");   /* poster stays visible until the player reports PLAYING */
};
Watch.preloadFrame = function(it){ if(jrReelsOff()) return;
  var fr=it.node&&Watch.ifr(it.node);
  if(fr){ Watch.cmd(it,"pause",null,"preload"); if(it.v.provider==="youtube") Watch.cmd(it,"mute",null,"preload"); return; }   /* keep the loaded player; paused + muted */
  Watch.ensureFrame(it,false);
};
Watch.applySound = function(it){ if(!it||it.type!=="video") return; var on=!!Watch.sound && Watch.items[Watch.active]===it && !Watch.bgPaused;   /* only the active, visible player may make sound */
  if(it.v.provider==="youtube") Watch.ytSound(it, on); else if(it.v.provider==="vimeo") Watch.cmd(it,"setVolume", on?1:0); else if(it.v.provider==="tiktok") Watch.cmd(it, on?"unMute":"mute"); };
Watch.toggleSound = function(){
  Watch.sound=!Watch.sound; Watch.soundBlocked=false; Watch.webUnlocked=true; Watch.saveSoundPref(); var it=Watch.items[Watch.active];
  if(it&&it.type==="video"){
    if(it.v.provider==="facebook"){   /* Facebook has no playback API: rebuild inside this tap (a user gesture) with mute=0 / mute=1 */
      var keepTap=it.fbTapped; it.fbTapped=true; Watch.dropFrame(it,true); Watch.ensureFrame(it,true); it.fbTapped=true;
      var fo=it.node.querySelector(".fbtap"); if(fo) fo.remove();
    }
    else Watch.applySound(it);   /* YouTube/TikTok: unMute (+ setVolume) inside this user gesture, no reload */
  }
  Watch.syncSoundBtns();
};
Watch.syncSoundBtns = function(){ document.body.classList.toggle("jr-muted", !Watch.sound && !Watch.soundBlocked); document.body.classList.toggle("jr-needsunmute", !!Watch.soundBlocked && !Watch.sound); };
Watch.videoSlide = function(s, v){
  var p=el("div","poster"); var th=v.thumb||(v.provider==="youtube"&&v.vidId?"https://i.ytimg.com/vi/"+encodeURIComponent(v.vidId)+"/hqdefault.jpg":"");
  if(th){ p.style.backgroundImage="url('"+String(th).replace(/'/g,"%27")+"')"; p.classList.add("thumb"); } else { p.classList.add("grad"); }
  s.appendChild(p);
  var sb=el("div","sndbadge","🔇"); sb.setAttribute("role","button"); sb.setAttribute("aria-label","Unmute"); sb.addEventListener("click",function(e){ e.stopPropagation(); if(Watch.sound) return; Watch.appUnlocked=true; Watch.diag("unlock","badge"); Watch.sound=true; Watch.soundBlocked=false; Watch.webUnlocked=true; Watch.saveSoundPref(); var a=Watch.items[Watch.active]; if(a&&a.type==="video"){ if(a.v.provider==="facebook"){ Watch.dropFrame(a,true); Watch.ensureFrame(a,true); } else { Watch.applySound(a); Watch.cmd(a,"play"); } } Watch.syncSoundBtns(); }); s.appendChild(sb);   /* badge shows only while muted; tapping it unmutes (our own small badge, not over player controls) */   /* 1.0.10: no sound icon; badge shows only while muted */
  /* 1.0.10 compliance: NO overlay/tap layer over the YouTube iframe (YouTube API rules: never cover or block the player, its logo or ads).
     Taps are handled by the player itself / the IFrame API state; our controls live outside the player chrome. */
  /* caption: ONE verse line (tap = reader) above a bold title and a small handle/source line */
  var m=el("div","meta");
  var vs=Watch.verseOf(v);
  if(vs&&vs.ref){ var vl=el("button","vline"); vl.appendChild(el("span","vref","📖 "+vs.ref)); vl.appendChild(el("span","vtxt","“"+vs.text+"”"));
    vl.addEventListener("click",function(e){ e.stopPropagation(); if(Bible.parse(vs.ref)) Bible.open(vs.ref); }); m.appendChild(vl); }
  m.appendChild(el("b","vtitle",v.title||""));
  var src=(v.provider==="tiktok"?"TikTok":v.provider==="facebook"?"Facebook":(window.JRMulti&&JRMulti.label(v.provider))||"YouTube");
  var nm=function(x){ return String(x||"").toLowerCase().replace(/^@/,"").replace(/[^a-z0-9]/g,""); };
  var who=(v.handle&&v.author&&nm(v.handle)===nm(v.author))?(v.handle.charAt(0)==="@"?v.handle:"@"+v.handle):(v.handle||"")+(v.author&&v.author!==v.handle?(v.handle?" · ":"")+v.author:"");
  var hl=el("div","vhandle"); hl.appendChild(el("span","vh-n",(who?who+" · ":"")+src));
  m.appendChild(hl);
  /* Dec 17g: the chunky gold creator pill is gone. A subtle "Related ›" chip on the handle line opens Related & More from @Creator. */
  try{ if(window.Series && Series.openRelated && v.channel!=="cartoons"){ var rc=el("button","vrel","Related ›"); rc.setAttribute("aria-label","Related videos and more from "+(v.author||v.handle||"this creator"));
    rc.addEventListener("click",function(e){ e.stopPropagation(); e.preventDefault(); Series.openRelated(v); }); ["touchstart","touchend","pointerdown","pointerup"].forEach(function(n){ rc.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); }); hl.appendChild(rc); } }catch(x){}
  if(v.clip) Watch.clipPill(m, v);
  try{ if(window.JRTrends) JRTrends.tag(m, v); }catch(x){}   /* TA-20: tiny Trending tag in the caption (never over the player) */
  if(v.channel==="cartoons"&&v.story) m.appendChild(el("div","sb","🎨 "+fmt(t("story"),{s:L2(v.story)})));
  if(v.sharedBy||v.nick) m.appendChild(el("div","sb",fmt(t("sharedBy"),{n:v.sharedBy||v.nick})));
  s.appendChild(m);
  m.classList.add("compact"); m.addEventListener("click",function(e){ if(e.target.closest(".vline")) return; m.classList.toggle("compact"); });
  /* right rail: Heart (tap = Heart, long-press = Amen / Praying / Blessed), Takeaway, Share, Save, more (Creator, Report) */
  var side=el("div","side");
  Watch.heartRail(side, v);
  var sh=el("button","rb"); sh.innerHTML="<span class=ri><svg viewBox='0 0 24 24' width='24' height='24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7'/><path d='M16 6l-4-4-4 4'/><path d='M12 2v13'/></svg></span>"; sh.setAttribute("aria-label","Share"); sh.addEventListener("click",function(){ Watch.hap(8); Watch.signal("share",v); try{ Watch.sessSignal(v, 1.0); }catch(e){} Watch.shareVideo(v); }); side.appendChild(sh);
  var mo=el("button","rb"); mo.innerHTML="<span class=ri><svg viewBox='0 0 24 24' width='24' height='24' fill='currentColor'><circle cx='5' cy='12' r='2'/><circle cx='12' cy='12' r='2'/><circle cx='19' cy='12' r='2'/></svg></span>"; mo.setAttribute("aria-label","More"); mo.addEventListener("click",function(){ Watch.hap(8); Watch.moreMenu(v); }); side.appendChild(mo);
  if(window.JRFull) JRFull.feedButton(side, s, v);   /* full screen (fullscreen.js): in the right action column, not on the player */
  if(window.Parent&&Safe.on()) side.appendChild(Parent.assignBtn("videos",v.id,"pinbtn side"));
  s.appendChild(side);
  /* double-tap = Heart burst */
  var lastTap=0;
  s.addEventListener("click",function(e){ if(e.target.closest("button,a,.meta")) return; var now=Date.now();
    if(now-lastTap<300){ clearTimeout(s._tapT); Watch.burst(s,e); Watch.hap(15); Watch.react(v,"heart",true); lastTap=0; }
    else { lastTap=now; clearTimeout(s._tapT); var unlockedHere = Watch.unlockAt && now-Watch.unlockAt<600; s._tapT=setTimeout(function(){ if(lastTap!==now) return; if(unlockedHere) return; if(Watch.soundBlocked && !Watch.sound){ Watch.sound=true; Watch.soundBlocked=false; Watch.webUnlocked=true; Watch.saveSoundPref(); var a=Watch.items[Watch.active]; if(a&&a.type==="video"){ Watch.applySound(a); Watch.cmd(a,"play"); } Watch.syncSoundBtns(); Watch.flashIcon(s,"🔊"); return; } Watch.togglePause(s,v); },300); } });
};
Watch.flashIcon = function(s, txt){ var f=el("div","pp flash",txt); s.appendChild(f); setTimeout(function(){ f.remove(); },700);
};
Watch.burst = function(s, e){ var h=el("div","burst","❤️"); var r=s.getBoundingClientRect(); h.style.left=((e.clientX||r.left+r.width/2)-r.left)+"px"; h.style.top=((e.clientY||r.top+r.height/2)-r.top)+"px"; s.appendChild(h); setTimeout(function(){ h.remove(); },900); };
/* Real reaction counts only (server). Tap Heart toggles; long-press opens the other reactions. */
Watch.react = function(v, k, onlyOn){
  if(v.clip){   /* clip-series part: hearts stay on this device; the like still feeds the anonymous learning signals */
    var mn=(Watch.rxMine[v.id]||[]).slice(), on=mn.indexOf(k)<0; if(onlyOn&&!on) return;
    if(on) mn.push(k); else mn=mn.filter(function(x){ return x!==k; }); Watch.rxMine[v.id]=mn; lsSet("tampo_rx",Watch.rxMine);
    v.rx=v.rx||{}; v.rx[k]=Math.max(0,(v.rx[k]||0)+(on?1:-1));
    document.querySelectorAll('[data-vid="'+v.id+'"] .rb.heart').forEach(function(b){ Watch.paintHeart(b,v); });
    if(on){ Watch.signal("like",v); try{ Watch.sessSignal(v, 1.0); }catch(e){} }
    return;
  }
  if(v.bundled&&!Watch.feed){ toast(t("offline")); return; }
  var mine=(Watch.rxMine[v.id]||[]); if(onlyOn && mine.indexOf(k)>=0) return;
  fetch(apiUrl("/watch/api/react"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id,k:k})}).then(function(r){ return r.json(); }).then(function(j){
    if(!j.ok){ toast(t("e_"+j.error)!=="e_"+j.error?t("e_"+j.error):t("offline")); return; }
    v.rx=j.rx; Watch.rxMine[v.id]=j.mine; lsSet("tampo_rx",Watch.rxMine);
    document.querySelectorAll('[data-vid="'+v.id+'"] .rb.heart').forEach(function(b){ Watch.paintHeart(b,v); });
    if(j.on){ Watch.signal("like",v); try{ Watch.sessSignal(v, 1.0); }catch(e){} if(P.rxDay!==phDayNum()){ P.rxDay=phDayNum(); saveP(); addXP(2); } }
  }).catch(function(){ toast(t("offline")); });
};
/* Dec 17: Amen Boost (TA-23: unlimited taps, see engage.js). Originally: tap up to 7x per clip: floating golden icons rise along the right rail, live +1..+7 combo, soft haptics,
 * golden halo at 7x. Press-and-hold opens a compact faith tray. Boosts are batched (~650 ms debounce, flushed on swipe / hide) to WatchHub. */
Watch.boostN = Watch.boostN || {};
Watch.bMine = (function(){ try{ return JSON.parse(localStorage.getItem("jr_boost")||"{}")||{}; }catch(e){ return {}; } })();
Watch.bq = {};
Watch.boostMine = function(id){ return Watch.bMine[id]||0; };
Watch.saveBMine = function(){ try{ var ks=Object.keys(Watch.bMine); if(ks.length>400) ks.slice(0,ks.length-400).forEach(function(k){ delete Watch.bMine[k]; }); localStorage.setItem("jr_boost", JSON.stringify(Watch.bMine)); }catch(e){} };
Watch.fmtN = function(n){ return n>=1e6?(Math.round(n/1e5)/10)+"M":n>=1e4?Math.round(n/1e3)+"K":n>=1e3?(Math.round(n/100)/10)+"K":String(n); };
Watch.paintHeart = function(b, v){ var hearted=(Watch.rxMine[v.id]||[]).indexOf("heart")>=0, mine=Watch.boostMine(v.id); var bn=Watch.boostN[v.id]||0, hn=((v.rx||{}).heart)||0, n=bn||hn;
  b.classList.toggle("on", hearted||mine>0); b.classList.toggle("halo", mine>=10); if(window.JREngage) JREngage.setLevel(b, mine); b.querySelector(".ri").textContent=(hearted||mine>0)?"❤️":"🤍";
  b.querySelector("small").textContent=n>0?Watch.fmtN(n):"Amen"; b.setAttribute("aria-label","Amen boost"+(n>0?" ("+n+")":"")+(mine?", your combo "+mine+"×":"")); };
Watch.paintBoost = function(v){ document.querySelectorAll('[data-vid="'+v.id+'"] .rb.heart').forEach(function(b){ Watch.paintHeart(b,v); }); };
Watch.BOOST_ICONS = { amen:["✝️","💛","✨","🕊️","❤️"], pray:["🙏","✨","💛"], fire:["🔥","✨","💛"], peace:["🕊️","✨","💛"] };
/* TA-23: unlimited Amen taps. Particles rise in a clipped rail-only layer (pointer-events:none); combo + milestone pop beside the rail. */
Watch.fxHost = function(b){ var s=b.closest(".slide"); if(!s) return null; var h=s.querySelector(":scope > .jr-railfx"); if(!h){ h=el("div","jr-railfx"); s.appendChild(h); } return h; };
Watch.floaters = function(b, k, count){ var h=Watch.fxHost(b); if(!h||!window.JREngage) return; var hr=h.getBoundingClientRect(), br=b.getBoundingClientRect();
  JREngage.particles(h, br.left-hr.left+br.width/2, br.top-hr.top+10, k==="amen"?"heart":k, count, 120); };
Watch.combo = function(b, n, m){ var s=b.closest(".slide"); if(!s||!window.JREngage) return; var sr=s.getBoundingClientRect(), br=b.getBoundingClientRect();
  var x=Math.max(8, br.left-sr.left-74), y=br.top-sr.top+6; JREngage.combo(s, x, y, n);
  if(m){ JREngage.celebrate(s, m, Math.max(8, br.left-sr.left-118), Math.max(8, br.top-sr.top-40)); } };
Watch.boostTap = function(b, v, k){ k=k||"amen"; var prev=Watch.boostMine(v.id), mine=prev+1;
  if(window.JREngage) JREngage.springPop(b); else { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
  Watch.bMine[v.id]=mine; Watch.saveBMine(); Watch.boostN[v.id]=(Watch.boostN[v.id]||0)+1;
  if(mine===1 && (Watch.rxMine[v.id]||[]).indexOf("heart")<0){ try{ Watch.react(v,"heart",true); }catch(e){} }
  var m=window.JREngage?JREngage.milestone(prev,mine):null;
  Watch.floaters(b,k,m?10:3); Watch.combo(b,mine,m);
  Watch.queueBoost(v,k); Watch.paintBoost(v); };
/* ~1.2 s throttle (not debounce) so long tap streaks still sync, in small batches that never hit the rate limit */
Watch.queueBoost = function(v,k){ var q=Watch.bq[v.id]||(Watch.bq[v.id]={v:v,n:0,k:k}); q.n++; q.k=k; if(!Watch.bqT) Watch.bqT=setTimeout(Watch.flushBoosts,1200); };
Watch.flushBoosts = function(){ clearTimeout(Watch.bqT); Watch.bqT=null; var q=Watch.bq; Watch.bq={}; Object.keys(q).forEach(function(id){ var e=q[id]; var n=Math.min(60,e.n||0);
  if(n && e.v.clip && e.v.clip.sid){ try{ fetch(apiUrl("/watch/api/sboost"),{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:e.v.clip.sid,n:n})}).catch(function(){}); }catch(x){} return; }   /* a clip's Amen lifts its whole series */
  if(!n||e.v.clip||e.v.bundled||e.v.circle) return;
  fetch(apiUrl("/watch/api/boost"),{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:id,n:n,k:e.k})}).then(function(r){ return r.json(); }).then(function(j){
    if(j&&j.ok){ var tot=typeof j.taps==="number"?j.taps:j.boosts; if(typeof tot==="number"){ Watch.boostN[id]=Math.max(Watch.boostN[id]||0, tot+((Watch.bq[id]||{}).n||0)); Watch.paintBoost(e.v); } } }).catch(function(){}); }); };
document.addEventListener("visibilitychange",function(){ if(document.hidden){ try{ Watch.flushBoosts(); }catch(e){} } });
Watch.FAITH = [["amen","✝️","Amen"],["pray","🙏","Praying"],["fire","🔥","Fire Word"],["peace","🕊️","Peace"]];
Watch.faithTray = function(b, v){ var s=b.closest(".slide"); if(!s) return; Watch.closeTray(); var sr=s.getBoundingClientRect(), br=b.getBoundingClientRect();
  var tr=el("div","ftray"); tr.setAttribute("role","menu"); tr.style.right=(sr.right-br.left+8)+"px"; tr.style.bottom=Math.max(8,sr.bottom-br.bottom)+"px";
  Watch.FAITH.forEach(function(x){ var o=el("button","fopt"); o.type="button"; o.setAttribute("data-k",x[0]); o.appendChild(el("span","e",x[1])); o.appendChild(el("b","",x[2]));
    o.addEventListener("click",function(e){ e.stopPropagation(); Watch.closeTray(); if(x[0]==="amen"||x[0]==="pray"){ try{ Watch.react(v,x[0],true); }catch(er){} } Watch.boostTap(b,v,x[0]); }); tr.appendChild(o); });
  tr.addEventListener("click",function(e){ e.stopPropagation(); });
  s.appendChild(tr); Watch.trayEl=tr; Watch.hap(14);
  setTimeout(function(){ document.addEventListener("pointerdown",Watch._trayOut,true); },0); Watch.trayT=setTimeout(Watch.closeTray,6000); };
Watch._trayOut = function(e){ if(Watch.trayEl && !Watch.trayEl.contains(e.target)) Watch.closeTray(); };
Watch.closeTray = function(){ clearTimeout(Watch.trayT); document.removeEventListener("pointerdown",Watch._trayOut,true); if(Watch.trayEl){ Watch.trayEl.remove(); Watch.trayEl=null; } };
Watch.heartRail = function(side, v){
  var b=el("button","rb heart amenb"); b.innerHTML="<span class=ri>🤍</span><small></small><i class=haura></i>"; Watch.paintHeart(b,v);
  var timer=null, tick=null, held=false, charge=0, down=false;
  var stopCharge=function(){ clearTimeout(timer); clearInterval(tick); tick=null; b.classList.remove("charging"); b.style.removeProperty("--chg"); };
  var finish=function(){ if(!held) return; stopCharge(); Watch.lovePill(b,v); };
  var start=function(e){ if(e && e.button>0) return; down=true; held=false; charge=0; stopCharge(); Watch.closeLove();
    timer=setTimeout(function(){ if(!down) return; held=true; b.classList.add("charging");
      var step=function(){ charge++; b.style.setProperty("--chg",String(Math.min(charge,8))); Watch.boostTap(b,v,"amen"); };   /* TA-23: keeps pulsing until release, no cap */
      step(); tick=setInterval(step,170); },260); };
  var end=function(){ if(!down) return; down=false; if(held) finish(); else stopCharge(); };
  b.addEventListener("pointerdown",start); b.addEventListener("pointerup",end); b.addEventListener("pointercancel",function(){ down=false; if(held) finish(); else stopCharge(); });
  b.addEventListener("pointerleave",function(){ if(down && held) end(); });
  b.addEventListener("contextmenu",function(e){ e.preventDefault(); });
  b.addEventListener("click",function(e){ e.stopPropagation(); if(held){ held=false; return; } Watch.boostTap(b,v,"amen"); });
  side.appendChild(b);
};
/* "Loved this? Share it →" gold pill beside the heart + one-tap faith reactions; fades by itself after ~5 s */
Watch.lovePill = function(b, v){ var s=b.closest(".slide"); if(!s) return; Watch.closeLove(); Watch.closeTray(); var sr=s.getBoundingClientRect(), br=b.getBoundingClientRect();
  var p=el("div","lovepill"); p.setAttribute("role","dialog"); p.style.right=(sr.right-br.left+8)+"px"; p.style.top=Math.max(8,br.top-sr.top-28)+"px";
  var sh=el("button","love-share","Loved this? Share it \u2192"); sh.addEventListener("click",function(e){ e.stopPropagation(); Watch.closeLove(); try{ Watch.shareVideo(v); }catch(x){} }); p.appendChild(sh);
  var fr=el("div","love-rx"); Watch.FAITH.forEach(function(x){ var o=el("button","love-o"); o.setAttribute("data-k",x[0]); o.appendChild(el("span","e",x[1])); o.appendChild(el("b","",x[2]));
    o.addEventListener("click",function(e){ e.stopPropagation(); if(x[0]==="amen"||x[0]==="pray"){ try{ Watch.react(v,x[0],true); }catch(er){} } Watch.boostTap(b,v,x[0]); Watch.floaters(b,x[0],4); o.classList.add("on"); clearTimeout(Watch.loveT); Watch.loveT=setTimeout(Watch.closeLove,3500); }); fr.appendChild(o); });
  p.appendChild(fr);
  ["click","touchstart","touchend","pointerdown","pointerup"].forEach(function(n){ p.addEventListener(n,function(e){ e.stopPropagation(); },{passive:true}); });
  s.appendChild(p); Watch.loveEl=p; requestAnimationFrame(function(){ p.classList.add("on"); });
  clearTimeout(Watch.loveT); Watch.loveT=setTimeout(Watch.closeLove,5200); };
Watch.closeLove = function(){ clearTimeout(Watch.loveT); var p=Watch.loveEl; Watch.loveEl=null; if(p){ p.classList.remove("on"); p.classList.add("off"); setTimeout(function(){ p.remove(); },380); } };
Watch.reactPicker = function(v){
  openSheet(function(b){ b.appendChild(el("h3","","💛 "+t("reactT"))); var row=el("div","rxpick");
    [["amen","🙌"],["pray","🙏"],["bless","✨"],["heart","❤️"]].forEach(function(x){ var on=(Watch.rxMine[v.id]||[]).indexOf(x[0])>=0; var n=((v.rx||{})[x[0]])||0;
      var bt=el("button","rxp"+(on?" on":"")); bt.appendChild(el("span","e",x[1])); bt.appendChild(el("b","",t("rx_"+x[0]))); if(n>0) bt.appendChild(el("small","",String(n)));
      bt.addEventListener("click",function(){ Watch.react(v,x[0]); closeSheet(); }); row.appendChild(bt); });
    b.appendChild(row); });
};
Watch.moreMenu = function(v){
  openSheet(function(b){ b.appendChild(el("h3","",v.title||""));
    var sndb=el("button","btn big",Watch.sound?"🔇 Mute sound":"🔊 Unmute sound"); sndb.style.marginBottom="8px"; sndb.addEventListener("click",function(){ closeSheet(); Watch.toggleSound(); }); b.appendChild(sndb);
    if(window.JRFull){ var fsb=el("button","btn big",JRFull.on?"⛶ Exit full screen":"⛶ Full screen"); fsb.style.marginBottom="8px"; fsb.addEventListener("click",function(){ closeSheet(); JRFull.feedToggle(v); }); b.appendChild(fsb); }
    var vs0=null; try{ vs0=Watch.verseOf(v); }catch(e){}
    if(vs0&&vs0.ref){ var svb=el("button","btn big",(Bible.isSaved(vs0.ref)?"🔖 Saved verse · ":"📑 Save verse · ")+vs0.ref); svb.style.marginBottom="8px"; svb.addEventListener("click",function(){ Bible.toggleSave(vs0.ref, Watch.verseBoth(v)).then(function(on){ svb.textContent=(on?"🔖 Saved verse · ":"📑 Save verse · ")+vs0.ref; if(on) Watch.signal("save",v); }); }); b.appendChild(svb); }
    if(!v.circle){ var tkb=el("button","btn big unsafe-only","💬 "+t("tkT")); tkb.style.marginBottom="8px"; tkb.addEventListener("click",function(){ closeSheet(); Watch.takeaways(v); }); b.appendChild(tkb); }
    var c=el("button","btn big",("🔗 "+t("credit"))); c.addEventListener("click",function(){ closeSheet(); openExternal(v.url); }); b.appendChild(c);
    if(!v.circle){ var r=el("button","btn big unsafe-only","🚩 "+t("report")); r.style.marginTop="8px"; r.addEventListener("click",function(){ closeSheet(); Watch.report(v); }); b.appendChild(r); }
  });
};
/* top ⋯ menu: things that used to crowd the feed header (submit, my shared videos, shop, language) */
Watch.menu = function(){
  openSheet(function(b){ b.appendChild(el("h3","","⋯ "+t("wTitle")));
    var add=function(label, fn, cls){ var x=el("button","btn big "+(cls||"")); x.style.marginTop="8px"; x.textContent=label; x.addEventListener("click",function(){ closeSheet(); fn(); }); b.appendChild(x); };
    add("🛍️ "+t("shopT"),function(){ Shop.open(); });
    if(!Safe.on() && !(Watch.S&&Watch.S.active)){ var ct=Watch.channel==="cartoons"; add(ct?"✨ For You feed":"🎨 Animated Bible feed",function(){ Watch.channel=ct?"all":"cartoons"; lsSet("tampo_wch",Watch.channel); Watch.reload(); }); }
    /* English only */ [].forEach(function(l){ var x=el("button","btn"+(lang===l?" ice":""),l.toUpperCase()); x.addEventListener("click",function(){ var lb=document.querySelector('#lang button[data-l="'+l+'"]'); if(lb) lb.click(); closeSheet(); }); lr.appendChild(x); });
    b.appendChild(lr);
  });
};
Watch.verseBoth = function(v){ var x=v.verse; if(x&&x.vid&&V[x.vid]) return {en:V[x.vid][1],tl:V[x.vid][2]||V[x.vid][1]}; if(x&&x.en) return {en:x.en,tl:x.tl||x.en}; var r=v.reaction; if(r&&r.quote) return r.quote; return null; };
/* Subtle verse caption at the bottom of each video: reference + short quote, Read it (in-app Bible) and a heart (My Verses). */
Watch.capBar = function(s, v){ var vs=Watch.verseOf(v); if(!vs||!vs.ref) return;
  var c=el("div","vcap"); var tx=el("div","ctx"); tx.appendChild(el("b","",vs.ref+" ")); tx.appendChild(document.createTextNode("“"+vs.text+"”")); c.appendChild(tx);
  if(Bible.parse(vs.ref)) c.appendChild(Bible.readBtn(vs.ref,"cbtn")); var hb=Bible.heartBtn(vs.ref, Watch.verseBoth(v), "cbtn"); hb.addEventListener("click",function(){ setTimeout(function(){ if(Bible.isSaved(vs.ref)) Watch.signal("save",v); },50); }); c.appendChild(hb); s.appendChild(c); };
Watch.recap = function(b, v){ var vs=Watch.verseOf(v); if(!vs||!vs.ref) return; var r=el("div","recap"); r.appendChild(el("div","k","📖 "+t("vOfVideo")));
  var q=el("div","rq"); q.appendChild(document.createTextNode("“"+vs.text+"”")); q.appendChild(el("span","ref",vs.ref)); r.appendChild(q);
  var row=el("div","row2"); if(Bible.parse(vs.ref)) row.appendChild(Bible.readBtn(vs.ref,"btn")); row.appendChild(Bible.heartBtn(vs.ref, Watch.verseBoth(v), "btn")); r.appendChild(row); b.appendChild(r); };
Watch.verseOf = function(v){
  if(!v) return null; var x=v.verse; if(v.lesson&&LS.byId[v.lesson]&&!x){ var l=LS.byId[v.lesson]; return {ref:l.ref,text:L2(l.mem||l.quote)}; }
  if(x&&x.vid&&V[x.vid]) return verseTxt(x.vid); if(x&&x.ref) return {ref:x.ref,text:L2(x)};
  return verseTxt(dailyVerseId());
};
Watch.emptySlide = function(s){ var b=el("div","bc"); b.appendChild(avatar(" anim")); b.appendChild(el("div","q",Watch.mode()==="family"?t("wEmpty"):t("wEmptyAll"))); s.appendChild(b); };
Watch.reward = function(n){ P.cards++; saveP(); touchStreak(); addXP(n); checkBadges(); };
Watch.cardSlide = function(s, it){
  var v=it.after, b=el("div","bc"); b.appendChild(avatar(" anim")); s.appendChild(b);
  var vq = v&&(v.quiz||(v.reaction&&v.reaction.quiz)); var kind = vq ? "quiz" : ["verse","quiz","game"][it.k%3];
  var vs=Watch.verseOf(v)||verseTxt(dailyVerseId());
  if(kind==="quiz"){
    b.appendChild(el("div","k",v&&v.channel==="cartoons"?"🎨 "+t("bcStory"):"❓ "+t("bcQuiz")));
    var qz=vq;
    if(!qz){ var ws=String(vs.text).split(/\s+/), cand=ws.filter(function(w){ return bare(w).length>=4; }), ans=cand.length?bare(pick(cand)):bare(ws[0]||"God");
      var pool=shuffle(Game.pool().filter(function(w){ return w!==ans; })).slice(0,2);
      qz={q:{en:t("genQ")+"\n“"+vs.text.replace(new RegExp(ans.replace(/[.*+?^$()|[\]\\{}]/g,""),"i"),"____")+"” ("+vs.ref+")",tl:t("genQ")+"\n“"+vs.text.replace(new RegExp(ans.replace(/[.*+?^$()|[\]\\{}]/g,""),"i"),"____")+"” ("+vs.ref+")"},a:[{en:ans,tl:ans}].concat(pool.map(function(w){ return {en:w,tl:w}; })),c:0}; }
    b.appendChild(el("div","q",L2(qz.q)));
    renderQuiz(b, qz, function(ok){ Watch.reward(ok?10:3); if(v&&v.lesson&&LS.byId[v.lesson]){ var ol=el("button","btn fire",t("openLesson")+": "+L2(LS.byId[v.lesson].title)); ol.addEventListener("click",function(){ Learn.open(v.lesson); }); b.appendChild(ol); } });
  } else if(kind==="verse"){
    b.appendChild(el("div","k","📖 "+t("bcVerse"))); var q=el("div","quote"); q.appendChild(document.createTextNode("“"+vs.text+"”")); q.appendChild(el("span","ref",vs.ref)); b.appendChild(q);
    var am=el("button","btn fire big",t("amenXP")); am.addEventListener("click",function(){ am.disabled=true; buddyReact(); Watch.reward(5); }); b.appendChild(am);
  } else {
    b.appendChild(el("div","k","🧠 "+t("bcGame"))); var deck=Object.keys(P.mem), lid=deck.length?pick(deck):null, l=lid?memItem(lid):null;
    var gv=l&&l.mem?{ref:l.ref,text:L2(l.mem)}:vs; Game.fill(b, gv, function(ok){ if(l) deckAdd(l.id,ok); Watch.reward(ok?15:5); });
  }
  if(v&&kind!=="verse") Watch.recap(b, v);
  if(v&&window.Walk){ var nb=el("button","btn ice noteBtn","💭 "+t("walkNote")); nb.addEventListener("click",function(){ Walk.note(v); }); b.appendChild(nb); }
  b.appendChild(el("div","hint",t("swipe")));
};
/* Buddy reaction: cached per video on the server (AI once at approval, or the curator's verse + question); bundled seeds build it locally. */
Watch.reactionOf = function(v){
  if(v.reaction) return v.reaction; var vs=Watch.verseOf(v);
  return { takeaway:null, ref:vs?vs.ref:null, quote:vs?{en:vs.text,tl:vs.text}:null, quiz:v.quiz||null, src:"local" };
};
Watch.bubble = function(s, v){
  var r=Watch.reactionOf(v); if(r&&r.takeaway&&!APP.JESUS_AI) r=Object.assign({},r,{takeaway:null});   /* TA-27: no AI-written takeaways, just the Bible verse */
  if(!r||!(r.takeaway||r.quote)) return;
  var bb=el("div","bubble"); var a=el("div","bav"); a.innerHTML=skinSvg(currentSkin()); bb.appendChild(a);
  var tx=el("div","btx"); var head=r.takeaway?L2(r.takeaway):"“"+L2(r.quote)+"”"; tx.appendChild(el("div","bhead",head));
  var more=el("div","bmore");
  if(r.takeaway&&r.quote){ var q=el("div","bq","“"+L2(r.quote)+"”"); more.appendChild(q); }
  if(r.ref) more.appendChild(el("div","bref","📖 "+r.ref));
  if(v.story) more.appendChild(el("div","bref","🎨 "+L2(v.story)));
  tx.appendChild(more); tx.appendChild(el("div","btap",t("tapMore"))); bb.appendChild(tx);
  bb.addEventListener("click",function(e){ e.stopPropagation(); bb.classList.toggle("open"); });
  s.appendChild(bb);
};
Watch.rxMine = lsGet("tampo_rx",{});
Watch.rxButtons = function(side, v){
  var counts=Object.assign({amen:0,pray:0,bless:0,heart:0}, v.rx||{});
  [["amen","🙌"],["pray","🙏"],["bless","✨"],["heart","❤️"]].forEach(function(x){
    var k=x[0], b=el("button","rx"+((Watch.rxMine[v.id]||[]).indexOf(k)>=0?" on":"")); b.innerHTML=x[1]+"<small></small>"; b.setAttribute("aria-label",t("rx_"+k));
    var sm=b.querySelector("small"); var draw=function(){ sm.textContent=counts[k]>0?String(counts[k]):t("rx_"+k); }; draw();
    b.addEventListener("click",function(){ if(v.bundled&&!Watch.feed){ toast(t("offline")); return; }
      fetch(apiUrl("/watch/api/react"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id,k:k})}).then(function(r){ return r.json(); }).then(function(j){
        if(!j.ok){ toast(t("e_"+j.error)!=="e_"+j.error?t("e_"+j.error):t("offline")); return; }
        Object.assign(counts,j.rx); v.rx=j.rx; Watch.rxMine[v.id]=j.mine; lsSet("tampo_rx",Watch.rxMine);
        side.querySelectorAll("button.rx").forEach(function(n,i){ var kk=["amen","pray","bless","heart"][i]; n.classList.toggle("on",j.mine.indexOf(kk)>=0); n.querySelector("small").textContent=j.rx[kk]>0?String(j.rx[kk]):t("rx_"+kk); });
        if(j.on){ Watch.signal("like",v); try{ Watch.sessSignal(v, 1.0); }catch(e){} b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); if(P.rxDay!==phDayNum()){ P.rxDay=phDayNum(); saveP(); addXP(2); } }
      }).catch(function(){ toast(t("offline")); }); });
    side.appendChild(b); });
};
Watch.blocked = function(){ return lsGet("tampo_wblock",[]); };
Watch.takeaways = function(v){
  if(Safe.on()){ toast("🛡️ "+t("tkSafe")); return; }
  openSheet(function(b){
    b.appendChild(el("h3","","💬 "+t("tkT"))); var list=el("div","tklist"); list.textContent="…"; b.appendChild(list);
    var row=el("div","tkrow"); var inp=el("input","field"); inp.maxLength=140; inp.placeholder=t("tkPh"); var cnt=el("span","mut","0/140"); var sb=el("button","btn fire",t("tkSend"));
    inp.addEventListener("input",function(){ cnt.textContent=inp.value.length+"/140"; }); row.appendChild(inp); row.appendChild(sb); b.appendChild(row); b.appendChild(cnt); var msg=el("div","fb"); b.appendChild(msg);
    var load=function(){ fetch(apiUrl("/watch/api/social"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id})}).then(function(r){ return r.json(); }).then(function(j){
      list.innerHTML=""; var bl=Watch.blocked(); var items=(j.takeaways||[]).filter(function(x){ return bl.indexOf(x.uid)<0; });
      if(!items.length) list.appendChild(el("div","mut",t("tkNone")));
      items.forEach(function(x){ var it=el("div","tk"); var nm=el("b","",x.nick); nm.style.color=uidColor(x.uid); it.appendChild(nm); it.appendChild(el("span","",x.text)); var mo=el("button","more","⋯");
        mo.addEventListener("click",function(){ var acts=el("div","tkacts"); var rp=el("button","btn",t("report")); var bk=el("button","btn",t("block"));
          rp.addEventListener("click",function(){ fetch(apiUrl("/watch/api/treport"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id,tid:x.id})}).then(function(){ toast(t("reported")); it.remove(); }); });
          bk.addEventListener("click",function(){ var l=Watch.blocked(); if(l.indexOf(x.uid)<0) l.push(x.uid); lsSet("tampo_wblock",l); toast(t("blocked")); load(); });
          acts.appendChild(rp); acts.appendChild(bk); it.appendChild(acts); mo.remove(); }); it.appendChild(mo); list.appendChild(it); });
    }).catch(function(){ list.textContent=t("offline"); }); };
    load();
    sb.addEventListener("click",function(){ var txt=inp.value.trim(); if(!txt){ msg.className="fb no"; msg.textContent=t("e_empty"); return; }
      if(!lsGet("tampo_nick",null)){ closeSheet(); startRoom(); toast(t("e_nickname_required")); Room.afterJoin=function(){ Watch.takeaways(v); }; Room.openJoin(); return; }
      sb.disabled=true; fetch(apiUrl("/watch/api/takeaway"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id,text:txt})}).then(function(r){ return r.json(); }).then(function(j){ sb.disabled=false;
        if(j.ok){ Watch.signal("takeaway",v); inp.value=""; cnt.textContent="0/140"; msg.className="fb ok"; msg.textContent="🙏"; addXP(5); load(); } else { msg.className="fb no"; msg.textContent=t("e_"+j.error)!=="e_"+j.error?t("e_"+j.error):(j.error||"error"); } }).catch(function(){ sb.disabled=false; msg.className="fb no"; msg.textContent=t("offline"); }); });
  });
};
Watch.hello = function(){
  var f=$("#v-watch"); if(!f||f.querySelector(".whello")) return; var h=el("div","whello"); var a=el("div","av anim"); a.innerHTML=skinSvg(currentSkin()); h.appendChild(a);
  var box=el("div","hbox"); box.appendChild(el("b","",t("hiT"))); box.appendChild(el("div","",t("hiB")));
  var row=el("div","hrow"); [["hiMeter","home"],["hiLearn","learn"]].forEach(function(x){ var b=el("button","btn",t(x[0])); b.addEventListener("click",function(){ h.remove(); switchTab(x[1]); }); row.appendChild(b); });
  var go=el("button","btn fire",t("hiGo")); go.addEventListener("click",function(){ h.remove(); var it=Watch.items[0]; if(it&&it.type==="video"){ var pl=it.node.querySelector(".play"); if(pl) pl.click(); } }); row.appendChild(go); box.appendChild(row); h.appendChild(box); f.appendChild(h);
};
/* Dec 17: one-tap report reasons + optional note (stored on v.reports; 3 distinct reporters still auto-hide pending review). */
Watch.REPORT_OPTS = [["av","🔇","Bad audio / video"],["broken","⛔","Broken"],["offtopic","🧭","Off-topic"],["spam","📢","Spam"],["inappropriate","🚫","Inappropriate"],["other","💬","Something else"]];
Watch.report = function(v){
  openSheet(function(b){ b.appendChild(el("h3","","🚩 "+t("reasonT"))); b.appendChild(el("div","mut rphint","Tap a reason to send. Add a short note first if you like."));
    var note=document.createElement("textarea"); note.className="rpnote"; note.setAttribute("maxlength","240"); note.rows=2; note.placeholder="Optional note (up to 240 characters)"; b.appendChild(note);
    var l=el("div","rpgrid");
    Watch.REPORT_OPTS.forEach(function(x){ var bt=el("button","rpopt"); bt.type="button"; bt.setAttribute("data-r",x[0]); bt.appendChild(el("span","e",x[1])); bt.appendChild(el("b","",x[2]));
      bt.addEventListener("click",function(){ var nt=String(note.value||"").trim().slice(0,240); closeSheet();
        fetch(apiUrl("/watch/api/report"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:v.id,reason:x[0],note:nt})}).then(function(){ toast(t("reported")); }).catch(function(){ toast(t("offline")); }); });
      l.appendChild(bt); });
    b.appendChild(l); });
};
Watch.isFb = function(u){ return /^(https?:\/\/)?([\w-]+\.)?(facebook\.com|fb\.watch|fb\.com)\//i.test(String(u||"").trim()); };
Watch.submit = function(pre){
  if(Safe.on()&&Safe.locked()){ Safe.unlock(function(){ Watch.submit(pre); }); return; }
  var nick=lsGet("tampo_nick",null);
  if(!nick){ startRoom(); toast(t("e_nickname_required")); Room.afterJoin=function(){ Watch.submit(pre); }; Room.openJoin(); return; }
  openSheet(function(b){ b.appendChild(el("h3","","＋ "+t("subT"))); b.appendChild(el("div","mut",t("subInfo")));
    var u=el("input","field"); u.type="url"; u.placeholder=t("subUrl"); u.style.marginTop="8px"; var vv=el("input","field"); vv.placeholder=t("subVerse"); vv.maxLength=60; vv.style.marginTop="8px"; var nt=el("input","field"); nt.placeholder=t("subNote"); nt.maxLength=140; nt.style.marginTop="8px";
    var hint=el("div","note fbhint",t("fbHint")); hint.hidden=true; if(pre) u.value=pre; var chk=function(){ hint.hidden=!Watch.isFb(u.value); }; u.addEventListener("input",chk); chk();
    b.appendChild(u); b.appendChild(hint); b.appendChild(vv); b.appendChild(nt); var msg=el("div","fb"); b.appendChild(msg); var sb=el("button","btn fire big",t("subSend")); sb.style.marginTop="8px"; b.appendChild(sb);
    sb.addEventListener("click",function(){ sb.disabled=true; msg.className="fb"; msg.textContent="…";
      fetch(apiUrl("/watch/api/submit"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),url:u.value.trim(),verse:vv.value.trim(),note:nt.value.trim()})})
        .then(function(r){ return r.json(); }).then(function(j){ sb.disabled=false; if(j.ok){ msg.className="fb ok"; msg.textContent=t("subOk")+(j.hint==="fb_credit"?" "+t("fbHint"):""); u.value=""; nt.value=""; vv.value=""; } else { msg.className="fb no"; msg.textContent=t("e_"+j.error)!=="e_"+j.error?t("e_"+j.error):(j.error||"error"); } })
        .catch(function(){ sb.disabled=false; msg.className="fb no"; msg.textContent=t("offline"); }); });
  });
};
Watch.checkMine = function(show){
  if(Safe.on()) return;
  return fetch(apiUrl("/watch/api/mine?did="+deviceId())).then(function(r){ return r.json(); }).then(function(j){
    var seen=lsGet("tampo_seen_ok",[]), changed=false;
    (j.items||[]).forEach(function(x){ if(x.status==="approved"&&seen.indexOf(x.id)<0){ seen.push(x.id); P.sharer=(P.sharer||0)+1; saveP(); addXP(50); toast(t("sharerXP")); changed=true; } });
    if(changed){ lsSet("tampo_seen_ok",seen); checkBadges(); }
    if(show) openSheet(function(b){ b.appendChild(el("h3","","📬 "+t("mineT"))); if(!(j.items||[]).length) b.appendChild(el("div","mut","—"));
      (j.items||[]).forEach(function(x){ var r=el("div","vthumb"); var tx=el("div","tx"); tx.appendChild(el("b","",x.title||"video")); tx.appendChild(el("div","mut",x.hidden?t("st_hidden"):t("st_"+x.status))); r.appendChild(tx); b.appendChild(r); }); });
  }).catch(function(){ if(show) toast(t("offline")); });
};
Watch.relabel = function(){
  var c=$("#wChs"); if(!c) return; c.innerHTML=""; var m=Watch.mode();
  var logo=$("#wLogoAv"); if(logo&&!logo.firstChild) logo.innerHTML=skinSvg(currentSkin());
  if(Safe.on()){ c.appendChild(el("span","wch on",m==="cartoons"?t("chToons"):t("chFamily"))); return; }
  [["all","chAll"],["cartoons","chToons"]].forEach(function(x){ var b=el("button","wch"+((x[0]==="cartoons")==(Watch.channel==="cartoons")?" on":""),t(x[1]));
    b.addEventListener("click",function(){ if((Watch.channel==="cartoons")===(x[0]==="cartoons")) return; Watch.channel=x[0]; lsSet("tampo_wch",Watch.channel); Watch.reload(); }); c.appendChild(b); });
};
Watch.enter = function(){
  if(!Watch.loaded){ Watch.loaded=true;
    /* Build 9: cold start shows the cached first page instantly (poster first), then refreshes in the background. */
    var cached=null; try{ cached=lsGet("tampo_feed",null); }catch(e){}
    if(cached&&cached.length){ Watch.feed=cached; Watch.fromCache=true; Watch.render(); Watch.fetchFeed().then(Watch.applyFresh); }
    else Watch.fetchFeed().then(Watch.render);
    return; }
  if(Watch.dirty){ Watch.dirty=false; Watch.render(); return; }
  /* v1.0.14: back on Reels -> resume the one active reel (its player was dropped on leave); nothing else plays */
  var it=Watch.items[Watch.active]; if(it&&it.type==="video"&&!it.userPaused) setTimeout(function(){ if(curTab==="watch"&&Watch.items[Watch.active]===it&&!(it.node&&Watch.ifr(it.node))) Watch.activateFrame(it); },60);
};
Watch.leave = function(){ clearTimeout(Watch.settleT); Watch.settleT=null; Watch.items.forEach(function(it){ if(it.type==="video"){ Watch.cmd(it,"pause"); Watch.dropFrame(it); } }); };   /* drop = pause for Facebook too */
Watch.reload = function(){ Watch.syncSearchBtn(); Watch.relabel(); if(curTab==="watch") Watch.render(); else Watch.dirty=true; };
Watch.init = function(){
  var mb=$("#wMenuBtn"); if(mb) mb.addEventListener("click",Watch.menu);
  var lg=$("#wLogo"); if(lg) lg.addEventListener("click",function(){ switchTab("home"); });
  var wsb=$("#wSearchBtn"); if(wsb) wsb.addEventListener("click",function(){ Watch.openFind(); });
  Watch.syncSearchBtn();
  Watch.relabel();
};

/* ===== Buddy Watch search: ONLY the approved in-app library (titles, creators, topics, Bible verse refs). Never the open web or raw TikTok/YouTube.
 * Results pass the same filters as the feed: Family Safe Mode source (family list / Kingdom Swipe only) and Parent Mode topics (hard).
 * A parent can hide search for the current child profile (Parent.cfg().hideSearch). ===== */
Object.assign(S.en,{ sTitle:"Search Buddy Watch", sPh:"Search videos, creators, topics, verses", sTopics:"Browse by topic", sNone:"No videos match. Try another word, or ask Jesus for help in prayer.", sCount:"{n} results", sBlocked:"Nothing here for these words in the topics allowed on this device.", sClose:"Close", sHide:"Hide search in Buddy Watch", sHideB:"When on, the 🔍 button is hidden for this profile." });
Object.assign(S.tl,{ sTitle:"Maghanap sa Buddy Watch", sPh:"Maghanap ng video, creator, paksa, verse", sTopics:"Tumingin ayon sa paksa", sNone:"Walang tugmang video. Sumubok ng ibang salita, o humingi ng tulong kay Jesus sa panalangin.", sCount:"{n} resulta", sBlocked:"Walang tugma sa mga salitang ito sa mga paksang pinapayagan sa device na ito.", sClose:"Isara", sHide:"Itago ang paghahanap sa Buddy Watch", sHideB:"Kapag naka-on, nakatago ang 🔍 para sa profile na ito." });
Watch.searchHidden = function(){ try{ return !!Parent.cfg().hideSearch; }catch(e){ return false; } };
Watch.library = function(){
  /* same candidate pool and filters as the swipe feed (Watch.sources), without re-ranking side effects */
  var list=Watch.sources();
  return list.filter(function(v){ return Parent.allows(v); });
};
function normS(s){ return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9:\s]/g," ").replace(/\s+/g," ").trim(); }
Watch.searchText = function(v){
  var vs=null; try{ vs=Watch.verseOf(v); }catch(e){}
  var topics=tagsOf(v).map(function(t){ var x=TOPICS.filter(function(y){ return y[0]===t; })[0]; return x?x[2]+" "+x[3]+" "+t:t; }).join(" ");
  var story=v.story?(typeof v.story==="string"?v.story:((v.story.en||"")+" "+(v.story.tl||""))):"";
  return normS([v.title, v.author, v.handle, v.sharedBy, v.nick, topics, story, vs&&vs.ref, v.verse&&v.verse.ref].filter(Boolean).join(" "));
};
Watch.search = function(q, topic){
  var lib=Watch.library(), nq=normS(q), words=nq?nq.split(" "):[];
  return lib.filter(function(v){
    if(topic && tagsOf(v).indexOf(topic)<0) return false;
    if(!words.length) return !!topic;
    var hay=Watch.searchText(v);
    return words.every(function(w){ return hay.indexOf(w)>=0; });
  });
};
/* Search UI: used by the Discover tab (page) and by the old overlay entry (kept for links). */
Watch.buildSearch = function(o, page){
  var top=el("div","wsh");
  var inp=el("input","field"); inp.type="search"; inp.placeholder=t("sPh"); inp.setAttribute("aria-label",t("sTitle"));
  top.appendChild(el("span","","🔍")); top.appendChild(inp);
  if(!page){ var x=el("button","btn","✕"); x.setAttribute("aria-label",t("sClose")); x.addEventListener("click",function(){ o.remove(); }); top.appendChild(x); }
  o.appendChild(top);
  o.appendChild(el("div","mut wsl",t("sTopics")));
  var chips=el("div","topics wschips"); var topic=null;
  var allowed = Parent.active()?Parent.topics():null;
  TOPICS.forEach(function(tp){
    if(allowed && allowed.indexOf(tp[0])<0) return;                       /* blocked parent topics are not even offered */
    if(Watch.mode()==="cartoons" && tp[0]!=="cartoons" && !Watch.library().some(function(v){ return tagsOf(v).indexOf(tp[0])>=0; })) return;
    var b=el("button","tchip",tp[1]+" "+tp[li()+2]); b.setAttribute("data-t",tp[0]);
    b.addEventListener("click",function(){ topic = topic===tp[0] ? null : tp[0]; chips.querySelectorAll(".tchip").forEach(function(c){ c.classList.toggle("on",c.getAttribute("data-t")===topic); }); draw(); });
    chips.appendChild(b); });
  o.appendChild(chips);
  /* Build 9: Trending searches (server-ranked, cached). Tapping a chip runs that search. */
  var trL=el("div","mut wsl",li()?"🔥 Mga sikat na hinahanap":"🔥 Trending searches"); var trC=el("div","topics wstrend");
  o.appendChild(trL); o.appendChild(trC);
  var drawTrend=function(list){ trC.innerHTML=""; (list||[]).slice(0,8).forEach(function(c){ var label=li()?(c.tl||c.term):c.term; var b=el("button","tchip",label); b.addEventListener("click",function(){ inp.value=label; topic=null; chips.querySelectorAll(".tchip").forEach(function(x){ x.classList.remove("on"); }); draw(); }); trC.appendChild(b); }); };
  var trendFallback=["Jesus","prayer","worship","Christmas","healing","deliverance","salvation","Bible stories"].map(function(x){ return {term:x}; });
  var trendCached=null; try{ trendCached=JSON.parse(localStorage.getItem("jr_trend")||"null"); }catch(e){}
  drawTrend(trendCached&&trendCached.length?trendCached:trendFallback);
  fetch(apiUrl("/watch/api/trending?lang="+(li()?"tl":"en"))).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.chips&&d.chips.length){ drawTrend(d.chips); try{ localStorage.setItem("jr_trend",JSON.stringify(d.chips)); }catch(e){} } }).catch(function(){});
  var info=el("div","mut wsl"); o.appendChild(info);
  var res=el("div","wsres"); o.appendChild(res);
  function row(v){ var r=el("button","wsrow"); var th=el("div","wsth"); if(v.thumb) th.style.backgroundImage="url('"+String(v.thumb).replace(/'/g,"%27")+"')"; r.appendChild(th);
    var tx=el("div","tx"); tx.appendChild(el("b","",v.title||""));
    var vs=null; try{ vs=Watch.verseOf(v); }catch(e){}
    tx.appendChild(el("span","mut",(v.author||v.handle||"")+(vs&&vs.ref?" · 📖 "+vs.ref:"")));
    var tg=el("div","wstags"); tagsOf(v).slice(0,3).forEach(function(k){ tg.appendChild(el("span","chip",topicLabel(k))); }); tx.appendChild(tg);
    r.appendChild(tx); r.addEventListener("click",function(){ if(!page) o.remove(); Watch.openVideo(v.id); }); return r; }
  function draw(){
    var q=inp.value.trim();
    var browse=page && !q && !topic;                                      /* Discover page: show the approved library as a grid to browse */
    var list=browse?Watch.library():((q||topic)?Watch.search(q,topic):[]);
    res.innerHTML=""; res.classList.toggle("grid",browse);
    if(!q&&!topic&&!browse){ info.textContent=""; var e0=el("div","empty-state"); var a0=el("div","av"); a0.innerHTML=skinSvg(currentSkin()); e0.appendChild(a0); e0.appendChild(el("div","",t("sTopics")+" ↑")); res.appendChild(e0); return; }
    info.textContent = list.length?fmt(browse?t("sAll"):t("sCount"),{n:list.length}):"";
    if(Watch.PHASE2_SERVER_SEARCH && q.length>=2 && !topic && !Watch.badTerm(q)){ Watch.serverSearch(q, res, info, row, list); return; }   /* Dec 16: always use server ranking + ingest-on-search */
    if(!list.length){ var e1=el("div","empty-state"); var a1=el("div","av"); a1.innerHTML=skinSvg(currentSkin()); e1.appendChild(a1); e1.appendChild(el("div","",t("sNone"))); res.appendChild(e1); return; }
    list.forEach(function(v){ res.appendChild(browse?tile(v):row(v)); });
  }
  function tile(v){ var r=el("button","wstile");
    if(v.thumb){ r.style.backgroundImage="url('"+String(v.thumb).replace(/'/g,"%27")+"')"; var im=new Image(); im.onerror=function(){ Watch.tileFallback(r,v); }; im.src=v.thumb; }
    else Watch.tileFallback(r,v);
    var c=el("span","cap",v.title||""); r.appendChild(c); r.addEventListener("click",function(){ Watch.openVideo(v.id); }); return r; }
  inp.addEventListener("input",draw);
  inp.addEventListener("input",function(){ clearTimeout(Watch.logT); Watch.logT=setTimeout(function(){ var q=inp.value.trim(); if(q.length<2) return;
      if(Watch.badTerm(q)){ res.innerHTML=""; info.textContent=""; var eb=el("div","empty-state"); var ab=el("div","av"); ab.innerHTML=skinSvg(currentSkin()); eb.appendChild(ab); eb.appendChild(el("div","",t("sGentle"))); res.appendChild(eb); return; }
      Watch.logSearch(q, Watch.search(q,topic).length>0); }, 1500); });
  draw();
  return inp;
};
/* Phase 2: when the on-device search finds nothing, ask the server (synonyms, typos, faith-intent mapper). The server never returns an empty list. */
Watch.PHASE2_SERVER_SEARCH = true;    /* Phase 2 ON (Dec 16 2026): server faith-search fallback */
Watch.FAITH_ABOUT = { en: "Faith videos about: ", tl: "Mga video tungkol sa pananampalataya: " };
Watch.serverSearch = function(q, res, info, row, local){
  var seq = (Watch.ssSeq = (Watch.ssSeq||0)+1);
  local=(local||[]).filter(function(v){ return !Watch.localBad(q,v); });
  info.textContent=""; res.innerHTML="";
  if(local.length){ local.forEach(function(v){ res.appendChild(row(v)); }); }
  else { var sk=el("div","wsloading"); for(var i=0;i<4;i++){ var r0=el("div","wsrow skrow"); r0.innerHTML='<div class="wsth sk"></div><div class="tx"><div class="sk skl"></div><div class="sk skl short"></div></div>'; sk.appendChild(r0); } res.appendChild(sk); }
  fetch(apiUrl("/watch/api/search?q="+encodeURIComponent(q))).then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(seq!==Watch.ssSeq) return;
    var list = d && Array.isArray(d.results) ? d.results.filter(function(v){ return Parent.allows(v); }) : [];
    if(d && d.mode!=="direct" && d.intent && d.intent.label){ var lab=d.intent.label; info.textContent = Watch.FAITH_ABOUT[li()?"tl":"en"] + (lab[li()?"tl":"en"]||lab.en||""); }
    if(!list.length){ var e1=el("div","empty-state"); e1.appendChild(el("div","",t("sNone"))); res.appendChild(e1); return; }
    res.innerHTML="";
    var seen={}; list.concat(local).forEach(function(v){ if(seen[v.id]) return; seen[v.id]=1; res.appendChild(row(v)); });
  }).catch(function(){ if(seq!==Watch.ssSeq) return; if(!local.length){ res.innerHTML=""; Watch.library().slice(0,12).forEach(function(v){ res.appendChild(row(v)); }); } });
};
/* Anonymous search log: sends ONLY the normalized term + had-results, once per term per day per device (dedupe list stays on the device). */
Watch.BAD_TERM = /(?<![a-z])(?:f+u+c+k+\w*|s+h+i+t+\w*|b+i+t+c+h+\w*|porn\w*|xxx|sex\w*|nude\w*|naked|hentai|rape\w*|kill\w*|murder\w*|suicide|terror\w*|nazi\w*|nigg\w*|fag\w*|putang?\s*ina\w*|tang\s*ina\w*|gago\w*|bobo\w*|kantot\w*|hubad|patayin)(?![a-z])/i;
Watch.badTerm = function(q){ var n=String(q||"").toLowerCase(); return Watch.BAD_TERM.test(n) || /(?:https?:\/\/|www\.)/i.test(n) || n.length>60; };
Watch.logSearch = function(q, has){
  var term=String(q||"").normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim().slice(0,60);
  if(term.length<2 || Watch.badTerm(term)) return;
  var day=new Date(Date.now()+8*3600000).toISOString().slice(0,10), sent=lsGet("jr_slog",{});
  if(sent.day!==day) sent={day:day,terms:[]};
  if(sent.terms.indexOf(term)>=0) return;
  sent.terms.push(term); if(sent.terms.length>200) sent.terms.shift(); lsSet("jr_slog",sent);
  try{ fetch(apiUrl("/watch/api/searchlog"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({term:term,results:!!has}),keepalive:true}).catch(function(){}); }catch(e){}
};
Object.assign(S.en,{ sGentle:"Let's look for something that blesses you. Try a topic like Prayer, Kindness or Courage." });
Object.assign(S.tl,{ sGentle:"Maghanap tayo ng bagay na pagpapala sa iyo. Subukan ang paksa tulad ng Panalangin, Kabaitan o Tapang." });
Watch.openSearch = function(){
  if(Watch.searchHidden()) return;
  switchTab("watch"); Watch.openFind();   /* v1.0.14: Discover tab removed */
};
var Discover = {
  render: function(){
    var b=document.getElementById("discoverBody"); if(!b) return; b.innerHTML="";
    var h=el("div","dh"); h.appendChild(el("b","",t("tDiscover"))); b.appendChild(h);
    if(Watch.searchHidden()){
      b.appendChild(el("div","card mut","🔒 "+t("sHidden")));
      var chips=el("div","topics wschips");
      TOPICS.forEach(function(tp){ if(Parent.active() && Parent.topics().indexOf(tp[0])<0) return;
        var c=el("button","tchip",tp[1]+" "+tp[li()+2]); c.addEventListener("click",function(){ var list=Watch.search("",tp[0]); if(list.length) Watch.openVideo(list[0].id); }); chips.appendChild(c); });
      b.appendChild(chips); return;
    }
    var o=el("div","wsearchP page"); Watch.buildSearch(o, true); b.appendChild(o);
  }
};

/* Open a library video in the swipe player (it becomes the active card and autoplays, muted unless sound was turned on). */
Watch.openVideo = function(id){
  switchTab("watch");
  var idx=-1; Watch.items.forEach(function(it,i){ if(idx<0 && it.type==="video" && it.v.id===id) idx=i; });
  if(idx<0) return false;
  var node=Watch.items[idx].node; if(node) node.scrollIntoView();
  Watch.setActive(idx);
  return true;
};
Watch.syncSearchBtn = function(){ var b=document.getElementById("wSearchBtn"); if(b) b.hidden=Watch.searchHidden(); };

Object.assign(S.en,{ share:"Share", more:"More", reactT:"React to this video", saveV2:"Save", langT:"Language", a2hs:"Add JesusReels to your Home screen for a full-screen experience.", a2hsBtn:"How?", a2hsHow:"On Android Chrome: tap ⋮ then “Add to Home screen” / “Install app”. On iPhone Safari: tap Share then “Add to Home Screen”.", menuT:"Menu" });
Object.assign(S.tl,{ share:"Ibahagi", more:"Iba pa", reactT:"Mag-react sa video na ito", saveV2:"I-save", langT:"Wika", a2hs:"Idagdag ang JesusReels sa Home screen para sa full-screen na karanasan.", a2hsBtn:"Paano?", a2hsHow:"Sa Android Chrome: i-tap ang ⋮ tapos “Add to Home screen” / “Install app”. Sa iPhone Safari: i-tap ang Share tapos “Add to Home Screen”.", menuT:"Menu" });

/* Discover tile with no thumbnail (e.g. Facebook): navy/gold gradient + Buddy smile + verse reference, never a black tile. */
Watch.tileFallback = function(r, v){
  r.classList.add("nofb"); r.style.backgroundImage="";
  if(r.querySelector(".tfb")) return;
  var f=el("span","tfb"); var a=el("span","av"); a.innerHTML=skinSvg(currentSkin()); f.appendChild(a);
  var vs=null; try{ vs=Watch.verseOf(v); }catch(e){}
  if(vs&&vs.ref) f.appendChild(el("span","tref","📖 "+vs.ref));
  f.appendChild(el("span","tsrc",v.provider==="facebook"?"📘 Facebook":v.provider==="tiktok"?"🎵 TikTok":(window.JRMulti&&JRMulti.label(v.provider)?"▶ "+JRMulti.label(v.provider):"▶ YouTube")));
  r.insertBefore(f,r.firstChild);
};

/* Facebook embeds often ignore autoplay: show one clean tap-to-play button on the active Facebook slide only.
 * The tap is a user gesture, so rebuilding the player with autoplay=true inside it lets Facebook start. */
Watch.fbTapOverlay = function(it){
  var s=it.node; if(!s) return; var old=s.querySelector(".fbtap"); if(old) old.remove();
  if(it.v.provider!=="facebook" || it.fbTapped) return;
  var b=el("button","fbtap"); b.setAttribute("aria-label",t("fbTap"));
  b.innerHTML='<span class="tri">▶</span><small></small>'; b.querySelector("small").textContent=t("fbTap");
  b.addEventListener("click",function(e){ e.stopPropagation(); it.fbTapped=true; b.remove(); Watch.dropFrame(it,true); Watch.ensureFrame(it,true); });
  s.appendChild(b);
};
/* Facebook: no playback API, so our sound button can't reach it. Point to Facebook's own controls and offer the Facebook app/site. */
Watch.fbSoundHint = function(it){
  openSheet(function(b){
    b.appendChild(el("h3","","🔊 "+t("fbSndT")));
    b.appendChild(el("p","",t("fbSndB")));
    if(Watch.sound){ var o=el("button","btn fire big","📘 "+t("fbOpen")); o.style.marginTop="8px"; o.addEventListener("click",function(){ closeSheet(); openExternal(it.v.url); }); b.appendChild(o); }
  });
};
Object.assign(S.en,{ fbSndT:"Sound on Facebook videos", fbSndB:"Facebook controls its own sound. Tap the video to show Facebook's controls, then tap the speaker icon there. Or open it on Facebook." });
Object.assign(S.tl,{ fbSndT:"Tunog sa Facebook videos", fbSndB:"Kontrolado ng Facebook ang tunog nito. I-tap ang video para lumabas ang controls ng Facebook, tapos i-tap ang speaker doon. O buksan ito sa Facebook." });
Object.assign(S.en,{ fbTap:"Tap to play" });
Object.assign(S.tl,{ fbTap:"I-tap para i-play" });

/* Player state from the embeds (postMessage). YouTube sends onReady once its API is ready, and info.playerState (1 = playing).
 * TikTok sends onStateChange (1 = playing).
 * ONE source of truth for sound: Watch.sound. It is applied to a player when that player is READY (onReady), when it starts
 * PLAYING, and on every activation. Commands sent before onReady are lost, which is why the first player at boot stayed muted:
 * we now remember readiness per player and (re)apply the sound state as soon as it reports ready. */
(function(){
  window.addEventListener("message", function(e){
    var d=e.data; if(typeof d==="string"){ try{ d=JSON.parse(d); }catch(x){ return; } }
    if(!d) return;
    var host=""; try{ host=new URL(e.origin).hostname; }catch(x){}
    var isYT=/youtube(-nocookie)?\.com$/.test(host);
    var it=null; Watch.items.forEach(function(x){ var f=x.node&&Watch.ifr(x.node); if(f&&f.contentWindow===e.source) it=x; });
    if(!it) return;
    var fr=Watch.ifr(it.node);
    if(isYT && d.event==="onError"){ Watch.unplayable(it,"yt_error_"+d.info); return; }
    if(isYT && d.info && typeof d.info==="object" && typeof d.info.muted==="boolean"){ if(it.mutedNow!==d.info.muted) Watch.diag("ytmuted", String(d.info.muted)+(Watch.items[Watch.active]===it?"":" [neighbour]")); it.mutedNow=d.info.muted; }   /* 1.0.10: real mute state from the player */
    if(isYT && d.info && typeof d.info==="object"){ var co=Watch.clipOff(it); if(typeof d.info.currentTime==="number") it.cur=Math.max(0,d.info.currentTime-co); if(it.v.clip) it.dur=it.v.clip.end-it.v.clip.start; else if(typeof d.info.duration==="number"&&d.info.duration>0) it.dur=d.info.duration; if(typeof d.info.currentTime==="number") Watch.scrubUpdate(it);
      if(!jrReelsOff() && it.v.clip && typeof d.info.currentTime==="number" && Watch.items[Watch.active]===it && (d.info.currentTime>=it.v.clip.end-0.3 || d.info.currentTime<co-2)){ if(!it.loopAt || Date.now()-it.loopAt>1500){ it.loopAt=Date.now(); Watch.cmd(it,"seekTo",[co,true]); Watch.cmd(it,"play"); it.cur=0; } } }
    if(isYT && d.event==="onReady"){ it.ready=true; if(fr) fr.ytListening=true; if(jrReelsOff()){ if(window.__jrKillMedia) window.__jrKillMedia("none-reels"); return; } Watch.applySound(it, true); if(Watch.items[Watch.active]===it){ Watch.resumePos(it); Watch.cmd(it,"play"); } return; }
    var st=null;
    if(isYT && d.info && typeof d.info.playerState==="number") st=d.info.playerState;
    else if(d["x-tiktok-player"] && d.type==="onCurrentTime" && d.value){ if(typeof d.value.currentTime==="number") it.cur=d.value.currentTime; if(typeof d.value.duration==="number"&&d.value.duration>0) it.dur=d.value.duration; Watch.scrubUpdate(it); return; }
    else if(d["x-tiktok-player"] && d.type==="onPlayerError"){ Watch.unplayable(it,"tiktok_error"); return; }
    else if(d["x-tiktok-player"] && (d.type==="onStateChange"||d.type==="onPlayerReady")) { if(d.type==="onPlayerReady"){ it.ready=true; Watch.applySound(it, true); if(Watch.items[Watch.active]===it){ Watch.resumePos(it); Watch.cmd(it,"play"); } return; } st=d.value; }
    if(st===null) return;
    if(isYT) it.ready=true;
    if(st!==it.lastSt){ it.lastSt=st; Watch.diag("state", (isYT?"yt ":"tt ")+st+(Watch.items[Watch.active]===it?"":" [neighbour]")); }
    if(st===1){
      it.playing=true;
      if(Watch.items[Watch.active]===it){ it.node.classList.add("playing"); Watch.applySound(it, true); }
      else { Watch.cmd(it,"pause"); if(isYT) Watch.cmd(it,"mute"); it.playing=false; }   /* a neighbour started: stop it */
    } else if(st===0){   /* ended: shorts replay by themselves */
      it.playing=false;
      if(Watch.items[Watch.active]===it){ if(isYT){ Watch.cmd(it,"seekTo",[Watch.clipOff(it),true]); } else { Watch.cmd(it,"seekTo",0); } Watch.cmd(it,"play"); Watch.applySound(it); it.cur=0; }
    } else if(st===2){ it.playing=false; }
  });
})();

/* ===== v1.0.14: Reels control strip (same design as the Series player): -10s / Play-Pause / +10s, a 40px scrub hitbox around a
 * glowing sunrise-gold rail with a draggable knob + live time preview, fixed-width timestamp. It sits in its own band UNDER the
 * feed (#wfeed ends above it), so it never covers the YouTube player, its logo or ads, the creator pill or the right rail. ===== */
(function(){
  var bar=document.getElementById("wctl"); if(!bar) return;
  var SV=function(p){ return "<svg viewBox='0 0 24 24' width='22' height='22' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>"+p+"</svg>"; };
  var PLAY="<svg viewBox='0 0 24 24' width='24' height='24' fill='currentColor'><path d='M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z'/></svg>";
  var PAUSE="<svg viewBox='0 0 24 24' width='24' height='24' fill='currentColor'><rect x='6' y='5' width='4.2' height='14' rx='1.2'/><rect x='13.8' y='5' width='4.2' height='14' rx='1.2'/></svg>";
  bar.innerHTML='<button class="srp-tb wc-bk" aria-label="Back 10 seconds">'+SV("<path d='M3.5 12a8.5 8.5 0 1 0 2.8-6.3'/><path d='M3 4v5h5'/>")+'<em>10</em></button>'+
    '<button class="srp-tb srp-pp wc-pp" aria-label="Play">'+PLAY+'</button>'+
    '<button class="srp-tb wc-fw" aria-label="Forward 10 seconds">'+SV("<path d='M20.5 12a8.5 8.5 0 1 1-2.8-6.3'/><path d='M21 4v5h-5'/>")+'<em>10</em></button>'+
    '<div class="srp-track wc-track" role="slider" aria-label="Seek"><div class="srp-rail"><i></i><b class="srp-knob"></b></div><span class="srp-tip"></span></div>'+
    '<span class="wc-time">0:00</span>';
  var bk=bar.querySelector(".wc-bk"), pp=bar.querySelector(".wc-pp"), fw=bar.querySelector(".wc-fw"), tr=bar.querySelector(".wc-track"), rail=tr.querySelector(".srp-rail"),
      fill=rail.querySelector("i"), knob=rail.querySelector(".srp-knob"), tip=tr.querySelector(".srp-tip"), tl=bar.querySelector(".wc-time"), dragging=false, pf=null, ppState=null;
  function fmtT(x){ x=Math.max(0,Math.floor(x||0)); var m=Math.floor(x/60), ss=x%60; return m+":"+(ss<10?"0":"")+ss; }
  function active(){ var it=Watch.items&&Watch.items[Watch.active]; return it&&it.type==="video"?it:null; }
  function seekable(it){ return !!(it && it.dur && (it.v.provider==="youtube" || it.v.provider==="tiktok" || it.v.provider==="vimeo")); }
  function paint(f,it){ var pc=(Math.max(0,Math.min(1,f))*100)+"%"; fill.style.width=pc; knob.style.left=pc; tip.style.left=pc; var d=(it&&it.dur)||0; tip.textContent=fmtT(f*d); tl.textContent=fmtT(f*d)+(d?" / "+fmtT(d):""); }
  function seek(it,to){ if(!seekable(it)) return; to=Math.max(0,Math.min(Math.max(0,it.dur-0.5),to));
    if(it.v.provider==="youtube") Watch.cmd(it,"seekTo",[to+Watch.clipOff(it),true]); else if(it.v.provider==="vimeo") Watch.cmd(it,"setCurrentTime",to); else Watch.cmd(it,"seekTo",to);
    if(!it.userPaused) Watch.cmd(it,"play"); it.cur=to; paint(to/it.dur,it); }
  Watch.ctlSync=function(it){ it=it||active(); var on=!!(it&&!it.userPaused&&it.playing);
    if(ppState!==on){ ppState=on; pp.innerHTML=on?PAUSE:PLAY; pp.setAttribute("aria-label",on?"Pause":"Play"); }
    bar.classList.toggle("off",!seekable(it)); pp.disabled=!it||it.v.provider==="facebook"||!!(window.JRMulti&&JRMulti.native(it.v.provider)); };
  Watch.scrubBind=function(it){ dragging=false; tr.classList.remove("drag"); paint(0,it&&it.type==="video"?it:null); Watch.ctlSync(it&&it.type==="video"?it:null); };
  Watch.scrubUpdate=function(it){ if(dragging||!it||Watch.items[Watch.active]!==it) return; var d=it.dur||0, c=it.cur||0; paint(d?Math.min(1,c/d):0,it); Watch.ctlSync(it); };
  bk.addEventListener("click",function(){ var it=active(); if(it) seek(it,(it.cur||0)-10); });
  fw.addEventListener("click",function(){ var it=active(); if(it) seek(it,(it.cur||0)+10); });
  pp.addEventListener("click",function(){ var it=active(); if(!it||!it.node||it.v.provider==="facebook") return;
    var playing=!it.userPaused&&!!it.playing;
    if(playing) Watch.togglePause(it.node,it.v);
    else if(it.userPaused) Watch.togglePause(it.node,it.v);
    else Watch.cmd(it,"play");
    Watch.ctlSync(it); });
  function frac(e){ var r=rail.getBoundingClientRect(); return Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width))); }
  tr.addEventListener("pointerdown",function(e){ var it=active(); if(!seekable(it)) return; e.preventDefault(); dragging=true; tr.classList.add("drag"); try{ tr.setPointerCapture(e.pointerId); }catch(x){} pf=frac(e); paint(pf,it); });
  tr.addEventListener("pointermove",function(e){ if(!dragging) return; pf=frac(e); paint(pf,active()); });
  function done(ok){ if(!dragging) return; dragging=false; tr.classList.remove("drag"); var it=active(); if(ok&&it&&pf!==null) seek(it,pf*it.dur); else if(it) Watch.scrubUpdate(it); pf=null; }
  tr.addEventListener("pointerup",function(){ done(true); }); tr.addEventListener("pointercancel",function(){ done(false); });
  tr.addEventListener("touchmove",function(e){ if(dragging) e.preventDefault(); },{passive:false});
  setInterval(function(){ if(document.body.classList.contains("watching")) Watch.ctlSync(); },500);   /* keeps Play/Pause right when YouTube's own controls pause it */
})();

/* Background refresh after a cached cold start: never interrupt what the user is watching.
 * If the first reel is unchanged, keep it and swap in the fresh list behind it; otherwise apply when the user next leaves the first reel. */
Watch.applyFresh = function(){
  if(!Watch.fromCache) return; Watch.fromCache=false;
  if(!Watch.feed || !Watch.feed.length) return;
  /* 1.0.10: viewed history is immutable. Never re-render; only append fresh videos that are not already in the feed. */
  try{
    var have={}; Watch.items.forEach(function(it){ if(it.type==="video"&&it.v) have[it.v.id]=1; });
    var f=document.getElementById("wfeed"); if(!f) return;
    var add=Watch.feed.filter(function(v){ return v && !have[v.id]; });
    try{ var badL=JSON.parse(localStorage.getItem("jr_unplayable")||"{}"); add=add.filter(function(v){ return !badL[v.id]; }); }catch(e){}
    add.forEach(function(v){ var i=Watch.items.length; var it={type:"video",v:v}; Watch.items.push(it);
      var sl=el("div","slide"); sl.setAttribute("data-i",i); sl.setAttribute("data-vid",v.id); it.node=sl; Watch.videoSlide(sl,v); f.appendChild(sl); if(Watch.obs) Watch.obs.observe(sl); });
    Watch.syncSoundBtns();
  }catch(e){}
};

/* Build 9: remember each reel's position for this session; swiping back resumes where you left off. */
Watch.pos = {};
Watch.savePos = function(it){ if(!it||it.type!=="video") return; var c=it.cur||0, d=it.dur||0; if(d && c>=d-1) c=0; Watch.pos[it.v.id]=c; };
Watch.resumePos = function(it){
  if(!it||it.type!=="video") return; var p=Watch.pos[it.v.id]; if(!p || p<1) return;
  var d=it.dur||0; if(d && p>=d-1){ p=0; }
  if(it.v.provider==="youtube"){ if(!it.ready) return; Watch.cmd(it,"seekTo",[p+Watch.clipOff(it),true]); }
  else if(it.v.provider==="tiktok"){ if(!it.ready) return; Watch.cmd(it,"seekTo",p); }
  else if(it.v.provider==="vimeo"){ if(!it.ready) return; Watch.cmd(it,"setCurrentTime",p); }
  else return;
  it.cur=p;
};

/* Share = deep link to this video (opens the app on that video when installed, else a preview page with Get JesusReels). */
/* Dec 17: ministry-first one-tap Share. Native share sheet; fallback sheet with Copy link / WhatsApp / Messenger / SMS.
 * Link opens the free web app on that exact clip (no login). */
Watch.SHARE_LINES = ["This blessed me today, and I think it will bless you too. 🙏","A little light for your day. ✨","Jesus loves you. Take a minute for this. 💛","Watched this and thought of you. God is good! 🙌","Some hope for your heart today. 🕊️"];
Watch.shareUrl = function(v){ var base="https://jr.vumda.workers.dev";
  if(v.clip&&v.clip.sid) return base+"/app/?series="+encodeURIComponent(v.clip.sid)+"&part="+(v.clip.n||1);
  return base+"/app/?v="+encodeURIComponent(v.id); };
Watch.shareMsg = function(v){ var vs=null; try{ vs=Watch.verseOf(v); }catch(e){}
  var h=0; String(v.id||"").split("").forEach(function(c){ h=(h*31+c.charCodeAt(0))|0; }); var line=Watch.SHARE_LINES[Math.abs(h)%Watch.SHARE_LINES.length];
  return "🎬 "+(v.title||APP.NAME)+"\n"+line+(vs&&vs.ref?"\n📖 "+vs.ref:"")+"\n▶ Watch free on JesusReels (no sign-up):"; };
Watch.shareVideo = function(v){ var url=Watch.shareUrl(v), text=Watch.shareMsg(v), title=v.title||APP.NAME;
  var ns=(typeof nativeShare==="function")?nativeShare():null;
  if(ns){ ns.share({title:title,text:text,url:url}).catch(function(e){ if(!/abort|cancel/i.test(String(e&&((e.name||"")+" "+(e.message||""))))) Watch.shareSheet(title,text,url); }); }
  else Watch.shareSheet(title,text,url); };
Watch.copy = function(s, btn){ var done=function(){ toast(t("copied")); if(btn) btn.textContent="✅ Link copied"; };
  var fb=function(){ try{ var ta=document.createElement("textarea"); ta.value=s; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); done(); }catch(e){} };
  try{ if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(s).then(done,fb); return; } }catch(e){} fb(); };
Watch.shareSheet = function(title, text, url){ var full=text+(url?" "+url:"");
  openSheet(function(b){ b.appendChild(el("h3","","💛 Share the blessing")); var pv=el("div","shpv"); pv.textContent=full; b.appendChild(pv);
    var cp=el("button","btn fire big","📋 Copy link"); cp.addEventListener("click",function(){ Watch.copy(full,cp); }); b.appendChild(cp);
    var row=el("div","shrow");
    [["💬 WhatsApp","https://wa.me/?text="+encodeURIComponent(full)],["💙 Messenger","fb-messenger://share/?link="+encodeURIComponent(url||"")],["✉️ SMS","sms:?&body="+encodeURIComponent(full)]].forEach(function(x){
      var a=el("a","shbtn",x[0]); a.href=x[1]; if(/^https:/.test(x[1])){ a.target="_blank"; a.rel="noopener noreferrer"; } row.appendChild(a); });
    b.appendChild(row); });
};
/* Dec 17: bottom-left Reels tab = pause / play while already on Reels */
Watch.tabTogglePlay = function(){ if(!document.body.classList.contains("watching")) return false;
  var it=Watch.items&&Watch.items[Watch.active]; if(!it||it.type!=="video"||!it.node||it.v.provider==="facebook") return false;
  Watch.hap(10); Watch.togglePause(it.node,it.v); return true; };
Watch.syncTabPP = function(){ var b=document.querySelector('#tabs button[data-tab="watch"]'); if(!b) return; var it=Watch.items&&Watch.items[Watch.active];
  var p=!!(it&&it.type==="video"&&it.userPaused&&document.body.classList.contains("watching")); b.classList.toggle("paused",p);
  var lb=b.querySelector("[data-s]"); if(lb){ if(p){ if(!lb.hasAttribute("data-orig")) lb.setAttribute("data-orig",lb.textContent); lb.textContent="Paused"; } else if(lb.hasAttribute("data-orig")){ lb.textContent=lb.getAttribute("data-orig"); lb.removeAttribute("data-orig"); } }
  b.setAttribute("aria-label", p?"Reels paused. Tap to play":"Reels"); try{ Watch.ctlSync(); }catch(e){} };
Watch.togglePause = function(s, v){
  var it=Watch.items[Watch.active]; if(!it||it.v!==v||v.provider==="facebook") return;
  var icon=s.querySelector(".pp");
  if(it.userPaused){ it.userPaused=false; Watch.cmd(it,"play"); if(icon) icon.remove(); Watch.flashIcon(s,"▶"); }
  else { it.userPaused=true; Watch.cmd(it,"pause"); if(!icon){ icon=el("div","pp","▶"); s.appendChild(icon); } }
  Watch.syncTabPP();
};

/* ===== Build 9 (Dec 16): feed search overlay. Main screen stays the full-screen feed.
 * Tap the search icon -> box opens over the playing video with autocomplete, recent and trending searches.
 * Submit -> the full-screen feed becomes the results (keep swiping). X / back -> normal feed at the same spot. ===== */
Watch.S = { active: null, savedIdx: 0, seq: 0, grid: false };
Watch.recent = function(){ try{ return JSON.parse(localStorage.getItem("jr_recent_q")||"[]"); }catch(e){ return []; } };
Watch.addRecent = function(q){ q=String(q||"").trim().slice(0,60); if(q.length<2) return; var r=Watch.recent().filter(function(x){ return x.toLowerCase()!==q.toLowerCase(); }); r.unshift(q); try{ localStorage.setItem("jr_recent_q", JSON.stringify(r.slice(0,8))); }catch(e){} };
Watch.hap = function(){};   /* v1.0.14: haptics off everywhere (owner heard buzz/noise feedback on taps) */
Watch.searchBtnSync = function(){ var b=document.getElementById("wSearchBtn"); if(b) b.hidden=Watch.searchHidden(); };
Watch.openFind = function(prefill){
  if(Watch.searchHidden()) return;
  Watch.hap(8);
  var old=document.getElementById("wfind"); if(old) old.remove();
  var o=el("div",""); o.id="wfind";
  var bar=el("div","wfbar");
  var back=el("button","wfback","‹"); back.setAttribute("aria-label","Back"); back.addEventListener("click",function(){ Watch.closeFind(); });
  var inp=el("input","wfinp"); inp.type="search"; inp.placeholder="Search JesusReels"; inp.setAttribute("aria-label","Search"); inp.autocomplete="off"; inp.enterKeyHint="search";
  var clr=el("button","wfclr","✕"); clr.setAttribute("aria-label","Clear"); clr.hidden=true;
  var go=el("button","wfgo","Search");
  bar.appendChild(back); bar.appendChild(inp); bar.appendChild(clr); bar.appendChild(go); o.appendChild(bar);
  var body=el("div","wfbody"); o.appendChild(body);
  document.getElementById("v-watch").appendChild(o);
  var it=Watch.items[Watch.active]; if(it&&it.type==="video") Watch.cmd(it,"pause");
  try{ history.pushState({jrFind:1},""); Watch.findHist=true; }catch(e){}
  var sugSeq=0, sugT=null;
  function chip(label, cls, fn){ var b=el("button","wfchip "+(cls||""),label); b.addEventListener("click",fn); return b; }
  function home(){
    body.innerHTML="";
    try{ if(window.JRTrends){ body.appendChild(el("div","wfh","Browse")); body.appendChild(JRTrends.searchChips()); } }catch(e){}   /* TA-20 */
    var rec=Watch.recent();
    if(rec.length){ var h=el("div","wfh"); h.appendChild(el("span","","Recent")); var c=el("button","wfclear","Clear"); c.addEventListener("click",function(){ try{ localStorage.removeItem("jr_recent_q"); }catch(e){} home(); }); h.appendChild(c); body.appendChild(h);
      var row=el("div","wfchips"); rec.forEach(function(q){ row.appendChild(chip("🕘 "+q,"",function(){ submit(q); })); }); body.appendChild(row); }
    body.appendChild(el("div","wfh","🔥 Trending searches"));
    var tr=el("div","wfchips"); body.appendChild(tr);
    var draw=function(list){ tr.innerHTML=""; (list||[]).slice(0,8).forEach(function(c){ tr.appendChild(chip(c.term,"gold",function(){ submit(c.term); })); }); };
    var cached=null; try{ cached=JSON.parse(localStorage.getItem("jr_trend")||"null"); }catch(e){}
    draw(cached&&cached.length?cached:["Jesus","prayer","worship","Christmas","animated Bible","Bible stories","deliverance","baptism"].map(function(x){ return {term:x}; }));
    fetch(apiUrl("/watch/api/trending?lang=en")).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.chips&&d.chips.length&&document.getElementById("wfind")){ draw(d.chips); try{ localStorage.setItem("jr_trend",JSON.stringify(d.chips)); }catch(e){} } }).catch(function(){});
  }
  function suggest(q){
    var seq=++sugSeq;
    fetch(apiUrl("/watch/api/suggest?q="+encodeURIComponent(q))).then(function(r){ return r.ok?r.json():null; }).then(function(d){
      if(seq!==sugSeq || !document.getElementById("wfind")) return;
      body.innerHTML="";
      var list=(d&&d.suggestions)||[];
      var ql=q.toLowerCase();
      if(!list.some(function(s){ return s.term.toLowerCase()===ql; })) list.unshift({term:q,kind:"typed"});
      list.slice(0,8).forEach(function(s){ var r=el("button","wfsug"); r.appendChild(el("span","i",s.kind==="creator"?"👤":"🔍")); var tx=el("span","t",s.term); r.appendChild(tx); r.appendChild(el("span","go","↖"));
        r.addEventListener("click",function(){ submit(s.term); }); body.appendChild(r); });
      ((d&&d.titles)||[]).forEach(function(x){ var r=el("button","wfsug"); r.appendChild(el("span","i","▶")); r.appendChild(el("span","t",x.title)); r.addEventListener("click",function(){ submit(q); }); body.appendChild(r); });
    }).catch(function(){});
    if(body.querySelector(".wfsug")===null){ body.innerHTML=""; var r0=el("button","wfsug"); r0.appendChild(el("span","i","🔍")); r0.appendChild(el("span","t",q)); r0.addEventListener("click",function(){ submit(q); }); body.appendChild(r0);
      try{ Watch.search(q).slice(0,5).forEach(function(v){ var r=el("button","wfsug"); r.appendChild(el("span","i","▶")); r.appendChild(el("span","t",v.title||"")); r.addEventListener("click",function(){ submit(q); }); body.appendChild(r); }); }catch(e){} }
  }
  function submit(q){
    q=String(q||"").trim(); if(q.length<1) return;
    if(Watch.badTerm(q)){ body.innerHTML=""; body.appendChild(el("div","wfnote","Let's look for something that blesses you. Try Prayer, Kindness or Courage.")); return; }
    Watch.addRecent(q); Watch.closeFind(true); Watch.runSearch(q);
  }
  inp.addEventListener("input",function(){ var q=inp.value.trim(); clr.hidden=!q; clearTimeout(sugT); if(!q){ home(); return; } sugT=setTimeout(function(){ suggest(q); },120); if(body.querySelector(".wfsug")===null) suggest(q); });
  inp.addEventListener("keydown",function(e){ if(e.key==="Enter"){ e.preventDefault(); submit(inp.value); } });
  clr.addEventListener("click",function(){ inp.value=""; clr.hidden=true; home(); inp.focus(); });
  go.addEventListener("click",function(){ submit(inp.value); });
  o.addEventListener("click",function(e){ if(e.target===o) Watch.closeFind(); });
  if(prefill){ inp.value=prefill; }
  home();
  setTimeout(function(){ inp.focus(); },60);
};
Watch.closeFind = function(keepHist){
  var o=document.getElementById("wfind"); if(o) o.remove();
  if(Watch.findHist && !keepHist){ Watch.findHist=false; try{ history.back(); }catch(e){} } else if(keepHist){ /* keep entry: back from results closes search */ }
  if(!Watch.S.active){ var it=Watch.items[Watch.active]; if(it&&it.type==="video"){ Watch.cmd(it,"play"); if(Watch.sound) Watch.applySound&&Watch.applySound(it); } }
};
Watch.runSearch = function(q){
  var seq=++Watch.S.seq;
  if(!Watch.S.snapOn){ Watch.S.snapOn=true; var fd0=document.getElementById("wfeed"); var ai=Watch.active;   /* snapshot ONCE per search session */
    if((ai<0 || !Watch.items[ai]) && fd0 && fd0.clientHeight) ai=Math.round(fd0.scrollTop/fd0.clientHeight);
    Watch.S.savedIdx=Math.max(0,ai); Watch.S.savedScroll=(fd0||{}).scrollTop||0;
    var curIt=Watch.items[Watch.S.savedIdx]; Watch.S.savedId=(curIt&&curIt.v)?curIt.v.id:null; Watch.S.savedItems=Watch.items.slice(); Watch.S.picked=false; }   /* Dec 17: remember the exact feed + video so exiting search returns to it (the feed re-ranks on every render) */
  Watch.S.active={q:q, loading:true};
  Watch.showResultsBar(q, null);
  Watch.renderSkeleton();
  var local=[]; try{ local=Watch.search(q).filter(function(v){ return !Watch.localBad(q,v); }); }catch(e){}
  /* Dec 17: no partial local render before the server answer (it flashed a different list, e.g. "deliverance"); keep the skeleton. Slow server: show local after 2.5 s. */
  var partialT=setTimeout(function(){ if(seq!==Watch.S.seq || !Watch.S.active || !Watch.S.active.loading) return; if(local.length){ Watch.S.active.loading=false; Watch.showResultFeed(q, local, null, true); } }, 2500);
  var t0=Date.now();
  fetch(apiUrl("/watch/api/search?q="+encodeURIComponent(q))).then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(seq!==Watch.S.seq || !Watch.S.active) return; clearTimeout(partialT);
    var list=d&&Array.isArray(d.results)?d.results.filter(function(v){ return Parent.allows(v); }):[];
    if(!list.length) list=local;   /* Dec 17: never pad with unrelated library videos */
    Watch.S.active={q:q, list:list, mode:d&&d.mode, intent:d&&d.intent};
    Watch.showResultFeed(q, list, d);
    Watch.logSearch(q, list.length>0);
  }).catch(function(){ if(seq!==Watch.S.seq || !Watch.S.active) return; clearTimeout(partialT); var list=local; Watch.S.active={q:q,list:list}; Watch.showResultFeed(q, list, null); });
};
Watch.localBad = function(q, v){ var t=String(v.title||""); if(/\b(nephilim|book of enoch|banned|scary|horror)\b/i.test(t)) return true; if(/\btogi\b/i.test(q) && !/\btogi\b/i.test(t)) return true; if(/\benoch\b/i.test(q) && !/\benoch\b/i.test(t)) return true; return false; };
Watch.renderSkeleton = function(){
  var f=document.getElementById("wfeed"); if(!f) return; if(Watch.obs) Watch.obs.disconnect();
  Watch.items.forEach(function(it){ if(it.type==="video"){ Watch.cmd(it,"pause"); } });
  f.innerHTML=""; var s=el("div","slide wskeleton"); s.innerHTML='<div class="sk skv"></div><div class="sk skl"></div><div class="sk skl short"></div><div class="skload">Searching…</div>'; f.appendChild(s);
};
Watch.showResultFeed = function(q, list, d, partial){
  var f=document.getElementById("wfeed"); if(!f) return;
  Watch.leave();
  if(Watch.obs) Watch.obs.disconnect(); f.innerHTML=""; Watch.active=-1;
  var built=null; try{ built=Watch.buildSearchFeed(q, list, d); }catch(e){ built=null; }
  Watch.items = built ? built.items : list.map(function(v){ return {type:"video",v:v}; });
  if(Watch.S.active && built){ Watch.S.active.direct = built.direct; }
  if(!partial){ try{ Watch.sessSignal(null, 2.5, String(q||"").toLowerCase().split(/\s+/)); list.slice(0,5).forEach(function(v){ if(v.match!==false) Watch.sessSignal(v, 0.6); }); }catch(e){} }
  if(!Watch.items.length) Watch.items=[{type:"empty"}];
  Watch.obs=new IntersectionObserver(function(es){ es.forEach(function(e){ var j=+e.target.getAttribute("data-i");
      if(e.isIntersecting&&e.intersectionRatio>=0.6){ if(jrReelsOff()) return; Watch.setActive(j); return; }
      if(j===Watch.active && e.intersectionRatio<0.85){ var it=Watch.items[j]; if(it&&it.type==="video"&&it.framed){ if(window.JRMulti && JRMulti.native(it.v.provider)) Watch.dropFrame(it); Watch.cmd(it,"pause"); } } }); },{root:f,threshold:[0,0.15,0.4,0.6,0.85,1]});
  Watch.items.forEach(function(it,i){ var s=el("div","slide"+(it.type!=="video"?" bcard":"")); s.setAttribute("data-i",i); it.node=s; if(it.type==="video") s.setAttribute("data-vid",it.v.id);
    if(it.type==="video"){ Watch.videoSlide(s,it.v); if(it.sec==="more"&&it.first) s.appendChild(el("div","morelike","More like this")); } else Watch.emptySlide(s); f.appendChild(s); Watch.obs.observe(s); });
  f.scrollTop=0;
  var direct = built ? built.direct : (d ? (d.directCount||0) : list.length);
  Watch.showResultsBar(q, {n:list.length, direct:direct, d:d, partial:partial});
  if(Watch.S.grid) Watch.showGrid(list);
};
Watch.showResultsBar = function(q, info){
  var top=document.getElementById("wtop"); if(!top) return;
  var b=document.getElementById("wresbar"); if(b) b.remove();
  top.classList.add("results");
  b=el("div",""); b.id="wresbar";
  var x=el("button","wrx","✕"); x.setAttribute("aria-label","Close search results"); x.addEventListener("click",function(){ Watch.exitSearch(); });
  var t=el("button","wrq"); t.appendChild(el("span","qi","🔍")); t.appendChild(el("span","qt",q)); t.appendChild(el("span","wrcnt","")); t.addEventListener("click",function(){ Watch.openFind(q); });
  var g=el("button","wrg","▦"); g.setAttribute("aria-label","Grid view"); g.addEventListener("click",function(){ Watch.hap(8); var gd=document.getElementById("wgrid"); if(gd){ gd.remove(); Watch.S.grid=false; Watch.syncGridBtn(); } else { Watch.S.grid=true; Watch.showGrid((Watch.S.active&&Watch.S.active.list)||[]); } });
  b.appendChild(x); b.appendChild(t); b.appendChild(g); top.appendChild(b);
  var note=document.getElementById("wresnote"); if(note) note.remove();
  if(info && !info.partial){
    var txt="";
    if(info.d && info.direct===0 && info.d.intent && info.d.intent.label) txt="Related faith videos: "+(info.d.intent.label.en||"");
    else if(info.d && info.direct>0 && info.direct<info.n) txt=info.direct+" for “"+q+"” · more related faith videos below";
    if(info.d && info.direct>0) txt=info.direct+" video"+(info.direct===1?"":"s");
    else if(info.n) txt=info.n+" video"+(info.n===1?"":"s");
    /* Dec 17g: never advertise a small number ("38 videos"); a subtle Live dot when live YouTube results are blended in */
    var cn=document.querySelector("#wresbar .wrcnt"); if(cn){ txt=""; cn.textContent=(info.d && (info.d.live || info.d.more))?"\u25CF Live":""; cn.classList.add("live"); }
  }
};
/* Dec 17g: endless search. Near the end of the results, ask the Worker for the next page of live Christian results (2 more query variations). */
Watch.searchMore = function(){ var A=Watch.S&&Watch.S.active; if(!A||!A.list||A.loading||A.moreBusy||A.moreDone) return; var q=A.q, seq=Watch.S.seq; A.page=(A.page||0)+1; if(A.page>8){ A.moreDone=true; return; } A.moreBusy=true;
  fetch(apiUrl("/watch/api/search?q="+encodeURIComponent(q)+"&page="+A.page)).then(function(r){ return r.ok?r.json():null; }).then(function(d){ A.moreBusy=false; if(seq!==Watch.S.seq||Watch.S.active!==A) return;
    var have={}; A.list.forEach(function(v){ have[v.vidId+(v.clip?":"+v.clip.start:"")]=1; have[v.id]=1; });
    var add=(d&&d.results||[]).filter(function(v){ if(!v||have[v.id]||have[v.vidId]) return false; try{ if(!Parent.allows(v)) return false; if(Watch.localBad(q,v)) return false; if(window.JRMulti&&JRMulti.spam&&JRMulti.spam(v)) return false; }catch(e){} have[v.vidId]=1; return true; });
    if(!add.length){ A.empty=(A.empty||0)+1; if(A.empty>=2||!(d&&d.more)) A.moreDone=true; else Watch.searchMore(); return; } A.empty=0;
    var f=document.getElementById("wfeed"); if(!f) return; if(Watch.items.length===1 && Watch.items[0].type==="empty"){ Watch.items=[]; f.innerHTML=""; }
    add.forEach(function(v){ A.list.push(v); var it={type:"video",v:v}; var i=Watch.items.length; Watch.items.push(it); var sl=el("div","slide"); sl.setAttribute("data-i",i); sl.setAttribute("data-vid",v.id); it.node=sl; Watch.videoSlide(sl,v); f.appendChild(sl); if(Watch.obs) Watch.obs.observe(sl); });
    if(document.getElementById("wgrid")) Watch.showGrid(A.list);
  }).catch(function(){ A.moreBusy=false; }); };
(function(){ var sa=Watch.setActive; Watch.setActive=function(i){ var r=sa.apply(this,arguments); try{ if(Watch.S&&Watch.S.active&&Watch.S.active.list&&i>=Watch.items.length-5) Watch.searchMore(); }catch(e){} return r; }; })();
Watch.showGrid = function(list){
  var old=document.getElementById("wgrid"); if(old) old.remove();
  var g=el("div",""); g.id="wgrid";
  list.forEach(function(v,i){ var t=el("button","wstile"); t.setAttribute("aria-label",v.title||"Video");
    var th=v.thumb||(v.provider==="youtube"&&v.vidId?"https://i.ytimg.com/vi/"+encodeURIComponent(v.vidId)+"/hqdefault.jpg":"");
    var im=el("span","th");
    if(th){ im.style.backgroundImage="url('"+String(th).replace(/'/g,"%27")+"')"; if(/ytimg\.com\/vi/.test(th)&&!/\/(oar\w*|maxresdefault|mqdefault)\.jpg/.test(th)) im.classList.add("lb"); }   /* 4:3 YouTube thumbs carry black bars: zoom to crop them */
    else t.classList.add("nofb");
    t.appendChild(im); t.appendChild(el("span","cap",v.title||""));
    t.addEventListener("click",function(){ g.remove(); Watch.S.grid=false; Watch.syncGridBtn();
      var idx=-1; for(var j=0;j<Watch.items.length;j++){ var x=Watch.items[j]; if(x.type==="video"&&x.v&&x.v.id===v.id){ idx=j; break; } }   /* find by video id, not list position */
      if(idx<0) idx=i; var it=Watch.items[idx]; if(it&&it.node){ it.node.scrollIntoView(); Watch.setActive(idx); if(Watch.S.active) Watch.S.picked=true; } });
    g.appendChild(t); });
  document.getElementById("v-watch").appendChild(g);
  Watch.syncGridBtn();
};
Watch.syncGridBtn = function(){ var g=document.querySelector("#wresbar .wrg"); if(!g) return; var on=!!document.getElementById("wgrid"); g.textContent=on?"\u25A4":"\u25A6"; g.setAttribute("aria-label",on?"Swipe view":"Grid view"); g.classList.toggle("on",on); g.setAttribute("aria-pressed",on?"true":"false"); };
Watch.exitSearch = function(fromPop){
  if(!Watch.S.active) return;
  Watch.S.seq++; Watch.S.active=null; Watch.S.grid=false;
  ["wresbar","wresnote","wgrid"].forEach(function(id){ var n=document.getElementById(id); if(n) n.remove(); });
  var top=document.getElementById("wtop"); if(top) top.classList.remove("results");
  Watch.leave();
  var snap=Watch.S.savedItems; Watch.S.savedItems=null;
  if(Watch.obs) Watch.obs.disconnect();   /* don't let the observer activate slide 0 before the scroll lands */
  if(snap&&snap.length){ var origBuild=Watch.build;   /* restore the exact feed order the user had before searching */
    Watch.build=function(){ Watch.items=snap.map(function(x){ var c={}; for(var k in x) c[k]=x[k]; c.node=null; return c; }); };
    try{ Watch.render(); } finally { Watch.build=origBuild; }
  } else Watch.render();
  if(Watch.obs) Watch.obs.disconnect();
  var idx=-1, sid=Watch.S.savedId; Watch.S.savedId=null; Watch.S.snapOn=false;
  if(sid){ for(var q2=0;q2<Watch.items.length;q2++){ var y=Watch.items[q2]; if(y.type==="video"&&y.v&&y.v.id===sid){ idx=q2; break; } } }
  if(idx<0) idx=Math.min(Watch.S.savedIdx||0, Watch.items.length-1);
  var f=document.getElementById("wfeed");
  var land=function(){ var it=Watch.items[idx]; if(!it||!it.node||!f) return; f.scrollTop=it.node.offsetTop; };
  land(); Watch.active=-1; Watch.setActive(idx);
  requestAnimationFrame(function(){ land(); if(Watch.active!==idx){ Watch.active=-1; Watch.setActive(idx); } });
  setTimeout(function(){ if(Watch.S.active) return; land(); if(Watch.active!==idx){ Watch.active=-1; Watch.setActive(idx); }
    if(Watch.obs) Watch.items.forEach(function(x){ if(x.node) Watch.obs.observe(x.node); }); },180);
  if(Watch.findHist && !fromPop){ Watch.findHist=false; try{ history.back(); }catch(e){} }
};
window.addEventListener("popstate", function(){
  if(document.getElementById("wfind")){ Watch.findHist=false; Watch.closeFind(); return; }
  if(Watch.S && Watch.S.active){ Watch.findHist=false; Watch.exitSearch(true); }
});

/* ===== Build 9 audio overhaul (Dec 16): pause in background / screen lock / call, volume-up unmutes, sound fallback ===== */
Watch.bgPaused = false;
Watch.pauseForBackground = function(why){
  if(Watch.bgPaused) return; Watch.bgPaused = true; Watch.diag("background", why||"");
  Watch.items.forEach(function(it){ if(it.type!=="video"||!it.framed) return; Watch.cmd(it,"pause"); if(it.v.provider==="youtube") Watch.cmd(it,"mute"); if(it.v.provider==="facebook" || (window.JRMulti && JRMulti.native(it.v.provider))) Watch.dropFrame(it); it.playing=false; if(it.node) it.node.classList.remove("playing"); });
};
Watch.resumeFromBackground = function(why){
  if(!Watch.bgPaused) return; Watch.bgPaused = false; Watch.diag("foreground", why||"");
  if(document.body && !document.getElementById("v-watch")) return;
  var vw=document.getElementById("v-watch"); if(vw && !vw.classList.contains("on")) return;   /* feed tab not showing */
  var it=Watch.items[Watch.active]; if(!it||it.type!=="video"||it.userPaused) return;
  if(it.v.provider==="facebook" && !Watch.ifr(it.node)) Watch.ensureFrame(it,true);
  else { Watch.applySound(it); Watch.cmd(it,"play"); }
};
Watch.volumeUp = function(){   /* Android: pressing volume up unmutes, like TikTok */
  if(Watch.sound && !Watch.soundBlocked) return;
  Watch.sound=true; Watch.soundBlocked=false; Watch.webUnlocked=true; Watch.saveSoundPref();
  var it=Watch.items[Watch.active];
  if(it&&it.type==="video"){ if(it.v.provider==="facebook"){ Watch.dropFrame(it,true); Watch.ensureFrame(it,true); } else { Watch.applySound(it); Watch.cmd(it,"play"); } }
  Watch.syncSoundBtns();
};
document.addEventListener("visibilitychange", function(){ if(document.hidden){ if(window.JRPip && JRPip.on) return; /* PiP window is visible: keep playing */ Watch.pauseForBackground("visibility"); } else Watch.resumeFromBackground("visibility"); });
window.addEventListener("pagehide", function(){ Watch.pauseForBackground(); });
window.addEventListener("pageshow", function(){ Watch.resumeFromBackground(); });
/* Native bridge events (MainActivity): background/foreground and audio focus (calls). */
window.JRAudio = {
  background: function(){ if(window.JRPip && JRPip.on) return; /* PiP: visible, keep playing (native does not call this in PiP) */ Watch.diag("native","background"); Watch.pauseForBackground("native"); },
  foreground: function(){ Watch.diag("native","foreground"); if(!document.hidden) Watch.resumeFromBackground("native"); },
  focusLost: function(){ Watch.diag("native","focusLost"); Watch.pauseForBackground("focus"); },
  focusGain: function(){ Watch.diag("native","focusGain"); if(!document.hidden) Watch.resumeFromBackground("focus"); },
  volumeUp: function(){ Watch.diag("native","volumeUp"); Watch.volumeUp(); }
};
/* Sound fallback: if sound is wanted but the active player never starts (provider refused unmuted autoplay),
 * start it muted and show one small "Tap for sound". Also if it starts but reports muted while sound is wanted. */
Watch.soundWatch = function(it){
  clearTimeout(Watch.sfT);
  if(!Watch.sound || !it || it.type!=="video" || it.v.provider==="facebook") return;
  /* 1.0.10 fix: "not playing yet" is NOT "sound blocked". On a phone the YouTube player often reports PLAYING only after
   * 5-6 s, so the old 3.5 s check muted the first video and turned sound off for the whole session.
   * Now: keep asking the active player to play with sound; only fall back to muted if it is really playing but stays muted,
   * or if it still has not started after ~12 s (then muted autoplay + one "Tap for sound"). */
  var t0=Date.now(), tries=0;
  var tick=function(){
    if(Watch.items[Watch.active]!==it || !Watch.sound || it.userPaused) return;
    if(Watch.bgPaused){ Watch.sfT=setTimeout(tick,1000); return; }
    var el=Date.now()-t0;
    if(it.playing){
      if(it.mutedNow && it.v.provider==="youtube"){
        tries++;
        if(tries<=3){ Watch.applySound(it); Watch.sfT=setTimeout(tick,700); return; }
        Watch.soundFallback(it); return;
      }
      return;   /* playing with sound */
    }
    if(el>7000 && !it.retried && it.v.provider==="youtube" && !Watch.webNeedsTap()){ it.retried=true; Watch.dropFrame(it); Watch.ensureFrame(it,true); }
    if(el>16000 && it.framed && !Watch.webNeedsTap()){ Watch.soundFallback(it); return; }
    if(it.framed && el>2500){ Watch.cmd(it,"play"); Watch.applySound(it); }
    Watch.sfT=setTimeout(tick,1000);
  };
  Watch.sfT=setTimeout(tick,2500);
};
Watch.webNeedsTap = function(){ return !Watch.isNative && !Watch.webUnlocked; };
(function(){ var prev=Watch.setActive; Watch.setActive=function(i){ var r=prev.apply(this,arguments); var it=Watch.items[Watch.active]; if(it&&it.type==="video") Watch.soundWatch(it); return r; }; })();


/* ===== Dec 16 (owner): search stays on topic; the main feed reacts within the session ===== */
(function(){
  var STOPW = {the:1,a:1,an:1,of:1,and:1,to:1,in:1,on:1,for:1,is:1,with:1,shorts:1,short:1,video:1,videos:1,bible:1,christian:1,god:1,this:1,that:1,you:1,your:1,my:1,his:1};
  function words(s){ return String(s||"").toLowerCase().split("#")[0].replace(/[^a-z0-9' ]+/g," ").split(/\s+/).filter(function(w){ return w.length>2 && !STOPW[w]; }); }
  function tags(v){ return String(v&&v.title||"").toLowerCase().split("#").slice(1).join(" ").replace(/[^a-z0-9' ]+/g," ").split(/\s+/).filter(Boolean); }
  function bookOf(v){ var r=v&&v.verse&&v.verse.ref; return r ? String(r).replace(/\s*\d.*$/,"").toLowerCase() : ""; }
  function chan(v){ return String((v&&(v.handle||v.author))||"").toLowerCase(); }
  function topics(v){ try{ return typeof tagsOf==="function" ? tagsOf(v) : []; }catch(e){ return []; } }
  Watch.buildSearchFeed = function(q, list, d){
    var direct=[], related=[];
    var hasFlags = list.some(function(v){ return typeof v.match==="boolean"; });
    list.forEach(function(v){ if(!hasFlags || v.match) direct.push(v); else related.push(v); });
    if(!direct.length){ direct=related; related=[]; }
    var P={terms:{}, chans:{}, books:{}, topics:{}};
    String(q||"").toLowerCase().split(/\s+/).forEach(function(w){ w=w.replace(/[^a-z0-9']/g,""); if(w.length>2 && !{the:1,and:1,for:1}[w]) P.terms[w]=3; });
    direct.slice(0,15).forEach(function(v){ words(v.title).forEach(function(w){ P.terms[w]=(P.terms[w]||0)+0.5; }); var c=chan(v); if(c) P.chans[c]=(P.chans[c]||0)+1; var b=bookOf(v); if(b) P.books[b]=(P.books[b]||0)+1; topics(v).forEach(function(t){ P.topics[t]=(P.topics[t]||0)+1; }); });
    function sim(v){ var s=0, tw=words(v.title).concat(tags(v));
      Object.keys(P.terms).forEach(function(w){ if(tw.some(function(t){ return t===w || (w.length>=4 && t.indexOf(w)===0); })) s+=P.terms[w]; });
      var c=chan(v); if(c && P.chans[c]) s+=1.5; var b=bookOf(v); if(b && P.books[b]) s+=0.8;
      topics(v).forEach(function(t){ if(P.topics[t]) s+=0.2; }); return s; }
    var seen={}; direct.concat(related).forEach(function(v){ seen[v.id]=1; });
    var pool=[]; try{ pool=Watch.library(); }catch(e){}
    var SYN={deliverance:["deliver","freedom","free","chains","set free","bondage"], deliver:["deliverance","freedom","free"], prayer:["pray","praying"], pray:["prayer"], worship:["praise"], baptism:["baptized","baptism"], christmas:["nativity","manger","birth of jesus"], enoch:["walked with god"], noah:["ark","flood"]};
    var qwords=String(q||"").toLowerCase().split(/\s+/).filter(function(w){ return w.length>2 && !{the:1,and:1,for:1,bible:1,christian:1}[w]; });
    var keys=[]; qwords.forEach(function(w){ keys.push(w); (SYN[w]||[]).forEach(function(x){ keys.push(x); }); });
    function onTopic(v){ if(!keys.length) return true; var t=String(v.title||"").toLowerCase(); return keys.some(function(k){ return t.indexOf(k)>=0; }); }
    var more = pool.filter(function(v){ return !seen[v.id] && !Watch.localBad(q,v) && onTopic(v); }).map(function(v){ return {v:v, s:sim(v)}; });
    related = related.filter(onTopic);
    var rel = related.filter(function(v){ return !Watch.localBad(q,v); }).map(function(v){ return {v:v, s:sim(v)+1}; });
    var cont = rel.concat(more).sort(function(a,b){ return b.s-a.s; }).map(function(x){ return x.v; });
    var spread=[], rest=cont.slice(), seen2={};
    rest = rest.filter(function(v){ if(seen2[v.id]) return false; seen2[v.id]=1; return true; });
    while(rest.length){ var prev=spread.length?chan(spread[spread.length-1]):(direct.length?chan(direct[direct.length-1]):""); var k=0; for(var i=0;i<rest.length;i++){ if(chan(rest[i])!==prev){ k=i; break; } } spread.push(rest.splice(k,1)[0]); }
    var out = direct.map(function(v){ return {type:"video", v:v, sec:"result"}; });
    spread.slice(0,40).forEach(function(v,i){ out.push({type:"video", v:v, sec:"more", first:i===0}); });
    return { items: out, direct: direct.length, more: Math.min(40, spread.length) };
  };

  Watch.sess = { terms:{}, topics:{}, chans:{}, n:0 };
  function bump(map, key, w){ if(!key) return; map[key]=(map[key]||0)*0.98 + w; }
  Watch.sessSignal = function(v, w, termList){
    var S=Watch.sess; S.n++;
    var tl = termList || (v ? words(v.title).concat(tags(v)) : []);
    tl.forEach(function(t){ t=String(t).toLowerCase(); if(t.length>2 && !STOPW[t]) bump(S.terms, t, w); });
    if(v){ topics(v).forEach(function(t){ bump(S.topics, t, w*0.6); }); bump(S.chans, chan(v), w*0.5); }
  };
  Watch.sessScore = function(v){
    var S=Watch.sess, s=0;
    words(v.title).concat(tags(v)).forEach(function(t){ if(S.terms[t]) s+=S.terms[t]; });
    topics(v).forEach(function(t){ if(S.topics[t]) s+=S.topics[t]; });
    var c=chan(v); if(c && S.chans[c]) s+=S.chans[c];
    return s;
  };
  Watch.chanOf = chan;
  Watch.rerankUpcoming = function(){
    if(Watch.S && Watch.S.active) return;
    if(!Watch.sess.n) return;
    Watch.maxSeen=Math.max(Watch.maxSeen||0, Watch.active);
    var start=Math.max(Watch.active+3, Watch.maxSeen+1); if(start>=Watch.items.length-1) return;   /* 1.0.10: current, next, next+1 and every already-viewed slide are locked */
    var tail=Watch.items.slice(start); if(tail.some(function(it){ return it.type!=="video" || !it.node; })) return;
    var scored=tail.map(function(it,i){ return {it:it, s:Watch.sessScore(it.v), i:i}; });
    var interest=scored.slice().sort(function(a,b){ return b.s-a.s || a.i-b.i; });
    var explore=scored.slice();
    var out=[], used={}, k=0;
    var prevCh = Watch.items[start-1] && Watch.items[start-1].v ? chan(Watch.items[start-1].v) : "";
    function pick(list){ var fb=-1; for(var i=0;i<list.length;i++){ var it=list[i].it; if(used[it.v.id]) continue; if(fb<0) fb=i; if(chan(it.v)!==prevCh){ used[it.v.id]=1; return it; } } if(fb>=0){ used[list[fb].it.v.id]=1; return list[fb].it; } return null; }
    while(out.length<tail.length){ k++; var wantExplore=(k%10)>=8;
      var it = wantExplore ? pick(explore) : pick(interest); if(!it) it=pick(explore); if(!it) break; out.push(it); prevCh=chan(it.v); }
    if(out.length!==tail.length) return;
    var f=document.getElementById("wfeed");
    out.forEach(function(it,j){ Watch.items[start+j]=it; });
    for(var j=start;j<Watch.items.length;j++){ var n=Watch.items[j].node; n.setAttribute("data-i",j); f.appendChild(n); }
  };
})();
