// Re-verifies every starter-feed seed (Cartoons + worship) with YouTube oEmbed: the video must exist and belong to an official channel.
import { readFileSync } from "node:fs";
const doc = JSON.parse(readFileSync(new URL("../../app/cartoons.json", import.meta.url), "utf8"));
let bad = 0;
for (const v of doc.userVideos || []) {
  if (v.provider !== "facebook") continue;
  const r = await fetch("https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(v.url) + "&show_text=false", { headers: { "User-Agent": "Mozilla/5.0 TampoApp/1.0" } });
  const t = await r.text(); const ok = r.ok && t.includes(v.vidId); if (!ok) bad++;
  console.log(ok ? "OK  " : "BAD ", "facebook", v.vidId, v.title);
}
for (const v of doc.videos) {
  const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + v.vidId));
  if (!r.ok) { bad++; console.log("FAIL", v.vidId, r.status); continue; }
  const d = await r.json(); const list = (v.channel === "cartoons" ? doc.official : doc.official.concat(doc.officialMain || [])).map((x) => x.toLowerCase()); const ok = list.includes(String(d.author_url).toLowerCase()) && String(d.author_url).toLowerCase() === v.authorUrl.toLowerCase();
  if (!ok) bad++; console.log(ok ? "OK  " : "BAD ", v.vidId, d.author_name, "-", d.title.slice(0, 60));
}
const total = doc.videos.length + (doc.userVideos || []).filter((v) => v.provider === "facebook").length;
console.log(total - bad + "/" + total + " verified");
process.exit(bad ? 1 : 0);
