import { isCuratedOut, cleanTitle, isDirectLinkBlocked, directLinkGuardJs } from "./curation.js";   /* Build 1231c */
/**
 * Tampo backend - one Worker (workers.dev, free plan, SQLite Durable Objects):
 *   GET  /  /privacy  /rules  /c/<CODE>       landing, privacy policy, rules, circle invite page
 *   GET  /admin                                 admin page (token kept in that page's localStorage only)
 *   *    /admin/api/*                           admin JSON API (Authorization: Bearer ADMIN_TOKEN)
 *   GET  /room/<name>/ws                        Healing Room (public, 13+) WebSocket   -> HealingRoom DO
 *   POST /circle/api/create                     create a private family circle         -> FamilyCircle DO
 *   GET  /circle/<CODE>/ws                      circle WebSocket (members only)
 *   GET  /watch/api/feed | POST submit | POST report | GET mine   curated Watch feed  -> WatchHub DO
 *   POST /watch/api/vote {did[:profile],id,dir} | GET /watch/api/votes   TA-25 community Upvote/Downvote
 *   POST /watch/api/social|react|takeaway|treport   Buddy reaction counts (real) + short takeaways
 *   GET  /health
 */
import { HealingRoom } from "./room.js";
import { FamilyCircle, newCode, CODE_RE, uidOf } from "./circle.js";
import { WatchHub } from "./watch.js";
import { parseVideoUrl, oembed } from "./video.js";
import { validateNick, cleanText, hasBad, findBlocked } from "./moderation.js";
import { LANDING_HTML, RULES_HTML, inviteHtml } from "./pages/pages.js";
import { ADMIN_HTML } from "./pages/admin.js";
import { PRIVACY_HTML } from "./pages/privacy.js";
import { ROBOTS_TXT, SITEMAP_XML, LLMS_TXT, ABOUT_HTML, CHANNELS_HTML, FIX_ALGO_HTML } from "./pages/seo.js";
import { GET_HTML, GET_JS } from "./pages/get.js";
import { ADMIN_JS } from "./pages/admin-page.js";   /* Build 1225g */
import { buildTrending } from "./trending.js";
const trendCache = new Map();
import { runIngest, faithIntent, norm as normQ, KIDS_CHANNELS, AI_MUSIC_RE } from "./ingest.js";
import { discoverLiveChurches } from "./livechurches.js";
import { isAttackVideoObj } from "./attack.js";   /* TA-55: no attack / callout / drama videos */

/* Build 1231f: kids content is kept out of adult feeds on the server, so older Play app bundles are fixed too. */
const KIDS_RE_1231F = /for kids|kids?|kid'?s|children'?s|nursery|minno|superbook|veggie ?tales|bible songs for kids|toddler|preschool|saddleback kids|listener kids|cedarmont|slugs (?:&|and|n) bugs|good news guys|god'?s greenhouse|lifekids|beginners bible|crossroads kids|chosen adventures|little lights|holy sprouts|jingle jacqui/i;
function isKidsItem1231f(v) {
  if (!v || typeof v !== "object") return false;
  if (v.kids === true || v.kidCurated === true || v.madeForKids === true || v.audience === "kids" || v.channel === "cartoons") return true;
  const who = [v.author, v.a, v.channel && v.channel !== "main" ? "" : "", v.handle, v.series, v.channelTitle].filter((x) => typeof x === "string").join(" ");
  const t = [v.title, v.t].filter((x) => typeof x === "string").join(" ");
  return KIDS_RE_1231F.test(who) || KIDS_RE_1231F.test(t);
}
function dropKids1231f(arr) { return Array.isArray(arr) ? arr.filter((v) => !isKidsItem1231f(v)) : arr; }
function wantsKids1231f(url, payload) {
  try {
    if (url && (url.searchParams.get("kids") === "1" || /^(kids|family)$/i.test(url.searchParams.get("profile") || "") || url.searchParams.get("audience") === "kids")) return true;
    if (payload && (payload.kids === 1 || payload.kids === "1" || payload.kids === true || /^(kids|family)$/i.test(String(payload.profile || "")))) return true;
  } catch {}
  return false;
}
const dropAttacks = (arr) => Array.isArray(arr) ? arr.filter((v) => !isAttackVideoObj(v) && !isCuratedOut(v)).map((v) => (v && typeof v.title === "string" ? Object.assign({}, v, { title: cleanTitle(v.title) }) : v)) : arr;   /* Build 1231c: + blocklist, title cleanup */
import { buildPulse } from "./pulse.js";
import { handleCommunity } from "./community.js";   /* TA-66 */
import { ingestForSearch, liveChristianSearch, creatorLive, topicOf, ARTIST_QUERY_RE, COOKING_OFFTOPIC_RE, OFFICIAL_MUSIC_CH } from "./searchlive.js";
import { smartSearch, smartMore } from "./searchai.js";   /* TA-32: AI-smart dynamic Search */
import { handleSeriesApi, handleTrendsApi, runSeriesCron, seriesAdmin, churchSubmit, churchSubmissions, creatorSeries, searchSeries } from "./series.js";
import { refreshFilipinoPack, getFilipinoPack, refreshDialectPack } from "./filipino.js";   /* TA-69 */
import { runIntelLearn } from "./intellearn.js";
import { shareMeta } from "./sharemeta.js";   /* TA-89: real title/channel + upcoming-live state for shared ?v= links */   /* TA-85 */
import { runPushSend, runMomentAndSundayPush } from "./pushsend.js";   /* TA-86 follow-up: push sender, off until VAPID secrets exist */
import { INTEL_LEARN_HTML } from "./pages/intel-learn.js";   /* TA-85: owner monitor page (data behind ADMIN_TOKEN) */
const SERIES_CRON = "30 1,7,13,19 * * *";   /* must match wrangler.toml [triggers] */
const PHASE2_ENABLED = true;    /* Phase 2 ON (Dec 16 2026): trusted-channel auto-ingest + faith-intent search */
export { HealingRoom, FamilyCircle, WatchHub, parseVideoUrl };

const SEC = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY", "Strict-Transport-Security": "max-age=31536000; includeSubDomains", "Permissions-Policy": "camera=(), geolocation=()" };
/* Security audit (Dec 25, 2026): CSP for the static worker pages (welcome, privacy, rules). They load only same-origin icons and inline styles. */
const PAGE_CSP = "default-src 'none'; img-src 'self' data:; script-src https://static.cloudflareinsights.com; style-src 'unsafe-inline'; connect-src 'self' https://cloudflareinsights.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
/* Security audit (Dec 25, 2026): CSP for /v/<id> share pages (inline styles + official YouTube nocookie embed). */
const SHARE_CSP = "default-src 'none'; img-src 'self' data: https:; script-src https://static.cloudflareinsights.com; style-src 'unsafe-inline'; frame-src https://www.youtube.com https://www.youtube-nocookie.com; connect-src 'self' https://cloudflareinsights.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
/* TA-50 (?v=1218j): security headers for the /app/* bundle. CSP allows the official YouTube IFrame API + embeds, inline styles/scripts
 * used by index.html and the offline inline-SVG QR, and data:/blob: images. Build 1225g: no 'unsafe-inline' in script-src (the early feed
 * preload is the external app/jr-feed-preload.js) and no *.workers.dev in connect-src (web and APK API calls go to jesusreels.com or same-origin). */
const APP_CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://s.ytimg.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://jesusreels.com https://www.jesusreels.com https://www.youtube.com https://www.youtube-nocookie.com https://*.youtube.com https://*.ytimg.com https://*.googlevideo.com https://*.google.com https://cloudflareinsights.com",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
  "media-src 'self' blob: data: https://*.googlevideo.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join("; ");
const APP_SEC = { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN", "Referrer-Policy": "strict-origin-when-cross-origin", "Strict-Transport-Security": "max-age=31536000; includeSubDomains", "Content-Security-Policy": APP_CSP };
function isAdminReq(req, env) { return !!env.ADMIN_TOKEN && safeEq(req.headers.get("Authorization") || "", "Bearer " + env.ADMIN_TOKEN); }
function html(s, extra) { return new Response(s, { headers: Object.assign({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "Content-Security-Policy": PAGE_CSP }, SEC, extra || {}) }); }
function allowedOrigins(env) { return (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim()).filter(Boolean); }
function originOk(req, env) { const o = req.headers.get("Origin"); const l = allowedOrigins(env); return !o || l.includes("*") || l.includes(o); }
function cors(req, env) {
  const o = req.headers.get("Origin") || ""; const list = allowedOrigins(env);
  const ok = list.includes("*") || list.includes(o);
  const out = { "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
  if (ok) out["Access-Control-Allow-Origin"] = list.includes("*") ? "*" : o;
  return out;
}
const json = (b, s, h) => new Response(JSON.stringify(b), { status: s || 200, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, h || {}) });
function safeEq(a, b) { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const ROOM_RE = /^[a-z0-9-]{1,24}$/;
const DID_RE = /^[a-f0-9]{32,64}$/;
function roomAllowed(env, name) { return ROOM_RE.test(name) && (env.ROOMS || "main").split(",").map((s) => s.trim()).includes(name); }
const roomStub = (env, name) => env.ROOM.get(env.ROOM.idFromName(name || "main"));
const watchStub = (env) => env.WATCH.get(env.WATCH.idFromName("global"));
const circleStub = (env, code) => env.CIRCLE.get(env.CIRCLE.idFromName("c:" + code));
async function call(stub, path, body) { const r = await stub.fetch(new Request("https://do" + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined })); let j = {}; try { j = await r.json(); } catch {} return { status: r.status, j }; }
async function readJson(req, max) {
  const lim = max || 4096;
  if (Number(req.headers.get("Content-Length") || 0) > lim) return null;
  try {
    const buf = await req.arrayBuffer();
    if (buf.byteLength > lim) return null;
    return JSON.parse(new TextDecoder().decode(buf));
  } catch { return null; }
}

/* simple per-isolate rate limit for HTTP writes (DOs enforce the real limits) */
const hits = new Map();
function tooFast(key, cap, ms) { const t = Date.now(); const l = (hits.get(key) || []).filter((x) => t - x < ms); l.push(t); hits.set(key, l); if (hits.size > 5000) hits.clear(); return l.length > cap; }

async function sha256Hex(s) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, "0")).join(""); }
/* Static files: served from this worker's own assets when present; otherwise (the "jr" worker) read from the
 * tampo-live worker through the OLD service binding, so both hosts serve the same files without copying them. */
