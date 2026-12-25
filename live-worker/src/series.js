/* series.js - Netflix-style "Series" screen backend for JesusReels.
 *
 * Public (read-only, CORS like the rest of /watch/api/):
 *   GET /watch/api/series            -> { ok, v, updatedAt, rows:[{key,title,ids}], series:[card] }   (no episode lists; small)
 *   GET /watch/api/series/<id>       -> { ok, series:{ ...card, episodes:[{v,t,d}] } }                 (ordered for viewing)
 *   ?audience=kids on either returns the kids-only catalog kept for the future kids' app (never shown in JesusReels, 13+).
 *
 * Admin (Bearer ADMIN_TOKEN, through /admin/api/watch/series/...):
 *   POST series/refresh {n}          check the newest uploads of N series (playlist RSS) and add gated episodes
 *   POST series/discover {}          look for new series on trusted channels and in YouTube search, gate and add them
 *   POST series/set {id, row?, ages?, audience?, order?, hidden?}   curate one series
 *   POST series/channels {add?:[UC..], remove?:[UC..]}               trusted channels to scan for new series
 *   GET  series/list                 everything, including hidden, kids and rejected candidates
 *
 * Sources: official, embeddable YouTube playlists only, read with public pages/RSS (no API key, no accounts), played with the
 * official YouTube embed player in the app. Every new episode passes the same faith gate as the Shorts ingest (keyword
 * reject list + Workers AI/askChain judge + oEmbed embeddable check). Every new series also passes a series-level judge
 * (Jesus-centred, Bible-accurate, clean, not sensational, not low-effort AI junk; kids-only shows are tagged audience:"kids").
 * Episodes are ordered automatically by orderEpisodes() (episode numbers, else Bible order, else the playlist owner's order).
 *
 * Storage: WatchHub Durable Object keys under "ser:" (ops series/get and series/put). Seed: series-seed.js (verified).
 * Free-plan friendly: regex parsing (no big JSON.parse), a subrequest budget per run, and a cached catalog. */
import { SERIES_SEED } from "./series-seed.js";
import { orderEpisodes, parsePlaylistHtml, parsePlaylistRss, parseChannelPlaylistsHtml, ROWS, ROW_KEYS, card, slug, thumb } from "./series-lib.js";
import { aiGate, keywordGate, SENSATIONAL_RE } from "./ingest.js";
import { askChain } from "./providers.js";

const UA = { "User-Agent": "Mozilla/5.0 JesusReels", "Accept-Language": "en-US,en;q=0.9" };
const CATALOG_TTL = 600;               /* edge cache seconds for the public catalog */
const REFRESH_PER_RUN = 8;             /* series checked per cron run (RSS = 1 subrequest each) */
const MAX_AI_PER_RUN = 10;
const MAX_NEW_SERIES_PER_RUN = 2;
const MIN_EPISODES = 3;
const MAX_EPISODES = 150;
const NEW_DAYS = 7;
const SEARCH_QUERIES = ["christian drama series episode 1", "faith short drama series", "christian web series season 1", "animated bible series", "bible story animation series episode 1", "life of jesus animated series", "new testament animated series", "old testament animated series", "AI bible story series", "christian testimony series", "saints animated series"];
/* Other-language editions of the same films (LUMO, JESUS Film, Superbook...): English only. */
const LANG_RE = /\b(tagalog|filipino|cebuano|ilocano|spanish|espa[nñ]ol|portugu[eê]s|french|fran[cç]ais|german|italian|japanese|korean|chinese|mandarin|cantonese|hindi|tamil|telugu|malayalam|bengali|urdu|punjabi|arabic|farsi|persian|swahili|amharic|zulu|yoruba|igbo|hausa|luganda|wolof|tigrinya|tsonga|russian|ukrainian|polish|indonesian|bahasa|thai|vietnamese|burmese|khmer|haitian|creole|dutch|romanian|turkish|hebrew|greek|asl|sign language)\b/i;
const EP_SKIP_RE = /\b(trailer|teaser|promo|coming soon|announcement|announcing|behind the scenes|bloopers?|now streaming|merch|giveaway|livestream replay|reaction)\b|#shorts?\b/i;
/* Low-effort AI content signals in titles: these send a candidate to "rejected" unless the judge rates it high-quality. */
const JUNK_RE = /\b(you won'?t believe|shocking|banned|hidden truth|they don'?t want you|secret|end times? (?:is|are) here|prophecy (?:revealed|fulfilled)|mark of the beast|giants?|nephilim|aliens?|ai (?:generated|art)\b.*\b(?:4k|8k)|\d+\s*hours?\s*of)\b/i;

/* ---------- storage ---------- */
async function doCall(env, path, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do/" + path, { method: "POST", body: JSON.stringify(body || {}) }));
  try { return await r.json(); } catch { return {}; }
}
async function sget(env, keys) { const r = await doCall(env, "series/get", { keys }); return (r && r.values) || {}; }
async function sput(env, entries) { return doCall(env, "series/put", { entries }); }

/** Budget of outbound fetches per invocation (free plan: 50 subrequests, DO calls included). */
function budget(n) { return { left: n, take(k = 1) { if (this.left < k) return false; this.left -= k; return true; } }; }

/* ---------- state: seed + stored overrides/additions ---------- */
/* ser:idx = { ids:[...], blocked:{id:1}, rejected:{list:reason}, cursor, dcursor, qcursor, channels:[UC..] }
 * ser:s:<id> = full series object (only for series that changed from the seed or were discovered) */
async function loadIndex(env) {
  const v = await sget(env, ["idx"]);
  const idx = v.idx || {};
  idx.ids = Array.isArray(idx.ids) ? idx.ids : [];
  idx.blocked = idx.blocked || {}; idx.rejected = idx.rejected || {}; idx.channels = Array.isArray(idx.channels) ? idx.channels : [];
  idx.cursor = idx.cursor | 0; idx.dcursor = idx.dcursor | 0; idx.qcursor = idx.qcursor | 0;
  return idx;
}
/* TA-104 (Dec 25, 2026): York Christian Fellowship saved third-party worship songs into two of its own YouTube playlists
 * ("Sunday Worship 1/17/21", "Sunday Worship 6/6/21"). Both playlists stay, but the playlist owner is not the artist, so the
 * series is labeled as a curated worship playlist and each episode is credited to the YouTube channel that uploaded it.
 * Applied on every read (loadAll + detail), so cron refreshes that rewrite the stored copy cannot bring the old credit back. */
