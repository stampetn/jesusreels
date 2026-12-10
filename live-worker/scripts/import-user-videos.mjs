// Adds new links from /workspace/tampo/user-videos.txt to app/cartoons.json "userVideos" (pinned at the top of the starter feed).
// Resolves each link like the Worker does (TikTok/YouTube oEmbed, Facebook redirect/og:url). Verse + question must be hand-written after (review:true).
// Usage: node scripts/import-user-videos.mjs && node scripts/gen-core.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { parseVideoUrl, oembed, videoKey } from "../src/video.js";
const docPath = new URL("../../app/cartoons.json", import.meta.url);
const doc = JSON.parse(readFileSync(docPath, "utf8")); doc.userVideos = doc.userVideos || [];
const lines = readFileSync(new URL("../../user-videos.txt", import.meta.url), "utf8").split(/\s+/).filter((x) => /^https?:\/\//.test(x));
const have = new Set(doc.userVideos.concat(doc.videos).map((v) => v.provider + ":" + v.vidId));
let added = 0;
for (const link of lines) {
  const p = parseVideoUrl(link); if (!p) { console.log("SKIP unsupported", link); continue; }
  let m = null; try { m = await oembed(p, {}); } catch {}
  if (!m) { console.log("FAIL could not resolve/verify", link); continue; }
  if (have.has(videoKey(m))) { console.log("have", videoKey(m)); continue; }
  const id = "user_" + (m.provider === "facebook" ? "fb" : m.provider === "tiktok" ? "tt" : "yt") + m.vidId;
  doc.userVideos.push({ id, provider: m.provider, vidId: m.vidId, url: m.url, shareUrl: link, title: m.title, author: m.author, handle: m.handle, authorUrl: m.authorUrl, thumb: m.thumb, channel: "main", pinned: true, pinOrder: doc.userVideos.length, src: "user", caption: null, story: null, lesson: null, theme: "hope", verse: null, quiz: null, review: true, todo: "write verse + question" });
  have.add(videoKey(m)); added++; console.log("ADDED", id, m.title);
}
writeFileSync(docPath, JSON.stringify(doc, null, 1));
console.log(added + " added; " + doc.userVideos.length + " user videos total");
