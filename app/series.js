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
  return { rows:rows, hero:hero, series:list.map(function(s){ return {id:s.id,title:s.title,channel:s.channel,curator:s.curator,row:s.row,ages:s.ages,count:(s.episodes||[]).length,poster:s.poster,desc:s.desc,vertical:!!s.vertical,list:s.list}; }) };
}
Series.load = function(){
  if(Series.ready) return Series.ready;
  var seed = fetch("series-seed.json").then(function(r){ return r.ok?r.json():null; }).then(function(d){
    if(d&&d.series){ var vis=d.series.filter(function(s){ return s.audience!=="kids"&&!s.hidden; }); Series.clips=vis.filter(function(s){ return s.source==="clip-series"; }); vis.forEach(index); if(!Series.cat) Series.cat=catFromSeed(vis); else Series.cat=Series.withClips(Series.cat); }
  }).catch(function(){});
  var cached=ls("jr_series_cat",null); if(cached&&cached.rows) Series.cat=Series.withClips(cached);
  var remote = fetch(apiUrl("/watch/api/series")).then(function(r){ return r.ok?r.json():null; }).then(function(d){ if(d&&d.rows&&d.series){ Series.cat=Series.withClips(d); lsPut("jr_series_cat",d); } }).catch(function(){});
  Series.ready = seed.then(function(){ return Promise.race([remote, new Promise(function(res){ setTimeout(res, Series.cat?150:2500); })]); }).then(function(){ Series.decorateFeed(); return Series.cat; });
  remote.then(function(){ if(document.body.classList.contains("srtab")) Series.render(); });
  return Series.ready;
};
Series.card = function(id){ var c=Series.cat&&Series.cat.series; if(c) for(var i=0;i<c.length;i++) if(c[i].id===id) return c[i]; var f=Series.full[id]; return f?{id:f.id,title:f.title,channel:f.channel,row:f.row,ages:f.ages,count:f.episodes.length,poster:f.poster,desc:f.desc,vertical:!!f.vertical}:null; };
Series.get = function(id){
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
  var top=el("div","sr-top"); var lg=el("div","sr-logo"); var li=el("img",""); li.src="icons/icon-192.png"; li.alt=""; lg.appendChild(li); lg.appendChild(el("span","",t("srHome"))); top.appendChild(lg); box.appendChild(top);
  if(!Series.cat){ skeleton(box); return; }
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
  row.appendChild(sc); return row;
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
      var tx=el("div","sr-etx"); tx.appendChild(el("div","sr-en",(i+1)+". "+Series.cleanTitle(e.t,s,i))); r.appendChild(tx);
      r.addEventListener("click",function(){ Series.play(id,i); }); list.appendChild(r); }); });
};

/* ---------- church / creator promo card (clip-series parts) ----------
 * Lives in the episode info block BELOW the video stage (never over the YouTube player, its logo or ads).
 * Links open the church's own YouTube video / channel / website outside the app. */
