import { readFileSync, writeFileSync } from "node:fs";
const f = new URL("../src/pages/pages.js", import.meta.url);
let s = readFileSync(f, "utf8");
const m = await import(f.href + "?x=" + Date.now());
writeFileSync(new URL("../src/pages/admin-old.txt", import.meta.url), m.ADMIN_HTML);
s = s.replace(/export const ADMIN_HTML\s*=[\s\S]*?\n(?=export|$)/, "");
let L = m.LANDING_HTML;
L = L.replace("<title>Tampo App - Healing together in His love</title>", "<title>Tampo - Grow with Jesus every day</title>")
  .replace(/content="Free Bible-based[^"]*"/, 'content="Free Bible-based daily lessons, a feelings check-in, family circles and curated Christian videos. No ads."')
  .replace('<meta property="og:title" content="Tampo App">', '<meta property="og:title" content="Tampo">')
  .replace("<h1>Tampo App</h1>", "<h1>Tampo</h1>")
  .replace("Healing together in His love<br><span class=\"mut\">Sama-samang paghilom sa pag-ibig Niya</span>", "Grow with Jesus, one small step a day<br><span class=\"mut\">Lumago kay Jesus, isang maliit na hakbang araw-araw</span>")
  .replace(/<ul>[\s\S]*?<\/ul>/, "<ul><li>3-5 minute daily Bible lessons with Tampo Buddy as your coach: Walk with Jesus, Feelings God's Way, Learn to Pray</li><li>Memory verse games, quizzes, streaks, XP and badges</li><li>The Tampo Meter: a quick daily feelings check-in that points you to the right verse and lesson</li><li>Family Circles: private groups to check in, pray and encourage each other</li><li>Watch: hand-picked Christian short videos (official TikTok and YouTube players) with Buddy quiz cards</li><li>A 13+ Healing Room to pray for one another</li><li>Free forever: lessons, verses and comfort. No ads.</li></ul>");
const out = s.replace(/export const LANDING_HTML\s*=\s*[\s\S]*?;\n/, "export const LANDING_HTML = " + JSON.stringify(L) + ";\n") +
  "\nexport function inviteHtml(code) {\n  const c = String(code).replace(/[^A-Z0-9]/g, \"\").slice(0, 6);\n  return " + JSON.stringify(L.split("<main")[0]) + ".replace(\"<title>Tampo - Grow with Jesus every day</title>\", \"<title>Join my Tampo family circle</title>\") + '<main style=\"text-align:center\">' + MASCOT + '<h1>Join my family circle</h1><p>Open <b>Tampo</b>, go to the <b>Circle</b> tab and enter this code:</p><p style=\"font-size:40px;font-weight:900;letter-spacing:.2em\">' + c + '</p><p class=\"mut\">Private circle for family and friends: check in, pray and encourage each other.</p><p><span class=\"pill\">Tampo on Google Play (coming soon)</span></p><p class=\"mut\"><a href=\"/\">About Tampo</a> · <a href=\"/privacy\">Privacy</a></p></main></body></html>';\n}\n";
writeFileSync(f, out);
console.log("pages ok", out.length);
