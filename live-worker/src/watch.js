/**
 * WatchHub - one Durable Object (name "global") holding the curated Watch feed.
 *  - approved: shown in the app's Watch tab (admin-added or approved community submissions)
 *  - pending: community submissions; NEVER public until an admin approves
 *  - reports: 3 distinct reporters hide a video pending admin review
 *  - moderators: role flag the admin can grant (stored only; nothing auto-approves)
 * Internal API only (the Worker validates devices, nicknames and oEmbed before calling it).
 */
import { cleanText, hasBad, findBlocked } from "./moderation.js";
import { videoKey } from "./video.js";
import * as C from "./core.js";
import { CARTOONS, CARTOON_OFFICIAL } from "./cartoons.js";
import { REACTION_PROMPT } from "./grok.js";
import { askChain, availableProviders } from "./providers.js";

/* ---- search-term log helpers ---- */
const URL_LIKE = /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|ph|io|co|tv)\b)/i;
const EXTRA_BAD = /(?<![a-z])(?:porn\w*|xxx|sex\w*|nude\w*|naked|hentai|rape\w*|kill\w*|murder\w*|suicide|terror\w*|bomb\w*|gun\w*|nazi\w*|hitler|isis|satan\w*|devil worship|hubad|patayin|pumatay)(?![a-z])/i;
function manilaDay(ts) { return new Date(ts + 8 * 3600000).toISOString().slice(0, 10); }
function normTerm(s) { return String(s || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\s:'-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60); }
function isGibberish(t) {
  const letters = t.replace(/[^\p{L}]/gu, "");
  if (!letters) return !/\d/.test(t);
  if (/(.)\1{3,}/u.test(t)) return true;                                   /* aaaaa */
  if (letters.length >= 5 && !/[aeiouy]/i.test(letters) && !/[\u00C0-\uFFFF]/.test(letters)) return true;  /* no vowels */
  if (/^[a-z]{8,}$/.test(letters) && new Set(letters).size <= 3) return true;
  return false;
}
export const RX_KINDS = ["amen", "pray", "bless", "heart"];
export const SOCIAL_CONFIG = { takeawayMax: 140, takeawaysPerDay: 20, takeawaysShown: 40, reportsToHideTakeaway: 2, aiDailyDefault: 50 };
const LESSON_RE = /^[a-z]+\d{2}$/;
function normStory(s) { if (!s) return null; const en = str(s.en || s, 80), tl = str(s.tl || s.en || s, 80); return en ? { en, tl } : null; }

export const WATCH_CONFIG = { submitPerDay: 3, reportsToHide: 3, noteMax: 140, verseRefMax: 60, feedMax: 300, themes: ["love", "hope", "peace", "courage", "joy", "forgive", "prayer", "trust", "comfort", "worship", "family", "kids"] };
const THEME_VERSE = { love: "jn316", hope: "jer313", peace: "mt1128", courage: "isa4110", joy: "ps11824", forgive: "col313", prayer: "jas516", trust: "pr35", comfort: "ps231", worship: "ps305", family: "jn1335", kids: "jn812" };
const now = () => Date.now();
const rid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);
const j = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { "Content-Type": "application/json" } });
const str = (s, n) => (typeof s === "string" ? s.trim().slice(0, n) : "");

