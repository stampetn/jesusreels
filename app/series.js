/* ===== Series: Netflix-style Series screen, full-screen series player, and the "Episode N of M" pill in the Reels feed =====
 * Content: official, embeddable YouTube playlists only (worker: /watch/api/series), played with YouTube's own embed player.
 * Bundled series-seed.json gives an instant first paint and works offline; the Worker catalog refreshes it.
 * Progress lives only on this phone (localStorage), no accounts:
 *   jr_series_last = { <seriesId>: { i, v, t, d, at } }   last episode watched per series (Continue Watching)
 *   jr_series_prog = { <videoId>: { t, d, at } }          resume point per episode (capped to 400 entries) */
(function(){
"use strict";
Object.assign(S.en, { tSeries:"Series", srHome:"Series", srCont:"Continue Watching", srPlay:"Play", srResume:"Resume", srDetails:"Details", srEpisodes:"episodes", srEpisode:"Episode",
  srOf:"of", srNext:"Next episode", srIn:"in", srCancel:"Cancel", srPlayNow:"Play now", srDone:"You finished this series", srBack:"Back to Series", srAll:"All ages", sr13:"13+",
  srMore:"More", srFullSermon:"Watch full sermon", srSubscribe:"Subscribe", srVisitChurch:"Visit church", srLess:"Less", srErr:"Couldn't load this series. Check your connection.", srLeft:"left", srFrom:"From", srTap:"Tap to play" });

var ROWS=[["clips","Sermon Clips & Short Series"],["dramas","Faith Dramas"],["jesus","Jesus' Life"],["animated","Animated Bible"],["stories","Bible Stories"],["worship","Worship Nights"],["testimonies","Testimonies"],["saints","Saints & Heroes of Faith"],["teaching","Bible Teaching"]];
var Series = window.Series = { cat:null, full:{}, epIndex:{}, ready:null, heroI:0, heroT:null, player:null };
function ls(k,d){ try{ var v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } }
function lsPut(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function thumb(v,q){ return "https://i.ytimg.com/vi/"+v+"/"+(q||"hqdefault")+".jpg"; }
function fmt(s){ s=Math.max(0,Math.round(s||0)); var h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return (h?h+":"+(m<10?"0":""):"")+m+":"+(x<10?"0":"")+x; }
function ageLabel(a){ return a==="all"?t("srAll"):t("sr13"); }
function rowTitle(k){ if(k==="new") return "New This Week"; for(var i=0;i<ROWS.length;i++) if(ROWS[i][0]===k) return ROWS[i][1]; return ""; }
/* Thumbnail fallback: YouTube returns a 120x90 grey placeholder (HTTP 200) when a size does not exist, so step down
   maxresdefault -> sddefault -> hqdefault -> mqdefault on load of a tiny image or on error. opts.alts = other video ids to try
   (e.g. episode 2 when the hero's episode 1 has no real thumbnail). */
var THUMB_Q=["maxresdefault","sddefault","hqdefault","mqdefault"];
function thumbChain(src, alts){ var m=/\/vi\/([^\/]+)\/([a-z0-9_]+)\.jpg/.exec(src||""); if(!m) return [src];
  var qi=THUMB_Q.indexOf(m[2]); if(qi<0) qi=0; var ids=[m[1]].concat(alts||[]); var out=[];
  ids.forEach(function(id,k){ for(var q=(k===0?qi:0);q<THUMB_Q.length;q++) out.push(thumb(id,THUMB_Q[q])); }); return out; }
function img(src, cls, alt, opts){ var m=el("img",cls||""); m.loading="lazy"; m.decoding="async"; m.alt=alt||"";
  var chain=thumbChain(src, opts&&opts.alts), at=0; m.src=chain[0];
  function next(){ at++; if(at<chain.length){ m.src=chain[at]; } else { m.style.visibility="hidden"; } }
  m.addEventListener("error", next);
  m.addEventListener("load", function(){ if(m.naturalWidth<=120 && at<chain.length-1) next(); });
  return m; }
/* Player poster is a CSS background: probe the chain and use the first real thumbnail. */
function posterBg(node, src){ var chain=thumbChain(src), at=0;
  (function probe(){ var t=new Image(); t.onload=function(){ if(t.naturalWidth<=120 && at<chain.length-1){ at++; probe(); return; } if(node.isConnected!==false) node.style.backgroundImage="url('"+chain[at]+"')"; };
    t.onerror=function(){ if(at<chain.length-1){ at++; probe(); } }; t.src=chain[at]; })(); }

/* Clean an episode title for display: drop the series name, season/episode markers, hashtags and channel tails. */
Series.cleanTitle = function(title, s, i){
  var t0=String(title||""), parts=t0.split(/\s+[|•–—]\s+|\s+-\s+|\s*\|\s*/), keep=[];
  var sn=(s&&s.title||"").toLowerCase().replace(/\s*\(.*\)\s*/g,"").replace(/:.*$/,"").trim(), ch=(s&&s.channel||"").toLowerCase();
  parts.forEach(function(p){ var q=p.replace(/#\S+/g,"").replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu,"").trim(); var lq=q.toLowerCase();
    if(!q) return; if(sn && (lq===sn || lq.indexOf(sn)===0 && lq.length<sn.length+14)) return; if(ch && lq===ch) return;
    if(/^(season|s\d|episode|ep\.?|part)\s*[\w]*\s*$/i.test(q) || /^s\d+\s*e\d+$/i.test(q)) return;
    if(/^(official|full episode|web series|christian series|madebyofresh|free faith films|angel studios|bibleproject)$/i.test(q)) return;
    keep.push(q.replace(/^(season\s+\w+,?\s*)?(episodes?|ep\.?)\s*\d+[:.!]?\s*/i,"").replace(/\s*\((the chosen scene|official.*?)\)\s*/i,"").trim()); });
  var out=keep.filter(Boolean)[0]||"";
  if(out.length<3) out=t("srEpisode")+" "+((i|0)+1);
  return out.length>70?out.slice(0,68)+"…":out;
};

/* ---------- data ---------- */
function index(s){ Series.full[s.id]=s; (s.episodes||[]).forEach(function(e,i){ if(s.source==="clip-series") return; /* clip parts share one long video id: never claim it for the feed pill */ if(!Series.epIndex[e.v]) Series.epIndex[e.v]={id:s.id,i:i}; }); }
/* clip-series parts: one long YouTube video cut into parts with start/end (seconds of the full video) */
Series.isClip = function(e){ return !!e && typeof e.start==="number" && typeof e.end==="number" && e.end>e.start; };
Series.pkey = function(e){ return Series.isClip(e) ? e.v+":"+e.start : e.v; };   /* progress key: parts of one video must not share progress */
Series.cid = function(e){ return e.cid || ("clip:"+e.v+":"+e.start+"-"+e.end); };   /* stable learning id of a clip-series part (same as the server) */
/* anonymous learning signals for clip-series parts: view, complete, fast skip (< 2 s), replay; same queue as the Reels feed */
Series.sig = function(t, e, p){ try{ if(e&&Series.isClip(e)&&window.Watch&&Watch.learnPush) Watch.learnPush(t, {id:Series.cid(e)}, typeof p==="number"?{p:Math.max(0,Math.min(1,p))}:null); }catch(x){} };
Series.leavePart = function(P){ if(!P||P.i<0) return; var e=P.s.episodes[P.i]; if(!e||!Series.isClip(e)||P.partDone) return; var dw=(Date.now()-(P.partAt||Date.now()))/1000, p=P.dur?P.cur/P.dur:0; Series.sig(dw<2?"skip":"watch", e, p); };
Series.clipLen = function(e){ return Series.isClip(e) ? e.end-e.start : (e&&e.d)||0; };
/* Merge the bundled clip-series into a catalog (the Worker catalog normally already has them; this covers old caches/offline). */
Series.withClips = function(cat){
  if(!cat||!Array.isArray(cat.rows)||!Series.clips||!Series.clips.length) return cat;
  var have={}; (cat.series||[]).forEach(function(c){ have[c.id]=1; });
  var cards=(cat.series||[]).slice(); Series.clips.forEach(function(s){ if(!have[s.id]) cards.push({id:s.id,title:s.title,channel:s.channel,channelId:s.channelId,row:s.row,ages:s.ages,count:s.episodes.length,poster:s.poster,desc:s.desc,vertical:!!s.vertical,source:"clip-series",website:s.website,sourceUrl:s.sourceUrl}); });
  var rows=cat.rows.filter(function(r){ return r.key!=="clips"; });
  var ids=Series.clips.map(function(s){ return s.id; });
  var at=0; rows.forEach(function(r,i){ if(r.key==="new") at=i+1; });
  rows.splice(at,0,{key:"clips",title:"Sermon Clips & Short Series",ids:ids});
  return Object.assign({}, cat, { rows:rows, series:cards });
};
function catFromSeed(list){
  var rows=[]; ROWS.forEach(function(r){ var l=list.filter(function(s){ return s.row===r[0]; }); if(r[0]==="clips") l=l.filter(function(s){ return s.featured; }).concat(l.filter(function(s){ return !s.featured; })); var ids=l.map(function(s){ return s.id; }); if(ids.length) rows.push({key:r[0],title:r[1],ids:ids}); });
  var pool=list.filter(function(s){ return /jesus|stories|animated|dramas/.test(s.row); }).map(function(s){ return s.id; });
  var day=Math.floor(Date.now()/86400000), hero=[]; for(var i=0;i<5&&pool.length;i++){ var id=pool[(day*3+i*7)%pool.length]; if(hero.indexOf(id)<0) hero.push(id); }
  return { rows:rows, hero:hero, series:list.map(function(s){ return {id:s.id,title:s.title,channel:s.channel,curator:s.curator,row:s.row,ages:s.ages,count:(s.episodes||[]).length,poster:s.poster,desc:s.desc,vertical:!!s.vertical,list:s.list,addedAt:s.addedAt||0,source:s.source,featured:!!s.featured,channelId:s.channelId,website:s.website}; }) };
}
Series.load = function(){
  if(Series.ready) return Series.ready;
  var seed = fetch("series-seed.json").then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(d&&d.series){ var vis=d.series.filter(function(s){ return s.audience!=="kids"&&!s.hidden; }); Series.clips=vis.filter(function(s){ return s.source==="clip-series"; }); vis.forEach(index); if(!Series.cat) Series.cat=catFromSeed(vis); else Series.cat=Series.withClips(Series.cat); }
  }).catch(function(){});
  var cached=ls("jr_series_cat",null); if(cached&&cached.rows) Series.cat=Series.withClips(cached);
  var remote = fetch(apiUrl("/watch/api/series")).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.rows&&d.series){ Series.cat=Series.withClips(d); lsPut("jr_series_cat",d); } }).catch(function(){});
  Series.ready = seed.then(function(){ return Promise.race([remote, new Promise(function(res){ setTimeout(res, Series.cat?150:2500); })]); }).then(function(){ try{ Series.decorateFeed(); }catch(e){} return Series.cat; }, function(){ return Series.cat; });
  remote.then(function(){ if(document.body.classList.contains("srtab")) Series.render(); });
  return Series.ready;
};
Series.card = function(id){ var c=Series.cat&&Series.cat.series; if(c) for(var i=0;i<c.length;i++) if(c[i].id===id) return c[i]; var f=Series.full[id]; return f?{id:f.id,title:f.title,channel:f.channel,row:f.row,ages:f.ages,count:f.episodes.length,poster:f.poster,desc:f.desc,vertical:!!f.vertical}:null; };
Series.get = function(id){
  if(window.JRMulti && id===JRMulti.SERIES_ID){ Series.full[id]=JRMulti.series(); return Promise.resolve(Series.full[id]); }
  var have=Series.full[id]; var c=Series.card(id);
  if(have && (!c || have.episodes.length>=c.count)) return Promise.resolve(have);
  return fetch(apiUrl("/watch/api/series/"+encodeURIComponent(id))).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.series){ index(d.series); return d.series; } return have||null; }).catch(function(){ return have||null; });
};

