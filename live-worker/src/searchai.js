/* searchai.js - TA-32 (?v=1217q): quiet AI-smart dynamic Search on free Cloudflare Workers AI.
 * - Natural-language / life-situation queries ("I feel anxious and can't sleep") and thin/typo searches ("katheryn crick")
 *   get a compact AI expansion { corrected, queries[] } (cached 24 h by normalized query, ~2.5 s timeout, never blocks Search).
 * - Expanded queries run as live Christian YouTube searches, merged + deduped, spam/AI-slop filtered, Tier 1 boosted.
 * - Nonsense queries that match nothing are flagged fallback:true so the app shows related picks + topic chips. */
import { ytShortsSearch, AI_JUNK, fuzzyEq, lev, MUSIC_QUERY_RE } from "./searchlive.js";
import { shortsFarmSpam } from "./ingest.js";
import { isAttackVideoObj, isAttackOrDramaVideo } from "./attack.js";   /* TA-55: no attack / callout / drama videos */
import { TIER1 } from "./tier1-seed.js";

const MODELS = ["@cf/meta/llama-3.1-8b-instruct-fast", "@cf/meta/llama-3.1-8b-instruct"];
const AI_TIMEOUT_MS = 2500;
const mem = new Map();   /* isolate memory cache: nq -> { t, corrected, queries } */
const STOP = new Set("i me my mine you your we our us he she it they them a an the and or but of to in on at for with from by is am are was were be been being do does did have has had can cant can't could would should will wont won't not no so if then than that this these those about into over just very really feel feels feeling felt get got make im i'm ive please want need help some any what why how when who whom which where there here".split(" "));
const CONV = /^(i|i'm|im|my|why|how|what|can|can't|cant|help|please|feeling|feel|when|where|who|is|does|do|god)\b|\b(can't|cant|cannot|feel|feeling|anxious|anxiety|scared|afraid|lonely|depressed|worried|worry|sad|stress\w*|angry|marriage|divorce|grief|lost|hurting|broken|sleep)\b/i;
const BAD = /\b(porn\w*|nude|naked|sex\w*|onlyfans|nsfw|hentai|xxx|horny)\b/i;
const SLOP_CH = /rhymes ?(and|&|n'?) ?praise ?kids|rhymesandpraisekids|echoes ?of ?his ?word/i;
const T1 = (TIER1.channels || []).map((c) => String(c.name || "").toLowerCase());
const T1IDS = new Set((TIER1.reels || []).map((r) => r.vidId));

export const normKey = (q) => String(q || "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim().slice(0, 60);
export function contentWords(q) { return normKey(q).replace(/[^\p{L}\p{N}' ]/gu, " ").split(/\s+/).map((w) => w.replace(/'s$/, "")).filter((w) => w.length > 1 && !STOP.has(w)); }
export function isNatural(q) { const n = normKey(q), wc = n.split(" ").filter(Boolean).length; return wc >= 3 || (wc >= 2 && CONV.test(n)); }
const stem = (w) => w.replace(/ies$/, "y").replace(/(ing|ed|es|s)$/, "");
function wordHit(hayWords, w) {
  const s = stem(w);
  return hayWords.some((t) => t === w || (s.length >= 3 && stem(t) === s) || (w.length >= 4 && t.startsWith(s) && s.length >= 4) || fuzzyEq(t, w));
}
/* how many of the query's content words appear in title/author (fuzzy, stemmed) */
export function relevance(v, words) {
  if (!words.length) return 0;
  const hay = (String(v.title || "") + " " + String(v.author || "") + " " + String(v.handle || "")).toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, " ").split(/\s+/).filter(Boolean);
  return words.filter((w) => wordHit(hay, w)).length;
}
const isT1 = (v) => T1IDS.has(v.vidId) || T1.includes(String(v.author || "").toLowerCase());
const ATTACK = /\b(false teacher|false prophet|false apostle|heresy|heretic\w*|cult|exposed|warning you about)\b/i;
const junk = (v) => { if (ATTACK.test(String(v.title || "")) || isAttackVideoObj(v)) return true; const hay = (v.title || "") + " " + (v.author || ""); return BAD.test(hay) || AI_JUNK.test(hay) || SLOP_CH.test(hay) || shortsFarmSpam(v.title, v.author); };
const keyOf = (v) => v.vidId + (v.clip ? ":" + v.clip.start : "");

function cacheReq(k) { return new Request("https://jr-search-ai.cache/x2?q=" + encodeURIComponent(k)); }
async function cacheGet(k) {
  const m = mem.get(k); if (m && Date.now() - m.t < 86400000) return m;
  try { const c = typeof caches !== "undefined" ? caches.default : null; const hit = c && (await c.match(cacheReq(k))); if (hit) { const j = await hit.json(); mem.set(k, j); return j; } } catch {}
  return null;
}
function cachePut(k, val, ctx) {
  mem.set(k, val); if (mem.size > 500) mem.delete(mem.keys().next().value);
  try { const c = typeof caches !== "undefined" ? caches.default : null; if (!c) return; const p = c.put(cacheReq(k), new Response(JSON.stringify(val), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } })); if (ctx && ctx.waitUntil) ctx.waitUntil(p); } catch {}
}
const clean = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);

