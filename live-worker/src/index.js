/**
 * Tampo backend - one Worker (workers.dev, free plan, SQLite Durable Objects):
 *   GET  /  /privacy  /rules  /c/<CODE>       landing, privacy policy, rules, circle invite page
 *   GET  /admin                                 admin page (token kept in that page's localStorage only)
 *   *    /admin/api/*                           admin JSON API (Authorization: Bearer ADMIN_TOKEN)
 *   GET  /room/<name>/ws                        Healing Room (public, 13+) WebSocket   -> HealingRoom DO
 *   POST /circle/api/create                     create a private family circle         -> FamilyCircle DO
 *   GET  /circle/<CODE>/ws                      circle WebSocket (members only)
 *   GET  /watch/api/feed | POST submit | POST report | GET mine   curated Watch feed  -> WatchHub DO
 *   POST /watch/api/social|react|takeaway|treport   Buddy reaction counts (real) + short takeaways
 *   GET|POST /ai                                optional Grok proxy (503 until XAI_API_KEY exists)
 *   GET  /health
 */
import { HealingRoom } from "./room.js";
import { FamilyCircle, newCode, CODE_RE, uidOf } from "./circle.js";
import { WatchHub } from "./watch.js";
import { parseVideoUrl, oembed } from "./video.js";
import { validateNick, cleanText, hasBad, findBlocked } from "./moderation.js";
import { askGrok } from "./grok.js";
import { LANDING_HTML, RULES_HTML, inviteHtml } from "./pages/pages.js";
import { ADMIN_HTML } from "./pages/admin.js";
import { PRIVACY_HTML } from "./pages/privacy.js";
import { GET_HTML } from "./pages/get.js";
import { buildTrending } from "./trending.js";
const trendCache = new Map();
import { runIngest, faithIntent, norm as normQ, KIDS_CHANNELS } from "./ingest.js";
const PHASE2_ENABLED = true;    /* Phase 2 ON (Dec 16 2026): trusted-channel auto-ingest + faith-intent search */
export { HealingRoom, FamilyCircle, WatchHub, parseVideoUrl };

