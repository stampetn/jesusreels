/* ===== Learn: paths, lesson player (cartoon look), quizzes, memory verse games, spaced review ===== */
Object.assign(S.en,{ learnT:"Learn with Buddy", paths:"Paths", myVerses:"My verses", practice:"Practice", lessonsDone:"{n}/{m} lessons", locked:"Finish the one before first", badgesT:"Badges",
  kRead:"Read", kExplain:"Buddy explains", kReflect:"Think about it", kAction:"Your small step", kQuiz:"Quiz {n}/3", kMem:"Memory verse", next:"Next", finish:"Finish", iWill:"I'll do it! 💪",
  jrPh:"Write a thought (stays on this phone)…", right:"Yes! That's right 🎉", wrong:"Not quite. The answer is: {a}", doneT:"Lesson complete!", earned:"You earned", correctN:"{n}/3 correct", nextLesson:"Next lesson ▶", backLearn:"Back",
  gFill:"Fill in the blank", gOrder:"Tap the words in order", gFirst:"First-letter hints", gFirstHow:"Say the verse using the first letters, then check.", reveal:"Show verse", gotIt:"I got it ✓", notYet:"Not yet", reviewT:"Verse review", reviewDone:"Review done! Your verses are growing roots. 🌳", box:"Box {n}/5", addedDeck:"Added to My verses for review" });
Object.assign(S.tl,{ learnT:"Mag-aral kasama si Buddy", paths:"Mga Landas", myVerses:"Mga verse ko", practice:"Sanayin", lessonsDone:"{n}/{m} lesson", locked:"Tapusin muna ang nauna", badgesT:"Mga Badge",
  kRead:"Basahin", kExplain:"Paliwanag ni Buddy", kReflect:"Pag-isipan", kAction:"Maliit mong hakbang", kQuiz:"Quiz {n}/3", kMem:"Memory verse", next:"Susunod", finish:"Tapusin", iWill:"Gagawin ko! 💪",
  jrPh:"Isulat ang naisip mo (dito lang sa phone)…", right:"Tama! 🎉", wrong:"Hindi pa. Ang sagot ay: {a}", doneT:"Tapos ang lesson!", earned:"Nakuha mo", correctN:"{n}/3 tama", nextLesson:"Susunod na lesson ▶", backLearn:"Bumalik",
  gFill:"Punan ang patlang", gOrder:"I-tap ang mga salita nang sunod-sunod", gFirst:"Unang titik", gFirstHow:"Bigkasin ang verse gamit ang unang titik, saka tingnan.", reveal:"Ipakita ang verse", gotIt:"Kabisado ko ✓", notYet:"Hindi pa", reviewT:"Balik-aral ng verse", reviewDone:"Tapos ang balik-aral! Nag-uugat na ang mga verse mo. 🌳", box:"Kahon {n}/5", addedDeck:"Idinagdag sa Mga verse ko para balikan" });

