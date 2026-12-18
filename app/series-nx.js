/* ===== series-nx.js (Dec 17g, ?v=1217g): Series = Netflix + Prime Video =====
 * Sticky category pills, cinematic 16:9 hero billboard (buttons BELOW the video), Continue Watching, Just Added + gold NEW,
 * Top Community Picks (ranked by Amen boosts + My List saves + episode completions), uniform 16:9 cards, scroll-to-autoplay
 * carousels (ONE preview iframe on the whole page, ever), X-Ray "Scripture & Church" strip, Series <-> Reels bridge, My List. */
(function(){
"use strict";
if(!window.Series) return;
var U=Series.u, img=U.img, thumb=U.thumb, fmt=U.fmt, ls=U.ls, lsPut=U.lsPut;
var NEW_MS=7*86400000;
var CATS=[["all","All"],["latest","Latest"],["sermons","Sermons"],["testimonies","Testimonies"],["deliverance","Deliverance"],["bible","Bible Study"],["worship","Worship"],["mylist","My List"]];
Series.nxCat = "all";

/* ---------- My List (local, synced to the community count) ---------- */
Series.myList = function(){ return ls("jr_mylist",{}); };
Series.inList = function(id){ return !!Series.myList()[id]; };
Series.toggleList = function(id){ var m=Series.myList(), on=!m[id]; if(on) m[id]=Date.now(); else delete m[id]; lsPut("jr_mylist",m);
  try{ fetch(apiUrl("/watch/api/sboost"),{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:id,save:on?1:-1})}).catch(function(){}); }catch(e){}
  try{ toast(on?"Added to My List":"Removed from My List"); }catch(e){}
  document.querySelectorAll('[data-list-id="'+id+'"]').forEach(function(b){ paintList(b,on); });
  return on; };
function paintList(b,on){ b.classList.toggle("on",on); b.textContent=on?"✓ My List":"+ My List"; b.setAttribute("aria-pressed",on?"true":"false"); }
function listBtn(id, cls){ var b=el("button","nx-btn "+(cls||"ghost")); b.setAttribute("data-list-id",id); paintList(b,Series.inList(id));
  b.addEventListener("click",function(ev){ ev.stopPropagation(); Series.toggleList(id); }); return b; }
Series.listBtn = listBtn;

/* ---------- series Amen (community) ---------- */
Series.amenMine = function(id){ return (ls("jr_samen",{})[id])||0; };
/* TA-23: unlimited Amen combo. host = the card the button lives in (particles stay inside it, never over the player). */
Series.amen = function(id, btn, k){ k=k||"amen"; var m=ls("jr_samen",{}); var prev=m[id]||0, n=prev+1; m[id]=n; lsPut("jr_samen",m);
  var E=window.JREngage, host=btn&&btn.closest(".nx-pc,.nx-xray");
  if(E && host){ var hr=host.getBoundingClientRect(), br=btn.getBoundingClientRect(); var x=br.left-hr.left+br.width/2, y=br.top-hr.top+br.height/2; var ms=E.milestone(prev,n);
    E.springPop(btn); E.particles(host, x, y, k, ms?10:3, 110); var ab=host.querySelector(".nx-amen2")||btn; var ar=ab.getBoundingClientRect();
    E.combo(host, Math.min(hr.width-70, ar.left-hr.left+ar.width/2+18), Math.max(2, ar.top-hr.top-12), n);
    if(ms){ E.celebrate(host, ms); var badge=host.querySelector(".nx-msb"); if(badge){ badge.textContent=E.badge(ms); badge.classList.add("on"); } } }
  else floatGold(btn,3);
  Series.paintAmen(id, n);
  Series._amQ=(Series._amQ||{}); Series._amQ[id]=(Series._amQ[id]||0)+1;
  if(!Series._amT) Series._amT=setTimeout(Series.flushAmen,1200); };
Series.flushAmen = function(){ clearTimeout(Series._amT); Series._amT=null; var q=Series._amQ||{}; Series._amQ={}; Object.keys(q).forEach(function(k){ try{ fetch(apiUrl("/watch/api/sboost"),{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({did:deviceId(),id:k,n:Math.min(60,q[k])})}).catch(function(){}); }catch(e){} }); };
document.addEventListener("visibilitychange",function(){ if(document.hidden){ try{ Series.flushAmen(); }catch(e){} } });
Series.paintAmen = function(id, n){ document.querySelectorAll('[data-amen-id="'+id+'"]').forEach(function(b){ b.classList.toggle("on",n>0); var sm=b.querySelector("small"); if(sm) sm.textContent=n>0?(window.JREngage?JREngage.fmt(n):n)+"×":"";
  if(window.JREngage) JREngage.setLevel(b,n); b.setAttribute("aria-label","Amen"+(n?" ("+n+"×)":"")); }); };
function floatGold(b, n){ if(!b||!b.getBoundingClientRect) return; var r=b.getBoundingClientRect(); var ic=["✝️","💛","✨","🕊️"];
  for(var i=0;i<n;i++){ var f=el("span","nx-float",ic[(Math.random()*ic.length)|0]); f.style.left=(r.left+r.width/2-10+(Math.random()*16-8))+"px"; f.style.top=(r.top-4)+"px"; f.style.animationDelay=(i*80)+"ms"; document.body.appendChild(f); (function(f){ setTimeout(function(){ f.remove(); },1600); })(f); } }
