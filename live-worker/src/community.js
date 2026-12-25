
/* Security audit (Dec 25, 2026): parse a JSON body only up to 4 KB (actual bytes, not just Content-Length). */
async function readSmallJson(req) { try { const buf = await req.arrayBuffer(); if (buf.byteLength > 4096) return null; return JSON.parse(new TextDecoder().decode(buf)); } catch { return null; } }
/* community.js - TA-66 (?v=1218u): 100% in-house 3-tier Community Pulse + Adult Shared AI Discovery.
 *   GET  /watch/api/community?tier=adult|teen|kids   -> Live Discoveries (verified items only) + (adult) Shared Discovery Q&A
 *   POST /watch/api/community/ask    { tier:"adult", q, cid }  -> moderated; stores question + real Scripture + verified picks
 *   POST /watch/api/community/report { tier:"adult", id, cid } -> report count; auto-hides at 3 reports
 * Storage: WatchHub Durable Object (keys cp:*). Teen + Kids are strictly read-only: any POST with tier teen/kids is rejected.
 * Works with no external AI key (deterministic Scripture + live catalog matcher). */
import { isAttackOrDramaVideo, isAttackVideoObj } from "./attack.js";
import { PULSE_SEED } from "./community-seed.js";
import { SERIES_SEED } from "./series-seed.js";
import { DRAMAS_MOVIES } from "./dramas-movies.js";   /* TA-67 */

const TIERS = new Set(["adult", "teen", "kids"]);
export const MAX_Q = 160;
const AUTO_HIDE_REPORTS = 3;
const QA_KEEP = 120;

const j = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

async function doCall(env, path, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do" + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }));
  try { return await r.json(); } catch { return {}; }
}