var Learn = { openPath: null, pl: null };
var LEITNER = [1,2,4,8,16];
Learn.unlocked = function(l){
  var p=pathById(l.path); if(!p) return true;
  if(l.path==="feelings"){ var same=LS.lessons.filter(function(x){ return x.topic===l.topic; }); var i=same.indexOf(l); return i<=0 || !!P.done[same[i-1].id]; }
  var idx=p.lessons.indexOf(l.id); return idx<=0 || !!P.done[p.lessons[idx-1]];
};
function memItem(id){ if(String(id).indexOf("v:")===0){ var x=(P.myv||{})[id]; return x?{id:id,ref:x.ref,mem:x.text}:null; } var l=LS.byId[id]; return l&&l.mem?l:null; }
Learn.dueList = function(){ var d=phDayNum(); return Object.keys(P.mem).filter(function(id){ return P.mem[id].due<=d && memItem(id); }); };
Learn.render = function(){
  var b=$("#learnBody"); if(!b) return; b.innerHTML="";
  if(!LS.ready){ b.appendChild(el("div","card mut","…")); return; }
  var top=el("div","card toon"); var bd=el("div","buddy"); var a=avatar(" anim"); a.style.width="64px"; a.style.height="64px"; bd.appendChild(a);
  var lv=levelOf(P.xp), z=xpForLevel(lv+1), x0=xpForLevel(lv);
  var sy=el("div","say"); sy.appendChild(el("b","",t("learnT"))); sy.appendChild(document.createTextNode("\n⭐ "+t("lvl")+" "+lv+" · "+P.xp+" "+t("xp")+" · 🔥 "+streakNow())); bd.appendChild(sy); top.appendChild(bd);
  var xb=el("div","bar"); xb.style.marginTop="8px"; var xi=el("i"); xi.style.width=Math.round(100*(P.xp-x0)/(z-x0))+"%"; xb.appendChild(xi); top.appendChild(xb); b.appendChild(top);
  var brow=el("div","row2 bibleRow"); var br=el("button","btn ice big","📖 "+t("bibleReader")); br.addEventListener("click",function(){ var v=verseTxt(dailyVerseId()); Bible.open(v.ref); }); brow.appendChild(br); b.appendChild(brow);
  var due=Learn.dueList().length, rc=el("div","card toon"); var rh=el("div","hrow"); rh.appendChild(el("h3","","🧠 "+t("myVerses")+" ("+Object.keys(P.mem).length+")")); rh.appendChild(el("span","sp"));
  var rb=el("button","btn"+(due?" ice":""),due?fmt(t("review"),{n:due}):t("reviewNone")); rb.disabled=!due; rb.addEventListener("click",Learn.review); rh.appendChild(rb); rc.appendChild(rh);
  Object.keys(P.mem).slice(0,40).forEach(function(id){ var l=memItem(id); if(!l) return; var r=el("div","vthumb"); var tx=el("div","tx"); tx.appendChild(el("span","vr",l.ref+" ")); tx.appendChild(document.createTextNode(L2(l.mem))); r.appendChild(tx); r.appendChild(el("span","chip",fmt(t("box"),{n:P.mem[id].box}))); r.appendChild(Bible.readBtn(l.ref,"btn")); var pb=el("button","btn",t("practice")); pb.addEventListener("click",function(){ Learn.review([id]); }); r.appendChild(pb); rc.appendChild(r); });
  b.appendChild(rc);
  b.appendChild(el("h3","",t("paths"))).style.margin="6px 4px 0";
  LS.paths.forEach(function(p){
    var c=el("div","card toon pathcard p-"+p.id); var pt=el("button","path"); pt.appendChild(el("div","ico",p.icon));
    var tx=el("div","tx"); tx.appendChild(el("b","",L2(p.title))); tx.appendChild(el("div","mut",L2(p.desc))); var n=doneCount(p.id);
    var pb=el("div","bar"); pb.style.marginTop="6px"; var pi=el("i"); pi.style.width=Math.round(100*n/p.lessons.length)+"%"; pb.appendChild(pi); tx.appendChild(pb); tx.appendChild(el("div","mut",fmt(t("lessonsDone"),{n:n,m:p.lessons.length}))); pt.appendChild(tx);
    pt.addEventListener("click",function(){ Learn.openPath=Learn.openPath===p.id?null:p.id; P.path=p.id; saveP(); Learn.render(); }); c.appendChild(pt);
    if(Learn.openPath===p.id){ var list=el("div","lessons"), nextMarked=false;
      p.lessons.filter(function(id){ return !(window.Parent&&Parent.active()) || Parent.allows(LS.byId[id]); }).forEach(function(id){ var l=LS.byId[id], done=!!P.done[id], un=Learn.unlocked(l), nx=!done&&un&&!nextMarked; if(nx) nextMarked=true;
        var r=el("button","lrow"+(done?" done":"")+(nx?" next":"")+(!un?" lock":"")); r.appendChild(el("span","n",done?"✓":(un?String(l.n):"🔒")));
        var t2=el("div","tx"); t2.appendChild(el("b","",(l.topic?TOPIC_BY_ID[l.topic].lab[li()]+" · ":"")+L2(l.title))); t2.appendChild(el("span","mut",l.ref)); r.appendChild(t2);
        r.addEventListener("click",function(){ if(!un){ toast(t("locked")); return; } Learn.open(id); }); if(window.Parent&&Safe.on()) r.appendChild(Parent.assignBtn("lessons",id,"pinbtn")); list.appendChild(r); });
      c.appendChild(list); }
    b.appendChild(c);
  });
  var bc=el("div","card"); bc.appendChild(el("h3","","🏅 "+t("badgesT"))); var bg=el("div","badges");
  BADGES.forEach(function(x){ var d=el("div","badge"+(P.badges[x[0]]?"":" off")); d.appendChild(el("span","e",x[1])); d.appendChild(el("b","",t("b_"+x[0]))); d.appendChild(el("span","mut",t("bd_"+x[0]))); bg.appendChild(d); });
  bc.appendChild(bg); b.appendChild(bc);
};

