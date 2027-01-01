import { handleCreatorLookup, refreshCreatorIndexCron } from "./creator-index.js";
import { isBlockedNonChristian, christianContentGate, BLOCKED_VOL_RE, AI_SLOP_RE } from "./ingest.js";
import { publicLearned } from "./intellearn.js";   /* TA-85 */
import { AI_MUSIC_RE } from "./ingest.js";
/**
 * WatchHub - one Durable Object (name "global") holding the curated Watch feed.
 *  - approved: shown in the app's Watch tab (admin-added or approved community submissions)
 *  - pending: community submissions; NEVER public until an admin approves
 *  - reports: 1 report (Dec 17f, was 3) hide a video pending admin review
 *  - moderators: role flag the admin can grant (stored only; nothing auto-approves)
 * Internal API only (the Worker validates devices, nicknames and oEmbed before calling it).
 */
import { cleanText, hasBad, findBlocked } from "./moderation.js";
import { videoKey } from "./video.js";
import { shortsFarmSpam, SPAM_PURGE } from "./ingest.js";
import { isCuratedOut, cleanTitle } from "./curation.js";   /* Build 1231c: blocklist, non-English default guard, Togi cap, title cleanup */
import { isAttackVideoObj, isAttackOrDramaVideo } from "./attack.js";
import { communityDoOp } from "./community.js";   /* TA-66 */   /* TA-55: no attack / callout / drama videos */
import * as C from "./core.js";
import { SYNONYMS as SYN, edit1 as edit1s, norm as normS2 } from "./ingest.js";
import { planFor, PLANS, fuzzyEq, lev, distinctWords, SENSATIONAL_EXTRA, OFFICIAL_MUSIC_CH } from "./searchlive.js";
import { SENSATIONAL_RE } from "./ingest.js";
const STOP = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "video", "videos"]);
import { CARTOONS, CARTOON_OFFICIAL } from "./cartoons.js";
import { TIER1 } from "./tier1-seed.js";
import { getSeedPoolReels, getLiveCachedReels, getRetiredSet, getDeviceSeen, updateDeviceSeen, rankReelsForDevice, refillTrustedChannelsLive, runWeeklyReelRetirement, getQuotaState, REELS_POOL_META } from "./reels-pool.js";
/* TA-50: moved from the removed grok.js (Buddy reaction prompt for the cached per-video reaction chain) */
const REACTION_PROMPT = [
  "You write a short Christian reaction from Buddy (a friendly host and helper who always points to Jesus, and never speaks as Jesus or God) for a short video in a Bible-based app. Buddy's motto is John 3:30.",
  "Be Jesus-centered, ecumenical and Catholic-friendly. Never attack any church. No medical advice. Never invent facts about the video beyond the given title, caption and curator note.",
  "Return ONLY a JSON object with this exact shape:",
  '{"en":{"takeaway":"max 2 short sentences pointing to Jesus","quote":"short verse quote","q":"one question about the video message","a":["correct","wrong","wrong"]},"tl":{"takeaway":"same in Tagalog/Taglish","quote":"same verse in Tagalog","q":"same question in Tagalog","a":["tama","mali","mali"]},"ref":"Book chapter:verse","tag":"one of love|hope|peace|courage|joy|forgive|prayer|trust|comfort|worship|family|kids"}',
  "The first answer in a is the correct one. Keep each answer under 60 characters. Keep quotes under 160 characters."
].join("\n");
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