/* ---------------- moderation ---------------- */
const LINK_RE = /(https?:|hxxp|ftp:|\bwww\s*\.|\b[a-z0-9-]{2,}\s*(?:\.|\[\.\]|\(\.\))\s*(?:com|net|org|io|co|ly|me|tv|app|xyz|info|biz|us|uk|ph|gg|to|link|site|online|live|shop|club|cc|ai|dev)\b|\b(?:dot)\s+(?:com|net|org)\b|t\.me|bit\.ly|tinyurl)/i;
const HANDLE_RE = /(^|[\s(,;:!?])@[a-z0-9_.]{2,}/i;
const EMAIL_RE = /[a-z0-9._%+-]+\s*(?:@|\(at\)|\[at\]|\sat\s)\s*[a-z0-9-]+\s*(?:\.|\(dot\)|\[dot\]|\sdot\s)\s*[a-z]{2,}/i;
const PHONE_RE = /(?:\+?\d[\s().-]*){7,}/;
const REPEAT_RE = /(.)\1{5,}/;
const CONTACT_RE = /\b(text|call|dm|message|msg|whatsapp|telegram|viber|snapchat|snap|kik|contact|reach)\s+(me|us)\b|\bmy (number|phone|email|insta\w*|facebook|snap\w*|whatsapp)\b|\b(add|follow) me\b|\bphone number\b/i;
const PROFANITY_RE = /\b(f+u+c+k+\w*|sh[i1]t\w*|b[i1]tch\w*|a+s+s+h+o+l+e\w*|bastard\w*|d[i1]ck\w*|cunt\w*|pussy|slut\w*|whore\w*|n[i1]gg\w*|fag\w*|porn\w*|sex\b|sexy|nude\w*|xxx)\b/i;
const SPAM_RE = /\b(free money|crypto giveaway|casino|betting|onlyfans|loan|earn \$?\d|click here|subscribe to my)\b/i;

export function moderateQuestion(raw) {
  let q = String(raw == null ? "" : raw).normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
  if (q.length < 3) return { ok: false, error: "too_short", message: "Please type a short question (3–160 characters)." };
  if (q.length > MAX_Q) return { ok: false, error: "too_long", message: "Please keep your question under 160 characters." };
  if (EMAIL_RE.test(q)) return { ok: false, error: "email", message: "Email addresses aren't allowed here." };
  if (LINK_RE.test(q)) return { ok: false, error: "link", message: "Links aren't allowed here. Please ask without a link." };
  if (HANDLE_RE.test(q)) return { ok: false, error: "handle", message: "@handles aren't allowed here." };
  if (PHONE_RE.test(q)) return { ok: false, error: "phone", message: "Phone numbers aren't allowed here." };
  if (CONTACT_RE.test(q)) return { ok: false, error: "contact", message: "Please don't share or ask for personal contact details." };
  if (PROFANITY_RE.test(q)) return { ok: false, error: "profanity", message: "Please keep questions kind and respectful." };
  if (SPAM_RE.test(q) || REPEAT_RE.test(q)) return { ok: false, error: "spam", message: "That looks like spam. Please ask a real question." };
  const letters = q.replace(/[^\p{L}]/gu, "");
  if (letters.length < 3) return { ok: false, error: "spam", message: "Please type a short question in words." };
  if (isAttackOrDramaVideo(q, "", "", "")) return { ok: false, error: "attack", message: "JesusReels keeps this space encouraging. Attack, callout, or drama questions aren't posted." };
  return { ok: true, q };
}

/* ---------------- Scripture map (World English Bible, public domain) ---------------- */
const VERSES = [
  { k: "anxiety", re: /\b(anxi\w*|anxious|worr\w*|stress\w*|panic|overwhelm\w*)\b/i, ref: "Philippians 4:6-7", text: "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.", terms: ["anxiety", "anxious", "worry", "peace", "fear"] },
  { k: "peace", re: /\b(peace|calm|rest|sleep|insomnia)\b/i, ref: "John 14:27", text: "Peace I leave with you. My peace I give to you; not as the world gives, I give to you. Don't let your heart be troubled, neither let it be fearful.", terms: ["peace", "rest", "calm", "sleep"] },
  { k: "fear", re: /\b(fear\w*|afraid|scared|courage|brave)\b/i, ref: "Isaiah 41:10", text: "Don't you be afraid, for I am with you. Don't be dismayed, for I am your God. I will strengthen you. Yes, I will help you. Yes, I will uphold you with the right hand of my righteousness.", terms: ["fear", "afraid", "courage", "strength"] },
  { k: "forgiveness", re: /\b(forgiv\w*|pardon|resent\w*|bitter\w*)\b/i, ref: "Ephesians 4:32", text: "And be kind to one another, tender hearted, forgiving each other, just as God also in Christ forgave you.", terms: ["forgive", "forgiveness", "mercy"] },
  { k: "hard", re: /\b(hard week|hard time\w*|difficult|struggl\w*|tired|weary|exhaust\w*|burn\w* out|encourag\w*|uplift\w*)\b/i, ref: "Matthew 11:28", text: "Come to me, all you who labor and are heavily burdened, and I will give you rest.", terms: ["encourage", "encouragement", "hope", "rest", "weary", "strength", "burden"] },
  { k: "hope", re: /\b(hope\w*|future|discourag\w*|lost)\b/i, ref: "Jeremiah 29:11", text: "For I know the thoughts that I think toward you, says Yahweh, thoughts of peace, and not of evil, to give you hope and a future.", terms: ["hope", "future", "purpose"] },
  { k: "strength", re: /\b(strength\w*|strong|endur\w*)\b/i, ref: "Isaiah 40:31", text: "But those who wait for Yahweh will renew their strength. They will mount up with wings like eagles. They will run, and not be weary. They will walk, and not faint.", terms: ["strength", "strong", "endure"] },
  { k: "healing", re: /\b(heal\w*|sick\w*|illness|hospital|pain|surgery)\b/i, ref: "Psalm 147:3", text: "He heals the broken in heart, and binds up their wounds.", terms: ["healing", "heal", "sick"] },
  { k: "grief", re: /\b(grief|griev\w*|loss|lost (?:my|a)|mourn\w*|died|death|funeral)\b/i, ref: "Psalm 34:18", text: "Yahweh is near to those who have a broken heart, and saves those who have a crushed spirit.", terms: ["grief", "comfort", "loss", "broken"] },
  { k: "marriage", re: /\b(marriage\w*|husband|wife|spouse|wedding)\b/i, ref: "1 Corinthians 13:4-5", text: "Love is patient and is kind. Love doesn't envy. Love doesn't brag, is not proud, doesn't behave itself inappropriately, doesn't seek its own way, is not provoked, takes no account of evil.", terms: ["marriage", "husband", "wife", "love"] },
  { k: "family", re: /\b(famil\w*|parent\w*|kids|children|mom|dad|mother|father)\b/i, ref: "Joshua 24:15", text: "But as for me and my house, we will serve Yahweh.", terms: ["family", "parent", "children", "home"] },
  { k: "morning", re: /\b(morning|sunrise|start (?:my|the) day)\b/i, ref: "Psalm 5:3", text: "Yahweh, in the morning you will hear my voice. In the morning I will lay my requests before you, and will watch expectantly.", terms: ["morning", "worship", "prayer"] },
  { k: "worship", re: /\b(worship\w*|praise|songs?|music|hymn\w*)\b/i, ref: "Psalm 100:2", text: "Serve Yahweh with gladness. Come before his presence with singing.", terms: ["worship", "praise", "song", "music"] },
  { k: "prayer", re: /\b(pray\w*|prayer\w*)\b/i, ref: "1 Thessalonians 5:16-18", text: "Always rejoice. Pray without ceasing. In everything give thanks, for this is the will of God in Christ Jesus toward you.", terms: ["prayer", "pray", "praying"] },
  { k: "depression", re: /\b(depress\w*|sad\w*|lonely|alone|loneliness)\b/i, ref: "Psalm 42:11", text: "Why are you in despair, my soul? Why are you disturbed within me? Hope in God! For I shall still praise him, the saving help of my countenance, and my God.", terms: ["depression", "lonely", "hope", "sad"] },
  { k: "faith", re: /\b(faith|trust\w*|believ\w*|doubt\w*)\b/i, ref: "Hebrews 11:1", text: "Now faith is assurance of things hoped for, proof of things not seen.", terms: ["faith", "trust", "believe"] },
  { k: "salvation", re: /\b(salv\w*|saved|gospel|eternal life|born again)\b/i, ref: "John 3:16", text: "For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.", terms: ["salvation", "saved", "gospel"] },
  { k: "guidance", re: /\b(guid\w*|direction|decision\w*|wisdom|purpose)\b/i, ref: "Proverbs 3:5-6", text: "Trust in Yahweh with all your heart, and don't lean on your own understanding. In all your ways acknowledge him, and he will make your paths straight.", terms: ["guidance", "wisdom", "trust", "purpose"] },
  { k: "joy", re: /\b(joy\w*|happy|happiness|grat\w*|thank\w*)\b/i, ref: "Psalm 118:24", text: "This is the day that Yahweh has made. We will rejoice and be glad in it!", terms: ["joy", "thankful", "grateful", "praise"] },
  { k: "christmas", re: /\b(christmas|advent|nativity|manger)\b/i, ref: "Luke 2:11", text: "For there is born to you today, in David's city, a Savior, who is Christ the Lord.", terms: ["christmas", "advent", "nativity", "birth"] },
  { k: "series", re: /\b(series|bible stor\w*|study|teaching)\b/i, ref: "Psalm 119:105", text: "Your word is a lamp to my feet, and a light for my path.", terms: ["bible", "series", "story", "teaching"] },
  { k: "testimony", re: /\b(testimon\w*|story of)\b/i, ref: "Psalm 107:2", text: "Let the redeemed by Yahweh say so, whom he has redeemed from the hand of the adversary.", terms: ["testimony", "testimonies"] },
];
const DEFAULT_VERSE = { k: "jesus", ref: "John 14:6", text: "Jesus said to him, \"I am the way, the truth, and the life. No one comes to the Father, except through me.\"", terms: ["jesus"] };

const GENERIC_VERSE = new Set(["hard", "hope", "peace", "series", "worship", "prayer", "morning"]);
export function verseFor(q) {
  const hits = VERSES.filter((v) => v.re.test(q));
  if (!hits.length) return [DEFAULT_VERSE];
  /* specific topics (marriage, anxiety, grief...) win over generic encouragement/hope/peace */
  return hits.slice().sort((a, b) => (GENERIC_VERSE.has(a.k) ? 1 : 0) - (GENERIC_VERSE.has(b.k) ? 1 : 0));
}

/* ---------------- catalog helpers ---------------- */
const thumb = (v) => "https://i.ytimg.com/vi/" + v + "/mqdefault.jpg";
const STOP = new Set("a an the and or of to for in on at is are be me my i you your we our with what which who how can could would should good best some any please need want show find give recommend suggestion suggestions video videos watch jesusreels bible verse verses scripture scriptures today short shorts".split(" "));
function words(q) { return String(q || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)); }