function amenBtn(id, big){ var n=Series.amenMine(id); var b=el("button",big?"nx-amen2":"nx-btn ghost nx-amen"); b.setAttribute("data-amen-id",id);
  b.innerHTML=big?"<span class=e>🙏</span><b>Amen</b><small></small>":"🙏 Amen <small></small>"; b.type="button";
  var hf=window.JREngage?JREngage.holdFire(b,function(){ Series.amen(id,b); }):null;
  b.addEventListener("click",function(ev){ ev.stopPropagation(); if(hf&&hf.wasHeld()) return; Series.amen(id,b); });
  setTimeout(function(){ Series.paintAmen(id, Series.amenMine(id)); },0); return b; }

/* ---------- helpers ---------- */
Series.isNew = function(c){ return !!c && c.addedAt>0 && Date.now()-c.addedAt<NEW_MS; };
function runtime(s){ if(!s||!s.episodes) return 0; var t=0; s.episodes.forEach(function(e){ t+=Series.clipLen(e)||0; }); return t; }
function rtLabel(sec){ if(!sec) return ""; var m=Math.round(sec/60); return m>=60?Math.floor(m/60)+"h "+(m%60)+"m":Math.max(1,m)+"m"; }
function partsLabel(c, s){ var n=(s&&s.episodes&&s.episodes.length)||c.count||0; var clip=c.source==="clip-series"||(s&&s.source==="clip-series"); var rt=rtLabel(runtime(s)); return n+" "+(clip?"Parts":"Episodes")+(rt?" · "+rt:""); }
function versesOf(c){ var out=(c&&c.verses)?c.verses.slice():[]; var s=Series.full[c.id]; if(s&&s.episodes) s.episodes.forEach(function(e){ var v=Series.verseOf(e); if(v&&out.indexOf(v)<0) out.push(v); }); return out.slice(0,6); }
function cards(){ var c=(Series.cat&&Series.cat.series)||[]; return c.filter(function(x){ return x&&x.id; }); }
function hay(c){ var s=Series.full[c.id]; var t=(c.title+" "+(c.desc||"")+" "+(c.channel||"")+" "+(c.row||"")).toLowerCase(); if(s&&s.episodes) s.episodes.forEach(function(e){ t+=" "+String(e.t||"").toLowerCase()+" "+(e.tags||[]).join(" ").toLowerCase(); }); return t; }
function matchCat(c, k){ var h=hay(c);
  if(k==="latest") return c.addedAt>0;
  if(k==="sermons") return c.row==="clips"||c.row==="teaching"||/sermon|preach|pastor|church/.test(h);
  if(k==="testimonies") return c.row==="testimonies"||/testimon/.test(h);
  if(k==="deliverance") return /deliver|spiritual warfare|set free|freedom|bondage|demon|no weapon|authority/.test(h);
  if(k==="bible") return c.row==="teaching"||c.row==="stories"||c.row==="jesus"||c.row==="animated"||/bible study|through the bible|book of|chapter|verse|gospel of/.test(h);
  if(k==="worship") return c.row==="worship"||/worship|praise|hymn/.test(h);
  if(k==="mylist") return Series.inList(c.id);
  return true; }
Series.matchCat = matchCat;
function justAdded(){ return cards().filter(function(c){ return c.addedAt>0 && Date.now()-c.addedAt<30*86400000; }).sort(function(a,b){ return b.addedAt-a.addedAt; }).slice(0,14); }
function heroPick(){ var ja=justAdded().filter(function(c){ return Series.isNew(c) && c.source==="clip-series"; });
  var ids=[]; ja.filter(function(c){ return c.featured; }).concat(ja).forEach(function(c){ if(ids.indexOf(c.id)<0) ids.push(c.id); });
  ((Series.cat&&Series.cat.hero)||[]).forEach(function(id){ if(ids.indexOf(id)<0 && Series.card(id)) ids.push(id); });
  if(!ids.length && cards().length) ids.push(cards()[0].id); return ids.slice(0,5); }

/* ---------- preview engine: ONE iframe on the whole page ---------- */
var sp=Series.stopPreview; Series.stopPreview=function(){ var P=Series.pv; sp.apply(this,arguments); if(P&&P.restore) try{ P.restore(); }catch(e){} };
/* TA-19: preview iframe fades in only once it reports PLAYING (poster stays visible underneath, no black flash) */
window.addEventListener("message",function(ev){ var P=Series.pv; if(!P||!P.nx||!P.fr||ev.source!==P.fr.contentWindow) return; var d=ev.data; if(typeof d==="string"){ try{ d=JSON.parse(d); }catch(x){ return; } } if(!d) return;
  if(d.info && typeof d.info==="object" && typeof d.info.currentTime==="number"){ if(typeof P.fr.__jrT0!=="number") P.fr.__jrT0=d.info.currentTime; P.fr.__jrTL=d.info.currentTime; }
  if((d.info && typeof d.info==="object" && (d.info.playerState===1)) || d.event==="play"){ P.fr.classList.add("jr-show"); var h=P.fr.parentNode; if(h&&h.classList) h.classList.add("jr-pvshown"); if(P.host) P.host.classList.add("jr-pvshown"); } });
function killStray(){ document.querySelectorAll("iframe.pv-fr").forEach(function(f){ if(window.__jrSoftKill) window.__jrSoftKill(f,100); else { try{ f.src="about:blank"; }catch(e){} f.remove(); } }); }
function pvBest(s){ var eps=(s&&s.episodes)||[]; if(!eps.length) return null; var bi=0, bs=-1;
  eps.forEach(function(e,i){ var sc=(typeof e.q==="number"?e.q:0)+(e.best?3:0); if(Series.isClip(e)&&e.end-e.start<15) sc-=5; if(sc>bs){ bs=sc; bi=i; } }); return {e:eps[bi], i:bi}; }
