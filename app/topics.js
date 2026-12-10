/* ===== Topics (Parent Mode topic filter + feed algorithm) and the personal "Walk with Jesus" daily rhythm =====
 * Topics are tags on videos, cartoons and lessons. Parent Mode (behind the parent PIN) limits what the feed, lessons and
 * Kingdom Swipe show. The Walk data (prayer journal, "What did Jesus show me today" notes, walk streak) stays on this device. */
var TOPICS = [
  ["salvation","✝️","Salvation","Kaligtasan"],["prayer","🙏","Prayer","Panalangin"],["obedience","👣","Obedience","Pagsunod"],["honesty","🤝","Honesty","Katapatan"],
  ["kindness","💛","Kindness","Kabaitan"],["forgiveness","🕊️","Forgiveness","Pagpapatawad"],["faith","⚓","Faith","Pananampalataya"],["courage","🦁","Courage","Katapangan"],
  ["giving","🎁","Giving","Pagbibigay"],["heroes","🛡️","Bible Heroes","Mga Bayani sa Bibliya"],["cartoons","🎨","Cartoons","Cartoons"],["worship","🎶","Worship","Pagsamba"]
];
var TOPIC_IDS = TOPICS.map(function(x){ return x[0]; });
function topicLabel(id){ var x=TOPICS.filter(function(y){ return y[0]===id; })[0]; return x?x[1]+" "+x[li()+2]:id; }
var LESSON_TOPICS = {
  jesus01:["faith"], jesus02:["faith"], jesus03:["obedience"], jesus04:["faith"], jesus05:["obedience"], jesus06:["obedience"], jesus07:["faith"],
  jesus08:["salvation"], jesus09:["salvation"], jesus10:["faith"], jesus11:["kindness"], jesus12:["kindness","forgiveness"], jesus13:["faith"], jesus14:["obedience"],
  jesus15:["courage","faith"], jesus16:["faith"], jesus17:["courage"], jesus18:["kindness"], jesus19:["prayer"], jesus20:["salvation"], jesus21:["forgiveness"],
  jesus22:["kindness"], jesus23:["salvation"], jesus24:["salvation"], jesus25:["kindness","obedience"], jesus26:["worship"], jesus27:["obedience","prayer"],
  jesus28:["forgiveness"], jesus29:["salvation"], jesus30:["obedience"],
  feel01:["faith"], feel02:["faith"], feel03:["faith"], feel04:["kindness"], feel05:["faith"], feel06:["kindness"],
  feel07:["forgiveness"], feel08:["forgiveness"], feel09:["forgiveness"], feel10:["forgiveness"], feel11:["kindness"], feel12:["forgiveness"],
  feel13:["faith"], feel14:["courage"], feel15:["faith"],
  pray01:["prayer"], pray02:["prayer"], pray03:["prayer"], pray04:["prayer"], pray05:["prayer","forgiveness"], pray06:["prayer"], pray07:["obedience","faith"]
};
var VIDEO_TOPICS = {
  "user_fb1425993542646575":["faith","courage"], "user_fb3042315889452384":["giving","kindness"],
  "toon_v3656G6tWuI":["salvation","cartoons"], "toon_a1yOY62GFKU":["obedience","faith","cartoons"], "toon__VMNO2MAmwA":["obedience","cartoons"],
  "toon_EQXyhM592RU":["faith","cartoons"], "toon_S6rj9cAJrWE":["giving","faith","cartoons"], "toon_uYLHqdSO9OY":["faith","courage","cartoons"],
  "toon_U69Ag6wEyB0":["faith","courage","cartoons"], "toon_osfQg4yKtq8":["kindness","cartoons"], "toon_DJgROx4wFKM":["forgiveness","cartoons"],
  "toon_5BjtbJFz2ug":["salvation","cartoons"], "toon_bsUCJDRNHi0":["prayer","cartoons"], "toon_0o8NQBuneJM":["worship","faith","cartoons"],
  "toon_HL8R158Ujp4":["salvation","cartoons"], "toon_3F0rt2AiqJY":["salvation","cartoons"], "toon_qzYjy6lhRag":["obedience","heroes","cartoons"],
  "toon_WOSadLyqshg":["obedience","heroes","cartoons"], "toon_2v9pTLPI72U":["courage","heroes","cartoons"], "toon_bDEbFXv6y04":["courage","prayer","heroes","cartoons"],
  "toon_GQI72THyO5I":["faith","cartoons"],
  "seed_IqGu-ZOBhLE":["worship"], "seed_op9YazgRBKI":["faith","worship"], "seed_sx5LCsK3qQU":["worship"], "seed_TwI-X3JTf8I":["worship","kindness"],
  "seed_KrIB2kbBp48":["worship"], "seed_g08kAdlbi4Y":["worship","kindness"], "seed_bwyCd2o3iPU":["worship","prayer"], "seed_nfpHbCAc3nY":["faith"],
  "toon_u82TmemP22k":["courage","heroes","cartoons"], "toon_mPCyu0ijUy8":["kindness","cartoons"], "toon__j0CF6LR_t0":["giving","kindness","cartoons"],
  "toon_BYNJwOWdczY":["faith","cartoons"], "toon_fPlGbkRNsFA":["forgiveness","cartoons"], "toon_JxnASKEKSRo":["faith","cartoons"], "toon_KrX20Hj8r2I":["kindness","faith","cartoons"],
  "toon_G-2e9mMf7E8":["salvation","cartoons"], "toon_3Dv4-n6OYGI":["faith","cartoons"], "toon_XIb_dCIxzr0":["salvation","cartoons"], "toon_ak06MSETeo4":["faith","cartoons"]
};
var THEME_TOPIC = { love:"kindness", hope:"faith", peace:"faith", courage:"courage", joy:"worship", forgive:"forgiveness", prayer:"prayer", trust:"faith", comfort:"faith", worship:"worship", family:"kindness", kids:"cartoons" };
function tagsOf(x){
  if(!x) return [];
  var tg = Array.isArray(x.tags)&&x.tags.length ? x.tags.slice() : (VIDEO_TOPICS[x.id]||LESSON_TOPICS[x.id]||[]).slice();
  if(!tg.length && x.path) tg = x.path==="prayer"?["prayer"]:["faith"];
  if(!tg.length && x.theme && THEME_TOPIC[x.theme]) tg=[THEME_TOPIC[x.theme]];
  if(!tg.length && x.reaction && x.reaction.tag && THEME_TOPIC[x.reaction.tag]) tg=[THEME_TOPIC[x.reaction.tag]];
  if(!tg.length) tg=["faith"];
  if(x.channel==="cartoons" && tg.indexOf("cartoons")<0) tg.push("cartoons");
  return tg.filter(function(t,i){ return TOPIC_IDS.indexOf(t)>=0 && tg.indexOf(t)===i; });
}
/* ---------- Parent Mode: extends Family Safe Mode (same PIN) ---------- */
var Parent = {
  /* Parent settings are per child profile (key jr_parent); first use migrates the older values kept in Safe.s. */
  cfg: function(){ var c=lsGet("jr_parent",null); if(!c){ c={ topics:(Safe.s&&Safe.s.topics)||null, assign:(Safe.s&&Safe.s.assign)||{videos:[],lessons:[]} }; } if(!c.assign) c.assign={videos:[],lessons:[]}; return c; },
  save: function(c){ lsSet("jr_parent",c); },
  topics: function(){ var a=Parent.cfg().topics; return Array.isArray(a)&&a.length ? a.filter(function(t){ return TOPIC_IDS.indexOf(t)>=0; }) : null; },
  active: function(){ return Safe.on() && !!Parent.topics(); },
  allows: function(x){ var t=Parent.topics(); if(!Safe.on()||!t) return true; return tagsOf(x).some(function(k){ return t.indexOf(k)>=0; }); },
  setTopics: function(list, done){ Safe.unlock(function(){ var c=Parent.cfg(); c.topics=(list||[]).filter(function(t){ return TOPIC_IDS.indexOf(t)>=0; }); Parent.save(c); Parent.changed(); if(done) done(); }); },
  assign: function(){ return Parent.cfg().assign; },
  isAssigned: function(kind, id){ return (Parent.assign()[kind]||[]).indexOf(id)>=0; },
  toggleAssign: function(kind, id, done){ Safe.unlock(function(){ var c=Parent.cfg(), a=c.assign; a[kind]=a[kind]||[]; var i=a[kind].indexOf(id); if(i>=0) a[kind].splice(i,1); else { if(a[kind].length>=5) a[kind].shift(); a[kind].push(id); } Parent.save(c); Parent.changed(); if(done) done(); }); },
  changed: function(){ if(window.Watch) Watch.reload(); if(window.Learn&&curTab==="learn") Learn.render(); if(curTab==="home") drawHome(); }
};
Object.assign(S.en,{ pmT:"Parent Mode", pmTopics:"Topics for this device", pmTopicsB:"Pick the topics this device can see. While Parent Mode is on, the Buddy Watch feed, lessons and Kingdom Swipe show only these topics. Changing them needs the parent PIN.", pmAll:"All topics", pmAssign:"Today's assignment", pmAssignB:"Pin up to 5 videos or lessons. They show first, at the top of Home and Buddy Watch.", pmAssignNone:"Nothing assigned yet. Use the 📌 button on a video or lesson.", pmSaved:"Saved", pmPin:"📌", pmPinned:"📌 Assigned", pmLockedNote:"Only a parent can change this (PIN).",
  assignT:"Today's assignment", walkT:"My walk with Jesus", walkStreak:"{n}-day walk with Jesus", walkStreak0:"Start your walk with Jesus today", walkB:"A gentle daily rhythm: a verse, a short prayer in your own words, and a note on what Jesus showed you. No pressure. Missing a day doesn't erase anything.",
  walkVerse:"Verse of the day", walkPray:"🙏 Prayer time", walkNote:"💭 What did Jesus show me today?", walkRead:"📖 Read it",
  prayT:"Prayer time with Jesus", prayGuide1:"Be still for a moment. Thank Jesus for one thing.", prayGuide2:"Tell Him honestly how you feel today.", prayGuide3:"Ask Him for help, for yourself and for others.", prayGuide4:"Listen quietly. End with “Amen.”",
  prayPh:"Dear Jesus, today…", praySave:"Save to my private journal", praySaved:"Saved on this device only 🙏", journalT:"My prayer journal (private, on this device)", journalNone:"No prayers saved yet.",
  noteT:"What did Jesus show me today?", notePh:"Today Jesus showed me…", noteSave:"Save note", noteNone:"No notes yet. After a video, write what Jesus showed you.", noteFor:"about: {t}", del:"Delete", buddysMotto:"Buddy's motto: “He must increase, but I must decrease.” (John 3:30)",
  feedReset:"Reset my feed", feedResetB:"Clears what Buddy Watch learned about your interests on this device.", feedResetOk:"Feed reset ✓", settingsT:"Settings" });