/* ----- full-screen player ----- */
function openFull(){ $("#full").classList.add("open"); }
function closeFull(){ $("#full").classList.remove("open"); $("#fullBox").innerHTML=""; if(curTab==="home") drawHome(); if(curTab==="learn") Learn.render(); drawHeader(); }
function buddySays(text, big){ var w=el("div","toonBuddy"+(big?" big":"")); var a=avatar(" anim"); w.appendChild(a); var s=el("div","say"); s.textContent=text; w.appendChild(s); return w; }
function playerFrame(progress, onClose){
  var fb=$("#fullBox"); fb.innerHTML="";
  var top=el("div","ftop"); var x=el("button","x","✕"); x.addEventListener("click",onClose||closeFull); top.appendChild(x);
  var bar=el("div","bar"); var bi=el("i"); bi.style.width=Math.round(progress*100)+"%"; bar.appendChild(bi); top.appendChild(bar);
  top.appendChild(el("span","chip fire","⭐ "+P.xp)); fb.appendChild(top);
  var body=el("div","fbody toonBody"), foot=el("div","ffoot"); fb.appendChild(body); fb.appendChild(foot);
  return {body:body, foot:foot};
}
Learn.open = function(id){
  var l=LS.byId[id]; if(!l) return;
  var steps=["read","explain","reflect","action","q0","q1","q2"]; if(l.mem) steps.push("mem"); steps.push("done");
  Learn.pl={ l:l, steps:steps, i:0, correct:0, mem:false, wasDone:!!P.done[id] };
  openFull(); Learn.step();
};
Learn.step = function(){
  var st=Learn.pl, l=st.l, k=st.steps[st.i], F=playerFrame(st.i/(st.steps.length-1)), b=F.body;
  var nextBtn=el("button","btn fire",t("next")); nextBtn.addEventListener("click",function(){ st.i++; Learn.step(); });
  if(k==="read"){
    b.appendChild(el("div","step-k","📖 "+t("kRead"))); b.appendChild(el("h2","big-t",L2(l.title)));
    var q=el("div","quote toonCard"); q.appendChild(document.createTextNode("“"+L2(l.quote)+"”")); q.appendChild(el("span","ref",l.ref)); b.appendChild(q); var rr=el("div","row2"); rr.appendChild(Bible.readBtn(l.ref,"btn ice")); if(l.mem) rr.appendChild(Bible.heartBtn(l.ref,l.mem,"btn")); b.appendChild(rr);
    b.appendChild(buddySays(lang==="en"?"Read it slowly. What word stands out?":"Basahin nang dahan-dahan. Anong salita ang tumatak?"));
  } else if(k==="explain"){
    b.appendChild(el("div","step-k","✝️ "+t("kExplain"))); b.appendChild(buddySays(L2(l.explain), true));
  } else if(k==="reflect"){
    b.appendChild(el("div","step-k","💭 "+t("kReflect"))); b.appendChild(buddySays(L2(l.reflect), true));
    var ta=el("textarea","jr"); ta.placeholder=t("jrPh"); ta.value=P.journal[l.id]||""; ta.addEventListener("input",function(){ P.journal[l.id]=ta.value.slice(0,1000); saveP(); }); b.appendChild(ta);
  } else if(k==="action"){
    b.appendChild(el("div","step-k","👣 "+t("kAction"))); var ac=el("div","quote toonCard action"); ac.textContent=L2(l.action); b.appendChild(ac);
    b.appendChild(buddySays(lang==="en"?"Small steps with Jesus add up. You can do this today!":"Nadadagdagan ang maliliit na hakbang kasama si Jesus. Kaya mo ito ngayon!"));
    nextBtn.textContent=t("iWill");
  } else if(k.charAt(0)==="q"){
    var qi=+k.slice(1), qz=l.quiz[qi]; b.appendChild(el("div","step-k","❓ "+fmt(t("kQuiz"),{n:qi+1}))); b.appendChild(el("h2","big-t",L2(qz.q)));
    nextBtn.disabled=true; renderQuiz(b, qz, function(ok){ if(ok) st.correct++; nextBtn.disabled=false; });
  } else if(k==="mem"){
    b.appendChild(el("div","step-k","🧠 "+t("kMem"))); nextBtn.disabled=true;
    Game.fill(b, {ref:l.ref, text:L2(l.mem), lid:l.id}, function(ok){ st.mem=true; deckAdd(l.id, ok); toast("🧠 "+t("addedDeck")); nextBtn.disabled=false; });
  } else if(k==="done"){ Learn.finish(F); return; }
  F.foot.appendChild(nextBtn);
};
function renderQuiz(b, qz, cb){
  var fb=el("div","fb"), opts=el("div","opts"), order=shuffle(qz.a.map(function(a,i){ return i; })), answered=false;
  order.forEach(function(i){ var btn=el("button","",L2(qz.a[i])); btn.addEventListener("click",function(){ if(answered) return; answered=true; var ok=i===qz.c;
    btn.classList.add(ok?"ok":"no"); if(!ok) opts.querySelectorAll("button").forEach(function(x,j){ if(order[j]===qz.c) x.classList.add("ok"); });
    fb.className="fb "+(ok?"ok":"no"); fb.textContent=ok?t("right"):fmt(t("wrong"),{a:L2(qz.a[qz.c])}); if(ok) buddyReact(); cb(ok); }); opts.appendChild(btn); });
  b.appendChild(opts); b.appendChild(fb);
}
Learn.finish = function(F){
  var st=Learn.pl, l=st.l, xp=st.wasDone?10:20+10*st.correct+(st.correct===3?10:0)+(st.mem?10:0);
  if(!st.wasDone) P.done[l.id]=Date.now(); saveP(); touchStreak(); addXP(xp); checkBadges();
  var b=F.body; var w=el("div","reward toonCard"); var a=avatar(" anim"); w.appendChild(a); w.appendChild(el("h2","big-t","🎉 "+t("doneT"))); w.appendChild(el("div","mut",t("earned"))); w.appendChild(el("div","xp pop","+"+xp+" XP")); w.appendChild(el("div","",fmt(t("correctN"),{n:st.correct})+" · 🔥 "+streakNow()+" "+t("streakDays")));
  b.appendChild(w); setTimeout(danceAll,200);
  var p=pathById(l.path), idx=p.lessons.indexOf(l.id), nx=null;
  if(l.path==="feelings"){ var same=LS.lessons.filter(function(x){ return x.topic===l.topic; }); var j=same.indexOf(l); nx=same[j+1]||LS.byId[p.lessons[idx+1]]; } else nx=LS.byId[p.lessons[idx+1]];
  var back=el("button","btn",t("backLearn")); back.addEventListener("click",closeFull); F.foot.appendChild(back);
  if(nx){ var nb=el("button","btn fire",t("nextLesson")); nb.addEventListener("click",function(){ Learn.open(nx.id); }); F.foot.appendChild(nb); }
  if(window.Circle) Circle.syncProgress(true);
};
function deckAdd(id, ok){ var m=P.mem[id]||{box:0,due:0}; m.box=ok?Math.min(5,m.box+1):1; m.due=phDayNum()+LEITNER[m.box-1]; P.mem[id]=m; saveP(); checkBadges(); }