async function adultCatalog(env) {
  const f = await doCall(env, "/feed");
  const vids = (Array.isArray(f.videos) ? f.videos : []).filter((v) => v && v.provider === "youtube" && /^[\w-]{11}$/.test(v.vidId || "") && !isAttackVideoObj(v) && String(v.author || "").trim());
  return { vids, pop: f.popular || {} };
}

async function seriesCatalog(env) {
  try {
    const vals = (await doCall(env, "/series/get", { keys: ["idx"] })).values || {};
    const ids = (vals.idx && Array.isArray(vals.idx.ids) ? vals.idx.ids : []).slice(0, 160);
    if (!ids.length) return [];
    const got = (await doCall(env, "/series/get", { keys: ids.map((id) => "s:" + id) })).values || {};
    const stored = Object.values(got).filter((s) => s && s.id && Array.isArray(s.episodes) && s.episodes.length);
    const seenIds = new Set(stored.map((s) => s.id));
    const seeded = ((SERIES_SEED && SERIES_SEED.series) || []).filter((s) => s && s.id && Array.isArray(s.episodes) && s.episodes.length && !seenIds.has(s.id));
    return stored.concat(seeded).filter((s) => !JUNK_SERIES_RE.test(s.title || "") && !/^auto-/.test(s.id) && s.audience !== "kids" && !isAttackOrDramaVideo(s.title || "", "", s.channel || "", ""));
  } catch { return []; }
}