/* ---------- progress (local only) ---------- */
Series.last = function(){ return ls("jr_series_last",{}); };
Series.save = function(s, i, tt, d){
  var e=s.episodes[i]; if(!e) return; var now=Date.now(), done=d>0 && tt>=d-8;
  var prog=ls("jr_series_prog",{}); var pk=Series.pkey(e); prog[pk]={t:done?0:Math.floor(tt),d:Math.floor(d||e.d||0),done:done||(prog[pk]&&prog[pk].done)||false,at:now};
  var ks=Object.keys(prog); if(ks.length>400){ ks.sort(function(a,b){ return prog[a].at-prog[b].at; }).slice(0,ks.length-400).forEach(function(k){ delete prog[k]; }); }
  lsPut("jr_series_prog",prog);
  var last=Series.last(); var ni=done?i+1:i;
  if(ni>=s.episodes.length) delete last[s.id]; else last[s.id]={i:ni,v:s.episodes[ni].v,t:done?0:Math.floor(tt),d:done?(s.episodes[ni].d||0):Math.floor(d||0),at:now};
  lsPut("jr_series_last",last);
};
Series.resumeT = function(v){ var p=ls("jr_series_prog",{})[v]; return p&&!p.done?p.t:0; };   /* v = progress key (Series.pkey) */

/* ---------- Series screen ---------- */
Series.enter = function(){ document.body.classList.add("srtab"); Series.render(); Series.load().then(function(){ Series.render(); }); };
Series.leave = function(){ document.body.classList.remove("srtab"); clearInterval(Series.heroT); };
function skeleton(box){ var h=el("div","sr-hero sk"); box.appendChild(h); for(var r=0;r<3;r++){ var row=el("div","sr-row"); row.appendChild(el("div","sr-rt sk sk-t")); var sc=el("div","sr-scroll"); for(var k=0;k<4;k++){ var c=el("div","sr-card"); c.appendChild(el("div","sr-th sk")); c.appendChild(el("div","sk sk-l")); sc.appendChild(c); } row.appendChild(sc); box.appendChild(row); } }
Series.render = function(){
  var box=document.getElementById("seriesBody"); if(!box) return; var st=box.scrollTop; box.innerHTML="";
  var top=el("div","sr-top"); var lg=el("div","sr-logo"); var li=el("img",""); li.src="icons/icon-192.png"; li.alt=""; lg.appendChild(li); lg.appendChild(el("span","",t("srHome"))); top.appendChild(lg); box.appendChild(top); try{ box.appendChild(Series.encourage()); }catch(e){}
  if(!Series.cat){ skeleton(box); return; }
  try{ var dev=Series.dailyCard(); if(dev) box.appendChild(dev); }catch(e){}
  var cat=Series.cat;
  /* hero */
  var heroIds=(cat.hero||[]).filter(function(id){ return Series.card(id); }); if(!heroIds.length && cat.series.length) heroIds=[cat.series[0].id];
  if(heroIds.length){ var hero=el("div","sr-hero"); box.appendChild(hero); var dots=el("div","sr-dots");
    var show=function(k){ Series.heroI=(k+heroIds.length)%heroIds.length; var c=Series.card(heroIds[Series.heroI]); hero.innerHTML=""; var ep=(Series.full[c.id]||{}).episodes; var v=ep&&ep[0]?ep[0].v:null;
      var im=img(v?thumb(v,"maxresdefault"):c.poster,"sr-hero-img",c.title,{alts:(ep&&ep[1]?[ep[1].v]:[])}); hero.appendChild(im); hero.appendChild(el("div","sr-hero-fade"));
      var tx=el("div","sr-hero-tx"); tx.appendChild(el("div","sr-kicker",rowTitle(c.row))); tx.appendChild(el("h2","",c.title));
      var meta=el("div","sr-meta"); meta.appendChild(el("span","sr-age",ageLabel(c.ages))); meta.appendChild(el("span","",c.count+" "+t("srEpisodes"))); meta.appendChild(el("span","sr-ch",c.channel)); tx.appendChild(meta);
      var bt=el("div","sr-btns"); var lst=Series.last()[c.id]; var p=el("button","sr-btn gold","▶ "+(lst?t("srResume")+" E"+(lst.i+1):t("srPlay"))); p.addEventListener("click",function(){ Series.play(c.id, lst?lst.i:0); });
      var d=el("button","sr-btn ghost","ⓘ "+t("srDetails")); d.addEventListener("click",function(){ Series.openDetail(c.id); }); bt.appendChild(p); bt.appendChild(d); tx.appendChild(bt); hero.appendChild(tx);
      dots.innerHTML=""; heroIds.forEach(function(_,j){ dots.appendChild(el("i",j===Series.heroI?"on":"")); }); hero.appendChild(dots); };
    show(Series.heroI); clearInterval(Series.heroT); if(heroIds.length>1) Series.heroT=setInterval(function(){ if(document.body.classList.contains("srtab") && !Series.player) show(Series.heroI+1); },7000);
    var sx=0; hero.addEventListener("touchstart",function(e){ sx=e.touches[0].clientX; },{passive:true}); hero.addEventListener("touchend",function(e){ var dx=e.changedTouches[0].clientX-sx; if(Math.abs(dx)>50) show(Series.heroI+(dx<0?1:-1)); },{passive:true}); }
  /* Continue Watching (local) */
  var last=Series.last(), ids=Object.keys(last).filter(function(id){ return Series.card(id); }).sort(function(a,b){ return last[b].at-last[a].at; }).slice(0,12);
  if(ids.length) box.appendChild(Series.row(t("srCont"), ids, true));
  cat.rows.forEach(function(r){ var ids2=r.ids.filter(function(id){ return Series.card(id); }); if(ids2.length) box.appendChild(Series.row(r.title, ids2, false)); });
  box.appendChild(el("div","sr-foot","Videos play from their official YouTube channels."));
  box.scrollTop=st;
};
Series.row = function(title, ids, cont){
  var row=el("section","sr-row"+(cont?" cont":"")); row.appendChild(el("h3","sr-rt",title)); var sc=el("div","sr-scroll"); var last=Series.last();
  ids.forEach(function(id){ var c=Series.card(id); var b=el("button","sr-card"); b.setAttribute("aria-label",c.title);
    var th=el("div","sr-th"); var L=last[id]; var vv=cont&&L?L.v:null; th.appendChild(img(vv?thumb(vv,"mqdefault"):c.poster.replace("hqdefault","mqdefault"),"",""));
    th.appendChild(el("span","sr-badge",ageLabel(c.ages))); if(c.vertical) th.appendChild(el("span","sr-badge v","▮ Shorts"));
    if(cont&&L){ var pr=el("div","sr-prog"); var f=el("i",""); f.style.width=(L.d?Math.min(100,Math.round(L.t/L.d*100)):4)+"%"; pr.appendChild(f); th.appendChild(pr); th.appendChild(el("span","sr-play","▶")); }
    b.appendChild(th); b.appendChild(el("div","sr-ct",c.title));
    b.appendChild(el("div","sr-cm", cont&&L ? "E"+(L.i+1)+" "+t("srOf")+" "+c.count+(L.d&&L.t?" · "+fmt(L.d-L.t)+" "+t("srLeft"):"") : c.count+" "+t("srEpisodes")));
    b.addEventListener("click",function(){ if(cont&&L) Series.play(id, L.i); else Series.openDetail(id); });
    sc.appendChild(b); });
  row.appendChild(sc);
  if(ids.length && Series.card(ids[0]) && (!cont && /^Sermon Clips/.test(title))){ var rh=el("div","sr-rh"); rh.appendChild(row.querySelector(".sr-rt")); rh.appendChild(Series.addChurchBtn()); row.insertBefore(rh, sc); }
  return row;
};

/* ---------- detail page ---------- */
Series.openDetail = function(id){
  var c=Series.card(id); if(!c) return; var ov=document.getElementById("srDetail"); if(ov) ov.remove();
  ov=el("div","sr-detail"); ov.id="srDetail"; document.body.appendChild(ov);
  var bk=el("button","sr-x","‹"); bk.setAttribute("aria-label","Back"); bk.addEventListener("click",function(){ ov.classList.remove("on"); setTimeout(function(){ ov.remove(); },220); }); ov.appendChild(bk);
  var sc=el("div","sr-dsc"); ov.appendChild(sc);
  var hd=el("div","sr-dhero"); hd.appendChild(img(c.poster.replace("hqdefault","maxresdefault"),"","")); hd.appendChild(el("div","sr-hero-fade")); sc.appendChild(hd);
  var body=el("div","sr-dbody"); sc.appendChild(body);
  body.appendChild(el("div","sr-kicker",rowTitle(c.row))); body.appendChild(el("h2","",c.title));
  var meta=el("div","sr-meta"); meta.appendChild(el("span","sr-age",ageLabel(c.ages))); meta.appendChild(el("span","",c.count+" "+t("srEpisodes"))); if(c.vertical) meta.appendChild(el("span","","Vertical")); body.appendChild(meta);
  var lst=Series.last()[id]; var pb=el("button","sr-btn gold wide","▶ "+(lst?t("srResume")+" "+t("srEpisode")+" "+(lst.i+1):t("srPlay")+" "+t("srEpisode")+" 1")); pb.addEventListener("click",function(){ Series.play(id, lst?lst.i:0); }); body.appendChild(pb);
  if(c.desc){ var ds=el("p","sr-desc clamp",c.desc); body.appendChild(ds); if(c.desc.length>140){ var mo=el("button","sr-more",t("srMore")); mo.addEventListener("click",function(){ var cl=ds.classList.toggle("clamp"); mo.textContent=cl?t("srMore"):t("srLess"); }); body.appendChild(mo); } }
  body.appendChild(el("div","sr-from",t("srFrom")+" "+c.channel+" on YouTube"+(c.curator?" (playlist by "+c.curator+")":"")));
  body.appendChild(el("h3","sr-rt",t("srEpisodes").replace(/^./,function(x){ return x.toUpperCase(); })));
  var list=el("div","sr-eps"); body.appendChild(list);
  for(var k=0;k<Math.min(6,c.count||6);k++){ var sk=el("div","sr-ep"); sk.appendChild(el("div","sr-eth sk")); sk.appendChild(el("div","sk sk-l")); list.appendChild(sk); }
  requestAnimationFrame(function(){ ov.classList.add("on"); });
  Series.get(id).then(function(s){ list.innerHTML=""; if(!s){ list.appendChild(el("p","sr-desc",t("srErr"))); return; } var prog=ls("jr_series_prog",{});
    s.episodes.forEach(function(e,i){ var r=el("button","sr-ep"); var th=el("div","sr-eth"); th.appendChild(img(thumb(e.v,"mqdefault"),"","")); var p=prog[Series.pkey(e)];
      if(p&&(p.t||p.done)){ var pr=el("div","sr-prog"); var f=el("i",""); f.style.width=(p.done?100:p.d?Math.round(p.t/p.d*100):5)+"%"; pr.appendChild(f); th.appendChild(pr); }
      if(e.d) th.appendChild(el("span","sr-dur",fmt(e.d))); r.appendChild(th);
      var tx=el("div","sr-etx"); tx.appendChild(el("div","sr-en",(i+1)+". "+Series.cleanTitle(e.t,s,i))); r.appendChild(tx); var vr=Series.verseOf(e); if(vr) tx.appendChild(Series.versePill(vr,true));
      r.addEventListener("click",function(){ Series.play(id,i); }); list.appendChild(r); }); });
};

