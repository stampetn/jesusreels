/* ===== Dec 17f: multi-provider video support (Vimeo, Dailymotion, Rumble) via official embeds only =====
 * Vimeo: Player API over postMessage (play/pause/seek/volume + timeupdate) -> our -10 / Play-Pause / +10 scrub bar.
 * Dailymotion + Rumble: responsive official iframe with the provider's own controls (no public playback API), so they are
 * unloaded (blank + removed) whenever they are not the active, visible player. Every iframe lives inside the Reels/Series DOM,
 * so window.__jrKillMedia (tab switch) blanks and removes them like YouTube. No overlays over any player. */
(function(){
  var M = window.JRMulti = {};
  var LABEL = { vimeo:"Vimeo", dailymotion:"Dailymotion", rumble:"Rumble" };
  M.has = function(p){ return !!LABEL[p]; };
  M.native = function(p){ return p==="dailymotion" || p==="rumble"; };   /* provider's own controls, no playback API */
  M.label = function(p){ return LABEL[p] || ""; };
  M.embed = function(v, auto, muted, start){
    var id = encodeURIComponent(v.vidId);
    if(v.provider==="vimeo") return "https://player.vimeo.com/video/"+id+"?api=1&controls=0&dnt=1&playsinline=1&title=0&byline=0&portrait=0&autoplay="+(auto?1:0)+"&muted="+(muted?1:0)+(start>5?"#t="+Math.floor(start)+"s":"");
    if(v.provider==="dailymotion") return "https://geo.dailymotion.com/player.html?video="+id+(auto?"&autoplay=true":"")+(muted?"&mute=true":"");
    return "https://rumble.com/embed/"+id+"/"+(auto?"?autoplay=1":"");
  };
  /* URL parser / submission helper: recognizes Vimeo, Dailymotion (incl. dai.ly) and Rumble links next to YouTube. */
  M.parse = function(u){
    var url; try{ url = new URL(String(u||"").trim()); }catch(e){ return null; }
    var h = url.hostname.toLowerCase().replace(/^www\.|^m\./, ""), m;
    if(h==="vimeo.com" || h==="player.vimeo.com"){ m = url.pathname.match(/(?:^\/|\/video\/|\/videos\/)(\d{6,12})(?:\/|$)/); if(m) return { provider:"vimeo", vidId:m[1], url:"https://vimeo.com/"+m[1] }; }
    if(h==="dailymotion.com" || h==="geo.dailymotion.com"){ m = url.pathname.match(/\/video\/([a-z0-9]{5,10})/i); var q = url.searchParams.get("video"); if(!m && q && /^[a-z0-9]{5,10}$/i.test(q)) m=[0,q]; if(m) return { provider:"dailymotion", vidId:m[1], url:"https://www.dailymotion.com/video/"+m[1] }; }
    if(h==="dai.ly"){ m = url.pathname.match(/^\/([a-z0-9]{5,10})/i); if(m) return { provider:"dailymotion", vidId:m[1], url:"https://www.dailymotion.com/video/"+m[1] }; }
    if(h==="rumble.com"){ m = url.pathname.match(/^\/embed\/([a-z0-9]{5,12})/i); if(m) return { provider:"rumble", vidId:m[1], url:"https://rumble.com/embed/"+m[1]+"/" }; }
    if(h==="youtube.com" || h==="youtu.be" || h==="youtube-nocookie.com"){ var y = h==="youtu.be" ? url.pathname.slice(1).split("/")[0] : (url.searchParams.get("v") || (url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)||[])[1]); if(y && /^[\w-]{11}$/.test(y)) return { provider:"youtube", vidId:y, url:"https://www.youtube.com/watch?v="+y }; }
    return null;
  };
  function post(fr, msg){ try{ fr.contentWindow.postMessage(JSON.stringify(msg), "*"); }catch(e){} }
  M.vimeoListen = function(fr){ ["play","pause","ended","timeupdate","loaded","error","playProgress"].forEach(function(ev){ post(fr, { method:"addEventListener", value:ev }); }); };
  M.cmd = function(fr, p, what, args){
    if(p!=="vimeo" || !fr || !fr.contentWindow) return;   /* Dailymotion/Rumble: provider controls only */
    var a = Array.isArray(args) ? args[0] : args;
    if(what==="play"||what==="playVideo") post(fr, { method:"play" });
    else if(what==="pause"||what==="pauseVideo") post(fr, { method:"pause" });
    else if(what==="seekTo"||what==="setCurrentTime") post(fr, { method:"setCurrentTime", value:Math.max(0, +a||0) });
    else if(what==="mute") post(fr, { method:"setVolume", value:0 });
    else if(what==="unMute") post(fr, { method:"setVolume", value:1 });
    else if(what==="setVolume") post(fr, { method:"setVolume", value:+a||0 });
    else if(what==="getDuration") post(fr, { method:"getDuration" });
  };
  /* Vimeo events -> Reels item / Series player / Series preview */
  window.addEventListener("message", function(e){
    var host=""; try{ host=new URL(e.origin).hostname; }catch(x){}
    if(host!=="player.vimeo.com") return;
    var d=e.data; if(typeof d==="string"){ try{ d=JSON.parse(d); }catch(x){ return; } }
    if(!d || !d.event) return;
    var data = d.data || {};
    /* Reels */
    if(window.Watch && Watch.items){
      var it=null; Watch.items.forEach(function(x){ var f=x.node&&x.node.querySelector("iframe"); if(f&&f.contentWindow===e.source) it=x; });
      if(it && it.v.provider==="vimeo"){
        var fr=it.node.querySelector("iframe"), active=Watch.items[Watch.active]===it;
        if(d.event==="ready" || d.event==="loaded"){ if(!fr.vmL){ fr.vmL=true; M.vimeoListen(fr); } it.ready=true;
          if(typeof jrReelsOff==="function" && jrReelsOff()){ if(window.__jrKillMedia) window.__jrKillMedia("none-reels"); return; }
          if(active && !it.userPaused){ Watch.applySound(it); M.cmd(fr,"vimeo","play"); } else M.cmd(fr,"vimeo","pause"); return; }
        if(d.event==="error"){ Watch.unplayable(it,"vimeo_error"); return; }
        if(typeof data.seconds==="number") it.cur=data.seconds;
        if(typeof data.duration==="number" && data.duration>0) it.dur=data.duration;
        if(d.event==="play"){ it.playing=true; if(active){ it.node.classList.add("playing"); Watch.applySound(it); } else M.cmd(fr,"vimeo","pause"); }
        else if(d.event==="pause"){ it.playing=false; }
        else if(d.event==="ended"||d.event==="finish"){ it.playing=false; if(active){ M.cmd(fr,"vimeo","setCurrentTime",0); if(!it.userPaused) M.cmd(fr,"vimeo","play"); it.cur=0; } }
        Watch.scrubUpdate(it);
        return;
      }
    }
    /* Series player */
    var P = window.Series && Series.player;
    if(P && P.fr && P.fr.contentWindow===e.source && P.prov==="vimeo"){
      if(d.event==="ready" || d.event==="loaded"){ if(!P.fr.vmL){ P.fr.vmL=true; M.vimeoListen(P.fr); } P.ready=true; if(window.Watch&&Watch.sound) M.cmd(P.fr,"vimeo","setVolume",1); M.cmd(P.fr,"vimeo","play"); return; }
      if(d.event==="error"){ Series.next(true); return; }
      if(typeof data.seconds==="number") P.cur=data.seconds;
      if(typeof data.duration==="number" && data.duration>0) P.dur=data.duration;
      if(d.event==="play"){ P.pst=1; P.playing=true; P.ov.classList.remove("paused"); }
      else if(d.event==="pause"){ P.pst=2; P.playing=false; P.ov.classList.add("paused"); }
      else if(d.event==="ended"||d.event==="finish"){ P.pst=0; P.playing=false; Series.countdown(); }
      Series.bar();
      return;
    }
    /* Series preview (muted) */
    var V = window.Series && Series.pv;
    if(V && V.fr && V.fr.contentWindow===e.source && V.prov==="vimeo"){
      if(d.event==="ready" || d.event==="loaded"){ if(!V.fr.vmL){ V.fr.vmL=true; M.vimeoListen(V.fr); } M.cmd(V.fr,"vimeo","setVolume",V.muted?0:1); M.cmd(V.fr,"vimeo","play"); }
      else if(d.event==="ended"||d.event==="finish"){ M.cmd(V.fr,"vimeo","setCurrentTime",0); M.cmd(V.fr,"vimeo","play"); }
      else if(d.event==="error") Series.stopPreview();
    }
  });

  /* ---- Verified starter batch (oEmbed-checked Dec 17, 2026): public, embeddable Christian videos ---- */
  var VIM = function(id,t,thumb,d){ return { provider:"vimeo", vidId:id, title:t, author:"BibleProject", thumb:thumb, d:d, url:"https://vimeo.com/"+id }; };
  M.STARTER = [
    VIM("215686688","Day of the Lord","https://i.vimeocdn.com/video/1036445109-d818b9478a63de886919b8f99975f46548d3b6867e45ddbe6e5486a87f63a606-d_640",346),
    VIM("192017388","Mark","https://i.vimeocdn.com/video/1035764777-f2bd34db1ad7b9e30289815d2b490d22e0edb3be9c562d2d8fce668557ce9a12-d_640",299),
    VIM("158577435","The Gospel of the Kingdom","https://i.vimeocdn.com/video/1036448413-2174a15b8f9555725cc23984b3b1c8af4d3e4b9e95665bf69cc3c59a82902063-d_640",290),
    VIM("145320390","Heaven and Earth","https://i.vimeocdn.com/video/1036449731-102fffeec652c652f95f0e2576e5fce27391d48c7e035c2d99786b05f476c14e-d_640",359),
    { provider:"dailymotion", vidId:"x481k1", title:"Testimony", author:"Grace Communion International Fairfield (CA USA)", thumb:"https://s2.dmcdn.net/v/R3tX1gvKCzR5mL_l/x720", url:"https://www.dailymotion.com/video/x481k1" },
    { provider:"dailymotion", vidId:"x9jtghm", title:"I Died and Saw Jesus – A Life-Changing Testimony", author:"Christian Faith", thumb:"https://s1.dmcdn.net/v/YQw-w1eUFFwJA_3zc/x720", url:"https://www.dailymotion.com/video/x9jtghm" },
    { provider:"rumble", vidId:"v6ud1ce", title:"The Day I Gave My Life to Jesus | Raw Christian Testimony", author:"DouglasVandergraph", thumb:"https://hugh.cdn.rumble.cloud/video/fww1/cb/s8/1/m/J/I/4/mJI4y.qR4e-small-The-Day-I-Gave-My-Life-to-J.jpg", d:696, url:"https://rumble.com/v6wjxl8-the-day-i-gave-my-life-to-jesus-raw-christian-testimony.html" },
    { provider:"rumble", vidId:"v2aln0e", title:"The Testimony of Jesus Christ", author:"SmashingPillarsInternational", thumb:"https://hugh.cdn.rumble.cloud/video/s8/6/K/4/3/H/K43Hi.aNBfb.1.jpg", d:3147, url:"https://rumble.com/v2d72n8-the-testimony-of-jesus-christ.html" }
  ];
  M.STARTER.forEach(function(v){ v.id = v.provider+":"+v.vidId; v.handle=""; v.channel="all"; v.status="approved"; });
  /* Dec 17f: Shorts spam-farm gate on the client too (covers cached feeds on installed apps) */
  var PURGE = { "8ca5ecef30a0":1, "105ce5688f49":1, "514f43a2a97d":1, "aed128764c04":1 };
  M.spam = function(v){
    if(PURGE[v.id]) return true; var t=String(v.title||"");
    if(/((^|[^a-z])ai([^a-z]|$)|#ai\w*|a\.i\.|\bai[- ]generated\b|generated (by|with) ai|aijesus|jesusai|\bsora\b|midjourney|runway ?(ai|ml)|kling|\bveo ?3\b|leonardo ?ai|stable diffusion|deepfake|chatgpt|artificial intelligence|made with ai)/i.test(t+" "+String(v.author||"")+" "+String(v.handle||""))) return true;   /* Dec 17g: no AI-generated Jesus slop */
    if((t.match(/#[^\s#]+/g)||[]).length>=6) return true;   /* Dec 17g: 4-5 normal faith hashtags are fine */
    if(/#(viral\w*|trending\w*|fyp\w*|foryou\w*|shortsfeed|ytshorts|youtubeshorts|shortvideo|shortsviral|viralvideo|explore\w*|tiktok\w*)\b/i.test(t)) return true;
    if(/\b(usa shorts|crazy vip|yt shorts|shorts usa|all in one shorts|fact shorts|viral shorts)\b/i.test(String(v.author||"")+" "+String(v.handle||""))) return true;
    var L=t.replace(/[^A-Za-z]/g,""), emo=(t.match(/\p{Extended_Pictographic}/gu)||[]).length;
    return L.length>=6 && L===L.toUpperCase() && emo>=1 && t.indexOf("#")>=0;
  };
  /* Reels: sprinkle the starter clips in (one every ~6 reels, starting after the 3rd) without disturbing YouTube order */
  M.mixFeed = function(pool){
    var have={}; pool.forEach(function(v){ if(v) have[v.id]=1; });
    var add=M.STARTER.filter(function(v){ return !have[v.id]; });
    for(var k=0;k<add.length;k++){ var at=Math.min(pool.length, 3 + k*6); pool.splice(at, 0, add[k]); }
    return pool;
  };
  /* Series: one featured local series "Beyond YouTube: Vimeo, Dailymotion & Rumble" */
  M.SERIES_ID = "multi-providers";
  M.series = function(){
    return { id:M.SERIES_ID, title:"Beyond YouTube: Vimeo, Dailymotion & Rumble", channel:"JesusTV.app picks", row:"testimonies", ages:"13", vertical:false,
      poster:M.STARTER[0].thumb, desc:"Christian teaching and testimonies from Vimeo (BibleProject), Dailymotion and Rumble, played with each platform's official embed.",
      episodes:M.STARTER.map(function(v){ return { v:v.vidId, t:v.title, d:v.d||0, provider:v.provider, thumb:v.thumb, channel:v.author }; }) };
  };
  M.card = function(){ var s=M.series(); return { id:s.id, title:s.title, channel:s.channel, row:s.row, ages:s.ages, count:s.episodes.length, poster:s.poster, desc:s.desc, vertical:false }; };
  M.addToCatalog = function(){
    if(!window.Series || !Series.cat || !Series.cat.rows) return;
    Series.full[M.SERIES_ID] = M.series();
    if(!Series.cat.series.some(function(c){ return c.id===M.SERIES_ID; })) Series.cat.series.push(M.card());
    var row=null; Series.cat.rows.forEach(function(r){ if(r.key==="testimonies") row=r; });
    if(!row){ row={ key:"testimonies", title:"Testimonies", ids:[] }; Series.cat.rows.push(row); }
    if(row.ids.indexOf(M.SERIES_ID)<0) row.ids.unshift(M.SERIES_ID);
  };
})();