function onSeries(){ return document.body.classList.contains("srtab") && !document.hidden && !Series.player && !document.getElementById("srDetail") && !Series.sheetOpen(); }
/* host = 16:9 frame; bar = element that shows the compact Sound + Watch controls (below the frame); kind = "hero" | "card" */
Series.nxPreview = function(id, host, bar, kind){
  if(Series.pv && Series.pv.host===host) return;
  Series.stopPreview(); killStray();
  if(!onSeries()||!host||!host.isConnected) return;
  var tok=++Series.pvTok; Series.nxTok=tok;
  Series.get(id).then(function(s){
    if(tok!==Series.pvTok||!onSeries()||!host.isConnected||!s) return;
    var b=pvBest(s); if(!b) return; var e=b.e, clip=Series.isClip(e); killStray();
    var fr=document.createElement("iframe"); fr.className="pv-fr nx-pv"; fr.allow="autoplay; encrypted-media"; fr.title="Preview: "+s.title; fr.setAttribute("tabindex","-1");
    var prov=(window.JRMulti&&JRMulti.has(e.provider))?e.provider:"youtube";
    if(prov!=="youtube"){ fr.src=JRMulti.embed({provider:prov,vidId:e.v},true,true); fr.setAttribute("referrerpolicy","strict-origin-when-cross-origin"); if(prov==="vimeo") fr.addEventListener("load",function(){ JRMulti.vimeoListen(fr); }); }
    else fr.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(e.v)+"?playsinline=1&controls=0&rel=0&iv_load_policy=3&fs=0&disablekb=1&modestbranding=1&enablejsapi=1&autoplay=1&mute=1"+(clip?"&start="+Math.floor(e.start)+"&end="+Math.floor(e.end):"")+"&origin="+encodeURIComponent(location.origin);
    fr.addEventListener("load",function(){ if(prov==="youtube") try{ fr.contentWindow.postMessage(JSON.stringify({event:"listening",id:2,channel:"widget"}),"*"); }catch(x){} });
    host.classList.add("nx-pvon"); host.appendChild(fr); host.classList.remove("jr-pvshown");
    /* fallback ~1400 ms: non-YouTube embeds report no state. A YouTube preview is revealed ONLY on PLAYING (or once its clock
       moved), otherwise a preview that has not started (black player) would replace the crisp poster. */
    fr.__jrT0=null; (function fb(){ fr.__jrRevealT=setTimeout(function(){ if(!fr.isConnected || fr.__jrDying || fr.classList.contains("jr-show")) return;
      if(prov==="youtube") return;   /* YouTube preview: reveal only when it reports PLAYING */
      fr.classList.add("jr-show"); host.classList.add("jr-pvshown"); },1400); })(); fr.__jrBorn=Date.now();
    var want=!!Series.nxWantSound; Series.nxWantSound=false; var P={prov:prov, fr:fr, host:null, snd:null, muted:!want, id:id, i:b.i, nx:true, kind:kind};
    var saved=null, snd=null;
    if(bar){ saved=Array.prototype.slice.call(bar.childNodes); var ctl=el("div","nx-pvctl");
      snd=el("button","nx-snd","🔇"); snd.setAttribute("aria-label","Sound on");
      var wt=el("button","nx-watch","▶ Watch"); wt.addEventListener("click",function(ev){ ev.stopPropagation(); Series.stopPreview(); Series.play(id, b.i); });
      ctl.appendChild(snd); ctl.appendChild(wt);
      if(kind==="card"){ bar.innerHTML=""; bar.appendChild(ctl); } else { var hs=bar.querySelector(".nx-hsnd"); if(hs){ snd=hs; } }
      if(kind==="card") snd.addEventListener("click",function(ev){ ev.stopPropagation(); if(Series.pv!==P) return; P.muted=!P.muted; Series.pvCmd(P.muted?"mute":"unMute"); Series.pvCmd("playVideo"); paintSnd(); });
      ["touchstart","pointerdown"].forEach(function(n){ ctl.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); }); }
    function paintSnd(){ if(!snd) return; var t2=snd.classList.contains("nx-hsnd")?(P.muted?"🔇 Sound":"🔊 Sound"):(P.muted?"🔇":"🔊"); snd.textContent=t2; snd.classList.toggle("on",!P.muted); }
    paintSnd(); P.paint=paintSnd;
    P.restore=function(){ host.classList.remove("nx-pvon"); if(kind==="card"&&bar&&saved){ bar.innerHTML=""; saved.forEach(function(n){ bar.appendChild(n); }); } if(snd&&snd.classList.contains("nx-hsnd")){ snd.textContent="🔇 Sound"; snd.classList.remove("on"); } var card=host.closest(".nx-card"); if(card) card.classList.remove("nx-active"); };
    var card=host.closest(".nx-card"); if(card) card.classList.add("nx-active");
    Series.pv=P;
  });
};
/* the hero Sound button works as "start preview with sound" when nothing is playing */