/* ---------- church / creator promo card (clip-series parts) ----------
 * Lives in the episode info block BELOW the video stage (never over the YouTube player, its logo or ads).
 * Links open the church's own YouTube video / channel / website outside the app. */
Series.promoCard = function(s, e){
  if(!s || s.source!=="clip-series") return null;
  var vid=(e&&e.v)||(s.clip&&s.clip.videoId); if(!vid) return null; var chN=(e&&e.ch)||s.channel, chI=(e&&e.chId)||s.channelId;   /* Dec 17g: Theme Series credit each part's own church */
  var c=el("div","srp-promo");
  var nm=el("div","srp-promo-ch"); nm.appendChild(el("span","srp-promo-ic","⛪")); nm.appendChild(el("b","",chN||"")); c.appendChild(nm);
  var bt=el("div","srp-promo-btns");
  function link(cls, text, href){ if(!href || !/^https:\/\//.test(href)) return; var a=el("a","srp-promo-b "+cls,text); a.href=href; a.target="_blank"; a.rel="noopener noreferrer"; a.addEventListener("click",function(ev){ ev.stopPropagation(); }); bt.appendChild(a); }
  link("gold", "▶ "+t("srFullSermon"), "https://www.youtube.com/watch?v="+encodeURIComponent(vid));
  if(chI && /^UC[\w-]{22}$/.test(chI)) link("", t("srSubscribe"), "https://www.youtube.com/channel/"+chI);
  if(!(e&&e.ch) || e.ch===s.channel) link("", t("srVisitChurch"), s.website);
  c.appendChild(bt);
  ["touchstart","touchend","click"].forEach(function(n){ c.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); });
  return c;
};

/* ---------- full-screen series player ---------- */
/* Vertical swipe through the episodes in order (scroll-snap, like Reels). The active slide hosts the YouTube embed; a touch layer
 * above it keeps swipes working, and our own play/pause + scrub bar drive the player through the YouTube IFrame postMessage API. */
Series.play = function(id, i, from){
  return Series.get(id).then(function(s){ if(!s||!s.episodes.length){ toast(t("srErr")); return; } Series.openPlayer(s, Math.max(0,Math.min(i|0,s.episodes.length-1)), from); });
};
Series.openPlayer = function(s, start, from){
  Series.closePlayer(true, true);   /* TA-24: replacing a player keeps its history entry (no async history.back race) */
  if(window.Watch && from==="feed"){ Series.feedActive=Watch.active; Watch.leave(); }
  var P=Series.player={ s:s, i:-1, from:from||"series", cur:0, dur:0, playing:false, fr:null, saveAt:0, cd:null };
  var ov=el("div","srp"+(s.vertical?" vert":"")); ov.id="srPlayer"; document.body.appendChild(ov); P.ov=ov;
  var x=el("button","srp-x","✕"); x.setAttribute("aria-label","Close"); x.addEventListener("click",function(){ Series.closePlayer(); }); ov.appendChild(x);
  if(window.JRFull) JRFull.seriesButton(ov, s);   /* full screen for Series mode (fullscreen.js) */
  var hd=el("div","srp-hd"); P.hd=hd; ov.appendChild(hd);
  var feed=el("div","srp-feed"); P.feed=feed; ov.appendChild(feed);
  s.episodes.forEach(function(e,i){ var sl=el("div","srp-slide"); sl.setAttribute("data-i",i);
    var stage=el("div","srp-stage"); var po=el("div","srp-poster"); po.style.backgroundImage="url('"+(e.thumb||thumb(e.v))+"')"; if(e.thumb) posterBg(po, e.thumb); else posterBg(po, thumb(e.v,s.vertical?"hqdefault":"maxresdefault")); stage.appendChild(po); sl.appendChild(stage);
    var info=el("div","srp-info"); info.appendChild(el("div","srp-ep",t("srEpisode")+" "+(i+1)+" "+t("srOf")+" "+s.episodes.length)); info.appendChild(el("div","srp-t",Series.cleanTitle(e.t,s,i))); info.appendChild(el("div","srp-s",s.title)); var vr=Series.verseOf(e); if(vr){ var vw=el("div","sr-vwrap"); vw.appendChild(Series.versePill(vr)); info.appendChild(vw); } var pc=Series.promoCard(s,e); var who=Series.whoOf(s,null,e); if(pc) info.appendChild(pc);
      /* Dec 17e polish: one creator block only. When the promo card shows the church, the "More from" pill moves INTO that card instead of repeating the name below it. */
      var merged=false; if(pc && who && who.name){ var nm=pc.querySelector(".srp-promo-ch"); if(nm){ var mb=el("button","srp-promo-more","More ›"); mb.setAttribute("aria-label","More from "+who.name);
        mb.addEventListener("click",function(ev){ ev.stopPropagation(); openFromPlayer(function(){ Series.openWho(who); }); }); nm.appendChild(mb); nm.classList.add("has-more");
        nm.addEventListener("click",function(ev){ if(ev.target===mb) return; ev.stopPropagation(); openFromPlayer(function(){ Series.openWho(who); }); }); merged=true; } }
      if(!merged){ var wb=Series.whoBadge(who,"inplayer"); if(wb) info.appendChild(wb); } sl.appendChild(info);
    feed.appendChild(sl); });
  var touch=el("div","srp-touch"); P.touch=touch; /* tap = play/pause; lives above the iframe only inside the stage */
  /* Dec 17: thumb-friendly control strip under the player: -10s / Play-Pause / +10s, 40px scrub hitbox with a 6px gold track + knob, live drag preview */
  var bar=el("div","srp-bar"); var tr=el("div","srp-track"); tr.setAttribute("role","slider"); tr.setAttribute("aria-label","Seek"); var rail=el("div","srp-rail"); var fill=el("i",""); var knob=el("b","srp-knob"); rail.appendChild(fill); rail.appendChild(knob); tr.appendChild(rail); var tip=el("span","srp-tip"); tr.appendChild(tip);
  var ctl=el("div","srp-ctl"); var SV=function(p){ return "<svg viewBox='0 0 24 24' width='24' height='24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>"+p+"</svg>"; };
  var bk=el("button","srp-tb srp-bk"); bk.innerHTML=SV("<path d='M3.5 12a8.5 8.5 0 1 0 2.8-6.3'/><path d='M3 4v5h5'/>")+"<em>10</em>"; bk.setAttribute("aria-label","Back 10 seconds");
  var pp=el("button","srp-tb srp-pp"); pp.setAttribute("aria-label","Play");
  var fw=el("button","srp-tb srp-fw"); fw.innerHTML=SV("<path d='M20.5 12a8.5 8.5 0 1 1-2.8-6.3'/><path d='M21 4v5h-5'/>")+"<em>10</em>"; fw.setAttribute("aria-label","Forward 10 seconds");
  var tl=el("span","srp-time","0:00");
  ctl.appendChild(bk); ctl.appendChild(pp); ctl.appendChild(fw); ctl.appendChild(tl); bar.appendChild(tr); bar.appendChild(ctl);
  P.bar={el:bar,fill:fill,tl:tl,knob:knob,pp:pp,tip:tip,tr:tr}; ov.appendChild(bar);
  var segOff=function(){ var ep=P.s.episodes[P.i]; return Series.isClip(ep)?ep.start:0; };
  var seek=function(t){ if(!P.dur) return; t=Math.max(0,Math.min(Math.max(0,P.dur-0.5),t)); P.clipEnded=false; P.cur=t; Series.cmd("seekTo",[segOff()+t,true]); Series.bar(); };
  var hap=function(){};   /* v1.0.14: no haptics (owner heard buzz/noise feedback) */
  bar.addEventListener("pointerdown",function(e){ e.stopPropagation(); }); bar.addEventListener("click",function(e){ e.stopPropagation(); });
  bk.addEventListener("click",function(){ hap(); seek((P.cur||0)-10); });
  fw.addEventListener("click",function(){ hap(); seek((P.cur||0)+10); });
  pp.addEventListener("click",function(){ hap(); var play=Series.isHalted(P); P.pst=play?1:2; Series.cmd(play?"playVideo":"pauseVideo"); P.playing=play; P.ov.classList.toggle("paused",!play); Series.bar(); });
  var frac=function(e){ var r=rail.getBoundingClientRect(); return Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width))); };
  var prev=function(f){ fill.style.width=(f*100)+"%"; knob.style.left=(f*100)+"%"; tip.style.left=(f*100)+"%"; tip.textContent=fmt(f*P.dur); tl.textContent=fmt(f*P.dur)+" / "+fmt(P.dur); };
  var pf=null;
  tr.addEventListener("pointerdown",function(e){ if(!P.dur) return; e.preventDefault(); P.scrub=true; tr.classList.add("drag"); try{ tr.setPointerCapture(e.pointerId); }catch(x){} pf=frac(e); prev(pf); hap(); });
  tr.addEventListener("pointermove",function(e){ if(!P.scrub) return; pf=frac(e); prev(pf); });
  var done=function(ok){ if(!P.scrub) return; P.scrub=false; tr.classList.remove("drag"); if(ok&&pf!==null) seek(pf*P.dur); else Series.bar(); pf=null; };
  tr.addEventListener("pointerup",function(){ done(true); }); tr.addEventListener("pointercancel",function(){ done(false); });
  tr.addEventListener("touchmove",function(e){ if(P.scrub) e.preventDefault(); },{passive:false});
  P.obs=new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting&&en.intersectionRatio>=0.6) Series.activate(+en.target.getAttribute("data-i")); }); },{root:feed,threshold:[0.6]});
  Array.prototype.forEach.call(feed.children,function(c){ P.obs.observe(c); });
  requestAnimationFrame(function(){ ov.classList.add("on"); feed.scrollTop=start*feed.clientHeight; Series.activate(start); });
  if(!(history.state && history.state.srp)){ try{ history.pushState({srp:1},""); }catch(e){} } Series.srpHist=true;   /* TA-24: one entry per player, even when replacing */
};
Series.activate = function(i){
  var P=Series.player; if(!P||i===P.i) return; var s=P.s; Series.cancelCountdown();
  if(P.i>=0 && P.cur>3) Series.save(s,P.i,P.cur,P.dur);
  Series.leavePart(P);
  /* TA-19: soft teardown (mute + pause, fade out, blank + remove ~100 ms later) so Android never pops; the old slide keeps its poster */
  if(P.fr){ var oldStage=P.fr.parentNode; if(oldStage&&oldStage.classList) oldStage.classList.remove("jr-shown"); if(window.__jrSoftKill) window.__jrSoftKill(P.fr, 100); else P.fr.remove(); P.fr=null; }
  Array.prototype.forEach.call(P.feed.querySelectorAll(".srp-stage.jr-shown"),function(st){ if(!st.querySelector("iframe:not(.jr-dying)")) st.classList.remove("jr-shown"); });
  P.i=i; P.cur=0; P.dur=Series.clipLen(s.episodes[i])||0; P.playing=false; P.pst=null; P.ready=false; P.clipEnded=false;
  var sl=P.feed.children[i]; if(!sl) return; var stage=sl.querySelector(".srp-stage");
  var e=s.episodes[i], clip=Series.isClip(e), start=Series.resumeT(Series.pkey(e)), _lr=(function(){ try{ if(window.Watch&&Watch.learnPush) Watch.learnPush("series", {id: e.v}, {s: s.id, done: false}); }catch(x){} return 0; })(), muted=window.Watch?!Watch.sound:false;
  var fr=document.createElement("iframe"); fr.allow="autoplay; encrypted-media; picture-in-picture; fullscreen"; fr.setAttribute("allowfullscreen",""); fr.title=e.t;
  var prov=P.prov=(window.JRMulti && JRMulti.has(e.provider)) ? e.provider : "youtube";
  if(prov!=="youtube"){ fr.src=JRMulti.embed({provider:prov,vidId:e.v}, true, muted, start); fr.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
    if(prov==="vimeo") fr.addEventListener("load",function(){ JRMulti.vimeoListen(fr); });
    if(JRMulti.native(prov)){ P.dur=e.d||0; } }
  else fr.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(e.v)+"?playsinline=1&controls=1&rel=0&iv_load_policy=3&fs=0&disablekb=1&modestbranding=1&enablejsapi=1&autoplay=1&mute="+(muted?1:0)+(clip?"&start="+Math.floor(e.start+(start>5&&start<Series.clipLen(e)-5?start:0))+"&end="+Math.floor(e.end):(start>5?"&start="+Math.floor(start):""))+"&origin="+encodeURIComponent(location.origin);
  fr.addEventListener("load",function(){ if(prov==="youtube") try{ fr.contentWindow.postMessage(JSON.stringify({event:"listening",id:1,channel:"widget"}),"*"); }catch(x){} });
  stage.appendChild(fr); stage.appendChild(P.touch); P.fr=fr; stage.classList.remove("jr-shown");
  /* TA-19: iframe starts invisible (poster underneath), fades in on PLAYING; ~1400 ms fallback for embeds that report no state */
  fr.__jrBorn=Date.now(); clearTimeout(P.revealT); (function fb(){ P.revealT=setTimeout(function(){ if(Series.player!==P || P.fr!==fr || !fr.isConnected || fr.__jrDying || fr.classList.contains("jr-show")) return;
    if(prov==="youtube" && P.pst!==1) return;   /* YouTube: poster stays until PLAYING */
    fr.classList.add("jr-show"); stage.classList.add("jr-shown"); },1400); })();
  /* Dailymotion/Rumble use their own controls: our swipe/tap layer must not cover them (compliance + usability). Vertical swipes still work from the info area. */
  P.touch.style.pointerEvents=(window.JRMulti && JRMulti.native(prov))?"none":""; P.ov.classList.toggle("srp-native", !!(window.JRMulti && JRMulti.native(prov)));
  P.touch.onclick=function(){ Series.cmd(P.playing?"pauseVideo":"playVideo"); };
  P.partAt=Date.now(); P.partDone=false; P.seenParts=P.seenParts||{}; if(clip){ Series.sig(P.seenParts[i]?"replay":"view", e); P.seenParts[i]=1; }
  P.hd.textContent=s.title; Series.bar();
  var last=Series.last(); last[s.id]={i:i,v:e.v,t:Math.floor(start),d:e.d||0,at:Date.now()}; lsPut("jr_series_last",last);
};
Series.cmd = function(func,args){ var P=Series.player; if(!P||!P.fr||!P.fr.contentWindow) return; if(P.prov && P.prov!=="youtube"){ if(window.JRMulti) JRMulti.cmd(P.fr, P.prov, func, args); return; } try{ P.fr.contentWindow.postMessage(JSON.stringify({event:"command",func:func,args:args||[]}),"*"); }catch(e){} };
/* paused / ended / cued / unstarted = halted; buffering counts as playing so Pause always pauses */
Series.isHalted = function(P){ var st=P.pst; return (st===2||st===0||st===5||st===-1||(st==null&&!P.playing)); };
Series.bar = function(){ var P=Series.player; if(!P||!P.bar) return; var B=P.bar; var on=!Series.isHalted(P);
  if(B.pp && B.ppState!==on){ B.ppState=on; B.pp.innerHTML=on?"<svg viewBox='0 0 24 24' width='26' height='26' fill='currentColor'><rect x='6' y='5' width='4.2' height='14' rx='1.2'/><rect x='13.8' y='5' width='4.2' height='14' rx='1.2'/></svg>":"<svg viewBox='0 0 24 24' width='26' height='26' fill='currentColor'><path d='M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z'/></svg>"; B.pp.setAttribute("aria-label",on?"Pause":"Play"); }
  if(P.scrub) return; var pc=P.dur?Math.min(100,P.cur/P.dur*100):0; B.fill.style.width=pc+"%"; if(B.knob) B.knob.style.left=pc+"%"; B.tl.textContent=fmt(P.cur)+(P.dur?" / "+fmt(P.dur):""); };