async function assetFetch(env, req) {
  const r = typeof req === "string" ? new Request(req) : req;
  if (env.ASSETS) { const a = await env.ASSETS.fetch(r.clone()); if (a.status !== 404 || !env.OLD) return a; }
  if (env.OLD) {
    const u = new URL(r.url); let pth = u.pathname;
    /* 1.0.11: /app/ and /app/index.html are served by the assets layer as /app/ (index.html 307s to /app/), so request the path as-is. */
    const a = await env.OLD.fetch(new Request("https://jr-internal.assets" + pth + u.search, { method: "GET", redirect: "manual", headers: { "X-JR-Internal": "1" } }));
    if (a.status >= 300 && a.status < 400 && (pth.endsWith("/") || pth.endsWith("/index.html"))) return env.OLD.fetch(new Request("https://jr-internal.assets" + (pth.endsWith("/index.html") ? pth.slice(0, -10) : pth) + u.search, { method: "GET", headers: { "X-JR-Internal": "1" } }));   /* 1.0.11: refetch the directory path, never index.html (that looped) */
    return a;
  }
  return new Response("not found", { status: 404 });
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url); const path = url.pathname.replace(/\/+$/, "") || "/";
    /* Old workers.dev address: browser visits move to jesusreels.com (same path + query).
     * Only page navigations are redirected, so app updates and internal file reads keep working. */
    if (url.hostname === "tampo-live.vumda.workers.dev" && req.headers.get("X-JR-Internal") !== "1" && (req.method === "GET" || req.method === "HEAD") && url.pathname !== "/.well-known/assetlinks.json" && !url.pathname.startsWith("/_dl/")) {
      const dest = (req.headers.get("Sec-Fetch-Dest") || "").toLowerCase();
      const mode = (req.headers.get("Sec-Fetch-Mode") || "").toLowerCase();
      const accept = req.headers.get("Accept") || "";
      const isPage = dest === "document" || mode === "navigate" || (dest === "" && mode === "" && accept.includes("text/html"));
      if (isPage) {
        const loc = "https://jesusreels.com" + url.pathname + url.search;
        return new Response(null, { status: 301, headers: { Location: loc, "Cache-Control": "no-cache" } });
      }
    }
    /* TA-50: HTTP -> HTTPS 301 fallback (Cloudflare "Always Use HTTPS" is also on for jesusreels.com). Internal service-binding reads use https. */
    if (url.protocol === "http:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1" && req.headers.get("X-JR-Internal") !== "1") {
      const loc = "https://" + url.host + url.pathname + url.search;
      return new Response(null, { status: 301, headers: [["Location", loc], ["Cache-Control", "no-cache"], ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"]] });
    }
    /* Old address: tampo-live.vumda.workers.dev permanently moves to jr.vumda.workers.dev (same path + query).
     * GET/HEAD -> 301. Other methods -> 308 so old installs keep POST bodies. WebSockets are proxied (they cannot follow redirects).
     * /.well-known/assetlinks.json is served here too, so old shared links can still verify App Links.
     * Internal reads from the jr worker (service binding, host jr-internal.assets) are not redirected. */
    if (url.hostname === "tampo-live.vumda.workers.dev" && req.headers.get("X-JR-Internal") !== "1" && url.hostname !== "jr-internal.assets" && url.pathname !== "/.well-known/assetlinks.json" && !url.pathname.startsWith("/_dl/")) {
      const loc = "https://jr.vumda.workers.dev" + url.pathname + url.search;
      if ((req.headers.get("Upgrade") || "").toLowerCase() === "websocket" && env.JR) return env.JR.fetch(new Request(loc, req));
      const m = req.method === "GET" || req.method === "HEAD" ? 301 : 308;
      return new Response(null, { status: m, headers: { Location: loc, "Cache-Control": "no-cache", "Access-Control-Allow-Origin": "*" } });
    }
    /* Old workers.dev address: browser visits move to jesusreels.com (same path + query).
     * Only page navigations are redirected, so the Android app can still fetch updates from this host. */
    if (url.hostname === "jr.vumda.workers.dev" && req.headers.get("X-JR-Internal") !== "1" && (req.method === "GET" || req.method === "HEAD") && url.pathname !== "/.well-known/assetlinks.json") {
      const dest = (req.headers.get("Sec-Fetch-Dest") || "").toLowerCase();
      const mode = (req.headers.get("Sec-Fetch-Mode") || "").toLowerCase();
      const accept = req.headers.get("Accept") || "";
      const isPage = dest === "document" || mode === "navigate" || (dest === "" && mode === "" && accept.includes("text/html"));
      if (isPage) {
        const loc = "https://jesusreels.com" + url.pathname + url.search;
        return new Response(null, { status: 301, headers: { Location: loc, "Cache-Control": "no-cache" } });
      }
    }
    if (url.hostname === "www.jesusreels.com" && req.headers.get("X-JR-Internal") !== "1") {
      const loc = "https://jesusreels.com" + url.pathname + url.search;
      const st = req.method === "GET" || req.method === "HEAD" ? 301 : 308;
      return new Response(null, { status: st, headers: { Location: loc, "Cache-Control": "public, max-age=3600" } });
    }
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req, env) });
    if (path === "/jr8f4a2c9e7b1d6f0a3c5e8b2d4f6a1c.txt") {
      return new Response("jr8f4a2c9e7b1d6f0a3c5e8b2d4f6a1c", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
    }
    /* TA-86 item 11: people who open jesusreels.com/ go straight into a playing Reel (/app/?land=1 skips "Who's watching?").
     * Search engines and link-preview crawlers still get the welcome page at /, so its title, description and canonical stay indexed.
     * /welcome always serves the welcome page for people too. The welcome page stays in LANDING_HTML unchanged. */
    if (path === "/welcome") return html(LANDING_HTML);
    if (path === "/") {
      const ua = req.headers.get("User-Agent") || "";
      const bot = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|telegram|preview|embed|curl|wget|python-requests|google-inspectiontool|lighthouse|chrome-lighthouse|apis-google|mediapartners|feedfetch|validator/i.test(ua);
      if (bot || (req.method !== "GET" && req.method !== "HEAD")) return html(LANDING_HTML);
      const q = new URLSearchParams(url.search); q.set("land", "1");
      return new Response(null, { status: 302, headers: { Location: "/app/?" + q.toString(), "Cache-Control": "no-store", Vary: "User-Agent" } });
    }
    if (path === "/invite") return Response.redirect(url.origin + "/", 302);
    if (path === "/live") return new Response(null, { status: 302, headers: { Location: "/app/?tab=live", "Cache-Control": "no-store" } });   /* Build 1231e: old /live links open TV CH 1 Live Church */
    if (path === "/robots.txt") return new Response(ROBOTS_TXT, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
    if (path === "/sitemap.xml") return new Response(SITEMAP_XML, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
    if (path === "/llms.txt") return new Response(LLMS_TXT, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
    if (path === "/about" || path === "/about/") return new Response(ABOUT_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
    if (path === "/channels" || path === "/channels/") return new Response(CHANNELS_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
    if (path === "/fix-your-algorithm" || path === "/fix-your-algorithm/") return new Response(FIX_ALGO_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=1800" } });
    if (path === "/privacy") return html(PRIVACY_HTML);
    /* Test-build hosting: the APK + version.json live in Workers static assets under /_dl/ (see scripts/ship-test.sh); /app/ is the web preview (assets). Always the latest build. */
    if (path === "/get/get.js") return new Response(GET_JS, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" } });   /* Build 1225g */
    if (path === "/get") return html(GET_HTML, { "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; base-uri 'none'" });
    if (path === "/get/jesusreels.apk" || path === "/get/version.json") {
      if (!env.ASSETS && !env.OLD) return json({ error: "not_available" }, 404);
      const vr = await assetFetch(env, new Request(url.origin + "/_dl/version.json"));
      if (!vr.ok) return json({ error: "not_found" }, 404);
      if (path.endsWith(".json")) return new Response(vr.body, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, max-age=0", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" } });
      /* The APK is stored as small static-asset parts (apk.partNN.bin) and streamed back as one file, always the latest build. */
      const v = await vr.json(); const n = v.apkParts | 0, size = v.apkSize | 0;
      if (!n || !size) return json({ error: "not_found" }, 404);
      const h = { "Content-Type": "application/vnd.android.package-archive", "Content-Disposition": 'attachment; filename="jesusreels.apk"', "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Content-Length": String(size) };
      if (req.method === "HEAD") return new Response(null, { status: 200, headers: h });
      const fl = new FixedLengthStream(size);
      ctx.waitUntil((async () => {
        const w = fl.writable.getWriter();
        try {
          for (let i = 0; i < n; i++) {
            const p = await assetFetch(env, new Request(url.origin + "/_dl/apk.part" + String(i).padStart(v.partPad || 2, "0") + ".bin"));
            if (!p.ok) throw new Error("part " + i);
            const rd = p.body.getReader();
            for (;;) { const { done, value } = await rd.read(); if (done) break; await w.write(value); }
          }
          await w.close();
        } catch (err) { try { await w.abort(err); } catch {} }
      })());
      return new Response(fl.readable, { status: 200, headers: h });
    }
    if (path === "/rules") return html(RULES_HTML);
    if (path === "/.well-known/assetlinks.json") {
      return new Response(JSON.stringify([{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: "com.vumda.jr", sha256_cert_fingerprints: ["19:6D:77:10:BA:A5:6E:4B:08:AB:C3:2A:BF:9A:16:10:BF:DA:BE:F4:FB:91:65:0D:40:73:A1:ED:E7:95:A8:19"] } }]), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });
    }
    if (path.startsWith("/v/")) {
      const id = decodeURIComponent(path.slice(3)).slice(0, 40);
      if (isDirectLinkBlocked(id)) return Response.redirect(url.origin + "/app/?v=Sffx1q3kW88", 302);   /* Jan 1 2027: blocklisted share pages go to the app unavailable state */
      const r = /^[\w-]{4,40}$/.test(id) ? await call(watchStub(env), "/video", { id }) : { j: null };
      const v = r.j && r.j.ok ? r.j.video : null;
      const esc = (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      const origin = url.origin;
      const title = v ? (v.title || "JesusTV.app") : "JesusTV.app";
      let verse = "";
      if (v && v.reaction && v.reaction.ref) verse = v.reaction.ref + (v.reaction.quote && v.reaction.quote.en ? ' "' + v.reaction.quote.en + '"' : "");
      const img = v && v.thumb ? v.thumb : origin + "/app/icons/icon-512.png";
      const play = v && v.provider === "youtube" ? "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(v.vidId) + "?playsinline=1&rel=0" : "";
      const page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>' + esc(title) + ' · JesusTV.app</title>' +
        '<meta property="og:site_name" content="JesusTV.app"><meta property="og:type" content="video.other"><meta property="og:title" content="' + esc(title) + '">' +
        '<meta property="og:description" content="' + esc(verse || "Watch faith-filled videos on JesusTV.app.") + '"><meta property="og:image" content="' + esc(img) + '">' +
        '<meta property="og:url" content="' + esc(origin + "/v/" + id) + '"><meta name="twitter:card" content="summary_large_image">' +
        '<link rel="icon" href="/app/icons/icon-192.png">' +
        '<style>body{margin:0;background:#0d1f45;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}' +
        '.brand{display:flex;align-items:center;gap:8px;margin:18px 0 10px;font-weight:800;letter-spacing:.3px}.brand img{width:34px;height:34px;border-radius:50%}' +
        '.card{width:min(420px,92vw);background:rgba(255,255,255,.05);border:1px solid rgba(232,190,97,.35);border-radius:20px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.35)}' +
        '.media{position:relative;aspect-ratio:9/16;max-height:62vh;background:#000 center/cover no-repeat}.media iframe{position:absolute;inset:0;width:100%;height:100%;border:0}' +
        '.info{padding:14px 16px}.info h1{font-size:18px;margin:0 0 8px;line-height:1.3}.verse{color:#f1c86b;font-weight:600;font-size:15px;line-height:1.4;text-shadow:0 1px 4px rgba(0,0,0,.5)}' +
        '.btn{display:block;text-align:center;margin:14px 16px 18px;padding:14px;border-radius:999px;background:linear-gradient(135deg,#f3cf7a,#d9a441);color:#0d1f45;font-weight:800;text-decoration:none;font-size:17px}' +
        '.sub{color:rgba(255,255,255,.7);font-size:13px;margin:0 0 24px;text-align:center}</style></head><body>' +
        '<div class="brand"><img src="/app/icons/icon-192.png" alt=""><span>JesusTV.app</span></div>' +
        '<div class="card"><div class="media" style="background-image:url(\'' + esc(img) + '\')">' + (play ? '<iframe src="' + esc(play) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>' : "") + '</div>' +
        '<div class="info"><h1>' + esc(v ? title : "This video is no longer available") + '</h1>' + (verse ? '<div class="verse">📖 ' + esc(verse) + '</div>' : "") + '</div>' +
        '<a class="btn" href="/get">Get JesusTV.app</a></div>' +
        '<p class="sub">Watch with a purpose. Christian videos, the Bible and daily encouragement.</p>' +
        (v ? '<p class="sub"><a style="color:#f1c86b" href="/app/index.html?v=' + encodeURIComponent(id) + '">Watch in your browser</a></p>' : "") +
        '</body></html>';
      return new Response(page, { status: v ? 200 : 404, headers: Object.assign({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60", "Content-Security-Policy": SHARE_CSP }, SEC) });
    }
    if (path === "/health") return json({ ok: true, ai: !!env.XAI_API_KEY, verify: !!env.PLAY_SA_JSON });
    if (path === "/admin/admin.js") return new Response(ADMIN_JS, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" } });   /* Build 1225g */
    if (path === "/admin") return html(ADMIN_HTML, { "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'unsafe-inline'; img-src https: data:; connect-src 'self' https://cloudflareinsights.com" });
    const ci = path.match(/^\/c\/([A-Za-z0-9]{6})$/);
    if (ci) return html(inviteHtml(ci[1].toUpperCase()), { "Cache-Control": "no-store" });

    /* ---------- Healing Room ---------- */
    const m = path.match(/^\/room\/([a-z0-9-]+)\/ws$/);
    if (m) {
      if (!roomAllowed(env, m[1])) return new Response("unknown room", { status: 404 });
      if (!originOk(req, env)) return new Response("origin not allowed", { status: 403 });
      return roomStub(env, m[1]).fetch(req);
    }

    /* ---------- Family circles ---------- */
    const cw = path.match(/^\/circle\/([A-Z0-9]{6})\/ws$/);
    if (cw) {
      if (!CODE_RE.test(cw[1])) return new Response("bad code", { status: 404 });
      if (!originOk(req, env)) return new Response("origin not allowed", { status: 403 });
      return circleStub(env, cw[1]).fetch(req);
    }
    if (path === "/circle/api/create" && req.method === "POST") {
      const h = cors(req, env); if (!originOk(req, env)) return json({ error: "origin" }, 403, h);
      const ip = req.headers.get("CF-Connecting-IP") || "local"; if (tooFast("cc|" + ip, 5, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
      const b = await readJson(req); if (!b || !DID_RE.test(b.did || "")) return json({ ok: false, error: "bad_device" }, 400, h);
      const nv = validateNick(String(b.nick || "")); if (!nv.ok) return json({ ok: false, error: nv.code }, 400, h);
      let name = cleanText(String(b.name || ""), 30); if (!name || hasBad(name) || findBlocked(name)) name = "Family";
      const uid = await uidOf(b.did);
      for (let i = 0; i < 6; i++) {
        const code = newCode(); const r = await call(circleStub(env, code), "/init", { code, name, uid, nick: nv.nick });
        if (r.status === 200 && r.j.ok) return json({ ok: true, code, name, link: url.origin + "/c/" + code }, 200, h);
      }
      return json({ ok: false, error: "try_again" }, 503, h);
    }
    const cinfo = path.match(/^\/circle\/api\/info\/([A-Z0-9]{6})$/);
    if (cinfo) { const h = cors(req, env); if (!CODE_RE.test(cinfo[1])) return json({ ok: false }, 404, h); const r = await call(circleStub(env, cinfo[1]), "/info"); return json(r.j, r.j.ok ? 200 : 404, h); }

    /* ---------- Watch (curated feed + community submissions) ---------- */
    if (path.startsWith("/watch/api/")) {
      const h = cors(req, env); if (!originOk(req, env)) return json({ error: "origin" }, 403, h);
      const op = path.slice("/watch/api/".length);
      if (op === "push/vapid" && req.method === "GET") return json({ ok: true, publicKey: env.VAPID_PUBLIC_KEY || "" }, 200, h);
      if (op === "push/subscribe" && req.method === "POST") { const b = await req.json().catch(() => ({})); const r = await call(watchStub(env), "/push/subscribe", b); return json(r.j, r.status, h); }
      if (op === "push/unsubscribe" && req.method === "POST") { const b = await req.json().catch(() => ({})); const r = await call(watchStub(env), "/push/unsubscribe", b); return json(r.j, r.status, h); }
      if (op === "push/run" && req.method === "POST") { const tok = req.headers.get("x-admin-token") || ""; if (!env.ADMIN_TOKEN || tok !== env.ADMIN_TOKEN) return json({ ok: false, error: "unauthorized" }, 401, h); const b = await req.json().catch(() => ({})); const res = await runMomentAndSundayPush(env, { stub: watchStub(env), cron: b.cron || SERIES_CRON, forceKind: b.kind || "moment", liveChurches: b.liveChurches || null }); return json(res, 200, h); }
      /* TA-86 item 11 add-on: web push. Public VAPID key only; the private key (VAPID_PRIVATE_KEY) is never sent. Not configured -> ok:false, and the app never asks for notification permission. */
      if (op === "push/key" && req.method === "GET") return json(env.VAPID_PUBLIC_KEY ? { ok: true, key: env.VAPID_PUBLIC_KEY } : { ok: false, error: "push_not_configured" }, 200, h);
      if (op === "push/subscribe" && req.method === "POST") {
        if (!env.VAPID_PUBLIC_KEY) return json({ ok: false, error: "push_not_configured" }, 503, h);
        const ip = req.headers.get("CF-Connecting-IP") || "local"; if (tooFast("push|" + ip, 10, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pb = await readJson(req, 4096); if (!pb) return json({ ok: false, error: "bad_json" }, 400, h);
        const r = await call(watchStub(env), "/push/sub", { sub: pb.sub, standalone: !!pb.standalone, kids: !!pb.kids, tz: typeof pb.tz === "string" ? pb.tz : "", remove: !!pb.remove });
        return json(r.j, r.status, h);
      }
      if (op === "church-submit" && req.method === "POST") { const ip = req.headers.get("CF-Connecting-IP") || "local"; if (tooFast("cs|" + ip, 5, 3600000)) return json({ ok: false, error: "slow_down", message: "Too many submissions. Please try again later." }, 429, h); if (Number(req.headers.get("Content-Length") || 0) > 4096) return json({ ok: false, error: "too_large" }, 413, h); const [jb, st] = await churchSubmit(req, env); return json(jb, st, h); }
      if (op === "tv/ping" && req.method === "POST") {
        const ua = req.headers.get("User-Agent") || "";
        const isQa = url.searchParams.get("qa") === "1" || /HeadlessChrome|Playwright|Puppeteer/i.test(ua);
        if (isQa) return json({ ok: true, ignored: true }, 200, h);
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("tv|" + ip, 120, 60000)) return json({ ok: false, error: "rate_limited" }, 429, h);
        const body = await readJson(req, 16384);
        if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "bad_json" }, 400, h);
        /* Analytics only: always overwrite any country sent by the client. Never store the IP address. */
        const rawCountry = String((req.cf && req.cf.country) || "").toUpperCase();
        const country = /^[A-Z0-9]{2}$/.test(rawCountry) ? rawCountry : "XX";
        const events = Array.isArray(body.events) ? body.events.slice(0, 40) : (body.ch ? [body] : []);
        const cleaned = events.filter(e => e && typeof e === "object").map(e => {
          const out = { ch: String(e.ch || "").trim().slice(0, 20), name: typeof e.name === "string" ? e.name.slice(0, 80) : "" };
          for (const k of ["tunes", "seconds", "mins", "flipIn", "flipOut", "leaves", "skips", "amens", "shares"]) {
            if (e[k] !== undefined) out[k] = e[k];
          }
          return out;
        });
        const r = await call(watchStub(env), "/tv/ping", { qa: false, country, events: cleaned });
        return json(r.j || { ok: true }, r.status || 200, h);
      }
      if (op === "stats/today" && req.method === "GET") {
        const ua = req.headers.get("User-Agent") || "";
        const isQa = url.searchParams.get("qa") === "1" || url.searchParams.get("test") === "1" || /HeadlessChrome|Playwright|Puppeteer/i.test(ua);
        const cc = isQa ? "" : ((req.cf && req.cf.country) || "");
        const r = await call(watchStub(env), "/stats/today", { country: cc, qa: isQa });
        return json(r.j || { ok: false }, r.status || 200, Object.assign({}, h, { "Cache-Control": "no-store" }));
      }
      if (op === "tv/stats" && req.method === "GET") {
        const tok = req.headers.get("X-Admin-Token") || url.searchParams.get("token") || "";
        if (!env.ADMIN_TOKEN || tok !== env.ADMIN_TOKEN) return json({ ok: false, error: "unauthorized" }, 401, h);
        const days = encodeURIComponent(url.searchParams.get("days") || "7");
        const r = await watchStub(env).fetch("https://do/tv/stats?days=" + days);
        return json(await r.json().catch(() => ({ ok: false })), r.status, h);
      }
      if (op === "creator" && req.method === "GET" && url.searchParams.get("ch")) {
        const ch = encodeURIComponent(url.searchParams.get("ch") || "");
        const sv = encodeURIComponent(url.searchParams.get("v") || "");
        const r = await watchStub(env).fetch("https://do/creator?ch=" + ch + "&v=" + sv);
        return json(await r.json().catch(() => ({ ok: false })), r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=300" }));
      }
      if (op === "creator" && req.method === "GET") {   /* Dec 17: all videos + series by one creator (More from [Creator] sheet) */
        const name = String(url.searchParams.get("name") || "").slice(0, 80), handle = String(url.searchParams.get("handle") || "").slice(0, 80), channelId = String(url.searchParams.get("channelId") || "").slice(0, 30);
        const [r, series] = await Promise.all([call(watchStub(env), "/creator", { name, handle, channelId }), creatorSeries(env, { name, handle, channelId }).catch(() => [])]);
        const out = Object.assign({ ok: true, name, videos: [], series: [] }, r.j || {}, { series: series || [] });
        /* Dec 17g: never an (almost) empty sheet. Fewer than 6 local videos -> blend this creator's live YouTube Shorts; plus "Related" =
         * topic-matched Christian videos (local search + live) and matching Series parts. ?title= gives the topic, ?id= is excluded. */
        try {
          const curId = String(url.searchParams.get("id") || ""), curVid = String(url.searchParams.get("vid") || "");
          const notCur = (v) => v && v.id !== curId && (!curVid || v.vidId !== curVid || v.clip);
          if ((out.videos || []).filter(notCur).length < 6 && name) {
            const live = await creatorLive(name, ctx, out.channelId || channelId, handle).catch(() => []); const have = new Set((out.videos || []).map((v) => v.vidId));
            out.videos = (out.videos || []).concat(live.filter((v) => !have.has(v.vidId))); out.liveCreator = live.length;
          }
          const topic = String(url.searchParams.get("topic") || "") || topicOf(url.searchParams.get("title") || "");
          if (url.searchParams.has("title") || url.searchParams.has("topic")) {
            const [loc, live, ser] = await Promise.all([call(watchStub(env), "/search", { q: topic }).catch(() => null), liveChristianSearch(topic, ctx, 0, env).catch(() => []), searchSeries(env, topic).catch(() => [])]);
            const seen = new Set((out.videos || []).map((v) => v.vidId + (v.clip ? ":" + v.clip.start : ""))); if (curVid) seen.add(curVid);
            const rel = [];
            for (const v of [].concat(((loc && loc.j && loc.j.results) || []).filter((v) => v.match !== false), ser, live)) { const k = v.vidId + (v.clip ? ":" + v.clip.start : ""); if (!v || !v.vidId || seen.has(k) || v.id === curId) continue; seen.add(k); rel.push(v); if (rel.length >= 24) break; }
            out.related = rel; out.topic = topic;
          }
        } catch (e) { out.relatedError = "unavailable"; }
        out.videos = dropAttacks(out.videos); if (Array.isArray(out.related)) out.related = dropAttacks(out.related);   /* TA-55 */
        return json(out, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=300" }));
      }
      if (op === "trends" && req.method === "GET") return handleTrendsApi(env, url, h, ctx);   /* TA-20: Daily (24h) / Weekly (7d) Trends */
      if (op === "series" || op.startsWith("series/")) {
        const sr = await handleSeriesApi(req, env, url, op, h, json, ctx);
        if (wantsKids1231f(url) || !sr.ok) return sr;   /* Build 1231f: kids series stay for the Kids profile */
        try {
          const sb = await sr.json();
          if (sb && typeof sb === "object") {
            const kidsCard = (x) => x && (x.audience === "kids" || isKidsItem1231f({ title: x.title, author: x.channel, kids: x.kids }));
            if (Array.isArray(sb.series)) {
              const bad = new Set(sb.series.filter(kidsCard).map((x) => x.id));
              sb.series = sb.series.filter((x) => !bad.has(x.id));
              if (Array.isArray(sb.rows)) sb.rows = sb.rows.map((r) => Object.assign({}, r, { ids: (r.ids || []).filter((id) => !bad.has(id)) })).filter((r) => (r.ids || []).length);
              if (sb.hero && bad.has(typeof sb.hero === "string" ? sb.hero : sb.hero.id)) sb.hero = null;
              if (Array.isArray(sb.top)) sb.top = sb.top.filter((x) => !bad.has(typeof x === "string" ? x : x && x.id));
            }
            if (Array.isArray(sb.clips)) sb.clips = sb.clips.filter((c) => !isKidsItem1231f({ title: c.t, author: c.channel, series: c.series }));
            if (sb.series && !Array.isArray(sb.series) && kidsCard(sb.series)) return json({ ok: false, error: "not_found" }, 404, h);
          }
          const hh = new Headers(sr.headers); hh.delete("Content-Length");
          return new Response(JSON.stringify(sb), { status: sr.status, headers: hh });
        } catch { return sr; }
      }   /* Series screen (series.js) */
      if (PHASE2_ENABLED && op === "search" && req.method === "GET") {
        { const sip = req.headers.get("CF-Connecting-IP") || "local"; if (tooFast("srch|" + sip, 90, 60000)) return json({ ok: false, error: "slow_down", results: [] }, 429, Object.assign({}, h, { "Retry-After": "30" })); }   /* TA-50: per-IP search limit */
        const q = String(url.searchParams.get("q") || "").slice(0, 60);
        const nq = normQ(q);
        if (!nq) return json({ ok: true, results: [], mode: "empty", q }, 200, h);
        const page = Math.max(0, Math.min(8, parseInt(url.searchParams.get("page") || "0", 10) || 0));
        if (page > 0) {   /* Dec 17g: endless live Christian results while the user swipes (page 1..8, 2 more query variations each) */
          let more = await liveChristianSearch(nq, ctx, page, env).catch(() => []);
          more = await smartMore(nq, page, more).catch(() => more);
          return json({ ok: true, q, page, results: dropAttacks(more), more: page < 8 }, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=600" }));
        }
        const intent = await faithIntent(env, nq);
        const mapped = intent && intent.key !== "default" && ["leaders", "identity"].includes(intent.key);
        let r = await call(watchStub(env), "/search", { q: nq, intent });
        let ing = null;
        const direct = (r.j && r.j.directCount) || 0;
        const stale = !r.j || !r.j.lastIngest || Date.now() - r.j.lastIngest > 6 * 3600000;
        const plan = r.j && r.j.plan;
        const want = plan ? 8 : 6;
        if (!mapped && direct < want && stale && url.searchParams.get("nofill") !== "1") {
          try { ing = await ingestForSearch(env, (r.j && r.j.q) || nq, {}); } catch (e) { ing = { error: "unavailable" }; }
          r = await call(watchStub(env), "/search", { q: nq, intent });
        }
        const out = Object.assign(r.j || {}, { q });
        /* Dec 17: fewer than 6 genuine local matches -> add live Christian YouTube results for this query (cached 1 h, no AI, no API quota),
         * and drop the unrelated "related faith videos" filler so results stay about what the user typed. */
        try {
          let localDirect = (out.results || []).filter((v) => v.match);
          if (true) {   /* Dec 17g: ALWAYS blend live Christian YouTube results (not only under 6 local matches); more pages via ?page= */
            const live = await liveChristianSearch(nq, ctx, 0, env);
            const seriesHits = await searchSeries(env, nq).catch(() => []);
            const seen = new Set(localDirect.map((v) => v.vidId));
            const extra = seriesHits.concat(live).filter((v) => { if (seen.has(v.vidId + (v.clip ? ":" + v.clip.start : ""))) return false; seen.add(v.vidId + (v.clip ? ":" + v.clip.start : "")); return true; });
            if (/deliver/.test(nq)) {   /* prefer deliverance prayer & testimony over lectures */
              const good = /\b(pray\w*|testimon\w*|set free|freed?|freedom|healed|healing|deliver(ed|ance))\b/i, lecture = /\b(lecture|sermon|teaching|bible study|explained|what is|podcast|ep(isode)?\.? ?\d+)\b/i;
              const sc = (v) => (good.test(v.title || "") ? 2 : 0) - (lecture.test(v.title || "") ? 2 : 0);
              localDirect = localDirect.slice().sort((a, b) => sc(b) - sc(a)); extra.sort((a, b) => sc(b) - sc(a));
            }
            if (extra.length) {
              out.results = localDirect.concat(extra).slice(0, 80); out.more = true;
              out.directCount = out.results.length; out.directIds = localDirect.map((v) => v.id);
              out.mode = "direct"; out.live = live.length; out.seriesHits = seriesHits.length;
            }
          } else if (localDirect.length) {
            const seriesHits = await searchSeries(env, nq).catch(() => []);
            const ids = new Set(localDirect.map((v) => v.vidId));
            out.results = localDirect.concat(seriesHits.filter((v) => !ids.has(v.vidId)));
          }
          if (/deliver/.test(nq) && Array.isArray(out.results) && out.results.length > 1) {
            const good = /\b(pray\w*|testimon\w*|set free|freed?|freedom|healed|healing|delivered)\b/i, lecture = /\b(lecture|sermon|teaching|bible study|explained|what is|podcast|episode)\b/i;
            const sc = (v) => (good.test(v.title || "") ? 2 : 0) - (lecture.test(v.title || "") ? 2 : 0);
            out.results = out.results.map((v, i) => ({ v, i, s: sc(v) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.v);
          }
        } catch (e) { out.liveError = "unavailable"; }
        try { await smartSearch(env, ctx, nq, out); } catch (e) { out.smartError = "unavailable"; }   /* TA-32 */
        if (ing) out.ingested = { candidates: ing.candidates, checked: ing.checked, added: ing.saved && ing.saved.added ? ing.saved.added.length : 0, error: ing.error };
        if (Array.isArray(out.results)) {
          const isArt = ARTIST_QUERY_RE.test(nq);
          const musicOrFaith = /\b(jesus|christ|christian\w*|god|bible|worship|music|song|band|rock|metal|concert|album|vevo|john cooper|praise|gospel|sermon|church|prayer|faith)\b/i;
          out.results = dropAttacks(out.results).filter((v) => {
            if (!v || !String(v.author || "").trim()) return false;
            const hay = (v.title || "") + " " + (v.author || "");
            if (COOKING_OFFTOPIC_RE.test(hay)) return false;
            if (isArt && !OFFICIAL_MUSIC_CH.test(hay) && !musicOrFaith.test(hay)) return false;
            return true;
          });
          if (Array.isArray(out.directIds)) { const keep = new Set(out.results.map((v) => v.id)); out.directIds = out.directIds.filter((id) => keep.has(id)); }
        }   /* TA-55 + TA-64 */
        return json(out, 200, h);
      }
      if (PHASE2_ENABLED && op === "suggest" && req.method === "GET") {
        const q = normQ(String(url.searchParams.get("q") || "").slice(0, 60));
        const data = await call(watchStub(env), "/suggest", { q });
        return json(data.j || { ok: true, suggestions: [] }, 200, h);
      }
      /* Build 9: a client that could not play a Facebook/TikTok embed reports it; the item is hidden so it is not served again. Per-IP limited. */
      if (op === "video" && req.method === "GET") { const r = await call(watchStub(env), "/video", { id: String(url.searchParams.get("id") || "").slice(0, 40) }); if (r.status === 404) return json({ ok: false, video: null }, 200, h);   /* Build 1231e: unknown ids are a normal "not found", not a console 404 */ return json(r.j, r.status, h); }
      if (op === "unplayable" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "0";
        if (tooFast("up|" + ip, 20, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const ub = (await readJson(req, 2048)) || {};
        const ipk = (await sha256Hex("unplayable|" + (env.ADMIN_TOKEN || "jr") + "|" + ip)).slice(0, 16);   /* TA-50: anonymous distinct-reporter key */
        const r = await call(watchStub(env), "/unplayable", { id: String(ub.id || "").slice(0, 40), ipk });
        return json(r.j, r.status, h);
      }
      if (op === "filipino" && req.method === "GET") {   /* TA-69: cron-refreshed Filipino pack additions */
        const fp = await getFilipinoPack(env);
        return json(fp, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=600" }));
      }
      if (op === "filipino/refresh" && req.method === "GET") {   /* TA-69: one-time manual refresh check (same job the 6-hour crons run) */
        /* Security audit (Dec 25, 2026): this reruns the cron refresh jobs (many YouTube fetches + DO writes). Admin only; locked while ADMIN_TOKEN is unset. */
        if (!env.ADMIN_TOKEN) return json({ ok: false, error: "admin_disabled" }, 503, Object.assign({}, h, { "Cache-Control": "no-store" }));
        if (!isAdminReq(req, env)) return json({ ok: false, error: "unauthorized" }, 401, Object.assign({}, h, { "Cache-Control": "no-store" }));
        const fr = await refreshFilipinoPack(env, {});
        fr.dialects = await refreshDialectPack(env).catch(() => ({ ok: false, error: "refresh_failed" }));
        return json(fr, 200, Object.assign({}, h, { "Cache-Control": "no-store" }));
      }
      /* TA-89: shared-link metadata (title, channel, upcoming/live/unavailable). Short edge cache; upcoming re-checked every minute. */
      if (op === "share-meta" && req.method === "GET") {
        const sid = String(url.searchParams.get("id") || "").trim();
        if (!/^[A-Za-z0-9_-]{11}$/.test(sid)) return json({ ok: false, error: "bad_id" }, 400, h);
        if (isDirectLinkBlocked(sid)) return json({ ok: true, id: sid, state: "unavailable", blocked: true }, 200, Object.assign({}, h, { "Cache-Control": "no-store" }));   /* Jan 1 2027: blocklisted ids are never offered to a direct link */
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("sm|" + ip, 60, 600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const cache = caches.default;
        const cKey = new Request("https://jr-cache.internal/watch/api/share-meta?v=2&id=" + sid);
        const hit = await cache.match(cKey);
        if (hit) { const rh = new Headers(hit.headers); for (const [k, v] of Object.entries(h)) rh.set(k, v); return new Response(hit.body, { status: 200, headers: rh }); }
        const meta = await shareMeta(sid);
        const resp = json(meta, 200, Object.assign({}, h, { "Cache-Control": meta.state === "upcoming" || meta.state === "live" ? "public, max-age=60" : "public, max-age=600" }));
        if (meta.state !== "unknown" && (meta.title || meta.state === "unavailable")) ctx.waitUntil(cache.put(cKey, resp.clone()).catch(() => {}));
        return resp;
      }
      if (op === "live-churches" && req.method === "GET") {
        const cache = caches.default;
        const cKey = new Request("https://jr-cache.internal/watch/api/live-churches?v=1218z");
        const hit = await cache.match(cKey);
        if (hit) {
          const rh = new Headers(hit.headers);
          for (const [k, v] of Object.entries(h)) rh.set(k, v);
          return new Response(hit.body, { status: 200, headers: rh });
        }
        const data = await discoverLiveChurches(env);
        const resp = json(data, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=600" }));
        ctx.waitUntil(cache.put(cKey, resp.clone()).catch(() => {}));
        return resp;
      }
      /* TA-44 (?v=1218e): Free, 5-min edge-cached "Live & Trending Today" Daily Pulse */
      if (op === "community" || op.startsWith("community/")) { const ip = req.headers.get("CF-Connecting-IP") || "local"; if (req.method === "POST" && tooFast("cp|" + ip, 12, 600000)) return json({ ok: false, error: "rate_limited", message: "Please wait a few minutes and try again." }, 429, h); const r = await handleCommunity(req, env, url, op, h, json); if (r) return r; return json({ ok: false, error: "not_found" }, 404, h); }   /* TA-66 */
      if (op === "pulse" && req.method === "GET") {
        const cache = caches.default;
        const cKey = new Request("https://jr-cache.internal/watch/api/pulse?v=1218l");
        const hit = await cache.match(cKey);
        if (hit) {
          const rh = new Headers(hit.headers);
          for (const [k, v] of Object.entries(h)) rh.set(k, v);
          return new Response(hit.body, { status: 200, headers: rh });
        }
        const data = await buildPulse(env);
        const resp = json(data, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=300" }));
        ctx.waitUntil(cache.put(cKey, resp.clone()).catch(() => {}));
        return resp;
      }
      if (op === "trending" && req.method === "GET") {
        const lang = url.searchParams.get("lang") === "en" ? "en" : "tl";
        const cached = trendCache.get(lang);
        if (cached && Date.now() - cached.t < 30 * 60000) return json(cached.d, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=900" }));
        const data = await call(watchStub(env), "/trending/data", {});
        const out = buildTrending((data && data.j) || {}, new Date(Date.now() + 8 * 3600000));
        trendCache.set(lang, { t: Date.now(), d: out });
        return json(out, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=900" }));
      }
      if (op === "signals" && req.method === "POST") {   /* learning feed: anonymous batched events { events: [{ t, id, p?, s?, done? }] } */
        if (tooFast("sig|" + (req.headers.get("CF-Connecting-IP") || "local"), 60, 600000)) return json({ ok: false }, 429, h);
        const sb = await readJson(req, 8192); if (!sb || !Array.isArray(sb.events)) return json({ ok: false }, 400, h);
        const evs = sb.events.slice(0, 50).map((e) => ({ t: String(e && e.t || "").slice(0, 10), id: String(e && e.id || "").slice(0, 40), p: typeof (e && e.p) === "number" ? e.p : undefined, s: e && e.s ? String(e.s).slice(0, 60) : undefined, done: !!(e && e.done) }));
        const r = await call(watchStub(env), "/learn/put", { events: evs });
        return json({ ok: !!(r.j && r.j.ok) }, 200, h);
      }
      if (op === "feed" && req.method === "GET") {
        const r = await call(watchStub(env), "/feed");
        if (r.j && Array.isArray(r.j.videos)) {
          r.j.videos = dropAttacks(r.j.videos);   /* TA-55 */
          if (!wantsKids1231f(url)) r.j.videos = dropKids1231f(r.j.videos);   /* Build 1231f */
          const lim = parseInt(url.searchParams.get("limit") || "0", 10);
          if (lim > 0 && lim < r.j.videos.length) {
            const vids = r.j.videos.slice(0, lim);
            const ids = new Set(vids.map((x) => x.id));
            const trimMap = (m) => { if (!m || typeof m !== "object") return m; const o = {}; for (const k of ids) if (k in m) o[k] = m[k]; return o; };
            r.j = Object.assign({}, r.j, { videos: vids, popular: trimMap(r.j.popular), lq: trimMap(r.j.lq), partial: true });
          }
        }
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=60" }));
      }
      if (op === "more" && (req.method === "GET" || req.method === "POST")) {
        /* TA-136: On-the-fly personalized tall Reels refill (/watch/api/more?did=&seen=&taste=&profile=&lane=&limit=) */
        let payload = {};
        if (req.method === "POST") {
          payload = (await readJson(req, 32768)) || {};
        } else {
          payload = {
            did: url.searchParams.get("did") || "",
            seen: url.searchParams.get("seen") || "",
            keep: url.searchParams.get("keep") || "",
            taste: url.searchParams.get("taste") || "",
            lane: url.searchParams.get("lane") || "foryou",
            profile: url.searchParams.get("profile") || "adult",
            limit: parseInt(url.searchParams.get("limit") || "24", 10) || 24,
          };
        }
        const r = await call(watchStub(env), "/more", payload);
        if (r.j && Array.isArray(r.j.videos)) r.j.videos = dropAttacks(r.j.videos);
        if (r.j && Array.isArray(r.j.videos) && !wantsKids1231f(url, payload)) r.j.videos = dropKids1231f(r.j.videos);   /* Build 1231f */
        return json(r.j || { ok: false, videos: [] }, r.status || 200, Object.assign({}, h, { "Cache-Control": "no-store" }));
      }
      if (op === "mine" && req.method === "GET") {
        const did = url.searchParams.get("did") || ""; if (!DID_RE.test(did)) return json({ error: "bad_device" }, 400, h);
        const r = await call(watchStub(env), "/mine", { uid: await uidOf(did) }); return json(r.j, r.status, h);
      }
      if (op === "searchlog") {   /* anonymous: body is only { term, results }; no device id accepted or stored */
        if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, h);
        const sb = await readJson(req, 1024); if (!sb || typeof sb.term !== "string") return json({ ok: false, error: "bad_request" }, 400, h);
        const ip = req.headers.get("CF-Connecting-IP") || "0";
        if (tooFast("sl|" + ip, 30, 600000)) return json({ ok: true, logged: false }, 429, h);
        const salt = env.ADMIN_TOKEN || "jr"; const ipk = (await sha256Hex(salt + "|" + new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10) + "|" + ip)).slice(0, 16);   /* daily, salted: cannot be linked across days */
        const r = await call(watchStub(env), "/searchlog", { term: sb.term.slice(0, 200), results: sb.results !== false, ipk });
        return json(r.j, r.status, h);
      }
      /* TA-42 (?v=1218c): "This helped me" counter + JesusReels Volunteer Team endpoints */
      /* Build 1231b: Top 10 in <Country>. Country from Cloudflare request.cf.country (never stored with an IP). Edge-cached ~10 min per country. */
      if (op === "top" && req.method === "GET") {
        const reqCC = String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 2);
        const qCC = String(url.searchParams.get("country") || "").toUpperCase();
        const cc = /^[A-Z]{2}$/.test(qCC) ? qCC : (/^[A-Z]{2}$/.test(reqCC) ? reqCC : "XX");
        const cache = caches.default;
        const cKey = new Request("https://jr-cache.internal/watch/api/top?v=1231b&country=" + cc);
        const hit = await cache.match(cKey);
        if (hit) { const rh = new Headers(hit.headers); for (const [k, v] of Object.entries(h)) rh.set(k, v); rh.set("X-JR-Country", reqCC); return new Response(hit.body, { status: 200, headers: rh }); }
        const tr = await watchStub(env).fetch(new Request("https://do/top10?country=" + cc));
        let tj = {}; try { tj = await tr.json(); } catch {}
        tj.reqCountry = reqCC;
        const resp = json(tj, 200, Object.assign({}, h, { "Cache-Control": "public, max-age=600", "X-JR-Country": reqCC }));
        ctx.waitUntil(cache.put(cKey, resp.clone()).catch(() => {}));
        return resp;
      }
      if (op === "geo" && req.method === "GET") {   /* Build 1231b: country code only, for ordering the language list. Nothing stored. */
        return json({ ok: true, country: String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 2) }, 200, Object.assign({}, h, { "Cache-Control": "private, max-age=3600" }));
      }
      if (op === "helped" && req.method === "GET") {
        const r = await call(watchStub(env), "/helped-list", {});
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=20" }));
      }
      if (op === "helped" && req.method === "POST") {
        const hb = await readJson(req, 1024); const hd = String((hb && hb.did) || "");
        if (!/^[a-f0-9]{32,64}(:[a-z0-9_-]{1,24})?$/.test(hd)) return json({ ok: false, error: "bad_device" }, 400, h);
        const voter = await uidOf(hd);
        if (tooFast("wh|" + voter, 300, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const hn = Math.max(0, Math.min(100, Number(hb.n) | 0));
        const hcountry = String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 4);
        const r = await call(watchStub(env), "/helped", { voter, id: String(hb.id || "").slice(0, 60), toggle: !!hb.toggle, n: hn, country: hcountry });
        return json(r.j, r.status, h);
      }
      /* TA-75: Get Involved hub submissions (partner, feedback, volunteer) + admin-only read */
      if (op === "involve" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("inv|" + ip, 8, 600000) || tooFast("invd|" + ip, 30, 86400000)) return json({ ok: false, error: "slow_down", message: "Please wait a moment before sending another note." }, 429, h);
        const ib = await readJson(req, 3072);
        if (!ib || typeof ib !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        if (ib.hp) return json({ ok: true }, 200, h);   /* honeypot */
        const country = String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 4);
        const r = await call(watchStub(env), "/involve/submit", {
          kind: String(ib.kind || "").trim().toLowerCase(),
          name: String(ib.name || "").trim().slice(0, 80),
          org: String(ib.org || "").trim().slice(0, 120),
          email: String(ib.email || "").trim().slice(0, 120),
          role: String(ib.role || "").trim().slice(0, 40),
          fbType: String(ib.fbType || "idea").trim().toLowerCase().slice(0, 16),
          message: String(ib.message || "").trim().slice(0, 600),
          version: String(ib.version || "").trim().slice(0, 16),
          emoji: String(ib.emoji || "").trim().slice(0, 4),
          platform: String(ib.platform || "").trim().slice(0, 16),
          profileType: String(ib.profileType || "").trim().slice(0, 12),
          source: String(ib.source || "").trim().slice(0, 16),
          country
        });
        return json(r.j, r.status, h);
      }
      if ((op === "gi/feedback" || op === "involve/list") && req.method === "GET") {
        if (op === "gi/feedback") {
          if (!env.ADMIN_TOKEN) return json({ ok: false, error: "admin_disabled" }, 503, Object.assign({}, h, { "Cache-Control": "no-store" }));
          if (!isAdminReq(req, env)) return json({ ok: false, error: "unauthorized" }, 401, Object.assign({}, h, { "Cache-Control": "no-store" }));
          const fr = await call(watchStub(env), "/involve/list", {});
          const all = (fr.j && fr.j.submissions) || [];
          const feedback = all.filter(function (x) { return x && x.kind === "feedback"; });
          return json({ ok: true, count: feedback.length, feedback: feedback }, 200, Object.assign({}, h, { "Cache-Control": "no-store", "Vary": "Authorization" }));
        }
        if (!env.ADMIN_TOKEN) return json({ ok: false, error: "admin_disabled" }, 503, Object.assign({}, h, { "Cache-Control": "no-store" }));
        if (!isAdminReq(req, env)) return json({ ok: false, error: "unauthorized" }, 401, Object.assign({}, h, { "Cache-Control": "no-store" }));
        const r = await call(watchStub(env), "/involve/list", {});
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "no-store", "Vary": "Authorization" }));
      }
      /* TA-137: Viewer-shared YouTube videos (Shorts, videos, playlists/series) + admin pending queue */
      if (op === "share/submit" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        const sb = await readJson(req, 3072);
        if (!sb || typeof sb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        if (sb.hp) return json({ ok: true, status: "pending", message: "💛 Thank you for sharing!" }, 200, h);
        const did = String(sb.did || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || ip;
        if (tooFast("vs|" + did, 5, 600000) || tooFast("vsd|" + did, 15, 86400000) || tooFast("vsip|" + ip, 8, 600000)) {
          return json({ ok: false, error: "slow_down", message: "Please wait a moment before sharing another video." }, 429, h);
        }
        const rawUrl = String(sb.url || "").trim().slice(0, 320);
        const note = String(sb.note || "").trim().slice(0, 140);
        const name = String(sb.name || "").trim().slice(0, 24);
        if (!rawUrl || note.length < 3) {
          return json({ ok: false, error: "missing_fields", message: "Please paste a YouTube link and write a short line on why it helped." }, 400, h);
        }
        /* Parse YouTube Shorts, video, or playlist/series URL */
        let uObj = null;
        try { uObj = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : ("https://" + rawUrl)); } catch {}
        const host = uObj ? uObj.hostname.toLowerCase().replace(/^www\./, "") : "";
        const isYt = host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be" || host === "music.youtube.com";
        if (!uObj || !isYt) {
          return json({ ok: false, error: "not_youtube", message: "Please paste a valid YouTube video, Short, or playlist link." }, 400, h);
        }
        let vidId = "", listId = "";
        if (host === "youtu.be") {
          const m = uObj.pathname.match(/^\/([A-Za-z0-9_-]{11})(?:\/|$)/);
          if (m) vidId = m[1];
        } else {
          const vParam = uObj.searchParams.get("v") || "";
          if (/^[A-Za-z0-9_-]{11}$/.test(vParam)) vidId = vParam;
          else {
            const pm = uObj.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
            if (pm) vidId = pm[1];
          }
        }
        const lp = uObj.searchParams.get("list") || "";
        if (/^[A-Za-z0-9_-]{12,64}$/.test(lp)) listId = lp;
        const kind = (!vidId && listId) ? "playlist" : "video";
        if (!vidId && !listId) {
          return json({ ok: false, error: "not_youtube", message: "Could not find a YouTube video or playlist ID in that link." }, 400, h);
        }
        const canonicalUrl = kind === "playlist"
          ? ("https://www.youtube.com/playlist?list=" + encodeURIComponent(listId))
          : ("https://www.youtube.com/watch?v=" + encodeURIComponent(vidId));
        /* YouTube oEmbed check: must return HTTP 200 and be embeddable */
        let oe = null;
        try {
          const oeRes = await fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent(canonicalUrl) + "&format=json", {
            headers: { "User-Agent": "Mozilla/5.0 JesusReels" }
          });
          if (oeRes.ok) oe = await oeRes.json();
        } catch {}
        if (!oe || !oe.title || !oe.html || !/<iframe\b/i.test(String(oe.html))) {
          return json({ ok: false, error: "not_a_fit", message: "Thanks! This one isn't a fit for JesusReels" }, 200, h);
        }
        const title = String(oe.title || "").trim().slice(0, 160);
        const author = String(oe.author_name || "").trim().slice(0, 100);
        const authorUrl = String(oe.author_url || "").trim().slice(0, 220);
        const thumb = String(oe.thumbnail_url || "").trim().slice(0, 260);
        /* English-only check: reject non-Latin scripts and clearly non-English titles */
        const NON_LATIN_RE = /[\u0400-\u04FF\u0590-\u06FF\u0900-\u097F\u0E00-\u0E7F\u1100-\u11FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
        const NON_EN_WORDS_RE = /\b(dios|jesucristo|oraci[oó]n|predicaci[oó]n|iglesia|alabanza|cristiana|evang[eé]lica|milagro|salmo|deus|ora[cç][aã]o|louvor|igreja|prega[cç][aã]o|esp[ií]rito|pri[eè]re|[eé]glise|dieu|j[eé]sus[- ]christ|panginoon|diyos|panalangin|papuri|simbahan|tuhan|doa|gereja|khotbah|gebet|kirche|predigt)\b/i;
        if (NON_LATIN_RE.test(title) || NON_LATIN_RE.test(author) || NON_EN_WORDS_RE.test(title)) {
          return json({ ok: false, error: "not_a_fit", message: "Thanks! This one isn't a fit for JesusReels" }, 200, h);
        }
        const country = String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 4);
        const r = await call(watchStub(env), "/share/submit", {
          kind, vidId, listId, url: canonicalUrl, title, author, authorUrl, thumb, note, name, country
        });
        return json(r.j, r.status, h);
      }
      if (op === "share/pending" && req.method === "GET") {
        if (!env.ADMIN_TOKEN) return json({ ok: false, error: "admin_disabled" }, 503, Object.assign({}, h, { "Cache-Control": "no-store" }));
        if (!isAdminReq(req, env)) return json({ ok: false, error: "unauthorized" }, 401, Object.assign({}, h, { "Cache-Control": "no-store" }));
        const r = await call(watchStub(env), "/share/pending", {});
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "no-store", "Vary": "Authorization" }));
      }
      if ((op === "share/approve" || op === "share/skip") && req.method === "POST") {
        if (!env.ADMIN_TOKEN) return json({ ok: false, error: "admin_disabled" }, 503, Object.assign({}, h, { "Cache-Control": "no-store" }));
        if (!isAdminReq(req, env)) return json({ ok: false, error: "unauthorized" }, 401, Object.assign({}, h, { "Cache-Control": "no-store" }));
        const ab = await readJson(req, 1024);
        if (!ab || typeof ab !== "object" || !ab.id) return json({ ok: false, error: "bad_id" }, 400, h);
        const r = await call(watchStub(env), "/" + op, { id: String(ab.id).trim().slice(0, 40) });
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "no-store", "Vary": "Authorization" }));
      }
      if (op === "volunteer/queue" && req.method === "GET") {
        const adm = isAdminReq(req, env);   /* TA-50: names/notes/reasons only with Bearer ADMIN_TOKEN; public gets counts + sanitized items */
        const r = await call(watchStub(env), "/volunteer/queue", { admin: adm });
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "no-store", "Vary": "Authorization" }));
      }
      if (op === "volunteer/submit" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("vol|" + ip, 12, 3600000)) return json({ ok: false, error: "slow_down", message: "Too many submissions. Please try again later." }, 429, h);
        const vb = await readJson(req, 4096);
        if (!vb || typeof vb !== "object") return json({ ok: false, error: "bad_request", message: "Invalid request." }, 400, h);
        const kind = ["video", "church", "verse", "flag"].includes(vb.kind) ? vb.kind : "video";
        const BLOCKED_VOL_RE = /rhymesandpraisekids|echoes\s+of\s+his\s+word\s+bible/i;
        let vidId = "", title = "", author = "", authorUrl = "", channelHandle = "", cleanUrl = String(vb.url || "").trim().slice(0, 220);
        if (kind === "video" || kind === "church") {
          const vm = cleanUrl.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
          const cm = !vm && cleanUrl.match(/youtube\.com\/(@[A-Za-z0-9_.-]{2,50}|channel\/UC[A-Za-z0-9_-]{20,26})/);
          if (vm) {
            vidId = vm[1];
            cleanUrl = "https://www.youtube.com/watch?v=" + vidId;
            try {
              const or = await fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent(cleanUrl) + "&format=json");
              if (!or.ok) return json({ ok: false, error: "invalid_video", message: "Could not verify that YouTube video (must be public and embeddable)." }, 400, h);
              const oj = await or.json();
              title = String(oj.title || "").slice(0, 160);
              author = String(oj.author_name || "").slice(0, 80);
              authorUrl = String(oj.author_url || "").slice(0, 140);
            } catch {
              return json({ ok: false, error: "verify_failed", message: "Could not verify that YouTube link right now." }, 400, h);
            }
          } else if (cm) {
            channelHandle = cm[1];
            author = channelHandle;
            authorUrl = "https://www.youtube.com/" + channelHandle;
            cleanUrl = authorUrl;
          } else {
            return json({ ok: false, error: "bad_url", message: "Please paste a valid YouTube video or channel URL." }, 400, h);
          }
          const checkText = [title, author, authorUrl, channelHandle, cleanUrl].join(" ");
          if (AI_MUSIC_RE.test(checkText) || BLOCKED_VOL_RE.test(checkText)) {
            return json({ ok: false, error: "blocked_channel", message: "AI music farms and blocked channels are not allowed on JesusReels." }, 400, h);
          }
        } else if (kind === "verse") {
          vidId = String(vb.vidId || "").slice(0, 60);
          if (!String(vb.verseRef || "").trim()) return json({ ok: false, error: "missing_verse", message: "Please enter a Bible verse reference (e.g. Psalm 23:1)." }, 400, h);
        } else if (kind === "flag") {
          vidId = String(vb.vidId || "").slice(0, 60);
          if (!vidId) return json({ ok: false, error: "missing_clip", message: "No clip selected to flag." }, 400, h);
        }
        const vd = String(vb.did || "");
        const voter = /^[a-f0-9]{32,64}(:[a-z0-9_-]{1,24})?$/.test(vd) ? await uidOf(vd) : "";
        const r = await call(watchStub(env), "/volunteer/submit", {
          voter, kind, vidId, url: cleanUrl, title, author, authorUrl, channelHandle,
          category: String(vb.category || "Adult"),
          name: String(vb.name || "").trim().slice(0, 40),
          note: String(vb.note || "").trim().slice(0, 240),
          verseRef: String(vb.verseRef || "").trim().slice(0, 60),
          reason: String(vb.reason || "").trim().slice(0, 30)
        });
        return json(r.j, r.status, h);
      }
      /* TA-43 (?v=1218d): Live Watch Parties (free on WatchHub DO) */
      if (op === "party/create" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("pc|" + ip, 20, 3600000)) return json({ ok: false, error: "slow_down", message: "Too many Watch Together rooms created. Try again soon." }, 429, h);
        const pb = await readJson(req, 2048);
        if (!pb || typeof pb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const videoId = String(pb.videoId || "").trim();
        if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return json({ ok: false, error: "bad_video" }, 400, h);
        const r = await call(watchStub(env), "/party/create", {
          videoId,
          title: String(pb.title || "Watch Together").trim().slice(0, 120),
          author: String(pb.author || "").trim().slice(0, 80),
          hostName: String(pb.hostName || "Friend").trim().slice(0, 32),
          seriesId: /^[a-z0-9-]{2,48}$/.test(String(pb.seriesId || "")) ? String(pb.seriesId) : "",
          part: Math.max(0, Number(pb.part) | 0),
          isLive: !!pb.isLive,
          isPublic: pb.isPublic === true,
          reactionsOnly: typeof pb.reactionsOnly === "boolean" ? pb.reactionsOnly : undefined,
          sid: String(pb.sid || "").slice(0, 40)
        });
        return json(r.j, r.status, h);
      }
      if (op === "party/list" && req.method === "GET") {
        const r = await call(watchStub(env), "/party/list", {});
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=10" }));
      }
      if (op === "party/state" && req.method === "GET") {
        const pid = String(url.searchParams.get("id") || "").trim().toUpperCase().slice(0, 12);
        const sid = String(url.searchParams.get("sid") || "").trim().slice(0, 40);
        if (!/^[A-Z0-9]{4,12}$/.test(pid)) return json({ ok: false, error: "bad_party" }, 400, h);
        const posRaw = url.searchParams.get("pos");
        const pos = posRaw != null && posRaw !== "" && isFinite(Number(posRaw)) ? Math.max(0, Math.min(86400, Number(posRaw))) : undefined;
        const r = await call(watchStub(env), "/party/state", { id: pid, sid, pos, playing: url.searchParams.get("playing") === "1" });
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "no-store" }));
      }
      if (op === "party/react" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("pr|" + ip, 90, 60000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pb = await readJson(req, 512);
        if (!pb || typeof pb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const pid = String(pb.id || "").trim().toUpperCase().slice(0, 12);
        const kind = ["amen", "fire", "praise", "love"].includes(pb.kind) ? pb.kind : "amen";
        if (!/^[A-Z0-9]{4,12}$/.test(pid)) return json({ ok: false, error: "bad_party" }, 400, h);
        const r = await call(watchStub(env), "/party/react", { id: pid, kind });
        return json(r.j, r.status, h);
      }
      if (op === "party/pray" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("pp|" + ip, 15, 60000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pb = await readJson(req, 1024);
        if (!pb || typeof pb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const pid = String(pb.id || "").trim().toUpperCase().slice(0, 12);
        if (!/^[A-Z0-9]{4,12}$/.test(pid)) return json({ ok: false, error: "bad_party" }, 400, h);
        const r = await call(watchStub(env), "/party/pray", {
          id: pid,
          sid: String(pb.sid || "").slice(0, 40),
          ip: ip.slice(0, 40),
          name: String(pb.name || "Friend").trim().slice(0, 28),
          text: String(pb.text || "").trim().slice(0, 160)
        });
        return json(r.j, r.status, h);
      }
      if (op === "party/report" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("prep|" + ip, 20, 60000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pb = await readJson(req, 512);
        if (!pb || typeof pb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const pid = String(pb.id || "").trim().toUpperCase().slice(0, 12);
        if (!/^[A-Z0-9]{4,12}$/.test(pid)) return json({ ok: false, error: "bad_party" }, 400, h);
        const r = await call(watchStub(env), "/party/report", {
          id: pid,
          msgId: String(pb.msgId || "").slice(0, 32),
          sid: String(pb.sid || "").slice(0, 40),
          ip: ip.slice(0, 40)
        });
        return json(r.j, r.status, h);
      }
      if (op === "party/settings" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("pset|" + ip, 20, 60000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pb = await readJson(req, 512);
        if (!pb || typeof pb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const pid = String(pb.id || "").trim().toUpperCase().slice(0, 12);
        if (!/^[A-Z0-9]{4,12}$/.test(pid)) return json({ ok: false, error: "bad_party" }, 400, h);
        const r = await call(watchStub(env), "/party/settings", {
          id: pid,
          sid: String(pb.sid || "").slice(0, 40),
          reactionsOnly: !!pb.reactionsOnly
        });
        return json(r.j, r.status, h);
      }
      /* TA-43 (?v=1218d): Live User Intel + Self-Improving Feed Engine (zero-PII, free on WatchHub DO) */
      if (op === "intel/event" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("ie|" + ip, 150, 60000)) return json({ ok: true, throttled: true }, 200, h);   /* TA-50: was 240/min */
        const ib = await readJson(req, 1024);
        if (!ib || typeof ib !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const country = String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 4);
        const r = await call(watchStub(env), "/intel/event", {
          sid: String(ib.sid || "").trim().slice(0, 40),
          did: String(ib.did || "").trim().slice(0, 64),   /* Build 1231b: anonymous device id for Top 10 dedupe */
          platform: String(ib.platform || "web").toLowerCase().slice(0, 16),
          mode: String(ib.mode || "adult").toLowerCase().slice(0, 12),
          ev: String(ib.ev || "").toLowerCase().slice(0, 20),
          vid: String(ib.vid || "").trim().slice(0, 60),
          q: String(ib.q || "").trim().slice(0, 80),
          ms: typeof ib.ms === "number" && isFinite(ib.ms) ? Math.max(0, Math.min(120000, Math.round(ib.ms))) : undefined,
          code: ib.code != null ? String(ib.code).trim().slice(0, 24) : "",
          msg: ib.msg != null ? String(ib.msg).trim().slice(0, 100) : "",
          ds: ib.ds ? 1 : 0,
          country
        });
        return json(r.j, r.status, h);
      }
      if (op === "intel/boosts" && req.method === "GET") {
        const r = await call(watchStub(env), "/intel/boosts", {});
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=300" }));
      }
      /* TA-45 (?v=1218g): in-app "Report an Issue" bug reporter -> WatchHub DO */
      if (op === "intel/bug" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "local";
        if (tooFast("ib|" + ip, 5, 600000) || tooFast("ibd|" + ip, 20, 86400000)) return json({ ok: false, error: "slow_down" }, 429, h);   /* TA-50: 5 / 10 min and 20 / day per IP */
        const bb = await readJson(req, 2048);
        if (!bb || typeof bb !== "object") return json({ ok: false, error: "bad_request" }, 400, h);
        const country = String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 4);
        const r = await call(watchStub(env), "/intel/bug", {
          cat: String(bb.cat || "other").toLowerCase().slice(0, 16),
          note: String(bb.note || "").trim().slice(0, 200),
          version: String(bb.version || "").slice(0, 16),
          tab: String(bb.tab || "").slice(0, 16),
          mode: String(bb.mode || "").slice(0, 16),
          viewport: String(bb.viewport || "").slice(0, 16),
          ua: String(bb.ua || "").slice(0, 220),
          ts: String(bb.ts || "").slice(0, 32),
          country
        });
        return json(r.j, r.status, h);
      }
      if (op === "intel/summary" && req.method === "GET") {
        const adm = isAdminReq(req, env);   /* TA-50: bug report details only with Bearer ADMIN_TOKEN */
        const r = await call(watchStub(env), "/intel/summary", { admin: adm });
        return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": adm ? "no-store" : "public, max-age=30", "Vary": "Authorization" }));
      }
      /* TA-25: community votes. did may carry ":profileId" so each family profile votes on its own. */
      if (op === "votes" && req.method === "GET") { const r = await call(watchStub(env), "/votes", {}); return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=20" })); }
      if (op === "vote" && req.method === "POST") {
        const vb = await readJson(req, 1024); const vd = String((vb && vb.did) || "");
        if (!/^[a-f0-9]{32,64}(:[a-z0-9_-]{1,24})?$/.test(vd)) return json({ ok: false, error: "bad_device" }, 400, h);
        const voter = await uidOf(vd);
        if (tooFast("wv|" + voter, 600, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const r = await call(watchStub(env), "/vote", { voter, id: String(vb.id || "").slice(0, 60), dir: Number(vb.dir) });
        return json(r.j, r.status, h);
      }
      if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, h);
      const b = await readJson(req); if (!b || !DID_RE.test(b.did || "")) return json({ ok: false, error: "bad_device" }, 400, h);
      const uid = await uidOf(b.did);
      if (op === "report") { if (tooFast("wr|" + uid, 20, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/report", { uid, id: String(b.id || ""), reason: String(b.reason || ""), note: String(b.note || "").slice(0, 240) }); return json(r.j, r.status, h); }
      if (op === "sboost") { if (tooFast("wsb|" + uid, 1500, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/sboost", { uid, id: String(b.id || ""), n: Number(b.n) || 0, save: Number(b.save) || 0 }); return json(r.j, r.status, h); }
      if (op === "boost") { if (tooFast("wb|" + uid, 1500, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/boost", { uid, id: String(b.id || ""), n: Number(b.n) || 1, k: String(b.k || ""), country: String((req.cf && req.cf.country) || "XX").toUpperCase().slice(0, 4) }); return json(r.j, r.status, h); }
      if (op === "pop" && req.method === "POST") { if (tooFast("wp|" + uid, 400, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/pop", { id: String(b.id || ""), k: String(b.k || "") }); return json(r.j, r.status, h); }
      if (op === "social") { if (tooFast("wx|" + uid, 240, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/social", { uid, id: String(b.id || "") }); return json(r.j, r.status, h); }
      if (op === "react") { if (tooFast("wa|" + uid, 120, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/react", { uid, id: String(b.id || ""), k: String(b.k || "") }); return json(r.j, r.status, h); }
      if (op === "treport") { if (tooFast("wt|" + uid, 30, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/treport", { uid, id: String(b.id || ""), tid: String(b.tid || "") }); return json(r.j, r.status, h); }
      if (op === "takeaway") {
        if (tooFast("wk|" + uid, 10, 600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pr = await call(roomStub(env, "main"), "/admin/internal-profile", { uid });
        if (!pr.j.nick || !pr.j.agreed) return json({ ok: false, error: "nickname_required" }, 403, h);
        const r = await call(watchStub(env), "/takeaway", { uid, nick: pr.j.nick, id: String(b.id || ""), text: b.text });
        return json(r.j, r.status, h);
      }
      if (op === "submit") {
        if (tooFast("ws|" + uid, 10, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const pr = await call(roomStub(env, "main"), "/admin/internal-profile", { uid });
        if (!pr.j.nick || !pr.j.agreed) return json({ ok: false, error: "nickname_required" }, 403, h);
        const p = parseVideoUrl(b.url); if (!p) return json({ ok: false, error: "unsupported_link" }, 400, h);
        let meta = null; try { meta = await oembed(p, env); } catch {}
        if (!meta) return json({ ok: false, error: p.provider === "facebook" ? "facebook_not_public" : "oembed_failed" }, 422, h);
        const r = await call(watchStub(env), "/submit", { uid, nick: pr.j.nick, meta, verse: b.verse, note: b.note });
        if (r.j && r.j.ok && meta.provider === "facebook") r.j.hint = "fb_credit";
        return json(r.j, r.status, h);
      }
      return json({ error: "unknown_op" }, 404, h);
    }

    /* ---------- 1.0.11 remote diagnostics (anonymous player events) ---------- */
    if (path === "/api/diag" && req.method === "POST") {
      const h = cors(req, env);
      const ip = req.headers.get("CF-Connecting-IP") || "local";
      if (tooFast("diag|" + ip, 40, 600000)) return json({ ok: false }, 429, h);
      const b = await readJson(req, 16384);
      if (!b || !Array.isArray(b.events)) return json({ ok: false }, 400, h);
      const sid = String(b.sid || "").replace(/[^a-z0-9]/gi, "").slice(0, 8);
      const evs = b.events.slice(0, 60).map((e) => ({ sid, t: +e.t || Date.now(), ev: String(e.ev || "").slice(0, 24), d: e.d == null ? undefined : String(e.d).slice(0, 80), who: e.who ? String(e.who).slice(0, 24) : undefined,
        nat: !!e.nat, ver: String(e.ver || "").slice(0, 12), snd: !!e.snd, blk: !!e.blk, unl: !!e.unl, vid: e.vid ? String(e.vid).slice(0, 40) : undefined, muted: typeof e.muted === "boolean" ? e.muted : undefined, playing: !!e.playing, vis: String(e.vis || "").slice(0, 10) }));
      await call(watchStub(env), "/diag/put", { events: evs });
      return json({ ok: true }, 200, h);
    }
    /* ---------- Admin API ---------- */
    /* jr has no ADMIN_TOKEN: forward the diagnostics read to tampo-live (which holds the secret) over the internal service binding. */
    if ((path === "/admin/api/diag" || path === "/admin/api/learn" || path === "/admin/api/church-submissions") && req.method === "GET" && !env.ADMIN_TOKEN && env.OLD) return env.OLD.fetch(new Request("https://jr-internal.assets" + path, { method: "GET", headers: { "X-JR-Internal": "1", Authorization: req.headers.get("Authorization") || "" } }));
    /* TA-85: owner-only monitor of the self-learning loop. Locked (503) while ADMIN_TOKEN is unset; never public. */
    if (path === "/admin/intel-learn" && req.method === "GET") return new Response(INTEL_LEARN_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
    if (path === "/admin/api/intel-learn" && req.method === "GET") {
      if (!env.ADMIN_TOKEN) return json({ error: "admin_disabled" }, 503, { "Cache-Control": "no-store" });
      if (!isAdminReq(req, env)) return json({ error: "unauthorized" }, 401, { "Cache-Control": "no-store" });
      const lg = await call(watchStub(env), "/intel/learn-log", {});
      const stt = await call(watchStub(env), "/intel/learn-state", {});
      const cur = stt.j && stt.j.state ? { decidedBy: stt.j.state.decidedBy || "rules", updatedAt: stt.j.state.updatedAt, weights: stt.j.state.weights, runs: stt.j.state.runs, aiCalls: stt.j.state.aiCalls } : null;
      const sm = await call(watchStub(env), "/intel/summary", { admin: true });
      return json({ ok: true, current: cur, community: (sm.j && sm.j.community) || null, log: (lg.j && lg.j.log) || [] }, 200, { "Cache-Control": "no-store" });   /* TA-86 item 3 */
    }
    if (path.startsWith("/admin/api/")) {
      if (!env.ADMIN_TOKEN) return json({ error: "admin_disabled" }, 503);
      const auth = req.headers.get("Authorization") || "";
      if (!safeEq(auth, "Bearer " + env.ADMIN_TOKEN)) return json({ error: "unauthorized" }, 401);
      const op = path.slice("/admin/api/".length);
      if (op === "church-submissions" && req.method === "GET") return json(await churchSubmissions(env), 200, { "Cache-Control": "no-store" });
      if (op === "learn") { const r = await call(watchStub(env), "/learn/stats", {}); return json(r.j, 200, { "Cache-Control": "no-store" }); }
      if (op === "diag") { const r = await call(watchStub(env), "/diag/get", {}); return json(r.j, 200, { "Cache-Control": "no-store" }); }
      if (op.startsWith("watch/")) {
        const sub = op.slice(6); const body = req.method === "POST" ? (await readJson(req, 16384)) || {} : null;
        if (sub === "add") {
          const p = parseVideoUrl(body.url); if (!p) return json({ ok: false, error: "unsupported_link" }, 400);
          let meta = null; try { meta = await oembed(p, env); } catch {}
          if (!meta) return json({ ok: false, error: "oembed_failed (private, removed, or embedding disabled)" }, 422);
          const r = await call(watchStub(env), "/admin/add", Object.assign({}, body, { meta })); return json(r.j, r.status);
        }
        if (sub === "trusted" && body && Array.isArray(body.channels)) body.channels = body.channels.map((c) => Object.assign({}, c, { kids: c.kids || KIDS_CHANNELS.includes(c.name) }));
        if (sub.startsWith("series/")) return json(await seriesAdmin(env, sub.slice(7), body || {}, req.method), 200);
        if (PHASE2_ENABLED && sub === "ingest/run") { const r = await runIngest(env, body || {}); return json(r, 200); }
        const r = await call(watchStub(env), "/admin/" + sub, body);
        if (sub === "approve" && r.j.ok && r.j.uid) { await call(roomStub(env, "main"), "/admin/internal-notify", { uid: r.j.uid, n: { k: "video_ok", title: r.j.title || "" } }); }
        return json(r.j, r.status);
      }
      const room = url.searchParams.get("room") || "main";
      if (!roomAllowed(env, room)) return json({ error: "unknown_room" }, 404);
      if (op === "videos/add") {
        const b = (await readJson(req, 8192)) || {};
        const p = parseVideoUrl(b.url); if (!p || p.provider === "facebook") return json({ ok: false, error: "unsupported_link" }, 400);
        let meta; try { meta = await oembed(p, env); } catch { meta = null; }
        if (!meta) return json({ ok: false, error: "oembed_failed (private, removed, or embedding disabled)" }, 422);
        const at = b.now ? Date.now() : Date.parse(b.at);
        if (!Number.isFinite(at) || at < Date.now() - 60000) return json({ ok: false, error: "bad_time" }, 400);
        const cap = { en: String(b.caption_en || "").slice(0, 200), tl: String(b.caption_tl || "").slice(0, 200) };
        const vid = typeof b.vid === "string" && /^[a-z0-9]{3,12}$/.test(b.vid) ? b.vid : null;
        if (b.alsoFeed) await call(watchStub(env), "/admin/add", { meta: Object.assign({}, meta), verse: vid, caption: cap });
        return roomStub(env, room).fetch(new Request(url.origin + "/admin/videos/add", { method: "POST", body: JSON.stringify({ video: Object.assign(meta, { at, caption: cap, vid }) }) }));
      }
      if (op.startsWith("internal-")) return json({ error: "unknown_op" }, 404);
      const inner = new Request(url.origin + "/admin/" + op, { method: req.method, body: req.method === "POST" ? await req.text() : undefined });
      return roomStub(env, room).fetch(inner);
    }

    /* Static app files: some uploads were stored as application/octet-stream. Serve them with the right type
     * (scripts, styles, manifest) so browsers and the installed app always load them correctly. */
    if ((env.ASSETS || env.OLD) && (req.method === "GET" || req.method === "HEAD") && (url.pathname === "/app" || url.pathname.startsWith("/app/"))) {   /* TA-32: HEAD gets the same status + headers (iOS/iMessage link previews) */
      const r = await assetFetch(env, req.method === "HEAD" ? new Request(req.url, { method: "GET", headers: req.headers }) : req);   /* fetch as GET, strip body below */
      const p = url.pathname.toLowerCase();
      const MIME = [[/\.m?js$/, "application/javascript; charset=utf-8"], [/\.css$/, "text/css; charset=utf-8"], [/\.html$/, "text/html; charset=utf-8"], [/\.json$/, "application/json; charset=utf-8"], [/\.webmanifest$/, "application/manifest+json"], [/\.png$/, "image/png"], [/\.jpe?g$/, "image/jpeg"], [/\.svg$/, "image/svg+xml"], [/\.ico$/, "image/x-icon"], [/\.webp$/, "image/webp"], [/\.txt$/, "text/plain; charset=utf-8"]];
      let type = null;
      for (const [re, t] of MIME) if (re.test(p)) { type = t; break; }
      if (!type && (p === "/app" || p.endsWith("/"))) type = "text/html; charset=utf-8";
      if (!type || r.status >= 300 && r.status < 400) return req.method === "HEAD" ? new Response(null, { status: r.status, statusText: r.statusText, headers: r.headers }) : r;
      const h = new Headers(r.headers); h.set("Content-Type", type);
      for (const [k, v] of Object.entries(APP_SEC)) h.set(k, v);   /* TA-50 */
      /* Jan 1 2027: blocklisted videos never play from a direct link. The guard script runs before the app reads ?v= and swaps a blocklisted id for a removed video, so the app shows its normal unavailable state and swiping continues into Reels. */
      if (p === "/app/version.json" || p === "/app/sw-live.js") { h.set("Cache-Control", "no-store, no-cache"); }
      if (p === "/app/jr-blockguard.js") {
        return new Response(req.method === "HEAD" ? null : directLinkGuardJs(), { status: 200, headers: Object.assign({}, h, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache" }) });
      }
      /* Play build 1.0.17: let the installed Android app (origin https://localhost) fetch live /app/* files for silent web updates. */
      { const o = req.headers.get("Origin"); if (o === "https://localhost" || o === "capacitor://localhost") h.set("Access-Control-Allow-Origin", o); h.append("Vary", "Origin"); }
      /* Build 1231e: default Open Graph / Twitter tags for /app/ and TV links (?tv=1, ?tv=1&ch=N, ?tab=live) */
      if (r.ok && type && type.startsWith("text/html") && (p === "/app" || p === "/app/" || p === "/app/index.html") && !url.searchParams.has("v")) {
        const escD = (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        const isTv = url.searchParams.get("tv") === "1" || url.searchParams.get("tab") === "live";
        const chN = url.searchParams.get("ch");
        let dTitle = isTv ? "JesusTV.app · Free Christian TV" : "JesusTV.app · Free Christian videos, worship and Bible stories";
        let dDesc = isTv ? "Watch free Christian TV channels: worship, sermons, Bible stories, movies, kids and Homeschool." : "Free short Christian videos, church series, worship music and Bible stories for the whole family.";
        let dUrl = "https://jesusreels.com/app/";
        if (isTv) {
          dUrl = "https://jesusreels.com/app/?tv=1";
          if (chN && /^[A-Za-z0-9]{1,4}$/.test(chN)) {
            dUrl += "&ch=" + encodeURIComponent(chN);
            try {
              const tj = await env.ASSETS.fetch(new Request("https://jr-internal.assets/app/tv-channels.json"));
              const td = tj.ok ? await tj.json() : null;
              const ch = td && (td.channels || []).find((c) => String(c.n) === String(chN));
              if (ch) { dTitle = "CH " + ch.n + " · " + ch.name + " · JesusTV.app"; dDesc = "Watch " + ch.name + " on JesusTV.app — free Christian TV."; }
            } catch {}
          }
        }
        const dImg = "https://jesusreels.com/app/icons/icon-512.png";
        const dTags = '<meta property="og:site_name" content="JesusTV.app"><meta property="og:type" content="website">' +
          '<meta property="og:title" content="' + escD(dTitle) + '"><meta property="og:description" content="' + escD(dDesc) + '">' +
          '<meta property="og:image" content="' + dImg + '"><meta property="og:url" content="' + escD(dUrl) + '">' +
          '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + escD(dTitle) + '">' +
          '<meta name="twitter:description" content="' + escD(dDesc) + '"><meta name="twitter:image" content="' + dImg + '">';
        const bHtml = (await r.text()).replace('<head>', '<head><script src="/app/jr-blockguard.js"></script>').replace("</head>", dTags + "</head>");
        h.delete("Content-Length");
        return new Response(req.method === "HEAD" ? null : bHtml, { status: r.status, statusText: r.statusText, headers: h });
      }
      /* TA-62 (?v=1218s): Dynamic Open Graph preview tags for shared /app/?v=<id> links (Messenger, WhatsApp, iMessage, SMS, X) */
      if (r.ok && type && type.startsWith("text/html") && (p === "/app" || p === "/app/" || p === "/app/index.html") && url.searchParams.has("v") && url.hostname !== "jr-internal.assets") {   /* Build 1231e: the front worker adds the video OG tags for jesusreels.com; skip here to avoid duplicates */
        const rawV = String(url.searchParams.get("v") || "").trim();
        const vm = rawV.match(/^(?:(?:replay|live|yt|ms|vid|clip):)?([A-Za-z0-9_-]{11})$/i) || rawV.match(/:([A-Za-z0-9_-]{11})$/);
        const vid = vm ? vm[1] : null;
        if (vid) {
          let ogTitle = "Watch on JesusTV.app";
          let ogDesc = "Free, ad-free Christian videos, worship & Sunday services on JesusTV.app.";
          try {
            const wr = await call(watchStub(env), "/video", { id: vid });
            const v = wr && wr.j && wr.j.ok ? wr.j.video : null;
            if (v && v.title) {
              ogTitle = v.author ? v.title + " · " + v.author : v.title;
              if (v.reaction && v.reaction.ref) ogDesc = v.reaction.ref + (v.reaction.quote && v.reaction.quote.en ? ' "' + v.reaction.quote.en + '"' : "");
              else if (v.author) ogDesc = "Watch " + v.author + " on JesusTV.app — free, ad-free Christian videos.";
            } else {
              const ac = new AbortController();
              const tm = setTimeout(() => ac.abort(), 1800);
              try {
                const oe = await fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + vid) + "&format=json", { signal: ac.signal });
                if (oe.ok) {
                  const oj = await oe.json();
                  if (oj && oj.title) {
                    ogTitle = oj.author_name ? oj.title + " · " + oj.author_name : oj.title;
                    ogDesc = oj.author_name ? "Watch " + oj.author_name + " on JesusTV.app — free, ad-free Christian videos." : ogDesc;
                  }
                }
              } finally { clearTimeout(tm); }
            }
          } catch {}
          const escOg = (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
          const ogImg = "https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg";
          const ogUrl = "https://jesusreels.com/app/?v=" + encodeURIComponent(vid);   /* Build 1231e: never leak the internal asset host */
          const ogTags =
            '<meta property="og:site_name" content="JesusTV.app">' +
            '<meta property="og:type" content="video.other">' +
            '<meta property="og:title" content="' + escOg(ogTitle) + '">' +
            '<meta property="og:description" content="' + escOg(ogDesc) + '">' +
            '<meta property="og:image" content="' + escOg(ogImg) + '">' +
            '<meta property="og:url" content="' + escOg(ogUrl) + '">' +
            '<meta name="twitter:card" content="summary_large_image">' +
            '<meta name="twitter:title" content="' + escOg(ogTitle) + '">' +
            '<meta name="twitter:description" content="' + escOg(ogDesc) + '">' +
            '<meta name="twitter:image" content="' + escOg(ogImg) + '">';
          const bodyHtml = (await r.text()).replace('<head>', '<head><script src="/app/jr-blockguard.js"></script>').replace("</head>", ogTags + "</head>");
          h.delete("Content-Length");
          h.set("Cache-Control", "public, max-age=120");
          return new Response(req.method === "HEAD" ? null : bodyHtml, { status: r.status, statusText: r.statusText, headers: h });
        }
      }
      if (r.ok && type && type.startsWith("text/html") && (p === "/app" || p === "/app/" || p === "/app/index.html") && req.method !== "HEAD") {
        const gHtml = (await r.text()).replace('<head>', '<head><script src="/app/jr-blockguard.js"></script>');
        h.delete("Content-Length");
        return new Response(gHtml, { status: r.status, statusText: r.statusText, headers: h });
      }
      return new Response(req.method === "HEAD" ? null : r.body, { status: r.status, statusText: r.statusText, headers: h });
    }
    return new Response("Not found", { status: 404 });
  },
  /* Phase 2 cron: trusted-channel Shorts ingest. Rotates through the internal trusted list stored in the WatchHub DO. */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runIntelLearn(env).catch(() => {}));   /* TA-85: self-learning Intel loop on both existing 6-hour crons (skips if run < 50 min ago) */
    if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) { ctx.waitUntil(runMomentAndSundayPush(env, { stub: watchStub(env), cron: event.cron }).catch(() => {})); ctx.waitUntil(runPushSend(env, { stub: watchStub(env) }).catch(() => {})); }   /* TA-86: no-op unless both VAPID secrets exist */
    if (event.cron === SERIES_CRON) { ctx.waitUntil(runSeriesCron(env, event).catch(() => {})); ctx.waitUntil(refreshFilipinoPack(env, {}).catch(() => {}).then(() => refreshDialectPack(env).catch(() => {}))); return; }   /* TA-69: Filipino pack refresh */   /* own cron: own subrequest budget */
    if (!PHASE2_ENABLED) return;
    ctx.waitUntil(runIngest(env, {}).catch(() => {}));
    ctx.waitUntil(call(watchStub(env), "/pool/cron").catch(() => {}));   /* TA-136: refresh trusted-channel tall Shorts + weekly bottom-10% retirement */
    ctx.waitUntil(refreshFilipinoPack(env, {}).catch(() => {}).then(() => refreshDialectPack(env).catch(() => {})));   /* TA-69: Filipino pack refresh */
  }
};
