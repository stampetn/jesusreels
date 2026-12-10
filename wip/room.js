
/* ===================== HEALING ROOM (live) ===================== */
var LIVE_URL = "wss://tampo-live.vumda.workers.dev/room/main/ws";   /* "" = local-only mode ("Live room coming soon") */
var SITE_URL = "https://tampo-live.vumda.workers.dev";
var RULES = {en:["Lead with love: encourage, pray and forgive (1 Corinthians 13:4-7).","No blaming or naming people, no gossip.","Be kind: no bullying, hate or insults.","Keep personal info private: no phone numbers, addresses, links or social handles.","No arguing about churches or denominations. We're all here to pray and love.","Respect the Bible and everyone's faith journey.","Ages 13+ only. Report anything unsafe."],
 tl:["Pag-ibig ang una: magpalakas-loob, magdasal at magpatawad (1 Corinto 13:4-7).","Huwag manisi o magbanggit ng pangalan ng tao, walang tsismis.","Maging mabait: walang pambu-bully, poot o insulto.","Panatilihing pribado ang personal na impormasyon: walang numero, address, link o social handle.","Huwag magtalo tungkol sa simbahan o denominasyon. Nandito tayong lahat para magdasal at magmahal.","Igalang ang Bibliya at ang pananampalataya ng bawat isa.","13 taong gulang pataas lamang. I-report ang anumang hindi ligtas."]};