export const WATCH_CONFIG = { submitPerDay: 3, reportsToHide: 1, noteMax: 140, verseRefMax: 60, feedMax: 1500, themes: ["love", "hope", "peace", "courage", "joy", "forgive", "prayer", "trust", "comfort", "worship", "family", "kids"] };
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
    /* TA-28: owner-approved Tier 1 Shorts go live at once (curated + verified, so no per-creator-day cap); channels join cfg:trusted. */
    const T1K = "tier1:" + TIER1.ver;
    if (!(await st.get(T1K))) {
      const t0 = now(); let n = 0, up = 0;
      for (let i = 0; i < TIER1.reels.length; i++) {
        const d = TIER1.reels[i], id = d.vidId, url = "https://www.youtube.com/" + d.handle;
        const exId = await st.get("k:youtube:" + id);
        if (exId) { const ex = await st.get("v:" + exId); if (ex) { if (!ex.handle) { ex.handle = d.handle; ex.authorUrl = url; } if (!ex.verse && d.verse) ex.verse = normVerse(d.verse); await st.put("v:" + exId, ex); up++; } continue; }
        const v = { id: rid(), status: "approved", src: "tier1", channel: d.kids ? "cartoons" : "main", story: null, lesson: null, ts: t0 - i * 1000, approvedAt: t0 - i * 1000, reports: [], provider: "youtube", vidId: id,
          url: "https://www.youtube.com/shorts/" + id, title: str(d.title, 160), author: str(d.creator, 80), handle: d.handle, authorUrl: url, thumb: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
          verse: normVerse(d.verse), sharedBy: d.sharedBy ? str(d.sharedBy, 40) : undefined, searchKeys: (d.searchKeys || []).map((x) => str(x, 40)).slice(0, 4), quiz: null, theme: (d.topics || []).find((t) => WATCH_CONFIG.themes.includes(t)) || null, caption: null, tier: 1 };
        v.reaction = fallbackReaction(v);
        await st.put("v:" + v.id, v); await st.put("k:youtube:" + id, v.id); await st.put("ing:" + id, { s: "added", t: t0, tier1: 1 }); n++;
      }
      const tl = (await st.get("cfg:trusted")) || [];
      for (const c of TIER1.channels) if (!tl.some((x) => x.id === c.id)) tl.push({ id: c.id, name: str(c.name, 80), kids: false });
      await st.put("cfg:trusted", tl.slice(0, 200));
      await st.put(T1K, { ts: t0, n, up });
    }
    /* TA-55 (Dec 19 2026): purge attack / callout / drama / reaction hit-piece videos + the blocked
     * "Real Talk with Jordan Riley" channel (and 7dDpDjqMOf0) from the WatchHub catalog (idempotent). */
    const ATK = "purge:attack-drama-ta64";
    if (!(await st.get(ATK))) {
      const removed = [];
      for (const [k, v] of await st.list({ prefix: "v:" })) {
        if (!v) continue;
        if (isAttackVideoObj(v) || v.vidId === "7dDpDjqMOf0") {
          removed.push({ id: v.id, vidId: v.vidId, title: String(v.title || "").slice(0, 120), author: String(v.author || "").slice(0, 60), status: v.status });
          await st.delete(k);
          if (v.provider && v.vidId) {
            await st.delete("k:" + v.provider + ":" + v.vidId);
            await st.put("ing:" + v.vidId, { s: "reject", r: "attack_or_drama", t: now() });
          }
        }
      }
      await st.put(ATK, { ts: now(), removed: removed.length, items: removed.slice(0, 300) });
    }
    /* TA-39 (?v=1217y): purge previously ingested AI-music farm videos from WatchHub DO (idempotent) */
    /* Build 1230e: purge non-Christian, secular EDM/rave, AI slop farms, and off-topic channels from WatchHub DO (idempotent) */
    const NCPK = "purge:non-christian-1230e";
    if (!(await st.get(NCPK))) {
      const removed = [];
      for (const [k, v] of await st.list({ prefix: "v:" })) {
        if (!v) continue;
        if (isBlockedNonChristian(v) || isAttackVideoObj(v)) {
          removed.push({ id: v.id, vidId: v.vidId, title: String(v.title || "").slice(0, 120), author: String(v.author || "").slice(0, 60) });
          await st.delete(k);
          if (v.provider && v.vidId) {
            await st.delete("k:" + v.provider + ":" + v.vidId);
            await st.put("ing:" + v.vidId, { s: "reject", r: "non_christian_1230e", t: now() });
          }
        }
      }
      await st.put(NCPK, { ts: now(), removed: removed.length, items: removed.slice(0, 300) });
    }
    const AIPK = "purge:ai-music-1217y";
    if (!(await st.get(AIPK))) {
      let removed = 0;
      for (const [k, v] of await st.list({ prefix: "v:" })) {
        if (!v) continue;
        const hay = String(v.title || "") + " " + String(v.author || "") + " " + String(v.handle || "");
        if (AI_MUSIC_RE.test(hay)) {
          await st.delete(k);
          if (v.provider && v.vidId) await st.delete("k:" + v.provider + ":" + v.vidId);
          removed++;
        }
      }
      await st.put(AIPK, { ts: now(), removed });
    }
    /* TA-39 (?v=1217y): expand free 6-hour cron trusted channels with verified real Teen + official Christian Music artist channels */
    const CRONK = "cron:teen-music-1217y";
    if (!(await st.get(CRONK))) {
      const EXTRA_TRUSTED = [
        /* Real Teen channels */
        { id: "UCVfwlh9XpX2Y_tQfjeln9QA", name: "BibleProject", kids: false },
        { id: "UC5ft8HAMIhEb6CJzNq2XY-Q", name: "Switch Youth", kids: false },
        { id: "UCTsRTfwxwj4_ep_MNM17lqg", name: "Impact Video Ministries", kids: false },
        { id: "UCFOwIsXQ-MN3MkYIagbfPNw", name: "Spoken Gospel", kids: false },
        { id: "UCKr-liguaGWMf3f94eQXsug", name: "Give Me An Answer (Cliffe Knechtle)", kids: false },
        { id: "UC4eJeRKPPpmpy0HbvoYhDSQ", name: "Bryce Crawford", kids: false },
        /* Real official Christian Music artist / label channels (zero AI music) */
        { id: "UCE8NoMFnai3tTuwdiQJ-78A", name: "Skillet", kids: false },
        { id: "UCLtNLP4wxWCVUv8bSgIfNvw", name: "Forrest Frank", kids: false },
        { id: "UCUvrv1Ox5rRwzG-SHCN7zrg", name: "Brandon Lake", kids: false },
        { id: "UCSf-NCzjwcnXErUBW_qeFvA", name: "Elevation Worship", kids: false },
        { id: "UCPJFvbf8tNE9-_aYgeXfdKA", name: "Lauren Daigle", kids: false },
        { id: "UCba2ts-4Sikp-65nK6qPhiA", name: "Reach Records", kids: false },
        { id: "UCGmtDrMebeJCq2jgvboJ7Jg", name: "NEEDTOBREATHE", kids: false },
        { id: "UCsRNNa6CrWtaXW5UhLGxVgw", name: "Capital Kings", kids: false },
        { id: "UCv8xpzILpS2IKEd8CUuGd-Q", name: "Thousand Foot Krutch", kids: false },
        { id: "UCvOca8do9ZtAkjytg_AU-JA", name: "Phil Wickham", kids: false },
        { id: "UCT8-g1d11o6fkxMNk2p5tWA", name: "TobyMac", kids: false },
        { id: "UC2q3C_Ywn-JprYAd-_opCKA", name: "Crowder", kids: false }
      ];
      const tl = (await st.get("cfg:trusted")) || [];
      let added = 0;
      for (const c of EXTRA_TRUSTED) {
        if (!tl.some((x) => x.id === c.id)) { tl.push(c); added++; }
      }
      await st.put("cfg:trusted", tl.slice(0, 200));
      await st.put(CRONK, { ts: now(), added, total: tl.length });
    }
    /* Phase 3 (?v=1218f): owner-approved Mark Barclay Ministries (Dr. Mark T. Barclay) trusted channel */
    const MBMK = "cron:mbm-1218f";
    if (!(await st.get(MBMK))) {
      const tl = (await st.get("cfg:trusted")) || [];
      const mbm = { id: "UCmfT0wt28Nlx22DU9cVgRyQ", name: "Mark Barclay Ministries (Mark T. Barclay)", kids: false };
      let added = 0;
      if (!tl.some((x) => x.id === mbm.id)) { tl.push(mbm); added = 1; }
      await st.put("cfg:trusted", tl.slice(0, 200));
      await st.put(MBMK, { ts: now(), added, total: tl.length });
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
    return { pinned: !!v.pinned, channel: v.channel || "main", story: v.story || null, lesson: v.lesson || null, id: v.id, provider: v.provider, vidId: v.vidId, url: v.url, title: cleanTitle(v.title), author: v.author, handle: v.handle, authorUrl: v.authorUrl, thumb: v.thumb,
      verse: v.verse || { vid: THEME_VERSE[v.theme] || "jn316" }, quiz: v.quiz || null, theme: v.theme || null, reaction: v.reaction || fallbackReaction(v), rx: cnt || { amen: 0, pray: 0, bless: 0, heart: 0 }, caption: v.caption || null, sharedByViewer: !!(v.sharedByViewer || v.src === "viewer"), sharedBy: (v.sharedByViewer || v.src === "viewer") ? (v.sharedBy || "") : (v.src === "community" ? v.nick : null), sharedNote: v.sharedNote || null, sharedAt: v.sharedAt || null, weeklyHelpful: !!v.weeklyHelpful, ts: v.approvedAt || v.ts, vertical: v.vertical !== false, durationSec: v.durationSec || 0, category: v.category || null };
  }
  /* TA-20: rolling community engagement for Daily (24h) / Weekly (7d) Trends. Tiny time buckets, self-pruning:
   *   trh:<hourIndex> = { id: [amens, saves, completions] }  (kept 25 h)     trd:<dayIndex> = same per UTC day (kept 8 days)
   * ids: Reel video id, clip part id "clip:<v>:<start>-<end>", or "s:<seriesId>". Max 400 ids per bucket (lowest dropped). */
  async trBump(add) {
    const ids = Object.keys(add || {}).filter((id) => add[id] && add[id].some((x) => x)).slice(0, 60);
    if (!ids.length) return;
    const st = this.ctx.storage, t = Date.now(), H = Math.floor(t / 3600000), D = Math.floor(t / 86400000);
    const hk = "trh:" + H, dk = "trd:" + D;
    const got = await st.get([hk, dk]); const w = {};
    for (const k of [hk, dk]) {
      const m = got.get(k) || {};
      for (const id of ids) { const c = m[id] || [0, 0, 0]; for (let i = 0; i < 3; i++) c[i] = Math.max(0, Math.round(((+c[i] || 0) + Math.max(-3, Math.min(7, +add[id][i] || 0))) * 10) / 10); if (c[0] || c[1] || c[2]) m[id] = c; else delete m[id]; }
      const keys = Object.keys(m);
      if (keys.length > 400) keys.sort((a, b) => (m[a][0] + 2 * m[a][1] + m[a][2]) - (m[b][0] + 2 * m[b][1] + m[b][2])).slice(0, keys.length - 400).forEach((id) => delete m[id]);
      w[k] = m;
    }
    await st.put(w);
    if (!got.get(hk)) {   /* first write in a new hour: prune old buckets */
      const del = [];
      for (const [k] of await st.list({ prefix: "trh:" })) if (+k.slice(4) < H - 24) del.push(k);
      for (const [k] of await st.list({ prefix: "trd:" })) if (+k.slice(4) < D - 7) del.push(k);
      if (del.length) await st.delete(del.slice(0, 128));
    }
  }
  async trSums() {
    const st = this.ctx.storage, t = Date.now(), H = Math.floor(t / 3600000), D = Math.floor(t / 86400000);
    const d = {}, w = {};
    const add = (m, src) => { for (const [id, c] of Object.entries(src || {})) { const x = m[id] || (m[id] = [0, 0, 0]); for (let i = 0; i < 3; i++) x[i] = Math.round((x[i] + (+c[i] || 0)) * 10) / 10; } };
    for (const [k, m] of await st.list({ prefix: "trh:" })) if (+k.slice(4) > H - 24) add(d, m);
    for (const [k, m] of await st.list({ prefix: "trd:" })) if (+k.slice(4) > D - 7) add(w, m);
    return { d, w };
  }
  /* ---------- Build 1231b: Netflix-style "Top 10 in <Country>" (rolling 7 days, per country, each device once per video per signal).
     Stores only a short device id + video id + country code. Never stores IP addresses. ---------- */
  async top10Record(country, vid, metric, dev) {
    try {
      const st = this.ctx.storage;
      country = /^[A-Z]{2}$/.test(String(country || "")) ? String(country) : "XX";
      vid = String(vid || "").trim().slice(0, 60); dev = String(dev || "").trim().slice(0, 64);
      if (!vid || !/^[A-Za-z0-9_:.-]{2,60}$/.test(vid) || !dev || !["c", "h", "s", "a"].includes(metric)) return;
      const D = Math.floor(Date.now() / 86400000);
      const uk = "t10u:" + country + ":" + metric + ":" + vid + ":" + dev;
      const prev = await st.get(uk);
      if (prev && D - (+prev) < 7) return;
      await st.put(uk, D);
      for (const cc of [country, "ZZ"]) {
        const ck = "t10c:" + D + ":" + cc;
        const row = (await st.get(ck)) || {};
        const x = row[vid] || (row[vid] = [0, 0, 0, 0]);
        x["chsa".indexOf(metric)]++;
        await st.put(ck, row);
        const dk = "t10d:" + D + ":" + cc;
        const dv = (await st.get(dk)) || {};
        if (!dv[dev] && Object.keys(dv).length < 5000) { dv[dev] = 1; await st.put(dk, dv); }
      }
      if (Math.random() < 0.02) {
        const del = [];
        for (const [k, d] of await st.list({ prefix: "t10u:" })) if (D - (+d) >= 7) del.push(k);
        for (const pre of ["t10c:", "t10d:"]) for (const [k] of await st.list({ prefix: pre })) { const dd = +k.slice(pre.length, k.lastIndexOf(":")); if (dd < D - 7) del.push(k); }
        for (let i = 0; i < del.length; i += 128) await st.delete(del.slice(i, i + 128));
      }
    } catch (e) {}
  }
  async top10Agg(cc, D) {
    const st = this.ctx.storage, vids = {}, devs = new Set();
    for (let d = D - 6; d <= D; d++) {
      const row = (await st.get("t10c:" + d + ":" + cc)) || {};
      for (const [id, x] of Object.entries(row)) { const y = vids[id] || (vids[id] = [0, 0, 0, 0]); for (let i = 0; i < 4; i++) y[i] += x[i] | 0; }
      const dv = (await st.get("t10d:" + d + ":" + cc)) || {};
      for (const k of Object.keys(dv)) devs.add(k);
    }
    const score = (x) => x[0] * 2 + x[1] * 3 + x[2] * 3 + x[3] * 1;
    const list = Object.entries(vids).map(([id, x]) => ({ id, finishes: x[0], helped: x[1], shares: x[2], amen: x[3], score: score(x) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || b.helped - a.helped);
    return { list, devices: devs.size };
  }
  async top10Get(country) {
    country = /^[A-Z]{2}$/.test(String(country || "")) ? String(country) : "XX";
    const D = Math.floor(Date.now() / 86400000);
    const c = await this.top10Agg(country, D), g = await this.top10Agg("ZZ", D);
    const out = [], seen = new Set();
    const push = (x, src) => { if (out.length < 40 && !seen.has(x.id)) { seen.add(x.id); out.push(Object.assign({ src }, x)); } };
    c.list.forEach((x) => push(x, "country"));
    const filled = c.devices < 30 || out.length < 10;
    if (filled) g.list.forEach((x) => push(x, "global"));
    if (out.length < 10) {
      const sc = {};
      const add = (id, n) => { if (id) sc[id] = (sc[id] || 0) + n; };
      try { for (const [k, t] of await this.ctx.storage.list({ prefix: "hlp:", limit: 2500 })) if (t && t.n) add(k.slice(4), (t.n | 0) * 3); } catch {}
      try { for (const [k, b] of await this.ctx.storage.list({ prefix: "bst:", limit: 2500 })) if (b) add(k.slice(4), ((b.k && (b.k.amen | 0)) || (b.n | 0))); } catch {}
      try { const vm = (await this.ctx.storage.get("intel:vids")) || {}; for (const [id, v] of Object.entries(vm)) add(id, (v.completes | 0) * 2 + (v.shares | 0) * 2); } catch {}
      Object.entries(sc).map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score).forEach((x) => push(x, "alltime"));
    }
    return { ok: true, country, devices: c.devices, filledFromGlobal: filled, items: out, updatedAt: new Date().toISOString() };
  }

  async fetch(req) {
    const url = new URL(req.url); const op = url.pathname.replace(/^\/+/, "");
    let b = {}; if (req.method === "POST") { try { b = await req.json(); } catch {} }
    const st = this.ctx.storage;
    await this.seed();
    const chan = (b, m) => { const c = b.channel === "cartoons" ? "cartoons" : "main"; if (c === "cartoons" && !CARTOON_OFFICIAL.includes(String(m.authorUrl || "").replace(/\/$/, ""))) return null; return c; };

    /* TA-86 item 11 add-on: web push subscriptions (anonymous; endpoint + keys only). Sending stays off until VAPID secrets exist. */
    if (op === "push/sub" && req.method === "POST") {
      const sub = b && b.sub, ep = sub && typeof sub.endpoint === "string" ? sub.endpoint : "";
      if (!/^https:\/\//.test(ep) || ep.length > 1024 || !sub.keys || typeof sub.keys.p256dh !== "string" || typeof sub.keys.auth !== "string") return j({ ok: false, error: "bad_sub" }, 400);
      const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ep)))].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
    /* TA-86 follow-up: push sender storage helpers (called only by the worker cron sender) */
    if (op === "push/list") {
      const subs = []; for (const [k, v] of await st.list({ prefix: "push:", limit: 2000 })) { if (v && v.endpoint) subs.push(Object.assign({ h: k.slice(5) }, v)); }
      return j({ ok: true, subs });
    }
    if (op === "push/mark") { const h = str(b.h, 40); const cur = h ? await st.get("push:" + h) : null; if (cur) { cur.lastSentAt = Number(b.at) || Date.now(); await st.put("push:" + h, cur); } return j({ ok: true }); }
    if (op === "push/remove") { const h = str(b.h, 40); if (h) await st.delete("push:" + h); return j({ ok: true }); }
    if (op === "push/state") {
      if (b && b.set && typeof b.set === "object") { const cur = (await st.get("pushstate")) || {}; await st.put("pushstate", Object.assign(cur, b.set)); }
      return j({ ok: true, state: (await st.get("pushstate")) || {} });
    }
      if (b.remove) { await st.delete("push:" + h); return j({ ok: true, removed: true }); }
      await st.put("push:" + h, { endpoint: ep, keys: { p256dh: sub.keys.p256dh.slice(0, 200), auth: sub.keys.auth.slice(0, 100) }, standalone: !!b.standalone, kids: !!b.kids, tz: (typeof b.tz === "string" && /^[A-Za-z0-9_+\-\/]{1,64}$/.test(b.tz)) ? b.tz : "", at: Date.now() });
      return j({ ok: true });
    }
    /* 1.0.11 diagnostics: keep the last ~500 anonymous player events for ~2 days, in chunks of 50 (few writes). */
    if (op === "diag/put") {
      const evs = Array.isArray(b.events) ? b.events.slice(0, 60) : [];
      if (!evs.length) return j({ ok: true });
      const meta = (await st.get("diag:meta")) || { n: 0 };
      let n = meta.n | 0;
      let key = "diag:" + String(n).padStart(6, "0");
      let chunk = (await st.get(key)) || [];
      for (const e of evs) {
        if (chunk.length >= 50) { await st.put(key, chunk); n++; key = "diag:" + String(n).padStart(6, "0"); chunk = []; }
        chunk.push(e);
      }
      await st.put(key, chunk);
      const cutoff = Date.now() - 2 * 86400000;
      for (let k = Math.max(0, n - 10); k < n; k++) { const kk = "diag:" + String(k).padStart(6, "0"); if (k < n - 9) { await st.delete(kk); continue; } }
      await st.put("diag:meta", { n });
      return j({ ok: true });
    }
    if (op === "diag/get") {
      const meta = (await st.get("diag:meta")) || { n: 0 };
      const n = meta.n | 0; let out = [];
      for (let k = Math.max(0, n - 10); k <= n; k++) { const c = (await st.get("diag:" + String(k).padStart(6, "0"))) || []; out = out.concat(c); }
      return j({ ok: true, count: out.length, events: out.slice(-500) });
    }
    /* Series screen storage (series.js): plain values under "ser:" keys, read and written in batches */
    if (op === "series/get") { const keys = Array.isArray(b.keys) ? b.keys.slice(0, 64).map((k) => "ser:" + String(k).slice(0, 80)) : []; const out = {}; if (keys.length) for (const [k, v] of await st.get(keys)) out[k.slice(4)] = v; return j({ ok: true, values: out }); }
    if (op === "series/put") { const e = b.entries && typeof b.entries === "object" ? b.entries : {}; const w = {}; const del = []; for (const k of Object.keys(e).slice(0, 64)) { const key = "ser:" + String(k).slice(0, 80); if (e[k] === null) del.push(key); else w[key] = e[k]; } if (Object.keys(w).length) await st.put(w); if (del.length) await st.delete(del); return j({ ok: true }); }
    /* TA-41 (?v=1218b): Live Church -> Replay -> Auto-Sliced Series tracking (capped at 30 tracked, 400 done) */
    if (op === "live/track") {
      const items = Array.isArray(b.items) ? b.items : [];
      const tracked = (await st.get("live:tracked")) || [];
      const done = new Set((await st.get("live:done")) || []);
      const have = new Set(tracked.map((x) => x && x.id));
      let added = 0;
      for (const it of items.slice(0, 20)) {
        const id = str(it && it.id, 16);
        if (!/^[\w-]{11}$/.test(id) || done.has(id) || have.has(id)) continue;
        tracked.unshift({ id, title: str(it.title, 160), author: str(it.author, 80), channelId: str(it.channelId || "", 32), seenAt: Number(it.seenAt) || now() });
        have.add(id); added++;
      }
      await st.put("live:tracked", tracked.slice(0, 30));
      return j({ ok: true, added, total: Math.min(30, tracked.length) });
    }
    if (op === "live/state") {
      return j({ ok: true, tracked: (await st.get("live:tracked")) || [], done: (await st.get("live:done")) || [] });
    }
    if (op === "live/update") {
      if (Array.isArray(b.tracked)) await st.put("live:tracked", b.tracked.slice(0, 30));
      if (Array.isArray(b.done)) await st.put("live:done", b.done.slice(-400));
      return j({ ok: true });
    }

    /* ===== Learning feed (anonymous aggregate signals, no ids/IP stored) =====
     * lq:<videoId> = { v, c, k, r, h, l, d, ts } decayed counts: views, completes, fast skips (<2 s), replays, shares, likes, watch-% sum.
     * ls:<seriesId> = { v, c, ts } episode starts / completions. Half-life 14 days. One batched write per client flush. */
    if (op === "learn/put") {
      const evs = Array.isArray(b.events) ? b.events.slice(0, 50) : [];
      const now = Date.now(), HL = 14 * 86400000;
      const dec = (c) => { const f = c.ts ? Math.pow(0.5, Math.max(0, now - c.ts) / HL) : 1; const o = {}; for (const k of Object.keys(c)) if (k !== "ts") o[k] = (+c[k] || 0) * f; o.ts = now; return o; };
      const vids = {}, sers = {};
      for (const e of evs) {
        const t = String(e && e.t || ""); const id = String(e && e.id || "").slice(0, 40);
        if (!/^[A-Za-z0-9_:.-]{2,40}$/.test(id)) continue;
        if (t === "series") { const sid = String(e.s || "").slice(0, 60); if (!/^[a-z0-9-]{2,60}$/.test(sid)) continue; const c = sers[sid] || (sers[sid] = { v: 0, c: 0 }); if (e.done) c.c++; else c.v++; continue; }
        const c = vids[id] || (vids[id] = { v: 0, c: 0, k: 0, r: 0, h: 0, l: 0, d: 0 });
        if (t === "view") c.v++;
        else if (t === "complete") c.c++;
        else if (t === "skip") c.k++;
        else if (t === "replay") c.r++;
        else if (t === "share") c.h++;
        else if (t === "like") c.l++;
        if (typeof e.p === "number" && isFinite(e.p) && t !== "view") c.d += Math.max(0, Math.min(1, e.p));
      }
      const tb = {};   /* TA-20: completions, clip likes (Amen) and saves feed the rolling Daily / Weekly Trends */
      for (const e of evs) { const t = String(e && e.t || ""), id = String(e && e.id || "").slice(0, 40); if (!/^[A-Za-z0-9_:.-]{2,40}$/.test(id)) continue;
        if (t === "series") { const sid = String(e.s || "").slice(0, 60); if (e.done && /^[a-z0-9-]{2,60}$/.test(sid)) { const x = tb["s:" + sid] || (tb["s:" + sid] = [0, 0, 0]); x[2] = Math.min(3, x[2] + 1); } continue; }
        const f = t === "complete" ? 2 : t === "like" ? 0 : t === "save" ? 1 : -1; if (f < 0) continue; const x = tb[id] || (tb[id] = [0, 0, 0]); x[f] = Math.min(3, x[f] + 1); }
      try { await this.trBump(tb); } catch {}
      const vk = Object.keys(vids), sk = Object.keys(sers);
      if (!vk.length && !sk.length) return j({ ok: true, n: 0 });
      const w = {};
      if (vk.length) { const got = await st.get(vk.map((id) => "lq:" + id)); for (const id of vk) { const c = dec(got.get("lq:" + id) || {}); for (const f of Object.keys(vids[id])) c[f] = (c[f] || 0) + vids[id][f]; for (const f of Object.keys(c)) if (f !== "ts") c[f] = Math.round(c[f] * 1000) / 1000; w["lq:" + id] = c; } }
      if (sk.length) { const got = await st.get(sk.map((id) => "ls:" + id)); for (const id of sk) { const c = dec(got.get("ls:" + id) || { v: 0, c: 0 }); c.v = Math.round(((c.v || 0) + sers[id].v) * 1000) / 1000; c.c = Math.round(((c.c || 0) + sers[id].c) * 1000) / 1000; w["ls:" + id] = c; } }
      await st.put(w);
      return j({ ok: true, n: vk.length + sk.length });
    }
    if (op === "learn/get" || op === "learn/stats") {
      const now = Date.now(), HL = 14 * 86400000;
      const f = (ts) => ts ? Math.pow(0.5, Math.max(0, now - ts) / HL) : 1;
      /* quality: Wilson-free Bayesian smoothing toward the prior. completion & share & replay up, fast-skip down. 0..1 */
      const qual = (c, ff) => { const v = (c.v || 0) * ff, co = (c.c || 0) * ff, k = (c.k || 0) * ff, r = (c.r || 0) * ff, h = (c.h || 0) * ff, l = (c.l || 0) * ff;
        const comp = (co + 1.2) / (v + 3), skip = (k + 0.6) / (v + 3), share = (h + 0.15) / (v + 3), rep = (r + 0.15) / (v + 3), like = (l + 0.15) / (v + 3);
        const q = Math.max(0, Math.min(1, 0.40 + 0.9 * (comp - 0.40) + 1.2 * share + 0.5 * rep + 0.4 * like - 0.8 * (skip - 0.20)));
        return { q: Math.round(q * 1000) / 1000, n: Math.round(v * 10) / 10 }; };
      const lq = {}; for (const [key, c] of await st.list({ prefix: "lq:" })) { const ff = f(c.ts), x = qual(c, ff), vv = (c.v || 0) * ff; lq[key.slice(3)] = [x.q, x.n, vv > 0 ? Math.round(Math.min(1, ((c.k || 0) * ff) / vv) * 1000) / 1000 : 0]; }   /* [quality, decayed views, fast-skip rate] */
      const ls = {}; for (const [key, c] of await st.list({ prefix: "ls:" })) { const ff = f(c.ts); const v = (c.v || 0) * ff, co = (c.c || 0) * ff; ls[key.slice(3)] = [Math.round(((co + 1) / (v + 3)) * 1000) / 1000, Math.round(v * 10) / 10, Math.round(co * 10) / 10]; }
      const sb = {}; for (const [key, c] of await st.list({ prefix: "sb:" })) sb[key.slice(3)] = { a: c.a || 0, s: Math.max(0, c.s || 0) };   /* Dec 17g: series Amen + My List */
      if (op === "learn/get") return j({ ok: true, q: lq, s: ls, sb });
      const rows = Object.entries(lq).map(([id, x]) => ({ id, q: x[0], n: x[1] })).sort((a, b) => b.q - a.q);
      return j({ ok: true, videos: rows.length, top: rows.slice(0, 25), bottom: rows.slice(-10).reverse(), series: Object.entries(ls).map(([id, x]) => ({ id, completion: x[0], starts: x[1], completes: x[2] })).sort((a, b) => b.completion - a.completion) });
    }

    if (op === "feed") {
      const retiredSet = await getRetiredSet(st);
      const baseList = (await this.all()).filter((v) => v.status === "approved" && !v.hidden && !retiredSet.has(v.id) && !retiredSet.has(v.vidId) && !SPAM_PURGE.has(v.id) && !shortsFarmSpam(v.title, v.author) && !isAttackVideoObj(v) && !isCuratedOut(v)).sort((x, y) => ((y.pinned ? 1 : 0) - (x.pinned ? 1 : 0)) || ((x.pinOrder || 0) - (y.pinOrder || 0)) || ((y.approvedAt || 0) - (x.approvedAt || 0)));
      const seenVids = new Set(baseList.map((v) => v.vidId).filter(Boolean));
      const poolExtra = (await getLiveCachedReels(st)).concat(getSeedPoolReels()).filter((v) => v && v.vidId && !seenVids.has(v.vidId) && !retiredSet.has(v.id) && !retiredSet.has(v.vidId) && !isCuratedOut(v));
      const list = baseList.concat(poolExtra).slice(0, WATCH_CONFIG.feedMax);
      const cm = await this.counts(); const pop = {}; for (const [k, c] of await st.list({ prefix: "pop:" })) pop[k.slice(4)] = c;
      const lq = {}; for (const [k, c] of await st.list({ prefix: "lq:" })) { const ff = c.ts ? Math.pow(0.5, Math.max(0, Date.now() - c.ts) / (14 * 86400000)) : 1; const v = (c.v || 0) * ff, co = (c.c || 0) * ff, kk = (c.k || 0) * ff, r = (c.r || 0) * ff, h = (c.h || 0) * ff, l = (c.l || 0) * ff; const comp = (co + 1.2) / (v + 3), skip = (kk + 0.6) / (v + 3), share = (h + 0.15) / (v + 3), rep = (r + 0.15) / (v + 3), like = (l + 0.15) / (v + 3); lq[k.slice(3)] = [Math.round(Math.max(0, Math.min(1, 0.40 + 0.9 * (comp - 0.40) + 1.2 * share + 0.5 * rep + 0.4 * like - 0.8 * (skip - 0.20))) * 1000) / 1000, Math.round(v * 10) / 10]; }   /* learning feed: [quality, decayed views] per video */
      const boosts = {}, taps = {}; for (const [k, c] of await st.list({ prefix: "bst:" })) { const id = k.slice(4); boosts[id] = (c && c.n) || 0; taps[id] = Math.max(boosts[id], (c && c.t) || 0); pop[id] = Object.assign({ views: 0, completes: 0 }, pop[id] || {}, { boosts: boosts[id] }); }
      /* TA-20: community-boosted Reels for the near-top promotion in the app (rolling 24h, then 7d) */
      const inFeed = new Set(list.map((v) => v.id)); const tr = await this.trSums();
      const hotOf = (m) => Object.entries(m).filter(([id]) => inFeed.has(id)).map(([id, c]) => [id, c[0] + 2 * c[1] + c[2] + (lq[id] ? lq[id][0] : 0)]).filter((x) => x[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]);
      const hot = hotOf(tr.d), hotw = hotOf(tr.w).filter((id) => !hot.includes(id)).slice(0, 6);
      /* TA-137: Weekly "This week's most helpful" pick among viewer-shared Reels (7d window, fallback to highest helped) */
      let weeklyHelpfulId = null;
      const viewerVids = list.filter((v) => v && (v.sharedByViewer || v.src === "viewer"));
      if (viewerVids.length) {
        const weekAgo = now() - 7 * 86400000;
        const hlpMap = {};
        for (const [k, c] of await st.list({ prefix: "hlp:" })) hlpMap[k.slice(4)] = (c && c.n) || 0;
        const scoreOf = (v) => (hlpMap[v.id] || 0);
        const recent = viewerVids.filter((v) => (v.sharedAt || v.approvedAt || v.ts || 0) >= weekAgo);
        const pool = recent.length ? recent : viewerVids;
        pool.sort((a, b) => (scoreOf(b) - scoreOf(a)) || ((b.sharedAt || b.approvedAt || 0) - (a.sharedAt || a.approvedAt || 0)));
        if (pool[0]) weeklyHelpfulId = pool[0].id;
      }
      return j({ videos: list.map((v) => { const p = this.pub(v, cm[v.id]); if (weeklyHelpfulId && p.id === weeklyHelpfulId) p.weeklyHelpful = true; return p; }), popular: pop, lq, boosts, taps, hot, hotw, weeklyHelpfulId, poolSize: REELS_POOL_META.total });
    }
    if (op === "more") {
      /* TA-136: On-the-fly personalized tall Reels refill with 7-day no-repeat & quota guard */
      const did = str(b.did || "", 40);
      const profile = str(b.profile || "adult", 16).toLowerCase();
      const lane = str(b.lane || "foryou", 30).toLowerCase();
      const limit = Math.max(1, Math.min(60, Number(b.limit) || 24));
      const clientSeen = Array.isArray(b.seen) ? b.seen : String(b.seen || "").split(",").filter(Boolean);
      const clientKeep = Array.isArray(b.keep) ? b.keep : String(b.keep || "").split(",").filter(Boolean);
      if (did && (clientSeen.length || clientKeep.length)) {
        await updateDeviceSeen(st, did, clientSeen, clientKeep);
      }
      const { seenSet, keepSet } = await getDeviceSeen(st, did);
      for (const s of clientSeen) if (s) seenSet.add(String(s).slice(0, 40));
      for (const k of clientKeep) if (k) keepSet.add(String(k).slice(0, 40));

      const retiredSet = await getRetiredSet(st);
      const lq = {};
      for (const [k, c] of await st.list({ prefix: "lq:" })) {
        const ff = c.ts ? Math.pow(0.5, Math.max(0, Date.now() - c.ts) / (14 * 86400000)) : 1;
        const v = (c.v || 0) * ff, co = (c.c || 0) * ff, kk = (c.k || 0) * ff, r = (c.r || 0) * ff, h = (c.h || 0) * ff, l = (c.l || 0) * ff;
        const comp = (co + 1.2) / (v + 3), skip = (kk + 0.6) / (v + 3), share = (h + 0.15) / (v + 3), rep = (r + 0.15) / (v + 3), like = (l + 0.15) / (v + 3);
        lq[k.slice(3)] = [Math.round(Math.max(0, Math.min(1, 0.40 + 0.9 * (comp - 0.40) + 1.2 * share + 0.5 * rep + 0.4 * like - 0.8 * (skip - 0.20))) * 1000) / 1000, Math.round(v * 10) / 10];
      }
      const approved = (await this.all()).filter((v) => v.status === "approved" && !v.hidden && v.provider === "youtube" && v.vidId && !SPAM_PURGE.has(v.id) && !shortsFarmSpam(v.title, v.author) && !isAttackVideoObj(v) && !isCuratedOut(v));
      let liveCache = await getLiveCachedReels(st);
      const seedPool = getSeedPoolReels();
      let allCandidates = liveCache.concat(approved, seedPool);

      let ranked = rankReelsForDevice(allCandidates, { seenSet, keepSet, retiredSet, taste: b.taste, qualityMap: lq, profile, lane, limit });
      let refilled = 0;
      if (profile === "adult" && (ranked.items.length < limit || ranked.remainingUnseen < 15)) {
        const rf = await refillTrustedChannelsLive(this.env, st, { taste: b.taste, maxChannels: 4 });
        refilled = (rf && rf.added && rf.added.length) || 0;
        if (refilled > 0) {
          liveCache = await getLiveCachedReels(st);
          allCandidates = liveCache.concat(approved, seedPool);
          ranked = rankReelsForDevice(allCandidates, { seenSet, keepSet, retiredSet, taste: b.taste, qualityMap: lq, profile, lane, limit });
        }
      }
      const cm = await this.counts();
      const { state: qState } = await getQuotaState(st);
      return j({
        ok: true,
        videos: ranked.items.map((v) => this.pub(v, cm[v.id])),
        remainingUnseen: ranked.remainingUnseen,
        tallAvailable: ranked.tallAvailable,
        poolSize: seedPool.length + liveCache.length,
        refilled,
        quotaUsedToday: qState.used || 0
      });
    }
    if (op === "pool/cron") {
      const rf = await refillTrustedChannelsLive(this.env, st, { maxChannels: 6 });
      const rt = await runWeeklyReelRetirement(st);
      return j({ ok: true, refilled: (rf.added || []).length, quotaUsed: rf.quotaUsed || 0, retirement: rt });

    }
    if (op === "trends/get") {   /* TA-20: raw rolling sums + Reel metadata; ranking lives in series.js handleTrendsApi */
      const tr = await this.trSums();
      const ok = (v) => v && v.status === "approved" && !v.hidden && v.channel !== "cartoons" && !SPAM_PURGE.has(v.id) && !shortsFarmSpam(v.title, v.author) && !isAttackVideoObj(v) && !isCuratedOut(v);
      const lite = (v) => ({ id: v.id, provider: v.provider, vidId: v.vidId, title: v.title, author: v.author, handle: v.handle, thumb: v.thumb, ts: v.approvedAt || v.ts || 0 });
      const ids = [...new Set([...Object.keys(tr.d), ...Object.keys(tr.w)].filter((id) => !id.includes(":")))].slice(0, 120);
      const vids = {}; if (ids.length) for (const [, v] of await st.get(ids.map((id) => "v:" + id))) if (ok(v)) vids[v.id] = lite(v);
      const fresh = (await this.all()).filter(ok).sort((x, y) => (y.approvedAt || 0) - (x.approvedAt || 0)).slice(0, 12).map(lite);
      const qk = [...new Set([...Object.keys(vids), ...fresh.map((v) => v.id)])].slice(0, 120); const q = {};
      if (qk.length) for (const [k, c] of await st.get(qk.map((id) => "lq:" + id))) { const ff = c.ts ? Math.pow(0.5, Math.max(0, Date.now() - c.ts) / (14 * 86400000)) : 1; const v = (c.v || 0) * ff, co = (c.c || 0) * ff, kk = (c.k || 0) * ff; q[k.slice(3)] = Math.round(Math.max(0, Math.min(1, 0.40 + 0.9 * ((co + 1.2) / (v + 3) - 0.40) - 0.8 * ((kk + 0.6) / (v + 3) - 0.20))) * 1000) / 1000; }
      return j({ ok: true, d: tr.d, w: tr.w, vids, fresh, q });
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
      if (isAttackOrDramaVideo(m.title, m.author, m.channelId, m.vidId)) return j({ ok: false, error: "attack_or_drama", message: "Attack, callout or drama videos are not allowed on JesusReels." }, 400);   /* TA-55 */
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
    if (op === "unplayable") {
      const v = await st.get("v:" + str(b.id, 40));
      if (!v || v.status !== "approved") return j({ ok: false, error: "not_found" }, 404);
      if (v.provider !== "facebook" && v.provider !== "tiktok") return j({ ok: false, error: "not_applicable" });
      /* TA-50: one client can no longer hide an item for everyone; needs >= 3 distinct reporters (anonymous per-IP keys). */
      const who = str(b.ipk, 32) || "unknown";
      v.unplayableBy = Array.isArray(v.unplayableBy) ? v.unplayableBy : [];
      if (!v.unplayableBy.includes(who) && v.unplayableBy.length < 50) v.unplayableBy.push(who);
      if (!v.hidden && v.unplayableBy.length >= 3) { v.hidden = 1; v.hiddenAt = now(); v.hiddenWhy = "unplayable"; }
      await st.put("v:" + v.id, v);
      return j({ ok: true, hidden: !!v.hidden, reports: v.unplayableBy.length });
    }
    /* Dec 17: Amen Boost. Up to 7 RANKED boosts per clip per user feed Popular/Trending; TA-23: raw taps (c.t) are unlimited. */
    /* Dec 17g: community signals for a whole series: Amen boosts (cap 21 per user per series) and My List saves (0/1 per user). */
    if (op === "sboost") {
      const id = str(b.id, 48), uid = str(b.uid, 32);
      if (!uid || !/^[a-z0-9-]{2,48}$/.test(id)) return j({ ok: false, error: "bad_request" }, 400);
      const uk = "sbu:" + id + ":" + uid; const me = (await st.get(uk)) || { a: 0, s: 0 }; const c = (await st.get("sb:" + id)) || { a: 0, s: 0 };
      let add = 0, ds = 0;
      let raw = 0; if (b.n) { raw = Math.max(0, Math.min(60, Math.floor(Number(b.n) || 0))); add = Math.max(0, Math.min(7, raw, 21 - (me.a || 0))); me.a = (me.a || 0) + add; c.a = (c.a || 0) + add; c.t = Math.min(1e9, Math.max(c.t || 0, c.a || 0) + raw); }
      if (b.save === 1 || b.save === -1) { const want = b.save === 1 ? 1 : 0; ds = want - (me.s || 0); me.s = want; c.s = Math.max(0, (c.s || 0) + ds); }
      if (add || ds) { c.ts = now(); await st.put(uk, me); try { await this.trBump({ ["s:" + id]: [add, ds, 0] }); } catch {} }
      if (add || ds || raw) await st.put("sb:" + id, c);
      return j({ ok: true, amen: c.a || 0, saves: c.s || 0, taps: Math.max(c.t || 0, c.a || 0) });
    }
    /* TA-25: community Upvote / Downvote. vv:<id>:<voter> = 1 | -1 (one vote per voter key = hashed did[:profile]); vt:<id> = { up, down, ts }.
     * Hidden when down >= 3, or down >= 2 with a negative net. Upvotes add a capped lift to the 24h/7d Trends buckets; downvotes take it back. */
    if (op === "vote") {
      const id = str(b.id, 60), voter = str(b.voter, 32), d = Number(b.dir), dir = d === 1 || d === -1 || d === 0 ? d : null;
      if (!voter || dir === null || !/^[\w:.-]{3,60}$/.test(id)) return j({ ok: false, error: "bad_request" }, 400);
      const vk = "vv:" + id + ":" + voter, tk = "vt:" + id;
      const got = await st.get([vk, tk]); const prev = got.get(vk) || 0; const t = got.get(tk) || { up: 0, down: 0 };
      if (prev !== dir) {
        if (prev === 1) t.up = Math.max(0, t.up - 1); if (prev === -1) t.down = Math.max(0, t.down - 1);
        if (dir === 1) t.up++; if (dir === -1) t.down++;
        t.ts = now();
        const w = { [tk]: t }; if (dir) w[vk] = dir; await st.put(w); if (!dir) await st.delete(vk);
        const lift = (dir === 1 && t.up <= 25 ? 1 : 0) - (prev === 1 ? 1 : 0) - (dir === -1 ? 1 : 0);   /* capped: only the first 25 upvotes lift Trends */
        if (lift) try { await this.trBump({ [id]: [lift, 0, 0] }); } catch {}
      }
      const hidden = t.down >= 3 || (t.down >= 2 && t.up - t.down < 0);
      return j({ ok: true, id, dir, up: t.up, down: t.down, net: t.up - t.down, hidden });
    }
    if (op === "votes") {
      const scores = {}, hidden = [];
      for (const [k, t] of await st.list({ prefix: "vt:", limit: 3000 })) {
        if (!t || (!t.up && !t.down)) continue; const id = k.slice(3); scores[id] = { up: t.up | 0, down: t.down | 0 };
        if (t.down >= 3 || (t.down >= 2 && t.up - t.down < 0)) hidden.push(id);
      }
      /* TA-86 item 3: community Amen totals per clip (raw joyful taps), so rails can show them */
      const amens = {};
      try { for (const [k, c] of await st.list({ prefix: "bst:", limit: 3000 })) { const n = Math.max((c && c.t) || 0, (c && c.n) || 0); if (n > 0) amens[k.slice(4)] = n; } } catch {}
      return j({ ok: true, scores, hidden, amens });
    }
    /* TA-42 (?v=1218c): "This helped me" counter (idempotent per voter+clip; persisted in WatchHub DO)
     * Build 1230a: combo mode. b.n >= 1 = add that many taps (batched by the app), never toggles off. Old apps without n keep the old toggle. */
    if (op === "top10") { return j(await this.top10Get(url.searchParams.get("country") || "XX")); }
    if (op === "helped") {
      const id = str(b.id, 60), voter = str(b.voter, 32);
      try { if (b.country && voter) await this.top10Record(b.country, id, "h", voter); } catch {}
      if (!voter || !/^[\w:.-]{3,60}$/.test(id)) return j({ ok: false, error: "bad_request" }, 400);
      const uk = "hlpu:" + id + ":" + voter, ck = "hlp:" + id;
      const got = await st.get([uk, ck]);
      const prevRaw = got.get(uk);
      const prevMine = prevRaw ? Math.max(1, Number(prevRaw) | 0) : 0;   /* legacy value 1 stays 1 */
      const had = prevMine > 0;
      const cur = got.get(ck) || { n: 0, ts: 0 };
      let helped = had;
      const reqN = Math.max(0, Math.min(500, Number(b.n) | 0));
      if (reqN > 0) {
        const allow = reqN;
        const nextMine = prevMine + allow;
        cur.n = Math.min(1e9, (cur.n | 0) + allow);
        cur.ts = now();
        helped = true;
        await st.put({ [uk]: nextMine, [ck]: cur });
        if (!had) { try { await this.trBump({ [id]: [1, 0, 0] }); } catch {} }
        if (!b.qa) { try { const day = new Date().toISOString().slice(0, 10); await st.put("amen:day:" + day, ((await st.get("amen:day:" + day)) || 0) + allow); } catch {} }
        return j({ ok: true, id, count: cur.n | 0, helped: nextMine > 0, mine: nextMine, added: allow, capped: false });
      }
      if (!had) {
        cur.n = Math.min(1e7, (cur.n | 0) + 1);
        cur.ts = now();
        helped = true;
        await st.put({ [uk]: 1, [ck]: cur });
        try { await this.trBump({ [id]: [1, 0, 0] }); } catch {}
      } else if (b.toggle) {
        cur.n = Math.max(0, (cur.n | 0) - 1);
        cur.ts = now();
        helped = false;
        await st.put(ck, cur);
        await st.delete(uk);
      }
      return j({ ok: true, id, count: cur.n | 0, helped });
    }
    if (op === "helped-list") {
      const counts = {};
      for (const [k, t] of await st.list({ prefix: "hlp:", limit: 2500 })) {
        if (!t || !t.n) continue;
        counts[k.slice(4)] = t.n | 0;
      }
      return j({ ok: true, counts });
    }
    /* TA-42 (?v=1218c): JesusReels Volunteer Team queue (Add Church/Video, Suggest Verse, Flag Clip) */
    if (op === "volunteer/submit") {
      const kind = ["video", "church", "verse", "flag"].includes(b.kind) ? b.kind : "video";
      const vidId = str(b.vidId || "", 24);
      const channelHandle = str(b.channelHandle || "", 80);
      const q = (await st.get("vol:queue")) || [];
      if ((kind === "video" || kind === "church") && vidId) {
        if (q.some((x) => (x.kind === "video" || x.kind === "church") && x.vidId === vidId)) {
          return j({ ok: false, error: "duplicate", message: "That video has already been submitted by a volunteer!" }, 409);
        }
      }
      const trusted = (await st.get("cfg:trusted")) || [];
      const authLow = str(b.author || "", 80).toLowerCase();
      const handleLow = (channelHandle || str(b.authorUrl || "", 120)).toLowerCase();
      const isTrusted = trusted.some((tc) => {
        const th = String((tc && (tc.handle || tc.id || tc)) || "").toLowerCase();
        const tn = String((tc && tc.name) || "").toLowerCase();
        return (th && handleLow && handleLow.includes(th)) || (tn && authLow && authLow === tn);
      });
      if (isAttackOrDramaVideo(b.title, [b.author, channelHandle].filter(Boolean).join(" "), b.channelId, vidId)) return j({ ok: false, error: "attack_or_drama", message: "Attack, callout or drama videos are not allowed on JesusReels." }, 400);   /* TA-55 */
      const entry = {
        id: rid(),
        kind,
        status: (kind === "video" || kind === "church") && isTrusted ? "trusted" : "pending",
        vidId: vidId || null,
        url: str(b.url || "", 220),
        title: str(b.title || "", 160),
        author: str(b.author || "", 80),
        authorUrl: str(b.authorUrl || "", 140),
        channelHandle: channelHandle || null,
        category: ["Adult", "Teen", "Kids", "Music", "Live Church"].includes(b.category) ? b.category : "Adult",
        name: str(b.name || "", 40),
        note: str(b.note || "", 240),
        verseRef: str(b.verseRef || "", 60),
        reason: str(b.reason || "", 30),
        ts: now()
      };
      const next = [entry].concat(q).slice(0, 250);
      await st.put("vol:queue", next);
      let stats = null;
      if (b.voter) {
        const sk = "vol:stats:" + str(b.voter, 32);
        stats = (await st.get(sk)) || { total: 0, videos: 0, churches: 0, verses: 0, flags: 0, name: "" };
        stats.total = (stats.total | 0) + 1;
        if (kind === "video") stats.videos = (stats.videos | 0) + 1;
        else if (kind === "church") stats.churches = (stats.churches | 0) + 1;
        else if (kind === "verse") stats.verses = (stats.verses | 0) + 1;
        else if (kind === "flag") stats.flags = (stats.flags | 0) + 1;
        if (entry.name) stats.name = entry.name;
        await st.put(sk, stats);
      }
      return j({ ok: true, entry, stats });
    }
    /* TA-75: Get Involved submissions (partner, feedback, volunteer) - low-write single key in WatchHub DO */
    if (op === "involve/submit") {
      const kind = ["partner", "feedback", "volunteer"].includes(b.kind) ? b.kind : "";
      if (!kind) return j({ ok: false, error: "bad_kind" }, 400);
      const message = str(b.message || "", 600);
      const name = str(b.name || "", 80);
      const org = str(b.org || "", 120);
      const email = str(b.email || "", 120);
      const role = str(b.role || "", 40);
      const fbType = ["idea", "bug", "praise"].includes(b.fbType) ? b.fbType : "idea";
      if (kind === "partner" && (!name || !org || !email || !message)) return j({ ok: false, error: "missing_fields" }, 400);
      const emoji = ["😍", "🙂", "😐", "😕"].includes(b.emoji) ? b.emoji : "";
      if (kind === "feedback" && !message && !emoji) return j({ ok: false, error: "missing_message" }, 400);
      if (kind === "volunteer" && !role && !message) return j({ ok: false, error: "missing_fields" }, 400);
      const list = (await st.get("gi:submissions")) || [];
      const entry = {
        id: rid(),
        kind,
        name,
        org,
        email,
        role,
        fbType: kind === "feedback" ? fbType : "",
        message,
        country: str(b.country || "XX", 4),
        version: str(b.version || "", 16),
        emoji,
        platform: str(b.platform || "", 16),
        profileType: str(b.profileType || "", 12),
        source: str(b.source || "", 16),
        ts: now()
      };
      const next = [entry].concat(list).slice(0, 500);
      await st.put("gi:submissions", next);
      return j({ ok: true, id: entry.id });
    }
    if (op === "involve/list") {
      const list = (await st.get("gi:submissions")) || [];
      return j({ ok: true, count: list.length, submissions: list });
    }
    /* TA-137: Viewer-shared videos (auto-live for trusted channels, pending queue for others, admin approve/skip) */
    if (op === "share/submit") {
      const kind = b.kind === "playlist" ? "playlist" : "video";
      const vidId = str(b.vidId || "", 20);
      const listId = str(b.listId || "", 64);
      const url = str(b.url || "", 260);
      const title = str(b.title || "", 160);
      const author = str(b.author || "", 100);
      const authorUrl = str(b.authorUrl || "", 220);
      const thumb = str(b.thumb || "", 260);
      const note = str(b.note || "", 140);
      const name = str(b.name || "", 24);
      const country = str(b.country || "XX", 4);
      if (!url || !title || !note) return j({ ok: false, error: "missing_fields", message: "Please include a YouTube link and a short line on why it helped." }, 400);
      if (hasBad(note) || hasBad(name) || hasBad(title)) return j({ ok: false, error: "not_a_fit", message: "Thanks! This one isn't a fit for JesusReels" }, 200);
      const checkObj = { title, author, handle: authorUrl, desc: note };
      const hay = title + " " + author + " " + authorUrl + " " + note;
      if (
        isAttackVideoObj(checkObj) ||
        isBlockedNonChristian(checkObj) ||
        AI_MUSIC_RE.test(hay) ||
        AI_SLOP_RE.test(hay) ||
        BLOCKED_VOL_RE.test(hay) ||
        shortsFarmSpam(title, author) ||
        christianContentGate(title, note, author).pass !== true
      ) {
        return j({ ok: false, error: "not_a_fit", message: "Thanks! This one isn't a fit for JesusReels" }, 200);
      }
      /* Check if channel is already trusted (cfg:trusted, TIER1.channels, or OFFICIAL_MUSIC_CH) */
      const normCh = (s) => String(s || "").toLowerCase().replace(/^@/, "").replace(/[^a-z0-9]+/g, "");
      const aNorm = normCh(author);
      const hMatch = String(authorUrl || "").match(/youtube\.com\/(?:@|channel\/|c\/|user\/)([^/?#]+)/i);
      const hNorm = hMatch ? normCh(hMatch[1]) : "";
      const trustedList = (await st.get("cfg:trusted")) || [];
      const inTrusted = trustedList.some((c) => {
        if (!c) return false;
        const cn = normCh(c.name), ci = normCh(c.id);
        return (aNorm && cn && (aNorm === cn || cn.includes(aNorm) || aNorm.includes(cn))) || (hNorm && ci && hNorm === ci);
      });
      const inTier1 = (TIER1.channels || []).some((c) => {
        if (!c) return false;
        const cn = normCh(c.name), ch = normCh(c.handle), ci = normCh(c.id);
        return (aNorm && cn && (aNorm === cn || cn.includes(aNorm) || aNorm.includes(cn))) || (hNorm && ((ch && hNorm === ch) || (ci && hNorm === ci)));
      });
      const inOfficialMusic = OFFICIAL_MUSIC_CH.test(author) || OFFICIAL_MUSIC_CH.test(authorUrl);
      const isTrusted = !!(inTrusted || inTier1 || inOfficialMusic);

      /* Dedupe against existing live catalog for single videos */
      if (kind === "video" && vidId) {
        const existingId = await st.get("k:youtube:" + vidId);
        if (existingId) {
          const ex = await st.get("v:" + existingId);
          if (ex && ex.status === "approved" && !ex.hidden) {
            if (!ex.sharedByViewer) {
              ex.sharedByViewer = true;
              ex.sharedBy = name || ex.sharedBy || "";
              ex.sharedNote = note;
              ex.sharedAt = now();
              await st.put("v:" + existingId, ex);
            }
            return j({ ok: true, status: "live", id: existingId, title: ex.title, author: ex.author, alreadyLive: true, message: "💛 This video is already live on JesusReels — thank you for sharing!" });
          }
        }
      }

      if (kind === "video" && vidId && isTrusted) {
        const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
        const ts = now();
        const handle = hMatch ? "@" + hMatch[1] : "";
        const item = {
          id, status: "approved", src: "viewer", channel: "main",
          provider: "youtube", vidId, url: "https://www.youtube.com/watch?v=" + vidId,
          title, author, handle, authorUrl,
          thumb: thumb || ("https://i.ytimg.com/vi/" + vidId + "/hqdefault.jpg"),
          verse: { vid: "jn316" }, theme: "hope",
          sharedByViewer: true, sharedBy: name, sharedNote: note, sharedAt: ts,
          ts, approvedAt: ts, country
        };
        await st.put("v:" + id, item);
        await st.put("k:youtube:" + vidId, id);
        return j({ ok: true, status: "live", id, title, author, trusted: true, message: "💛 Live on JesusReels! Thank you for sharing a video that helped you." });
      }

      /* Otherwise queue in WatchHub low-write pending list (capped at 250) */
      const q = (await st.get("share:pending")) || [];
      const dedupeKey = kind === "playlist" ? ("pl:" + listId) : ("yt:" + vidId);
      if (q.some((x) => x && x.dedupeKey === dedupeKey)) {
        return j({ ok: true, status: "pending", duplicate: true, message: "💛 Already in review — thank you for sharing!" });
      }
      const entry = {
        id: "vs_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12),
        dedupeKey, kind, vidId, listId, url, title, author, authorUrl,
        thumb: thumb || (vidId ? "https://i.ytimg.com/vi/" + vidId + "/hqdefault.jpg" : ""),
        note, name, country, trusted: isTrusted, ts: now()
      };
      const next = [entry].concat(q).slice(0, 250);
      await st.put("share:pending", next);
      return j({ ok: true, status: "pending", id: entry.id, title, author, message: "💛 Thank you! Your video is in review and will appear in Reels once approved." });
    }
    /* Build 1231g: real counters. Amens today + distinct countries seen today (country code only, no IP). */
    if (op === "creator") {
      const ch = url.searchParams.get("ch") || "";
      const sv = url.searchParams.get("v") || "";
      const approved = (await st.get("approved")) || [];
      const seedPool = typeof getSeedPoolReels === "function" ? getSeedPoolReels() : [];
      return j(await handleCreatorLookup(ch, sv, this.env, st, approved.concat(seedPool)));
    }
    if (op === "creator/cron") {
      const approved = (await st.get("approved")) || [];
      const seedPool = typeof getSeedPoolReels === "function" ? getSeedPoolReels() : [];
      return j({ ok: true, stats: await refreshCreatorIndexCron(this.env, st, approved.concat(seedPool), 15) });
    }
    if (op === "creator/stats") {
      const meta = (await st.get("creator_index_meta")) || { keys: [] };
      return j({ ok: true, count: (meta.keys || []).length, lastCron: meta.lastCron || null });
    }
    if (op === "raid/cron") {
      const rDay = new Date().toISOString().slice(0, 10);
      const am = (await st.get("anom:day:" + rDay)) || {};
      const flagged = (await st.get("raid:pending")) || [];
      let added = 0;
      for (const [vid, rec] of Object.entries(am)) {
        if (rec && rec.t >= 500 && (rec.ips || []).length <= 3) {
          if (!flagged.some(x => x.day === rDay && x.id === vid)) {
            flagged.push({ day: rDay, id: vid, taps: rec.t, ips: (rec.ips || []).length, ts: Date.now() });
            added++;
            /* Hold anomalous taps out of totals pending owner review */
            const bst = await st.get("bst:" + vid);
            if (bst && bst.t >= rec.t) { bst.held = (bst.held || 0) + rec.t; bst.t = Math.max(bst.n || 0, bst.t - rec.t); await st.put("bst:" + vid, bst); }
          }
        }
      }
      if (added) await st.put("raid:pending", flagged.slice(-100));
      return j({ ok: true, day: rDay, checked: Object.keys(am).length, flaggedAdded: added, pending: flagged.length });
    }
    if (op === "raid/pending") {
      return j({ ok: true, pending: (await st.get("raid:pending")) || [] });
    }
    if (op === "tv/ping") {
      if (b && b.qa) return j({ ok: true, ignored: true });
      const events = Array.isArray(b && b.events) ? b.events : (b && b.ch ? [b] : []);
      const day = new Date().toISOString().slice(0, 10);
      const dayKey = "tvstat:day:" + day;
      const dayMap = (await st.get(dayKey)) || {};
      let updated = 0;
      for (const ev of events.slice(0, 40)) {
        const ch = String(ev && ev.ch || "").trim().slice(0, 20);
        if (!ch) continue;
        const cur = dayMap[ch] || { ch, name: String(ev.name || "").slice(0, 80), tunes: 0, mins: 0, skips: 0, amens: 0, shares: 0 };
        if (ev.name && !cur.name) cur.name = String(ev.name).slice(0, 80);
        cur.tunes += Math.max(0, Math.min(20, Math.floor(Number(ev.tunes) || 0)));
        cur.mins += Math.max(0, Math.min(60, Math.floor(Number(ev.mins) || 0)));
        cur.skips += Math.max(0, Math.min(20, Math.floor(Number(ev.skips) || 0)));
        cur.amens += Math.max(0, Math.min(50, Math.floor(Number(ev.amens) || 0)));
        cur.shares += Math.max(0, Math.min(20, Math.floor(Number(ev.shares) || 0)));
        dayMap[ch] = cur;
        updated++;
      }
      if (updated) await st.put(dayKey, dayMap);
      return j({ ok: true, updated });
    }
    if (op === "tv/stats") {
      const days = Math.max(1, Math.min(90, parseInt(url.searchParams.get("days") || "7", 10) || 7));
      const totals = {};
      const now = Date.now();
      for (let i = 0; i < days; i++) {
        const dStr = new Date(now - i * 86400000).toISOString().slice(0, 10);
        const dayMap = await st.get("tvstat:day:" + dStr);
        if (!dayMap) continue;
        for (const ch of Object.keys(dayMap)) {
          const r = dayMap[ch];
          if (!totals[ch]) totals[ch] = { ch, name: r.name || ("CH " + ch), tunes: 0, mins: 0, skips: 0, amens: 0, shares: 0 };
          totals[ch].tunes += r.tunes || 0;
          totals[ch].mins += r.mins || 0;
          totals[ch].skips += r.skips || 0;
          totals[ch].amens += r.amens || 0;
          totals[ch].shares += r.shares || 0;
        }
      }
      const channels = Object.values(totals).map(c => ({
        ...c,
        avgMinsPerTune: c.tunes > 0 ? +(c.mins / c.tunes).toFixed(2) : 0,
        skipRate: c.tunes > 0 ? +(c.skips / c.tunes).toFixed(2) : 0,
      }));
      const rankedByAvgMinsPerTune = [...channels].sort((a, b) => b.avgMinsPerTune - a.avgMinsPerTune || b.mins - a.mins || b.tunes - a.tunes);
      return j({ ok: true, days, channels, rankedByAvgMinsPerTune });
    }
    if (op === "push/subscribe") {
      const sub = b.sub;
      if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return j({ ok: false, error: "bad_subscription" }, 400);
      const id = "ps:" + str(sub.endpoint, 240);
      const tzOffsetMin = Math.max(-720, Math.min(840, Number(b.tzOffsetMin) || 480));
      await st.put(id, { sub, tzOffsetMin, dailyMoment: b.dailyMoment !== false, sundayLive: b.sundayLive !== false, ts: now(), lastDay: "" });
      return j({ ok: true });
    }
    if (op === "push/unsubscribe") {
      const ep = str(b.endpoint || "", 240);
      if (ep) await st.delete("ps:" + ep);
      return j({ ok: true });
    }
    if (op === "push/list-due") {
      const kind = b.kind === "sunday" ? "sunday" : "moment";
      const day = str(b.day || new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10), 16);
      const due = [];
      for (const [k, rec] of await st.list({ prefix: "ps:", limit: 500 })) {
        if (!rec || !rec.sub || !rec.sub.endpoint) continue;
        if (kind === "moment" && rec.dailyMoment !== false && rec.lastDay !== day) due.push({ key: k, sub: rec.sub });
        else if (kind === "sunday" && rec.sundayLive !== false && rec.lastSun !== day) due.push({ key: k, sub: rec.sub });
      }
      return j({ ok: true, count: due.length, due: due.slice(0, 200) });
    }
    if (op === "push/mark-sent") {
      const ep = str(b.endpoint || "", 240);
      const day = str(b.day || "", 16);
      if (ep && day) {
        const rec = await st.get("ps:" + ep);
        if (rec) {
          if (b.kind === "sunday") rec.lastSun = day;
          else rec.lastDay = day;
          await st.put("ps:" + ep, rec);
        }
      }
      return j({ ok: true });
    }
    if (op === "stats/today") {
      const day = new Date().toISOString().slice(0, 10);
      const cc = String(b.country || "").toUpperCase();
      let cs = (await st.get("seen:day:" + day)) || [];
      if (!b.qa && /^[A-Z]{2}$/.test(cc) && cc !== "XX" && cc !== "T1" && !cs.includes(cc) && cs.length < 250) { cs = cs.concat([cc]); await st.put("seen:day:" + day, cs); }
      return j({ ok: true, day, amens: (await st.get("amen:day:" + day)) || 0, uniqueAmens: (await st.get("amen:uniq:day:" + day)) || 0, countries: cs.length });
    }
    /* Build 1231g: doctrine flag queue in WatchHub storage. Every record must carry a reason and a Bible verse. */
    if (op.startsWith("doctrine/")) {
      const VRE = /^(?:[1-3]\s?)?[A-Z][a-z]+\.?\s\d+(?::\d+(?:-\d+)?)?/;
      const bad = (rec) => !rec || !String(rec.reason || "").trim() ? "missing_reason" : (!String(rec.verse || "").trim() ? "missing_verse" : (!VRE.test(String(rec.verse).trim()) ? "bad_verse" : null));
      if (!(await st.get("doctrine:seeded"))) {
        const SEED = [{"key": "yt:cRDDoToMAN0", "v": "cRDDoToMAN0", "seriesId": null, "title": "Grow Closer to Our Mother Mary, the Reed of God", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: Marian devotion", "reason": "Marian devotion title. Needs a listen to see whether it teaches prayer to or mediation by Mary.", "verse": "1 Timothy 2:5 (one mediator between God and men, the man Christ Jesus); Isaiah 8:19", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:1bQ44P6toYs", "v": "1bQ44P6toYs", "seriesId": null, "title": "How the Blessed Mother Can Help You Grow in Patience (feat. Br. Lawrence)", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: Marian devotion", "reason": "Marian devotion title. Needs a listen to see whether it teaches prayer to or mediation by Mary.", "verse": "1 Timothy 2:5 (one mediator between God and men, the man Christ Jesus); Isaiah 8:19", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:D8KkrdRLKh4", "v": "D8KkrdRLKh4", "seriesId": null, "title": "An Atheist's Encounter with Our Lady of Guadalupe (Shayne Smith)", "author": "Ascension Presents / ascensionpresents", "surfaces": ["Live feed (Reels) channel=main", "Reels pool seed"], "status": "held", "level": "borderline", "category": "catholic-specific: Marian devotion", "reason": "Marian feast or apparition devotion ('Our Lady'). Needs a listen to see whether it teaches prayer to or mediation by Mary.", "verse": "1 Timothy 2:5 (one mediator between God and men, the man Christ Jesus); Isaiah 8:19", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:Zfhg9REpUVc", "v": "Zfhg9REpUVc", "seriesId": null, "title": "Saints and Holy People: Feast of Our Lady of Walsingham (24th September)", "author": "EWTN Great Britain", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: Marian devotion", "reason": "Marian feast or apparition devotion ('Our Lady'). Needs a listen to see whether it teaches prayer to or mediation by Mary.", "verse": "1 Timothy 2:5 (one mediator between God and men, the man Christ Jesus); Isaiah 8:19", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:Y4xge-2C-dY", "v": "Y4xge-2C-dY", "seriesId": null, "title": "What Really Happens at Catholic Mass? (Fr. Mike on Theo Von)", "author": "Ascension Presents / ascensionpresents", "surfaces": ["Live feed (Reels) channel=main", "Reels pool seed"], "status": "held", "level": "borderline", "category": "catholic-specific: Mass", "reason": "Explains what happens at Catholic Mass. Hold for review; contrary only if it teaches the Mass re-offers Christ's sacrifice.", "verse": "Hebrews 10:10-14 (Christ offered one sacrifice for sins forever); Hebrews 9:25-28", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:S9w8pkqiiU4", "v": "S9w8pkqiiU4", "seriesId": null, "title": "“The Mass And The Bible”", "author": "St. Margaret of York Catholic Church", "surfaces": ["Live feed (Reels) channel=main"], "status": "held", "level": "borderline", "category": "catholic-specific: Mass", "reason": "'The Mass And The Bible' from a Catholic parish. Hold for review; contrary only if it teaches the Mass re-offers Christ's sacrifice.", "verse": "Hebrews 10:10-14 (Christ offered one sacrifice for sins forever); Hebrews 9:25-28", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:kE4LXFWsmXE", "v": "kE4LXFWsmXE", "seriesId": null, "title": "The Biblical Roots of the Eucharist w/ Dr. Edward Sri - The Bible Timeline Show w/ Jeff Cavins", "author": "The Bible in a Year & More: Fr. Mike & Jeff Cavins", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: Mass", "reason": "Teaching or broadcast of the Mass / Eucharist. Hold for review; contrary only if it teaches the Mass re-offers Christ's sacrifice.", "verse": "Hebrews 10:10-14 (Christ offered one sacrifice for sins forever); Hebrews 9:25-28", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:da6p1yryuE4", "v": "da6p1yryuE4", "seriesId": null, "title": "Biblical Evidence for the Authority of the Catholic Church w/ Jeff Cavins and Fr. Pablo Gadenz", "author": "The Bible in a Year & More: Fr. Mike & Jeff Cavins", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: church authority", "reason": "Argues for the authority of the Catholic Church. Hold for review; contrary only if church tradition is placed above Scripture.", "verse": "2 Timothy 3:16-17 (Scripture thoroughly equips); Mark 7:8-13 (tradition must not override God's word)", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:_vSFlmzjhoA", "v": "_vSFlmzjhoA", "seriesId": null, "title": "3 Reasons You Still Feel Bad After Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:QR_ZBt385-0", "v": "QR_ZBt385-0", "seriesId": null, "title": "A Friar Goes to Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:odSW77ZUHZM", "v": "odSW77ZUHZM", "seriesId": null, "title": "Bringing the Same Sins to Confession? Try This", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:7u4amsDY6wM", "v": "7u4amsDY6wM", "seriesId": null, "title": "Can I Go to Confession Over Zoom?", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:mKbMcMEp37o", "v": "mKbMcMEp37o", "seriesId": null, "title": "Can I Go to Confession over the Phone?", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:YiVjwlUO9Sc", "v": "YiVjwlUO9Sc", "seriesId": null, "title": "Confession is a Place of Victory", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:7_puhgEzx9g", "v": "7_puhgEzx9g", "seriesId": null, "title": "Do I Need to Go to Confession?", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:cj7lRepZWvY", "v": "cj7lRepZWvY", "seriesId": null, "title": "Do This One Thing Before Every Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:iWxp5BNgmVY", "v": "iWxp5BNgmVY", "seriesId": null, "title": "Going to Confession for the First Time in a Long Time", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:Apok0TTUAF4", "v": "Apok0TTUAF4", "seriesId": null, "title": "Helping Kids Feel Confident about Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:a0sNNXaHwVY", "v": "a0sNNXaHwVY", "seriesId": null, "title": "How to Go to Confession (COMPLETE Step-by-Step Catholic Guide)", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:Xl-UFL5mza4", "v": "Xl-UFL5mza4", "seriesId": null, "title": "How to Make a Better Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:2NjUNPyFuZ8", "v": "2NjUNPyFuZ8", "seriesId": null, "title": "Is My Confession Really a Secret? (The Seal of Confession Explained)", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:GCmumpsrwBE", "v": "GCmumpsrwBE", "seriesId": null, "title": "Making a Good Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:ySAQsth3UOY", "v": "ySAQsth3UOY", "seriesId": null, "title": "My Greatest Joy as a Priest: Hearing Confessions", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:NmvnWM6bgYg", "v": "NmvnWM6bgYg", "seriesId": null, "title": "The Miracle of Confession", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Bible Teaching"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Sacramental confession to a priest. Scripture says to confess sins to God (and to one another) and to come directly to God through Christ; hold for review because confessing to one another is also biblical (James 5:16).", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:nYdtPMSOtSA", "v": "nYdtPMSOtSA", "seriesId": null, "title": "The St. Benedict Medal Explained (feat. Fr. Boniface Hicks)", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: sacramentals", "reason": "Sacramental object (scapular or medal). Hold for review; only contrary if it teaches the object itself gives grace or protection.", "verse": "Acts 19:11-12 (God worked miracles through Paul's handkerchiefs, so objects are not condemned); flag only if the video teaches the object itself carries grace or protection", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:LlXSQWFNdIc", "v": "LlXSQWFNdIc", "seriesId": null, "title": "What is the Brown Scapular? (feat. Fr. Michael-Joseph Paris OCD)", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: sacramentals", "reason": "Sacramental object (scapular or medal). Hold for review; only contrary if it teaches the object itself gives grace or protection.", "verse": "Acts 19:11-12 (God worked miracles through Paul's handkerchiefs, so objects are not condemned); flag only if the video teaches the object itself carries grace or protection", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:MHNMlI645U4", "v": "MHNMlI645U4", "seriesId": null, "title": "The Do’s and Don’ts of Devotion to the Saints", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: saints", "reason": "Devotion to the saints. Hold for review; contrary if it teaches asking departed saints for intercession.", "verse": "Deuteronomy 18:10-11 (no one who consults the dead); Isaiah 8:19; 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:DkWVy1qzHZ0", "v": "DkWVy1qzHZ0", "seriesId": null, "title": "Who Are the Saints, and How Do We Pray With Them? (feat. Br. Lawrence)", "author": "Ascension Presents", "surfaces": ["Series", "Series seed (worker)", "TV: Saints & Heroes of Faith"], "status": "held", "level": "borderline", "category": "catholic-specific: saints", "reason": "'How Do We Pray With Them?' about the saints. Hold for review; contrary if it teaches asking departed saints for intercession.", "verse": "Deuteronomy 18:10-11 (no one who consults the dead); Isaiah 8:19; 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:QwMW33xnIZE", "v": "QwMW33xnIZE", "seriesId": null, "title": "What an Engineer Can Teach Us About Modern Day Apostles", "author": "Got Questions Ministries", "surfaces": ["Reels pool seed"], "status": "held", "level": "borderline", "category": "cessationist / anti-charismatic", "reason": "Got Questions on 'modern day apostles' and the New Apostolic Reformation. Hold for review; criticism of NAR abuses is not itself against Scripture, but flag if it says prophecy, tongues or gifts have ceased.", "verse": "1 Corinthians 14:39; 1 Corinthians 12:7-11; 1 Thessalonians 5:19-21", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:TweZZ0Vxtmo", "v": "TweZZ0Vxtmo", "seriesId": null, "title": "Why We Don't Call the New Apostolic Reformation a Cult", "author": "Got Questions Ministries", "surfaces": ["Reels pool seed"], "status": "held", "level": "borderline", "category": "cessationist / anti-charismatic", "reason": "Got Questions on the New Apostolic Reformation. Hold for review; flag only if it says the gifts have ceased.", "verse": "1 Corinthians 14:39; 1 Thessalonians 5:19-21", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:Iu4tW_89ndI", "v": "Iu4tW_89ndI", "seriesId": null, "title": "Are there still apostles today?", "author": "Grace to You", "surfaces": ["Reels pool seed"], "status": "held", "level": "borderline", "category": "cessationist / anti-charismatic", "reason": "Grace to You (John MacArthur) asks 'Are there still apostles today?' MacArthur teaches the sign gifts and apostolic office ceased. The title is a question, so hold for review; flag only if the clip says the gifts or tongues have ceased.", "verse": "1 Corinthians 12:7-11; 1 Corinthians 14:39 (do not forbid speaking in tongues); 1 Corinthians 13:8-12 (gifts cease only when the perfect comes); Ephesians 4:11-13", "evidence": "audit", "screenedBy": "audit"}, {"key": "yt:pulVkGrt7Dg", "v": "pulVkGrt7Dg", "seriesId": null, "title": "A Charge to Remember | Ability to Produce Wealth | Dennis Sy", "author": "Victory Makati", "surfaces": ["Language packs (opt-in)", "TV: Tagalog · Mga Mensahe"], "status": "held", "level": "borderline", "category": "prosperity", "reason": "Title centres on 'Ability to Produce Wealth' (Deuteronomy 8:18 wording). Hold for review; contrary only if it teaches giving or faith as a way to get rich.", "verse": "1 Timothy 6:5-10 (godliness is not a means of gain); Matthew 6:19-21", "evidence": "audit", "screenedBy": "audit"}, {"key": "series:ascension-saints", "v": null, "seriesId": "ascension-saints", "channelId": "UCVdGX3N-WIJ5nUvklBTNhAw", "title": "Saints with Ascension Presents", "author": "Ascension Presents", "surfaces": ["Live Series API (/watch/api/series)"], "status": "held", "level": "borderline", "category": "catholic-specific: saints", "reason": "Series about Catholic saints. Biographies are fine; hold for review in case episodes teach devotion or prayer to saints.", "verse": "Deuteronomy 18:10-11 (no one who consults the dead); Isaiah 8:19; 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "series:ewtn-saints", "v": null, "seriesId": "ewtn-saints", "channelId": "UC-wmIefomrXqMy10IuYWprw", "title": "Saints and Holy People", "author": "EWTN Great Britain", "surfaces": ["Live Series API (/watch/api/series)"], "status": "held", "level": "borderline", "category": "catholic-specific: saints", "reason": "Series about Catholic saints. Biographies are fine; hold for review in case episodes teach devotion or prayer to saints.", "verse": "Deuteronomy 18:10-11 (no one who consults the dead); Isaiah 8:19; 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "series:fr-mike-confession", "v": null, "seriesId": "fr-mike-confession", "channelId": "UCVdGX3N-WIJ5nUvklBTNhAw", "title": "Confession with Fr. Mike", "author": "Ascension Presents", "surfaces": ["Live Series API (/watch/api/series)"], "status": "held", "level": "borderline", "category": "catholic-specific: confession to a priest", "reason": "Series on sacramental confession to a priest. Hold for review.", "verse": "1 John 1:9 (confess to God, and He forgives); Hebrews 4:16 (come boldly to the throne of grace); 1 Timothy 2:5", "evidence": "audit", "screenedBy": "audit"}, {"key": "series:auto-lnvq7uapz7u", "v": null, "seriesId": "auto-lnvq7uapz7u", "channelId": "UC-z10o42s5ZsZ-RTID7ZOZw", "title": "Mon, Dec 21 - Holy Catholic Mass from the National Shrine of The Divine Mercy", "author": "DivineMercy_Official", "surfaces": ["Live Series API (/watch/api/series)"], "status": "held", "level": "borderline", "category": "catholic-specific: Mass", "reason": "Broadcast of the Catholic Mass. Hold for review; contrary only if presented as re-offering Christ's sacrifice.", "verse": "Hebrews 10:10-14 (Christ offered one sacrifice for sins forever); Hebrews 9:25-28", "evidence": "audit", "screenedBy": "audit"}];
        const held = (await st.get("doctrine:held")) || [];
        for (const rec of SEED) {
          if (bad(rec)) continue;
          if (await st.get("doctrine:flag:" + rec.key)) continue;
          await st.put("doctrine:flag:" + rec.key, Object.assign({ createdAt: Date.now(), decidedAt: null, decidedBy: null }, rec));
          if (!held.includes(rec.key)) held.push(rec.key);
        }
        await st.put("doctrine:held", held);
        await st.put("doctrine:removed", (await st.get("doctrine:removed")) || []);
        await st.put("doctrine:seeded", Date.now());
      }
      const lists = async () => ({ held: (await st.get("doctrine:held")) || [], removed: (await st.get("doctrine:removed")) || [] });
      if (op === "doctrine/hidden") {
        const L = await lists();
        const keys = L.held.concat(L.removed);
        return j({ ok: true, v: keys.filter((k) => k.startsWith("yt:")).map((k) => k.slice(3)), series: keys.filter((k) => k.startsWith("series:")).map((k) => k.slice(7)) });
      }
      if (op === "doctrine/pending") {
        const want = String(b.status || "held");
        const all = [];
        for (const [k, rec] of await st.list({ prefix: "doctrine:flag:" })) all.push(rec);
        const counts = { held: 0, pending_ai: 0, kept: 0, removed: 0 };
        all.forEach((r) => { if (r && counts[r.status] !== undefined) counts[r.status]++; });
        const items = all.filter((r) => r && (want === "held" ? (r.status === "held" || r.status === "pending_ai") : r.status === want)).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0));
        const limit = Math.max(1, Math.min(200, parseInt(b.limit || "100", 10) || 100));
        return j({ ok: true, count: items.length, items: items.slice(0, limit), counts });
      }
      if (op === "doctrine/keep" || op === "doctrine/remove") {
        let key = String(b.key || "").trim();
        if (!key && b.v) key = "yt:" + String(b.v).trim();
        if (!key && b.seriesId) key = "series:" + String(b.seriesId).trim();
        if (!/^(yt:[\w-]{11}|series:[a-z0-9-]{2,64})$/.test(key)) return j({ ok: false, error: "bad_id" }, 400);
        const rec = await st.get("doctrine:flag:" + key);
        if (!rec) return j({ ok: false, error: "not_found" }, 404);
        const L = await lists();
        const status = op === "doctrine/keep" ? "kept" : "removed";
        const held = L.held.filter((k) => k !== key);
        let removed = L.removed.filter((k) => k !== key);
        if (status === "removed") removed.push(key);
        await st.put("doctrine:flag:" + key, Object.assign({}, rec, { status, decidedAt: Date.now(), decidedBy: "admin" }));
        await st.put("doctrine:held", held);
        await st.put("doctrine:removed", removed);
        await st.put("doctrine:ver", Date.now());
        return j(status === "kept" ? { ok: true, kept: true, key, title: rec.title } : { ok: true, removed: true, key, title: rec.title });
      }
      if (op === "doctrine/flag") {
        const flags = Array.isArray(b.flags) ? b.flags.slice(0, 200) : [];
        let added = 0, rejected = 0;
        const L = await lists();
        for (const f of flags) {
          if (!f || bad(f)) { rejected++; continue; }
          const key = f.seriesId ? "series:" + f.seriesId : "yt:" + f.v;
          if (!/^(yt:[\w-]{11}|series:[a-z0-9-]{2,64})$/.test(key)) { rejected++; continue; }
          const old = await st.get("doctrine:flag:" + key);
          if (old) continue;   /* kept decisions are remembered; existing flags are not re-flagged */
          const status = f.status === "pending_ai" ? "pending_ai" : "held";
          await st.put("doctrine:flag:" + key, { key, v: f.seriesId ? null : f.v, seriesId: f.seriesId || null, title: String(f.title || "").slice(0, 200), author: String(f.author || "").slice(0, 120), surfaces: Array.isArray(f.surfaces) ? f.surfaces.slice(0, 6) : [], status, level: f.level === "clear" ? "clear" : "borderline", reason: String(f.reason).slice(0, 400), verse: String(f.verse).slice(0, 200), evidence: f.evidence || "title", screenedBy: f.screenedBy || "rules", createdAt: Date.now(), decidedAt: null, decidedBy: null });
          L.held.push(key); added++;
        }
        if (added) { await st.put("doctrine:held", L.held); await st.put("doctrine:ver", Date.now()); }
        return j({ ok: true, added, rejected });
      }
      if (op === "doctrine/ai-budget") {
        const day = new Date().toISOString().slice(0, 10);
        const cur = (await st.get("doctrine:ai:day")) || { day, used: 0 };
        const used = cur.day === day ? cur.used | 0 : 0;
        const want = Math.max(0, Math.min(40, parseInt(b.take || "0", 10) || 0));
        const grant = Math.max(0, Math.min(want, 40 - used));
        if (grant) await st.put("doctrine:ai:day", { day, used: used + grant });
        return j({ ok: true, grant, used: used + grant });
      }
      return j({ ok: false, error: "not_found" }, 404);
    }
    if (op === "share/pending") {
      const q = (await st.get("share:pending")) || [];
      return j({ ok: true, count: q.length, items: q });
    }
    if (op === "share/approve") {
      const id = str(b.id || "", 40);
      if (!id) return j({ ok: false, error: "bad_id" }, 400);
      const q = (await st.get("share:pending")) || [];
      const idx = q.findIndex((x) => x && x.id === id);
      if (idx < 0) return j({ ok: false, error: "not_found" }, 404);
      const entry = q[idx];
      q.splice(idx, 1);
      await st.put("share:pending", q);
      if (entry.kind === "video" && entry.vidId) {
        const existingId = await st.get("k:youtube:" + entry.vidId);
        const ts = now();
        if (existingId) {
          const ex = await st.get("v:" + existingId);
          if (ex) {
            ex.status = "approved"; ex.hidden = false;
            ex.sharedByViewer = true; ex.sharedBy = entry.name || ex.sharedBy || "";
            ex.sharedNote = entry.note || ex.sharedNote || ""; ex.sharedAt = ts; ex.approvedAt = ts;
            await st.put("v:" + existingId, ex);
            return j({ ok: true, approved: true, id: existingId, kind: "video", title: ex.title });
          }
        }
        const vidKey = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
        const hMatch = String(entry.authorUrl || "").match(/youtube\.com\/(?:@|channel\/|c\/|user\/)([^/?#]+)/i);
        const item = {
          id: vidKey, status: "approved", src: "viewer", channel: "main",
          provider: "youtube", vidId: entry.vidId, url: "https://www.youtube.com/watch?v=" + entry.vidId,
          title: entry.title, author: entry.author, handle: hMatch ? "@" + hMatch[1] : "", authorUrl: entry.authorUrl || "",
          thumb: entry.thumb || ("https://i.ytimg.com/vi/" + entry.vidId + "/hqdefault.jpg"),
          verse: { vid: "jn316" }, theme: "hope",
          sharedByViewer: true, sharedBy: entry.name || "", sharedNote: entry.note || "", sharedAt: ts,
          ts, approvedAt: ts, country: entry.country || "XX"
        };
        await st.put("v:" + vidKey, item);
        await st.put("k:youtube:" + entry.vidId, vidKey);
        return j({ ok: true, approved: true, id: vidKey, kind: "video", title: item.title });
      }
      /* Playlist/series approval record */
      const pls = (await st.get("share:approved_playlists")) || [];
      const rec = Object.assign({}, entry, { approvedAt: now() });
      await st.put("share:approved_playlists", [rec].concat(pls).slice(0, 100));
      return j({ ok: true, approved: true, id: entry.id, kind: "playlist", title: entry.title, listId: entry.listId });
    }
    if (op === "share/skip") {
      const id = str(b.id || "", 40);
      if (!id) return j({ ok: false, error: "bad_id" }, 400);
      const q = (await st.get("share:pending")) || [];
      const idx = q.findIndex((x) => x && x.id === id);
      if (idx < 0) return j({ ok: false, error: "not_found" }, 404);
      const removed = q.splice(idx, 1)[0];
      await st.put("share:pending", q);
      return j({ ok: true, skipped: true, id, title: removed && removed.title });
    }
    if (op === "volunteer/queue") {
      const q = (await st.get("vol:queue")) || [];
      const pending = q.filter((x) => x.status === "pending").length;
      const trusted = q.filter((x) => x.status === "trusted").length;
      const live = q.filter((x) => x.status === "live").length;
      /* TA-50: without admin auth, never return volunteer names, notes, reasons or voter ids (the public Owner Intel view only needs title/status). */
      const items = b.admin === true ? q.slice(0, 100) : q.slice(0, 100).map((x) => ({ id: x.id, kind: x.kind, status: x.status, title: x.title, author: x.author, vidId: x.vidId, category: x.category, verseRef: x.verseRef, ts: x.ts }));
      return j({ ok: true, admin: b.admin === true, total: q.length, pending, trusted, live, items });
    }
    if (op === "volunteer/trusted-pending") {
      const q = (await st.get("vol:queue")) || [];
      const items = q.filter((x) => x.status === "trusted" && (x.kind === "video" || x.kind === "church"));
      return j({ ok: true, items: items.slice(0, 20) });
    }
    if (op === "volunteer/mark") {
      const id = str(b.id, 40);
      const status = ["live", "rejected", "pending", "trusted"].includes(b.status) ? b.status : "live";
      const q = (await st.get("vol:queue")) || [];
      let found = null;
      for (const item of q) {
        if (item.id === id) {
          item.status = status;
          if (b.sharedBy) item.sharedBy = str(b.sharedBy, 40);
          if (b.seriesId) item.seriesId = str(b.seriesId, 60);
          if (b.reason) item.promoteReason = str(b.reason, 80);
          item.promotedAt = now();
          found = item;
          break;
        }
      }
      if (!found) return j({ ok: false, error: "not_found" }, 404);
      await st.put("vol:queue", q);
      return j({ ok: true, item: found });
    }
    if (op === "boost") { try { if (b.country && uid && (b.k || "amen") === "amen") await this.top10Record(b.country, id, "a", uid); } catch {}
      const id = str(b.id, 40), uid = str(b.uid, 32), k = ["amen", "pray", "fire", "peace"].includes(b.k) ? b.k : "amen";
      const n = Math.max(1, Math.min(60, Math.floor(Number(b.n) || 1)));   /* TA-23: raw joyful taps per ~1.2 s batch (unlimited total) */
      if (!uid || !id) return j({ ok: false, error: "bad_request" }, 400);
      const v = await st.get("v:" + id);
      /* Build 1231i: Reels also plays YouTube videos that are not catalog rows (ids yt:<vid>, yt_<vid>, or a bare YouTube id, e.g. TV-channel videos). Their Amens were rejected with 404 and never reached other devices. */
      const ytLike = /^(yt:|yt_|seed_|kid:|teen:|music:|mt:)?[A-Za-z0-9_-]{11}$/.test(id) || /^(s|cs|bs):[^:]{1,60}:\d{1,4}$/.test(id);
      if ((!v || v.status !== "approved" || v.hidden) && !ytLike) return j({ ok: false, error: "not_found" }, 404);
      const uk = "bu:" + id + ":" + uid; const mine = (await st.get(uk)) || 0; const add = Math.max(0, Math.min(n, 7 - mine));
      /* Build 1231k: cheap per-uid rate limit (300 taps/uid/video/day; never blocks real users or crawlers) */
      const c0 = (await st.get("bst:" + id)) || { n: 0, k: {} };
      const rDay = new Date().toISOString().slice(0, 10);
      const uvKey = "rl:uv:" + rDay + ":" + uid + ":" + id;
      const uvCnt = (await st.get(uvKey)) || 0;
      if (uvCnt >= 100) return j({ ok: true, id, taps: c0.t || c0.n || 0, n: c0.n || 0, capped: true, mineToday: uvCnt });
      const allowN = Math.min(n, 100 - uvCnt);
      await st.put(uvKey, uvCnt + allowN);
      const c = c0;
      /* TA-23/0101k: c.t = uncapped collective taps across all people; max 100/device/video/day; c.n + uniqueAmens keep ranking & unique stats fair */
      c.t = Math.min(1e9, Math.max(c.t || 0, c.n || 0) + allowN); c.k = c.k || {}; c.k[k] = (c.k[k] || 0) + allowN;
      if (k === "amen" && !b.qa) {
        try {
          const day = new Date().toISOString().slice(0, 10);
          await st.put("amen:day:" + day, ((await st.get("amen:day:" + day)) || 0) + allowN);
          const uDayKey = "amen:u:" + day + ":" + uid;
          if (!(await st.get(uDayKey))) {
            await st.put(uDayKey, 1);
            await st.put("amen:uniq:day:" + day, ((await st.get("amen:uniq:day:" + day)) || 0) + 1);
          }
        } catch {}
      }
      if (add) { c.n = Math.min(1e7, (c.n || 0) + add); c.ts = now(); await st.put(uk, mine + add); try { await this.trBump({ [id]: [add, 0, 0] }); } catch {} }
      await st.put("bst:" + id, c);
      return j({ ok: true, boosts: c.n || 0, taps: c.t || 0, mine: mine + add, added: add });
    }
    if (op === "report") {
      const v = await st.get("v:" + str(b.id, 40)); const uid = str(b.uid, 32);
      if (!v || v.status !== "approved" || !uid) return j({ ok: false, error: "not_found" }, 404);
      v.reports = v.reports || [];
      if (!v.reports.some((r) => r.uid === uid)) v.reports.push({ uid, reason: str(b.reason, 20) || "other", note: str(b.note, 240).replace(/[\u0000-\u001f\u007f]/g, " ").trim(), ts: now() });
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
      if (k === "amen") try { await this.trBump({ [id]: [on ? 1 : -1, 0, 0] }); } catch {}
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
      if (isAttackOrDramaVideo(m.title, m.author, m.channelId, m.vidId)) return j({ ok: false, error: "attack_or_drama" }, 400);   /* TA-55 */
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

    /* ---- Phase 2: trusted channels (INTERNAL config, stored only here, never in git or the app) ---- */
    if (op === "admin/trusted") {
      if (Array.isArray(b.channels)) {
        const list = b.channels.filter((c) => c && /^UC[\w-]{22}$/.test(String(c.id || ""))).slice(0, 200).map((c) => ({ id: String(c.id), name: str(c.name, 80), kids: !!c.kids }));
        await st.put("cfg:trusted", list); await st.put("cfg:trustedCursor", 0);
        return j({ ok: true, count: list.length });
      }
      const list = (await st.get("cfg:trusted")) || [];
      return j({ ok: true, count: list.length, channels: list.map((c) => ({ name: c.name, kids: c.kids })) });
    }
    if (op === "ingest/plan") {
      const list = (await st.get("cfg:trusted")) || [];
      if (!list.length) return j({ channels: [] });
      let cur = b.reset ? 0 : ((await st.get("cfg:trustedCursor")) || 0);
      if (cur >= list.length) cur = 0;
      const n = Math.max(1, Math.min(20, b.channels | 0 || 10));
      const out = [];
      for (let i = 0; i < Math.min(n, list.length); i++) out.push(list[(cur + i) % list.length]);
      await st.put("cfg:trustedCursor", (cur + out.length) % list.length);
      return j({ channels: out, cursor: (cur + out.length) % list.length, total: list.length });
    }
    if (op === "ingest/check") {
      const seen = [];
      for (const id of (b.ids || []).slice(0, 400)) { if ((await st.get("k:youtube:" + id)) || (await st.get("ing:" + id))) seen.push(id); }
      return j({ seen });
    }
    if (op === "ingest/commit") {
      const day = manilaDay(Date.now());
      const res = { added: [], rejected: [], capped: [], duplicate: [] };
      for (const d of (b.decisions || []).slice(0, 50)) {
        const id = String(d.vidId || ""); if (!/^[\w-]{6,20}$/.test(id)) continue;
        if (d.pass && isAttackOrDramaVideo(d.title, d.creator, d.channelId, id)) { d.pass = false; d.reason = "attack_or_drama"; }   /* TA-55 */
        if (d.pass && isCuratedOut({ vidId: id })) { d.pass = false; d.reason = "blocklist_1231c"; }
        if (await st.get("k:youtube:" + id)) { res.duplicate.push(id); if (!b.dryRun) await st.put("ing:" + id, { s: "dup", t: now() }); continue; }
        if (!d.pass) { res.rejected.push({ id, title: d.title, creator: d.creator, reason: d.reason }); if (!b.dryRun) await st.put("ing:" + id, { s: "reject", r: d.reason, t: now() }); continue; }
        const ck = "ingday:" + day + ":" + normTerm(d.creator);
        const cnt = (await st.get(ck)) || 0;
        if (cnt >= (b.perCreatorDay || 4)) { res.capped.push({ id, creator: d.creator }); continue; }
        if (!b.dryRun) {
          const vid = rid();
          const v = { id: vid, status: "approved", src: "auto", channel: d.kids ? "cartoons" : "main", story: null, lesson: null, ts: now(), approvedAt: now(), reports: [], provider: "youtube", vidId: id,
            url: "https://www.youtube.com/shorts/" + id, title: cleanTitle(str(d.title, 160)), author: str(d.creator, 80), handle: str(d.handle || "", 60), authorUrl: d.handle ? "https://www.youtube.com/" + str(d.handle, 60) : "", thumb: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
            verse: normVerse(d.verse), searchKeys: Array.isArray(d.searchKeys) ? d.searchKeys.map((x) => str(x, 40)).slice(0, 4) : undefined, quiz: null, theme: (d.topics || []).find((t) => WATCH_CONFIG.themes.includes(t)) || null, caption: null };
          v.reaction = fallbackReaction(v);
          await st.put("v:" + vid, v); await st.put("k:youtube:" + id, vid);
          await st.put("ing:" + id, { s: "added", t: now() }); await st.put(ck, cnt + 1);
        }
        res.added.push({ id, title: d.title, creator: d.creator, verse: d.verse, topics: d.topics });
      }
      const log = (await st.get("inglog")) || [];
      log.unshift({ t: now(), added: res.added.length, rejected: res.rejected.length, capped: res.capped.length, dry: !!b.dryRun });
      if (!b.dryRun) await st.put("inglog", log.slice(0, 30));
      return j(Object.assign({ ok: true }, res));
    }
    if (op === "ingest/refresh-ok") { const last = (await st.get("ing:refreshAt")) || 0; if (Date.now() - last < 30 * 60000) return j({ ok: false }); await st.put("ing:refreshAt", Date.now()); return j({ ok: true }); }
    if (op === "admin/ingestlog") { return j({ ok: true, log: (await st.get("inglog")) || [] }); }
    /* Build 9: trending searches. Search log (7 days, recent days weighted higher) + most-watched themes/creators. Cached 30 min in the DO. */
    if (op === "trending/data") {
      const c = await st.get("trending:data");
      if (c && Date.now() - c.t < 30 * 60000 && !b.fresh) return j(c.d);
      const now = Date.now(); const terms = {};
      for (const [k, v] of await st.list({ prefix: "sl:" })) {
        const parts = k.split(":"); const day = parts[1], term = parts.slice(2).join(":");
        const age = (now - Date.parse(day + "T00:00:00+08:00")) / 86400000;
        if (!(age < 7) || !term) continue;
        const w = Math.pow(0.7, Math.max(0, age));
        const good = Math.max(0, (v.n || 0) - (v.z || 0) * 0.5);
        terms[term] = (terms[term] || 0) + good * w;
      }
      const pop = {}; for (const [k, v] of await st.list({ prefix: "pop:" })) pop[k.slice(4)] = v;
      const themes = {}, creators = {};
      for (const v of (await this.all())) {
        if (v.status !== "approved" || v.hidden) continue;
        const p = pop[v.id] || {}; const score = (p.views || 0) + 2 * (p.completes || 0);
        if (v.theme) themes[v.theme] = (themes[v.theme] || 0) + score;
      }
      const d = { terms: Object.entries(terms).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([term, score]) => ({ term, score })),
        themes: Object.entries(themes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([theme, score]) => ({ theme, score })) };
      await st.put("trending:data", { t: now, d });
      return j(d);
    }
    if (op === "intent/get") { const x = await st.get("fi:" + str(b.q, 60)); return j({ intent: x && (Date.now() - x.t < 14 * 86400000) ? x.i : null }); }
    if (op === "intent/put") { if (b.q && b.intent) await st.put("fi:" + str(b.q, 60), { i: b.intent, t: now() }); return j({ ok: true }); }

    /* ---- Build 9 search (Dec 16 upgrade): ranked matches (title > creator > topics/verse, synonyms, typo tolerance),
     * query plans (togi, enoch, animated bible...), sensational filter, related faith videos fill the rest; never empty. ---- */
    if (op === "search") {
      const all = (await this.all()).filter((v) => v.status === "approved" && !v.hidden && !isAttackVideoObj(v));
      const cm = await this.counts();
      let q = normS2(b.q);
      const CORR = { jesis: "jesus", juses: "jesus", jebus: "jesus", hesus: "jesus", iesus: "jesus", crhistmas: "christmas", xtmas: "christmas", xmas: "christmas", prair: "prayer", prayer: "prayer", wroship: "worship", worshp: "worship", delivrance: "deliverance", enoc: "enoch", baptizm: "baptism", bapatism: "baptism" };
      q = q.split(" ").map((w) => CORR[w] || w).join(" ");
      const VOCAB = ["jesus", "christian", "christians", "christmas", "prayer", "worship", "deliverance", "baptism", "enoch", "noah", "goliath", "david", "salvation", "healing", "forgiveness", "animated", "bible", "stories", "story", "easter", "advent", "faith", "hope", "peace", "testimony"];
      q = q.split(" ").map((w) => { if (w.length < 4 || VOCAB.includes(w)) return w; let best = null, bd = 9; for (const x of VOCAB) { if (!fuzzyEq(w, x)) continue; const dd = lev(w, x); if (dd < bd) { bd = dd; best = x; } } return best || w; }).join(" ");   /* closest vocab word wins (christmass -> christmas, not christians) */
      const plan = planFor(q);
      const SYNQ = { christmas: ["birth", "nativity", "manger"], animated: ["animation", "cartoon", "cartoons", "animated"], story: ["stories"], stories: ["story"], kids: ["children", "cartoons"], prayer: ["pray", "praying"], worship: ["praise"], baptism: ["baptize", "baptized", "baptizes"] };
      const words = q ? q.split(" ").filter((w) => w.length > 1 && !STOP.has(w) && !["bible"].includes(w) || (w === "bible" && q.split(" ").length === 1)) : [];
      const titleOf = (v) => normS2(String(v.title || "").split("#")[0]); /* hashtags are not the title */
      const tagsOf = (v) => normS2(String(v.title || "").split("#").slice(1).join(" "));
      const metaOf = (v) => normS2([v.author, v.handle, v.theme, (v.topics || []).join(" "), (v.searchKeys || []).join(" "), v.verse && v.verse.vid && C.V[v.verse.vid] ? C.V[v.verse.vid].ref : (v.verse && v.verse.ref) || ""].join(" "));
      const tokHit = (text, x) => { const toks = text.split(" "); return toks.some((t) => t === x || t.startsWith(x) && x.length >= 4 || (fuzzyEq(t, x) && !(x === "christmas" && /^christ(?!mas)/.test(t)) && !(x === "jesus" && /^jesu$/.test(t)))); };
      const scoreOf = (v) => {
        if (!words.length) return 0;
        const ti = titleOf(v), me = metaOf(v); let s = 0, matched = 0;
        for (const w of words) {
          const ex = [w].concat(SYN[w] || [], SYNQ[w] || []);
          if (ex.some((x) => tokHit(ti, x))) { s += 3; matched++; }
          else if (ex.some((x) => tokHit(me, x))) { s += 2; matched++; }
          else if (ex.some((x) => tokHit(tagsOf(v), x))) { s += 1; matched++; } /* matched only by a hashtag: weakest */
        }
        if (matched < words.length) return 0;
        if (ti.includes(q)) s += 2;
        if (ti.split(" ").slice(0, 3).some((t) => words.some((w) => t === w || (t.startsWith(w) && w.length >= 4)))) s += 1; /* query near the start of the title */
        return s;
      };
      const bad = (v) => { const t = String(v.title || ""); if (SENSATIONAL_RE.test(t) || SENSATIONAL_EXTRA.test(t)) return true; const P = plan && PLANS[plan]; return !!(P && P.block && P.block.test(t)); };
      let direct = all.map((v) => ({ v, s: scoreOf(v) })).filter((x) => x.s > 0 && !bad(x.v));
      if (plan === "animated") {
        for (const v of all) { if (direct.some((x) => x.v.id === v.id) || bad(v)) continue; if (v.channel === "cartoons" || /\b(animat\w*|cartoon|bible stor)/i.test(v.title || "")) direct.push({ v, s: 2 }); }
      }
      if (plan && PLANS[plan].need) {
        const need = PLANS[plan].need;
        if (plan === "togi" || plan === "enoch") direct = direct.filter((x) => need.test(String(x.v.title || "") + " " + (x.v.searchKeys || []).join(" ")));
      }
      direct.sort((a, c) => c.s - a.s || ((c.v.approvedAt || 0) - (a.v.approvedAt || 0)));
      direct = direct.map((x) => x.v);
      const intent = b.intent || null;
      let related = [];
      {
        const terms = intent ? (intent.topics || []).concat((intent.verses || []).map((x) => normS2(x).replace(/\s+\d[\d:\s-]*$/, "")).filter((x) => x.length > 2)) : ["jesus", "faith", "hope"];
        related = all.filter((v) => !bad(v)).map((v) => { const h = titleOf(v) + " " + metaOf(v); return { v, s: terms.reduce((a, t) => a + (tokHit(h, t) ? 1 : 0), 0) + (/\bjesus\b/.test(titleOf(v)) ? 0.5 : 0) }; }).filter((x) => x.s > 0).sort((a, c) => c.s - a.s).map((x) => x.v);
        if (plan === "enoch") { const gen = all.filter((v) => /genesis|noah|creation|abraham/i.test(v.title || "") && !bad(v)); related = gen.concat(related); }
      }
      const mode = direct.length ? "direct" : "faith";
      const out = direct.slice();
      const target = 20;
      if (out.length < target) for (const v of related) { if (out.length >= target) break; if (!out.some((x) => x.id === v.id)) out.push(v); }
      if (out.length < 8) for (const v of all) { if (out.length >= 12) break; if (!bad(v) && !out.some((x) => x.id === v.id)) out.push(v); }
      const dedup = [], seenT = new Set();
      for (const v of out) { if (dedup.some((x) => x.id === v.id)) continue; const tk = normS2(v.title).slice(0, 60); if (tk && seenT.has(tk)) continue; seenT.add(tk); const c = normTerm(v.author); if (c && dedup.filter((x) => normTerm(x.author) === c).length >= 4) continue; dedup.push(v); }
      const sq = (await st.get("sq:" + q)) || null;
      return j({ ok: true, mode, plan, q, directCount: direct.length, directIds: direct.slice(0, 30).map((v) => v.id), results: dedup.slice(0, 30).map((v) => Object.assign(this.pub(v, cm[v.id]), { match: direct.some((d) => d.id === v.id) })), intent: intent ? { label: intent.label, topics: intent.topics, verses: intent.verses } : null, lastIngest: sq ? sq.t : 0 });
    }
    if (op === "suggest") {
      const q = normS2(b.q); if (!q) return j({ ok: true, suggestions: [] });
      const all = (await this.all()).filter((v) => v.status === "approved" && !v.hidden && !isAttackVideoObj(v));
      const pool = new Map();
      const bump = (term, w, kind) => { term = String(term || "").trim(); if (!term || term.length > 48) return; const k = term.toLowerCase(); const e = pool.get(k) || { term, w: 0, kind }; e.w += w; pool.set(k, e); };
      ["Jesus", "prayer", "worship", "Christmas", "baptism", "deliverance", "healing", "salvation", "faith", "hope", "Bible stories", "animated Bible", "Noah", "David and Goliath", "Enoch", "testimony", "forgiveness", "love", "peace", "Easter", "Advent"].forEach((x) => bump(x, 3, "topic"));
      for (const [k, e] of await st.list({ prefix: "sl:" })) { const term = k.split(":").slice(2).join(":"); if (term) bump(term, 1 + ((e && e.n) || 0), "search"); }
      all.forEach((v) => { if (v.author) bump(v.author, 1, "creator"); });
      const out = [];
      for (const [, e] of pool) {
        const k = e.term.toLowerCase();
        let sc = 0;
        if (k.startsWith(q)) sc = 10;
        else if (k.split(/\s+/).some((w) => w.startsWith(q))) sc = 7;
        else if (k.includes(q)) sc = 4;
        else if (q.length >= 4 && k.split(/\s+/).some((w) => fuzzyEq(w, q))) sc = 3;
        if (sc) out.push({ term: e.term, kind: e.kind, s: sc + Math.min(5, e.w / 3) });
      }
      const titles = [];
      all.forEach((v) => { const t = normS2(v.title); if (t.startsWith(q) || t.split(" ").some((w) => w.startsWith(q))) titles.push(v); });
      out.sort((a, c) => c.s - a.s);
      return j({ ok: true, suggestions: out.slice(0, 8).map((x) => ({ term: x.term, kind: x.kind })), titles: titles.slice(0, 3).map((v) => ({ id: v.id, title: v.title })) });
    }
    if (op === "search/mark") { await st.put("sq:" + str(b.q, 60), { t: now(), found: b.found | 0, added: b.added | 0 }); return j({ ok: true }); }
    if (op === "video") { const rawId = str(b.id, 40); let v = await st.get("v:" + rawId); if (!v && /^[A-Za-z0-9_-]{11}$/.test(rawId)) { const mapped = await st.get("k:youtube:" + rawId); if (mapped) v = await st.get("v:" + mapped); } if (!v || v.status !== "approved" || isAttackVideoObj(v)) return j({ ok: false }, 404); const cm = await this.counts(); return j({ ok: true, video: this.pub(v, cm[v.id]) }); }
    /* Dec 17: every approved video by one creator across the WHOLE catalog (not just the 300-video feed). Match by channelId or normalized author/handle. */
    if (op === "creator") {
      const norm = (x) => String(x || "").toLowerCase().replace(/^@/, "").replace(/[^\p{L}\p{N}]/gu, "");
      const names = new Set([norm(b.name), norm(b.handle)].filter((x) => x.length >= 2));
      const cid = /^UC[\w-]{22}$/.test(String(b.channelId || "")) ? String(b.channelId) : "";
      const handleOf = (u) => { const m = String(u || "").match(/youtube\.com\/(?:@|channel\/|c\/|user\/)([^/?#]+)/i); return m ? m[1] : ""; };
      if (!names.size && !cid) return j({ ok: true, videos: [], channelId: "", authorUrl: "" });
      const cm = await this.counts();
      const hits = (await this.all()).filter((v) => v.status === "approved" && !v.hidden && !isAttackVideoObj(v)).filter((v) => {
        if (cid && v.channelId && v.channelId === cid) return true;
        return [v.author, v.handle, handleOf(v.authorUrl)].some((x) => { const n = norm(x); return n && names.has(n); });
      }).sort((x, y) => (y.approvedAt || y.ts || 0) - (x.approvedAt || x.ts || 0)).slice(0, 80);
      let channelId = "", authorUrl = "";
      hits.forEach((v) => { if (!channelId && /^UC[\w-]{22}$/.test(String(v.channelId || ""))) channelId = v.channelId; if (!authorUrl && /^https:\/\/(www\.)?youtube\.com\//.test(String(v.authorUrl || ""))) authorUrl = v.authorUrl; });
      return j({ ok: true, videos: hits.map((v) => this.pub(v, cm[v.id])), channelId, authorUrl });
    }
    /* TA-43 + TA-51 (?v=1218k): Live Watch Parties (invite-first, >=3 real viewers for public list, full moderation, slow-mode, report/hide, host toggle) */
    if (op === "party/create" || op === "party/list" || op === "party/state" || op === "party/react" || op === "party/pray" || op === "party/report" || op === "party/settings") {
      const now = Date.now(), EXPIRE_MS = 4 * 3600000, IDLE_EMPTY_MS = 15 * 60000, VIEWER_MS = 45000, SLOW_MODE_MS = 5000;
      const PUBLIC_MIN_VIEWERS = 3;
      const PURGE_TEST_IDS = new Set(["EFJ6XB", "ZQQA7U"]);
      const PARTY_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const ALLOWED_REACTIONS = ["amen", "fire", "praise", "love"];
      const PRESET_MSGS = new Set(["Praying for you", "Needed this today", "Praise God", "Amen! 🙏"]);
      const BARE_DOMAIN_RE = /(?:https?:\/\/|www\.|\b(?:t\.me|wa\.me|bit\.ly|tinyurl\.com|youtu\.be)\b|\b[a-z0-9][a-z0-9-]{1,30}\.(?:com|net|org|io|co|ph|tv|me|gg|xyz|info|biz|ru|cn|uk|ly|app|site|online)\b)/i;
      const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/;
      const SCAM_PITCH_RE = /\b(cash\s*app|cashapp|g-?cash|gcash|m-?pesa|mpesa|paypal|venmo|zelle|crypto|btc|bitcoin|eth|ethereum|usdt|solana|wallet\s*address|whatsapp|telegram|dm\s+me|send\s+money|donate\s+to\s+me|lipa\s+na|paybill|seed\s+sowing|wire\s+transfer)\b/i;
      const normLeet = (s) => String(s || "").toLowerCase()
        .replace(/0/g, "o").replace(/1|!/g, "i").replace(/3/g, "e").replace(/4|@/g, "a").replace(/5|\$/g, "s").replace(/7/g, "t")
        .replace(/(.)\1{2,}/g, "$1$1");
      const isPartyTextBlocked = (raw) => {
        const s = String(raw || "").trim();
        if (!s) return true;
        if (BARE_DOMAIN_RE.test(s) || PHONE_RE.test(s) || SCAM_PITCH_RE.test(s)) return true;
        if (hasBad(s) || findBlocked(s)) return true;
        const leet = normLeet(s);
        if (hasBad(leet) || findBlocked(leet)) return true;
        const squashed = leet.replace(/[^a-z]+/g, " ").replace(/\b([a-z])\s+(?=[a-z]\b)/g, "$1");
        if (hasBad(squashed) || findBlocked(squashed)) return true;
        return false;
      };
      const pruneViewers = (p) => {
        const vm = p.viewersMap || {};
        for (const k of Object.keys(vm)) if (now - vm[k] > VIEWER_MS) delete vm[k];
        p.viewersMap = vm;
        return Object.keys(vm).length;
      };
      const pubParty = (p, sid) => {
        const vc = pruneViewers(p);
        const rx = p.reactions || {};
        const visiblePrayers = (p.prayers || [])
          .filter((m) => m && !m.hidden && !(Array.isArray(m.reporters) && m.reporters.length >= 2))
          .slice(-40)
          .map((m) => ({ id: m.id, name: m.name, text: m.text, ts: m.ts, preset: !!m.preset }));
        return {
          id: p.id, videoId: p.videoId, title: p.title, author: p.author || "",
          hostName: p.hostName || "Friend", seriesId: p.seriesId || "", part: p.part | 0,
          isLive: !!p.isLive, isPublic: p.isPublic !== false,
          reactionsOnly: typeof p.reactionsOnly === "boolean" ? p.reactionsOnly : (p.isPublic !== false),
          isHost: !!(sid && p.hostSid && sid === p.hostSid),
          startedAt: p.startedAt, elapsedSec: Math.max(0, Math.floor((now - p.startedAt) / 1000)),
          pos: typeof p.syncPos === "number" ? Math.round((p.syncPos + (p.syncPlaying ? Math.max(0, Math.min(60, (now - (p.syncAt || now)) / 1000)) : 0)) * 10) / 10 : undefined,
          playing: typeof p.syncPos === "number" ? !!p.syncPlaying : undefined,
          posAge: 0,
          viewers: vc,
          reactions: { amen: rx.amen | 0, fire: rx.fire | 0, praise: rx.praise | 0, love: rx.love | 0 },
          recentReactions: (p.recentReactions || []).filter((x) => now - x.ts < 20000).slice(-15),
          prayers: visiblePrayers
        };
      };
      if (op === "party/create") {
        let pid = "";
        for (let tries = 0; tries < 8; tries++) {
          let c = "";
          const rnd = crypto.getRandomValues(new Uint8Array(6));
          for (let i = 0; i < 6; i++) c += PARTY_CHARS[rnd[i] % PARTY_CHARS.length];
          if (!(await st.get("party:" + c))) { pid = c; break; }
        }
        if (!pid) return j({ ok: false, error: "room_busy" }, 503);
        const hostSid = str(b.sid || "", 40);
        const vm = {};
        if (hostSid) vm[hostSid] = now;
        const isPublic = b.isPublic === true;
        const p = {
          id: pid, videoId: str(b.videoId, 16), title: str(b.title || "Watch Together", 120),
          author: str(b.author || "", 80), hostName: str(b.hostName || "Friend", 32),
          hostSid, seriesId: str(b.seriesId || "", 48), part: Math.max(0, Number(b.part) | 0),
          isLive: !!b.isLive, isPublic,
          reactionsOnly: typeof b.reactionsOnly === "boolean" ? b.reactionsOnly : isPublic,
          startedAt: now, lastActive: now, viewersMap: vm, lastMsgBy: {},
          reactions: { amen: 0, fire: 0, praise: 0, love: 0 }, recentReactions: [], prayers: []
        };
        await st.put("party:" + pid, p);
        const idx = (await st.get("party:index")) || [];
        idx.unshift(pid);
        await st.put("party:index", [...new Set(idx)].slice(0, 60));
        return j({ ok: true, partyId: pid, url: "https://jesusreels.com/app/?party=" + pid, party: pubParty(p, hostSid) });
      }
      if (op === "party/list") {
        const idx = (await st.get("party:index")) || [];
        const live = [], keep = [];
        for (const id of idx) {
          if (PURGE_TEST_IDS.has(String(id || "").toUpperCase())) {
            await st.delete("party:" + id);
            continue;
          }
          const p = await st.get("party:" + id);
          if (!p) continue;
          const idleMs = now - (p.lastActive || p.startedAt || 0);
          const vc = pruneViewers(p);
          if (idleMs > EXPIRE_MS || (vc === 0 && idleMs > IDLE_EMPTY_MS)) {
            await st.delete("party:" + id);
            continue;
          }
          keep.push(id);
          /* Standing rule: public rooms ONLY appear once they hit >= 3 real concurrent viewers */
          if (p.isPublic !== false && vc >= PUBLIC_MIN_VIEWERS) {
            const rx = p.reactions || {};
            live.push({
              id: p.id, videoId: p.videoId, title: p.title, author: p.author || "",
              hostName: p.hostName || "Friend", seriesId: p.seriesId || "", isLive: !!p.isLive,
              viewers: vc, startedAt: p.startedAt,
              reactions: { amen: rx.amen | 0, fire: rx.fire | 0, praise: rx.praise | 0, love: rx.love | 0 }
            });
          }
        }
        if (keep.length !== idx.length) await st.put("party:index", keep);
        live.sort((a, c) => (c.viewers - a.viewers) || (c.startedAt - a.startedAt));
        return j({ ok: true, parties: live.slice(0, 20) });
      }
      const pid = str(b.id, 12).toUpperCase();
      if (PURGE_TEST_IDS.has(pid)) {
        await st.delete("party:" + pid);
        return j({ ok: false, error: "not_found", message: "This Watch Together room has ended." }, 404);
      }
      const p = await st.get("party:" + pid);
      if (!p || now - (p.lastActive || p.startedAt || 0) > EXPIRE_MS) {
        if (p) await st.delete("party:" + pid);
        return j({ ok: false, error: "not_found", message: "This Watch Together room has ended." }, 404);
      }
      const sid = str(b.sid || "", 40);
      if (op === "party/state") {
        p.lastActive = now;
        if (sid) { p.viewersMap = p.viewersMap || {}; p.viewersMap[sid] = now; }
        /* Build 1230a: host playback position piggybacks on the host's existing poll write (no extra writes) */
        if (sid && p.hostSid && sid === p.hostSid && typeof b.pos === "number" && isFinite(b.pos)) {
          p.syncPos = Math.max(0, Math.min(86400, b.pos));
          p.syncPlaying = !!b.playing;
          p.syncAt = now;
        }
        pruneViewers(p);
        await st.put("party:" + pid, p);
        return j({ ok: true, party: pubParty(p, sid) });
      }
      if (op === "party/react") {
        const k = ALLOWED_REACTIONS.includes(b.kind) ? b.kind : "amen";
        p.reactions = Object.assign({ amen: 0, fire: 0, praise: 0, love: 0 }, p.reactions || {});
        p.reactions[k] = (p.reactions[k] | 0) + 1;
        p.recentReactions = (p.recentReactions || []).filter((x) => now - x.ts < 20000);
        p.recentReactions.push({ kind: k, ts: now });
        if (p.recentReactions.length > 20) p.recentReactions = p.recentReactions.slice(-20);
        p.lastActive = now;
        await st.put("party:" + pid, p);
        return j({ ok: true, reactions: p.reactions, recentReactions: p.recentReactions });
      }
      if (op === "party/settings") {
        if (!sid || !p.hostSid || sid !== p.hostSid) return j({ ok: false, error: "forbidden", message: "Only the room host can change chat settings." }, 403);
        p.reactionsOnly = !!b.reactionsOnly;
        p.lastActive = now;
        await st.put("party:" + pid, p);
        return j({ ok: true, party: pubParty(p, sid) });
      }
      if (op === "party/report") {
        const mid = str(b.msgId || "", 32);
        const repKey = sid || str(b.ip || "anon", 40);
        const list = p.prayers || [];
        const msg = list.find((m) => m && m.id === mid);
        if (!msg) return j({ ok: false, error: "not_found" }, 404);
        msg.reporters = Array.isArray(msg.reporters) ? msg.reporters : [];
        if (!msg.reporters.includes(repKey)) msg.reporters.push(repKey);
        if (msg.reporters.length >= 2) msg.hidden = true;
        p.lastActive = now;
        await st.put("party:" + pid, p);
        return j({ ok: true, hidden: !!msg.hidden, party: pubParty(p, sid) });
      }
      if (op === "party/pray") {
        const txt = str(b.text, 160).replace(/\s+/g, " ").trim();
        if (!txt) return j({ ok: false, error: "empty" }, 400);
        const isPreset = PRESET_MSGS.has(txt);
        const rxOnly = typeof p.reactionsOnly === "boolean" ? p.reactionsOnly : (p.isPublic !== false);
        if (rxOnly && !isPreset) {
          return j({ ok: false, error: "reactions_only", message: "This room is in reactions & preset mode." }, 403);
        }
        const senderKey = sid || str(b.ip || b.name || "anon", 40);
        p.lastMsgBy = p.lastMsgBy || {};
        if (p.lastMsgBy[senderKey] && now - p.lastMsgBy[senderKey] < SLOW_MODE_MS) {
          return j({ ok: false, error: "slow_mode", message: "Slow mode: please wait 5 seconds between messages." }, 429);
        }
        if (!isPreset && isPartyTextBlocked(txt)) {
          return j({ ok: false, error: "filtered", message: "Please keep prayers respectful, link-free, and scam-free." }, 400);
        }
        const name = str(b.name || "Friend", 28).replace(/\s+/g, " ").trim() || "Friend";
        p.lastMsgBy[senderKey] = now;
        if (Object.keys(p.lastMsgBy).length > 200) p.lastMsgBy = { [senderKey]: now };
        p.prayers = (p.prayers || []).slice(-39);
        p.prayers.push({ id: now.toString(36) + Math.random().toString(36).slice(2, 5), name, text: txt, ts: now, preset: isPreset, reporters: [] });
        p.lastActive = now;
        await st.put("party:" + pid, p);
        return j({ ok: true, prayers: pubParty(p, sid).prayers });
      }
    }
    /* TA-43 (?v=1218d): Live User Intel + Self-Improving Feed Engine */
    /* TA-45 (?v=1218g): in-app bug reports (last 50 kept) */
    if (op === "intel/bug") {
      const CATS = { playback: "Playback / Video", scroll: "Scrolling / Tabs", layout: "Layout / Design", content: "Content", other: "Other" };
      const cat = Object.prototype.hasOwnProperty.call(CATS, String(b.cat || "")) ? String(b.cat) : "other";
      const clean = (x, n) => String(x == null ? "" : x).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
      const now = Date.now();
      let ts = clean(b.ts, 32); if (!ts || isNaN(Date.parse(ts))) ts = new Date(now).toISOString();
      const rec = { cat, catLabel: CATS[cat], note: clean(b.note, 200), version: clean(b.version, 16), tab: clean(b.tab, 16), mode: clean(b.mode, 16), viewport: clean(b.viewport, 16), ua: clean(b.ua, 220), country: /^[A-Z]{2,4}$/.test(String(b.country || "")) ? String(b.country) : "XX", ts, rx: now };
      const list = (await st.get("intel:bugs")) || [];
      list.unshift(rec);
      while (list.length > 50) list.pop();
      await st.put("intel:bugs", list);
      return j({ ok: true, stored: list.length });
    }
    /* TA-85: self-learning loop storage (aggregate only; never bug notes) */
    if (op === "intel/learn-input") {
      const dk = new Date().toISOString().slice(0, 10);
      const today = (await st.get("intel:day:" + dk)) || { day: dk, events: {}, byCountry: {}, byPlatform: {}, byMode: {}, searches: {} };
      const vm = (await st.get("intel:vids")) || {};
      const perr = (await st.get("intel:perr")) || {};
      let telemetry7d = {};
      try { const sr = await this.fetch(new Request("https://do/intel/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })); const sj = await sr.json(); telemetry7d = (sj && sj.telemetry7d) || {}; } catch {}
      /* Owner direction (Dec 23): rank by viewer response that shows being moved. Add aggregate Amen / Pray taps (bst:<id>.k)
       * and Pray/Amen reactions (rx:<id>), mapped from internal reel ids to the YouTube ids the Intel counters use. No topic labels. */
      const moved = {}, served = {};
      try {
        const yt = {}; for (const v of await this.all()) { if (v && v.id && v.vidId) yt[v.id] = v.vidId; if (v && v.status === "approved" && !v.hidden) { if (v.vidId) served[v.vidId] = String(v.title || "").slice(0, 90); if (v.id) served[v.id] = String(v.title || "").slice(0, 90); } }
        const add = (id, k, val) => { if (!(val > 0)) return; const key = yt[id] || id; const m = moved[key] || (moved[key] = { amen: 0, pray: 0 }); m[k] += val; };
        for (const [key, c] of await st.list({ prefix: "bst:" })) { const kk = (c && c.k) || {}; const id = key.slice(4); add(id, "amen", (+kk.amen || 0) + (+kk.fire || 0) * 0 + (+c.n || 0) * (kk.amen == null ? 1 : 0)); add(id, "pray", +kk.pray || 0); }
        for (const [key, c] of await st.list({ prefix: "rx:" })) { const id = key.slice(3); add(id, "amen", +((c && c.amen) || 0)); add(id, "pray", +((c && c.pray) || 0)); }
      } catch {}
      const { sids, ...rest } = today;
      return j({ ok: true, today: Object.assign({ day: dk }, rest), vids: vm, moved, served, telemetry7d, perr });
    }
    if (op === "intel/learn-state") { return j({ ok: true, state: (await st.get("intel:learn")) || null }); }
    if (op === "intel/learn-log") { return j({ ok: true, log: (await st.get("intel:learnlog")) || [] }); }   /* TA-85: read only through the admin-locked route */
    if (op === "intel/learn-log-add") {
      if (!b.entry || typeof b.entry !== "object") return j({ ok: false }, 400);
      const log = (await st.get("intel:learnlog")) || []; log.unshift(b.entry); while (log.length > 40) log.pop();
      await st.put("intel:learnlog", log); return j({ ok: true, n: log.length });
    }
    if (op === "intel/learn-save") { if (!b.state || typeof b.state !== "object") return j({ ok: false }, 400); await st.put("intel:learn", b.state); return j({ ok: true }); }
    if (op === "intel/event" || op === "intel/boosts" || op === "intel/summary") {
      const now = Date.now(), ACTIVE_MS = 5 * 60000;
      const dayKey = (t) => new Date(t).toISOString().slice(0, 10);
      if (op === "intel/event") {
        const ev = str(b.ev, 20);
        const VALID_EVS = new Set(["visit", "play", "complete", "skip", "search", "share", "helped", "party_join", "first_play", "play_err", "js_err"]);
        if (!VALID_EVS.has(ev)) return j({ ok: false, error: "bad_event" }, 400);
        const sid = str(b.sid || ("anon-" + Math.random().toString(36).slice(2, 10)), 40);
        const country = /^[A-Z]{2,4}$/.test(String(b.country || "")) ? String(b.country) : "XX";
        const platform = ["android", "ios", "web"].includes(b.platform) ? b.platform : "web";
        const mode = ["adult", "teen", "kids"].includes(b.mode) ? b.mode : "adult";
        const dk = dayKey(now);
        // Active sessions (last 5 min)
        const act = (await st.get("intel:active")) || {};
        for (const k of Object.keys(act)) if (now - act[k].ts > ACTIVE_MS) delete act[k];
        act[sid] = { ts: now, country, platform, mode };
        const actKeys = Object.keys(act);
        if (actKeys.length > 1000) {
          actKeys.sort((a, c) => act[a].ts - act[c].ts).slice(0, actKeys.length - 1000).forEach((k) => delete act[k]);
        }
        await st.put("intel:active", act);
        // Daily rolling bucket (last 14 days)
        const d = (await st.get("intel:day:" + dk)) || { day: dk, visits: 0, sids: [], byCountry: {}, byPlatform: {}, byMode: {}, events: {}, searches: {} };
        const isNewSid = !d.sids.includes(sid);
        if (ev === "visit" || isNewSid) {
          if (isNewSid && d.sids.length < 2500) d.sids.push(sid);
          if (ev === "visit" || isNewSid) {
            d.visits = (d.visits | 0) + (ev === "visit" ? 1 : (isNewSid ? 1 : 0));
            d.byCountry[country] = (d.byCountry[country] | 0) + 1;
            d.byPlatform[platform] = (d.byPlatform[platform] | 0) + 1;
            d.byMode[mode] = (d.byMode[mode] | 0) + 1;
          }
        }
        d.events[ev] = (d.events[ev] | 0) + 1;
        if (ev === "search" && b.q) {
          const sq = str(b.q, 60).toLowerCase().trim();
          if (sq.length >= 2) {
            d.searches[sq] = (d.searches[sq] | 0) + 1;
            const sk = Object.keys(d.searches);
            if (sk.length > 100) {
              sk.sort((a, c) => d.searches[c] - d.searches[a]).slice(80).forEach((k) => delete d.searches[k]);
            }
          }
        }
        if (ev === "first_play" || ev === "play_err" || ev === "js_err") {
          const perf = d.perf || { fp: [], slow8s: 0, pe: 0, je: 0, codes: {}, msgs: {}, byCountry: {}, byPlatform: {} };
          const cRow = perf.byCountry[country] || (perf.byCountry[country] = { fp: [], slow: 0, pe: 0, je: 0 });
          const pRow = perf.byPlatform[platform] || (perf.byPlatform[platform] = { fp: [], slow: 0, pe: 0, je: 0 });
          if (ev === "first_play" && typeof b.ms === "number" && b.ms > 0) {
            const ms = Math.min(120000, Math.round(b.ms));
            if (perf.fp.length < 250) perf.fp.push(ms);
            if (cRow.fp.length < 100) cRow.fp.push(ms);
            if (pRow.fp.length < 120) pRow.fp.push(ms);
            if (ms > 8000) { perf.slow8s = (perf.slow8s | 0) + 1; cRow.slow = (cRow.slow | 0) + 1; pRow.slow = (pRow.slow | 0) + 1; }
          } else if (ev === "play_err") {
            perf.pe = (perf.pe | 0) + 1; cRow.pe = (cRow.pe | 0) + 1; pRow.pe = (pRow.pe | 0) + 1;
            const cd = str(b.code || "unknown", 24) || "unknown";
            perf.codes[cd] = (perf.codes[cd] | 0) + 1;
          } else if (ev === "js_err") {
            perf.je = (perf.je | 0) + 1; cRow.je = (cRow.je | 0) + 1; pRow.je = (pRow.je | 0) + 1;
            const em = str(b.msg || "error", 96) || "error";
            perf.msgs[em] = (perf.msgs[em] | 0) + 1;
            const mk = Object.keys(perf.msgs);
            if (mk.length > 20) mk.sort((a, c) => perf.msgs[c] - perf.msgs[a]).slice(15).forEach((k) => delete perf.msgs[k]);
          }
          d.perf = perf;
        }
        await st.put("intel:day:" + dk, d);
        // Keep 14-day index & prune older
        const days = (await st.get("intel:days")) || [];
        if (!days.includes(dk)) {
          days.push(dk);
          days.sort();
          while (days.length > 14) { const old = days.shift(); if (old) await st.delete("intel:day:" + old); }
          await st.put("intel:days", days);
        }
        /* TA-89: per-video playback failures, so the learning loop can notice broken videos sitewide.
         * Real failures: YouTube 2/100/101/150/153 (invalid, removed, embed blocked) and shared videos reported unavailable.
         * upcoming = scheduled live not started (kept separately, never treated as broken); timeout15s / abandoned / yt_5 are
         * connection or leaving signals, not proof the video is broken, so they are not counted per video. */
        if (ev === "play_err") {
          const pv = str(b.vid, 60), pc = str(b.code || "", 24);
          const broken = /^(yt_2|yt_100|yt_101|yt_150|yt_153|unavailable)$/.test(pc);
          if (pv && /^[A-Za-z0-9_:.-]{2,60}$/.test(pv) && (broken || pc === "upcoming")) {
            const pm = (await st.get("intel:perr")) || {};
            const row = pm[pv] || { errs: 0, upcoming: 0, ts: now };
            if (broken) row.errs = (row.errs | 0) + 1; else row.upcoming = (row.upcoming | 0) + 1;
            row.ts = now; pm[pv] = row;
            const pk = Object.keys(pm);
            if (pk.length > 500) pk.sort((a, c) => (pm[a].ts || 0) - (pm[c].ts || 0)).slice(0, pk.length - 450).forEach((k) => delete pm[k]);
            await st.put("intel:perr", pm);
          }
        }
        // Per-video engagement counters
        const vid = str(b.vid, 60);
        if (vid && mode === "adult" && (ev === "complete" || ev === "share")) { try { await this.top10Record(country, vid, ev === "complete" ? "c" : "s", str(b.did, 64) || sid); } catch {} }
        if (vid && (ev === "play" || ev === "complete" || ev === "skip" || ev === "share" || ev === "helped")) {
          const vm = (await st.get("intel:vids")) || {};
          const cur = vm[vid] || { views: 0, completes: 0, skips: 0, shares: 0, helped: 0, ts: now };
          if (ev === "play") cur.views++;
          else if (ev === "complete") cur.completes++;
          else if (ev === "skip") cur.skips++;
          else if (ev === "share") cur.shares++;
          else if (ev === "helped") cur.helped++;
          cur.ts = now;
          vm[vid] = cur;
          const vk = Object.keys(vm);
          if (vk.length > 650) {
            vk.sort((a, c) => (vm[a].ts || 0) - (vm[c].ts || 0)).slice(0, vk.length - 600).forEach((k) => delete vm[k]);
          }
          await st.put("intel:vids", vm);
        }
        return j({ ok: true });
      }
      if (op === "intel/boosts") {
        const vm = (await st.get("intel:vids")) || {};
        const scored = Object.entries(vm).map(([id, c]) => ({
          id,
          score: (c.completes | 0) * 2 + (c.helped | 0) * 3 + (c.shares | 0) * 2 - (c.skips | 0) * 1.5,
          skips: c.skips | 0
        }));
        const boost = scored.filter((x) => x.score >= 2).sort((a, c) => c.score - a.score).slice(0, 60).map((x) => x.id);
        const demote = scored.filter((x) => x.skips >= 2 && x.score <= -2).sort((a, c) => a.score - c.score).slice(0, 60).map((x) => x.id);
        /* TA-85: merge the cron-learned lists (learned first) and expose bounded learned weights; no notes or AI text here */
        let lw = null; try { lw = publicLearned((await st.get("intel:learn")) || null); } catch {}
        let boostOut = boost, demoteOut = demote;
        if (lw) {
          const bs = new Set();
          const ldm = new Set(lw.demote);
          boostOut = [...lw.boost, ...boost].filter((id) => { if (ldm.has(id) || bs.has(id)) return false; bs.add(id); return true; }).slice(0, 80);
          const bset = new Set(boostOut);
          const dset = new Set(); demoteOut = [...lw.demote, ...demote].filter((id) => { if (bset.has(id) || dset.has(id)) return false; dset.add(id); return true; }).slice(0, 80);
        }
        /* TA-86 items 5+10: per-clip viewer-response score (finish rate, shares, helped, minus skips), judged by response not topic.
           Shrunk toward 0 when a clip has few plays, so one lucky play cannot dominate. */
        const resp = {};
        for (const [id, c] of Object.entries(vm)) {
          const vw = c.views | 0; if (vw < 2) continue;
          const cr = Math.min(1, (c.completes | 0) / vw), sr = Math.min(1, (c.shares | 0) / vw), hr = Math.min(1, (c.helped | 0) / vw), kr = Math.min(1, (c.skips | 0) / vw);
          const raw = 2.5 * cr + 3 * sr + 3.5 * hr - 2.5 * kr;
          const val = raw * (vw / (vw + 3));
          if (Math.abs(val) >= 0.05) resp[id] = Number(val.toFixed(3));
        }
        return j({ ok: true, boost: boostOut, demote: demoteOut, resp, learned: lw ? { qualityW: lw.qualityW, seriesW: lw.seriesW, retire: Array.isArray(lw.retire) ? lw.retire : [], updatedAt: lw.updatedAt } : null, updatedAt: new Date(now).toISOString() });
      }
      if (op === "intel/summary") {
        const act = (await st.get("intel:active")) || {};
        let activeNow = 0;
        for (const k of Object.keys(act)) if (now - act[k].ts <= ACTIVE_MS) activeNow++;
        const dk = dayKey(now);
        const allDays = (await st.get("intel:days")) || [];
        const days = allDays.slice(-7);
        const today = (await st.get("intel:day:" + dk)) || { visits: 0, sids: [], byCountry: {}, byPlatform: {}, byMode: {}, events: {}, searches: {} };
        const dailyVisits = [];
        let visits7d = 0;
        const byCountry = {}, byPlatform = {}, byMode = {}, searches = {};
        const fpAll = [], telC = {}, telP = {}, playErrCodes = {}, jsErrMsgs = {};
        let slow8sCount = 0, playErrsTotal = 0, jsErrsTotal = 0;
        const addMap = (dst, src) => { for (const [k, v] of Object.entries(src || {})) dst[k] = (dst[k] | 0) + (v | 0); };
        const mergeTel = (dst, src) => {
          for (const [k, v] of Object.entries(src || {})) {
            const cur = dst[k] || (dst[k] = { fp: [], slow: 0, pe: 0, je: 0 });
            if (Array.isArray(v.fp)) for (const x of v.fp) if (cur.fp.length < 300) cur.fp.push(x);
            cur.slow += (v.slow | 0); cur.pe += (v.pe | 0); cur.je += (v.je | 0);
          }
        };
        const pct = (arr, p) => {
          if (!arr.length) return 0;
          const s = arr.slice().sort((a, c) => a - c);
          return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
        };
        const daySet7 = new Set(days.length ? days : [dk]);
        for (const d of (allDays.length ? allDays : [dk])) {
          const row = d === dk ? today : (await st.get("intel:day:" + d));
          if (!row) continue;
          dailyVisits.push({ day: d, visits: row.visits | 0, unique: (row.sids || []).length });
          if (!daySet7.has(d)) continue;
          visits7d += (row.visits | 0);
          addMap(byCountry, row.byCountry);
          addMap(byPlatform, row.byPlatform);
          addMap(byMode, row.byMode);
          addMap(searches, row.searches);
          if (row.perf) {
            if (Array.isArray(row.perf.fp)) for (const x of row.perf.fp) if (fpAll.length < 600) fpAll.push(x);
            slow8sCount += (row.perf.slow8s | 0);
            playErrsTotal += (row.perf.pe | 0);
            jsErrsTotal += (row.perf.je | 0);
            addMap(playErrCodes, row.perf.codes);
            addMap(jsErrMsgs, row.perf.msgs);
            mergeTel(telC, row.perf.byCountry);
            mergeTel(telP, row.perf.byPlatform);
          }
        }
        const finTel = (m) => {
          const out = {};
          for (const [k, v] of Object.entries(m)) {
            out[k] = { n: v.fp.length, medianMs: pct(v.fp, 0.5), slow8s: v.slow, playErrs: v.pe, jsErrs: v.je };
          }
          return out;
        };
        const telemetry7d = {
          firstPlayCount: fpAll.length,
          medianMs: pct(fpAll, 0.5),
          p90Ms: pct(fpAll, 0.9),
          slow8sCount,
          playErrsTotal,
          playErrCodes,
          jsErrsTotal,
          topJsErrors: Object.entries(jsErrMsgs).sort((a, c) => c[1] - a[1]).slice(0, 10).map(([msg, count]) => ({ msg, count })),
          byCountry: finTel(telC),
          byPlatform: finTel(telP),
        };
        const topSearches = Object.entries(searches).sort((a, c) => c[1] - a[1]).slice(0, 15).map(([q, count]) => ({ q, count }));
        const vm = (await st.get("intel:vids")) || {};
        const scored = Object.entries(vm).map(([id, c]) => ({
          id, views: c.views | 0, completes: c.completes | 0, skips: c.skips | 0, shares: c.shares | 0, helped: c.helped | 0,
          score: Number(((c.completes | 0) * 2 + (c.helped | 0) * 3 + (c.shares | 0) * 2 - (c.skips | 0) * 1.5).toFixed(1))
        }));
        const topClips = scored.filter((x) => x.score > 0).sort((a, c) => c.score - a.score).slice(0, 12);
        const highSkipClips = scored.filter((x) => x.skips >= 2 && x.score < 0).sort((a, c) => a.score - c.score).slice(0, 12);
        /* TA-86 item 3: community totals (Up votes, Amen taps, Pray / "This helped me") */
        const community = { up: 0, down: 0, amen: 0, pray: 0, helped: 0 };
        try {
          for (const [, t] of await st.list({ prefix: "vt:" })) { if (t) { community.up += t.up | 0; community.down += t.down | 0; } }
          for (const [, c] of await st.list({ prefix: "bst:" })) { if (c) community.amen += Math.max(c.t || 0, c.n || 0); }
          for (const [, c] of await st.list({ prefix: "rx:" })) { if (c) { community.amen += c.amen | 0; community.pray += c.pray | 0; } }
          for (const [, c] of await st.list({ prefix: "hlp:" })) { if (c) community.helped += c.n | 0; }
        } catch {}
        community.prayHelped = community.pray + community.helped;
        return j({
          ok: true,
          community,
          activeNow,
          visitsToday: today.visits | 0,
          uniqueToday: (today.sids || []).length,
          visits7d,
          dailyVisits,
          telemetry7d,
          byCountry,
          byPlatform,
          byMode,
          eventsToday: today.events || {},
          topSearches,
          topClips,
          highSkipClips,
          bugReportsCount: ((await st.get("intel:bugs")) || []).length,
          ...(b.admin === true ? { bugReports: ((await st.get("intel:bugs")) || []).slice(0, 20) } : {}),   /* TA-50: details (notes, UA, country) admin-only */
          ...(b.admin === true ? { learned: await (async () => { const L = (await st.get("intel:learn")) || null; if (!L) return null; const { snap, vids, ...pub } = L; return pub; })() } : {}),   /* TA-85: learned state (notes, AI text) admin-only */
          updatedAt: new Date(now).toISOString()
        });
      }
    }
    if (op === "cp/list" || op === "cp/ask" || op === "cp/report") { const r = await communityDoOp(op, b, st); if (r) return r; }   /* TA-66: Community Pulse Q&A */
    /* TA-44 (?v=1218e): Compact daily pulse data from WatchHub DO */
    if (op === "pulse/data") {
      const nowMs = Date.now(), ACTIVE_MS = 5 * 60000, EXPIRE_MS = 6 * 3600000, VIEWER_TTL = 45000;
      const act = (await st.get("intel:active")) || {};
      let activeNow = 0;
      for (const k of Object.keys(act)) if (nowMs - (act[k].ts || 0) <= ACTIVE_MS) activeNow++;
      const idx = (await st.get("party:index")) || [];
      const liveParties = [];
      const PURGE_TEST = new Set(["EFJ6XB", "ZQQA7U"]);
      for (const id of idx) {
        if (PURGE_TEST.has(String(id || "").toUpperCase())) { await st.delete("party:" + id); continue; }
        const p = await st.get("party:" + id);
        if (!p || nowMs - (p.lastActive || p.startedAt || 0) > EXPIRE_MS) continue;
        if (p.isPublic === false) continue;
        const vm = p.viewersMap || {};
        let vc = 0;
        for (const vk of Object.keys(vm)) if (nowMs - vm[vk] <= VIEWER_TTL) vc++;
        if (vc < 3) continue;
        liveParties.push({
          id: p.id, videoId: p.videoId, title: p.title, author: p.author || "",
          hostName: p.hostName || "Friend", seriesId: p.seriesId || "", isLive: !!p.isLive,
          viewers: vc, startedAt: p.startedAt
        });
      }
      liveParties.sort((a, c) => (c.viewers - a.viewers) || (c.startedAt - a.startedAt));
      const vm = (await st.get("intel:vids")) || {};
      const hlpCounts = {};
      for (const [k, t] of await st.list({ prefix: "hlp:", limit: 500 })) {
        if (t && t.n > 0) hlpCounts[k.slice(4)] = t.n | 0;
      }
      const allIds = new Set([...Object.keys(vm), ...Object.keys(hlpCounts)]);
      const rising = [];
      for (const id of allIds) {
        const c = vm[id] || {};
        const helped = Math.max(c.helped | 0, hlpCounts[id] | 0);
        const completes = c.completes | 0, shares = c.shares | 0, skips = c.skips | 0, views = c.views | 0;
        const score = Number((completes * 2 + helped * 3 + shares * 2 - skips * 1.5).toFixed(1));
        if (score > 0) rising.push({ id, score, helped, completes, shares, views });
      }
      rising.sort((a, c) => (c.score - a.score) || (c.helped - a.helped));
      return j({
        ok: true,
        activeNow,
        partiesCount: liveParties.length,
        topParty: liveParties[0] || null,
        rising: rising.slice(0, 8)
      });
    }
    if (op === "ismod") return j({ mod: !!(await st.get("mod:" + str(b.uid, 32))) });
    return j({ error: "unknown_op" }, 404);
  }
}