function ago(ts) {
  const m = Math.max(0, Math.round((Date.now() - (ts || 0)) / 60000));
  if (!ts) return "";
  if (m < 60) return m <= 1 ? "just now" : m + " min ago";
  const h = Math.round(m / 60);
  if (h < 24) return h + (h === 1 ? " hr ago" : " hrs ago");
  const d = Math.round(h / 24);
  return d + (d === 1 ? " day ago" : " days ago");
}

/* ---------------- discoveries ---------------- */
function rotate(arr, n, slot) {
  if (!arr.length) return [];
  const k = slot % arr.length;
  return arr.slice(k).concat(arr.slice(0, k)).slice(0, n);
}

async function adultDiscoveries(env) {
  discoverLive._env = env;
  const [{ vids, pop }, series] = await Promise.all([adultCatalog(env), seriesCatalog(env)]);
  const slot = Math.floor(Date.now() / (30 * 60000));
  const score = (v) => { const p = pop[v.id] || {}; return (p.views | 0) + 2 * (p.completes | 0) + 3 * ((v.rx && v.rx.amen) | 0); };
  const reels = vids.slice().sort((a, b) => (score(b) - score(a)) || ((b.ts || 0) - (a.ts || 0)));
  const top = reels.slice(0, 14);
  const fresh = vids.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 10);
  const out = [], seen = new Set();
  const push = (x) => { const key = x.kind + ":" + (x.sid || x.v); if (seen.has(key)) return; seen.add(key); out.push(x); };
  top.forEach((v, i) => {
    const amen = (v.rx && v.rx.amen) | 0;
    push({ kind: "reel", v: v.vidId, t: v.title || "", a: v.author || "", thumb: thumb(v.vidId), label: amen >= 2 ? "🙏 Amen · " + amen : (i < 4 ? "Popular right now" : "Being watched now"), ts: v.ts || 0 });
  });
  fresh.forEach((v) => push({ kind: "reel", v: v.vidId, t: v.title || "", a: v.author || "", thumb: thumb(v.vidId), label: "New discovery" + (v.ts ? " · " + ago(v.ts) : ""), ts: v.ts || 0 }));
  series.slice(0, 12).forEach((s) => {
    const e = s.episodes[0] || {};
    push({ kind: "series", sid: s.id, v: e.v || "", t: s.title || "", a: s.channel || "", thumb: s.poster || thumb(e.v || ""), label: "Series · " + s.episodes.length + " parts", ts: 0 });
  });
  rotate(PULSE_SEED.music.tracks, 6, slot).forEach((m) => push({ kind: "music", v: m.v, t: m.t, a: m.a, thumb: thumb(m.v), label: "Music · official artist", ts: 0 }));
  try {
    const lc = await discoverLive();
    (lc || []).forEach((x) => push(x));
  } catch {}
  /* interleave kinds so the pulse feels varied */
  const by = {};
  out.forEach((x) => { (by[x.kind] = by[x.kind] || []).push(x); });
  const order = ["live", "reel", "series", "reel", "music", "reel"];
  const res = [];
  let guard = 0;
  while (res.length < 30 && guard++ < 200) {
    const k = order[res.length % order.length];
    const pick = (by[k] && by[k].shift()) || (by.reel && by.reel.shift()) || Object.values(by).find((a) => a.length)?.shift();
    if (!pick) break;
    res.push(pick);
  }
  return res;
}