const SEC = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY" };
function html(s, extra) { return new Response(s, { headers: Object.assign({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" }, SEC, extra || {}) }); }
function allowedOrigins(env) { return (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim()).filter(Boolean); }
function originOk(req, env) { const o = req.headers.get("Origin"); const l = allowedOrigins(env); return !o || l.includes("*") || l.includes(o); }
function cors(req, env) {
  const o = req.headers.get("Origin") || ""; const list = allowedOrigins(env);
  const ok = list.includes("*") || list.includes(o);
  return { "Access-Control-Allow-Origin": ok ? (list.includes("*") ? "*" : o) : "null", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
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
async function readJson(req, max) { if (Number(req.headers.get("Content-Length") || 0) > (max || 4096)) return null; try { return await req.json(); } catch { return null; } }

/* simple per-isolate rate limit for HTTP writes (DOs enforce the real limits) */
const hits = new Map();
function tooFast(key, cap, ms) { const t = Date.now(); const l = (hits.get(key) || []).filter((x) => t - x < ms); l.push(t); hits.set(key, l); if (hits.size > 5000) hits.clear(); return l.length > cap; }

async function sha256Hex(s) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, "0")).join(""); }
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url); const path = url.pathname.replace(/\/+$/, "") || "/";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req, env) });
    if (path === "/") return html(LANDING_HTML);
    if (path === "/invite") return Response.redirect(url.origin + "/", 302);
    if (path === "/privacy") return html(PRIVACY_HTML);
    /* Test-build hosting: the APK + version.json live in Workers static assets under /_dl/ (see scripts/ship-test.sh); /app/ is the web preview (assets). Always the latest build. */
    if (path === "/get") return html(GET_HTML, { "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'" });
    if (path === "/get/jesusreels.apk" || path === "/get/version.json") {
      if (!env.ASSETS) return json({ error: "not_available" }, 404);
      const vr = await env.ASSETS.fetch(new Request(url.origin + "/_dl/version.json"));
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
            const p = await env.ASSETS.fetch(new Request(url.origin + "/_dl/apk.part" + String(i).padStart(2, "0") + ".bin"));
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
    if (path === "/health") return json({ ok: true, ai: !!env.XAI_API_KEY, verify: !!env.PLAY_SA_JSON });
    if (path === "/admin") return html(ADMIN_HTML, { "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data:; connect-src 'self'" });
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
      if (PHASE2_ENABLED && op === "search" && req.method === "GET") {
        const q = String(url.searchParams.get("q") || "").slice(0, 60);
        const nq = normQ(q);
        const intent = nq ? await faithIntent(env, nq) : null;
        /* Sensitive / mapped queries (politics, celebrities, identity...) always go through the faith intent, never a literal title match. */
        if (!(intent && intent.key !== "default")) {
          const first = await call(watchStub(env), "/search", { q: nq });
          if (first.j && first.j.mode === "direct") return json(Object.assign(first.j, { q }), 200, h);
        }
        const r = await call(watchStub(env), "/search", { q: nq, intent });
        /* No direct hit: quietly refresh a few trusted feeds in the background (DO throttles this to once per 30 min). */
        if (r.j && r.j.mode !== "direct") ctx.waitUntil((async () => { const g = await call(watchStub(env), "/ingest/refresh-ok", {}); if (g && g.ok) await runIngest(env, { channels: 5, maxAi: 5 }); })().catch(() => {}));
        return json(Object.assign(r.j || {}, { q }), 200, h);
      }
      /* Build 9: a client that could not play a Facebook/TikTok embed reports it; the item is hidden so it is not served again. Per-IP limited. */
      if (op === "unplayable" && req.method === "POST") {
        const ip = req.headers.get("CF-Connecting-IP") || "0";
        if (tooFast("up|" + ip, 20, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h);
        const ub = (await readJson(req, 2048)) || {};
        const r = await call(watchStub(env), "/unplayable", { id: String(ub.id || "").slice(0, 40) });
        return json(r.j, r.status, h);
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
      if (op === "feed" && req.method === "GET") { const r = await call(watchStub(env), "/feed"); return json(r.j, r.status, Object.assign({}, h, { "Cache-Control": "public, max-age=60" })); }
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
      if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, h);
      const b = await readJson(req); if (!b || !DID_RE.test(b.did || "")) return json({ ok: false, error: "bad_device" }, 400, h);
      const uid = await uidOf(b.did);
      if (op === "report") { if (tooFast("wr|" + uid, 20, 3600000)) return json({ ok: false, error: "slow_down" }, 429, h); const r = await call(watchStub(env), "/report", { uid, id: String(b.id || ""), reason: String(b.reason || "") }); return json(r.j, r.status, h); }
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

    /* ---------- Admin API ---------- */
    if (path.startsWith("/admin/api/")) {
      if (!env.ADMIN_TOKEN) return json({ error: "admin_disabled" }, 503);
      const auth = req.headers.get("Authorization") || "";
      if (!safeEq(auth, "Bearer " + env.ADMIN_TOKEN)) return json({ error: "unauthorized" }, 401);
      const op = path.slice("/admin/api/".length);
      if (op.startsWith("watch/")) {
        const sub = op.slice(6); const body = req.method === "POST" ? (await readJson(req, 16384)) || {} : null;
        if (sub === "add") {
          const p = parseVideoUrl(body.url); if (!p) return json({ ok: false, error: "unsupported_link" }, 400);
          let meta = null; try { meta = await oembed(p, env); } catch {}
          if (!meta) return json({ ok: false, error: "oembed_failed (private, removed, or embedding disabled)" }, 422);
          const r = await call(watchStub(env), "/admin/add", Object.assign({}, body, { meta })); return json(r.j, r.status);
        }
        if (sub === "trusted" && body && Array.isArray(body.channels)) body.channels = body.channels.map((c) => Object.assign({}, c, { kids: c.kids || KIDS_CHANNELS.includes(c.name) }));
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

    if (path === "/ai") {
      const h = cors(req, env);
      if (!env.XAI_API_KEY) return json({ error: "not_configured" }, 503, h);
      if (req.method === "GET") return json({ ok: true }, 200, h);
      if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, h);
      const b = await readJson(req); if (!b) return json({ error: "bad_json" }, 400, h);
      const text = typeof b.text === "string" ? b.text.trim() : ""; if (!text) return json({ error: "empty" }, 400, h);
      if (text.length > 400) return json({ error: "too_long" }, 413, h);
      const reply = await askGrok(env, { text, level: b.level, lang: b.lang, topic: b.topic, cheer: b.cheer === true });
      if (!reply) return json({ error: "upstream_error" }, 502, h);
      return json({ reply }, 200, h);
    }
    return new Response("Not found", { status: 404 });
  },
  /* Phase 2 cron: trusted-channel Shorts ingest. Rotates through the internal trusted list stored in the WatchHub DO. */
  async scheduled(event, env, ctx) {
    if (!PHASE2_ENABLED) return;
    ctx.waitUntil(runIngest(env, {}).catch(() => {}));
  }
};
