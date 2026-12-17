/* pip.js - Android Picture-in-Picture support (1.0.12).
 * Tells the native app (MainActivity, JS bridge JRNative) whether a video is playing and whether it is landscape,
 * so pressing Home enters PiP only while a video plays. Native calls JRPip.set(true/false) on PiP enter/exit.
 * While in PiP, body.pip-mode hides every overlay, nav and button so only the active video shows, and the
 * visibility/background pauses are skipped (the PiP window is visible). Leaving PiP to hidden pauses as before. */
(function(){
  var P = window.JRPip = { on: false };
  function nativeApp(){ try{ return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); }catch(e){ return false; } }
  function state(){
    var playing = false, landscape = false;
    try{
      if(window.Series && Series.player){ var S = Series.player; playing = !!S.playing && !document.hidden; landscape = !(S.s && S.s.vertical); return [playing, landscape]; }
      var vw = document.getElementById('v-watch');
      if(window.Watch && Watch.items && vw && vw.classList.contains('on')){
        var it = Watch.items[Watch.active];
        if(it && it.type === 'video'){ playing = !!it.playing && !it.userPaused && !Watch.bgPaused; landscape = !!(window.JRFull && JRFull.isLandscapeVideo(it.v)); }
      }
    }catch(e){}
    if(document.hidden && !P.on) playing = false;
    return [playing, landscape];
  }
  var last = '';
  function report(){
    if(!nativeApp() || !window.JRNative || !JRNative.setPlayback) return;
    var s = state(), key = s[0] + '|' + s[1];
    if(key === last) return; last = key;
    try{ JRNative.setPlayback(!!s[0], !!s[1]); }catch(e){}
  }
  setInterval(report, 500);
  P.state = state;
  function markActive(){
    document.querySelectorAll('.jr-pip-active').forEach(function(e){ e.classList.remove('jr-pip-active'); });
    if(window.Series && Series.player && Series.player.feed){ var sl = Series.player.feed.children[Series.player.i]; if(sl) sl.classList.add('jr-pip-active'); return; }
    if(window.Watch && Watch.items){ var it = Watch.items[Watch.active]; if(it && it.node) it.node.classList.add('jr-pip-active'); }
  }
  /* Keep the active slide in view when the window shrinks to the PiP size (slides are sized to the viewport). */
  function keepActive(){
    try{
      if(window.Series && Series.player && Series.player.feed){ var f = Series.player.feed; f.scrollTop = Series.player.i * f.clientHeight; return; }
      var f2 = document.getElementById('wfeed'); var a = document.querySelector('#wfeed .jr-pip-active');
      if(f2 && a) f2.scrollTop = a.offsetTop;
    }catch(e){}
  }
  window.addEventListener('resize', function(){ if(P.on){ markActive(); setTimeout(keepActive, 30); setTimeout(keepActive, 250); } });
  P.set = function(on){
    on = !!on; P.on = on;
    if(on){ markActive(); setTimeout(keepActive, 30); }
    document.body.classList.toggle('pip-mode', on);
    if(!on){
      document.querySelectorAll('.jr-pip-active').forEach(function(e){ e.classList.remove('jr-pip-active'); });
      /* Left PiP: if the page is hidden (PiP closed / screen off) pause now; if back in the app, keep playing. */
      if(document.hidden){
        try{ if(window.Watch) Watch.pauseForBackground('pip-exit'); }catch(e){}
        try{ if(window.Series && Series.player) Series.cmd('pauseVideo'); }catch(e){}
      }
    }
    try{ window.dispatchEvent(new CustomEvent('jr-pip', { detail: { on: on } })); }catch(e){}
  };
})();