/* ---------- cards ---------- */
function card(c, o){ o=o||{}; var w=el("div","nx-card"+(o.rank?" nx-ranked":"")); w.setAttribute("data-id",c.id); w.setAttribute("role","button"); w.setAttribute("tabindex","0"); w.setAttribute("aria-label",c.title);
  if(o.rank){ w.appendChild(el("span","nx-rank",String(o.rank))); }
  var body=el("div","nx-cb"); w.appendChild(body);
  var th=el("div","nx-th"); var L=o.last; th.appendChild(img(L&&L.v?thumb(L.v,"mqdefault"):String(c.poster||"").replace("hqdefault","mqdefault"),"",""));
  if(Series.isNew(c)) th.appendChild(el("span","nx-new","NEW"));
  if(L){ var pr=el("div","nx-prog"); var f=el("i",""); f.style.width=(L.d?Math.max(4,Math.min(100,Math.round(L.t/L.d*100))):4)+"%"; pr.appendChild(f); th.appendChild(pr); }
  body.appendChild(th);
  body.appendChild(el("div","nx-ct",c.title));
  var ft=el("div","nx-cm"); var s=Series.full[c.id];
  if(L){ var lft=L.d&&L.t?fmt(L.d-L.t)+" left":""; ft.textContent=(c.source==="clip-series"?"Part ":"E")+(L.i+1)+(lft?" · "+lft:""); }
  else ft.textContent=o.sub||partsLabel(c,s);
  body.appendChild(ft);
  var go=function(){ Series.stopPreview(); if(L) Series.play(c.id, L.i); else Series.openDetail(c.id); };
  w.addEventListener("click",go); w.addEventListener("keydown",function(e){ if(e.key==="Enter") go(); });
  return w; }
function row(title, list, o){ o=o||{}; var r=el("section","nx-row"+(o.cls?" "+o.cls:"")); var hd=el("div","nx-rh"); hd.appendChild(el("h3","nx-rt",title)); if(o.extra) hd.appendChild(o.extra); r.appendChild(hd);
  var sc=el("div","nx-scroll"); list.forEach(function(x,i){ sc.appendChild(card(x.c||x, {rank:o.ranked?i+1:0, last:x.last, sub:x.sub})); }); r.appendChild(sc);
  wireRow(sc); return r; }

/* ---------- scroll-to-autoplay ---------- */
function focusedCard(sc){ var cs=sc.querySelectorAll(".nx-card"); if(!cs.length) return null; var line=sc.getBoundingClientRect().left+sc.clientWidth*0.42, best=null, bd=1e9;
  cs.forEach(function(c){ var r=c.getBoundingClientRect(); var d=Math.abs((r.left+r.width/2)-line); if(r.right>0 && r.left<window.innerWidth && d<bd){ bd=d; best=c; } }); return best; }
function previewCard(c){ if(!c) return; var id=c.getAttribute("data-id"); var th=c.querySelector(".nx-th"), bar=c.querySelector(".nx-cm"); if(!id||!th) return; Series.nxPreview(id, th, bar, "card"); }
function wireRow(sc){ var t=null; sc.addEventListener("scroll",function(){ if(Series.pv && Series.pv.kind==="card" && sc.contains(Series.pv.fr)) Series.stopPreview(); clearTimeout(t); t=setTimeout(function(){ Series.nxActiveRow=sc; previewCard(focusedCard(sc)); },350); },{passive:true}); }
Series.nxSettle = function(){ var box=document.getElementById("seriesBody"); if(!box||Series.nxCat!=="all"||!onSeries()) return;
  var vh=box.clientHeight, br=box.getBoundingClientRect();
  var hero=box.querySelector(".nx-hero-media"); if(hero){ var hr=hero.getBoundingClientRect(); var vis=Math.min(hr.bottom,br.bottom)-Math.max(hr.top,br.top+56); if(vis>hr.height*0.6){ Series.nxHeroPreview(); return; } }
  var rows=box.querySelectorAll(".nx-scroll"), best=null, bd=1e9, line=br.top+vh*0.42;
  rows.forEach(function(sc){ var r=sc.getBoundingClientRect(); if(r.bottom<br.top+60||r.top>br.bottom-40) return; var d=Math.abs((r.top+r.height*0.4)-line); if(d<bd){ bd=d; best=sc; } });
  if(best){ Series.nxActiveRow=best; previewCard(focusedCard(best)); } else Series.stopPreview(); };
function wireBox(box){ if(box._nxw) return; box._nxw=true; var t=null; box.addEventListener("scroll",function(){ var P=Series.pv; if(P&&P.fr){ var r=P.fr.getBoundingClientRect(), b=box.getBoundingClientRect(); if(r.bottom<b.top+60||r.top>b.bottom-20||Math.abs(box.scrollTop-(box._nxLast||0))>140){ Series.stopPreview(); } } clearTimeout(t); t=setTimeout(function(){ box._nxLast=box.scrollTop; Series.nxSettle(); },350); },{passive:true}); }