/* Dec 17: warm daily encouragement at the top of the Series tab (Manila day) */
Series.encourage = function(){ var V=[["The joy of the LORD is your strength.","Nehemiah 8:10"],["I can do all things through Christ which strengtheneth me.","Philippians 4:13"],["His compassions fail not. They are new every morning.","Lamentations 3:22-23"],["Be strong and of a good courage… the LORD thy God is with thee.","Joshua 1:9"],["You are the light of the world.","Matthew 5:14"],["Weeping may endure for a night, but joy cometh in the morning.","Psalm 30:5"],["Casting all your worries on him, because he cares for you.","1 Peter 5:7"],["I have loved thee with an everlasting love.","Jeremiah 31:3"]];
  var now=new Date(Date.now()+8*3600000), day=Math.floor(now.getTime()/86400000), h=now.getUTCHours(), v=V[day%V.length];
  var box=el("div","jr-enc"); box.appendChild(el("div","jr-enc-g","☀️ "+(h<12?"Good morning":h<18?"Good afternoon":"Good evening")+", beloved"));
  var q=el("div","jr-enc-v"); q.appendChild(el("span","","“"+v[0]+"”")); q.appendChild(el("b",""," "+v[1])); box.appendChild(q); return box; };
window.addEventListener("message",function(ev){
  var P=Series.player; if(!P||!P.fr||ev.source!==P.fr.contentWindow) return;
  var d=ev.data; if(typeof d==="string"){ try{ d=JSON.parse(d); }catch(x){ return; } } if(!d) return;
  if(d.event==="onReady"){ P.ready=true; if(window.Watch&&Watch.sound) Series.cmd("unMute"); Series.cmd("playVideo"); return; }
  if(d.event==="onError"){ Series.next(true); return; }   /* unplayable episode: skip ahead */
  var inf=d.info; if(!inf||typeof inf!=="object") return;
  var ce=P.s.episodes[P.i], isClip=Series.isClip(ce);
  if(typeof inf.currentTime==="number"){ P.cur=isClip?Math.max(0,Math.min(Series.clipLen(ce),inf.currentTime-ce.start)):inf.currentTime; if(Date.now()-P.saveAt>4000){ P.saveAt=Date.now(); Series.save(P.s,P.i,P.cur,P.dur); } }
  if(isClip) P.dur=Series.clipLen(ce); else if(typeof inf.duration==="number"&&inf.duration>0) P.dur=inf.duration;
  /* clip part reached its end: stop here (never run on into the next part of the long sermon) and advance straight to the next part (no countdown) */
  if(isClip && !P.clipEnded && typeof inf.currentTime==="number" && inf.currentTime>=ce.end-0.3 && inf.currentTime<ce.end+30){ P.clipEnded=true; Series.cmd("pauseVideo"); P.partDone=true; Series.sig("complete", ce, 1);
    Series.save(P.s,P.i,P.dur,P.dur); try{ if(window.Watch&&Watch.learnPush) Watch.learnPush("series", {id: ce.v}, {s: P.s.id, done: true}); }catch(x){} Series.countdown(); Series.bar(); return; }
  if(typeof inf.playerState==="number"){ if(inf.playerState===1 && P.fr && !P.fr.__jrDying){ P.fr.classList.add("jr-show"); var stg=P.fr.parentNode; if(stg&&stg.classList) stg.classList.add("jr-shown"); } P.pst=inf.playerState; P.playing=inf.playerState===1; P.ov.classList.toggle("paused",inf.playerState===2); Series.bar();
    if(inf.playerState===0 && isClip && P.clipEnded){ Series.bar(); return; }
    if(inf.playerState===0){ if(isClip) P.clipEnded=true; Series.save(P.s,P.i,P.dur||P.cur,P.dur||P.cur); try{ var ep=P.s.episodes[P.i]; if(window.Watch&&Watch.learnPush&&ep) Watch.learnPush("series", {id: ep.v || ep.id || "ep"}, {s: P.s.id, done: true}); }catch(e){} Series.countdown(); } }
  Series.bar();
});
/* 1.0.13: no countdown overlay (owner request). When an episode or clip-series part ends, go straight to the next one;
   on the last part/episode, stop cleanly. Kept the name so existing callers (ENDED, clip part end) need no change. */
Series.countdown = function(){
  var P=Series.player; if(!P) return; Series.cancelCountdown();
  if(P.i+1 < P.s.episodes.length) Series.next();
};
Series.cancelCountdown = function(){ var P=Series.player; if(!P||!P.cd) return; clearInterval(P.cd.tick); P.cd.box.remove(); P.cd=null; };
Series.next = function(){ var P=Series.player; if(!P) return; Series.cancelCountdown(); var n=P.i+1; if(n>=P.s.episodes.length) return; /* TA-24: snappy auto-advance. Start the next part right away (no 450 ms wait for the smooth scroll); the feed still glides to it. */
  Series.activate(n); try{ P.feed.scrollTo({top:n*P.feed.clientHeight,behavior:"smooth"}); }catch(e){ P.feed.scrollTop=n*P.feed.clientHeight; } };