const WORSHIP_PLAYLIST_LABEL = "Worship Playlist · Curated by York Christian Fellowship";
const WORSHIP_PLAYLIST_CREDITS = {
  "sunday-worship-1-17-21": { nWqyG72hEw0: ["Bethel Music", "UCbertc-gMbkkHuSmg0qwnxw"], tjEKkwBZaio: ["The Belonging Co", "UCfGsJpAZ9t4SjJTWiM_RxYw"], KwX1f2gYKZ4: ["Elevation Worship", "UCSf-NCzjwcnXErUBW_qeFvA"], "-PUYkZIDtuE": ["Jesus Culture", "UClY2pCQLyy9s678tf4dqWLQ"], XckLU0JzZiY: ["Bethel Music", "UCbertc-gMbkkHuSmg0qwnxw"] },
  "sunday-worship-6-6-21": { KBNbQwIuWgI: ["Jesus Image", "UCu-rO0kN-fbuGKTllbuEvZw"], "1ozGKlOzEVc": ["Hillsong Worship", "UC4q12NoPNySbVqwpw4iO5Vg"], "0JAe1godsMY": ["Bethel Music", "UCbertc-gMbkkHuSmg0qwnxw"], SIS0ToE3Pl8: ["Jesus Image", "UCu-rO0kN-fbuGKTllbuEvZw"], e13_fqkVQDU: ["Housefires", "UCF80293azxnDAdbOa7fFKfw"], ivUb1K0B0zE: ["Jesus Image", "UCu-rO0kN-fbuGKTllbuEvZw"] }
};
function relabelWorshipPlaylist(s) {
  const credits = s && WORSHIP_PLAYLIST_CREDITS[s.id];
  if (!credits) return s;
  const out = Object.assign({}, s, { channel: WORSHIP_PLAYLIST_LABEL, curator: "York Christian Fellowship", channelId: "" });
  if (Array.isArray(s.episodes)) out.episodes = s.episodes.map((e) => {
    const c = e && credits[e.v];
    /* an episode added later by the cron refresh has no known artist yet: credit the playlist, never York */
    return Object.assign({}, e, { ch: c ? c[0] : "Worship Playlist", chId: c ? c[1] : "" });
  });
  return out;
}
function relabelCatalogCards(body) {
  if (!body || !Array.isArray(body.series)) return body;
  return Object.assign({}, body, { series: body.series.map((c) => (c && WORSHIP_PLAYLIST_CREDITS[c.id] ? Object.assign({}, c, { channel: WORSHIP_PLAYLIST_LABEL, curator: "York Christian Fellowship", channelId: undefined }) : c)) });
}
const seedById = () => { const m = {}; for (const s of SERIES_SEED.series) m[s.id] = s; return m; };
async function loadAll(env, idx) {
  const base = seedById();
  const ids = idx.ids;
  const stored = {};
  for (let i = 0; i < ids.length; i += 60) Object.assign(stored, await sget(env, ids.slice(i, i + 60).map((id) => "s:" + id)));
  const all = Object.assign({}, base);
  for (const [k, v] of Object.entries(stored)) {
    if (!v || !v.id) continue;
    const sd = base[k.slice(2)];
    /* Dec 17g: a re-merged seed record (newer addedAt, e.g. York clip series) wins over an older stored copy; admin hide stays */
    all[k.slice(2)] = sd && (sd.addedAt || 0) > (v.addedAt || 0) ? Object.assign({}, v, sd, v.hidden ? { hidden: true } : {}) : v;
  }
  for (const id of Object.keys(WORSHIP_PLAYLIST_CREDITS)) if (all[id]) all[id] = relabelWorshipPlaylist(all[id]);
  return all;
}
async function saveSeries(env, idx, list) {
  const entries = {};
  for (const s of list) { entries["s:" + s.id] = s; if (!idx.ids.includes(s.id)) idx.ids.push(s.id); }
  entries.idx = idx; entries.catalog = null;   /* drop the cached catalogs; next GET rebuilds */
  entries["catalog:kids"] = null;
  await sput(env, entries);
}

/* TA-41 (?v=1218b): Save a freshly auto-sliced full-length ministry upload or finished live church replay as a clip-series */
export async function addAutoSlicedSeries(env, seriesObj) {
  if (!seriesObj || !seriesObj.id || !Array.isArray(seriesObj.episodes) || !seriesObj.episodes.length) return { ok: false, error: "bad_series" };
  const idx = await loadIndex(env);
  if (idx.blocked && idx.blocked[seriesObj.id]) return { ok: false, error: "blocked" };
  await saveSeries(env, idx, [seriesObj]);
  return { ok: true, id: seriesObj.id, count: seriesObj.episodes.length };
}

/* TA-44 (?v=1218e): Return newest auto-sliced Series / replays for /watch/api/pulse (Adult/Teen safe) */
export async function latestAutoSlicedSeries(env, limit = 6) {
  const idx = await loadIndex(env);
  const all = await loadAll(env, idx);
  const out = [];
  for (const s of Object.values(all)) {
    if (!s || s.hidden || (idx.blocked && idx.blocked[s.id]) || s.audience === "kids") continue;
    if (!s.autoSliced && s.source !== "clip-series") continue;
    out.push({
      id: s.id,
      title: s.title,
      channel: s.channel || "",
      poster: s.poster || "",
      count: s.count || (s.episodes || []).length,
      sourceKind: s.sourceKind || s.source || "series",
      sharedBy: s.sharedBy || "",
      published: s.published || "",
      addedAt: s.addedAt || Date.parse(s.published || "") || 0
    });
  }
  out.sort((a, b) => (b.addedAt - a.addedAt) || String(b.published).localeCompare(String(a.published)));
  return out.slice(0, limit);
}