Object.assign(S.tl,{ pmT:"Parent Mode", pmTopics:"Mga paksa para sa device na ito", pmTopicsB:"Piliin ang mga paksang makikita sa device na ito. Habang naka-on ang Parent Mode, ang Buddy Watch feed, lessons at Kingdom Swipe ay ipapakita lang ang mga paksang ito. Kailangan ang parent PIN para baguhin.", pmAll:"Lahat ng paksa", pmAssign:"Takdang-aralin ngayong araw", pmAssignB:"Mag-pin ng hanggang 5 video o lesson. Lalabas sila nang una, sa itaas ng Home at Buddy Watch.", pmAssignNone:"Wala pang nakatalaga. Gamitin ang 📌 sa isang video o lesson.", pmSaved:"Na-save", pmPin:"📌", pmPinned:"📌 Nakatalaga", pmLockedNote:"Magulang lang ang puwedeng magbago nito (PIN).",
  assignT:"Takdang-aralin ngayong araw", walkT:"Ang paglalakad ko kasama si Jesus", walkStreak:"{n} araw na kasama si Jesus", walkStreak0:"Simulan ang paglalakad mo kasama si Jesus ngayon", walkB:"Mahinahong ritmo araw-araw: isang verse, maikling dasal sa sarili mong salita, at tala kung ano ang ipinakita sa iyo ni Jesus. Walang pressure. Hindi mabubura ang lahat kapag may araw na lumaktaw.",
  walkVerse:"Verse ng araw", walkPray:"🙏 Oras ng panalangin", walkNote:"💭 Ano ang ipinakita sa akin ni Jesus ngayon?", walkRead:"📖 Basahin",
  prayT:"Oras ng panalangin kasama si Jesus", prayGuide1:"Tumahimik sandali. Magpasalamat kay Jesus sa isang bagay.", prayGuide2:"Sabihin nang tapat sa Kanya ang nararamdaman mo ngayon.", prayGuide3:"Humingi ng tulong para sa sarili mo at sa iba.", prayGuide4:"Makinig nang tahimik. Tapusin sa “Amen.”",
  prayPh:"Mahal na Jesus, ngayon…", praySave:"I-save sa pribado kong journal", praySaved:"Na-save sa device na ito lang 🙏", journalT:"Aking prayer journal (pribado, sa device na ito)", journalNone:"Wala pang na-save na dasal.",
  noteT:"Ano ang ipinakita sa akin ni Jesus ngayon?", notePh:"Ngayon, ipinakita sa akin ni Jesus…", noteSave:"I-save ang tala", noteNone:"Wala pang tala. Pagkatapos ng video, isulat kung ano ang ipinakita sa iyo ni Jesus.", noteFor:"tungkol sa: {t}", del:"Burahin", buddysMotto:"Motto ni Buddy: “Siya'y kinakailangang dumakila, nguni't ako'y kinakailangang bumaba.” (Juan 3:30)",
  feedReset:"I-reset ang feed ko", feedResetB:"Buburahin ang natutunan ng Buddy Watch tungkol sa mga interes mo sa device na ito.", feedResetOk:"Na-reset ang feed ✓", settingsT:"Mga Setting" });