Series.closePlayer = function(silent, fromPop){
  if(window.JRFull&&JRFull.on) JRFull.exit(true);
  var P=Series.player;
  /* TA-24: defensive cleanup. Even if saving/teardown throws halfway, the overlay, observers and player state are always cleared,
     and any stray #srPlayer left in the DOM is removed so nothing invisible can sit over Reels and eat swipes. */
  try{
    if(P){ if(P.i>=0&&P.cur>3) Series.save(P.s,P.i,P.cur,P.dur); Series.leavePart(P); Series.cancelCountdown(); if(P.obs) P.obs.disconnect();
      if(P.fr){ if(window.__jrSoftKill) window.__jrSoftKill(P.fr,100); else { try{ P.fr.src="about:blank"; }catch(x){} P.fr.remove(); } }
      Array.prototype.forEach.call(P.ov.querySelectorAll("iframe"),function(f){ if(window.__jrSoftKill) window.__jrSoftKill(f,100); else { try{ f.src="about:blank"; }catch(x){} f.remove(); } }); }
  }catch(err){ try{ console.warn("closePlayer", err); }catch(x){} }
  Series.player=null;
  var ovs=[]; if(P&&P.ov) ovs.push(P.ov); Array.prototype.forEach.call(document.querySelectorAll("#srPlayer, .srp"),function(n){ if(ovs.indexOf(n)<0) ovs.push(n); });
  ovs.forEach(function(ov){ try{ ov.classList.remove("on"); ov.style.pointerEvents="none"; }catch(x){} setTimeout(function(){ try{ ov.remove(); }catch(x){} },200); });
  /* TA-24: closing with X / Related (not with Back) left the player's {srp:1} history entry behind. The next Back then only
     popped that stale entry and did nothing visible (Series detail stayed open), which looked like a frozen screen.
     Drop the entry now by going back once; the popstate handlers ignore that one pop. */
  if(!fromPop && Series.srpHist && history.state && history.state.srp){ Series.srpHist=false; Series.ignorePop=(Series.ignorePop||0)+1;
    try{ history.back(); }catch(x){ Series.ignorePop--; } }
  if(!P) return;
  if(!silent){ if(P.from==="feed"&&window.Watch){ var a=Series.feedActive; Watch.active=-1; try{ Watch.setActive(a); }catch(e){} } if(document.body.classList.contains("srtab")) Series.render(); var d=document.getElementById("srDetail"); if(d) Series.openDetail(P.s.id); }
};
window.addEventListener("popstate",function(){ if(Series.ignorePop){ Series.ignorePop--; return; } Series.srpHist=false;
  if(window.JRFull&&JRFull.on) return; if(Series.player) Series.closePlayer(false, true); });
/* TA-24: returning to Reels must ALWAYS be swipeable. Clears Series player / detail / sheet overlays that could cover #wfeed,
 * leftover fullscreen state, and inline scroll locks; restores #wfeed overflow / touch-action / scroll-snap; and brings back the
 * full Reels feed if a "Related Reels" list replaced it and the user has since left Reels. */
Series.releaseReels = function(restoreFeed){
  try{
    if(Series.player || document.querySelector("#srPlayer, .srp")) Series.closePlayer(true, true);
    ["srDetail","srSheet","srSheetBg","trSheet"].forEach(function(id){ var n=document.getElementById(id); if(n) n.remove(); });
    if(Series.pv && Series.stopPreview) Series.stopPreview();
    Array.prototype.forEach.call(document.querySelectorAll("iframe.pv-fr, iframe.pv-lift"),function(f){ if(window.__jrSoftKill) window.__jrSoftKill(f,100); else f.remove(); });
    if(window.JRFull && JRFull.on && JRFull.el && JRFull.el.id!=="v-watch" && !document.getElementById("v-watch").contains(JRFull.el)) JRFull.exit(true);
    document.body.classList.remove("srtab");
    [document.documentElement, document.body, document.getElementById("v-watch")].forEach(function(n){ if(!n) return; ["overflow","overflowY","touchAction","pointerEvents"].forEach(function(k){ if(n.style[k]) n.style[k]=""; }); });
    var f=document.getElementById("wfeed");
    if(f){ ["overflow","overflowY","touchAction","pointerEvents","scrollSnapType"].forEach(function(k){ if(f.style[k]) f.style[k]=""; }); }
    if(restoreFeed && Series.relFeed && window.Watch && !(Watch.S && Watch.S.active)){
      Series.relFeed=false;
      Watch.leave(); if(Watch.obs) Watch.obs.disconnect(); if(f) f.innerHTML=""; Watch.active=-1; Watch.render();
    }
    if(!restoreFeed) Series.relFeed=false;
  }catch(err){ try{ console.warn("releaseReels", err); }catch(x){} }
};
document.addEventListener("visibilitychange",function(){ if(document.hidden&&Series.player){ if(window.JRPip && JRPip.on) return; /* PiP window is visible */ Series.cmd("pauseVideo"); } });

/* ---------- Reels feed: "Episode N of M ▶" pill on clips that are part of a series ---------- */
Series.decorateSlide = function(sl, v){
  if(!sl||!v||v.provider!=="youtube"||sl.querySelector(".srpill")) return; var m=Series.epIndex[v.vidId]; if(!m) return; var s=Series.full[m.id]; if(!s) return;
  var b=el("button","srpill"); b.appendChild(el("span","cpn","E"+(m.i+1)+"/"+s.episodes.length)); b.appendChild(el("b","","Watch Full Series ›")); b.setAttribute("aria-label",s.title+": "+t("srEpisode")+" "+(m.i+1));
  b.addEventListener("click",function(e){ e.stopPropagation(); Series.openPlayer(s, m.i, "feed"); }); sl.classList.add("has-series"); sl.appendChild(b);
  /* optional: swipe left on a series clip opens the same series mode */
  var sx=0, sy=0; sl.addEventListener("touchstart",function(e){ sx=e.touches[0].clientX; sy=e.touches[0].clientY; },{passive:true});
  sl.addEventListener("touchend",function(e){ var dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy; if(dx<-70&&Math.abs(dy)<40) Series.openPlayer(s, m.i, "feed"); },{passive:true});
};
Series.decorateFeed = function(){ if(!window.Watch||!Watch.items) return; Watch.items.forEach(function(it){ if(it.type==="video"&&it.node) Series.decorateSlide(it.node,it.v); }); };
if(window.Watch && Watch.videoSlide){ var orig=Watch.videoSlide; Watch.videoSlide=function(s,v){ var r=orig.apply(this,arguments); try{ Series.decorateSlide(s,v); }catch(e){} return r; }; }
/* ================= Dec 17: Add my church, verse tags, daily devotional, speaker/church badge ================= */
Series.verseOf = function(e){ var v=e && (e.verse||e.bible_verse||e.vref); return v ? String(v).trim() : ""; };
Series.norm = function(x){ return String(x||"").toLowerCase().replace(/^@/,"").replace(/[^a-z0-9]/g,""); };
Series.verseParts = function(ref){ var m=/^\s*((?:[1-3]\s*)?[A-Za-z]+(?:\s+[A-Za-z]+)?)\s+(\d+)/.exec(String(ref||"")); return m?{book:m[1].trim(),ch:+m[2]}:null; };
Series.sheet = function(title){
  Series.closeSheet();
  var bg=el("div","sr-sheetbg"); bg.id="srSheetBg"; bg.addEventListener("click",function(){ Series.closeSheet(); });
  var sh=el("div","sr-sheet"); sh.id="srSheet"; sh.setAttribute("role","dialog"); sh.setAttribute("aria-label",title);
  var hd=el("div","sr-sheet-hd"); hd.appendChild(el("b","",title)); var x=el("button","sr-sheet-x","✕"); x.setAttribute("aria-label","Close"); x.addEventListener("click",function(){ Series.closeSheet(); }); hd.appendChild(x); sh.appendChild(hd);
  var bd=el("div","sr-sheet-bd"); sh.appendChild(bd);
  ["touchstart","touchend","click"].forEach(function(n){ sh.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); });
  document.body.appendChild(bg); document.body.appendChild(sh);
  requestAnimationFrame(function(){ bg.classList.add("on"); sh.classList.add("on"); });
  return bd;
};
Series.closeSheet = function(){ ["srSheet","srSheetBg"].forEach(function(id){ var n=document.getElementById(id); if(n){ n.classList.remove("on"); setTimeout(function(){ n.remove(); },200); } }); };
Series.sheetOpen = function(){ return !!document.getElementById("srSheet"); };
/* pause series playback while a sheet is open */
function openFromPlayer(fn){ var P=Series.player; if(P) Series.cmd("pauseVideo"); fn(); }
function goPlay(sid, i){ Series.closeSheet(); if(Series.player) Series.closePlayer(true); Series.play(sid, i, "series"); }
function itemRow(o){
  var r=el("button","sr-si"); var th=el("div","sr-si-th"); th.appendChild(img(thumb(o.v,"mqdefault"),"","")); r.appendChild(th);
  var tx=el("div","sr-si-tx"); tx.appendChild(el("div","sr-si-t",o.title)); tx.appendChild(el("div","sr-si-s",o.sub)); r.appendChild(tx);
  if(o.verse){ var vp=el("span","sr-verse sm","📖 "+o.verse); tx.appendChild(vp); }
  r.appendChild(el("span","sr-si-p","▶"));
  r.addEventListener("click",o.onClick); return r;
}
function allSeries(){ var out=[], seen={}; var cat=(Series.cat&&Series.cat.series)||[];
  Object.keys(Series.full).forEach(function(id){ seen[id]=1; out.push(Series.full[id]); });
  cat.forEach(function(c){ if(!seen[c.id]){ seen[c.id]=1; out.push(c); } });
  (Series.clips||[]).forEach(function(s){ if(!seen[s.id]){ seen[s.id]=1; out.push(s); } });
  return out; }

/* ---------- 1. Add my church ---------- */
Series.addChurchBtn = function(){ var b=el("button","sr-addch","+ Add my church"); b.addEventListener("click",function(){ Series.openAddChurch(); }); return b; };
Series.openAddChurch = function(){
  var bd=Series.sheet("Add my church");
  bd.appendChild(el("p","sr-sheet-p","Paste your church's YouTube channel link (or a Sunday sermon link). We'll check its Sunday sermons for the clip engine."));
  function field(ph, type){ var i=el("input","sr-in"); i.type=type||"text"; i.placeholder=ph; i.autocomplete="off"; i.autocapitalize="off"; i.spellcheck=false; bd.appendChild(i); return i; }
  var u=field("youtube.com/@yourchurch"); u.setAttribute("aria-label","Church YouTube link");
  var n=field("Church name (optional)"); var w=field("Church website (optional)","url");
  var hp=field(""); hp.className="sr-hp"; hp.tabIndex=-1; hp.setAttribute("aria-hidden","true");
  var msg=el("div","sr-msg"); 
  var go=el("button","sr-btn gold wide","Submit");
  go.addEventListener("click",function(){
    var url=u.value.trim(); if(!url){ msg.textContent="Please paste your church's YouTube link."; msg.className="sr-msg err"; return; }
    go.disabled=true; go.textContent="Sending…"; msg.textContent="";
    fetch(apiUrl("/watch/api/church-submit"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:url,name:n.value.trim(),website:w.value.trim(),hp:hp.value})})
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return {ok:r.ok,j:j}; }); })
      .then(function(x){ if(x.ok&&x.j.ok){ msg.textContent=x.j.message||"Submitted! We'll check your church's Sunday sermons for the clip engine."; msg.className="sr-msg ok"; go.textContent="✓ Submitted"; u.disabled=n.disabled=w.disabled=true; }
        else { msg.textContent=(x.j&&x.j.message)||"Couldn't submit right now. Please try again."; msg.className="sr-msg err"; go.disabled=false; go.textContent="Submit"; } })
      .catch(function(){ msg.textContent="Couldn't submit. Check your connection."; msg.className="sr-msg err"; go.disabled=false; go.textContent="Submit"; });
  });
  bd.appendChild(go); bd.appendChild(msg);
  setTimeout(function(){ try{ u.focus(); }catch(e){} },250);
};