/* ---------- hero billboard ---------- */
Series.nxHeroPreview = function(){ var h=document.querySelector("#seriesBody .nx-hero"); if(!h) return; var m=h.querySelector(".nx-hero-media"); Series.nxPreview(h.getAttribute("data-id"), m, h.querySelector(".nx-hbtns"), "hero"); };
function hero(ids){ var wrap=el("section","nx-hero"); var k=Series.nxHeroI||0; if(k>=ids.length) k=0;
  function show(i){ Series.stopPreview(); k=(i+ids.length)%ids.length; Series.nxHeroI=k; var c=Series.card(ids[k]); wrap.innerHTML=""; if(!c) return; wrap.setAttribute("data-id",c.id);
    var s=Series.full[c.id]; var ep=s&&s.episodes; var b=ep?pvBest(s):null;
    var media=el("div","nx-hero-media"); media.appendChild(img(b?thumb(b.e.v,"maxresdefault"):c.poster,"nx-hero-img",c.title,{alts:(ep&&ep[1]?[ep[1].v]:[])})); media.appendChild(el("div","nx-vig"));
    if(Series.isNew(c)) media.appendChild(el("span","nx-new big","NEW"));
    wrap.appendChild(media);
    var tx=el("div","nx-htx"); tx.appendChild(el("div","nx-kick",c.source==="clip-series"?"⛪ "+(c.channel||"Church")+" · Sermon Series":U.rowTitle(c.row)||"Featured Series")); tx.appendChild(el("h2","nx-ht",c.title));
    var meta=el("div","nx-hmeta"); meta.appendChild(el("span","nx-badge",partsLabel(c,s))); var vs=versesOf(c); if(vs[0]){ meta.appendChild(Series.versePill(vs[0],true)); } tx.appendChild(meta); wrap.appendChild(tx);
    var bt=el("div","nx-hbtns"); var lst=Series.last()[c.id];
    var p=el("button","nx-btn gold","▶ "+(lst?"Resume "+(c.source==="clip-series"?"Part ":"E")+(lst.i+1):"Play")); p.addEventListener("click",function(ev){ ev.stopPropagation(); Series.stopPreview(); Series.play(c.id, lst?lst.i:0); });
    bt.appendChild(p); bt.appendChild(listBtn(c.id));
    var sd=el("button","nx-btn ghost nx-hsnd","🔇 Sound"); sd.addEventListener("click",function(ev){ ev.stopPropagation(); var P=Series.pv;
      if(P&&P.kind==="hero"&&P.fr&&media.contains(P.fr)){ P.muted=!P.muted; Series.pvCmd(P.muted?"mute":"unMute"); Series.pvCmd("playVideo"); if(P.paint) P.paint(); return; }
      Series.nxWantSound=true; Series.nxHeroPreview(); });
    bt.appendChild(sd);
    var inf=el("button","nx-btn ghost nx-info","ⓘ"); inf.setAttribute("aria-label","Details"); inf.addEventListener("click",function(ev){ ev.stopPropagation(); Series.openDetail(c.id); }); bt.appendChild(inf);
    wrap.appendChild(bt);
    if(ids.length>1){ var dots=el("div","nx-dots"); ids.forEach(function(_,j){ dots.appendChild(el("i",j===k?"on":"")); }); wrap.appendChild(dots); }
    setTimeout(function(){ if(wrap.isConnected && Series.nxCat==="all") Series.nxSettle(); },700); }
  var sx=0, sy=0; wrap.addEventListener("touchstart",function(e){ sx=e.touches[0].clientX; sy=e.touches[0].clientY; },{passive:true});
  wrap.addEventListener("touchend",function(e){ var dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy; if(Math.abs(dx)>60&&Math.abs(dy)<40) show(k+(dx<0?1:-1)); },{passive:true});
  show(k); return wrap; }

/* ---------- page ---------- */
function pills(box){ var bar=el("div","nx-pills"); CATS.forEach(function(x){ var b=el("button","nx-pill"+(Series.nxCat===x[0]?" on":""),x[1]); b.setAttribute("data-cat",x[0]);
    b.addEventListener("click",function(){ if(Series.nxCat===x[0]) return; Series.stopPreview(); Series.nxCat=x[0]; Series.render(); var bb=document.getElementById("seriesBody"); if(bb) bb.scrollTop=0; }); bar.appendChild(b); }); return bar; }
Series.render = function(){
  var box=document.getElementById("seriesBody"); if(!box) return; Series.stopPreview(); killStray(); var st=box.scrollTop; box.innerHTML="";
  try{ if(window.JRMulti) JRMulti.addToCatalog(); }catch(e){}
  var top=el("div","sr-top nx-top"); var lg=el("div","sr-logo"); var li=el("img",""); li.src="icons/icon-192.png"; li.alt=""; lg.appendChild(li); lg.appendChild(el("span","",t("srHome"))); top.appendChild(lg);
  top.appendChild(pills(box)); box.appendChild(top);
  if(!Series.cat){ var sk=el("div","nx-hero sk"); box.appendChild(sk); return; }
  wireBox(box);
  var k=Series.nxCat;
  if(k==="all"){
    try{ box.appendChild(Series.encourage()); }catch(e){}
    box.appendChild(hero(heroPick()));
    var last=Series.last(), cw=Object.keys(last).filter(function(id){ return Series.card(id); }).sort(function(a,b){ return last[b].at-last[a].at; }).slice(0,12);
    if(cw.length) box.appendChild(row(t("srCont"), cw.map(function(id){ return {c:Series.card(id), last:last[id]}; }), {cls:"cont"}));
    var ja=justAdded(); if(ja.length) box.appendChild(row("✨ Just Added", ja, {cls:"just"}));
    try{ if(window.JRTrends) box.appendChild(JRTrends.seriesRows()); }catch(e){}   /* TA-20: 🔥 Trending Today / 📈 Top This Week */
    var topIds=((Series.cat.top)||[]).filter(function(id){ return Series.card(id); }).slice(0,10);
    if(topIds.length<5){ ja.concat(cards().filter(function(c){ return c.source==="clip-series"; })).forEach(function(c){ if(topIds.length<10&&topIds.indexOf(c.id)<0) topIds.push(c.id); }); }
    if(topIds.length) box.appendChild(row("🔥 Top Community Picks", topIds.map(function(id){ return Series.card(id); }), {ranked:true, cls:"top"}));
    try{ var dev=Series.dailyCard(); if(dev) box.appendChild(dev); }catch(e){}
    Series.cat.rows.forEach(function(r){ if(r.key==="new") return; var l=r.ids.map(function(id){ return Series.card(id); }).filter(Boolean); if(!l.length) return;
      box.appendChild(row(r.title, l, {extra:r.key==="clips"?Series.addChurchBtn():null})); });
  } else {
    var list=cards().filter(function(c){ return matchCat(c,k); });
    if(k==="latest") list.sort(function(a,b){ return (b.addedAt||0)-(a.addedAt||0); });
    if(k==="mylist"){ var m=Series.myList(); list.sort(function(a,b){ return (m[b.id]||0)-(m[a.id]||0); }); }
    var hd=el("div","nx-gh"); hd.appendChild(el("h3","nx-rt",(CATS.filter(function(x){ return x[0]===k; })[0]||[,""])[1])); hd.appendChild(el("span","nx-gn",list.length+" series")); box.appendChild(hd);
    if(!list.length) box.appendChild(el("p","nx-empty",k==="mylist"?"Tap “+ My List” on any series to keep it ready here.":"Nothing here yet. New series are added every week."));
    var g=el("div","nx-grid"); list.forEach(function(c){ g.appendChild(card(c)); }); box.appendChild(g);
  }
  box.appendChild(el("div","sr-foot","Videos play from their official YouTube channels."));
  box.scrollTop=st;
};
Series.enter = function(){ document.body.classList.add("srtab"); Series.render(); Series.load().then(function(){ Series.render(); }); };