import { discoverLiveChurches } from "./livechurches.js";
async function discoverLive() {
  return discoverLive._env ? (async () => {
    const d = await discoverLiveChurches(discoverLive._env);
    const live = (d.featured || d.live || []).map((x) => ({ kind: "live", v: x.id, t: x.title || "Live Church Service", a: x.author || "Church", thumb: thumb(x.id), label: "🔴 Live now", ts: 0 }));
    const reps = (d.replays || []).slice(0, 4).map((x) => ({ kind: "live", v: x.id, t: x.title || "Sunday Service", a: x.author || "Church", thumb: thumb(x.id), label: "⛪ Latest Sunday service", ts: Date.parse(x.published || "") || 0, replay: true }));
    return live.concat(reps);
  })() : [];
}

function tierDiscoveries(tier) {
  const seed = PULSE_SEED[tier];
  const slot = Math.floor(Date.now() / (30 * 60000));
  const vids = rotate(seed.videos, seed.videos.length, slot * 7);
  const sers = rotate(seed.series, seed.series.length, slot * 3);
  const out = [];
  for (let i = 0; i < vids.length && out.length < 30; i++) {
    const v = vids[i];
    out.push({ kind: "reel", v: v.v, t: v.t, a: v.a, thumb: thumb(v.v), label: tier === "kids" ? "Kids pick" : "Teen pick", vr: v.vr || "" });
    if (i % 4 === 3 && sers.length) { const s = sers.shift(); out.push({ kind: "series", sid: s.sid, v: s.v, t: s.t, a: s.a, thumb: thumb(s.v), label: "Series · " + s.n + " parts", kids: tier === "kids" }); }
  }
  return out.slice(0, 30);
}