async function askAI(env, q) {
  if (!env || !env.AI || typeof env.AI.run !== "function") return null;
  const sys = "You help a Christian video app search YouTube Shorts. Given a user's search (maybe a life situation, a question, or a misspelled preacher/ministry name), reply ONLY with compact JSON: {\"corrected\":\"...\",\"queries\":[\"q1\",\"q2\",\"q3\"]}. corrected = the fixed spelling or the core topic (short). queries = 2-3 short Christian / Bible YouTube search phrases (2-5 words, include words like Jesus, Bible, Christian, prayer, testimony when useful). No explanations.";
  for (const model of MODELS) {
    try {
      const run = env.AI.run(model, { messages: [{ role: "system", content: sys }, { role: "user", content: "Search: " + q }], max_tokens: 120, temperature: 0.2 });
      const res = await Promise.race([run, new Promise((r) => setTimeout(() => r(null), AI_TIMEOUT_MS))]);
      if (!res) return null;   /* timed out: don't try a second model */
      let txt = typeof res === "string" ? res : (res.response && typeof res.response === "object" ? JSON.stringify(res.response) : String(res.response || ""));
      const m = txt.match(/\{[\s\S]*\}/); if (!m) continue;
      const j = JSON.parse(m[0]);
      const queries = (Array.isArray(j.queries) ? j.queries : []).map(clean).filter((x) => x.length > 1).slice(0, 3);
      const corrected = clean(j.corrected);
      if (queries.length || corrected) return { corrected, queries, ai: model };
    } catch (e) { /* model unavailable -> try next */ }
  }
  return null;
}
/* Offline fallback expansion when AI is unavailable/slow: content words + Christian framing. */
function heuristic(q) {
  const cw = contentWords(q); if (!cw.length) return { corrected: "", queries: [] };
  const base = cw.join(" ");
  return { corrected: base, queries: [base + " bible", base + " jesus", "christian " + base].map(clean) };
}
export async function expandQuery(env, q, ctx) {
  const k = normKey(q); const hit = await cacheGet(k); if (hit) return Object.assign({}, hit, { cached: true });
  let x = await askAI(env, k);
  if (!x) x = Object.assign(heuristic(k), { ai: "heuristic" });
  x.t = Date.now();
  if (x.ai !== "heuristic") cachePut(k, x, ctx); else { mem.set(k, x); }   /* heuristics are cheap; retry AI next time (memory only  ) */
  return x;
}

async function liveFor(query) {
  const list = await ytShortsSearch(query).catch(() => []);
  return list.filter((c) => c && /^[\w-]{11}$/.test(c.vidId)).map((c) => ({ id: "yt_" + c.vidId, provider: "youtube", vidId: c.vidId, url: "https://www.youtube.com/shorts/" + c.vidId, title: c.title || "", author: c.creator || "", handle: "", authorUrl: "",
    thumb: "https://i.ytimg.com/vi/" + c.vidId + "/hqdefault.jpg", channel: "main", pinned: false, verse: null, rx: { amen: 0, pray: 0, bless: 0, heart: 0 }, live: true, match: true, ts: 0 }));
}
const closeTok = (a, b) => a === b || fuzzyEq(a, b) || (Math.min(a.length, b.length) >= 4 && lev(a, b) <= 2);
/* A short, non-conversational query is usually a name: keep only AI terms that stay close to what was typed (reject drift like "katheryn crick" -> "kathryn croke"). */
function termOk(t, k) {
  if (isNatural(k)) return true;
  const ow = contentWords(k), tw = contentWords(t);
  return ow.length > 0 && ow.every((w) => tw.some((x) => closeTok(w, x)));
}
function expandedTerms(x, k) {
  const out = [], seen = new Set([k]);
  [x && x.corrected].concat((x && x.queries) || []).forEach((t) => { t = clean(t); if (t && !seen.has(t) && termOk(t, k)) { seen.add(t); out.push(t); } });
  if (!isNatural(k)) [k + " christian", k + " testimony"].forEach((t) => { if (out.length < 3 && !seen.has(t)) { seen.add(t); out.push(t); } });
  return out.slice(0, 4);
}