/* Admin-provided verse/quiz -> normalized or null */
export function normVerse(v) {
  if (!v) return null;
  if (typeof v === "string") { const id = v.trim(); return C.V[id] ? { vid: id } : null; }
  if (v.vid && C.V[v.vid]) return { vid: v.vid };
  const ref = str(v.ref, 60), en = str(v.en, 260), tl = str(v.tl, 260);
  if (!ref || !(en || tl)) return null;
  return { ref, en: en || tl, tl: tl || en };
}
/* Buddy reaction: AI draft (raw JSON), admin-edited, or fallback -> one normalized shape */
export function normReaction(r, src) {
  if (!r || typeof r !== "object") return null;
  const two = (x, n) => (typeof x === "string" ? { en: str(x, n), tl: str(x, n) } : { en: str(x && x.en, n), tl: str(x && (x.tl || x.en), n) });
  let takeaway, quote, quiz;
  if (r.en && typeof r.en === "object" && !("en" in r.en)) {           /* raw AI shape: {en:{takeaway,quote,q,a}, tl:{...}, ref, tag} */
    const e = r.en, t = r.tl || r.en;
    takeaway = { en: str(e.takeaway, 240), tl: str(t.takeaway || e.takeaway, 240) };
    quote = { en: str(e.quote, 200), tl: str(t.quote || e.quote, 200) };
    const ea = Array.isArray(e.a) ? e.a.slice(0, 3) : [], ta = Array.isArray(t.a) ? t.a : ea;
    quiz = normQuiz({ q: { en: e.q, tl: t.q || e.q }, a: ea.map((x, i) => ({ en: x, tl: ta[i] || x })), c: 0 });
  } else {
    takeaway = two(r.takeaway, 240); quote = two(r.quote, 200); quiz = normQuiz(r.quiz);
  }
  const ref = str(r.ref, 60);
  const out = { takeaway: takeaway.en ? takeaway : null, ref: ref || null, quote: quote.en ? quote : null, quiz, tag: WATCH_CONFIG.themes.includes(r.tag) ? r.tag : null, src: src || str(r.src, 10) || "admin" };
  if (out.takeaway && (hasBad(out.takeaway.en) || hasBad(out.takeaway.tl))) out.takeaway = null;
  return out.takeaway || out.quote || out.quiz ? out : null;
}
export function fallbackReaction(v) {
  const vv = v.verse || { vid: THEME_VERSE[v.theme] || "jn316" };
  let ref = vv.ref || null, quote = vv.en ? { en: vv.en, tl: vv.tl || vv.en } : null;
  if (vv.vid && C.V[vv.vid]) { const a = C.V[vv.vid]; ref = a[0]; quote = { en: a[1], tl: a[2] || a[1] }; }
  return { takeaway: null, ref, quote, quiz: v.quiz || null, tag: v.theme || null, src: "fallback" };
}
export function normQuiz(q) {
  if (!q || !q.q || !Array.isArray(q.a) || q.a.length < 2 || q.a.length > 4) return null;
  const tx = (x, n) => (typeof x === "string" ? { en: str(x, n), tl: str(x, n) } : { en: str(x && x.en, n), tl: str(x && (x.tl || x.en), n) });
  const qq = tx(q.q, 160); const a = q.a.map((x) => tx(x, 80));
  const c = Number.isInteger(q.c) && q.c >= 0 && q.c < a.length ? q.c : 0;
  if (!qq.en || a.some((x) => !x.en)) return null;
  return { q: qq, a, c };
}