/* ---------------- picks for a question ---------------- */
const THEME_K = { anxiety: ["comfort", "peace"], peace: ["peace"], fear: ["courage"], forgiveness: ["forgiveness"], hard: ["comfort", "hope", "encouragement"], hope: ["hope"], strength: ["courage"], healing: ["healing"], grief: ["comfort"], marriage: ["marriage", "family", "love"], family: ["family"], morning: ["worship", "prayer"], worship: ["worship"], prayer: ["prayer"], depression: ["comfort", "hope"], faith: ["faith"], salvation: ["salvation"], guidance: ["wisdom"], joy: ["joy"], christmas: ["christmas"], series: [], testimony: ["testimony"] };
const JUNK_SERIES_RE = /in production|coming soon|trailer|\bteaser\b/i;
const KIDS_TITLE_RE = /\bfor kids\b|\bkids\b|superbook|minno|veggie ?tales|cocomelon|cartoon|animation for children/i;
async function picksFor(env, q) {
  const vs = verseFor(q);
  const top = vs[0];
  const qw = words(q);
  const phrase = new Set(top.terms.map((t) => t.toLowerCase()));
  const wantsMusic = /\b(songs?|music|worship|praise|hymn\w*)\b/i.test(q);
  const wantsSeries = /\b(series|episodes?|binge|stor(?:y|ies)|study)\b/i.test(q);
  const asksKids = /\b(kids?|children)\b/i.test(q);
  const [{ vids }, series] = await Promise.all([adultCatalog(env), seriesCatalog(env)]);
  const themes = new Set(vs.slice(0, 2).flatMap((v) => THEME_K[v.k] || []));
  /* title/author word matches count fully; topic terms count fully; catalog theme is a small tie-breaker only */
  const sc = (title, author) => {
    const t = (String(title || "") + " " + String(author || "")).toLowerCase();
    let s = 0;
    for (const w of qw) if (t.includes(w)) s += 2;
    for (const w of phrase) if (w.length > 2 && t.includes(w)) s += 1.5;
    return s;
  };
  const cands = [];
  const add = (s, obj, title) => { if (!asksKids && KIDS_TITLE_RE.test(String(title || ""))) return; cands.push(Object.assign({ s }, obj)); };
  vids.forEach((v) => { const base = sc(v.title, v.author); const th = themes.has(String(v.theme || "").toLowerCase()) ? 0.6 : 0; const s = base + th + (wantsMusic ? -0.5 : 0); if (base > 0 || th > 0) add(s, { kind: "reel", v: v.vidId, t: v.title || "", a: v.author || "", thumb: thumb(v.vidId) }, v.title); });
  series.forEach((s0) => { const base = (sc(s0.title, s0.channel || "") || 0.5 * sc("", (s0.desc || "") + " " + (s0.episodes || []).slice(0, 12).map((e) => e.t || "").join(" "))); const s = base + (wantsSeries && base > 0 ? 1.5 : 0.3) + (top.k === "hard" && base > 0 ? 0.4 : 0); if (base > 0) { const e = s0.episodes[0] || {}; add(s, { kind: "series", sid: s0.id, v: e.v || "", t: s0.title || "", a: s0.channel || "", thumb: s0.poster || thumb(e.v || "") }, s0.title); } });
  PULSE_SEED.music.tracks.forEach((m) => { const base = sc(m.t, m.a + " " + m.g); const s = base + (wantsMusic ? 2.5 : -1); if (wantsMusic || base > 0) add(s, { kind: "music", v: m.v, t: m.t, a: m.a, thumb: thumb(m.v) }, m.t); });
  /* TA-67 (?v=1218v): verified dramas & movies as Series picks (sid dm-<vid> opens the in-app drama Series) */
  const DRAMA_TOPIC = {
    marriage: ["Marriage on the Edge", "Betrayed & Second Chance"],
    family: ["Family Drama", "Marriage on the Edge"],
    hard: ["Family Drama", "Betrayed & Second Chance", "Marriage on the Edge"],
    forgiveness: ["Betrayed & Second Chance", "Marriage on the Edge"],
    hope: ["Betrayed & Second Chance", "Family Drama"],
    grief: ["Family Drama"],
    healing: ["Family Drama", "Betrayed & Second Chance"],
    christmas: ["Wholesome Full Movies"],
    depression: ["Family Drama", "Betrayed & Second Chance"],
    faith: ["Wholesome Full Movies", "Cinematic AI Bible Movies & Stories"],
    salvation: ["Cinematic AI Bible Movies & Stories", "Betrayed & Second Chance"],
  };
  const dramaAsk = /\b(movies?|films?|dramas?|marriage|husband|wife|spouse|family|forgiv\w*|betray\w*|second chance|money|debt|hard week|encourag\w*)\b/i.test(q);
  const topicCats = vs.slice(0, 2).flatMap((v) => DRAMA_TOPIC[v.k] || []);
  if (!wantsMusic && !asksKids) (DRAMAS_MOVIES.items || []).filter((m) => !m.shelfOnly).forEach((m) => {
    const ci = topicCats.indexOf(m.category);
    const base = sc(m.title, "") + 0.5 * sc(m.summary || "", "");
    let s = base + (ci === 0 ? 4 : ci > 0 ? 2.5 : 0) + (dramaAsk ? 0.8 : 0) + (wantsSeries ? 0.6 : 0);
    if (/\bmovies?|films?\b/i.test(q) && /Wholesome|Cinematic/.test(m.category)) s += 1.5;
    if (/\bbible\b/i.test(q) && /Cinematic/.test(m.category)) s += 1;
    if (ci < 0 && base <= 0 && !dramaAsk) return;
    if (s <= 0.8) return;
    const e = (m.slices || [])[0] || {};
    add(s, { kind: "series", sid: m.id, v: m.v, t: m.title, a: m.channel || "", thumb: "https://i.ytimg.com/vi/" + m.v + "/hqdefault.jpg", drama: true }, m.title);
  });
  cands.sort((a, b) => b.s - a.s);
  const out = [], seen = new Set();
  for (const c of cands) { const k = c.sid || c.v; if (!k || seen.has(k) || c.s <= 0) continue; seen.add(k); const { s, ...rest } = c; out.push(rest); if (out.length >= 3) break; }
  if (out.length < 2) vids.filter((v) => asksKids || !KIDS_TITLE_RE.test(v.title || "")).slice(0, 6).forEach((v) => { if (out.length < 3 && !seen.has(v.vidId)) { seen.add(v.vidId); out.push({ kind: "reel", v: v.vidId, t: v.title || "", a: v.author || "", thumb: thumb(v.vidId) }); } });
  return { verse: { ref: top.ref, text: top.text }, picks: out };
}