/* ---------- X-Ray: Scripture & Church ---------- */
Series.relatedReels = function(id){
  Series.get(id).then(function(s){ if(!s) return; var c=Series.card(id)||s; var vids=[];
    var who=Series.whoOf(s); var mk=function(ss){ (ss.episodes||[]).forEach(function(e,i){ if(Series.isClip(e)) vids.push(Watch.clipVideo({id:Series.cid(e), v:e.v, t:e.t, start:e.start, end:e.end, sid:ss.id, n:i+1, m:ss.episodes.length, series:ss.title, best:!!e.best})); }); };
    mk(s); (Series.clips||[]).forEach(function(o){ if(o.id!==s.id && who && Series.sameWho(o, who)) mk(Series.full[o.id]||o); });
    var topic=(s.title+" "+(c.desc||"")).toLowerCase(); var words=topic.match(/\b(holy spirit|testimon\w*|worship|prayer|faith|grace|parable\w*|deliver\w*|healing|peace|love|hope|gospel|covenant|glory)\b/g)||[];
    try{ (Watch.feed||[]).forEach(function(v){ if(!v||v.clip||vids.length>=40) return; var t2=String(v.title||"").toLowerCase(); if((who&&Series.norm(v.author)===Series.norm(who.name))||words.some(function(w){ return t2.indexOf(w)>=0; })) vids.push(v); }); }catch(e){}
    if(!vids.length){ toast("No related Reels yet"); return; }
    if(document.getElementById("srDetail")){ var d=document.getElementById("srDetail"); d.remove(); }
    Series.closeSheet(); Series.playInReels(vids[0], vids); Series.relFeed=true;   /* TA-24: mark the replaced feed so returning to Reels later restores the full feed */
    try{ toast("Related Reels: "+(who&&who.name?who.name:s.title)); }catch(e){} });
};
Series.xray = function(id, compact){
  var c=Series.card(id); if(!c) return null; var s=Series.full[c.id];
  var x=el("div","nx-xray"+(compact?" compact":"")); x.appendChild(el("div","nx-xh","📖 Scripture & Church"));
  var vs=versesOf(c); if(vs.length){ var vr=el("div","nx-xv"); vs.forEach(function(v){ vr.appendChild(Series.versePill(v,true)); }); x.appendChild(vr); }
  var who=s?Series.whoOf(s):{name:c.channel,channelId:c.channelId||"",website:c.website||""}; var wb=Series.whoBadge(who,"nx-who"); var r2=el("div","nx-xa"); if(wb) r2.appendChild(wb);
  r2.appendChild(listBtn(c.id)); r2.appendChild(amenBtn(c.id));
  var rr=el("button","nx-btn gold nx-rel","🎞 Related Reels ›"); rr.addEventListener("click",function(ev){ ev.stopPropagation(); Series.relatedReels(c.id); }); r2.appendChild(rr);
  x.appendChild(r2);
  ["touchstart","touchend","pointerdown"].forEach(function(n){ x.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); });
  return x; };
var od=Series.openDetail; Series.openDetail=function(id){ Series.stopPreview(); var r=od.apply(this,arguments);
  try{ var ov=document.getElementById("srDetail"); if(!ov) return r; var body=ov.querySelector(".sr-dbody"); var c=Series.card(id);
    var meta=body&&body.querySelector(".sr-meta"); if(meta&&c){ if(Series.isNew(c)) meta.insertBefore(el("span","nx-new inl","NEW"), meta.firstChild); }
    var from=body&&body.querySelector(".sr-from"); var paint=function(){ var old=body.querySelector(".nx-xray"); if(old) old.remove(); var xr=Series.xray(id); if(xr&&from) from.parentNode.insertBefore(xr, from.nextSibling); };
    paint();
    Series.get(id).then(function(s){ if(!s||!ov.isConnected) return; paint(); var prog=ls("jr_series_prog",{});
      setTimeout(function(){ var eps=ov.querySelectorAll(".sr-eps .sr-ep"); s.episodes.forEach(function(e,i){ var b=eps[i]; if(!b) return; var p=prog[Series.pkey(e)]; var tx=b.querySelector(".sr-etx"); if(!tx) return;
        var d=Series.clipLen(e); var ln=el("div","nx-epm",(d?fmt(d):"")+(p&&p.done?" · Watched ✓":p&&p.t?" · "+fmt(Math.max(0,(p.d||d)-p.t))+" left":"")); if(p&&p.done) ln.classList.add("done"); tx.appendChild(ln); }); },0); });
  }catch(e){}
  return r; };
/* TA-23: ONE clean card per episode in the Series player: church row (avatar + name -> church sheet, Subscribe / Full sermon pills)
 * + fun engagement strip (big tap-combo Amen, quick Fire / Peace / Love reactions, My List, Related Reels). Replaces the old promo card,
 * the "More from" pill and the X-Ray box (no duplicate church buttons). Particles stay inside this card (overflow clipped). */