/* TA-44 (?v=1218e): Promote a trusted volunteer church channel into ser:churchsubs */
export async function promoteVolunteerChurch(env, entry) {
  if (!entry || !entry.url) return { ok: false, error: "bad_entry" };
  const got = await sget(env, ["churchsubs"]);
  const list = Array.isArray(got.churchsubs) ? got.churchsubs : [];
  const key = String(entry.channelHandle || entry.url).toLowerCase().replace(/^https?:\/\/(www\.)?youtube\.com\//, "");
  if (list.some((x) => x.key === key)) return { ok: true, duplicate: true, key };
  list.unshift({
    key,
    url: entry.url,
    kind: entry.channelHandle ? "channel" : "video",
    type: "church",
    name: entry.author || entry.title || entry.channelHandle || "Church",
    note: entry.note || "",
    src: "volunteer-trusted",
    sharedBy: entry.name || "Volunteer",
    at: Date.now(),
    n: 1,
    status: "trusted-live"
  });
  await sput(env, { churchsubs: list.slice(0, 500) });
  return { ok: true, key };
}

/* Learning feed: anonymous per-series episode starts/completions (ls:<id>) nudge row order and hero picks.
 * Score = smoothed completion; series with few signals stay near the prior, so new series are not buried. Stable within ties (seed order kept). */
async function rankByLearning(env, body) {
  try {
    const lg = await env.WATCH.get(env.WATCH.idFromName("global")).fetch(new Request("https://do/learn/get"));
    const d = await lg.json(); const ls = (d && d.s) || {}, sb = (d && d.sb) || {};
    if (!body || !Array.isArray(body.rows)) return body;
    /* Dec 17g: Top Community Picks = Amen boosts + My List saves + episode completions (aggregate, anonymous) */
    const known = new Set((body.series || []).map((c) => c.id)), community = {}, scored = [];
    for (const id of known) { const x = sb[id] || {}, l = ls[id] || null; const a = x.a || 0, sv = x.s || 0, co = l ? l[2] || 0 : 0, st = l ? l[1] || 0 : 0;
      const score = Math.round((a * 1 + sv * 4 + co * 3 + st * 0.5) * 10) / 10; if (score > 0) { community[id] = { amen: a, saves: sv, completes: Math.round(co * 10) / 10, score }; scored.push([id, score]); } }
    scored.sort((x, y) => y[1] - x[1]);
    let ctop = scored.map((x) => x[0]).slice(0, 10);
    if (ctop.length < 6) for (const r of body.rows) for (const id of r.ids || []) if (ctop.length < 10 && !ctop.includes(id) && (r.key === "clips" || r.key === "new")) ctop.push(id);
    body = Object.assign({}, body, { community, top: ctop });
    if (!Object.keys(ls).length) return body;
    const sc = (id) => (ls[id] ? ls[id][0] : 1 / 3);
    const rows = body.rows.map((r) => r.key === "new" ? r : Object.assign({}, r, {   /* Just Added stays newest-first */ ids: (r.ids || []).map((id, i) => ({ id, i })).sort((a, b) => (sc(b.id) - sc(a.id)) || (a.i - b.i)).map((x) => x.id) }));
    const hero = Array.isArray(body.hero) ? body.hero.slice() : [];
    const pool = [...new Set(rows.flatMap((r) => r.ids || []))];
    const top = pool.filter((id) => ls[id]).sort((a, b) => sc(b) - sc(a)).slice(0, 3);
    const heroOut = [...top, ...hero.filter((id) => !top.includes(id))].slice(0, Math.max(5, hero.length));
    return Object.assign({}, body, { rows, hero: heroOut });
  } catch { return body; }
}

/* ---------- clip-series parts in the main Reels feed (self-cleaning) ----------
 * Every clip-series part has a stable learning id "clip:<videoId>:<start>-<end>" (episode.cid). The app sends the same anonymous
 * signals for it as for any Reel (view, complete, fast skip < 2 s, replay, share, like), from the Series player and the main feed.
 * Promotion rules (aggregate, decayed 14-day half-life, no user ids):
 *   - sunk:      >= 5 views and fast-skip rate >= 45 % (or quality < 0.30)  -> never promoted (still playable inside its series)
 *   - promoted:  each series' best_clip (AI pick) while it is not sunk, plus any part with >= 5 views and quality >= 0.55
 *   - order:     learned quality once a part has >= 5 views, else a prior from the AI hook/impact score; max 2 parts per series. */
export const SEED_V = String(SERIES_SEED.builtAt || "") + "|" + String(SERIES_SEED.clipsAt || "");
export const CLIP_RULES = { minViews: 5, sinkSkip: 0.45, sinkQ: 0.30, promoteQ: 0.55, perSeries: 4, max: 80, newDays: 14, newQ: 7.5 };
export function clipId(e) { return e.cid || ("clip:" + e.v + ":" + e.start + "-" + e.end); }
export function rankClips(all, lq, sb, tr) {
  sb = sb || {}; tr = tr || {}; const nowT = Date.now();
  const R = CLIP_RULES, out = [];
  for (const s of all) {
    if (!s || s.source !== "clip-series" || s.hidden || s.audience === "kids" || s.theme) continue;
    const eps = (s.episodes || []).filter((e) => typeof e.start === "number" && typeof e.end === "number" && e.end > e.start);
    const bestN = eps.findIndex((e) => e.best);
    eps.forEach((e, i) => {
      const id = clipId(e), x = lq[id] || null, n = x ? +x[1] || 0 : 0, q = x ? +x[0] || 0 : 0, sk = x ? +x[2] || 0 : 0;
      const sunk = n >= R.minViews && (sk >= R.sinkSkip || q < R.sinkQ);
      const best = i === (bestN >= 0 ? bestN : 0);
      const learned = n >= R.minViews && q >= R.promoteQ;
      /* Dec 17g: brand-new / featured church clip series also surface their strong parts in Reels (AI quality >= 7.5) */
      const fresh = (s.featured || nowT - (s.addedAt || 0) < R.newDays * 86400000) && typeof e.q === "number" && e.q >= R.newQ && n < R.minViews;
      if (sunk || !(best || learned || fresh)) return;
      const prior = 0.45 + (typeof e.q === "number" ? (e.q - 7) * 0.03 : 0) + (best ? 0.05 : 0);
      const cs = sb[s.id] || null, tc = tr[id] || null, ts = tc ? tc[0] + 2 * tc[1] + tc[2] : 0;
      const comm = (cs ? Math.min(0.2, 0.01 * (cs.a || 0) + 0.04 * (cs.s || 0)) : 0) + Math.min(0.25, 0.03 * ts);   /* community Amen + My List lift, + TA-20 rolling 24h boosts */
      const score = (n >= R.minViews ? q + (best ? 0.03 : 0) : prior) + comm + (nowT - (s.addedAt || 0) < R.newDays * 86400000 ? 0.04 : 0);
      out.push({ id, v: e.v, start: e.start, end: e.end, t: e.t, verse: e.verse || "", tags: e.tags || [], sid: s.id, series: s.title, channel: s.channel, website: s.website || "", n: i + 1, m: eps.length, best, score: Math.round(score * 1000) / 1000, views: Math.round(n * 10) / 10, skip: sk, featured: !!s.featured, hot: ts > 0 });
    });
  }
  out.sort((a, b) => (b.score - a.score) || ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)));
  const per = {}, res = [];
  for (const c of out) { per[c.sid] = (per[c.sid] || 0) + 1; if (per[c.sid] <= R.perSeries) res.push(c); if (res.length >= R.max) break; }
  return res;
}
export async function promotedClips(env, audience) {
  if (audience === "kids") return { ok: true, clips: [] };
  let lq = {};
  let sb = {}, tr = {};
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  try { const lg = await stub.fetch(new Request("https://do/learn/get")); const d = await lg.json(); lq = (d && d.q) || {}; sb = (d && d.sb) || {}; } catch {}
  try { const tg = await stub.fetch(new Request("https://do/trends/get")); const d = await tg.json(); tr = (d && d.d) || {}; } catch {}
  const idx = await loadIndex(env); const all = await loadAll(env, idx);
  return { ok: true, rules: CLIP_RULES, clips: rankClips(Object.values(all).filter((s) => !idx.blocked[s.id]), lq, sb, tr) };
}

/* ---------- TA-20: Daily (24h) / Weekly (7d) Trends ----------
 * GET /watch/api/trends -> { ok, updatedAt, daily:[item], weekly:[item] }   item = { k:"clip"|"series"|"reel", id, t, by, v, thumb, score, why, ... }
 * score = rollingAmens + 2*saves + completions + aiQualityBoost (clip: AI hook/impact q, featured, best pick; series: featured/new; reel: learned quality).
 * Community items (score from real engagement) rank first; AI picks (high-hook clip parts from featured/new church series, newest series, newest Reels)
 * fill each list so neither is ever empty. Max 2 parts per series per list. Edge-cached 2 minutes. */
