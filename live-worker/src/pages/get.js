/* /get: test-build download page (APK + web preview). Hand-written, not generated. */
export const GET_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#060a1a"><title>JesusReels - Get the test app</title><meta name="robots" content="noindex">
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;min-height:100vh;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#eef3ff;background:radial-gradient(120% 70% at 20% 0%,#16306a 0%,#0a1230 50%,#060a1a 100%);display:flex;justify-content:center;padding:28px 18px 40px}
main{width:100%;max-width:440px}.logo{width:88px;height:88px;border-radius:24px;display:block;margin:6px auto 14px;box-shadow:0 12px 32px rgba(0,0,0,.45)}
h1{margin:0;text-align:center;font-size:26px;letter-spacing:.02em}h1 b{color:#27d9ff}h1 i{font-style:normal;color:#ff8a1f}.tag{text-align:center;opacity:.75;margin:6px 0 22px}
.btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:18px 16px;border-radius:18px;font-size:18px;font-weight:800;text-decoration:none;color:#fff;background:linear-gradient(135deg,#ff7a1a,#ff3d2e);box-shadow:0 12px 28px rgba(255,80,30,.4)}
.btn:active{transform:scale(.98)}.btn.alt{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);box-shadow:none;font-size:16px;font-weight:700;margin-top:12px;padding:14px}
.ver{text-align:center;font-size:13px;opacity:.75;margin:10px 0 0;min-height:18px}
.card{margin-top:22px;padding:16px 18px;border-radius:20px;background:rgba(20,32,72,.6);border:1px solid rgba(255,255,255,.12)}
.card h2{margin:0 0 10px;font-size:16px}ol{margin:0;padding-left:20px;line-height:1.65}li{margin-bottom:4px}
.note{font-size:12.5px;opacity:.7;line-height:1.5;margin-top:14px;text-align:center}
</style></head><body><main>
<img class="logo" src="/app/icons/icon-192.png" alt="JesusReels">
<h1><b>JESUS</b><i>REELS</i></h1><div class="tag">Buddy Watch: watch with a purpose.</div>
<a class="btn" id="dl" href="/get/jesusreels.apk" download="jesusreels.apk">⬇️ Download JesusReels (test)</a>
<div class="ver" id="ver"></div>
<div class="card" style="border:2px solid #ffb36b"><p style="font-size:17px;font-weight:800;margin:0">New version: if the update won't install, uninstall the old JesusReels first, then install</p></div>
<div class="card"><h2>How to install or update</h2><p style="font-size:17px;font-weight:700">Tap Download, open jesusreels.apk, tap Update, then reopen the app.</p><ol>
<li>Tap <b>Download</b>, then open <b>jesusreels.apk</b> when it finishes (or find it in your Downloads / notification shade).</li>
<li>If Android asks, allow <b>Install unknown apps</b> for your browser, then go back.</li>
<li>Tap <b>Update</b> (or <b>Install</b> the first time). Your progress stays.</li>
<li><b>Reopen the app</b> and check <b>Build N</b> at the bottom of the <b>Me</b> tab.</li></ol></div>
<a class="btn alt" href="/app/">🌐 Or try it in your browser (no install)</a>
<p class="note">Test build for the owner and testers. Free, no ads. If your phone says the file might be harmful, that is Android's standard warning for apps installed outside Google Play.</p>
</main>
<script>fetch("/get/version.json",{cache:"no-store"}).then(function(r){return r.json()}).then(function(v){var d=v.date?new Date(v.date).toLocaleString("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"}):"";document.getElementById("ver").textContent="Version "+v.versionName+" (build "+v.versionCode+")"+(d?" · "+d+" PH time":"")+(v.notes?" · "+v.notes:"")}).catch(function(){});<\/script>
</body></html>`;