/* ---------------- HTTP handlers ---------------- */
export async function handleCommunity(req, env, url, op, h, json) {
  const ip = req.headers.get("CF-Connecting-IP") || "0";
  if (op === "community" && req.method === "GET") {
    const tier = TIERS.has(url.searchParams.get("tier")) ? url.searchParams.get("tier") : "adult";
    discoverLive._env = env;
    const discoveries = tier === "adult" ? await adultDiscoveries(env) : tierDiscoveries(tier);
    const cid = String(url.searchParams.get("cid") || "").slice(0, 40);
    let qa = [];
    if (tier === "adult") qa = (await doCall(env, "/cp/list", { cid })).items || [];
    return json({ ok: true, tier, readOnly: tier !== "adult", canAsk: tier === "adult", discoveries, qa, updatedAt: Date.now() }, 200, Object.assign({}, h, { "Cache-Control": "no-store" }));
  }
  if (op === "community/ask" && req.method === "POST") {
    const b = (await readSmallJson(req)) || {};
    const tier = String(b.tier || "");
    if (tier !== "adult") return json({ ok: false, error: "read_only_tier", message: "Questions are available on adult profiles only." }, 403, h);
    const m = moderateQuestion(b.q);
    if (!m.ok) return json({ ok: false, error: m.error, message: m.message }, 400, h);
    const cid = /^[a-z0-9]{8,40}$/i.test(String(b.cid || "")) ? String(b.cid) : "anon";
    const ans = await picksFor(env, m.q);
    const r = await doCall(env, "/cp/ask", { q: m.q, cid, ip, verse: ans.verse, picks: ans.picks });
    return json(r, r.ok ? 200 : (r.status || 429), h);
  }
  if (op === "community/report" && req.method === "POST") {
    const b = (await readSmallJson(req)) || {};
    if (String(b.tier || "") !== "adult") return json({ ok: false, error: "read_only_tier" }, 403, h);
    const r = await doCall(env, "/cp/report", { id: String(b.id || "").slice(0, 24), cid: String(b.cid || "").slice(0, 40), ip });
    return json(r, r.ok ? 200 : 400, h);
  }
  return null;
}