const TREND_N = 12;
export async function trendsData(env) {
  let lq = {}, raw = { d: {}, w: {}, vids: {}, fresh: [], q: {} };
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  try { const lg = await stub.fetch(new Request("https://do/learn/get")); const d = await lg.json(); lq = (d && d.q) || {}; } catch {}
  try { const tg = await stub.fetch(new Request("https://do/trends/get")); const d = await tg.json(); if (d && d.ok) raw = d; } catch {}
  const idx = await loadIndex(env); const all = await loadAll(env, idx), nowT = Date.now();
  const okS = (s) => s && !s.hidden && !idx.blocked[s.id] && s.audience !== "kids" && (s.episodes || []).length >= MIN_EPISODES;
  const parts = {}, sers = {};
  for (const s of Object.values(all)) {
    if (!okS(s)) continue;
    const fresh = nowT - (s.addedAt || 0) < NEW_DAYS * 86400000;
    sers["s:" + s.id] = { k: "series", id: s.id, t: s.title, by: s.channel || "", thumb: s.poster || thumb((s.episodes[0] || {}).v), m: s.episodes.length, clip: s.source === "clip-series", addedAt: s.addedAt || 0, ai: (s.featured ? 0.6 : 0) + (fresh ? 0.4 : 0) + (s.source === "clip-series" ? 0.2 : 0) };
    if (s.source !== "clip-series" || s.theme) continue;
    const eps = s.episodes.filter((e) => typeof e.start === "number" && typeof e.end === "number" && e.end > e.start);
    eps.forEach((e, i) => {
      const id = clipId(e), x = lq[id] || null, n = x ? +x[1] || 0 : 0;
      if (n >= CLIP_RULES.minViews && ((+x[2] || 0) >= CLIP_RULES.sinkSkip || (+x[0] || 0) < CLIP_RULES.sinkQ)) return;   /* sunk parts never trend */
      const q = typeof e.q === "number" ? e.q : 7;
      parts[id] = { k: "clip", id, t: String(e.t || "").replace(/^part\s*\d+\s*[:.\-–]\s*/i, ""), by: s.channel || "", v: e.v, thumb: thumb(e.v), start: e.start, end: e.end, sid: s.id, series: s.title, n: i + 1, m: eps.length, verse: e.verse || "", featured: !!s.featured, addedAt: s.addedAt || 0, q,
        ai: Math.max(0, q - 7) * 0.5 + (s.featured ? 0.3 : 0) + (e.best ? 0.2 : 0) + (n >= CLIP_RULES.minViews ? ((+x[0] || 0) - 0.5) : 0) };
    });
  }
  const reels = {}; const rq = raw.q || {};
  for (const v of Object.values(raw.vids || {}).concat(raw.fresh || [])) if (v && v.id && !reels[v.id]) reels[v.id] = { k: "reel", id: v.id, t: v.title || "", by: v.author || v.handle || "", v: v.provider === "youtube" ? v.vidId : "", provider: v.provider, vidId: v.vidId, thumb: v.thumb || (v.provider === "youtube" && v.vidId ? thumb(v.vidId) : ""), ts: v.ts || 0, ai: rq[v.id] || 0 };
  const meta = (id) => (id.startsWith("clip:") ? parts[id] : id.startsWith("s:") ? sers[id] : reels[id]) || null;
  const pub = (x, score, why) => { const o = Object.assign({}, x, { score: Math.round(score * 100) / 100, why }); delete o.ai; delete o.addedAt; delete o.ts; delete o.clip; return o; };
  const build = (sums, fallback) => {
    const out = [], have = new Set(), per = {};
    const push = (x, score, why) => { if (!x || have.has(x.k + ":" + x.id) || out.length >= TREND_N) return; const sk = x.sid || (x.k === "series" ? x.id : ""); if (sk && x.k === "clip") { if ((per[sk] || 0) >= 2) return; per[sk] = (per[sk] || 0) + 1; } have.add(x.k + ":" + x.id); out.push(pub(x, score, why)); };
    Object.entries(sums || {}).map(([id, c]) => { const x = meta(id); const comm = (+c[0] || 0) + 2 * (+c[1] || 0) + (+c[2] || 0); return x && comm > 0 ? [x, comm + x.ai] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]).forEach(([x, sc]) => push(x, sc, "community"));
    fallback().forEach((x) => push(x, x.ai, "ai"));
    return out;
  };
  const P = Object.values(parts), S = Object.values(sers), R = Object.values(reels);
  const daily = build(raw.d, () => {   /* AI picks for today: newest church clip series first (strong parts), newest series, newest Reels mixed in */
    const ps = P.filter((x) => x.q >= 8 || x.featured).sort((a, b) => (b.addedAt - a.addedAt) || (b.ai - a.ai));
    const firsts = [], seconds = [], seen = {}; for (const x of ps) { seen[x.sid] = (seen[x.sid] || 0) + 1; (seen[x.sid] === 1 ? firsts : seconds).push(x); }
    const rs = R.slice().sort((a, b) => b.ts - a.ts).slice(0, 4), out = [];
    firsts.concat(seconds).forEach((x, i) => { out.push(x); if (i % 3 === 2 && rs.length) out.push(rs.shift()); });
    return out.concat(S.filter((x) => x.clip).sort((a, b) => b.addedAt - a.addedAt), rs);
  });
  const dTop = new Set(daily.slice(0, 6).map((x) => x.k + ":" + x.id));   /* keep This Week visibly different from Today */
  const weekly = build(raw.w, () => {   /* AI picks for the week: highest-hook parts across all church clip series, then featured series, then Reels */
    const ps = P.slice().sort((a, b) => (dTop.has("clip:" + a.id) - dTop.has("clip:" + b.id)) || (b.ai - a.ai) || (b.addedAt - a.addedAt));
    const ss = S.filter((x) => x.clip).sort((a, b) => (b.ai - a.ai) || (b.addedAt - a.addedAt)).slice(0, 3);
    const out = ps.slice(0, 4).concat(ss.slice(0, 1), ps.slice(4, 8), ss.slice(1), ps.slice(8));
    return out.concat(R.slice().sort((a, b) => b.ai - a.ai));
  });
  return { ok: true, updatedAt: nowT, daily, weekly };
}
export async function handleTrendsApi(env, url, h, ctx) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const ck = new Request(url.origin + "/__trends_cache/v1");
  if (cache) { const hit = await cache.match(ck); if (hit) { const r = new Response(hit.body, hit); for (const [k, v] of Object.entries(h || {})) r.headers.set(k, v); return r; } }
  let body; try { body = await trendsData(env); } catch (e) { body = { ok: false, daily: [], weekly: [], error: "trends" }; }
  const res = new Response(JSON.stringify(body), { status: 200, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "public, max-age=" + (body.ok ? 120 : 30) }, h || {}) });
  if (cache && body.ok) { const put = cache.put(ck, res.clone()); if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put; }
  return res;
}

/* ---------- catalog ---------- */
function buildCatalog(all, idx, audience) {
  const now = Date.now();
  const list = Object.values(all).filter((s) => !s.hidden && !idx.blocked[s.id] && (s.episodes || []).length >= MIN_EPISODES && (audience === "kids" ? s.audience === "kids" : s.audience !== "kids"));
  const cards = list.map(card);
  const rows = [];
  const fresh = list.filter((s) => ((s.source !== "seed" && now - (s.addedAt || 0) < NEW_DAYS * 86400000) || now - (s.newEpAt || 0) < NEW_DAYS * 86400000))
    .sort((a, b) => Math.max(b.addedAt || 0, b.newEpAt || 0) - Math.max(a.addedAt || 0, a.newEpAt || 0)).slice(0, 20);
  if (fresh.length) rows.push({ key: "new", title: "Just Added", ids: fresh.map((s) => s.id) });
  /* clip-series row, right after Continue Watching / New This Week; featured (York Christian Fellowship) first */
  const clips = list.filter((s) => s.source === "clip-series").sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  if (clips.length) rows.push({ key: "clips", title: "Sermon Clips & Short Series", ids: clips.map((s) => s.id) });
  for (const r of ROWS) if (ROW_KEYS.includes(r.key)) { const ids = list.filter((s) => s.row === r.key).map((s) => s.id); if (ids.length) rows.push({ key: r.key, title: r.title, ids }); }
  /* hero: a few strong, all-ages-friendly picks, rotated daily */
  const heroPool = list.filter((s) => s.hero || ["dramas", "jesus", "stories", "animated"].includes(s.row)).map((s) => s.id);
  const day = Math.floor(now / 86400000);
  const hero = heroPool.length ? [0, 1, 2, 3, 4].map((i) => heroPool[(day * 3 + i * 7) % heroPool.length]).filter((x, i, a) => a.indexOf(x) === i) : [];
  return { ok: true, v: 1, updatedAt: now, hero, rows, series: cards };
}