var R = {
 en:{room:"Healing Room",tag:"Healing together in His love",here:"{n} here now",offline:"Offline – reconnecting",soon:"Live room coming soon",connecting:"Connecting…",rules:"Rules",
  typing1:"{a} is typing…",typing2:"{a} and {b} are typing…",typingN:"{n} people typing…",buddyTyping:"Tampo Buddy is typing…",joined:"👋 {list} joined",andMore:" +{n}",newMsgs:"New messages ↓",
  k_prayer:"🙏 Prayer request",k_encourage:"💛 Encouragement",k_praise:"🎉 Praise report",k_verse:"📖 Verse card",k_reply:"",k_sticker:"",someone:"Someone",you:"You",
  praying:"Praying",amen:"Amen",nPraying:"{n} praying for this",collapsed:"🙏 {n} praying · {t} · tap to read",collapsed0:"🙏 Prayer request · {t} · tap to read",replies:"💬 {n} replies",reply1:"💬 1 reply",replyBtn:"💬 Reply",hideThread:"Hide replies",
  st_pray:"🙏 Praying for you",st_verse:"📖 Send a verse",st_notalone:"🤍 You're not alone",st_pray_t:"🙏 Praying for you",st_notalone_t:"🤍 You're not alone. Jesus is with you (Matthew 28:20).",
  join:"✨ Join the conversation",checkin:"🙏 Someone checked in{lv} · tap 🙏 to pray",checkinLv:" at {n}/120",encChip:"💛 Encourage someone",blessChip:"🌅 Share a blessing",
  m_prayer:"🙏 Pray for…",m_encourage:"💛 Encourage",m_praise:"🎉 Thank God!",ph_prayer:"Pray for… (optional short text)",ph_encourage:"Encourage someone…",ph_praise:"Share a blessing or answered prayer…",ph_reply:"Reply with love…",anon:"as Someone",
  lift:"Encourage someone too 💛",liftTo:"🙏 {t}",pinned:"📌 Blessing · {a}: {t}",
  qotd:"💭 Question of the day",daily:"📖 Verse of the day",dailySeason:"📖 Verse of the day · {s}",dailySg:"🕯️ Simbang Gabi · Night {n} of 9",moment:"🙏 Prayer moment",angelus:"🔔 The Angelus",momentAsk:"Let's pray together for everyone here. 🙏",
  praiseM:"🎉 Praise moment",praiseAsk:"Share one blessing from today.",starter:"",cheerM:"🌈 Cheer moment",
  prayTogether:"🙏 Pray together",prayingNow:"{n} praying now",momentIn:"{k} in {t}",kMoment:"🙏 Prayer moment",kAngelus:"🔔 Angelus",
  sgIn:"🕯️ Simbang Gabi in {n} days",sgIn1:"🕯️ Simbang Gabi tomorrow",sgNight:"🕯️ Simbang Gabi · Night {n}/9",
  watchSoon:"🎬 Watch Together in 5 min: {t}",watchNow:"🎬 Watch Together",watching:"{n} watching",tapPlay:"▶ Tap to play",onTikTok:"Watch on TikTok ↗",onYouTube:"Watch on YouTube ↗",watchDone:"🎬 Thank you for watching together.",reflectQ:"What did Jesus speak to your heart?",by:"by {a}",
  host:"HOST · BOT",a_reply:"↩️ Reply",a_verse:"📖 Send a verse",a_share:"🔗 Share as image",a_report:"🚩 Report",a_block:"🚫 Block user",a_profile:"👤 View profile",cancel:"Cancel",
  r_title:"Why are you reporting this?",r_bullying:"Bullying or harassment",r_hate:"Hate speech",r_sexual:"Sexual content",r_personal:"Personal info",r_spam:"Spam or scam",r_debate:"Arguing about churches",r_other:"Something else",
  reported:"Thank you. Our moderators will review it. 🤍",blockedT:"Blocked. You won't see their posts.",
  joinTitle:"Join the Healing Room",joinSub:"Pick a nickname. No email or login needed.",nickPh:"Nickname (3–20)",agree:"I'm 13 or older and agree to the community rules",joinBtn:"Join",notNow:"Not now",rulesTitle:"Community rules",
  e_need_join:"Pick a nickname first 🤍",e_nick_length:"Nickname must be 3–20 characters",e_nick_chars:"Letters, numbers, space, _ . - only",e_nick_bad:"Please choose a kind nickname",e_rules:"Please agree to the rules",e_rate:"Slow down a little 🙏 ({s}s)",e_dup:"You just posted that",e_link:"Links aren't allowed in the room",e_phone:"Phone numbers aren't allowed",e_email:"E-mail addresses aren't allowed",e_prayer_limit:"You've shared 3 prayer requests today. You can still encourage others 💛",e_slow:"Let's pause for {s}s and breathe with Jesus 🤍",e_local_only:"Paid stickers show only on your phone until purchase checks are on",e_not_owned:"Get this sticker pack in the Shop",e_empty:"Write something or pick a topic",e_gone:"That post is no longer available",e_server:"Something went wrong. Try again.",e_not_partner:"Only prayer partners can send cards",e_partner_unavailable:"Not available",e_no_moment:"The prayer moment has ended",e_bad_sticker:"Sticker not found",e_tip_invalid:"We couldn't verify that gift",
  offlinePost:"You're offline, so this wasn't posted. Buddy is still here for you:",
  bell:"Activity",noNotifs:"No activity yet. 🤍",n_prayed:"🙏 Someone prayed for your request",n_reply:"💬 {a} replied to your post",n_mention:"@ {a} mentioned you",n_partner_req:"🤝 {a} wants to be your prayer partner",n_partner_ok:"🤝 {a} is now your prayer partner",n_pcard:"{a} sent you: {c}",accept:"Accept",decline:"Decline",
  prayedFor:"Prayed for {n} people",streakT:"🔥 {n}-day prayer streak",favT:"Favorite verse",pickFav:"📖 Pick my favorite verse",partnerReq:"🤝 Ask to be prayer partners",partnerSent:"🤝 Request sent",partnerAccept:"🤝 Accept prayer partner",partnerRemove:"Unpartner",prayFor:"Pray for {a} today 🙏",sendCard:"Send {a} a card",since:"Here since {d}",
  b_enc:"💛 Encourager",b_plus:"✨ Tampo+ supporter",b_heart:"💝 Love gift",b_st:"🔥 {n}",
  c_pray:"🙏 Praying for you",c_verse:"📖 A verse for you",c_amen:"Amen 🙏",c_heart:"❤️ Sending love",
  ourFather:"🙏 Our Father (Matthew 6)",greeting:"🌹 Mary's greeting (Luke 1)",stickers:"😊 Stickers",nick:"✏️ Change nickname",rulesM:"📜 Community rules",shopM:"🛍️ Buddy Shop",invite:"💌 Invite friends",
  hiTitle:"Let's breathe with Jesus first",hiBreath:"Breathe in… and out… He is near.",hiPray:"Jesus, hold my heart right now. Give me Your peace. Amen.",hiPost:"Post my request",
  inviteText:"Join me in the Tampo App Healing Room 🤍 Bible-based encouragement and prayer. Free, no ads: {url}",shareFoot:"Tampo App · Healing together in His love",
  trustLive:"Live room — be kind. Messages are public in the room.",trustLocal:"Your chats stay on your phone",banned:"This device can't join the room.",
  sticker_pray:"Praying for you",sticker_dove:"Peace be with you",sticker_heart:"God is love",sticker_cross:"In the name of the Father, and of the Son, and of the Holy Spirit",sticker_sunrise:"New mercies every morning",sticker_anchor:"Hope anchors the soul",sticker_light:"Jesus, Light of the world",sticker_shepherd:"The Lord is my shepherd",sticker_rainbow:"God keeps His promises",sticker_candle:"A candle of prayer",sticker_loved:"Loved by God",sticker_peace:"Peace be with you",sticker_forgiven:"Forgiven",sticker_together:"Praying together",sticker_risen:"He is risen!",sticker_amen:"Amen!"},
 tl:{room:"Silid ng Paghilom",tag:"Sama-samang paghilom sa pag-ibig Niya",here:"{n} nandito ngayon",offline:"Offline – kumokonekta muli",soon:"Malapit na ang live room",connecting:"Kumokonekta…",rules:"Patakaran",
  typing1:"Nagta-type si {a}…",typing2:"Nagta-type sina {a} at {b}…",typingN:"{n} taong nagta-type…",buddyTyping:"Nagta-type si Tampo Buddy…",joined:"👋 Pumasok si {list}",andMore:" +{n}",newMsgs:"Bagong mensahe ↓",
  k_prayer:"🙏 Hiling na panalangin",k_encourage:"💛 Pampalakas-loob",k_praise:"🎉 Salamat sa Diyos",k_verse:"📖 Verse card",k_reply:"",k_sticker:"",someone:"Isang tao",you:"Ikaw",
  praying:"Nagdadasal",amen:"Amen",nPraying:"{n} nagdadasal para dito",collapsed:"🙏 {n} nagdadasal · {t} · i-tap para basahin",collapsed0:"🙏 Hiling na panalangin · {t} · i-tap para basahin",replies:"💬 {n} sagot",reply1:"💬 1 sagot",replyBtn:"💬 Sumagot",hideThread:"Itago ang mga sagot",
  st_pray:"🙏 Ipinagdadasal kita",st_verse:"📖 Magpadala ng verse",st_notalone:"🤍 Hindi ka nag-iisa",st_pray_t:"🙏 Ipinagdadasal kita",st_notalone_t:"🤍 Hindi ka nag-iisa. Kasama mo si Jesus (Mateo 28:20).",
  join:"✨ Sumali sa usapan",checkin:"🙏 May nag-check in{lv} · i-tap ang 🙏 para ipagdasal",checkinLv:" sa {n}/120",encChip:"💛 Palakasin ang iba",blessChip:"🌅 Mag-share ng biyaya",
  m_prayer:"🙏 Ipagdasal…",m_encourage:"💛 Palakasin",m_praise:"🎉 Salamat sa Diyos!",ph_prayer:"Ipagdasal ang… (opsyonal)",ph_encourage:"Palakasin ang loob ng iba…",ph_praise:"Mag-share ng biyaya o sinagot na dasal…",ph_reply:"Sumagot nang may pag-ibig…",anon:"bilang Isang tao",
  lift:"Palakasin din ang iba 💛",liftTo:"🙏 {t}",pinned:"📌 Biyaya · {a}: {t}",
  qotd:"💭 Tanong ngayong araw",daily:"📖 Verse ngayong araw",dailySeason:"📖 Verse ngayong araw · {s}",dailySg:"🕯️ Simbang Gabi · Ika-{n} ng 9",moment:"🙏 Sandali ng panalangin",angelus:"🔔 Ang Angelus",momentAsk:"Sabay tayong magdasal para sa lahat ng nandito. 🙏",
  praiseM:"🎉 Sandali ng papuri",praiseAsk:"Mag-share ng isang biyaya ngayong araw.",starter:"",cheerM:"🌈 Masayang sandali",
  prayTogether:"🙏 Sabay magdasal",prayingNow:"{n} nagdadasal ngayon",momentIn:"{k} sa {t}",kMoment:"🙏 Panalangin",kAngelus:"🔔 Angelus",
  sgIn:"🕯️ Simbang Gabi sa {n} araw",sgIn1:"🕯️ Simbang Gabi bukas",sgNight:"🕯️ Simbang Gabi · Ika-{n}/9",
  watchSoon:"🎬 Sabay Manood sa loob ng 5 min: {t}",watchNow:"🎬 Sabay Manood",watching:"{n} nanonood",tapPlay:"▶ I-tap para i-play",onTikTok:"Panoorin sa TikTok ↗",onYouTube:"Panoorin sa YouTube ↗",watchDone:"🎬 Salamat sa sabay na panonood.",reflectQ:"Ano ang sinabi ni Jesus sa puso mo?",by:"ni {a}",
  host:"HOST · BOT",a_reply:"↩️ Sumagot",a_verse:"📖 Magpadala ng verse",a_share:"🔗 I-share bilang larawan",a_report:"🚩 I-report",a_block:"🚫 I-block",a_profile:"👤 Tingnan ang profile",cancel:"Kanselahin",
  r_title:"Bakit mo ito ini-report?",r_bullying:"Pambu-bully o panliligalig",r_hate:"Mapoot na pananalita",r_sexual:"Sekswal na nilalaman",r_personal:"Personal na impormasyon",r_spam:"Spam o scam",r_debate:"Pagtatalo tungkol sa simbahan",r_other:"Iba pa",
  reported:"Salamat. Susuriin ito ng mga moderator. 🤍",blockedT:"Na-block. Hindi mo na makikita ang mga post nila.",
  joinTitle:"Sumali sa Silid ng Paghilom",joinSub:"Pumili ng palayaw. Walang email o login.",nickPh:"Palayaw (3–20)",agree:"13 taong gulang pataas ako at sumasang-ayon sa mga patakaran",joinBtn:"Sumali",notNow:"Mamaya na",rulesTitle:"Mga patakaran",
  e_need_join:"Pumili muna ng palayaw 🤍",e_nick_length:"3–20 titik ang palayaw",e_nick_chars:"Titik, numero, espasyo, _ . - lamang",e_nick_bad:"Pumili ng mabait na palayaw",e_rules:"Sumang-ayon muna sa mga patakaran",e_rate:"Dahan-dahan lang 🙏 ({s}s)",e_dup:"Kaka-post mo lang niyan",e_link:"Bawal ang link sa room",e_phone:"Bawal ang numero ng telepono",e_email:"Bawal ang email address",e_prayer_limit:"Nakapag-share ka na ng 3 hiling ngayon. Puwede ka pa ring magpalakas ng loob ng iba 💛",e_slow:"Huminto muna tayo ng {s}s at huminga kasama si Jesus 🤍",e_local_only:"Sa phone mo lang makikita ang bayad na sticker hangga't hindi pa naka-on ang purchase check",e_not_owned:"Kunin ang sticker pack sa Shop",e_empty:"Sumulat o pumili ng paksa",e_gone:"Wala na ang post na iyan",e_server:"May mali. Subukan ulit.",e_not_partner:"Prayer partners lang ang puwedeng magpadala ng card",e_partner_unavailable:"Hindi available",e_no_moment:"Tapos na ang sandali ng panalangin",e_bad_sticker:"Walang ganyang sticker",e_tip_invalid:"Hindi ma-verify ang regalo",
  offlinePost:"Offline ka kaya hindi ito na-post. Nandito pa rin si Buddy para sa iyo:",
  bell:"Aktibidad",noNotifs:"Wala pang aktibidad. 🤍",n_prayed:"🙏 May nagdasal para sa hiling mo",n_reply:"💬 Sumagot si {a} sa post mo",n_mention:"@ Binanggit ka ni {a}",n_partner_req:"🤝 Gustong maging prayer partner mo si {a}",n_partner_ok:"🤝 Prayer partner mo na si {a}",n_pcard:"Nagpadala si {a}: {c}",accept:"Tanggapin",decline:"Tanggihan",
  prayedFor:"Nagdasal para sa {n} tao",streakT:"🔥 {n} araw na sunod-sunod na dasal",favT:"Paboritong verse",pickFav:"📖 Pumili ng paboritong verse",partnerReq:"🤝 Maging prayer partners",partnerSent:"🤝 Naipadala ang hiling",partnerAccept:"🤝 Tanggapin bilang prayer partner",partnerRemove:"Alisin bilang partner",prayFor:"Ipagdasal si {a} ngayon 🙏",sendCard:"Padalhan si {a} ng card",since:"Nandito mula {d}",
  b_enc:"💛 Encourager",b_plus:"✨ Tampo+ supporter",b_heart:"💝 Love gift",b_st:"🔥 {n}",
  c_pray:"🙏 Ipinagdadasal kita",c_verse:"📖 Isang verse para sa iyo",c_amen:"Amen 🙏",c_heart:"❤️ Nagpapadala ng pagmamahal",
  ourFather:"🙏 Ama Namin (Mateo 6)",greeting:"🌹 Pagbati kay Maria (Lucas 1)",stickers:"😊 Stickers",nick:"✏️ Palitan ang palayaw",rulesM:"📜 Mga patakaran",shopM:"🛍️ Buddy Shop",invite:"💌 Mag-imbita",
  hiTitle:"Huminga muna tayo kasama si Jesus",hiBreath:"Huminga nang malalim… at ilabas… Malapit Siya.",hiPray:"Jesus, hawakan Mo ang puso ko ngayon. Bigyan Mo ako ng Iyong kapayapaan. Amen.",hiPost:"I-post ang hiling ko",
  inviteText:"Samahan mo ako sa Silid ng Paghilom ng Tampo App 🤍 Pampalakas-loob at dasal mula sa Bibliya. Libre, walang ads: {url}",shareFoot:"Tampo App · Sama-samang paghilom sa pag-ibig Niya",
  trustLive:"Live room — maging mabait. Pampubliko ang mga mensahe sa room.",trustLocal:"Nasa phone mo lang ang chats mo",banned:"Hindi makakasali ang device na ito sa room.",
  sticker_pray:"Ipinagdadasal kita",sticker_dove:"Sumainyo ang kapayapaan",sticker_heart:"Ang Diyos ay pag-ibig",sticker_cross:"Sa ngalan ng Ama, at ng Anak, at ng Espiritu Santo",sticker_sunrise:"Bagong awa tuwing umaga",sticker_anchor:"Ang pag-asa ay angkla ng kaluluwa",sticker_light:"Jesus, Ilaw ng sanlibutan",sticker_shepherd:"Si Yahweh ang aking pastol",sticker_rainbow:"Tapat ang Diyos sa pangako",sticker_candle:"Kandila ng panalangin",sticker_loved:"Mahal ka ng Diyos",sticker_peace:"Sumainyo ang kapayapaan",sticker_forgiven:"Pinatawad",sticker_together:"Sabay tayong magdasal",sticker_risen:"Siya'y muling nabuhay!",sticker_amen:"Amen!"}
};
var STICKER_EMOJI = {pray:"🙏",dove:"🕊️",heart:"❤️",cross:"✝️",sunrise:"🌅",anchor:"⚓",light:"🕯️",shepherd:"🐑",rainbow:"🌈",candle:"🕯️",loved:"💖",peace:"🕊️",forgiven:"🤍",together:"🙌",risen:"🌄",amen:"🙏"};
var STICKER_PACKS = {basic:["pray","dove","heart","cross"],stickers_hope:["sunrise","anchor","light","shepherd","rainbow","candle"],stickers_love:["loved","peace","forgiven","together","risen","amen"]};
var NAME_COLORS = {gold:"#ffd166",rose:"#ff8fab",sky:"#7fdbff",mint:"#7ef2c4",lavender:"#c3a6ff"};
function r(k){ var o=R[lang]; return o[k]!==undefined?o[k]:R.en[k]; }
function lvColor(n){ n=clamp(n||60); var p=(n-1)/119; var a=[39,217,255], b=[138,92,255], c=[255,61,46]; var x=p<.5?a:b, y=p<.5?b:c, q=p<.5?p*2:(p-.5)*2; return "rgb("+x.map(function(v,i){return Math.round(v+(y[i]-v)*q);}).join(",")+")"; }
function uidColor(u){ var h=0; for(var i=0;i<(u||"").length;i++) h=(h*31+u.charCodeAt(i))%360; return "hsl("+h+",80%,72%)"; }
function lsGet(k,d){ try{ var v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
function hexId(){ var a=new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a,function(b){return ("0"+b.toString(16)).slice(-2);}).join(""); }
function vtext(vid,l){ var v=V[vid]; if(!v) return ""; return v[0]+" – "+v[(l||lang)==="en"?1:2]; }
function relMin(ms){ var m=Math.max(1,Math.round(ms/60000)); if(m<60) return m+" min"; var h=Math.floor(m/60); return h+" h"+(m%60?" "+(m%60)+" min":""); }

var Room = {
  active: !!LIVE_URL, ws:null, state:"idle", backoff:1000, timer:null, me:{uid:null,nick:null}, did:null,
  feed:[], byId:{}, mine:{}, ownAnon:{}, threads:{}, openThreads:{}, people:[], online:0, typing:{}, cfg:{collapse:{prays:5,ageMs:600000},msgMax:300}, moment:null, video:null,
  mode:"encourage", anon:false, replyTo:null, unread:0, notifs:[], partners:[], pin:[], blocked:lsGet("tampo_blocked",[]), blockedMids:lsGet("tampo_blocked_mids",[]),
  boostUntil:0, verify:false, ents:{items:[],plus:false}, atBottom:true, pendingNew:0, lastPostKind:null, actions:{}, watching:null, queue:[]
};
Room.init = function(){
  Room.did = lsGet("tampo_did",null); if(!Room.did){ Room.did=hexId(); lsSet("tampo_did",Room.did); }
  Room.me.nick = lsGet("tampo_nick",null);
  document.body.classList.toggle("room",Room.active);
  var m=$("#msgs"); m.classList.add("feed");
  m.addEventListener("scroll",function(){ var at=m.scrollHeight-m.scrollTop-m.clientHeight<60; Room.atBottom=at; if(at){ Room.pendingNew=0; $("#newPill").classList.remove("on"); } },{passive:true});
  $("#newPill").addEventListener("click",function(){ scrollDown(); });
  Room.drawLive();
  if(Room.active){ Room.connect(); document.addEventListener("visibilitychange",function(){ if(!document.hidden&&Room.state!=="open"){ Room.backoff=1000; Room.connect(); } }); window.addEventListener("online",function(){ Room.backoff=1000; Room.connect(); }); }
  setInterval(Room.tick,30000); Room.tick();
};
Room.live = function(){ return Room.active && Room.state==="open"; };
Room.connect = function(){
  if(!Room.active||Room.state==="open"||Room.state==="connecting") return;
  clearTimeout(Room.timer); Room.state="connecting"; Room.drawLive();
  var ws; try{ ws=new WebSocket(LIVE_URL); }catch(e){ Room.retry(); return; }
  Room.ws=ws;
  ws.onopen=function(){ ws.send(JSON.stringify({t:"hello",did:Room.did,lang:lang,lv:level})); };
  ws.onmessage=function(e){ var d; try{ d=JSON.parse(e.data); }catch(x){ return; } Room.on(d); };
  ws.onclose=function(e){ if(Room.ws!==ws) return; Room.state=(e.code===4003)?"banned":"closed"; Room.drawLive(); if(Room.state!=="banned") Room.retry(); };
  ws.onerror=function(){ try{ws.close();}catch(x){} };
};
Room.retry = function(){ clearTimeout(Room.timer); var d=Math.min(30000,Room.backoff)*(0.7+Math.random()*0.6); Room.backoff=Math.min(30000,Room.backoff*2); Room.timer=setTimeout(Room.connect,d); };
Room.send = function(o){ if(Room.ws&&Room.ws.readyState===1){ Room.ws.send(JSON.stringify(o)); return true; } return false; };
Room.drawLive = function(){
  var p=$("#livePill"); if(!p) return; p.className="live"; var t;
  if(!Room.active){ t=r("soon"); }
  else if(Room.state==="open"){ p.classList.add("on"); t=fmt(r("here"),{n:Room.online}); }
  else if(Room.state==="banned"){ p.classList.add("off"); t=r("banned"); }
  else if(Room.state==="connecting"&&!Room.everOpen){ t=r("connecting"); }
  else { p.classList.add("off"); t=r("offline"); }
  $("#liveTxt").textContent=t;
  $("#trust").textContent=Room.active?r("trustLive"):r("trustLocal");
  $("#roomLbl").textContent=Room.active?r("room"):t_("chat");
};
function t_(k){ return t(k); }
Room.on = function(d){
  switch(d.t){
  case "welcome":
    Room.state="open"; Room.everOpen=true; Room.backoff=1000; Room.me.uid=d.you.uid; if(d.you.nick){ Room.me.nick=d.you.nick; lsSet("tampo_nick",d.you.nick); } else if(Room.me.nick){ Room.me.nick=null; }
    Room.cfg=d.cfg||Room.cfg; Room.feed=[]; Room.byId={}; Room.mine=d.mine||{}; Room.ownAnon={}; (d.ownAnon||[]).forEach(function(i){Room.ownAnon[i]=1;});
    (d.history||[]).forEach(function(m){ Room.add(m,false); });
    Room.online=d.online; Room.people=d.people||[]; Room.moment=d.moment; Room.video=d.video&&d.video.now; Room.nextVideo=d.video&&d.video.next; Room.boostUntil=d.boostUntil||0; Room.verify=!!d.verify; Room.ai=!!d.ai;
    Room.unread=d.you.unread||0; Room.partners=d.you.partners||[]; Room.pin=d.you.pin||[]; Room.youInfo=d.you;
    Room.ents=d.ents||Room.ents; Shop.mergeServer(d.ents);
    Room.drawLive(); Room.renderFeed(); Room.drawPresence(); Room.drawMoment(); Room.drawVideo(); Room.drawBell(); Room.drawSugg(); drawChips(); Room.tick();
    if(Shop.pendingTokens().length) Room.send({t:"ent",items:Shop.pendingTokens()});
    if(Room.me.nick&&Shop.cos.color) Room.send({t:"cos",color:Shop.cos.color,skin:Shop.cos.skin||"default"});
    while(Room.queue.length) Room.send(Room.queue.shift());
    break;
  case "msg": Room.add(d.m,true); break;
  case "rx": d.u.forEach(function(u){ var m=Room.byId[u.id]; if(m){ var old=m.c||[0,0,0]; m.c=u.c; Room.updateRx(m); (u.fx||[]).forEach(function(k){ Room.particle(k==="pray"?"🙏":k==="amen"?"🙌":"❤️"); }); } }); break;
  case "myrx": Room.mine[d.id]=d.v; var mm=Room.byId[d.id]; if(mm) Room.updateRx(mm); break;
  case "rc": var pm=Room.byId[d.id]; if(pm){ pm.rc=d.rc; Room.updateRx(pm); } break;
  case "thread": Room.threads[d.id]=d.list; Room.drawThread(d.id); break;
  case "pres": Room.online=d.n; Room.people=d.people||[]; if(Room.moment) Room.moment.n=d.praying||Room.moment.n; Room.watchingN=d.watching||0; Room.drawLive(); Room.drawPresence(); Room.drawMoment(); Room.drawVideoCount(); break;
  case "typing": Room.typing[d.uid]={nick:d.nick,until:Date.now()+4500}; Room.drawTyping(); setTimeout(Room.drawTyping,4600); break;
  case "joined": Room.joinLine(d.nicks,d.more); break;
  case "hide": Room.remove(d.id); break;
  case "ownanon": Room.ownAnon[d.id]=1; break;
  case "mine": Room.actions[d.id]=d.actions; var mn=Room.byId[d.id]; if(mn) Room.redraw(mn); break;
  case "private": Room.addLocal({who:"bot",gen:function(){return d.m.text;},priv:true}); break;
  case "posted": if(d.kind==="prayer"){ Room.lastPostKind="prayer"; Room.drawSugg(true); } else Room.lastPostKind=d.kind; if(Room.youInfo){ Room.youInfo.enc=d.enc; } break;
  case "err": Room.err(d); break;
  case "joinedok": Room.me.nick=d.nick; lsSet("tampo_nick",d.nick); closeSheet(); toast("🤍 "+d.nick); Room.drawSugg(); if(Room.afterJoin){ var f=Room.afterJoin; Room.afterJoin=null; f(); } break;
  case "notif": Room.unread++; Room.notifs.unshift(d.n); Room.drawBell(); if(d.n.k!=="prayed"||Math.random()<.5) toast(Room.notifText(d.n)); break;
  case "notifs": Room.notifs=d.list; Room.drawNotifs(); break;
  case "partners": Room.partners=d.list; Room.pin=d.pin||[]; Room.tick(); break;
  case "profile": Room.drawProfile(d); break;
  case "blocked": toast(r("blockedT")); break;
  case "reported": toast(r("reported")); break;
  case "moment": Room.moment=d.key?{key:d.key,end:d.end,n:d.n||0,vid:d.vid}:null; Room.drawMoment(); break;
  case "boost": Room.boostUntil=d.until; drawChips(); setTimeout(drawChips,d.until-Date.now()+500); break;
  case "fx": if(d.k==="dance") danceAll(); if(d.k==="candle") Room.candle(); break;
  case "video": Room.video=d.v; Room.watching=null; Room.drawVideo(); break;
  case "ent": Shop.mergeServer(d); break;
  case "tipok": break;
  case "cosok": break;
  case "pcardok": toast("🙏 ✓"); break;
  case "favok": toast("📖 ✓"); break;
  case "banned": Room.state="banned"; Room.drawLive(); toast(r("banned")); break;
  }
};
Room.err = function(d){
  if(d.code==="need_join"){ Room.openJoin(); return; }
  var s=r("e_"+d.code)||r("e_server"); toast(fmt(s,{s:Math.ceil((d.retryMs||1000)/1000)}));
  if(d.code==="nick_length"||d.code==="nick_chars"||d.code==="nick_bad"||d.code==="rules"){ var e=$("#joinErr"); if(e) e.textContent=fmt(s,{s:0}); }
};
Room.add = function(m,live){
  if(Room.byId[m.id]) return;
  if(m.uid&&Room.blocked.indexOf(m.uid)>-1) return;
  if(Room.blockedMids.indexOf(m.id)>-1) return;
  if(m.parent){ var root=Room.byId[m.parent]; if(Room.threads[m.parent]){ Room.threads[m.parent].push(m); Room.drawThread(m.parent); } if(root&&live&&Room.openThreads[m.parent]) {} if(live&&m.mentions&&m.mentions.indexOf(Room.me.uid)>-1) Room.particle("✨"); return; }
  Room.feed.push(m); Room.byId[m.id]=m;
  if(Room.feed.length>160){ var old=Room.feed.shift(); delete Room.byId[old.id]; var on=document.getElementById("p_"+old.id); if(on) on.remove(); }
  if(live){ var box=$("#msgs"); box.appendChild(Room.build(m,true)); Room.drawPinned();
    if(Room.atBottom||m.uid===Room.me.uid) scrollDown(); else { Room.pendingNew++; $("#newPill").textContent=r("newMsgs"); $("#newPill").classList.add("on"); }
    if(m.key==="cheer") danceAll();
  }
};
Room.remove = function(id){ var i=-1; Room.feed.forEach(function(m,j){ if(m.id===id) i=j; }); if(i>-1) Room.feed.splice(i,1); delete Room.byId[id]; var n=document.getElementById("p_"+id); if(n) n.remove(); Object.keys(Room.threads).forEach(function(k){ Room.threads[k]=Room.threads[k].filter(function(x){return x.id!==id;}); }); Room.drawPinned(); };
Room.local = [];
Room.addLocal = function(m){ m.time=new Date(); m.local=1; m.id="l"+Date.now()+Math.random().toString(36).slice(2,6); m.ts=Date.now(); Room.feed.push(m); Room.byId[m.id]=m; $("#msgs").appendChild(Room.build(m,true)); scrollDown(); };
Room.renderFeed = function(){
  var box=$("#msgs"); box.innerHTML=""; var fr=document.createDocumentFragment();
  Room.feed.forEach(function(m){ fr.appendChild(Room.build(m,false)); }); box.appendChild(fr); Room.drawPinned(); scrollDown();
};
Room.redraw = function(m){ var n=document.getElementById("p_"+m.id); if(n){ n.replaceWith(Room.build(m,false)); } };
Room.isMine = function(m){ return (m.uid&&m.uid===Room.me.uid)||!!Room.ownAnon[m.id]; };
Room.collapsedNow = function(m){ if(m.kind!=="prayer"||Room.isMine(m)||m.expanded) return false; var c=Room.cfg.collapse||{prays:5,ageMs:600000}; return ((m.c&&m.c[0])||0)>=c.prays || (Date.now()-m.ts)>c.ageMs; };
Room.botText = function(m){
  var a=m.args||{}, l=lang;
  switch(m.key){
  case "daily": var s=SEASONS[a.season]; var head=a.sg?fmt(r("dailySg"),{n:a.sg}):(s&&a.season!=="ordinary"?fmt(r("dailySeason"),{s:s.em+" "+s.lab[li()]}):r("daily")); return head+"\n\n"+vline(a.vid,l)+"\n\n🙏 "+(l==="en"?"Jesus, speak to us through Your Word today.":"Jesus, magsalita Ka sa amin sa pamamagitan ng Iyong Salita ngayon.");
  case "qotd": return r("qotd")+"\n\n"+(QOTD[a.i]||QOTD[0])[li()];
  case "moment": return r("moment")+"\n\n"+vline(a.vid,l)+"\n\n"+r("momentAsk");
  case "angelus": return r("angelus")+"\n\n"+PRAYERS2.angelus[l]+"\n\n"+vline("lk138",l);
  case "starter": return (STARTER_Q[a.i]||STARTER_Q[0])[li()];
  case "praise": return r("praiseM")+"\n\n"+vline(a.vid,l)+"\n\n🌅 "+r("praiseAsk");
  case "cheer": return T[l].cheerIntro+"\n\n"+vline(a.vid,l)+"\n\n🌈 "+(l==="en"?"What made you smile today? Jesus loves your joy.":"Ano ang nagpangiti sa iyo ngayon? Mahal ni Jesus ang saya mo.");
  case "watchsoon": return fmt(r("watchSoon"),{t:a.title||""});
  case "watchnow": return r("watchNow")+(m.video?"\n"+m.video.title+"\n"+fmt(r("by"),{a:m.video.author}):"");
  case "watchdone": return r("watchDone")+(a.cap&&a.cap[l]?"\n"+a.cap[l]:"")+"\n\n"+vline(a.vid||"jn812",l)+"\n\n🙏 "+r("reflectQ");
  }
  return m.text||"";
};
Room.textNode = function(s){ /* text with highlighted @mentions, no HTML injection */
  var f=document.createDocumentFragment(), re=/@[\p{L}\p{N}_.\-]+/gu, last=0, x; s=String(s||"");
  while((x=re.exec(s))){ f.appendChild(document.createTextNode(s.slice(last,x.index))); var sp=el("span","mention",x[0]); f.appendChild(sp); last=x.index+x[0].length; }
  f.appendChild(document.createTextNode(s.slice(last))); return f;
};
Room.build = function(m,animate){
  var row;
  if(m.local){ row=el("div","post bot priv"); row.id="p_"+m.id; row.appendChild(avatar()); var c0=el("div","col"); var w0=el("div","who"); w0.appendChild(el("b","","Tampo Buddy")); w0.appendChild(el("span","host","🔒")); c0.appendChild(w0); var b0=el("div","bubble"); b0.textContent=m.gen(lang); c0.appendChild(b0);
    if(m.buttons&&m.buttons.length){ var bar=el("div","btns"); m.buttons.forEach(function(id){ var x=el("button","",t(m.btnKey?m.btnKey(id):BTN_DEF[id])); x.addEventListener("click",function(){ act(id); }); bar.appendChild(x); }); c0.appendChild(bar); }
    if(m.who==="user"){ row.className="post me"; row.innerHTML=""; var cu=el("div","col"); var bu=el("div","bubble"); bu.textContent=m.gen(lang); cu.appendChild(bu); row.appendChild(cu); return row; }
    row.appendChild(c0); return row; }
  if(m.kind==="system"){ row=el("div","sys"); row.id="p_"+m.id; row.textContent=fmt(r("checkin"),{lv:m.args&&m.args.lv?fmt(r("checkinLv"),{n:m.args.lv}):""}); row.appendChild(Room.rxBar(m,true)); Room.threadUi(row,m); return row; }
  var mine=Room.isMine(m), bot=m.kind==="bot";
  row=el("div","post k-"+m.kind+(mine?" me":"")+(bot?" bot":"")+(m.mentions&&m.mentions.indexOf(Room.me.uid)>-1?" mentioned":"")); row.id="p_"+m.id; if(!animate) row.style.animation="none";
  if(bot){ var ba=avatar(" anim"); ba.className="av anim"; ba.style.width="28px"; ba.style.height="28px"; row.appendChild(ba); }
  else if(!mine){ var ua=el("div","uav",m.anon?"🤍":(m.nick||"?").slice(0,1).toUpperCase()); ua.style.background=m.anon?"#cfd8ff":(m.lv?lvColor(m.lv):uidColor(m.uid)); if(!m.anon) ua.addEventListener("click",function(){ Room.openProfile(m.uid); }); row.appendChild(ua); }
  var col=el("div","col"), who=el("div","who");
  if(bot){ who.appendChild(el("b","","Tampo Buddy")); who.appendChild(el("span","host",r("host"))); }
  else { var nb=el("b","",mine?r("you"):(m.anon?r("someone"):m.nick)); if(m.b&&m.b.c&&NAME_COLORS[m.b.c]) nb.style.color=NAME_COLORS[m.b.c]; if(!m.anon&&!mine) nb.addEventListener("click",function(){ Room.openProfile(m.uid); }); who.appendChild(nb);
    if(m.lv){ var lb=el("span","lvb",m.lv+"/120"); lb.style.background=lvColor(m.lv); who.appendChild(lb); }
    var bd=m.b||{}; if(bd.plus) who.appendChild(el("span","bd","✨")); if(bd.heart) who.appendChild(el("span","bd","💝")); if(bd.enc) who.appendChild(el("span","bd","💛")); if(bd.st) who.appendChild(el("span","bd","🔥"+bd.st)); }
  who.appendChild(el("span","",timeStr(new Date(m.ts)))); col.appendChild(who);
  if(Room.collapsedNow(m)){ var cc=el("div","collapsed",((m.c&&m.c[0])?fmt(r("collapsed"),{n:m.c[0],t:m.topic?TOPIC_BY_ID[m.topic].lab[li()]:(m.text||"").slice(0,24)}):fmt(r("collapsed0"),{t:m.topic?TOPIC_BY_ID[m.topic].lab[li()]:(m.text||"").slice(0,24)}))); cc.addEventListener("click",function(){ m.expanded=true; Room.redraw(m); }); col.appendChild(cc); row.appendChild(col); return row; }
  var b=el("div","bubble"); var kt=r("k_"+m.kind); if(kt&&!bot) b.appendChild(el("span","kt",kt));
  if(m.kind==="sticker"){ var st=el("div","sticker",STICKER_EMOJI[m.sid]||"🙏"); st.appendChild(el("small","",r("sticker_"+m.sid))); b.appendChild(st); }
  else if(m.kind==="verse"){ b.appendChild(document.createTextNode("📖 "+vtext(m.vid,lang))); }
  else if(m.starter){ b.appendChild(document.createTextNode(m.starter==="pray"?r("st_pray_t"):m.starter==="notalone"?r("st_notalone_t"):"📖")); }
  else if(bot&&m.key){ b.appendChild(document.createTextNode(Room.botText(m))); }
  else b.appendChild(Room.textNode(m.text));
  if(m.topic&&TOPIC_BY_ID[m.topic]) b.appendChild(el("span","topic",TOPIC_BY_ID[m.topic].lab[li()]));
  b.addEventListener("click",function(e){ if(e.target.closest("button")) return; Room.openActions(m); });
  b.addEventListener("contextmenu",function(e){ e.preventDefault(); Room.openActions(m); });
  col.appendChild(b);
  if(bot&&m.key&&(m.key==="moment"||m.key==="angelus")&&Room.moment&&Room.moment.end>Date.now()){ var pt=el("button","btn fire",r("prayTogether")); pt.style.marginTop="6px"; pt.addEventListener("click",function(){ Room.send({t:"praynow"}); Room.particle("🙏"); pt.disabled=true; }); col.appendChild(pt); }
  if(Room.actions[m.id]){ var bar=el("div","btns"); Room.actions[m.id].forEach(function(id){ var x=el("button","",t(BTN_DEF[id])); x.addEventListener("click",function(){ act(id); }); bar.appendChild(x); }); col.appendChild(bar); }
  col.appendChild(Room.rxBar(m,false));
  if(m.kind==="prayer"&&!mine){ var s2=el("div","starters2"); [["pray","st_pray"],["verse","st_verse"],["notalone","st_notalone"]].forEach(function(p){ var x=el("button","",r(p[1])); x.addEventListener("click",function(){ if(p[0]==="verse") Room.versePicker(function(vid){ Room.post({kind:"verse",vid:vid,parent:m.id}); }); else Room.post({kind:"reply",starter:p[0],parent:m.id}); if(p[0]==="pray"&&!(Room.mine[m.id]&1)) Room.send({t:"react",mid:m.id,r:"pray"}); }); s2.appendChild(x); }); col.appendChild(s2); }
  Room.threadUi(col,m);
  row.appendChild(col); return row;
};
Room.rxBar = function(m,compact){
  var bar=el("div","rx"); bar.id="rx_"+m.id; var c=m.c||[0,0,0], mine=Room.mine[m.id]||0;
  [["pray","🙏",1],["amen","🙌",2],["heart","❤️",4]].forEach(function(x,i){
    var lab=x[1]+(i===0&&!compact?" "+r("praying"):i===1&&!compact?" "+r("amen"):""); var btn=el("button",(mine&x[2])?"on":"",lab); if(c[i]) btn.appendChild(el("span","cnt",String(c[i])));
    btn.addEventListener("click",function(){ if(!Room.live()){ toast(r("offline")); return; } Room.send({t:"react",mid:m.id,r:x[0]}); if(!(mine&x[2])) Room.particle(x[1]); });
    bar.appendChild(btn); });
  if(m.kind==="prayer"&&c[0]>=2&&!compact) bar.appendChild(el("span","tc",fmt(r("nPraying"),{n:c[0]})));
  return bar;
};
Room.updateRx = function(m){ var o=document.getElementById("rx_"+m.id); if(o){ var compact=m.kind==="system"; o.replaceWith(Room.rxBar(m,compact)); } var tb=document.getElementById("tb_"+m.id); if(tb) tb.textContent=Room.threadLabel(m); if(Room.collapsedNow(m)&&document.getElementById("p_"+m.id)&&!document.querySelector("#p_"+m.id+" .collapsed")) Room.redraw(m); };
Room.threadLabel = function(m){ if(Room.openThreads[m.id]) return r("hideThread"); return m.rc?(m.rc===1?r("reply1"):fmt(r("replies"),{n:m.rc})):r("replyBtn"); };
Room.threadUi = function(col,m){
  var tb=el("button","btn",Room.threadLabel(m)); tb.id="tb_"+m.id; tb.style.cssText="font-size:11.5px;padding:3px 9px;margin:4px 4px 0;align-self:flex-start";
  tb.addEventListener("click",function(){ if(Room.openThreads[m.id]){ delete Room.openThreads[m.id]; Room.drawThread(m.id); tb.textContent=Room.threadLabel(m); return; } Room.openThreads[m.id]=1; tb.textContent=Room.threadLabel(m); Room.send({t:"thread",id:m.id}); Room.setReply(m); });
  col.appendChild(tb); var th=el("div","thread"); th.id="th_"+m.id; th.style.display="none"; col.appendChild(th);
};
Room.drawThread = function(id){
  var th=document.getElementById("th_"+id); if(!th) return; th.innerHTML="";
  if(!Room.openThreads[id]){ th.style.display="none"; return; } th.style.display="flex";
  (Room.threads[id]||[]).forEach(function(x){ if(x.uid&&Room.blocked.indexOf(x.uid)>-1) return; th.appendChild(Room.build(x,false)); });
};
Room.setReply = function(m){ Room.replyTo=m; $("#inp").placeholder=r("ph_reply")+" ("+(m.anon?r("someone"):(m.nick||"Buddy"))+")"; $("#inp").focus(); };
Room.clearReply = function(){ Room.replyTo=null; Room.drawMode(); };
Room.particle = function(e){
  var fx=$("#fx"); if(!fx||fx.childElementCount>24||REDUCED) return;
  var s=el("span","",e); s.style.left=(15+Math.random()*70)+"%"; s.style.setProperty("--dx",(Math.random()*80-40)+"px"); fx.appendChild(s); setTimeout(function(){ s.remove(); },1800);
};
Room.candle = function(){ var c=el("div","candle","🕯️"); document.body.appendChild(c); setTimeout(function(){ c.remove(); },2700); for(var i=0;i<6;i++) setTimeout(function(){ Room.particle("💛"); },i*140); };
Room.joinLine = function(nicks,more){ if(!nicks||!nicks.length) return; var s=fmt(r("joined"),{list:nicks.join(", ")})+(more?fmt(r("andMore"),{n:more}):""); var n=el("div","joinln",s); $("#msgs").appendChild(n); if(Room.atBottom) scrollDown(); setTimeout(function(){ n.remove(); },120000); };
Room.drawPresence = function(){
  var p=$("#people"); if(!p) return; p.innerHTML="";
  Room.people.slice(0,7).forEach(function(x){ var a=el("div","pav",(x.nick||"?").slice(0,1).toUpperCase()); a.style.background=x.c&&NAME_COLORS[x.c]?NAME_COLORS[x.c]:(x.lv?lvColor(x.lv):uidColor(x.uid)); a.title=x.nick; a.addEventListener("click",function(){ Room.openProfile(x.uid); }); p.appendChild(a); });
  var extra=Room.online-Math.min(7,Room.people.length); if(extra>0) p.appendChild(el("span","",""));
  Room.drawTyping();
};
Room.drawTyping = function(){
  var now=Date.now(), names=[]; Object.keys(Room.typing).forEach(function(k){ var x=Room.typing[k]; if(x.until<now) delete Room.typing[k]; else names.push(x.nick); });
  var s=""; if(names.length===1) s=names[0]==="Tampo Buddy"?r("buddyTyping"):fmt(r("typing1"),{a:names[0]}); else if(names.length===2) s=fmt(r("typing2"),{a:names[0],b:names[1]}); else if(names.length>2) s=fmt(r("typingN"),{n:names.length});
  if(!s&&Room.active&&Room.state==="open") s=fmt(r("here"),{n:Room.online});
  var ty=$("#typing"); if(ty) ty.textContent=s;
};
Room.drawPinned = function(){
  var pin=$("#pinned"); if(!pin) return; var cut=Date.now()-12*36e5, best=null;
  Room.feed.forEach(function(m){ if(m.kind==="praise"&&m.ts>cut&&!m.parent) best=m; });
  if(!best){ pin.classList.remove("on"); return; }
  pin.textContent=fmt(r("pinned"),{a:Room.isMine(best)?r("you"):(best.anon?r("someone"):best.nick),t:(best.text||"").slice(0,80)}); pin.classList.add("on");
  pin.onclick=function(){ var n=document.getElementById("p_"+best.id); if(n) n.scrollIntoView({behavior:"smooth",block:"center"}); };
};
Room.drawMoment = function(){
  var mb=$("#momentBar"); if(!mb) return; var m=Room.moment;
  if(!m||m.end<Date.now()){ mb.classList.remove("on"); return; }
  mb.innerHTML=""; var row=el("div","r"); row.appendChild(el("b","",(m.key==="angelus"?r("kAngelus"):r("kMoment"))+" · "+fmt(r("prayingNow"),{n:m.n||0}))); row.appendChild(el("span","",""));
  var b=el("button","btn fire",r("prayTogether")); b.style.marginLeft="auto"; b.addEventListener("click",function(){ Room.send({t:"praynow"}); Room.particle("🙏"); }); row.appendChild(b); mb.appendChild(row);
  if(m.vid){ var v=el("div","",vtext(m.vid,lang)); v.style.cssText="font-size:12px;opacity:.85;margin-top:4px"; mb.appendChild(v); }
  mb.classList.add("on");
};
Room.drawVideo = function(){
  var vc=$("#videoCard"); if(!vc) return; var v=Room.video;
  if(!v||v.end<Date.now()){ vc.classList.remove("on"); vc.innerHTML=""; if(Room.watching){ Room.watching=null; Room.send({t:"watch",id:null}); } return; }
  vc.innerHTML=""; var top=el("div","vt"); if(v.thumb){ var im=document.createElement("img"); im.src=v.thumb; im.alt=""; im.loading="lazy"; top.appendChild(im); }
  var info=el("div",""); info.style.flex="1"; info.style.minWidth="0"; info.appendChild(el("b","",r("watchNow"))); info.appendChild(el("div","",v.title||""));
  info.appendChild(el("div","vm",fmt(r("by"),{a:(v.author||"")+(v.handle?" ("+v.handle+")":"")})));
  var cnt=el("div","vm",fmt(r("watching"),{n:Room.watchingN||0})); cnt.id="vcount"; info.appendChild(cnt);
  if(v.caption&&v.caption[lang]) info.appendChild(el("div","vm",v.caption[lang]));
  top.appendChild(info); vc.appendChild(top);
  var row=el("div","mrow"); row.style.justifyContent="flex-start";
  var play=el("button","btn fire",r("tapPlay")); play.addEventListener("click",function(){
    var f=document.createElement("iframe"); f.allow="encrypted-media; picture-in-picture; fullscreen"; f.setAttribute("allowfullscreen",""); f.referrerPolicy="strict-origin-when-cross-origin";
    f.src=v.provider==="tiktok"?"https://www.tiktok.com/player/v1/"+encodeURIComponent(v.vidId)+"?autoplay=1&music_info=1&description=1&rel=0":"https://www.youtube-nocookie.com/embed/"+encodeURIComponent(v.vidId)+"?autoplay=1&playsinline=1&rel=0";
    play.replaceWith(f); Room.watching=v.id; Room.send({t:"watch",id:v.id}); });
  row.appendChild(play);
  var amen=el("button","btn","🙌 Amen"); amen.addEventListener("click",function(){ var wm=null; Room.feed.forEach(function(m){ if(m.key==="watchnow"&&m.args&&m.args.id===v.id) wm=m; }); if(wm) Room.send({t:"react",mid:wm.id,r:"amen"}); Room.particle("🙌"); }); row.appendChild(amen);
  var ext=el("button","btn",v.provider==="tiktok"?r("onTikTok"):r("onYouTube")); ext.addEventListener("click",function(){ openExternal(v.url); }); row.appendChild(ext);
  vc.appendChild(row); vc.classList.add("on");
};
Room.drawVideoCount = function(){ var c=$("#vcount"); if(c) c.textContent=fmt(r("watching"),{n:Room.watchingN||0}); };
function openExternal(url){ try{ var B=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Browser; if(B&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()){ B.open({url:url}); return; } }catch(e){} window.open(url,"_blank","noopener"); }
Room.drawBell = function(){ var d=$("#bellDot"); if(!d) return; d.textContent=Room.unread>9?"9+":String(Room.unread); d.classList.toggle("on",Room.unread>0); };
Room.notifText = function(n){ var c=n.card?r("c_"+n.card)+(n.vid?" · "+V[n.vid][0]:""):""; return fmt(r("n_"+n.k)||"",{a:n.from||"",c:c}); };
Room.drawSugg = function(afterPrayer){
  var s=$("#sugg"); if(!s) return; s.innerHTML=""; s.classList.remove("on"); if(!Room.active) return;
  if(!Room.me.nick){ var j=el("button","",r("join")); j.addEventListener("click",function(){ Room.openJoin(); }); s.appendChild(j); s.classList.add("on"); return; }
  if(afterPrayer||Room.lastPostKind==="prayer"){
    var target=null; Room.feed.forEach(function(m){ if(m.kind==="prayer"&&!Room.isMine(m)&&Date.now()-m.ts<864e5) { if(!target||((m.c&&m.c[0])||0)<=((target.c&&target.c[0])||0)) target=m; } });
    s.appendChild(el("span","",r("lift")));
    if(target){ var b=el("button","",fmt(r("liftTo"),{t:(target.anon?r("someone"):target.nick)+(target.topic?" · "+TOPIC_BY_ID[target.topic].lab[li()]:"")})); b.addEventListener("click",function(){ var n=document.getElementById("p_"+target.id); if(n) n.scrollIntoView({behavior:"smooth",block:"center"}); Room.mode="encourage"; Room.setReply(target); s.classList.remove("on"); Room.lastPostKind=null; }); s.appendChild(b); }
    s.classList.add("on");
  }
};
Room.drawMode = function(){
  var mb=$("#modeBar"); if(!mb) return; mb.innerHTML="";
  ["prayer","encourage","praise"].forEach(function(k){ var b=el("button",Room.mode===k?"on":"",r("m_"+k)); b.addEventListener("click",function(){ Room.mode=k; Room.replyTo=null; Room.drawMode(); }); mb.appendChild(b); });
  if(Room.mode==="prayer"){ var lab=document.createElement("label"); var cb=document.createElement("input"); cb.type="checkbox"; cb.checked=Room.anon; cb.addEventListener("change",function(){ Room.anon=cb.checked; }); lab.appendChild(cb); lab.appendChild(document.createTextNode(r("anon"))); mb.appendChild(lab); }
  if(!Room.replyTo) $("#inp").placeholder=Room.active?r("ph_"+Room.mode):t("ph");
  $("#inp").maxLength=Room.active?(Room.cfg.msgMax||300):400;
};
Room.requireJoin = function(fn){ if(Room.me.nick){ fn(); return true; } Room.afterJoin=fn; Room.openJoin(); return false; };
Room.post = function(o){
  o.t="post"; o.lang=lang; o.lv=level;
  if(!Room.live()){ toast(r("offline")); return false; }
  return Room.requireJoin(function(){ Room.send(o); });
};
Room.composerSend = function(text){
  text=(text||"").trim();
  if(!Room.live()){
    if(!text) return; pushLocalUser(text); $("#inp").value=""; syncSend();
    botSay(function(l){ return R[l].offlinePost+"\n\n"+getReply(text,level,l); }); return;
  }
  if(!text&&Room.mode!=="prayer") return;
  var o={kind:Room.replyTo?"reply":Room.mode,text:text};
  if(Room.replyTo){ o.parent=Room.replyTo.id; }
  if(o.kind==="prayer"){ o.anon=Room.anon; var tp=detectTopic(text); if(tp) o.topic=tp.id; if(!text){ toast(r("e_empty")); return; } }
  var go=function(){ if(Room.post(o)){ $("#inp").value=""; syncSend(); Room.clearReply(); } };
  if(o.kind==="prayer"&&level>=100) Room.highMoment(go); else go();
};
Room.postTopic = function(id){ var o={kind:"prayer",topic:id,text:($("#inp").value||"").trim(),anon:Room.anon}; var go=function(){ if(Room.post(o)){ $("#inp").value=""; syncSend(); } }; if(level>=100) Room.highMoment(go); else go(); };
Room.checkin = function(lv){ var o={t:"checkin",lv:lv,lang:lang,show:!!lsGet("tampo_showlv",false)}; if(!Room.send(o)) Room.queue.push(o); };
Room.cheer = function(){ danceAll(); if(!Room.send({t:"cheer",lang:lang})) cheerLocal(); };
Room.tick = function(){
  var row=$("#chipsRow"); if(!row) return; row.querySelectorAll(".dyn").forEach(function(n){ n.remove(); });
  var season=liturgical(), s=SEASONS[season];
  if(season!=="ordinary") row.appendChild(el("span","chip sea dyn",s.em+" "+s.lab[li()]));
  var sg=simbangGabi(); if(sg) row.appendChild(el("span","chip sea dyn",sg.night?fmt(r("sgNight"),{n:sg.night}):sg.inDays===1?r("sgIn1"):fmt(r("sgIn"),{n:sg.inDays})));
  var nm=nextMomentLocal(); if(nm) row.appendChild(el("span","chip cd dyn",fmt(r("momentIn"),{k:nm.key==="angelus"?r("kAngelus"):r("kMoment"),t:relMin(nm.at-Date.now())})));
  (Room.partners||[]).forEach(function(p){ var c=el("button","chip pp dyn",fmt(r("prayFor"),{a:p.nick})+(p.streak?" 🔥"+p.streak:"")); c.addEventListener("click",function(e){ e.stopPropagation(); Room.cardPicker(p); }); row.appendChild(c); });
  if(Room.moment&&Room.moment.end<Date.now()){ Room.moment=null; Room.drawMoment(); }
  if(Room.video&&Room.video.end<Date.now()){ Room.video=null; Room.drawVideo(); }
};
function nextMomentLocal(){ var t=Date.now(), best=null; for(var dd=0;dd<2;dd++) MOMENTS.forEach(function(x){ var p=phParts(t+dd*864e5); var at=Date.UTC(p.y,p.m-1,p.d,x[0],x[1])-8*36e5; if(at>t&&(!best||at<best.at)) best={at:at,key:x[2]}; }); return best; }

/* ---------- sheets ---------- */
function openSheet(build){ var sh=$("#sheet"), b=$("#sheetBox"); b.innerHTML=""; build(b); sh.classList.add("open"); }
function closeSheet(){ $("#sheet").classList.remove("open"); }
function sheetList(b,items){ var l=el("div","list"); items.forEach(function(it){ var x=el("button","",it[0]); x.addEventListener("click",function(){ it[1](); }); l.appendChild(x); }); b.appendChild(l); }
Room.openJoin = function(){
  openSheet(function(b){
    b.appendChild(el("h3","",r("joinTitle"))); b.appendChild(el("div","mut",r("joinSub")));
    var inp=document.createElement("input"); inp.type="text"; inp.maxLength=20; inp.placeholder=r("nickPh"); inp.value=Room.me.nick||""; inp.style.marginTop="10px"; inp.id="nickInp"; b.appendChild(inp);
    var ol=document.createElement("ol"); RULES[lang].forEach(function(x){ ol.appendChild(el("li","",x)); }); b.appendChild(el("div","mut",r("rulesTitle")+":")); b.appendChild(ol);
    var ag=el("button","agree"); var bx=el("span","bx",""); ag.appendChild(bx); ag.appendChild(el("span","",r("agree"))); var on=false; ag.addEventListener("click",function(){ on=!on; ag.classList.toggle("on",on); bx.textContent=on?"✓":""; }); b.appendChild(ag);
    var er=el("div","mut",""); er.id="joinErr"; er.style.color="#ffb36b"; b.appendChild(er);
    var row=el("div","mrow"); var j=el("button","btn fire",r("joinBtn")); j.addEventListener("click",function(){ var n=inp.value.trim(); if(n.length<3||n.length>20){ er.textContent=r("e_nick_length"); return; } if(!on){ er.textContent=r("e_rules"); return; } if(!Room.send({t:"join",nick:n,agreed:true,age13:true})) er.textContent=r("offline"); }); row.appendChild(j);
    var nn=el("button","btn",r("notNow")); nn.addEventListener("click",function(){ Room.afterJoin=null; closeSheet(); }); row.appendChild(nn); b.appendChild(row);
  });
};
Room.openRules = function(){ openSheet(function(b){ b.appendChild(el("h3","","📜 "+r("rulesTitle"))); var ol=document.createElement("ol"); RULES[lang].forEach(function(x){ ol.appendChild(el("li","",x)); }); b.appendChild(ol); var c=el("button","btn",t("close")); c.addEventListener("click",closeSheet); b.appendChild(c); }); };
Room.openActions = function(m){
  if(m.local) return;
  openSheet(function(b){
    var items=[];
    if(m.kind!=="system") items.push([r("a_reply"),function(){ closeSheet(); Room.openThreads[m.id]=1; Room.send({t:"thread",id:m.id}); var tb=document.getElementById("tb_"+m.id); if(tb) tb.textContent=Room.threadLabel(m); Room.setReply(m); }]);
    items.push([r("a_verse"),function(){ Room.versePicker(function(vid){ Room.post({kind:"verse",vid:vid,parent:m.id}); }); }]);
    var canShare=m.kind==="bot"||m.kind==="verse"||Room.isMine(m);
    if(canShare) items.push([r("a_share"),function(){ closeSheet(); shareCard(m); }]);
    if(!Room.isMine(m)&&m.kind!=="bot"){
      if(m.uid) items.push([r("a_profile"),function(){ Room.openProfile(m.uid); }]);
      items.push([r("a_report"),function(){ Room.reportSheet({mid:m.id}); }]);
      items.push([r("a_block"),function(){ closeSheet(); Room.block(m); }]);
    }
    items.push([r("cancel"),closeSheet]); sheetList(b,items);
  });
};
Room.reportSheet = function(target){ openSheet(function(b){ b.appendChild(el("h3","",r("r_title"))); sheetList(b,["bullying","hate","sexual","personal","spam","debate","other"].map(function(k){ return [r("r_"+k),function(){ var o={t:"report",reason:k}; if(target.mid) o.mid=target.mid; if(target.uid) o.uid=target.uid; Room.send(o); closeSheet(); }]; }).concat([[r("cancel"),closeSheet]])); }); };
Room.block = function(m){
  if(m.uid){ if(Room.blocked.indexOf(m.uid)<0) Room.blocked.push(m.uid); lsSet("tampo_blocked",Room.blocked.slice(-200)); Room.send({t:"block",uid:m.uid}); Room.feed.filter(function(x){return x.uid===m.uid;}).forEach(function(x){ Room.remove(x.id); }); }
  else { Room.blockedMids.push(m.id); lsSet("tampo_blocked_mids",Room.blockedMids.slice(-300)); Room.send({t:"block",mid:m.id}); Room.remove(m.id); }
};
Room.versePicker = function(cb,list){ openSheet(function(b){ b.appendChild(el("h3","",r("a_verse"))); var w=el("div","vpick"); (list||Object.keys(V).filter(function(k){return k!=="mt69";})).forEach(function(k){ var x=document.createElement("button"); x.appendChild(el("b","",V[k][0]+" ")); x.appendChild(document.createTextNode(V[k][lang==="en"?1:2])); x.addEventListener("click",function(){ closeSheet(); cb(k); }); w.appendChild(x); }); b.appendChild(w); }); };
Room.openProfile = function(uid){ if(!uid) return; if(!Room.send({t:"profile",uid:uid})) toast(r("offline")); };
Room.drawProfile = function(d){
  if(!d.p) return; var p=d.p, mine=p.uid===Room.me.uid;
  openSheet(function(b){
    var w=el("div","prof"); var a=el("div","av pa"); a.innerHTML=skinSvg(p.skin||"default"); w.appendChild(a);
    var nm=el("h3","",p.nick); if(p.b&&p.b.c&&NAME_COLORS[p.b.c]) nm.style.color=NAME_COLORS[p.b.c]; w.appendChild(nm);
    var bds=el("div","bds"); if(p.b.enc) bds.appendChild(el("span","chip",r("b_enc"))); if(p.b.plus) bds.appendChild(el("span","chip",r("b_plus"))); if(p.b.heart) bds.appendChild(el("span","chip",r("b_heart"))); if(p.streak) bds.appendChild(el("span","chip fire",fmt(r("streakT"),{n:p.streak}))); w.appendChild(bds);
    w.appendChild(el("div","",fmt(r("prayedFor"),{n:p.prayedFor||0})));
    if(p.fav&&V[p.fav]){ w.appendChild(el("div","mut",r("favT"))); w.appendChild(el("div","","📖 "+vtext(p.fav,lang))); }
    b.appendChild(w); var items=[];
    if(mine){ items.push([r("pickFav"),function(){ Room.versePicker(function(vid){ Room.send({t:"setfav",vid:vid}); },FAV_VERSES); }]); items.push([r("nick"),function(){ Room.openJoin(); }]); }
    else {
      if(p.pair==="partner"){ items.push([fmt(r("sendCard"),{a:p.nick}),function(){ Room.cardPicker({uid:p.uid,nick:p.nick}); }]); items.push([r("partnerRemove"),function(){ Room.send({t:"partner",op:"remove",uid:p.uid}); closeSheet(); }]); }
      else if(p.pair==="incoming") items.push([r("partnerAccept"),function(){ Room.send({t:"partner",op:"accept",uid:p.uid}); closeSheet(); }]);
      else if(p.pair==="sent") items.push([r("partnerSent"),closeSheet]);
      else items.push([r("partnerReq"),function(){ Room.requireJoin(function(){ Room.send({t:"partner",op:"request",uid:p.uid}); }); closeSheet(); toast(r("partnerSent")); }]);
      items.push([r("a_report"),function(){ Room.reportSheet({uid:p.uid}); }]);
      items.push([r("a_block"),function(){ closeSheet(); Room.block({uid:p.uid}); }]);
    }
    items.push([t("close"),closeSheet]); sheetList(b,items);
  });
};
Room.cardPicker = function(p){ openSheet(function(b){ b.appendChild(el("h3","",fmt(r("sendCard"),{a:p.nick}))); sheetList(b,[["pray",r("c_pray")],["verse",r("c_verse")],["amen",r("c_amen")],["heart",r("c_heart")]].map(function(c){ return [c[1],function(){ if(c[0]==="verse") Room.versePicker(function(vid){ Room.send({t:"pcard",to:p.uid,card:"verse",vid:vid}); },ENCOURAGE_V); else { Room.send({t:"pcard",to:p.uid,card:c[0]}); closeSheet(); } Room.particle("🙏"); }]; }).concat([[r("cancel"),closeSheet]])); }); };
Room.openBell = function(){ Room.unread=0; Room.drawBell(); Room.notifs=Room.notifs||[]; openSheet(function(b){ b.appendChild(el("h3","","🔔 "+r("bell"))); var w=el("div",""); w.id="notifList"; b.appendChild(w); var c=el("button","btn",t("close")); c.addEventListener("click",closeSheet); b.appendChild(c); Room.drawNotifs(); }); Room.send({t:"notifs",read:true}); };
Room.drawNotifs = function(){
  var w=$("#notifList"); if(!w) return; w.innerHTML=""; if(!Room.notifs.length){ w.appendChild(el("div","mut",r("noNotifs"))); return; }
  Room.notifs.slice(0,40).forEach(function(n){ var row=el("div","notif"+(n.r?"":" u")); var tx=el("div","",Room.notifText(n)); tx.style.flex="1"; row.appendChild(tx); row.appendChild(el("span","mut",timeStr(new Date(n.ts))));
    if(n.k==="partner_req"&&Room.pin.indexOf(n.uid)>-1){ var a=el("button","btn fire",r("accept")); a.addEventListener("click",function(){ Room.send({t:"partner",op:"accept",uid:n.uid}); a.remove(); }); row.appendChild(a); }
    if(n.mid){ row.style.cursor="pointer"; row.addEventListener("click",function(e){ if(e.target.closest("button")) return; closeSheet(); var p=document.getElementById("p_"+n.mid); if(p) p.scrollIntoView({behavior:"smooth",block:"center"}); }); }
    w.appendChild(row); });
};
Room.highMoment = function(go){
  openSheet(function(b){ var w=el("div","prof"); w.appendChild(el("h3","",r("hiTitle"))); w.appendChild(el("div","breath","")); w.appendChild(el("div","",r("hiBreath"))); var v=el("div","","📖 "+vtext("ps3418",lang)); v.style.margin="10px 0"; w.appendChild(v); w.appendChild(el("div","mut","🙏 "+r("hiPray"))); b.appendChild(w);
    var row=el("div","mrow"); var p=el("button","btn fire",r("hiPost")); p.addEventListener("click",function(){ closeSheet(); go(); }); row.appendChild(p); var c=el("button","btn",t("close")); c.addEventListener("click",closeSheet); row.appendChild(c); b.appendChild(row); });
};
Room.prayerCard = function(k){ openSheet(function(b){ var w=el("div","prof"); var a=el("div","av pa"); mascotInto(a); w.appendChild(a); w.appendChild(el("h3","",k==="ourfather"?r("ourFather"):r("greeting"))); var p=el("p","",PRAYERS2[k][lang]); p.style.cssText="font-size:15px;line-height:1.5;text-align:left"; w.appendChild(p); b.appendChild(w); var row=el("div","mrow"); var am=el("button","btn fire",t("amen")); am.addEventListener("click",function(){ closeSheet(); Room.particle("🙏"); }); row.appendChild(am); var sh=el("button","btn",r("a_share")); sh.addEventListener("click",function(){ closeSheet(); shareCard({kind:"bot",text:PRAYERS2[k][lang]}); }); row.appendChild(sh); b.appendChild(row); }); };
Room.stickerSheet = function(){ openSheet(function(b){ b.appendChild(el("h3","",r("stickers"))); Object.keys(STICKER_PACKS).forEach(function(pk){ var owned=pk==="basic"||Shop.owns(pk); var g=el("div","grid"); g.style.gridTemplateColumns="repeat(3,1fr)"; g.style.marginBottom="10px";
  STICKER_PACKS[pk].forEach(function(s){ var x=el("button","item"); var pv=el("div","pv",STICKER_EMOJI[s]); x.appendChild(pv); x.appendChild(el("div","d",r("sticker_"+s))); if(!owned) x.style.opacity=".45"; x.addEventListener("click",function(){ if(!owned){ closeSheet(); Shop.open("stickers"); return; } closeSheet(); if(pk!=="basic"&&!Room.verify){ Room.addLocal({who:"bot",gen:function(){ return STICKER_EMOJI[s]+" "+r("sticker_"+s)+"\n\n"+r("e_local_only"); }}); return; } Room.post({kind:"sticker",sid:s}); }); g.appendChild(x); });
  b.appendChild(el("div","mut",pk==="basic"?"🙏":Shop.title(pk))); b.appendChild(g); }); }); };

/* ---------- share as image (own posts, Buddy posts and verse cards only) ---------- */
function shareCard(m){
  var W=1080,H=1350,cv=document.createElement("canvas"); cv.width=W; cv.height=H; var c=cv.getContext("2d");
  var g=c.createLinearGradient(0,0,W,H); g.addColorStop(0,"#0aa8e6"); g.addColorStop(.35,"#3f6ff0"); g.addColorStop(.6,"#8a4fe0"); g.addColorStop(.85,"#e0436a"); g.addColorStop(1,"#ff6a1a"); c.fillStyle=g; c.fillRect(0,0,W,H);
  c.fillStyle="rgba(0,0,0,.28)"; roundRect(c,70,300,W-140,760,48); c.fill();
  var text=m.kind==="verse"?"📖 "+vtext(m.vid,lang):(m.kind==="bot"&&m.key?Room.botText(m):(m.text||(m.sid?STICKER_EMOJI[m.sid]+" "+r("sticker_"+m.sid):"")));
  c.fillStyle="#fff"; c.font="600 46px system-ui,Roboto,sans-serif"; wrapText(c,text,120,390,W-240,62,11);
  c.font="800 44px system-ui,Roboto,sans-serif"; c.textAlign="center"; c.fillText("TAMPO APP",W/2,1180); c.font="500 32px system-ui,Roboto,sans-serif"; c.fillText(r("shareFoot"),W/2,1235);
  var img=new Image(); img.onload=function(){ c.fillStyle="#fff"; c.beginPath(); c.arc(W/2,170,110,0,6.283); c.fill(); c.drawImage(img,W/2-90,100,180,146); finish(); }; img.onerror=finish;
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="188 44 548 446"><defs>'+document.querySelector("svg defs").innerHTML+'</defs><g fill="none" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">'+MASCOT_PATHS+'</g></svg>');
  function finish(){ var data=cv.toDataURL("image/png"); var cap=text.slice(0,200)+"\n\n"+fmt(r("inviteText"),{url:SITE_URL});
    var C=window.Capacitor, P=C&&C.Plugins;
    if(C&&C.isNativePlatform&&C.isNativePlatform()&&P&&P.Filesystem&&P.Share){ P.Filesystem.writeFile({path:"tampo-share.png",data:data.split(",")[1],directory:"CACHE"}).then(function(res){ return P.Share.share({title:"Tampo App",text:cap,files:[res.uri],dialogTitle:t("share")}); }).catch(function(){ copyText(cap).then(function(){ toast(t("copied")); }); }); return; }
    try{ fetch(data).then(function(x){return x.blob();}).then(function(bl){ var f=new File([bl],"tampo.png",{type:"image/png"}); if(navigator.canShare&&navigator.canShare({files:[f]})) return navigator.share({files:[f],text:cap}); var a=document.createElement("a"); a.href=data; a.download="tampo.png"; a.click(); }).catch(function(){}); }catch(e){}
  }
}
function roundRect(c,x,y,w,h,r_){ c.beginPath(); c.moveTo(x+r_,y); c.arcTo(x+w,y,x+w,y+h,r_); c.arcTo(x+w,y+h,x,y+h,r_); c.arcTo(x,y+h,x,y,r_); c.arcTo(x,y,x+w,y,r_); c.closePath(); }
function wrapText(c,s,x,y,mw,lh,max){ var lines=[]; String(s).split("\n").forEach(function(par){ var w=par.split(" "), line=""; w.forEach(function(word){ var tst=line?line+" "+word:word; if(c.measureText(tst).width>mw&&line){ lines.push(line); line=word; } else line=tst; }); lines.push(line); }); lines.slice(0,max).forEach(function(l,i){ c.fillText(l,x,y+i*lh); }); }
function invite(){ var txt=fmt(r("inviteText"),{url:SITE_URL}), ns=nativeShare(); if(ns) ns.share({title:"Tampo App",text:txt,url:SITE_URL}).catch(function(){}); else if(navigator.share) navigator.share({text:txt}).catch(function(){}); else copyText(txt).then(function(){ toast(t("copied")); }); }
/* Push notifications (FCM) are planned for later. Hook kept here on purpose: no Firebase project or account exists yet. */
function registerPush(){ /* later: @capacitor/push-notifications -> send FCM token to the Worker ({t:"push",token}) */ }