Series.playerCard = function(s, e){ var c=Series.card(s.id)||s; var id=c.id||s.id; var who=Series.whoOf(s,null,e)||{name:s.channel,channelId:s.channelId};
  var card=el("div","nx-pc"); card.appendChild(el("div","nx-msb",""));
  if(who&&who.name){ var row=el("div","nx-pc-ch"); var wb=el("button","nx-pc-who"); wb.type="button"; wb.setAttribute("aria-label","Open "+who.name);
    wb.appendChild(el("span","sr-who-av",Series.initials(who.name))); wb.appendChild(el("b","",who.name)); wb.appendChild(el("span","nx-chev","›"));
    wb.addEventListener("click",function(ev){ ev.stopPropagation(); openFromPlayer(function(){ Series.openWho(who); }); }); row.appendChild(wb);
    var links=el("div","nx-pc-links"); var link=function(cls,txt,href){ if(!href||!/^https:\/\//.test(href)) return; var a=el("a","nx-pill "+cls,txt); a.href=href; a.target="_blank"; a.rel="noopener noreferrer"; a.addEventListener("click",function(ev){ ev.stopPropagation(); }); links.appendChild(a); };
    var chI=(e&&e.chId)||s.channelId||who.channelId; if(chI && /^UC[\w-]{22}$/.test(chI)) link("", t("srSubscribe"), "https://www.youtube.com/channel/"+chI);
    if(links.childNodes.length) row.appendChild(links); card.appendChild(row); }
  var vid=s.source==="clip-series"?((e&&e.v)||(s.clip&&s.clip.videoId)):null;
  var eng=el("div","nx-pc-eng"); var ab=amenBtn(id,true); eng.appendChild(ab); var rx=el("div","nx-rx");
  (window.JREngage?JREngage.REACT:[]).forEach(function(x){ var b=el("button","nx-rxb"); b.type="button"; b.setAttribute("data-k",x[0]); b.setAttribute("aria-label",x[2]); b.textContent=x[1];
    b.addEventListener("click",function(ev){ ev.stopPropagation(); Series.amen(id,b,x[0]); }); rx.appendChild(b); });
  eng.appendChild(rx); card.appendChild(eng);
  var r2=el("div","nx-pc-row"); r2.appendChild(listBtn(id,"nx-pill"));
  if(vid){ var fs=el("a","nx-pill gold nx-full","▶ Full sermon"); fs.href="https://www.youtube.com/watch?v="+encodeURIComponent(vid); fs.target="_blank"; fs.rel="noopener noreferrer"; fs.addEventListener("click",function(ev){ ev.stopPropagation(); }); r2.appendChild(fs); }
  var rr=el("button","nx-pill nx-rel",vid?"🎞️ Related ›":"🎞️ Related Reels ›"); rr.type="button"; rr.addEventListener("click",function(ev){ ev.stopPropagation(); Series.relatedReels(id); }); r2.appendChild(rr); card.appendChild(r2);
  ["touchstart","touchend","pointerdown","pointerup","click"].forEach(function(n){ card.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); });
  return card; };
var op=Series.openPlayer; Series.openPlayer=function(s){ var r=op.apply(this,arguments);
  try{ var P=Series.player; if(P&&P.feed&&s){ P.feed.querySelectorAll(".srp-slide").forEach(function(sl){ var info=sl.querySelector(".srp-info"); if(!info) return; var e=s.episodes[+sl.getAttribute("data-i")]||null;
    info.querySelectorAll(".srp-promo,.sr-who.inplayer,.nx-xray").forEach(function(n){ n.remove(); }); var pc=Series.playerCard(s,e); if(pc) info.appendChild(pc); }); } }catch(err){ try{ console.warn("playerCard",err); }catch(x){} }
  return r; };

/* ---------- Reels <-> Series bridge ---------- */
Series.withClips0 = Series.withClips;
Series.withClips = function(cat){ var out=Series.withClips0(cat); try{ if(out&&out.series&&Series.clips) out.series.forEach(function(c){ var s=Series.full[c.id]; if(s&&s.source==="clip-series"){ if(!c.addedAt&&s.addedAt) c.addedAt=s.addedAt; if(s.featured) c.featured=true; if(!c.source) c.source="clip-series"; } }); }catch(e){} return out; };
Series.isNewId = function(sid){ var c=Series.card(sid); if(c) return Series.isNew(c); var s=Series.full[sid]; return !!(s&&s.addedAt&&Date.now()-s.addedAt<NEW_MS); };
setInterval(function(){ var fs=document.querySelectorAll("iframe.pv-fr"); if(fs.length>1){ for(var i=0;i<fs.length;i++){ if((!Series.pv||fs[i]!==Series.pv.fr) && !fs[i].__jrDying){ if(window.__jrSoftKill) window.__jrSoftKill(fs[i],100); else { try{ fs[i].src="about:blank"; }catch(e){} fs[i].remove(); } } } } }, 500);

/* ---------- Related & More from @Creator (Reels "Related ›" chip) ---------- */
Series.openRelated = function(v){
  if(!v) return; var who=Series.whoOf(null, v)||{name:v.author||""}; var name=who.name||v.author||v.handle||"";
  var at=name?(name.charAt(0)==="@"?name:"@"+name.replace(/\s+/g,"")):"";
  var bd=Series.sheet(name?"Related & More from "+at:"Related videos");
  var key=function(x){ return x ? (x.clip ? x.vidId+":"+x.clip.start : (x.vidId||x.id)) : ""; }, cur=key(v);
  var secMore=el("div","nx-rsec"), secRel=el("div","nx-rsec"); bd.appendChild(secMore); bd.appendChild(secRel);
  var status=el("div","sr-sheet-p sr-who-load","Finding related faith videos…"); bd.appendChild(status);
  var yt=el("a","nx-ytlink","YouTube ↗"); yt.target="_blank"; yt.rel="noopener noreferrer";
  yt.href=who.channelId&&/^UC[\w-]{22}$/.test(who.channelId)?"https://www.youtube.com/channel/"+who.channelId:(who.authorUrl&&/^https:\/\//.test(who.authorUrl)?who.authorUrl:"https://www.youtube.com/results?search_query="+encodeURIComponent(name||v.title||"")); bd.appendChild(yt);
  function rowFor(x, all){ var sub=x.clip?("Part "+x.clip.n+" of "+x.clip.m+" · "+(x.clip.series||"Series")):((x.author||"")+(x.live?" · YouTube":"")); 
    return (function(){ var r=el("button","sr-si"); var th=el("div","sr-si-th"); th.appendChild(img(x.thumb||thumb(x.vidId,"mqdefault"),"","")); r.appendChild(th);
      var tx=el("div","sr-si-tx"); tx.appendChild(el("div","sr-si-t",x.title||"Video")); tx.appendChild(el("div","sr-si-s",sub)); r.appendChild(tx); r.appendChild(el("span","sr-si-p","▶"));
      r.addEventListener("click",function(){ Series.closeSheet(); if(x.seriesId&&!x.clip){ Series.openDetail(x.seriesId); return; } Series.playInReels(x, all); }); return r; })(); }
  function paint(more, rel, series){
    var seen={}; seen[cur]=1; var M=[], R=[];
    (more||[]).forEach(function(x){ var k=key(x); if(!x||!x.vidId||seen[k]) return; try{ if(window.Parent&&!Parent.allows(x)) return; if(window.JRMulti&&JRMulti.spam&&JRMulti.spam(x)) return; }catch(e){} seen[k]=1; M.push(x); });
    (series||[]).forEach(function(c){ if(c.source==="clip-series"&&c.episodes) c.episodes.forEach(function(e,i){ var x=Watch.clipVideo({id:e.cid||("clip:"+e.v+":"+e.start+"-"+e.end), v:e.v, t:e.t, start:e.start, end:e.end, sid:c.id, n:i+1, m:c.episodes.length, series:c.title}); x.author=c.channel||name; var k=key(x); if(seen[k]) return; seen[k]=1; M.push(x); }); });
    (rel||[]).forEach(function(x){ var k=key(x); if(!x||!x.vidId||seen[k]) return; try{ if(window.Parent&&!Parent.allows(x)) return; if(window.JRMulti&&JRMulti.spam&&JRMulti.spam(x)) return; }catch(e){} seen[k]=1; R.push(x); });
    var all=M.concat(R);
    secMore.innerHTML=""; secRel.innerHTML="";
    if(M.length){ secMore.appendChild(el("h4","nx-rsh","More from "+at)); M.slice(0,12).forEach(function(x){ secMore.appendChild(rowFor(x, all)); }); }
    secRel.appendChild(el("h4","nx-rsh","Related Videos & Series")); R.slice(0,16).forEach(function(x){ secRel.appendChild(rowFor(x, all)); });
    if(!R.length) secRel.appendChild(el("p","sr-sheet-p","Loading more…"));
    return {m:M.length, r:R.length}; }
  /* instant local fill */
  var words=(String(v.title||"").toLowerCase().match(/\b(baptism|baptized|testimon\w*|worship|pray\w*|healing|salvation|deliver\w*|forgive\w*|grace|faith|hope|love|anxiety|fear|peace|holy spirit|cross|heaven|miracle|gospel|bible|jesus|god)\b/g)||[]);
  var lm=[], lr=[]; try{ (Watch.feed||[]).forEach(function(x){ if(!x||x.clip) return; var a=Series.norm(x.author||x.handle); if(a&&a===Series.norm(name)) lm.push(x); else if(words.length){ var t2=String(x.title||"").toLowerCase(); if(words.some(function(w){ return t2.indexOf(w)>=0; })) lr.push(x); } }); }catch(e){}
  paint(lm, lr.slice(0,12), allSeriesOf(who));
  var u=apiUrl("/watch/api/creator?name="+encodeURIComponent(name)+(who.channelId?"&channelId="+encodeURIComponent(who.channelId):"")+(v.handle?"&handle="+encodeURIComponent(v.handle):"")+"&title="+encodeURIComponent(String(v.title||"").slice(0,120))+"&id="+encodeURIComponent(v.id||"")+"&vid="+encodeURIComponent(v.vidId||""));
  fetch(u).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(!document.body.contains(bd)) return; status.hidden=true; if(!d){ return; }
    if(d.channelId&&/^UC[\w-]{22}$/.test(d.channelId)) yt.href="https://www.youtube.com/channel/"+d.channelId; else if(d.authorUrl&&/^https:\/\//.test(d.authorUrl)) yt.href=d.authorUrl;   /* TA-50: https only */
    var n=paint((d.videos||[]).concat(lm), (d.related||[]).concat(lr), d.series||allSeriesOf(who)); Series.relLast=n;
  }).catch(function(){ status.hidden=true; });
};
function allSeriesOf(who){ var out=[]; try{ (Series.cat&&Series.cat.series||[]).forEach(function(c){ if(who&&Series.sameWho(c,who)){ var s=Series.full[c.id]||c; out.push({id:s.id,title:s.title,channel:s.channel,source:s.source,episodes:s.episodes}); } }); }catch(e){} return out; }
})();