/** Router for /watch/api/series and /watch/api/series/<id>. Returns a Response. */
export async function handleSeriesApi(req, env, url, op, h, json, ctx) {
  if (req.method !== "GET") return json({ error: "method" }, 405, h);
  const audience = url.searchParams.get("audience") === "kids" ? "kids" : "general";
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const ck = new Request(url.origin + "/__series_cache/" + op + "?a=" + audience + "&b=1225b");   /* TA-28: detail now carries donate; 1225b: TA-104 worship playlist relabel */   /* TA-28: detail now carries donate */
  if (cache) { const hit = await cache.match(ck); if (hit) { let r = new Response(hit.body, hit); if (op === "series" || WORSHIP_PLAYLIST_CREDITS[op.slice("series/".length)]) { const b = await r.json().catch(() => null); if (b) r = new Response(JSON.stringify(op === "series" ? relabelCatalogCards(b) : (b.series ? Object.assign({}, b, { series: relabelWorshipPlaylist(b.series) }) : b)), { status: r.status, headers: r.headers }); } for (const [k, v] of Object.entries(h || {})) r.headers.set(k, v); return r; } }
  let body, status = 200;
  if (op === "series") {
    const key = audience === "kids" ? "catalog:kids" : "catalog";
    const got = await sget(env, [key]);
    body = got[key];
    if (body && audience !== "kids" && Array.isArray(body.rows) && !body.rows.some((r) => r.key === "clips") && SERIES_SEED.series.some((x) => x.source === "clip-series")) body = null;
    if (body && body.seedV !== SEED_V + "|m5") body = null;   /* |m5: TA-28 Blessings on the Battlefield (RROC) */   /* |m4: TA-30 Passion For Prison merge */   /* |m3: TA-21 Cityview Church merge (|m2: seed-over-stored merge, Dec 17g) */   /* re-clipped seed (clip-series v4): rebuild the cached catalog once */
    if (!body) { const idx = await loadIndex(env); body = Object.assign(buildCatalog(await loadAll(env, idx), idx, audience), { seedV: SEED_V + "|m5" }); await sput(env, { [key]: body }); }
    body = relabelCatalogCards(body);   /* TA-104: also fixes a catalog cached in the Durable Object before the relabel */
    body = await rankByLearning(env, body);   /* learning feed: series completion + resume signals order rows and the hero (not cached, cheap read) */
    if (body && Array.isArray(body.rows)) {   /* keep the featured clip series (York Christian Fellowship) first in its row */
      const feat = new Set(SERIES_SEED.series.filter((x) => x.featured).map((x) => x.id));
      body = Object.assign({}, body, { rows: body.rows.map((r) => r.key === "clips" ? Object.assign({}, r, { ids: (r.ids || []).filter((id) => feat.has(id)).concat((r.ids || []).filter((id) => !feat.has(id))) }) : r) });
    }
  } else if (op === "series/clips") {
    body = await promotedClips(env, audience);
  } else {
    const id = op.slice("series/".length);
    if (!/^[a-z0-9-]{2,48}$/.test(id)) return json({ ok: false, error: "bad_id" }, 400, h);
    const idx = await loadIndex(env);
    const stored = (await sget(env, ["s:" + id]))["s:" + id];
    let s = stored || seedById()[id];
    if (!s || s.hidden || idx.blocked[id] || (audience === "kids") !== (s.audience === "kids")) { body = { ok: false, error: "not_found" }; status = 404; }
    else { s = relabelWorshipPlaylist(s); const dn = s.donate || (seedById()[id] || {}).donate;   /* TA-28: official external charity link (seed field, kept even when a stored copy lacks it) */
      body = { ok: true, series: Object.assign(card(s), { episodes: s.episodes }, dn && /^https:\/\//.test(String(dn.url || "")) ? { donate: { url: String(dn.url).slice(0, 200), org: String(dn.org || "").slice(0, 80), ein: String(dn.ein || "").slice(0, 20), note: String(dn.note || "").slice(0, 240) } } : {}) }; }
  }
  const res = new Response(JSON.stringify(body), { status, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "public, max-age=" + (status === 200 ? CATALOG_TTL : 60) }, h || {}) });
  if (cache && status === 200) { const put = cache.put(ck, res.clone()); if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put; }
  return res;
}

/* ---------- gates ---------- */
async function embeddable(v, B) {
  if (!B.take()) return null;
  try { const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + v), { headers: UA }); return r.status === 200; } catch { return null; }
}
/** Episode gate: same rules as the Shorts ingest (keyword reject, then the AI judge), plus series-specific skips. */
async function gateEpisode(env, s, ep, B, ai) {
  const t = s.vertical ? ep.t.replace(/#shorts?\b/gi, "") : ep.t;   /* vertical micro-dramas are Shorts by design */
  if (EP_SKIP_RE.test(t) || SENSATIONAL_RE.test(t) || JUNK_RE.test(t)) return { pass: false, reason: "skip_keyword" };
  if (!s.vertical && ep.d && ep.d < 45) return { pass: false, reason: "short_clip" };
  const k = keywordGate(ep.t, ep.desc || "", s.channel);
  if (k.pass === false) return { pass: false, reason: k.reason };
  /* Episodes of an already-approved series from its official channel: the AI judge is used while the per-run allowance lasts;
   * when it runs out, a clean title from the series' own channel passes on the keyword gate (the series itself was judged). */
  if (ai.left > 0 && B.take()) { ai.left--; const g = await aiGate(env, { title: ep.t, desc: ep.desc || "", creator: s.channel }); return { pass: g.pass, reason: g.reason, by: g.by }; }
  return { pass: true, reason: "series_trusted_keyword", by: "keywords" };
}
const SERIES_GATE_SYS = "You review a YouTube PLAYLIST to add as a series in JesusReels, a free Bible-based, Jesus-centred Christian video app for ages 13+ (ecumenical, Catholic-friendly). " +
  "PASS only if the series clearly points people toward Jesus and strengthens faith, is Bible-accurate (no invented doctrine, no distortion of Scripture), clean, hopeful and not sensational. " +
  "REJECT: fear-bait or conspiracy (end-times hype, giants, Nephilim, aliens, secret codes), prosperity-gospel promises, politics, attacks on other Christians, mockery, mature content, " +
  "clickbait, reuploads of other creators' work, and LOW-EFFORT AI content (AI slideshows with robotic narration, mass-produced AI clips with no story, wrong or invented Bible details). " +
  "High-quality AI-assisted animation that tells Bible stories accurately is fine. " +
  "Classify: row = one of dramas (scripted faith dramas, web series, vertical micro-dramas with redemption and faith in Jesus), jesus (life of Jesus, Gospels), animated (animated Bible series), stories (Bible stories, book-by-book), worship (worship nights, live worship), testimonies, saints (saints and heroes of the faith), teaching (Bible teaching, catechesis). " +
  "audience = kids if it is made for young children (preschool to about age 9), else general. ages = all or 13. english = true only if the series is in English. quality = 1-10 (production and accuracy). " +
  'Reply ONLY JSON: {"pass":true|false,"row":"...","audience":"general|kids","ages":"all|13","english":true|false,"quality":7,"reason":"short"}';
async function gateSeries(env, cand, B, ai) {
  const t = cand.title + " " + cand.desc;
  if (SENSATIONAL_RE.test(t) || JUNK_RE.test(cand.title)) return { pass: false, reason: "sensational_or_junk" };
  if (/[^\x00-\x7F\u2018-\u201F\u2022\u2026\u00C0-\u017F]/.test(cand.title)) return { pass: false, reason: "not_english" };
  if (ai.left <= 0 || !B.take()) return { pass: null, reason: "ai_budget" };
  ai.left--;
  const user = "Playlist: " + cand.title + "\nChannel: " + cand.owner + "\nDescription: " + String(cand.desc || "").slice(0, 400) + "\nEpisodes: " + cand.items.slice(0, 12).map((x) => x.t).join(" | ").slice(0, 900);
  const r = await askChain(env, { system: SERIES_GATE_SYS, user, maxOut: 140, validate: (x) => (x && typeof x.pass === "boolean" ? x : null) });
  if (!r.ok) return { pass: null, reason: "ai_unavailable" };
  const v = r.value;
  return { pass: !!v.pass && v.english !== false && (Number(v.quality) || 0) >= (cand.fromSearch ? 8 : 6), row: ROW_KEYS.includes(v.row) ? v.row : "teaching", audience: v.audience === "kids" ? "kids" : "general", ages: v.ages === "all" ? "all" : "13", quality: Number(v.quality) || 0, reason: String(v.reason || "").slice(0, 80), by: r.provider };
}

/* ---------- refresh: new episodes for known series (cron) ---------- */
export async function runSeriesRefresh(env, opts = {}) {
  const B = budget(opts.budget || 40); const ai = { left: MAX_AI_PER_RUN };
  if (!B.take(2)) return { ok: false };
  const idx = await loadIndex(env); const all = await loadAll(env, idx);
  const ids = Object.keys(all).filter((id) => !idx.blocked[id] && !all[id].hidden).sort();
  const n = Math.min(opts.n || REFRESH_PER_RUN, ids.length);
  const pick = []; for (let i = 0; i < n; i++) pick.push(ids[(idx.cursor + i) % ids.length]);
  idx.cursor = (idx.cursor + n) % Math.max(1, ids.length);
  const changed = []; const log = [];
  for (const id of pick) {
    const s = all[id]; if (!B.take()) break;
    let items = [];
    try { const r = await fetch("https://www.youtube.com/feeds/videos.xml?playlist_id=" + encodeURIComponent(s.list), { headers: UA }); if (r.ok) items = parsePlaylistRss(await r.text()); } catch {}
    const have = new Set((s.episodes || []).map((e) => e.v)); const skipped = new Set(s.skipped || []);
    const fresh = items.filter((x) => !have.has(x.v) && !skipped.has(x.v));
    if (!fresh.length) { log.push({ id, rss: items.length, added: 0 }); continue; }
    const added = [];
    for (const ep of fresh.slice(0, 5)) {
      const g = await gateEpisode(env, s, ep, B, ai);
      if (!g.pass) { skipped.add(ep.v); continue; }
      const em = await embeddable(ep.v, B); if (em === null) break; if (!em) { skipped.add(ep.v); continue; }
      added.push({ v: ep.v, t: ep.t.slice(0, 120), d: 0, pos: 10000 + Date.parse(ep.published || 0) / 1000 });
    }
    const next = Object.assign({}, s, { skipped: [...skipped].slice(-300) });
    if (added.length) {
      const eps = (s.episodes || []).map((e, i) => Object.assign({}, e, { pos: i })).concat(added);
      const ord = orderEpisodes(eps, s.order || "auto");
      next.episodes = ord.episodes.slice(0, MAX_EPISODES).map((e) => ({ v: e.v, t: e.t, d: e.d || 0 })); next.orderBy = ord.by; next.newEpAt = Date.now(); next.updatedAt = Date.now();
    }
    changed.push(next); log.push({ id, rss: items.length, added: added.length });
  }
  await saveSeries(env, idx, changed);
  return { ok: true, checked: pick.length, log, budgetLeft: B.left };
}

/* ---------- discover: new series from trusted channels and search (cron) ---------- */
async function fetchPlaylist(list, B) {
  if (!B.take()) return null;
  try { const r = await fetch("https://www.youtube.com/playlist?list=" + encodeURIComponent(list), { headers: UA }); if (!r.ok) return null; return parsePlaylistHtml(await r.text()); } catch { return null; }
}
function searchPlaylists(html) {
  /* results page: playlist lockups carry the channel name in metadata rows */
  const out = []; const seen = new Set();
  for (const seg of String(html || "").split('"lockupViewModel":{').slice(1)) {
    const id = seg.match(/"contentId":"(PL[\w-]{16,40})","contentType":"LOCKUP_CONTENT_TYPE_PLAYLIST"/); if (!id || seen.has(id[1])) continue; seen.add(id[1]);
    const t = seg.match(/"lockupMetadataViewModel":\{"title":\{"content":"((?:[^"\\]|\\.)*)"/);
    out.push({ list: id[1], title: t ? JSON.parse('"' + t[1] + '"') : "" });
  }
  return out;
}
/* 1225c: licensed Christian / faith movie channels (EncourageTV, Vision Video and Christian Movies were already scanned via the seed). */
const MOVIE_DISCOVERY_CHANNELS = [
  "UCKRU6yh8rHqmRuX2htuFDNg",   /* Pinnacle Peak - Christian Movies */
  "UCErBoVI1mfMCsXyELiM0QNw",   /* Bigtime - Christian Movies */
  "UC-b1LXc71wj0rMVQOWw-UfQ",   /* Deep C Digital */
  "UCasGzavP4lF5jRNSJn90VIQ",   /* The Cinematics Christmas */
  "UCAzv1XCS5lK7z0CaUO3nJkQ",   /* The Cinematics Stories */
  "UC-j7l_knN4XoNxSbwcZUDrw",   /* FFF Best Ever | Full Family Films */
];
export async function runSeriesDiscover(env, opts = {}) {
  const B = budget(opts.budget || 40); const ai = { left: MAX_AI_PER_RUN };
  if (!B.take(2)) return { ok: false };
  const idx = await loadIndex(env); const all = await loadAll(env, idx);
  const knownLists = new Set(Object.values(all).map((s) => s.list));
  /* 1225c: licensed Christian movie channels join the discovery pool, so their faith-drama / movie playlists are scanned too.
   * Same gates as every other channel: English only, embeddable, junk/sensational titles skipped, AI gate must pass (rejects attacks, mature, clickbait, low-effort AI). */
  const channels = [...new Set(SERIES_SEED.series.map((s) => s.channelId).filter(Boolean).concat(["UCmfT0wt28Nlx22DU9cVgRyQ"], MOVIE_DISCOVERY_CHANNELS, idx.channels))];
  const cands = [];
  /* 1) trusted official channels, two per run */
  for (let i = 0; i < 2 && channels.length; i++) {
    const ch = channels[(idx.dcursor + i) % channels.length]; if (!B.take()) break;
    try { const r = await fetch("https://www.youtube.com/channel/" + ch + "/playlists", { headers: UA }); if (r.ok) for (const p of parseChannelPlaylistsHtml(await r.text())) if (!knownLists.has(p.list) && !idx.rejected[p.list] && p.count >= MIN_EPISODES) cands.push({ list: p.list, title: p.title, fromSearch: false }); } catch {}
  }
  idx.dcursor = (idx.dcursor + 2) % Math.max(1, channels.length);
  /* 2) YouTube search (playlists filter) for new Bible series, one query per run, stricter judge */
  if (opts.search !== false && B.take()) {
    const q = SEARCH_QUERIES[idx.qcursor % SEARCH_QUERIES.length]; idx.qcursor++;
    try { const r = await fetch("https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&sp=EgIQAw%253D%253D", { headers: UA }); if (r.ok) for (const p of searchPlaylists(await r.text()).slice(0, 6)) if (!knownLists.has(p.list) && !idx.rejected[p.list]) cands.push({ list: p.list, title: p.title, fromSearch: true }); } catch {}
  }
  const added = []; const log = []; let tried = 0;
  for (const c of cands) {
    if (added.length >= MAX_NEW_SERIES_PER_RUN || B.left < 6) break;
    if (JUNK_RE.test(c.title) || SENSATIONAL_RE.test(c.title)) { idx.rejected[c.list] = "junk_title"; continue; }
    if (LANG_RE.test(c.title)) { idx.rejected[c.list] = "not_english"; continue; }
    if (++tried > 4) break;   /* at most 4 playlist pages per run */
    const p = await fetchPlaylist(c.list, B); if (!p) continue;
    const items = p.items.filter((x) => x.playable && !EP_SKIP_RE.test(x.t) && !(x.d && x.d < 45));
    const cand = { list: c.list, title: p.title || c.title, desc: p.desc, owner: p.owner, ownerId: p.ownerId, items, fromSearch: c.fromSearch };
    if (items.length < (c.fromSearch ? 5 : MIN_EPISODES)) { idx.rejected[c.list] = "too_few_episodes"; continue; }
    /* reuploads: a search-found playlist must be one channel's own videos */
    if (c.fromSearch && items.some((x) => x.chId && x.chId !== p.ownerId)) { idx.rejected[c.list] = "mixed_channels"; continue; }
    const g = await gateSeries(env, cand, B, ai);
    if (g.pass === null) { log.push({ list: c.list, wait: g.reason }); break; }   /* judge unavailable: stop, try again next run */
    if (!g.pass) { idx.rejected[c.list] = g.reason || "gate"; log.push({ list: c.list, rejected: g.reason }); continue; }
    /* search-found series: also judge the first episodes one by one with the Shorts gate */
    if (c.fromSearch) { let bad = 0; for (const ep of items.slice(0, 3)) { const eg = await gateEpisode(env, { channel: p.owner }, ep, B, ai); if (!eg.pass) bad++; } if (bad) { idx.rejected[c.list] = "episode_gate"; continue; } }
    const okEmbed = await embeddable(items[0].v, B); if (!okEmbed) { if (okEmbed === false) idx.rejected[c.list] = "not_embeddable"; continue; }
    const ord = orderEpisodes(items.map((x) => ({ v: x.v, t: x.t, d: x.d, pos: x.pos })), "auto");
    let id = slug(cand.title) || c.list.toLowerCase(); if (all[id]) id = (id.slice(0, 40) + "-" + c.list.slice(-6)).toLowerCase().replace(/[^a-z0-9-]/g, "");
    const s = { id, list: c.list, title: cand.title.slice(0, 80), channel: p.owner, channelId: p.ownerId, row: g.row, ages: g.ages, audience: g.audience, lang: "en", desc: String(p.desc || "").replace(/\s+/g, " ").slice(0, 400),
      poster: thumb(ord.episodes[0].v), order: "auto", orderBy: ord.by, episodes: ord.episodes.slice(0, MAX_EPISODES).map((e) => ({ v: e.v, t: e.t.slice(0, 120), d: e.d || 0 })),
      source: c.fromSearch ? "search" : "channel", gate: { pass: true, by: g.by, quality: g.quality, reason: g.reason, checkedAt: new Date().toISOString().slice(0, 10) }, addedAt: Date.now(), updatedAt: Date.now() };
    added.push(s); all[id] = s; knownLists.add(c.list); log.push({ list: c.list, added: id, row: s.row, audience: s.audience });
  }
  await saveSeries(env, idx, added);
  return { ok: true, candidates: cands.length, added: added.map((s) => s.id), log, budgetLeft: B.left };
}

/** Cron entry: refresh runs every time; discovery on alternate runs (keeps each run under the free-plan subrequest cap). */
export async function runSeriesCron(env, event) {
  const hour = new Date((event && event.scheduledTime) || Date.now()).getUTCHours();
  return hour % 12 < 6 ? runSeriesRefresh(env, {}) : runSeriesDiscover(env, {});
}

/** Admin ops under /admin/api/watch/series/... (auth already checked by the caller). */
export async function seriesAdmin(env, sub, body, method) {
  const idx = await loadIndex(env);
  if (sub === "refresh") return runSeriesRefresh(env, body || {});
  if (sub === "discover") return runSeriesDiscover(env, body || {});
  if (sub === "list") { const all = await loadAll(env, idx); return { ok: true, series: Object.values(all).map((s) => Object.assign(card(s), { audience: s.audience, hidden: !!s.hidden, blocked: !!idx.blocked[s.id], source: s.source, gate: s.gate })), rejected: idx.rejected, channels: idx.channels }; }
  if (sub === "set" && method === "POST") {
    const all = await loadAll(env, idx); const s = all[String(body.id || "")]; if (!s) return { ok: false, error: "not_found" };
    const n = Object.assign({}, s);
    if (ROW_KEYS.includes(body.row)) n.row = body.row;
    if (["all", "13"].includes(body.ages)) n.ages = body.ages;
    if (["general", "kids"].includes(body.audience)) n.audience = body.audience;
    if (typeof body.hero === "boolean") n.hero = body.hero;
    if (["auto", "episode", "bible", "part", "playlist", "reverse"].includes(body.order)) { n.order = body.order; const o = orderEpisodes(n.episodes.map((e, i) => Object.assign({}, e, { pos: i })), body.order); n.episodes = o.episodes.map((e) => ({ v: e.v, t: e.t, d: e.d || 0 })); n.orderBy = o.by; }
    if (typeof body.hidden === "boolean") { if (body.hidden) idx.blocked[n.id] = 1; else delete idx.blocked[n.id]; }
    n.updatedAt = Date.now(); await saveSeries(env, idx, [n]); return { ok: true, series: card(n) };
  }
  if (sub === "channels" && method === "POST") {
    const ok = (x) => /^UC[\w-]{22}$/.test(x);
    for (const c of (body.add || []).filter(ok)) if (!idx.channels.includes(c)) idx.channels.push(c);
    idx.channels = idx.channels.filter((c) => !(body.remove || []).includes(c)).slice(0, 100);
    await saveSeries(env, idx, []); return { ok: true, channels: idx.channels };
  }
  return { ok: false, error: "unknown_op" };
}

/* ---------- "Add my church" submissions (Dec 17) ----------
 * POST /watch/api/church-submit { url, name?, website?, hp? } -> stored under ser:churchsubs in WatchHub (max 500, newest first).
 * Deduplicated by normalized key; rate-limited per IP (in index.js). Optional quick RSS check when we have a channel id. */
const SUB_MSG = "Submitted! We'll check your church's Sunday sermons for the clip engine.";
export function parseChurchLink(raw) {
  let s = String(raw || "").trim().slice(0, 300); if (!s) return null;
  if (/^@[\w.-]{3,60}$/.test(s)) return { kind: "handle", key: "h:" + s.toLowerCase(), url: "https://www.youtube.com/" + s };
  if (/^UC[\w-]{22}$/.test(s)) return { kind: "channel", key: "c:" + s, channelId: s, url: "https://www.youtube.com/channel/" + s };
  let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const vid = (x) => (/^[\w-]{11}$/.test(x || "") ? x : null);
  if (host === "youtu.be") { const v = vid(u.pathname.slice(1).split("/")[0]); return v ? { kind: "video", key: "v:" + v, videoId: v, url: "https://www.youtube.com/watch?v=" + v } : null; }
  if (host !== "youtube.com") return null;
  const p = u.pathname.replace(/\/+$/, "");
  let m;
  if ((m = /^\/channel\/(UC[\w-]{22})/.exec(p))) return { kind: "channel", key: "c:" + m[1], channelId: m[1], url: "https://www.youtube.com/channel/" + m[1] };
  if ((m = /^\/(@[\w.-]{3,60})/.exec(p))) return { kind: "handle", key: "h:" + m[1].toLowerCase(), url: "https://www.youtube.com/" + m[1] };
  if ((m = /^\/(c|user)\/([\w.-]{2,60})/i.exec(p))) return { kind: m[1].toLowerCase(), key: m[1].toLowerCase() + ":" + m[2].toLowerCase(), url: "https://www.youtube.com/" + m[1] + "/" + m[2] };
  let v = null;
  if (p === "/watch") v = vid(u.searchParams.get("v"));
  else if ((m = /^\/(shorts|live|embed)\/([\w-]{11})$/.exec(p))) v = m[2];
  return v ? { kind: "video", key: "v:" + v, videoId: v, url: "https://www.youtube.com/watch?v=" + v } : null;
}
async function quickText(url, ms) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, headers: UA }); return { status: r.status, text: r.status === 200 ? (await r.text()).slice(0, 400000) : "" }; } catch { return null; } finally { clearTimeout(to); }
}
export async function churchSubmit(req, env) {
  let b = null; try { const buf = await req.arrayBuffer(); if (buf.byteLength <= 4096) b = JSON.parse(new TextDecoder().decode(buf)); } catch {}   /* security audit: cap actual body size */
  if (!b || typeof b !== "object") return [{ ok: false, error: "bad_json", message: "Please paste your church's YouTube link." }, 400];
  if (b.hp) return [{ ok: true, message: SUB_MSG }, 200];   /* honeypot for bots */
  const link = parseChurchLink(b.url);
  if (!link) return [{ ok: false, error: "bad_link", message: "Please paste a YouTube channel link (@handle or /channel/UC...) or a sermon video link." }, 400];
  const clean = (x, n) => String(x || "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n);
  const name = clean(b.name, 80);
  let website = clean(b.website, 200);
  if (website && !/^https?:\/\//i.test(website)) website = "https://" + website;
  if (website && !/^https?:\/\/[\w.-]+\.[a-z]{2,}/i.test(website)) website = "";
  let channelId = link.channelId || "", resolved = "", rss = "skipped";
  if (link.kind === "video") {
    const o = await quickText("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(link.url), 2500);
    if (o && (o.status === 404 || o.status === 401 || o.status === 403)) return [{ ok: false, error: "not_found", message: "We couldn't find that YouTube video. Please check the link." }, 422];
    if (o && o.text) { try { const j = JSON.parse(o.text); resolved = clean(j.author_name, 80); const m = /\/channel\/(UC[\w-]{22})/.exec(j.author_url || ""); if (m) channelId = m[1]; } catch {} }
  } else if (!channelId && link.kind === "handle") {
    const pg = await quickText(link.url, 2500);
    if (pg && pg.status === 404) return [{ ok: false, error: "not_found", message: "We couldn't find that YouTube channel. Please check the link." }, 422];
    const m = pg && pg.text ? /"(?:externalId|channelId)":"(UC[\w-]{22})"/.exec(pg.text) : null; if (m) channelId = m[1];
  }
  if (channelId) {
    const f = await quickText("https://www.youtube.com/feeds/videos.xml?channel_id=" + channelId, 2500);
    if (f && f.status === 404) return [{ ok: false, error: "not_found", message: "We couldn't find that YouTube channel. Please check the link." }, 422];
    rss = f && f.status === 200 ? "ok" : "unchecked";
    if (!resolved && f && f.text) { const m = /<title>([^<]{1,120})<\/title>/.exec(f.text); if (m) resolved = clean(m[1].replace(/&amp;/g, "&"), 80); }
  }
  const key = channelId ? "c:" + channelId : link.key;
  /* TA-30: app "Add a Channel or Preacher": optional note + type, dry-run check (validates + resolves, stores nothing) */
  const note = clean(b.note, 200), type = b.type === "preacher" ? "preacher" : "church", src = clean(b.src, 40);
  /* TA-28: optional social-media permission (channel owner/representative lets JesusReels share clips with credit) */
  const smp = b.socialMediaPermission === true, pContact = smp ? clean(b.permissionContact, 120) : "", smpAt = smp ? new Date().toISOString() : undefined;
  const msg = src.startsWith("app-") ? "Thank you! We'll check their videos and add the best Jesus-centered ones to JesusReels." : SUB_MSG;
  if (b.dry === true) return [{ ok: true, dry: true, kind: link.kind, channelId: channelId || undefined, resolved: resolved || undefined, socialMediaPermission: smp, permissionContact: pContact || undefined, message: "Looks good: this is a real YouTube " + (link.kind === "video" ? "video" : "channel") + ". Nothing was saved (test check)." }, 200];
  const got = await sget(env, ["churchsubs", "churchrl"]);
  const list = Array.isArray(got.churchsubs) ? got.churchsubs : [];
  const prev = list.find((x) => x.key === key || x.key === link.key);
  if (prev) { prev.n = (prev.n || 1) + 1; prev.lastAt = Date.now(); if (!prev.name && name) prev.name = name; if (!prev.website && website) prev.website = website; if (!prev.note && note) prev.note = note; if (smp && !prev.socialMediaPermission) { prev.socialMediaPermission = true; prev.socialMediaPermissionAt = smpAt; if (pContact) prev.permissionContact = pContact; } else if (smp && pContact && !prev.permissionContact) prev.permissionContact = pContact; await sput(env, { churchsubs: list }); return [{ ok: true, duplicate: true, message: msg }, 200]; }
  /* TA-30: persistent daily caps (the in-memory per-isolate limit alone is easy to dodge): 8 new per hashed IP + 150 total per UTC day */
  const day = new Date().toISOString().slice(0, 10), ip = req.headers.get("CF-Connecting-IP") || "local";
  let ipk = "x"; try { const hb = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(day + "|" + ip))); ipk = Array.from(hb.slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join(""); } catch {}
  const rl = got.churchrl && got.churchrl.day === day ? got.churchrl : { day, all: 0, ip: {} };
  if ((rl.ip[ipk] || 0) >= 8 || rl.all >= 150) return [{ ok: false, error: "slow_down", message: "Too many suggestions today. Please try again tomorrow." }, 429];
  rl.ip[ipk] = (rl.ip[ipk] || 0) + 1; rl.all++;
  list.unshift({ key, url: link.url, kind: link.kind, type, channelId: channelId || undefined, name: name || undefined, resolved: resolved || undefined, website: website || undefined, note: note || undefined, src: src || undefined, rss, at: Date.now(), n: 1, status: "new", socialMediaPermission: smp, socialMediaPermissionAt: smpAt, permissionContact: pContact || undefined });
  await sput(env, { churchsubs: list.slice(0, 500), churchrl: rl });
  return [{ ok: true, message: msg, resolved: resolved || undefined }, 200];
}
export async function churchSubmissions(env) {
  const got = await sget(env, ["churchsubs"]);
  const list = Array.isArray(got.churchsubs) ? got.churchsubs : [];
  return { ok: true, count: list.length, submissions: list };
}


/* Dec 17: series (incl. clip-series with their parts) by one creator, for the "More from [Creator]" sheet. */
export async function creatorSeries(env, q) {
  const norm = (x) => String(x || "").toLowerCase().replace(/^@/, "").replace(/[^\p{L}\p{N}]/gu, "");
  const names = new Set([norm(q.name), norm(q.handle)].filter((x) => x.length >= 2));
  const cid = /^UC[\w-]{22}$/.test(String(q.channelId || "")) ? String(q.channelId) : "";
  if (!names.size && !cid) return [];
  const idx = await loadIndex(env);
  const all = await loadAll(env, idx);
  const out = [];
  for (const s of Object.values(all)) {
    if (!s || s.hidden || idx.blocked[s.id] || s.audience === "kids") continue;
    const hit = (cid && s.channelId === cid) || names.has(norm(s.channel));
    if (!hit) continue;
    const c = { id: s.id, title: s.title, channel: s.channel, channelId: s.channelId || "", source: s.source || "", poster: s.poster || "", count: s.count || (s.episodes || []).length, website: s.website || "", social: s.social || null };
    if (s.source === "clip-series") c.episodes = (s.episodes || []).map((e) => ({ v: e.v, t: e.t, start: e.start, end: e.end, verse: e.verse || e.bible_verse || "" }));
    else c.v = (s.episodes && s.episodes[0] && s.episodes[0].v) || "";
    out.push(c);
  }
  return out.slice(0, 30);
}

/* Dec 17: Search also matches Series titles / channels and clip-series parts (title, verse tags), e.g. "York", "Luke 10". Returns Reel-playable items. */
export async function searchSeries(env, q) {
  const norm = (x) => String(x || "").toLowerCase().replace(/[^\p{L}\p{N}:]+/gu, " ").trim();
  const nq = norm(q); if (nq.length < 2) return [];
  const words = nq.split(" ").filter(Boolean);
  const idx = await loadIndex(env);
  const all = await loadAll(env, idx);
  const out = [];
  for (const s of Object.values(all)) {
    if (!s || s.hidden || idx.blocked[s.id] || s.audience === "kids") continue;
    const head = norm((s.title || "") + " " + (s.channel || ""));
    const headHit = words.every((w) => head.includes(w));
    const eps = s.episodes || [];
    if (s.source === "clip-series") {
      eps.forEach((e, i) => {
        const verse = String(e.verse || e.bible_verse || "");
        const hay = norm((e.t || "") + " " + verse + " " + (e.topic_tags || []).join(" "));
        if (!headHit && !words.every((w) => hay.includes(w))) return;
        out.push({ id: e.cid || ("clip:" + e.v + ":" + e.start + "-" + e.end), provider: "youtube", vidId: e.v, url: "https://www.youtube.com/watch?v=" + e.v + "&t=" + (e.start | 0) + "s",
          title: String(e.t || "").replace(/^part\s*\d+\s*[:.\-\u2013]\s*/i, ""), author: s.channel || "", handle: "", authorUrl: "", thumb: "https://i.ytimg.com/vi/" + e.v + "/hqdefault.jpg", channel: "main", pinned: false,
          clip: { start: e.start, end: e.end, sid: s.id, n: i + 1, m: eps.length, series: s.title, best: !!e.best_clip }, verse: verse ? { ref: verse } : null, match: true, seriesHit: true });
      });
    } else if (headHit || eps.some((e) => words.every((w) => norm((e.t || "") + " " + (e.verse || "")).includes(w)))) {
      const e0 = eps.find((e) => e && e.v && words.every((w) => norm(e.t || "").includes(w))) || eps[0];
      if (e0 && e0.v) out.push({ id: "sr_" + s.id, provider: "youtube", vidId: e0.v, url: "https://www.youtube.com/watch?v=" + e0.v, title: s.title + (e0.t && e0.t !== s.title ? " \u00b7 " + e0.t : ""), author: s.channel || "", handle: "", authorUrl: "",
        thumb: "https://i.ytimg.com/vi/" + e0.v + "/hqdefault.jpg", channel: "main", pinned: false, match: true, seriesHit: true, seriesId: s.id });
    }
  }
  return out.slice(0, 12);
}