/* ---------- 2. Verse tags ---------- */
Series.versePill = function(ref, small){
  var b=el("span","sr-verse"+(small?" sm":"")); b.setAttribute("role","button"); b.tabIndex=0; b.appendChild(el("span","","📖 ")); b.appendChild(el("span","",ref));
  b.setAttribute("aria-label","More clips on "+ref);
  function open(ev){ ev.stopPropagation(); ev.preventDefault(); openFromPlayer(function(){ Series.openVerse(ref); }); }
  b.addEventListener("click",open); b.addEventListener("keydown",function(ev){ if(ev.key==="Enter"||ev.key===" ") open(ev); });
  return b;
};
Series.openVerse = function(ref){
  var vp=Series.verseParts(ref); var bd=Series.sheet("📖 "+ref);
  if(window.Bible && Bible.parse && Bible.parse(ref)){ var rb=el("button","sr-btn ghost sr-readb","📖 Read "+ref+" in the Bible"); rb.addEventListener("click",function(){ Series.closeSheet(); Bible.open(ref); }); bd.appendChild(rb); }
  var list=el("div","sr-sil"); bd.appendChild(list); list.appendChild(el("div","sr-sheet-p","Finding clips…"));
  var ids=allSeries().map(function(s){ return s.id; });
  Promise.all(ids.map(function(id){ return Series.get(id).catch(function(){ return null; }); })).then(function(all){
    var exact=[], book=[];
    all.forEach(function(s){ if(!s||!s.episodes) return; s.episodes.forEach(function(e,i){ var v=Series.verseOf(e); if(!v) return; var p=Series.verseParts(v);
      var o={s:s,e:e,i:i,v:v};
      if(Series.norm(v)===Series.norm(ref)) exact.push(o); else if(vp&&p&&Series.norm(p.book)===Series.norm(vp.book)) book.push(o); }); });
    book.sort(function(a,b){ var pa=Series.verseParts(a.v), pb=Series.verseParts(b.v); return (Math.abs(pa.ch-vp.ch)-Math.abs(pb.ch-vp.ch)); });
    list.innerHTML="";
    function add(o){ list.appendChild(itemRow({ v:o.e.v, title:Series.cleanTitle(o.e.t,o.s,o.i), sub:(o.s.source==="clip-series"?"Part "+(o.i+1)+" · ":"")+(o.s.channel||o.s.title), verse:o.v, onClick:function(){ goPlay(o.s.id,o.i); } })); }
    if(exact.length){ list.appendChild(el("div","sr-sheet-h","Clips on "+ref)); exact.forEach(add); }
    if(book.length){ list.appendChild(el("div","sr-sheet-h","More from "+(vp?vp.book:"this book"))); book.slice(0,30).forEach(add); }
    if(!exact.length&&!book.length) list.appendChild(el("p","sr-sheet-p","No other clips on this passage yet."));
  });
};

/* ---------- 3. Daily 60-second devotional ---------- */
Series.manilaDay = function(){ return new Date(Date.now()+8*3600000).toISOString().slice(0,10); };
Series.dailyPick = function(){
  var pool=[];
  allSeries().forEach(function(s){ if(s.source!=="clip-series"||!s.episodes||s.audience==="kids"||s.hidden) return;
    s.episodes.forEach(function(e,i){ if(!Series.isClip(e)) return; var d=e.end-e.start; if(d<25||d>100) return; var sc=(typeof e.q==="number"?e.q:7)+(e.best?1.5:0); pool.push({s:s,e:e,i:i,sc:sc}); }); });
  if(!pool.length) return null;
  pool.sort(function(a,b){ return (b.sc-a.sc) || (Series.cid(a.e)<Series.cid(b.e)?-1:1); });
  var top=pool.slice(0, Math.max(5, Math.min(21, Math.ceil(pool.length*0.5))));
  var day=Series.manilaDay(), h=2166136261; for(var k=0;k<day.length;k++){ h^=day.charCodeAt(k); h=Math.imul(h,16777619)>>>0; }
  var pick=top[h%top.length]; pick.day=day; return pick;
};
Series.devLink = function(p){ return "https://jr.vumda.workers.dev/app/?series="+encodeURIComponent(p.s.id)+"&part="+(p.i+1); };
Series.dailyCard = function(){
  var p=Series.dailyPick(); if(!p) return null;
  var c=el("section","sr-dev");
  var th=el("button","sr-dev-th"); th.setAttribute("aria-label","Play today's devotional"); th.appendChild(img(thumb(p.e.v,"hqdefault"),"","")); th.appendChild(el("span","sr-play","▶")); th.appendChild(el("span","sr-dur",fmt(p.e.end-p.e.start)));
  th.addEventListener("click",function(){ Series.play(p.s.id,p.i,"series"); }); c.appendChild(th);
  var tx=el("div","sr-dev-tx"); tx.appendChild(el("div","sr-kicker","Today's 60-Second Devotional"));
  tx.appendChild(el("div","sr-dev-t",Series.cleanTitle(p.e.t,p.s,p.i)));
  var m=el("div","sr-dev-m"); m.appendChild(el("span","sr-dev-ch",p.s.channel||"")); var vr=Series.verseOf(p.e); if(vr){ var vw0=el("span","sr-vwrap"); vw0.appendChild(Series.versePill(vr,true)); m.appendChild(vw0); } tx.appendChild(m);
  var bt=el("div","sr-dev-btns"); var pb=el("button","sr-btn gold sm","▶ Play"); pb.addEventListener("click",function(){ Series.play(p.s.id,p.i,"series"); });
  var sb=el("button","sr-btn ghost sm","↗ Share"); sb.addEventListener("click",function(){ var link=Series.devLink(p); var text="Today's 60-second devotional on JesusTV.app: "+Series.cleanTitle(p.e.t,p.s,p.i)+(vr?" ("+vr+")":"");
    if(typeof shareText==="function") shareText("JesusTV.app devotional",text,link); else if(navigator.share) navigator.share({text:text,url:link}).catch(function(){}); });
  bt.appendChild(pb); bt.appendChild(sb); tx.appendChild(bt); c.appendChild(tx); return c;
};
/* Dec 17g: ?series=<id>&part=<n> opens THAT church video part, front and centre, with zero Reels audio behind it.
 * Waits for boot (which calls switchTab("watch") and would close the player) and for first-run onboarding to finish. */
Series.dl = (function(){ try{ var q=new URLSearchParams(location.search); var sid=q.get("series"); if(!sid||!/^[a-z0-9-]{2,48}$/.test(sid)) return null; return { sid:sid, part:Math.max(1, parseInt(q.get("part")||"1",10)||1) }; }catch(e){ return null; } })();
if(Series.dl){ document.documentElement.classList.add("dl-series"); }
Series.deepLink = function(){
  var D=Series.dl; if(!D||D.done) return; D.done=true;
  var t0=Date.now(), opened=false;
  var kill=function(){ try{ if(window.Watch&&Watch.leave) Watch.leave(); }catch(e){} try{ if(window.__jrKillMedia) window.__jrKillMedia("series-player"); }catch(e){} };
  var booted=function(){ return !!(window.Watch && ((Watch.items&&Watch.items.length&&document.querySelector("#wfeed .slide")) || Date.now()-t0>9000)); };   /* boot calls switchTab("watch"), which closes any Series player */
  var ready=function(){ return document.readyState!=="loading" && typeof curTab!=="undefined" && curTab && !document.getElementById("onb") && booted() && Date.now()-t0>500; };
  var go=function(){
    if(!ready()){ if(Date.now()-t0<120000) { kill(); setTimeout(go,250); } return; }
    kill(); if(typeof switchTab==="function" && curTab!=="series") switchTab("series");
    var ld=Series.load(); Promise.race([ld, new Promise(function(r){ setTimeout(r,4000); })]).catch(function(){}).then(function(){ return Series.get(D.sid); }).then(function(s){ if(!s||!s.episodes||!s.episodes.length){ try{ toast(t("srErr")); }catch(e){} return; }
      kill(); opened=true; Series.openPlayer(s, Math.min(D.part-1,s.episodes.length-1), "series");
      [600,1500,3000].forEach(function(ms){ setTimeout(function(){ if(Series.player) Array.prototype.forEach.call(document.querySelectorAll("#v-watch iframe, #wfeed iframe"),function(f){ if(window.__jrSoftKill) window.__jrSoftKill(f,100); else { try{ f.src="about:blank"; }catch(e){} f.remove(); } }); },ms); });
      try{ history.replaceState(history.state, "", location.pathname); }catch(e){}
      document.documentElement.classList.remove("dl-series"); });
  };
  go();
};
if(Series.dl) Series.deepLink();