/* Page 0: decide + expand + merge. Mutates/returns out. */
export async function smartSearch(env, ctx, nq, out) {
  if (MUSIC_QUERY_RE.test(String(nq || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim())) return out;
  const k = normKey(nq), words = contentWords(k), natural = isNatural(k);
  const results = Array.isArray(out.results) ? out.results : [];
  const ids = new Set(Array.isArray(out.directIds) ? out.directIds : []);
  const rel = (v) => relevance(v, words);
  const relevant = results.filter((v) => (ids.has(v.id) || v.match) && rel(v) > 0);
  out.relevant = relevant.length;
  const gibberish = words.length > 0 && words.every((w) => !/[aeiouy]/.test(w) || /\d/.test(w) || /(.)\1\1/.test(w));
  if (!natural && relevant.length >= 8) return out;            /* normal fast query: unchanged */
  if (!words.length) return out;
  let x = null, extra = [];
  if (!gibberish) {
    x = await expandQuery(env, k, ctx);
    const terms = expandedTerms(x, k);
    const lists = await Promise.all(terms.map((t) => liveFor(t)));
    const ew = terms.map((t) => contentWords(t));
    lists.forEach((l, i) => l.forEach((v) => { if (junk(v)) return; if (natural ? (relevance(v, ew[i]) > 0 || relevance(v, words) > 0) : relevance(v, words) >= Math.min(words.length, 2)) extra.push(v); }));
    out.smart = { natural, corrected: (x && x.corrected) || "", queries: terms, ai: x && x.ai, cached: !!(x && x.cached) };
  }
  const seen = new Set(), merged = [];
  const push = (v) => { const kk = keyOf(v); if (!v.vidId || seen.has(kk) || junk(v)) return; seen.add(kk); merged.push(v); };
  relevant.forEach(push);
  /* original order kept for relevant hits; expansion hits after, Tier 1 first among them */
  extra.filter(isT1).forEach(push); extra.forEach(push);
  const good = merged.length;
  if (!good) {   /* nothing genuinely matches -> zero-dead-end fallback with related picks */
    const picks = [], ps = new Set();
    results.concat(TIER1.reels ? TIER1.reels.map((r) => ({ id: "yt_" + r.vidId, provider: "youtube", vidId: r.vidId, title: r.title, author: r.creator, handle: r.handle, thumb: "https://i.ytimg.com/vi/" + r.vidId + "/hqdefault.jpg", verse: r.verse ? { ref: r.verse.ref, en: r.verse.en } : null })) : []).forEach((v) => { if (v.vidId && !ps.has(v.vidId) && !junk(v)) { ps.add(v.vidId); picks.push(v); } });
    picks.sort((a, b) => (isT1(b) ? 1 : 0) - (isT1(a) ? 1 : 0));
    out.results = picks.slice(0, 6); out.fallback = true; out.more = false; out.directCount = 0;
    return out;
  }
  /* keep the remaining original results (related filler) after the genuine matches */
  results.forEach((v) => { if (!gibberish || rel(v) > 0) push(v); });
  /* stable Tier 1 boost inside the genuine block only */
  let head = merged.slice(0, good); const tail = merged.slice(good);
  /* name search (typo of a preacher/ministry): if the creator's own videos are present, drop other channels' videos about them (often criticism) */
  const nameWords = contentWords((x && x.corrected) || k);
  const own = (v) => { const aw = String(v.author || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean); return nameWords.length > 0 && nameWords.every((w) => wordHit(aw, w)); };
  if (nameWords.length >= 2 && head.filter(own).length >= 2) head = head.filter(own);
  const boosted = head.map((v, i) => ({ v, i })).sort((a, b) => ((isT1(b.v) ? 1 : 0) - (isT1(a.v) ? 1 : 0)) || (a.i - b.i)).map((o) => o.v);
  out.results = boosted.concat(tail).slice(0, 80); out.more = true; out.directCount = good;
  return out;
}

/* Pages 1..8: if this query was expanded, keep pulling fresh results for the expanded terms too. */
export async function smartMore(nq, page, base) {
  if (MUSIC_QUERY_RE.test(String(nq || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim())) return base;
  const k = normKey(nq); const x = await cacheGet(k);
  if (!x) return base;
  const terms = expandedTerms(x, k); if (!terms.length) return base;
  const VAR = ["sermon", "testimony", "prayer", "worship", "bible verse", "christian", "devotional", "church"];
  const v = VAR[(page - 1) % VAR.length];
  const t = terms[(page - 1) % terms.length];
  const more = (await liveFor(t + " " + v)).filter((c) => !junk(c));
  const seen = new Set((base || []).map(keyOf));
  return (base || []).concat(more.filter((c) => { const kk = keyOf(c); if (seen.has(kk)) return false; seen.add(kk); return true; }));
}
