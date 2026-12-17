/* Video helpers: TikTok, YouTube and public Facebook videos, official embeds only; metadata via oEmbed (TikTok/YouTube) or a light fetch (Facebook). No downloading or re-hosting. */
export function parseVideoUrl(u) {
  let url; try { url = new URL(String(u || "").trim()); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const h = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  if (h === "tiktok.com" || h === "vm.tiktok.com" || h === "vt.tiktok.com") {
    const m = url.pathname.match(/\/video\/(\d{8,25})/); if (m) return { provider: "tiktok", vidId: m[1], url: "https://www.tiktok.com" + url.pathname.split("?")[0] };
    if (h !== "tiktok.com") return { provider: "tiktok", short: true, url: url.toString() };
    return null;
  }
  if (FB_HOSTS.includes(h)) return parseFacebook(url, h);
  /* Dec 17f: Vimeo, Dailymotion (incl. dai.ly) and Rumble official links */
  if (h === "vimeo.com" || h === "player.vimeo.com") { const m = url.pathname.match(/(?:^\/|\/video\/|\/videos\/)(\d{6,12})(?:\/|$)/); if (m) return { provider: "vimeo", vidId: m[1], url: "https://vimeo.com/" + m[1] }; return null; }
  if (h === "dailymotion.com" || h === "geo.dailymotion.com" || h === "dai.ly") { let m = h === "dai.ly" ? url.pathname.match(/^\/([a-z0-9]{5,10})/i) : url.pathname.match(/\/video\/([a-z0-9]{5,10})/i); const q = url.searchParams.get("video"); if (!m && q && /^[a-z0-9]{5,10}$/i.test(q)) m = [0, q]; if (m) return { provider: "dailymotion", vidId: m[1], url: "https://www.dailymotion.com/video/" + m[1] }; return null; }
  if (h === "rumble.com") { const m = url.pathname.match(/^\/(embed\/)?(v[a-z0-9]{4,12})(?:-|\/|$)/i); if (m) return { provider: "rumble", vidId: m[1] ? m[2] : "", page: m[1] ? "" : url.toString().split("#")[0], url: url.toString().split("#")[0] }; return null; }
  if (h === "youtube.com" || h === "youtu.be" || h === "youtube-nocookie.com") {
    const id = h === "youtu.be" ? url.pathname.slice(1).split("/")[0] : (url.searchParams.get("v") || (url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1]);
    if (id && /^[\w-]{11}$/.test(id)) return { provider: "youtube", vidId: id, url: "https://www.youtube.com/watch?v=" + id };
  }
  return null;
}

/* Test hook: in ENVIRONMENT=dev with DEV_FAKE_OEMBED=1, skip the network (local tests run offline). */
export async function oembed(p, env) {
  if (env && env.ENVIRONMENT === "dev" && env.DEV_FAKE_OEMBED === "1") {
    if (p.provider === "facebook" && !p.vidId) { const m = p.url.match(/\/(?:share\/[vr]\/|fb\.watch\/)([\w-]+)/); const id = "9" + String([...(m ? m[1] : "x")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1e9, 7)).padStart(9, "0"); p = Object.assign({}, p, { vidId: id, url: "https://www.facebook.com/reel/" + id }); }
    if (!p.vidId) return null;
    if (p.provider === "facebook") return { provider: "facebook", vidId: p.vidId, url: p.url, title: "Facebook video", author: "", handle: "", authorUrl: "", thumb: "" };
    return { provider: p.provider, vidId: p.vidId, url: p.url, title: "Test video " + p.vidId, author: "Test Creator", handle: "@testcreator", authorUrl: p.provider === "tiktok" ? "https://www.tiktok.com/@testcreator" : "https://www.youtube.com/@testcreator", thumb: "" };
  }
  if (p.provider === "facebook") {
    const q = await resolveFacebook(p); if (!q) return null;
    /* light check: the public embed plugin must answer (no token needed); we read only the og:title if present */
    let title = "Facebook video";
    try { const r = await fetch(fbEmbed(q.url), { headers: { "User-Agent": "Mozilla/5.0 JesusReelsApp/1.0" } }); if (r.status >= 400) return null; const t = (await r.text()).slice(0, 60000); const m = t.match(/<title>([^<]{1,160})<\/title>/i); if (m && !/facebook|log in|error/i.test(m[1])) title = m[1].trim(); } catch { return null; }
    return { provider: "facebook", vidId: q.vidId, url: q.url, title: title.slice(0, 160), author: "", handle: "", authorUrl: "", thumb: "" };
  }
  if (p.provider === "vimeo" || p.provider === "dailymotion" || p.provider === "rumble") {
    const api = p.provider === "vimeo" ? "https://vimeo.com/api/oembed.json?url=" : p.provider === "dailymotion" ? "https://www.dailymotion.com/services/oembed?url=" : "https://rumble.com/api/Media/oembed.json?url=";
    const r = await fetch(api + encodeURIComponent(p.provider === "vimeo" ? p.url : p.url), { headers: { "User-Agent": "JesusReelsApp/1.0 (+curated-watch)" } });
    if (!r.ok) return null;
    const d = await r.json();
    let vidId = p.vidId;
    if (p.provider === "rumble" && !vidId) { const m = String(d.html || "").match(/rumble\.com\/embed\/([a-z0-9]{5,12})/i); if (!m) return null; vidId = m[1]; }
    if (!vidId) return null;
    const safe = (x) => (typeof x === "string" && /^https:\/\//.test(x) ? x.slice(0, 400) : "");
    return { provider: p.provider, vidId, url: p.provider === "rumble" ? "https://rumble.com/embed/" + vidId + "/" : p.url, title: String(d.title || "").slice(0, 160), author: String(d.author_name || "").slice(0, 80), handle: "", authorUrl: safe(d.author_url), thumb: safe(d.thumbnail_url) };
  }
  const api = p.provider === "tiktok" ? "https://www.tiktok.com/oembed?url=" + encodeURIComponent(p.url) : "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(p.url);
  const r = await fetch(api, { headers: { "User-Agent": "JesusReelsApp/1.0 (+curated-watch)" } });
  if (!r.ok) return null;
  const d = await r.json();
  if (p.provider === "tiktok" && !p.vidId) { if (d.embed_product_id) p.vidId = String(d.embed_product_id); else return null; }
  if (!p.vidId) return null;
  const handle = p.provider === "tiktok" && d.author_url ? "@" + String(d.author_url).split("@").pop().replace(/\/$/, "") : (d.author_name || "");
  const safeHttps = (s) => (typeof s === "string" && /^https:\/\//.test(s) ? s.slice(0, 400) : "");
  return {
    provider: p.provider, vidId: p.vidId,
    url: p.provider === "tiktok" && d.author_url ? String(d.author_url).replace(/\/$/, "") + "/video/" + p.vidId : p.url,
    title: String(d.title || "").slice(0, 160), author: String(d.author_name || "").slice(0, 80), handle: String(handle).slice(0, 60),
    authorUrl: safeHttps(d.author_url), thumb: safeHttps(d.thumbnail_url)
  };
}
export const videoKey = (v) => v.provider + ":" + v.vidId;

/* ---------- Facebook ----------
 * Accepted: facebook.com/reel/<id>, /watch/?v=<id>, /<page>/videos/<id>, /share/v/<x>, /share/r/<x>, fb.watch/<x>.
 * Meta oEmbed needs an app token, so we skip it: short/share links are resolved server-side by following redirects
 * (a light fetch, no body download) and normalized to https://www.facebook.com/reel/<id> or /watch/?v=<id>. */
const FB_HOSTS = ["facebook.com", "web.facebook.com", "mbasic.facebook.com", "fb.watch", "fb.com"];
function fbNorm(url) {
  const p = url.pathname.replace(/\/+$/, "");
  let m = p.match(/^\/reel\/(\d{6,25})$/); if (m) return { kind: "reel", id: m[1] };
  if (p === "/watch" || p === "/watch/") { const id = url.searchParams.get("v"); if (id && /^\d{6,25}$/.test(id)) return { kind: "watch", id }; }
  m = p.match(/^\/[\w.\-]{1,80}\/videos\/(?:[\w.\-]+\/)?(\d{6,25})$/); if (m) return { kind: "watch", id: m[1] };
  m = p.match(/^\/video\.php$/); if (m) { const id = url.searchParams.get("v"); if (id && /^\d{6,25}$/.test(id)) return { kind: "watch", id }; }
  return null;
}
function fbCanon(n) { return n.kind === "reel" ? "https://www.facebook.com/reel/" + n.id : "https://www.facebook.com/watch/?v=" + n.id; }
function parseFacebook(url, h) {
  if (h === "fb.watch") { const code = url.pathname.slice(1).split("/")[0]; return /^[\w-]{4,20}$/.test(code) ? { provider: "facebook", short: true, url: "https://fb.watch/" + code + "/" } : null; }
  const n = fbNorm(url); if (n) return { provider: "facebook", vidId: n.id, url: fbCanon(n) };
  const m = url.pathname.match(/^\/share\/(v|r)\/([\w-]{4,40})\/?$/);
  if (m) return { provider: "facebook", short: true, url: "https://www.facebook.com/share/" + m[1] + "/" + m[2] + "/" };
  return null;
}
/* Follows up to 5 redirects with manual redirect handling, only ever to Facebook hosts. */
export async function resolveFacebook(p) {
  if (p.vidId) return p;
  let cur = p.url;
  for (let i = 0; i < 5; i++) {
    let r; try { r = await fetch(cur, { method: "GET", redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) JesusReelsApp/1.0", "Accept": "text/html" } }); } catch { return null; }
    let loc = r.headers.get("Location");
    if (!loc && r.ok) { const html = (await r.text()).slice(0, 400000); const m = html.match(/property="og:url" content="([^"]+)"/) || html.match(/rel="canonical" href="([^"]+)"/); loc = m ? m[1].replace(/&amp;/g, "&") : null; }
    else { try { r.body && r.body.cancel(); } catch {} }
    if (!loc) return null;
    let u; try { u = new URL(loc, cur); } catch { return null; }
    const h = u.hostname.toLowerCase().replace(/^www\.|^m\./, "");
    if (h === "facebook.com" && u.pathname.startsWith("/login")) { const next = u.searchParams.get("next"); if (next) { try { u = new URL(next); } catch { return null; } } else return null; }
    const hh = u.hostname.toLowerCase().replace(/^www\.|^m\./, "");
    if (!FB_HOSTS.includes(hh)) return null;
    const n = fbNorm(u); if (n) return { provider: "facebook", vidId: n.id, url: fbCanon(n) };
    cur = u.toString();
  }
  return null;
}
export function fbEmbed(url) { return "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(url) + "&show_text=false&autoplay=false&allowfullscreen=true"; }
