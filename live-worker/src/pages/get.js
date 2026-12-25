/* GET /get — Download JesusReels Android APK page (dark-and-gold JesusReels branding). */
export const GET_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Download JesusReels — Free Christian Reels, Bible Stories &amp; Music</title>
<link rel="icon" type="image/png" href="/app/icons/icon-192.png">
<link rel="apple-touch-icon" href="/app/icons/icon-512.png">
<meta property="og:title" content="Download JesusReels">
<meta property="og:description" content="100% Free · No Ads · No Paywalls — Christian Reels, Bible Stories, Official Worship Music, Live Churches &amp; Live Watch Parties.">
<meta property="og:image" content="https://jesusreels.com/app/icons/icon-512.png">
<meta name="theme-color" content="#0a0b10">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:radial-gradient(ellipse at top,#161b2e 0%,#0a0b10 68%);color:#f3f5fa;padding:28px 16px 48px}
main{max-width:460px;margin:0 auto}
.logo{width:104px;height:104px;border-radius:24px;display:block;margin:0 auto 12px;box-shadow:0 12px 32px rgba(245,197,66,.28),0 0 0 2px rgba(245,197,66,.35)}
h1{text-align:center;margin:0 0 4px;font-size:30px;letter-spacing:-.5px}h1 b{color:#fff}h1 i{font-style:normal;color:#f5c542}
.tag{text-align:center;color:#ffe494;font-weight:700;font-size:15px;margin:0 0 18px}
.btn{display:block;width:100%;text-align:center;padding:16px 18px;border-radius:14px;background:linear-gradient(135deg,#f5c542,#e09f1f);color:#140e00;font-weight:800;font-size:17px;text-decoration:none;box-shadow:0 8px 24px rgba(245,197,66,.28)}
.btn.alt{background:rgba(255,255,255,.07);color:#f3f5fa;border:1px solid rgba(245,197,66,.32);box-shadow:none;margin-top:12px;font-size:15px;padding:13px}
.ver{text-align:center;font-size:13px;color:#b8c0d4;margin:10px 0 18px}
.card{background:rgba(255,255,255,.05);border:1px solid rgba(245,197,66,.2);border-radius:16px;padding:16px 18px;margin:14px 0}
.card h2{margin:0 0 8px;font-size:16px;color:#ffe494}
ol{margin:8px 0 0;padding-left:20px;line-height:1.65;font-size:14.5px;color:#d6dce9}
.note{font-size:12.5px;color:#9aa3b8;line-height:1.5;margin-top:14px;text-align:center}
.foot{margin-top:18px;font-size:13px;display:flex;gap:16px;justify-content:center;flex-wrap:wrap}.foot a{color:#ffe494;text-decoration:none}
</style></head><body><main>
<img class="logo" src="/app/icons/icon-512.png" alt="JesusReels">
<h1><b>JESUS</b><i>REELS</i></h1><div class="tag">100% Free · No Ads · No Paywalls</div>
<a class="btn" id="dl" href="/get/jesusreels.apk" download="jesusreels.apk">⬇ Download Android APK</a>
<div class="ver" id="ver"></div>
<a class="btn alt" href="/app/">▶ Watch Now in Browser (no install)</a>
<div class="card"><h2>How to install or update</h2><ol>
<li>Tap <b>Download Android APK</b>, then open <b>jesusreels.apk</b> when it finishes.</li>
<li>If Android asks, allow <b>Install unknown apps</b> for your browser, then go back.</li>
<li>Tap <b>Install</b> or <b>Update</b> — your saved list and profiles stay intact.</li></ol></div>
<p class="note">100% free, ad-free Christian Reels, Bible Stories, Official Worship Music, Live Churches &amp; Live Watch Parties. If Android mentions "unknown apps", that is its standard notice for direct APK installs outside Google Play.</p>
<div class="foot"><a href="/">Home</a><a href="/app/">Watch Now</a><a href="/privacy">Privacy Policy</a><a href="/rules">Rules</a></div>
</main>
<script src="/get/get.js"></script>
</body></html>`;

/* Build 1225g: /get version line, external so script-src needs no 'unsafe-inline'. */
export const GET_JS = "fetch(\"/get/version.json\",{cache:\"no-store\"}).then(function(r){return r.json()}).then(function(v){var d=v.date?new Date(v.date).toLocaleString(\"en-PH\",{timeZone:\"Asia/Manila\",dateStyle:\"medium\",timeStyle:\"short\"}):\"\";document.getElementById(\"ver\").textContent=\"Version \"+v.versionName+\" (build \"+v.versionCode+\")\"+(d?\" \u00b7 \"+d+\" PH time\":\"\")}).catch(function(){});";
