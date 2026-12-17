/* TA-23: Unlimited Amen engagement engine shared by Reels + Series (no 7x cap).
 * Every tap / press-and-hold pulse = +1 live combo, spring pop, escalating golden glow, faith particles that rise ONLY inside
 * a controls/caption host (overflow clipped, pointer-events:none, never over a player iframe), and milestone badges at
 * 10/25/50/100/250/500/1000x. Server sync is batched by the callers (~1.2 s throttle); Trending stays capped server-side. No vibration. */
(function(){
  var E = window.JREngage = {};
  E.MS = [[10,"🔥"],[25,"✨"],[50,"🙌"],[100,"👑"],[250,"💎"],[500,"🌟"],[1000,"🕊️"],[2500,"🏆"],[5000,"🌈"]];
  E.RX = { amen:["🙏","✝️","💛","✨"], pray:["🙏","✨","💛"], fire:["🔥","🔥","✨"], peace:["🕊️","✨","🕊️"], love:["💛","❤️","✨"], heart:["❤️","💛","✨"] };
  E.REACT = [["fire","🔥","Fire"],["peace","🕊️","Peace"],["love","💛","Love"]];
  E.fmt = function(n){ n=n||0; return n>=1e6?(Math.round(n/1e5)/10)+"M":n>=1e4?Math.round(n/1e3)+"K":n>=1e3?(Math.round(n/100)/10)+"K":String(n); };
  E.level = function(n){ return n>=100?5:n>=50?4:n>=25?3:n>=10?2:n>=1?1:0; };
  E.milestone = function(prev, n){ var hit=null; E.MS.forEach(function(m){ if(prev<m[0] && n>=m[0]) hit=m; });
    if(!hit && n>5000 && Math.floor(prev/1000)<Math.floor(n/1000)) hit=[Math.floor(n/1000)*1000,"🌟"]; return hit; };
  E.badge = function(m){ return m[1]+" "+E.fmt(m[0])+"×"; };
  E.setLevel = function(node, n){ if(!node) return; for(var i=1;i<=5;i++) node.classList.remove("jr-lv"+i); var l=E.level(n); if(l) node.classList.add("jr-lv"+l); };
  /* particles: host must be position:relative|absolute with overflow:hidden; x/y are host-relative px; rise is clamped to the host */
  E.particles = function(host, x, y, k, count, maxRise){ if(!host) return; var ic=E.RX[k]||E.RX.amen; host._jrPc=host._jrPc||0;
    var rise=Math.max(24, Math.min(maxRise||96, y-2));
    for(var i=0;i<count;i++){ if(host._jrPc>=28) return; host._jrPc++;
      (function(i){ var f=document.createElement("span"); f.className="jr-pt"; f.textContent=ic[(Math.random()*ic.length)|0];
        f.style.left=(x-10+(Math.random()*18-9)).toFixed(0)+"px"; f.style.top=(y-12).toFixed(0)+"px";
        f.style.setProperty("--dx",(Math.random()*36-18).toFixed(0)+"px"); f.style.setProperty("--rise",(-rise*(0.7+Math.random()*0.3)).toFixed(0)+"px");
        f.style.animationDelay=(i*55)+"ms"; f.style.fontSize=(15+Math.random()*8).toFixed(0)+"px"; host.appendChild(f);
        setTimeout(function(){ f.remove(); host._jrPc=Math.max(0,host._jrPc-1); },1250+i*55); })(i); } };
  /* combo bubble "12x" + milestone badge, both inside the host */
  E.combo = function(host, x, y, n, cls){ if(!host) return; var c=host.querySelector(":scope > .jr-combo"); if(!c){ c=document.createElement("div"); host.appendChild(c); }
    c.className="jr-combo jr-lv"+E.level(n)+(cls?" "+cls:""); c.textContent=E.fmt(n)+"×"; c.style.left=x+"px"; c.style.top=y+"px";
    c.classList.remove("go"); void c.offsetWidth; c.classList.add("go"); clearTimeout(c._t); c._t=setTimeout(function(){ c.remove(); },1000); };
  E.celebrate = function(host, m, x, y){ if(!host||!m) return; var b=document.createElement("div"); b.className="jr-ms"; b.textContent=E.badge(m);
    if(x!=null){ b.style.left=x+"px"; b.style.top=y+"px"; } host.appendChild(b); setTimeout(function(){ b.remove(); },1700);
    host.classList.remove("jr-cele"); void host.offsetWidth; host.classList.add("jr-cele"); clearTimeout(host._celT); host._celT=setTimeout(function(){ host.classList.remove("jr-cele"); },900); };
  E.springPop = function(btn){ if(!btn) return; btn.classList.remove("jr-pop"); void btn.offsetWidth; btn.classList.add("jr-pop"); };
  /* press-and-hold rapid fire: onPulse() every 160 ms after a 260 ms hold; returns a guard telling click handlers to skip */
  E.holdFire = function(btn, onPulse, onEnd){ var timer=null, tick=null, held=false, down=false;
    var stop=function(){ clearTimeout(timer); clearInterval(tick); tick=null; btn.classList.remove("jr-charging"); };
    btn.addEventListener("pointerdown",function(e){ if(e.button>0) return; down=true; held=false; stop();
      timer=setTimeout(function(){ if(!down) return; held=true; btn.classList.add("jr-charging"); onPulse(); tick=setInterval(onPulse,160); },260); });
    var end=function(){ if(!down) return; down=false; var was=held; stop(); if(was && onEnd) onEnd(); };
    btn.addEventListener("pointerup",end); btn.addEventListener("pointercancel",end); btn.addEventListener("pointerleave",function(){ if(down&&held) end(); });
    btn.addEventListener("contextmenu",function(e){ e.preventDefault(); });
    return { wasHeld:function(){ if(held){ held=false; return true; } return false; } }; };
})();