/* ---------- 4. Speaker / church avatar badge ---------- */
Series.initials = function(name){ var w=String(name||"").replace(/[^\p{L}\p{N} ]/gu," ").trim().split(/\s+/).filter(Boolean); if(!w.length) return "✝"; return (w[0][0]+(w.length>1?w[w.length-1][0]:"")).toUpperCase(); };
Series.whoOf = function(s, v, ep){
  if(s && ep && ep.ch) return { name:ep.ch, channelId:ep.chId||"", website:"", social:null, cur:Series.pkey(ep) };
  if(s) return { name:s.channel||s.title, channelId:s.channelId||"", website:s.website||"", social:s.social||null, cur:Series.player&&Series.player.s===s&&s.episodes&&s.episodes[Series.player.i] ? Series.pkey(s.episodes[Series.player.i]) : "" };
  if(v){ var nm=v.author||v.handle||""; var hit=null; allSeries().forEach(function(x){ if(!hit && nm && Series.norm(x.channel)===Series.norm(nm)) hit=x; });
    var cid=(v.channelId||"") || (hit?hit.channelId||"":""); var au=String(v.authorUrl||"");
    return { name:nm, channelId:cid, website:hit?hit.website||"":"", social:hit?hit.social||null:null, handle:v.handle||"", authorUrl:/^https:\/\/(www\.)?youtube\.com\//.test(au)?au:"", cur:v.clip?Series.pkey({v:v.vidId,start:v.clip.start}):(v.vidId||v.id) }; }
  return null;
};
Series.whoBadge = function(who, cls){
  if(!who||!who.name) return null;
  var b=el("button","sr-who"+(cls?" "+cls:"")); b.setAttribute("aria-label","More from "+who.name);
  b.appendChild(el("span","sr-who-av",Series.initials(who.name))); b.appendChild(el("span","sr-who-n",who.name)); b.appendChild(el("span","sr-who-m","›"));
  b.addEventListener("click",function(ev){ ev.stopPropagation(); ev.preventDefault(); openFromPlayer(function(){ Series.openWho(who); }); });
  ["touchstart","touchend","pointerdown","pointerup"].forEach(function(n){ b.addEventListener(n,function(ev){ ev.stopPropagation(); },{passive:true}); });
  return b;
};
Series.sameWho = function(s, who){
  if(who.channelId && s.channelId) return s.channelId===who.channelId;
  var a=Series.norm(s.channel); return !!a && (a===Series.norm(who.name) || (!!who.handle && a===Series.norm(who.handle)));
};
Series.creatorCache = {};
Series.fetchCreator = function(who){
  var key=Series.norm(who.name)+"|"+(who.channelId||"");
  if(Series.creatorCache[key]) return Promise.resolve(Series.creatorCache[key]);
  var u=apiUrl("/watch/api/creator?name="+encodeURIComponent(who.name||"")+(who.channelId?"&channelId="+encodeURIComponent(who.channelId):"")+(who.handle?"&handle="+encodeURIComponent(who.handle):""));
  return fetch(u).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.ok!==false) Series.creatorCache[key]=d; return d; }).catch(function(){ return null; });
};
/* Play one video from the creator sheet in Reels: jump if it is already in the feed, otherwise load this creator's videos as the feed. */
Series.playInReels = function(target, list){
  if(Series.player) Series.closePlayer(true);
  if(typeof switchTab==="function" && typeof curTab!=="undefined" && curTab!=="watch") switchTab("watch");
  if(!window.Watch) return;
  var key=function(v){ return v ? (v.clip ? v.vidId+":"+v.clip.start : (v.vidId||v.id)) : ""; };
  var tk=key(target), idx=-1;
  Watch.items.forEach(function(it,i){ if(idx<0 && it.type==="video" && (key(it.v)===tk || it.v.id===target.id)) idx=i; });
  var gd=document.getElementById("wgrid"); if(gd){ gd.remove(); if(Watch.S) Watch.S.grid=false; }
  if(idx>=0){ var it=Watch.items[idx]; if(it.node){ it.node.scrollIntoView(); } Watch.active=-1; Watch.setActive(idx); return; }
  var vids=(list||[]).filter(function(v){ return v && v.provider; });
  if(!vids.some(function(v){ return key(v)===tk; })) vids.unshift(target);
  if(Watch.S && Watch.S.active){ Watch.S.active={q:Watch.S.active.q, list:vids}; }   /* inside search results: keep the results bar, swap the list */
  Watch.leave();
  var f=document.getElementById("wfeed"); if(Watch.obs) Watch.obs.disconnect(); f.innerHTML=""; Watch.active=-1;
  var origBuild=Watch.build; Watch.build=function(){ Watch.items=vids.map(function(v){ return {type:"video", v:v}; }); };
  try{ Watch.render(); } finally { Watch.build=origBuild; }
  idx=0; Watch.items.forEach(function(it,i){ if(key(it.v)===tk) idx=i; });
  var t=Watch.items[idx]; if(t&&t.node){ f.scrollTop=t.node.offsetTop; Watch.setActive(idx); }
};
Series.openWho = function(who){
  var bd=Series.sheet("More from "+who.name);
  var links=el("div","sr-who-links"); bd.appendChild(links);
  function link(text, href, cls){ if(!href||!/^https:\/\//.test(href)) return null; var a=el("a","srp-promo-b"+(cls?" "+cls:""),text); a.href=href; a.target="_blank"; a.rel="noopener noreferrer"; links.appendChild(a); return a; }
  function ytHref(cid, au){ if(cid && /^UC[\w-]{22}$/.test(cid)) return "https://www.youtube.com/channel/"+cid; if(au) return au;
    if(who.handle) return "https://www.youtube.com/"+(who.handle.charAt(0)==="@"?"":"@")+encodeURIComponent(who.handle.replace(/^@/,""));
    return "https://www.youtube.com/results?search_query="+encodeURIComponent(who.name); }
  var yt=link("\u25B6 Open on YouTube \u2197", ytHref(who.channelId, who.authorUrl), "sr-yt-main");
  link("\uD83C\uDF10 Website", who.website);
  if(who.social) Object.keys(who.social).forEach(function(k){ link(k, who.social[k]); });
  var status=el("div","sr-sheet-p sr-who-load","Loading all videos from "+who.name+"\u2026"); bd.appendChild(status);
  var list=el("div","sr-sil"); bd.appendChild(list);
  var cur=who.cur||"";
  var keyOf=function(v){ return v.clip ? v.vidId+":"+v.clip.start : v.vidId; };
  function render(videos, series){
    list.innerHTML="";
    var rows=[], seen={};
    (series||[]).forEach(function(c){ var isClip=c.source==="clip-series";
      if(isClip && c.episodes){ c.episodes.forEach(function(e,i){ var v=Watch.clipVideo({ id:e.cid||("clip:"+e.v+":"+e.start+"-"+e.end), v:e.v, t:e.t, start:e.start, end:e.end, sid:c.id, n:i+1, m:c.episodes.length, series:c.title, best:!!e.best_clip });
        v.author=c.channel||who.name; var k=Series.pkey(e); if(seen[k]) return; seen[k]=1; rows.push({ v:v, thumb:e.v, title:Series.cleanTitle(e.t,c,i), sub:"Part "+(i+1)+" of "+c.episodes.length+" \u00b7 "+c.title, verse:Series.verseOf(e), key:k }); }); }
      else rows.push({ series:c, thumb:c.v||String(c.poster||"").replace(/^.*\/vi\/([^\/]+).*$/,"$1"), title:c.title, sub:(c.count||0)+" "+t("srEpisodes")+" \u00b7 Series", key:"s:"+c.id });
    });
    (videos||[]).forEach(function(v){ if(!v||v.clip) return; try{ if(window.Parent && !Parent.allows(v)) return; }catch(e){} var k=v.vidId||v.id; if(seen[k]) return; seen[k]=1; rows.push({ v:v, thumb:v.vidId, title:v.title||"Video", sub:(v.provider==="tiktok"?"TikTok":v.provider==="facebook"?"Facebook":"Short")+" \u00b7 Reels", key:k }); });
    var playable=rows.filter(function(r){ return r.v; }).map(function(r){ return r.v; });
    rows.sort(function(a,b){ return (a.key===cur?0:1)-(b.key===cur?0:1); });   /* "Playing now" first, clearly labelled */
    rows.forEach(function(r){ var now=r.key===cur;
      var row=itemRow({ v:r.thumb, title:r.title, sub:(now?"\u25B6 Playing now \u00b7 ":"")+r.sub, verse:r.verse, onClick:function(){
        Series.closeSheet();
        if(r.series){ if(Series.player) Series.closePlayer(true); Series.openDetail(r.series.id); return; }
        Series.playInReels(r.v, playable); } });
      if(now) row.classList.add("now");
      list.appendChild(row); });
    if(!rows.length) list.appendChild(el("p","sr-sheet-p","More videos from "+who.name+" are coming soon. Tap \u201COpen on YouTube\u201D to see their channel."));
    return rows.length;
  }
  /* local matches right away (instant), then the full server list */
  var localSeries=allSeries().filter(function(s){ return Series.sameWho(s, who); }).map(function(c){ var s=Series.full[c.id]||c; return { id:s.id, title:s.title, channel:s.channel, channelId:s.channelId, source:s.source, poster:s.poster, count:s.count||(s.episodes||[]).length, episodes:s.episodes, v:(s.episodes&&s.episodes[0]&&s.episodes[0].v)||"" }; });
  var localVids=[]; try{ var pool=(Watch.feed||[]).concat((Watch.items||[]).map(function(it){ return it.v; })); pool.forEach(function(v){ if(!v||v.clip) return; var a=Series.norm(v.author||v.handle); if(a && (a===Series.norm(who.name)||(who.handle&&a===Series.norm(who.handle)))) localVids.push(v); }); }catch(e){}
  render(localVids, localSeries);
  Series.fetchCreator(who).then(function(d){
    if(!document.body.contains(list)) return;
    if(!d){ status.textContent=""; status.hidden=true; return; }
    var series=(d.series&&d.series.length)?d.series:localSeries;
    series=series.map(function(c){ if(c.source==="clip-series" && !c.episodes && Series.full[c.id]) c.episodes=Series.full[c.id].episodes; return c; });
    var n=render((d.videos&&d.videos.length)?d.videos:localVids, series);
    status.hidden=true;
    if(yt){ var cid=d.channelId || who.channelId || ((d.series||[]).filter(function(c){ return c.channelId; })[0]||{}).channelId; yt.href=ytHref(cid, d.authorUrl || who.authorUrl); }
    (d.series||[]).forEach(function(c){ if(c.website && !links.querySelector("[data-web]")){ var a=link("\uD83C\uDF10 Website", c.website); if(a) a.setAttribute("data-web","1"); } });
  });
};
/* ================= Dec 17e: Netflix-style Series previews (hero + card + detail) =================
 * One preview iframe at a time, ever. Muted by default; sound only after the user taps the sound pill (below the video, never over it).
 * Destroyed on: scroll past, opening a series/detail/player, another preview, re-render, leaving the Series tab, app hidden. */
function P_lift(fr, host){ /* keep the lifted iframe glued to its thumbnail if layout shifts */ try{ var w=fr.parentNode; var hr=host.getBoundingClientRect(), wr=w.getBoundingClientRect(); fr.style.left=(hr.left-wr.left)+"px"; fr.style.top=(hr.top-wr.top)+"px"; }catch(e){} }
Series.pv = null; Series.pvTok = 0; Series.pvAutoDone = false;
function pvBest(s){ var eps=(s&&s.episodes)||[]; if(!eps.length) return null; var bi=0, bs=-1;
  eps.forEach(function(e,i){ var sc=(typeof e.q==="number"?e.q:0)+(e.best?3:0); if(Series.isClip(e)){ var d=e.end-e.start; if(d<15) sc-=5; } if(sc>bs){ bs=sc; bi=i; } });
  return { e:eps[bi], i:bi }; }
function pvOnSeries(){ return document.body.classList.contains("srtab") && !document.hidden && !Series.player; }
Series.stopPreview = function(){
  Series.pvTok++; var P=Series.pv; if(!P) return; Series.pv=null;
  if(P.fr){ if(window.__jrSoftKill) window.__jrSoftKill(P.fr,100); else { try{ P.fr.src="about:blank"; }catch(x){} P.fr.remove(); } }
  if(P.host) P.host.classList.remove("jr-pvshown");
  if(P.host){ P.host.classList.remove("pv-on"); Array.prototype.forEach.call(P.host.querySelectorAll(".pv-hide"),function(n){ n.classList.remove("pv-hide"); }); }
  if(P.btn){ P.btn.classList.remove("on"); P.btn.textContent=P.btnLabel; }
  if(P.snd) P.snd.remove();
  if(P.obs) P.obs.disconnect();
  if(P.hero){ clearInterval(Series.heroT); if(P.heroIds>1) Series.heroT=setInterval(function(){ if(document.body.classList.contains("srtab") && !Series.player && !Series.pv) P.heroShow(Series.heroI+1); },7000); }
};
Series.pvCmd = function(f, a){ var P=Series.pv; if(!P||!P.fr) return; if(P.prov && P.prov!=="youtube"){ if(window.JRMulti) JRMulti.cmd(P.fr, P.prov, f==="unMute"?"setVolume":f, f==="unMute"?1:a); return; } try{ P.fr.contentWindow.postMessage(JSON.stringify({event:"command",func:f,args:a||[]}),"*"); }catch(x){} };
/* host = element that holds the video area (hero / card thumb / detail hero); ctl = element the sound pill is appended to (below the video) */
Series.startPreview = function(id, host, ctl, opts){
  opts=opts||{}; Series.stopPreview(); if(!pvOnSeries() || !host) return;
  var tok=Series.pvTok;
  Series.get(id).then(function(s){
    if(tok!==Series.pvTok || !pvOnSeries() || !host.isConnected || !s) return;
    var b=pvBest(s); if(!b) return; var e=b.e, clip=Series.isClip(e);
    var fr=document.createElement("iframe"); fr.className="pv-fr"; fr.allow="autoplay; encrypted-media"; fr.title="Preview: "+s.title; fr.setAttribute("tabindex","-1");
    var pprov=(window.JRMulti && JRMulti.has(e.provider)) ? e.provider : "youtube";
    if(pprov!=="youtube"){ fr.src=JRMulti.embed({provider:pprov,vidId:e.v}, true, true); fr.setAttribute("referrerpolicy","strict-origin-when-cross-origin"); if(pprov==="vimeo") fr.addEventListener("load",function(){ JRMulti.vimeoListen(fr); }); }
    else fr.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(e.v)+"?playsinline=1&controls=1&rel=0&iv_load_policy=3&fs=0&disablekb=1&modestbranding=1&enablejsapi=1&autoplay=1&mute=1"+(clip?"&start="+Math.floor(e.start)+"&end="+Math.floor(e.end):"")+"&origin="+encodeURIComponent(location.origin);
    fr.addEventListener("load",function(){ if(pprov==="youtube") try{ fr.contentWindow.postMessage(JSON.stringify({event:"listening",id:2,channel:"widget"}),"*"); }catch(x){} });
    Array.prototype.forEach.call(host.children,function(n){ if(n.tagName!=="IFRAME") n.classList.add("pv-hide"); });
    host.classList.add("pv-on"); host.appendChild(fr); host.classList.remove("jr-pvshown");
    fr.__jrBorn=Date.now(); (function fb(){ fr.__jrRevealT=setTimeout(function(){ if(!fr.isConnected || fr.__jrDying || fr.classList.contains("jr-show")) return;
      if(pprov==="youtube") return;   /* YouTube preview: reveal only when it reports PLAYING */
      fr.classList.add("jr-show"); host.classList.add("jr-pvshown"); },1400); })();
    if(opts.lift && opts.lift.contains(host)){ var hr=host.getBoundingClientRect(), wr=opts.lift.getBoundingClientRect();
      fr.style.left=(hr.left-wr.left)+"px"; fr.style.top=(hr.top-wr.top)+"px"; fr.style.width=hr.width+"px"; fr.style.height=hr.height+"px"; fr.style.right="auto"; fr.style.bottom="auto"; fr.classList.add("pv-lift");
      opts.lift.appendChild(fr); var moved=fr; var oldStop=null; P_lift(moved, host); }
    var snd=el("button","pv-snd","🔇 Muted"); snd.setAttribute("aria-label","Turn preview sound on"); var sndBtn=null;
    if(ctl && ctl!==host){ ctl.appendChild(snd); } else { var bar=el("div","pv-bar"); host.parentNode.insertBefore(bar, host.nextSibling); bar.appendChild(snd); sndBtn=snd; snd=bar; var stp=el("button","pv-snd pv-stop","■ Stop preview"); stp.addEventListener("click",function(ev){ ev.stopPropagation(); Series.pvAutoDone=true; Series.stopPreview(); }); bar.insertBefore(stp, sndBtn); var wt=el("button","pv-snd pv-watch","▶ Watch Series"); wt.addEventListener("click",function(ev){ ev.stopPropagation(); var pid=id; Series.stopPreview(); Series.play(pid, 0); }); bar.insertBefore(wt, stp); }
    var P=Series.pv={ prov:pprov, fr:fr, host:host, snd:snd, muted:true, id:id, i:b.i, hero:!!opts.hero, heroShow:opts.heroShow, heroIds:opts.heroIds||0, btn:opts.btn||null, btnLabel:opts.btn?opts.btn.textContent:"" };
    if(P.btn){ P.btn.classList.add("on"); P.btn.textContent="■ Stop"; }
    if(P.hero) clearInterval(Series.heroT);
    var sb=sndBtn||snd;
    sb.addEventListener("click",function(ev){ ev.stopPropagation(); if(Series.pv!==P) return; P.muted=!P.muted; Series.pvCmd(P.muted?"mute":"unMute"); Series.pvCmd("playVideo"); sb.textContent=P.muted?"🔇 Muted":"🔊 Sound"; sb.classList.toggle("on",!P.muted); });
    /* stop when scrolled (mostly) out of view */
    if(window.IntersectionObserver && document.getElementById("seriesBody").contains(host)){ P.obs=new IntersectionObserver(function(es){ es.forEach(function(en){ if(Series.pv===P && en.intersectionRatio<0.35) Series.stopPreview(); }); },{root:document.getElementById("seriesBody"),threshold:[0,0.35]}); P.obs.observe(host); }
  });
};
window.addEventListener("message",function(ev){
  var P=Series.pv; if(!P||!P.fr||ev.source!==P.fr.contentWindow) return; var d=ev.data; if(typeof d==="string"){ try{ d=JSON.parse(d); }catch(x){ return; } } if(!d) return;
  if(d.event==="onReady"){ Series.pvCmd(P.muted?"mute":"unMute"); Series.pvCmd("playVideo"); return; }
  if(P.fr && d.info && typeof d.info==="object" && typeof d.info.currentTime==="number"){ if(typeof P.fr.__jrT0!=="number") P.fr.__jrT0=d.info.currentTime; P.fr.__jrTL=d.info.currentTime; }
  if(P.fr && ((d.info && typeof d.info==="object" && (d.info.playerState===1)) || d.event==="play")){ P.fr.classList.add("jr-show"); if(P.host) P.host.classList.add("jr-pvshown"); }
  if(d.event==="onError"){ Series.stopPreview(); return; }
  var inf=d.info; if(inf && typeof inf==="object" && inf.playerState===0){ /* loop the preview from its start */
    Series.get(P.id).then(function(s){ if(Series.pv!==P||!s) return; var e=s.episodes[P.i]; Series.pvCmd("seekTo",[Series.isClip(e)?e.start:0,true]); Series.pvCmd("playVideo"); }); }
});
document.addEventListener("visibilitychange",function(){ if(document.hidden) Series.stopPreview(); });
window.addEventListener("pagehide",function(){ Series.stopPreview(); });
/* hero: add Preview + make Play read "Watch Series" */
Series.pvHero = function(hero, heroIds){
  var c=Series.card(heroIds[Series.heroI]); if(!c) return;
  var bt=hero.querySelector(".sr-btns"); if(!bt||bt.querySelector(".pv-btn")) return;
  var play=bt.querySelector(".sr-btn.gold"); if(play && !Series.last()[c.id]) play.textContent="▶ Watch Series";
  var pv=el("button","sr-btn ghost pv-btn","▶ Preview"); bt.insertBefore(pv, bt.children[1]||null);
  pv.addEventListener("click",function(ev){ ev.stopPropagation(); Series.pvAutoDone=true;
    if(Series.pv && Series.pv.host===hero){ Series.stopPreview(); return; }
    Series.startPreview(c.id, hero, hero, { hero:true, btn:pv }); });
  hero.setAttribute("data-pv-id", c.id);
};
Series.pvAuto = function(){
  var hero=document.querySelector("#seriesBody .sr-hero:not(.sk)"); if(!hero||Series.pvAutoDone||Series.pv||!pvOnSeries()) return;
  var id=hero.getAttribute("data-pv-id"); if(!id) return; Series.pvAutoDone=true;
  Series.startPreview(id, hero, hero, { hero:true, btn:hero.querySelector(".pv-btn") });
};
/* card pill */
Series.pvCard = function(card, id){
  if(card.querySelector(".pv-pill")) return; var th=card.querySelector(".sr-th"); if(!th) return;
  var pill=el("span","pv-pill","▶ Preview"); pill.setAttribute("role","button");
  pill.addEventListener("click",function(ev){ ev.stopPropagation(); ev.preventDefault(); Series.pvAutoDone=true;
    /* TA-16: an <iframe> inside a <button> never paints its video on mobile (card preview stayed black). Wrap the card and
       lift the preview iframe out of the button into that wrapper, laid exactly over the thumbnail. */
    var host=th, wrap=null; if(th.parentNode && th.parentNode.tagName==="BUTTON"){ wrap=th.parentNode.parentNode; if(!wrap.classList.contains("pv-cardwrap")){ wrap=el("div","pv-cardwrap"); th.parentNode.parentNode.insertBefore(wrap, th.parentNode); wrap.appendChild(th.parentNode); } }
    if(Series.pv && Series.pv.host===host){ Series.stopPreview(); return; }
    Series.startPreview(id, host, card, { btn:pill, lift:wrap }); });
  card.appendChild(pill);
};
/* hooks */
(function(){
  var enter=Series.enter; Series.enter=function(){ Series.pvAutoDone=false; var r=enter.apply(this,arguments); setTimeout(Series.pvAuto, 900); return r; };
  var leave=Series.leave; Series.leave=function(){ Series.stopPreview(); return leave.apply(this,arguments); };
  var render=Series.render; Series.render=function(){ Series.stopPreview(); var r=render.apply(this,arguments);
    try{ if(window.JRMulti) JRMulti.addToCatalog(); }catch(e){}
    try{ var box=document.getElementById("seriesBody"); if(!box||!Series.cat) return r;
      var cat=Series.cat, heroIds=(cat.hero||[]).filter(function(id){ return Series.card(id); }); if(!heroIds.length && cat.series.length) heroIds=[cat.series[0].id];
      var hero=box.querySelector(".sr-hero:not(.sk)"); if(hero && heroIds.length) Series.pvHero(hero, heroIds);
      Array.prototype.forEach.call(box.querySelectorAll(".sr-row .sr-card"),function(card){ var al=card.getAttribute("aria-label"); var hit=null;
        (cat.series||[]).forEach(function(c){ if(!hit && c.title===al) hit=c; }); if(hit) Series.pvCard(card, hit.id); });
      if(document.body.classList.contains("srtab")) setTimeout(Series.pvAuto, 700);
    }catch(e){}
    return r; };
  var od=Series.openDetail; Series.openDetail=function(id){ Series.stopPreview(); var r=od.apply(this,arguments);
    try{ var ov=document.getElementById("srDetail"); if(!ov) return r; var pb=ov.querySelector(".sr-btn.gold.wide"); if(!pb) return r;
      var row=el("div","pv-drow"); pb.parentNode.insertBefore(row,pb); row.appendChild(pb);
      var pv=el("button","sr-btn ghost pv-btn","▶ Preview"); row.appendChild(pv);
      var hd=ov.querySelector(".sr-dhero");
      pv.addEventListener("click",function(){ if(Series.pv && Series.pv.host===hd){ Series.stopPreview(); return; } Series.startPreview(id, hd, row.parentNode, { btn:pv }); });
      var rm=new MutationObserver(function(){ if(!ov.isConnected){ if(Series.pv && Series.pv.host===hd) Series.stopPreview(); rm.disconnect(); } }); rm.observe(document.body,{childList:true});
      ov.addEventListener("scroll",function(){},{passive:true});
    }catch(e){}
    return r; };
  var op=Series.openPlayer; Series.openPlayer=function(){ Series.stopPreview(); return op.apply(this,arguments); };
})();
Series.u = { img:img, thumb:thumb, fmt:fmt, ls:ls, lsPut:lsPut, rowTitle:rowTitle, ageLabel:ageLabel };   /* Dec 17g: shared with series-nx.js */
setTimeout(function(){ Series.load(); }, 1200);   /* warm the catalog + episode index after the feed has started */
/* strict preview guard: a preview iframe may only exist while the Series tab is showing and no Series player is open */
setInterval(function(){ if(Series.pv && (!document.body.classList.contains("srtab") || Series.player || document.hidden)) Series.stopPreview(); }, 800);
})();