/* ---------- Personal walk with Jesus (all on-device) ---------- */
var Walk = { d: lsGet("jesus_walk",{days:{},prayers:[],notes:[]}) };
Walk.save = function(){ lsSet("jesus_walk",Walk.d); };
Walk.mark = function(){ var d=phDayNum(); if(!Walk.d.days[d]){ Walk.d.days[d]=1; Walk.save(); } };
Walk.streak = function(){ var d=phDayNum(), n=0; if(!Walk.d.days[d]) d--; while(Walk.d.days[d]){ n++; d--; } return n; };
Walk.daysTotal = function(){ return Object.keys(Walk.d.days).length; };
Walk.card = function(){
  var c=el("div","card walk"); var h=el("div","hrow"); h.appendChild(el("h3","","🌱 "+t("walkT"))); h.appendChild(el("span","sp"));
  var n=Walk.streak(); h.appendChild(el("span","chip"+(n?" gold":""),n?fmt(t("walkStreak"),{n:n}):t("walkStreak0"))); c.appendChild(h);
  var vid=dailyVerseId(), v=verseTxt(vid);
  var q=el("div","quote"); q.appendChild(el("span","wk","📖 "+t("walkVerse")+" · ")); q.appendChild(el("span","vr",v.ref+" ")); q.appendChild(document.createTextNode("“"+v.text+"”")); c.appendChild(q);
  var r=el("div","row2 walkrow");
  if(window.Bible&&Bible.parse(v.ref)) r.appendChild(Bible.readBtn(v.ref,"btn"));
  var pb=el("button","btn fire",t("walkPray")); pb.addEventListener("click",Walk.prayer); r.appendChild(pb);
  var nb=el("button","btn ice",t("walkNote")); nb.addEventListener("click",function(){ Walk.note(null); }); r.appendChild(nb);
  c.appendChild(r); c.appendChild(el("div","mut walkb",t("walkB")));
  return c;
};
Walk.journalList = function(b, kind){
  var list=kind==="prayers"?Walk.d.prayers:Walk.d.notes;
  b.appendChild(el("h4","jtitle",kind==="prayers"?"📔 "+t("journalT"):"💭 "+t("noteT")));
  if(!list.length){ b.appendChild(el("div","mut",kind==="prayers"?t("journalNone"):t("noteNone"))); return; }
  var box=el("div","jlist"); list.slice().reverse().slice(0,30).forEach(function(x){ var it=el("div","jitem");
    it.appendChild(el("div","mut",new Date(x.ts).toLocaleDateString(lang==="en"?"en-PH":"fil-PH",{month:"short",day:"numeric"})+(x.title?" · "+fmt(t("noteFor"),{t:x.title}):"")));
    it.appendChild(el("div","",x.text));
    var del=el("button","jdel",t("del")); del.addEventListener("click",function(){ var i=list.indexOf(x); if(i>=0) list.splice(i,1); Walk.save(); it.remove(); }); it.appendChild(del); box.appendChild(it); });
  b.appendChild(box);
};
Walk.prayer = function(){
  openSheet(function(b){
    b.appendChild(el("h3","","🙏 "+t("prayT")));
    var g=el("ol","guide"); [1,2,3,4].forEach(function(i){ g.appendChild(el("li","",t("prayGuide"+i))); }); b.appendChild(g);
    var ta=el("textarea","field"); ta.rows=4; ta.maxLength=1000; ta.placeholder=t("prayPh"); b.appendChild(ta);
    var sb=el("button","btn fire big",t("praySave")); sb.style.marginTop="8px"; b.appendChild(sb);
    sb.addEventListener("click",function(){ var tx=ta.value.trim(); if(!tx){ toast(t("e_empty")); return; } Walk.d.prayers.push({ts:Date.now(),text:tx.slice(0,1000)}); Walk.mark(); Walk.save(); toast(t("praySaved")); closeSheet(); if(curTab==="home") drawHome(); });
    Walk.journalList(b,"prayers");
  });
};
Walk.note = function(v){
  openSheet(function(b){
    b.appendChild(el("h3","","💭 "+t("noteT")));
    if(v&&v.title) b.appendChild(el("div","mut",fmt(t("noteFor"),{t:v.title})));
    var ta=el("textarea","field"); ta.rows=3; ta.maxLength=500; ta.placeholder=t("notePh"); b.appendChild(ta);
    var sb=el("button","btn fire big",t("noteSave")); sb.style.marginTop="8px"; b.appendChild(sb);
    sb.addEventListener("click",function(){ var tx=ta.value.trim(); if(!tx){ toast(t("e_empty")); return; } Walk.d.notes.push({ts:Date.now(),text:tx.slice(0,500),title:v?String(v.title||"").slice(0,80):"",vid:v?v.id:null}); Walk.mark(); Walk.save(); toast("✓"); closeSheet(); });
    Walk.journalList(b,"notes");
  });
};
/* ---------- Parent Mode panel (PIN-protected) ---------- */
Parent.panel = function(b){
  var c=el("div","card pm"); c.appendChild(el("h3","","👨‍👩‍👧 "+t("pmT")));
  if(!Safe.on()){ c.appendChild(el("div","mut",t("pmTopicsB"))); b.appendChild(c); return; }
  c.appendChild(el("b","","🏷️ "+t("pmTopics"))); c.appendChild(el("div","mut",t("pmTopicsB")));
  var grid=el("div","topics pmgrid"); var cur=Parent.topics();
  var all=el("button","tchip"+(!cur?" on":""),t("pmAll")); all.addEventListener("click",function(){ Parent.setTopics([],function(){ Circle.render(); }); }); grid.appendChild(all);
  TOPICS.forEach(function(x){ var on=!!cur&&cur.indexOf(x[0])>=0; var bt=el("button","tchip"+(on?" on":""),x[1]+" "+x[li()+2]);
    bt.addEventListener("click",function(){ var next=(Parent.topics()||[]).slice(); var i=next.indexOf(x[0]); if(i>=0) next.splice(i,1); else next.push(x[0]); Parent.setTopics(next,function(){ Circle.render(); }); });
    grid.appendChild(bt); });
  c.appendChild(grid);
  c.appendChild(el("b","pmsub","📌 "+t("pmAssign"))); c.appendChild(el("div","mut",t("pmAssignB")));
  var a=Parent.assign(), any=false;
  (a.videos||[]).forEach(function(id){ var v=window.Watch?(Watch.feed||[]).concat(Watch.toons||[]).filter(function(x){ return x.id===id; })[0]:null; any=true; var r=el("div","asg"); r.appendChild(el("span","","🎬 "+(v?v.title:id))); var x=el("button","btn","✕"); x.addEventListener("click",function(){ Parent.toggleAssign("videos",id,function(){ Circle.render(); }); }); r.appendChild(x); c.appendChild(r); });
  (a.lessons||[]).forEach(function(id){ var l=LS.byId[id]; any=true; var r=el("div","asg"); r.appendChild(el("span","","📖 "+(l?L2(l.title):id))); var x=el("button","btn","✕"); x.addEventListener("click",function(){ Parent.toggleAssign("lessons",id,function(){ Circle.render(); }); }); r.appendChild(x); c.appendChild(r); });
  if(!any) c.appendChild(el("div","mut",t("pmAssignNone")));
  b.appendChild(c);
  var hs=el("label","hsearch"); var cb=el("input"); cb.type="checkbox"; cb.checked=!!Parent.cfg().hideSearch;
  cb.addEventListener("change",function(){ var want=cb.checked; cb.checked=!want; Safe.unlock(function(){ var c=Parent.cfg(); c.hideSearch=want; Parent.save(c); cb.checked=want; Watch.syncSearchBtn(); }); });
  hs.appendChild(cb); var ht=el("span"); ht.appendChild(el("b","","🔍 "+t("sHide"))); ht.appendChild(el("div","mut",t("sHideB"))); hs.appendChild(ht); c.appendChild(hs);
};
Parent.assignBtn = function(kind, id, cls){
  var on=Parent.isAssigned(kind,id); var b=el("button",(cls||"btn")+(on?" on":""),on?t("pmPinned"):t("pmPin"));
  b.addEventListener("click",function(e){ e.stopPropagation(); Parent.toggleAssign(kind,id,function(){ b.textContent=Parent.isAssigned(kind,id)?t("pmPinned"):t("pmPin"); b.classList.toggle("on",Parent.isAssigned(kind,id)); }); });
  return b;
};
