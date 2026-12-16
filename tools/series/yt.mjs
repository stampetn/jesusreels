// Research helper (box only, not shipped): reads public YouTube pages, no API key.
// node yt.mjs channel @handle | playlist PLID | oembed VIDEOID | search "query"
const UA = { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "Accept-Language": "en-US,en;q=0.9" };
export function initialData(html) {
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/) || html.match(/ytInitialData"\] = (\{[\s\S]*?\});/);
  return m ? JSON.parse(m[1]) : null;
}
export function walk(o, key, out = []) {
  if (!o || typeof o !== "object") return out;
  if (Array.isArray(o)) { for (const x of o) walk(x, key, out); return out; }
  for (const k of Object.keys(o)) { if (k === key) out.push(o[k]); walk(o[k], key, out); }
  return out;
}
const txt = (t) => !t ? "" : t.simpleText || t.content || (t.runs || []).map((r) => r.text).join("") || "";
export async function page(url) { const r = await fetch(url, { headers: UA }); return { status: r.status, html: await r.text() }; }
export async function channelPlaylists(handle) {
  const { html } = await page("https://www.youtube.com/" + handle + "/playlists");
  const d = initialData(html); if (!d) return [];
  const out = [];
  for (const l of walk(d, "lockupViewModel")) {
    if (l.contentType !== "LOCKUP_CONTENT_TYPE_PLAYLIST") continue;
    const title = l.metadata?.lockupMetadataViewModel?.title?.content || "";
    const badges = JSON.stringify(l.contentImage || {}).match(/"text":"([^"]*(?:video|episode|lesson)s?)"/i);
    out.push({ id: l.contentId, title, count: badges ? badges[1] : "" });
  }
  for (const p of walk(d, "gridPlaylistRenderer")) out.push({ id: p.playlistId, title: txt(p.title), count: txt(p.videoCountText) });
  return out;
}
export async function playlist(id) {
  const { status, html } = await page("https://www.youtube.com/playlist?list=" + id);
  const d = initialData(html); if (!d) return { status, items: [] };
  const hdr = walk(d, "playlistHeaderRenderer")[0];
  const meta = walk(d, "playlistMetadataRenderer")[0] || {};
  const owner = walk(d, "pageHeaderViewModel")[0];
  const items = walk(d, "playlistVideoRenderer").map((v) => ({ i: +txt(v.index), id: v.videoId, title: txt(v.title), sec: +v.lengthSeconds || 0, playable: v.isPlayable !== false, by: txt(v.shortBylineText) }));
  return { status, title: meta.title || txt(hdr?.title), desc: (meta.description || "").slice(0, 400), owner: items[0]?.by || "", total: (html.match(/"(\d[\d,]*) (?:videos|episodes)"/) || [])[1] || "", items };
}
export async function oembed(vid) {
  const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + vid), { headers: UA });
  return r.status;
}
export async function search(q) {
  const { html } = await page("https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&sp=EgIQAw%253D%253D");
  const d = initialData(html); if (!d) return [];
  const out = [];
  for (const l of walk(d, "lockupViewModel")) if (l.contentType === "LOCKUP_CONTENT_TYPE_PLAYLIST") {
    const m = l.metadata?.lockupMetadataViewModel; const s = JSON.stringify(m?.metadata || {});
    const ch = (s.match(/"content":"([^"]+)"/) || [])[1] || "";
    const badge = JSON.stringify(l.contentImage || {}).match(/"text":"([^"]*(?:video|episode|lesson)s?)"/i);
    out.push({ id: l.contentId, title: m?.title?.content || "", ch, count: badge ? badge[1] : "" });
  }
  for (const p of walk(d, "playlistRenderer")) out.push({ id: p.playlistId, title: txt(p.title), ch: txt(p.shortBylineText), count: p.videoCount });
  return out;
}
if (import.meta.url === "file://" + process.argv[1]) {
  const [cmd, arg] = process.argv.slice(2);
  const f = { channel: channelPlaylists, playlist, oembed, search }[cmd];
  const r = await f(arg);
  if (cmd === "playlist") { console.log(r.status, "|", r.title, "|", r.owner, "|", r.total, "| n=", r.items.length); for (const x of r.items.slice(0, 6)) console.log("  ", x.i, x.id, x.title, x.sec, x.playable ? "" : "UNPLAYABLE"); }
  else if (Array.isArray(r)) for (const x of r) console.log(x.id, "|", x.title, "|", x.ch || "", "|", x.count); else console.log(r);
}
