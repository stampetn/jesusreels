/* trends.js - TA-20: 🔥 Trending Today (rolling 24h) and 📈 Top This Week (rolling 7d), from GET /watch/api/trends.
 * Ranked on the server by rollingAmens + 2*saves + completions + AI quality boost (church clip parts, series, Reels); AI picks fill
 * any gap so neither list is ever empty. Used by: Series page rows, Search quick-browse chips, and a small tag on promoted Reels.
 * Nothing here ever sits over a video player; no haptics. */
(function(){
var T = window.JRTrends = { data:null, p:null };
var LBL = { daily:"🔥 Trending Today", weekly:"📈 Top This Week" };
T.label = function(k){ return LBL[k]||LBL.daily; };
function lsGet(k,d){ try{ var v=JSON.parse(localStorage.getItem(k)||"null"); return v==null?d:v; }catch(e){ return d; } }
T.data = lsGet("jr_trends", null);
T.load = function(){
  if(T.p) return T.p;
  T.p = fetch(apiUrl("/watch/api/trends")).then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(d&&d.ok&&((d.daily||[]).length||(d.weekly||[]).length)){ T.data=d; try{ localStorage.setItem("jr_trends",JSON.stringify(d)); }catch(e){} }
    return T.data; }).catch(function(){ return T.data; });
  setTimeout(function(){ T.p=null; }, 120000);
  return T.p;
};
T.list = function(k){ return ((T.data&&T.data[k])||[]).slice(0,12); };
function sub(x){
  if(x.k==="clip") return "Part "+x.n+"/"+x.m+" · "+(x.by||x.series||"");
  if(x.k==="series") return (x.m||"")+" Parts · "+(x.by||"Series");
  return "Reel"+(x.by?" · "+x.by:"");
}
function isNew(x){ try{ var sid=x.k==="clip"?x.sid:x.k==="series"?x.id:null; return !!(sid&&window.Series&&Series.isNewId&&Series.isNewId(sid)); }catch(e){ return false; } }
function thumbOf(x){ var u=x.thumb||(x.v?"https://i.ytimg.com/vi/"+encodeURIComponent(x.v)+"/hqdefault.jpg":""); return String(u).replace("hqdefault","mqdefault"); }

/* ---------- open an item: clip part -> Series player at that part; series -> detail; Reel -> Reels feed ---------- */
T.open = function(x){
  if(!x) return;
  try{ if(document.getElementById("trSheet")) T.close(true); }catch(e){}
  try{ if(document.getElementById("wfind")&&window.Watch&&Watch.closeFind) Watch.closeFind(); }catch(e){}
  if(x.k==="clip"&&window.Series&&Series.play){ try{ Watch.learnPush("series",{id:x.v},{s:x.sid,done:false}); }catch(e){} Series.play(x.sid,(x.n||1)-1,"trends"); return; }
  if(x.k==="series"&&window.Series){ if(typeof switchTab==="function"&&curTab!=="series") switchTab("series"); setTimeout(function(){ Series.openDetail(x.id); },80); return; }
  if(x.k==="reel") T.playReel(x);
};
T.playReel = function(x){
  if(typeof switchTab==="function") switchTab("watch");
  if(!window.Watch) return;
  if(Watch.openVideo(x.id)) return;
  var f=document.getElementById("wfeed"); if(!f||!Watch.items) return;
  var v=(Watch.feed||[]).filter(function(y){ return y&&y.id===x.id; })[0]||{ id:x.id, provider:x.provider||"youtube", vidId:x.vidId||x.v, title:x.t, author:x.by, handle:"", channel:"all", status:"approved", thumb:x.thumb };
  var at=Math.max(0,Watch.active)+1, it={type:"video",v:v}; Watch.items.splice(at,0,it);
  var s=el("div","slide"); it.node=s; s.setAttribute("data-vid",v.id); Watch.videoSlide(s,v);
  var nx=null; for(var k=at+1;k<Watch.items.length;k++){ if(Watch.items[k].node&&Watch.items[k].node.parentNode===f){ nx=Watch.items[k].node; break; } }
  f.insertBefore(s,nx); if(Watch.obs) Watch.obs.observe(s);
  Watch.items.forEach(function(q,i){ if(q.node) q.node.setAttribute("data-i",i); });
  setTimeout(function(){ s.scrollIntoView(); },40);
};