export class WatchHub {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async all() { const out = []; for (const [, v] of await this.ctx.storage.list({ prefix: "v:" })) out.push(v); return out; }
  async seed() {
    if (this.seeded) return; const st = this.ctx.storage;
    /* Starter feed (idempotent): adds any seed not stored yet; never re-adds one an admin removed. */
    const SEED_VER = "seed:" + CARTOONS.length + ":" + CARTOONS.map((s) => s.vidId).join("").length + ":" + CARTOONS[0].vidId;
    if (!(await st.get(SEED_VER))) {
      const t0 = now(); let i = 0, n = 0;
      for (const s of CARTOONS) { i++; const exId = await st.get("k:" + videoKey(s)); if (exId) { const ex = await st.get("v:" + exId); if (ex && ex.src === "seed") { Object.assign(ex, { title: s.title, author: s.author, handle: s.handle, authorUrl: s.authorUrl, url: s.url, story: s.story || null, lesson: s.lesson || null, theme: s.theme || ex.theme || null, caption: s.caption || null, pinned: !!s.pinned, pinOrder: s.pinOrder || 0, channel: s.channel, verse: normVerse(s.verse), quiz: normQuiz(s.quiz) }); if (ex.reaction && ex.reaction.src === "fallback") delete ex.reaction; await st.put("v:" + ex.id, ex); } continue; } const v = Object.assign({}, s, { status: "approved", src: "seed", ts: t0, approvedAt: t0 - i * 1000, reports: [], verse: normVerse(s.verse), quiz: normQuiz(s.quiz) }); await st.put("v:" + v.id, v); await st.put("k:" + videoKey(v), v.id); n++; }
      await st.put(SEED_VER, { ts: t0, n });
    }
    this.seeded = true;
  }
  async aiReaction(v, force) {
    const st = this.ctx.storage; const ck = "ai:" + v.id;
    if (!force) { const c = await st.get(ck); if (c) return { reaction: c, src: "cache" }; }
    const avail = availableProviders(this.env);
    if (!avail.length) return { reaction: fallbackReaction(v), src: "fallback", reason: "no_provider" };
    const max = Math.max(0, Number(this.env.AI_DAILY_MAX) || SOCIAL_CONFIG.aiDailyDefault);
    const dk = "aic:" + C.phDayNum(); const n = (await st.get(dk)) || 0;
    if (n >= max) return { reaction: fallbackReaction(v), src: "fallback", reason: "daily_cap", cap: max };
    await st.put(dk, n + 1);
    const user = "Video title: " + String(v.title || "").slice(0, 160) + "\nCaption: " + String(v.caption ? v.caption.en : "").slice(0, 200) + "\nCurator note: " + String(v.note || v.userVerse || "").slice(0, 200) + (v.verse && v.verse.ref ? "\nVerse chosen by the curator: " + v.verse.ref : "");
    const out = await askChain(this.env, { system: REACTION_PROMPT, user, maxOut: 600, validate: (j) => normReaction(j, "ai") });
    if (!out.ok) return { reaction: fallbackReaction(v), src: "fallback", reason: "ai_failed", trace: out.trace };
    const r = Object.assign({}, out.value, { provider: out.provider, model: out.model });
    await st.put(ck, r);
    return { reaction: r, src: "ai", provider: out.provider, model: out.model, trace: out.trace, left: max - n - 1 };
  }
  async counts() { const m = {}; for (const [k, c] of await this.ctx.storage.list({ prefix: "rx:" })) m[k.slice(3)] = c; return m; }
  pub(v, cnt) {
    return { pinned: !!v.pinned, channel: v.channel || "main", story: v.story || null, lesson: v.lesson || null, id: v.id, provider: v.provider, vidId: v.vidId, url: v.url, title: v.title, author: v.author, handle: v.handle, authorUrl: v.authorUrl, thumb: v.thumb,
      verse: v.verse || { vid: THEME_VERSE[v.theme] || "jn316" }, quiz: v.quiz || null, theme: v.theme || null, reaction: v.reaction || fallbackReaction(v), rx: cnt || { amen: 0, pray: 0, bless: 0, heart: 0 }, caption: v.caption || null, sharedBy: v.src === "community" ? v.nick : null, ts: v.approvedAt || v.ts };
  }
  async fetch(req) {
    const url = new URL(req.url); const op = url.pathname.replace(/^\/+/, "");
    let b = {}; if (req.method === "POST") { try { b = await req.json(); } catch {} }
    const st = this.ctx.storage;
    await this.seed();
    const chan = (b, m) => { const c = b.channel === "cartoons" ? "cartoons" : "main"; if (c === "cartoons" && !CARTOON_OFFICIAL.includes(String(m.authorUrl || "").replace(/\/$/, ""))) return null; return c; };

    if (op === "feed") {
      const list = (await this.all()).filter((v) => v.status === "approved" && !v.hidden).sort((x, y) => ((y.pinned ? 1 : 0) - (x.pinned ? 1 : 0)) || ((x.pinOrder || 0) - (y.pinOrder || 0)) || ((y.approvedAt || 0) - (x.approvedAt || 0))).slice(0, WATCH_CONFIG.feedMax);
      const cm = await this.counts(); const pop = {}; for (const [k, c] of await st.list({ prefix: "pop:" })) pop[k.slice(4)] = c;
      return j({ videos: list.map((v) => this.pub(v, cm[v.id])), popular: pop });
    }
    /* Anonymous aggregate counts per video (views / completes) for the small "Popular" boost in the on-device feed ranking. No user id is stored. */
    if (op === "pop") {
      const id = str(b.id, 40), k = b.k === "complete" ? "complete" : "view";
      if (!id || !(await st.get("v:" + id))) return j({ ok: false, error: "not_found" }, 404);
      const c = (await st.get("pop:" + id)) || { views: 0, completes: 0 };
      if (k === "complete") c.completes = Math.min(1e7, c.completes + 1); else c.views = Math.min(1e7, c.views + 1);
      await st.put("pop:" + id, c); return j({ ok: true });
    }
    /* Anonymous search-term log for curation (no user id, no device id, no IP stored).
     * Key sl:<day>:<term> = { n: distinct-visitor count, z: zero-result count }. Daily buckets, pruned after 30 days.
     * Dedupe: one count per term per visitor per day, using a salted hash of the IP that lives only 1 day. */
    if (op === "searchlog") {
      const day = manilaDay(Date.now());
      const raw = typeof b.term === "string" ? b.term : "";
      if (raw.length > 60) return j({ ok: true, logged: false });
      const term = normTerm(raw);
      if (!term || term.length < 2 || isGibberish(term) || URL_LIKE.test(raw) || hasBad(term) || EXTRA_BAD.test(term)) return j({ ok: true, logged: false });
      const ip = String(b.ipk || "");
      if (ip) { const dk = "sld:" + day + ":" + ip + ":" + term; if (await st.get(dk)) return j({ ok: true, logged: false }); await st.put(dk, 1); }
      const key = "sl:" + day + ":" + term; const c = (await st.get(key)) || { n: 0, z: 0 };
      c.n = Math.min(1e6, c.n + 1); if (b.results === false || b.results === 0) c.z = Math.min(1e6, c.z + 1);
      await st.put(key, c);
      if (Math.random() < 0.05) { const cut = manilaDay(Date.now() - 30 * 86400000); for (const pre of ["sl:", "sld:"]) for (const [k] of await st.list({ prefix: pre })) { const d = k.split(":")[1]; if (d < cut) await st.delete(k); } }
      return j({ ok: true, logged: true });
    }
    if (op === "admin/searches") {
      const days = Math.max(1, Math.min(30, (b && b.days) | 0 || 7)); const from = manilaDay(Date.now() - (days - 1) * 86400000);
      const agg = {};
      for (const [k, c] of await st.list({ prefix: "sl:" })) { const parts = k.split(":"); const d = parts[1], term = parts.slice(2).join(":"); if (d < from) continue; const a = agg[term] || (agg[term] = { term, count: 0, zero: 0 }); a.count += c.n || 0; a.zero += c.z || 0; }
      const terms = Object.values(agg).sort((x, y) => y.count - x.count || y.zero - x.zero).slice(0, 100).map((a) => ({ term: a.term, count: a.count, zeroResults: a.zero, noResults: a.zero > 0 && a.zero >= a.count / 2 }));
      return j({ ok: true, days, from, terms, gaps: terms.filter((x) => x.noResults).map((x) => x.term) });
    }
    if (op === "mine") {
      const list = (await this.all()).filter((v) => v.uid === b.uid).sort((x, y) => y.ts - x.ts).slice(0, 30);
      return j({ items: list.map((v) => ({ id: v.id, title: v.title, status: v.status, hidden: !!v.hidden, ts: v.ts })), sharer: (await st.get("sh:" + b.uid)) || 0 });
    }
    if (op === "submit") {
      const uid = str(b.uid, 32), nick = str(b.nick, 24), m = b.meta;
      if (!uid || !nick || !m || !m.vidId) return j({ ok: false, error: "bad_request" }, 400);
      if (await st.get("wban:" + uid)) return j({ ok: false, error: "banned" }, 403);
      const day = C.phDayNum(); const dk = "sd:" + uid + ":" + day;
      const n = (await st.get(dk)) || 0;
      if (n >= WATCH_CONFIG.submitPerDay) return j({ ok: false, error: "daily_limit", limit: WATCH_CONFIG.submitPerDay }, 429);
      const key = videoKey(m);
      const existing = await st.get("k:" + key);
      if (existing) { const ev = await st.get("v:" + existing); if (ev && ev.status !== "rejected") return j({ ok: false, error: "duplicate", status: ev.status === "approved" ? "approved" : "pending" }, 409); }
      let note = cleanText(str(b.note, WATCH_CONFIG.noteMax));
      if (note && (hasBad(note) || findBlocked(note))) return j({ ok: false, error: "note_blocked" }, 400);
      let verse = cleanText(str(b.verse, WATCH_CONFIG.verseRefMax));
      if (verse && (hasBad(verse) || findBlocked(verse))) verse = "";
      const v = { id: rid(), status: "pending", src: "community", uid, nick, note, userVerse: verse, ts: now(), reports: [], provider: m.provider, vidId: m.vidId, url: m.url, title: str(m.title, 160), author: str(m.author, 80), handle: str(m.handle, 60), authorUrl: str(m.authorUrl, 400), thumb: str(m.thumb, 400) };
      await st.put("v:" + v.id, v); await st.put("k:" + key, v.id); await st.put(dk, n + 1);
      return j({ ok: true, id: v.id, status: "pending", left: WATCH_CONFIG.submitPerDay - n - 1 });
    }
    if (op === "report") {
      const v = await st.get("v:" + str(b.id, 40)); const uid = str(b.uid, 32);
      if (!v || v.status !== "approved" || !uid) return j({ ok: false, error: "not_found" }, 404);
      v.reports = v.reports || [];
      if (!v.reports.some((r) => r.uid === uid)) v.reports.push({ uid, reason: str(b.reason, 20) || "other", ts: now() });
      if (!v.hidden && v.reports.length >= WATCH_CONFIG.reportsToHide) { v.hidden = 1; v.hiddenAt = now(); }
      await st.put("v:" + v.id, v);
      return j({ ok: true, hidden: !!v.hidden });
    }

    /* ---- user reactions (real counts only) + short takeaways ---- */
    if (op === "social") {
      const id = str(b.id, 40), uid = str(b.uid, 32); const v = await st.get("v:" + id);
      if (!v || v.status !== "approved" || v.hidden) return j({ ok: false, error: "not_found" }, 404);
      const tks = []; for (const [, t] of await st.list({ prefix: "tk:" + id + ":", reverse: true, limit: 120 })) if (!t.hidden) tks.push({ id: t.id, uid: t.uid, nick: t.nick, text: t.text, ts: t.ts });
      return j({ ok: true, rx: (await st.get("rx:" + id)) || { amen: 0, pray: 0, bless: 0, heart: 0 }, mine: (await st.get("rxu:" + id + ":" + uid)) || [], takeaways: tks.slice(0, SOCIAL_CONFIG.takeawaysShown) });
    }
    if (op === "react") {
      const id = str(b.id, 40), uid = str(b.uid, 32), k = str(b.k, 8);
      if (!RX_KINDS.includes(k) || !uid) return j({ ok: false, error: "bad_request" }, 400);
      const v = await st.get("v:" + id); if (!v || v.status !== "approved" || v.hidden) return j({ ok: false, error: "not_found" }, 404);
      const uk = "rxu:" + id + ":" + uid; const mine = (await st.get(uk)) || []; const c = (await st.get("rx:" + id)) || { amen: 0, pray: 0, bless: 0, heart: 0 };
      const on = !mine.includes(k);
      if (on) { mine.push(k); c[k] = (c[k] || 0) + 1; } else { mine.splice(mine.indexOf(k), 1); c[k] = Math.max(0, (c[k] || 0) - 1); }
      await st.put(uk, mine); await st.put("rx:" + id, c);
      return j({ ok: true, rx: c, mine, on });
    }
    if (op === "takeaway") {
      const id = str(b.id, 40), uid = str(b.uid, 32), nick = str(b.nick, 24);
      if (!uid || !nick) return j({ ok: false, error: "bad_request" }, 400);
      if (await st.get("wban:" + uid)) return j({ ok: false, error: "banned" }, 403);
      const v = await st.get("v:" + id); if (!v || v.status !== "approved" || v.hidden) return j({ ok: false, error: "not_found" }, 404);
      const raw = typeof b.text === "string" ? b.text.trim() : "";
      if (!raw) return j({ ok: false, error: "empty" }, 400);
      if (raw.length > SOCIAL_CONFIG.takeawayMax) return j({ ok: false, error: "too_long", max: SOCIAL_CONFIG.takeawayMax }, 400);
      const text = cleanText(raw, SOCIAL_CONFIG.takeawayMax);
      if (!text || hasBad(text) || findBlocked(text)) return j({ ok: false, error: "blocked_words" }, 400);
      const one = "tku:" + id + ":" + uid; if (await st.get(one)) return j({ ok: false, error: "already_shared" }, 409);
      const dk = "tkd:" + uid + ":" + C.phDayNum(); const n = (await st.get(dk)) || 0;
      if (n >= SOCIAL_CONFIG.takeawaysPerDay) return j({ ok: false, error: "daily_limit" }, 429);
      const t = { id: String(now()).padStart(14, "0") + rid().slice(0, 4), vid: id, uid, nick, text, ts: now(), reports: [] };
      await st.put("tk:" + id + ":" + t.id, t); await st.put(one, t.id); await st.put(dk, n + 1);
      return j({ ok: true, takeaway: { id: t.id, uid, nick, text, ts: t.ts } });
    }
    if (op === "treport") {
      const id = str(b.id, 40), tid = str(b.tid, 24), uid = str(b.uid, 32); const key = "tk:" + id + ":" + tid;
      const t = await st.get(key); if (!t || !uid) return j({ ok: false, error: "not_found" }, 404);
      if (t.uid === uid) return j({ ok: false, error: "own" }, 400);
      if (!t.reports.some((r) => r.uid === uid)) t.reports.push({ uid, ts: now() });
      if (!t.hidden && t.reports.length >= SOCIAL_CONFIG.reportsToHideTakeaway) { t.hidden = 1; t.hiddenAt = now(); }
      await st.put(key, t); return j({ ok: true, hidden: !!t.hidden });
    }

    /* ---- admin (the Worker checks the Bearer token before forwarding) ---- */
    if (op === "admin/ai") {
      const v = await st.get("v:" + str(b.id, 40)); if (!v) return j({ ok: false, error: "not_found" }, 404);
      const r = await this.aiReaction(v, !!b.force); return j(Object.assign({ ok: true, ai: availableProviders(this.env).length > 0, providers: availableProviders(this.env) }, r));
    }
    if (op === "admin/takeaways") { const out = []; for (const [, t] of await st.list({ prefix: "tk:" })) if (t.hidden || t.reports.length) out.push(t); return j({ takeaways: out.sort((x, y) => (y.hiddenAt || 0) - (x.hiddenAt || 0)).slice(0, 200) }); }
    if (op === "admin/takeaway") { const key = "tk:" + str(b.vid, 40) + ":" + str(b.id, 24); const t = await st.get(key); if (!t) return j({ ok: false }, 404); if (b.action === "restore") { t.hidden = 0; t.reports = []; await st.put(key, t); } else { await st.delete(key); } return j({ ok: true }); }
    if (op === "admin/queue") {
      const all = await this.all();
      return j({ pending: all.filter((v) => v.status === "pending").sort((x, y) => x.ts - y.ts), reported: all.filter((v) => v.status === "approved" && (v.hidden || (v.reports || []).length)).sort((x, y) => (y.hiddenAt || 0) - (x.hiddenAt || 0)) });
    }
    if (op === "admin/feed") { const all = await this.all(); return j({ videos: all.filter((v) => v.status === "approved").sort((x, y) => (y.approvedAt || 0) - (x.approvedAt || 0)) }); }
    if (op === "admin/add") {
      const m = b.meta; if (!m || !m.vidId) return j({ ok: false, error: "bad_video" }, 400);
      const key = videoKey(m); const ex = await st.get("k:" + key);
      if (ex) { const ev = await st.get("v:" + ex); if (ev && ev.status === "approved") return j({ ok: false, error: "duplicate" }, 409); }
      const ch = chan(b, m); if (!ch) return j({ ok: false, error: "not_official_channel" }, 400);
      const v = { id: rid(), status: "approved", src: "admin", channel: ch, story: normStory(b.story), lesson: LESSON_RE.test(b.lesson || "") ? b.lesson : null, ts: now(), approvedAt: now(), reports: [], provider: m.provider, vidId: m.vidId, url: m.url, title: str(m.title, 160), author: str(m.author, 80), handle: str(m.handle, 60), authorUrl: str(m.authorUrl, 400), thumb: str(m.thumb, 400),
        verse: normVerse(b.verse), quiz: normQuiz(b.quiz), theme: WATCH_CONFIG.themes.includes(b.theme) ? b.theme : null, caption: b.caption ? { en: str(b.caption.en, 200), tl: str(b.caption.tl || b.caption.en, 200) } : null };
      v.caption = v.caption; v.note = str(b.note, 200);
      v.reaction = normReaction(b.reaction, "admin") || (await this.aiReaction(v)).reaction;
      await st.put("v:" + v.id, v); await st.put("k:" + key, v.id);
      return j({ ok: true, video: v });
    }
    if (op === "admin/approve") {
      const v = await st.get("v:" + str(b.id, 40)); if (!v || v.status !== "pending") return j({ ok: false, error: "not_pending" }, 404);
      if (b.channel) { const ch = chan(b, v); if (!ch) return j({ ok: false, error: "not_official_channel" }, 400); v.channel = ch; }
      if (b.story) v.story = normStory(b.story); if (LESSON_RE.test(b.lesson || "")) v.lesson = b.lesson;
      v.status = "approved"; v.approvedAt = now(); v.verse = normVerse(b.verse) || v.verse || null; v.quiz = normQuiz(b.quiz) || null; v.theme = WATCH_CONFIG.themes.includes(b.theme) ? b.theme : v.theme || null;
      v.reviewer = str(b.reviewer, 40) || "admin";
      if (b.note) v.note = str(b.note, 200);
      v.reaction = normReaction(b.reaction, "admin") || (await this.aiReaction(v)).reaction;
      await st.put("v:" + v.id, v);
      let sh = 0; if (v.uid) { sh = ((await st.get("sh:" + v.uid)) || 0) + 1; await st.put("sh:" + v.uid, sh); }
      return j({ ok: true, video: this.pub(v), uid: v.uid || null, title: v.title, sharer: sh });
    }
    if (op === "admin/reject") {
      const v = await st.get("v:" + str(b.id, 40)); if (!v || v.status !== "pending") return j({ ok: false, error: "not_pending" }, 404);
      v.status = "rejected"; v.rejectedAt = now(); v.reason = str(b.reason, 120); await st.put("v:" + v.id, v);
      return j({ ok: true });
    }
    if (op === "admin/edit") {
      const v = await st.get("v:" + str(b.id, 40)); if (!v) return j({ ok: false, error: "not_found" }, 404);
      if ("verse" in b) v.verse = normVerse(b.verse); if ("quiz" in b) v.quiz = normQuiz(b.quiz); if ("theme" in b) v.theme = WATCH_CONFIG.themes.includes(b.theme) ? b.theme : null; if ("reaction" in b) v.reaction = normReaction(b.reaction, "admin");
      await st.put("v:" + v.id, v); return j({ ok: true, video: v });
    }
    if (op === "admin/remove") { const v = await st.get("v:" + str(b.id, 40)); if (!v) return j({ ok: false }, 404); v.status = "removed"; await st.put("v:" + v.id, v); return j({ ok: true }); }
    if (op === "admin/restore") { const v = await st.get("v:" + str(b.id, 40)); if (!v) return j({ ok: false }, 404); v.hidden = 0; v.reports = []; await st.put("v:" + v.id, v); return j({ ok: true }); }
    if (op === "admin/moderator") { const uid = str(b.uid, 32); if (!/^[a-f0-9]{16}$/.test(uid)) return j({ ok: false, error: "bad_uid" }, 400); if (b.on) await st.put("mod:" + uid, { ts: now(), note: str(b.note, 80) }); else await st.delete("mod:" + uid); return j({ ok: true }); }
    if (op === "admin/moderators") { const out = []; for (const [k, v] of await st.list({ prefix: "mod:" })) out.push(Object.assign({ uid: k.slice(4) }, v)); return j({ moderators: out }); }
    if (op === "admin/stats") { const all = await this.all(); const c = {}; for (const v of all) c[v.status] = (c[v.status] || 0) + 1; return j({ counts: c, hidden: all.filter((v) => v.hidden).length, aiToday: (await st.get("aic:" + C.phDayNum())) || 0, aiCap: Number(this.env.AI_DAILY_MAX) || SOCIAL_CONFIG.aiDailyDefault, aiKey: availableProviders(this.env).length > 0, aiProviders: availableProviders(this.env) }); }
    if (op === "ismod") return j({ mod: !!(await st.get("mod:" + str(b.uid, 32))) });
    return j({ error: "unknown_op" }, 404);
  }
}