/* ----- memory games ----- */
function words(s){ return String(s).split(/\s+/).filter(Boolean); }
function bare(w){ return w.toLowerCase().replace(/[^\p{L}\p{N}']/gu,""); }
var Game = {};
Game.pool = function(){ var p=[]; LS.lessons.forEach(function(l){ if(l.mem) words(L2(l.mem)).forEach(function(w){ var b=bare(w); if(b.length>=4) p.push(b); }); }); return p; };
Game.fill = function(box, v, done){
  box.appendChild(el("div","mut","🎯 "+t("gFill")+" · "+v.ref));
  var ws=words(v.text), cand=ws.map(function(w,i){ return [bare(w).length,i]; }).filter(function(x){ return x[0]>=3; }).sort(function(a,b){ return b[0]-a[0]; });
  var bi=cand.length?cand[Math.floor(Math.random()*Math.min(3,cand.length))][1]:0, ans=bare(ws[bi]);
  var line=el("div","built"); ws.forEach(function(w,i){ if(i===bi){ line.appendChild(el("span","blank","____")); line.appendChild(document.createTextNode(" ")); } else line.appendChild(document.createTextNode(w+" ")); }); box.appendChild(line);
  var pool=shuffle(Game.pool().filter(function(w){ return w!==ans; })), opts=[ans]; for(var i=0;i<pool.length&&opts.length<3;i++) if(opts.indexOf(pool[i])<0) opts.push(pool[i]);
  var row=el("div","words"), fb=el("div","fb"), used=false;
  shuffle(opts).forEach(function(o){ var b=el("button","",o); b.addEventListener("click",function(){ if(used) return; used=true; var ok=o===ans; line.querySelector(".blank").textContent=ws[bi]; b.style.borderColor=ok?"#3cf08a":"#ff6a5a"; fb.className="fb "+(ok?"ok":"no"); fb.textContent=ok?t("right"):fmt(t("wrong"),{a:ws[bi]}); if(ok) buddyReact(); done(ok); }); row.appendChild(b); });
  box.appendChild(row); box.appendChild(fb);
};
Game.order = function(box, v, done){
  box.appendChild(el("div","mut","🧩 "+t("gOrder")+" · "+v.ref));
  var ws=words(v.text), n=Math.min(8,ws.length), size=Math.ceil(ws.length/n), chunks=[]; for(var i=0;i<ws.length;i+=size) chunks.push(ws.slice(i,i+size).join(" "));
  var built=el("div","built"), row=el("div","words"), fb=el("div","fb"), pos=0, miss=0; box.appendChild(built);
  shuffle(chunks.map(function(c,i){ return i; })).forEach(function(i){ var b=el("button","",chunks[i]); b.addEventListener("click",function(){
    if(chunks[i]===chunks[pos]){ b.classList.add("used"); built.appendChild(document.createTextNode(chunks[pos]+" ")); pos++; if(pos===chunks.length){ var ok=miss<=1; fb.className="fb "+(ok?"ok":"no"); fb.textContent=ok?t("right"):"✓ "+(lang==="en"?"Done. Practice again soon!":"Tapos. Sanayin ulit mamaya!"); if(ok) buddyReact(); done(ok); } }
    else { miss++; b.style.borderColor="#ff6a5a"; setTimeout(function(){ b.style.borderColor=""; },400); } }); row.appendChild(b); });
  box.appendChild(row); box.appendChild(fb);
};
Game.first = function(box, v, done){
  box.appendChild(el("div","mut","🔤 "+t("gFirst")+" · "+v.ref)); box.appendChild(el("div","mut",t("gFirstHow")));
  var fl=el("div","fl built"); fl.textContent=words(v.text).map(function(w){ var m=w.match(/[\p{L}\p{N}]/u); return m?w.replace(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/u,m[0]):w; }).join(" "); box.appendChild(fl);
  var r=el("div","row2"), rv=el("button","btn ice",t("reveal")); r.appendChild(rv); box.appendChild(r);
  rv.addEventListener("click",function(){ fl.textContent=v.text; r.innerHTML=""; var g=el("button","btn fire",t("gotIt")), n=el("button","btn",t("notYet")); g.addEventListener("click",function(){ r.innerHTML=""; buddyReact(); done(true); }); n.addEventListener("click",function(){ r.innerHTML=""; done(false); }); r.appendChild(g); r.appendChild(n); });
};
Game.random = function(box, v, done){ var k=["fill","order","first"][Math.floor(Math.random()*3)]; Game[k](box, v, done); };

/* ----- spaced review ----- */
Learn.review = function(ids){
  var list=(ids&&ids.length?ids:Learn.dueList()).slice(0,5); if(!list.length){ toast(t("reviewNone")); return; }
  var i=0, okN=0; openFull();
  var nextOne=function(){
    if(i>=list.length){ var F2=playerFrame(1); F2.body.appendChild(buddySays(t("reviewDone"),true)); var xp=10+5*okN; F2.body.appendChild(el("div","reward")).appendChild(el("div","xp pop","+"+xp+" XP")); touchStreak(); addXP(xp); var c=el("button","btn fire",t("backLearn")); c.addEventListener("click",closeFull); F2.foot.appendChild(c); danceAll(); return; }
    var l=memItem(list[i]), F=playerFrame(i/list.length); F.body.appendChild(el("div","step-k","🔁 "+t("reviewT")+" "+(i+1)+"/"+list.length));
    var nb=el("button","btn fire",t("next")); nb.disabled=true; nb.addEventListener("click",function(){ i++; nextOne(); }); F.foot.appendChild(nb);
    Game.random(F.body, {ref:l.ref, text:L2(l.mem), lid:l.id}, function(ok){ if(ok) okN++; deckAdd(l.id, ok); nb.disabled=false; });
  };
  nextOne();
};
