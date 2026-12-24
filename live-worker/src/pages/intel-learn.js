/* TA-85: owner monitor page for the self-learning loop. The page shell has no data; the history loads only with the owner's admin password. */
export const INTEL_LEARN_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>JesusReels Intel Learning</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0d111b;color:#eef1f7;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overflow-wrap:anywhere;word-break:break-word}
main{max-width:720px;margin:0 auto;padding:14px}h1{font-size:19px;margin:4px 0 10px;color:#ffe082}h2{font-size:15px;margin:0 0 6px;color:#ffe082}
.card{background:#151a2a;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:12px;margin:0 0 12px}
label{display:block;margin-bottom:6px}input{width:100%;padding:10px;border-radius:8px;border:1px solid #3a4258;background:#0d111b;color:#fff;font-size:16px}
button{margin-top:8px;padding:9px 14px;border-radius:8px;border:1px solid rgba(245,197,66,.5);background:rgba(245,197,66,.18);color:#ffe494;font-weight:700;font-size:15px}
.muted{color:#aab2c5;font-size:13px}.pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;margin-right:6px}
.ai{background:rgba(46,160,67,.25);color:#8ff0a4}.rules{background:rgba(255,255,255,.12);color:#d0d7de}.kept{background:rgba(88,166,255,.22);color:#9cc7ff}
ul{margin:4px 0 8px;padding-left:18px}li{margin:2px 0;white-space:normal}.bad{color:#ff9a9c}.good{color:#9ff0b0}
</style></head><body><main>
<h1>JesusReels Intel Learning</h1>
<div class="card" id="login"><label for="tok">Owner admin password</label><input id="tok" type="password" autocomplete="current-password"><button id="go" type="button">Open history</button><p class="muted" id="msg"></p></div>
<div id="out"></div>
</main><script>
(function(){
var tok="";try{tok=sessionStorage.getItem("jr_intel_tok")||""}catch(e){}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function list(title,arr,cls){var w=el("div");w.appendChild(el("h2","",title+" ("+arr.length+")"));var ul=el("ul",cls);if(!arr.length)ul.appendChild(el("li","muted","None"));arr.forEach(function(x){ul.appendChild(el("li","",(x.title||"(title unavailable)")+" ["+x.id+"]"+(x.strength?" · strength "+x.strength:"")))});w.appendChild(ul);return w}
function when(s){try{return new Date(s).toLocaleString("en-PH",{timeZone:"Asia/Manila",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" PHT"}catch(e){return s}}
function render(d){var out=document.getElementById("out");out.innerHTML="";if(d.community){var c=d.community;out.appendChild(el("div","card","Community totals: Up "+(c.up|0)+" · Amen "+(c.amen|0)+" · Pray / This helped me "+((c.prayHelped!=null?c.prayHelped:(c.pray|0)+(c.helped|0))|0)))}var log=d.log||[];if(!log.length){out.appendChild(el("div","card","No learning runs recorded yet."));return}
log.forEach(function(r){var c=el("div","card");var h=el("div");var by=r.decidedBy||"rules";h.appendChild(el("span","pill "+(by==="ai"?"ai":by==="ai_kept"?"kept":"rules"),by==="ai"?"AI decided":by==="ai_kept"?"AI decision kept":"Fallback rules"));h.appendChild(el("b","",when(r.at)));c.appendChild(h);
c.appendChild(el("div","muted","Run "+(r.run||"?")+" · AI status: "+(r.aiStatus||"?")+" · AI calls today: "+(r.aiCallsToday||0)));
var w=r.weights||{};c.appendChild(el("div","","Weights: quality x"+(w.qualityW!=null?w.qualityW:"?")+", Series Intel x"+(w.seriesW!=null?w.seriesW:"?")));
if(r.rates)c.appendChild(el("div","muted","Rolling plays "+Math.round(r.rates.plays||0)+" · completion "+Math.round((r.rates.completion||0)*100)+"% · quick skips "+Math.round((r.rates.skip||0)*100)+"%"));
if(r.reason)c.appendChild(el("p","","AI reasoning: "+r.reason));
c.appendChild(list("Boosted",r.boost||[],"good"));c.appendChild(list("Demoted",r.demote||[],"bad"));out.appendChild(c)})}
function load(){var msg=document.getElementById("msg");msg.textContent="Loading…";fetch("/admin/api/intel-learn",{headers:{Authorization:"Bearer "+tok},cache:"no-store"}).then(function(r){if(r.status===503){msg.textContent="Locked: the admin password is not set on the server yet.";return null}if(r.status===401){msg.textContent="Wrong password.";return null}return r.json()}).then(function(d){if(!d)return;msg.textContent="";try{sessionStorage.setItem("jr_intel_tok",tok)}catch(e){}render(d)}).catch(function(){msg.textContent="Could not load. Try again."})}
document.getElementById("go").addEventListener("click",function(){tok=document.getElementById("tok").value.trim();if(tok)load()});
if(tok)load();
})();
<\/script></body></html>`;