/* ---------------- WatchHub DO ops (called from watch.js) ---------------- */
export async function communityDoOp(op, b, st) {
  if (op === "cp/list") {
    if (!(await st.get("cp:purge:1218v-final"))) {   /* TA-67: clear automated ?v=1218u verification questions once */
      const TEST_Q = new Set(["hope when grieving a loss", "verses about forgiveness", "marriage encouragement", "worship songs for morning prayer", "bible verse for anxiety", "encouraging series for a hard week", "hope for a new day", "strength for tomorrow"]);
      const all = (await st.get("cp:idx")) || [];
      const keep = [];
      for (const id of all) {
        const it = await st.get("cp:q:" + id);
        if (it && TEST_Q.has(String(it.q || "").trim().toLowerCase())) { await st.delete("cp:q:" + id); await st.delete("cp:rep:" + id); }
        else keep.push(id);
      }
      await st.put("cp:idx", keep);
      await st.put("cp:purge:1218v-final", Date.now());
    }
    const idx = (await st.get("cp:idx")) || [];
    const hidden = b.cid ? new Set((await st.get("cp:hide:" + String(b.cid).slice(0, 40))) || []) : new Set();
    const items = [];
    for (const id of idx.slice().reverse()) {
      const it = await st.get("cp:q:" + id);
      if (!it || it.hidden || hidden.has(id)) continue;
      items.push({ id: it.id, q: it.q, ts: it.ts, verse: it.verse, picks: it.picks, reports: it.reports | 0 });
      if (items.length >= 30) break;
    }
    return j({ ok: true, items });
  }
  if (op === "cp/ask") {
    const now = Date.now();
    const rk = "cp:rl:" + String(b.cid || "anon").slice(0, 40);
    const rl = ((await st.get(rk)) || []).filter((t) => now - t < 10 * 60000);
    if (rl.length >= 5) return j({ ok: false, status: 429, error: "rate_limited", message: "You're asking quickly. Please wait a few minutes and try again." });
    rl.push(now); await st.put(rk, rl);
    const id = now.toString(36) + Math.random().toString(36).slice(2, 6);
    const it = { id, q: String(b.q || "").slice(0, MAX_Q), ts: now, verse: b.verse, picks: Array.isArray(b.picks) ? b.picks.slice(0, 3) : [], reports: 0, hidden: false };
    await st.put("cp:q:" + id, it);
    let idx = (await st.get("cp:idx")) || [];
    idx.push(id);
    while (idx.length > QA_KEEP) { const old = idx.shift(); await st.delete("cp:q:" + old); }
    await st.put("cp:idx", idx);
    return j({ ok: true, item: { id, q: it.q, ts: now, verse: it.verse, picks: it.picks, reports: 0 } });
  }
  if (op === "cp/report") {
    const id = String(b.id || "");
    const it = await st.get("cp:q:" + id);
    if (!it) return j({ ok: false, error: "not_found" });
    const cid = String(b.cid || "").slice(0, 40) || "anon";
    const hk = "cp:hide:" + cid;
    const hide = (await st.get(hk)) || [];
    if (!hide.includes(id)) {
      hide.push(id); await st.put(hk, hide.slice(-300));
      const rk = "cp:rep:" + id;
      const reps = (await st.get(rk)) || [];
      if (!reps.includes(cid)) reps.push(cid);
      await st.put(rk, reps.slice(-50));
      it.reports = reps.length;
      if (it.reports >= AUTO_HIDE_REPORTS) it.hidden = true;
      await st.put("cp:q:" + id, it);
    }
    return j({ ok: true, hidden: true, reports: it.reports | 0, autoHidden: !!it.hidden });
  }
  return null;
}