/* ---------- Series page: two ranked rows, right below Just Added ---------- */
function tcard(x,i){
  var w=el("div","nx-card nx-ranked trc"); w.setAttribute("role","button"); w.setAttribute("tabindex","0"); w.setAttribute("aria-label",x.t);
  w.appendChild(el("span","nx-rank",String(i+1)));
  var b=el("div","nx-cb"); var th=el("div","nx-th"); var im=el("img",""); im.alt=""; im.loading="lazy"; im.src=thumbOf(x); im.onerror=function(){ if(x.v&&im.src.indexOf("hqdefault")<0) im.src="https://i.ytimg.com/vi/"+encodeURIComponent(x.v)+"/hqdefault.jpg"; }; th.appendChild(im);
  if(isNew(x)) th.appendChild(el("span","nx-new","NEW"));
  b.appendChild(th); b.appendChild(el("div","nx-ct",x.t)); b.appendChild(el("div","nx-cm",sub(x))); w.appendChild(b);
  var go=function(){ try{ if(window.Series&&Series.stopPreview) Series.stopPreview(); }catch(e){} T.open(x); };
  w.addEventListener("click",go); w.addEventListener("keydown",function(e){ if(e.key==="Enter") go(); });
  return w;
}
function fillRow(r,k){
  var sc=r.querySelector(".tr-scroll"); var L=T.list(k); sc.innerHTML="";
  if(!L.length){ r.hidden=true; return; } r.hidden=false;
  L.forEach(function(x,i){ sc.appendChild(tcard(x,i)); });
}
T.seriesRows = function(){
  var wrap=el("div","tr-rows");
  ["daily","weekly"].forEach(function(k){
    var r=el("section","nx-row tr-row"); r.setAttribute("data-tr",k);
    var hd=el("div","nx-rh"); hd.appendChild(el("h3","nx-rt",T.label(k)));
    var all=el("button","tr-all","See all ›"); all.addEventListener("click",function(){ T.sheet(k); }); hd.appendChild(all);
    r.appendChild(hd); r.appendChild(el("div","tr-scroll")); wrap.appendChild(r); fillRow(r,k);
  });
  T.load().then(function(){ if(!wrap.isConnected) return; wrap.querySelectorAll(".tr-row").forEach(function(r){ fillRow(r,r.getAttribute("data-tr")); }); });
  return wrap;
};

/* ---------- Search: quick-browse chips + full list sheet ---------- */
T.searchChips = function(){
  var box=el("div","tr-chips");
  ["daily","weekly"].forEach(function(k){ var b=el("button","wfchip gold trchip",T.label(k)); b.setAttribute("data-tr",k); b.addEventListener("click",function(){ T.sheet(k); }); box.appendChild(b); });
  T.load();
  return box;
};
T.close = function(quiet){ var s=document.getElementById("trSheet"); if(!s) return; s.classList.remove("on"); setTimeout(function(){ s.remove(); }, quiet?0:180); };
T.sheet = function(k){
  T.close(true);
  var s=el("div","tr-sheet"); s.id="trSheet"; s.setAttribute("role","dialog"); s.setAttribute("aria-label",T.label(k));
  var top=el("div","tr-top"); var x=el("button","tr-x","‹"); x.setAttribute("aria-label","Back"); x.addEventListener("click",function(){ T.close(); }); top.appendChild(x);
  var seg=el("div","tr-seg"); top.appendChild(seg); s.appendChild(top);
  var body=el("div","tr-body"); s.appendChild(body);
  function draw(kk){ k=kk; seg.innerHTML=""; ["daily","weekly"].forEach(function(q){ var b=el("button","tr-sb"+(q===k?" on":""),T.label(q)); b.addEventListener("click",function(){ if(q!==k) draw(q); }); seg.appendChild(b); });
    body.innerHTML=""; var L=T.list(k);
    if(!L.length){ body.appendChild(el("p","tr-empty","Loading today’s top Christian clips…")); return; }
    L.forEach(function(it,i){ var r=el("button","tr-item"); r.appendChild(el("span","tr-n",String(i+1)));
      var th=el("span","tr-th"); var im=el("img",""); im.alt=""; im.loading="lazy"; im.src=thumbOf(it); th.appendChild(im); if(isNew(it)) th.appendChild(el("span","nx-new","NEW")); r.appendChild(th);
      var tx=el("span","tr-tx"); tx.appendChild(el("b","",it.t)); tx.appendChild(el("small","",sub(it)+(it.verse?" · "+it.verse:""))); r.appendChild(tx);
      r.addEventListener("click",function(){ T.open(it); }); body.appendChild(r); });
    body.scrollTop=0; }
  draw(k);
  document.body.appendChild(s); requestAnimationFrame(function(){ s.classList.add("on"); });
  T.load().then(function(){ if(document.getElementById("trSheet")===s) draw(k); });
};

/* ---------- Reels: tiny caption tag on promoted Reels / clip parts (in the caption, never over the player) ---------- */
T.tag = function(m,v){
  if(!m||!v||!window.Watch) return;
  var id=v.id, d=(Watch.hot||[]).indexOf(id)>=0, w=!d&&(Watch.hotw||[]).indexOf(id)>=0;
  if(!d&&!w&&v.clip){ var c=(Watch.clipPromos||[]).filter(function(p){ return p.id===id; })[0]; if(c&&c.hot) d=true; }
  if(!d&&!w) return;
  var t=el("button","jr-trtag",d?LBL.daily:LBL.weekly); t.setAttribute("aria-label",(d?"Trending today":"Top this week")+": see the list");
  t.addEventListener("click",function(e){ e.stopPropagation(); e.preventDefault(); T.sheet(d?"daily":"weekly"); });
  ["touchstart","touchend","pointerdown","pointerup"].forEach(function(n){ t.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); });
  m.insertBefore(t,m.firstChild);
};
})();