Series.promoCard = function(s, e){
  if(!s || s.source!=="clip-series") return null;
  var vid=(s.clip&&s.clip.videoId)||(e&&e.v); if(!vid) return null;
  var c=el("div","srp-promo");
  var nm=el("div","srp-promo-ch"); nm.appendChild(el("span","srp-promo-ic","⛪")); nm.appendChild(el("b","",s.channel||"")); c.appendChild(nm);
  var bt=el("div","srp-promo-btns");
  function link(cls, text, href){ if(!href || !/^https:\/\//.test(href)) return; var a=el("a","srp-promo-b "+cls,text); a.href=href; a.target="_blank"; a.rel="noopener noreferrer"; a.addEventListener("click",function(ev){ ev.stopPropagation(); }); bt.appendChild(a); }
  link("gold", "▶ "+t("srFullSermon"), "https://www.youtube.com/watch?v="+encodeURIComponent(vid));
  if(s.channelId && /^UC[\w-]{22}$/.test(s.channelId)) link("", t("srSubscribe"), "https://www.youtube.com/channel/"+s.channelId);
  link("", t("srVisitChurch"), s.website);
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
  Series.closePlayer(true);
  if(window.Watch && from==="feed"){ Series.feedActive=Watch.active; Watch.leave(); }
  var P=Series.player={ s:s, i:-1, from:from||"series", cur:0, dur:0, playing:false, fr:null, saveAt:0, cd:null };
  var ov=el("div","srp"+(s.vertical?" vert":"")); ov.id="srPlayer"; document.body.appendChild(ov); P.ov=ov;
  var x=el("button","srp-x","✕"); x.setAttribute("aria-label","Close"); x.addEventListener("click",function(){ Series.closePlayer(); }); ov.appendChild(x);
  if(window.JRFull) JRFull.seriesButton(ov, s);   /* full screen for Series mode (fullscreen.js) */
  var hd=el("div","srp-hd"); P.hd=hd; ov.appendChild(hd);
  var feed=el("div","srp-feed"); P.feed=feed; ov.appendChild(feed);
  s.episodes.forEach(function(e,i){ var sl=el("div","srp-slide"); sl.setAttribute("data-i",i);
    var stage=el("div","srp-stage"); var po=el("div","srp-poster"); po.style.backgroundImage="url('"+thumb(e.v)+"')"; posterBg(po, thumb(e.v,s.vertical?"hqdefault":"maxresdefault")); stage.appendChild(po); sl.appendChild(stage);
    var info=el("div","srp-info"); info.appendChild(el("div","srp-ep",t("srEpisode")+" "+(i+1)+" "+t("srOf")+" "+s.episodes.length)); info.appendChild(el("div","srp-t",Series.cleanTitle(e.t,s,i))); info.appendChild(el("div","srp-s",s.title)); var pc=Series.promoCard(s,e); if(pc) info.appendChild(pc); sl.appendChild(info);
    feed.appendChild(sl); });
  var touch=el("div","srp-touch"); P.touch=touch; /* tap = play/pause; lives above the iframe only inside the stage */
  var bar=el("div","srp-bar"); var tl=el("span","srp-time","0:00"); var tr=el("div","srp-track"); var fill=el("i",""); tr.appendChild(fill); bar.appendChild(tl); bar.appendChild(tr); P.bar={el:bar,fill:fill,tl:tl}; ov.appendChild(bar);
  tr.addEventListener("click",function(e){ if(!P.dur) return; var r=tr.getBoundingClientRect(); var ep=P.s.episodes[P.i], off=Series.isClip(ep)?ep.start:0; P.clipEnded=false; Series.cmd("seekTo",[off+Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*P.dur,true]); });
  P.obs=new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting&&en.intersectionRatio>=0.6) Series.activate(+en.target.getAttribute("data-i")); }); },{root:feed,threshold:[0.6]});
  Array.prototype.forEach.call(feed.children,function(c){ P.obs.observe(c); });
  requestAnimationFrame(function(){ ov.classList.add("on"); feed.scrollTop=start*feed.clientHeight; Series.activate(start); });
  try{ history.pushState({srp:1},""); }catch(e){}
};
Series.activate = function(i){
  var P=Series.player; if(!P||i===P.i) return; var s=P.s; Series.cancelCountdown();
  if(P.i>=0 && P.cur>3) Series.save(s,P.i,P.cur,P.dur);
  Series.leavePart(P);
  if(P.fr){ P.fr.remove(); P.fr=null; }
  P.i=i; P.cur=0; P.dur=Series.clipLen(s.episodes[i])||0; P.playing=false; P.ready=false; P.clipEnded=false;
  var sl=P.feed.children[i]; if(!sl) return; var stage=sl.querySelector(".srp-stage");
  var e=s.episodes[i], clip=Series.isClip(e), start=Series.resumeT(Series.pkey(e)), _lr=(function(){ try{ if(window.Watch&&Watch.learnPush) Watch.learnPush("series", {id: e.v}, {s: s.id, done: false}); }catch(x){} return 0; })(), muted=window.Watch?!Watch.sound:false;
  var fr=document.createElement("iframe"); fr.allow="autoplay; encrypted-media; picture-in-picture; fullscreen"; fr.setAttribute("allowfullscreen",""); fr.title=e.t;
  fr.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(e.v)+"?playsinline=1&rel=0&modestbranding=1&enablejsapi=1&autoplay=1&mute="+(muted?1:0)+(clip?"&start="+Math.floor(e.start+(start>5&&start<Series.clipLen(e)-5?start:0))+"&end="+Math.floor(e.end):(start>5?"&start="+Math.floor(start):""))+"&origin="+encodeURIComponent(location.origin);
  fr.addEventListener("load",function(){ try{ fr.contentWindow.postMessage(JSON.stringify({event:"listening",id:1,channel:"widget"}),"*"); }catch(x){} });
  stage.appendChild(fr); stage.appendChild(P.touch); P.fr=fr;
  P.touch.onclick=function(){ Series.cmd(P.playing?"pauseVideo":"playVideo"); };
  P.partAt=Date.now(); P.partDone=false; P.seenParts=P.seenParts||{}; if(clip){ Series.sig(P.seenParts[i]?"replay":"view", e); P.seenParts[i]=1; }
  P.hd.textContent=s.title; Series.bar();
  var last=Series.last(); last[s.id]={i:i,v:e.v,t:Math.floor(start),d:e.d||0,at:Date.now()}; lsPut("jr_series_last",last);
};
Series.cmd = function(func,args){ var P=Series.player; if(!P||!P.fr||!P.fr.contentWindow) return; try{ P.fr.contentWindow.postMessage(JSON.stringify({event:"command",func:func,args:args||[]}),"*"); }catch(e){} };
Series.bar = function(){ var P=Series.player; if(!P) return; P.bar.fill.style.width=(P.dur?Math.min(100,P.cur/P.dur*100):0)+"%"; P.bar.tl.textContent=fmt(P.cur)+(P.dur?" / "+fmt(P.dur):""); };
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
  if(typeof inf.playerState==="number"){ P.playing=inf.playerState===1; P.ov.classList.toggle("paused",inf.playerState===2);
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
Series.next = function(){ var P=Series.player; if(!P) return; Series.cancelCountdown(); var n=P.i+1; if(n>=P.s.episodes.length) return; P.feed.scrollTo({top:n*P.feed.clientHeight,behavior:"smooth"}); setTimeout(function(){ if(Series.player===P) Series.activate(n); },450); };
Series.closePlayer = function(silent){
  if(window.JRFull&&JRFull.on) JRFull.exit(true);
  var P=Series.player; if(!P) return; if(P.i>=0&&P.cur>3) Series.save(P.s,P.i,P.cur,P.dur); Series.leavePart(P); Series.cancelCountdown(); if(P.obs) P.obs.disconnect(); if(P.fr) P.fr.remove();
  var ov=P.ov; Series.player=null; ov.classList.remove("on"); setTimeout(function(){ ov.remove(); },200);
  if(!silent){ if(P.from==="feed"&&window.Watch){ var a=Series.feedActive; Watch.active=-1; try{ Watch.setActive(a); }catch(e){} } if(document.body.classList.contains("srtab")) Series.render(); var d=document.getElementById("srDetail"); if(d) Series.openDetail(P.s.id); }
};
window.addEventListener("popstate",function(){ if(window.JRFull&&JRFull.on) return; if(Series.player) Series.closePlayer(); });
document.addEventListener("visibilitychange",function(){ if(document.hidden&&Series.player){ if(window.JRPip && JRPip.on) return; /* PiP window is visible */ Series.cmd("pauseVideo"); } });

/* ---------- Reels feed: "Episode N of M ▶" pill on clips that are part of a series ---------- */
Series.decorateSlide = function(sl, v){
  if(!sl||!v||v.provider!=="youtube"||sl.querySelector(".srpill")) return; var m=Series.epIndex[v.vidId]; if(!m) return; var s=Series.full[m.id]; if(!s) return;
  var b=el("button","srpill"); b.appendChild(el("span","",t("srEpisode")+" "+(m.i+1)+" "+t("srOf")+" "+s.episodes.length)); b.appendChild(el("b","","▶")); b.setAttribute("aria-label",s.title+": "+t("srEpisode")+" "+(m.i+1));
  b.addEventListener("click",function(e){ e.stopPropagation(); Series.openPlayer(s, m.i, "feed"); }); sl.classList.add("has-series"); sl.appendChild(b);
  /* optional: swipe left on a series clip opens the same series mode */
  var sx=0, sy=0; sl.addEventListener("touchstart",function(e){ sx=e.touches[0].clientX; sy=e.touches[0].clientY; },{passive:true});
  sl.addEventListener("touchend",function(e){ var dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy; if(dx<-70&&Math.abs(dy)<40) Series.openPlayer(s, m.i, "feed"); },{passive:true});
};
Series.decorateFeed = function(){ if(!window.Watch||!Watch.items) return; Watch.items.forEach(function(it){ if(it.type==="video"&&it.node) Series.decorateSlide(it.node,it.v); }); };
if(window.Watch && Watch.videoSlide){ var orig=Watch.videoSlide; Watch.videoSlide=function(s,v){ var r=orig.apply(this,arguments); try{ Series.decorateSlide(s,v); }catch(e){} return r; }; }
setTimeout(function(){ Series.load(); }, 1200);   /* warm the catalog + episode index after the feed has started */
})();
