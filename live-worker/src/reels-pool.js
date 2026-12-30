/* reels-pool.js - TA-136: 1,900+ tall vertical Christian Reels pool, on-the-fly quota-safe refill,
 * 7-day no-repeats (with helped/shared exception), responsive per-device personalization (2:1 proven/explore),
 * tall-first ordering, and weekly bottom-10% retirement.
 * Strictly English default, zero attack/drama, zero secular music, zero AI slop; Kids/Teen lanes never mixed. */

import { REELS_POOL_COMPACT, TRUSTED_REEL_CHANNELS, REELS_POOL_META } from "./reels-pool-seed.js";
import { isAttackVideoObj } from "./attack.js";
import { shortsFarmSpam, AI_SLOP_RE, AI_MUSIC_RE, SENSATIONAL_RE } from "./ingest.js";
import { isCuratedOut, isBlockedVid, cleanTitle } from "./curation.js";   /* Build 1231c */
import { hasYtApiKey, parseIsoDuration } from "./ytapi.js";

export const SEEN_TTL_MS = 7 * 86400000;            /* 7-day no-repeat window */
export const MAX_DEVICE_SEEN = 1500;
export const DAILY_LIVE_REFILL_QUOTA_CAP = 800;     /* out of 10,000/day YouTube quota (>92% headroom) */
export const CHANNEL_REFILL_COOLDOWN_MS = 6 * 3600000;
export const MAX_LIVE_CACHE = 2000;
export const WEEKLY_RETIRE_MS = 7 * 86400000;
export const RETIRE_MIN_VIEWS = 5;

const YT_API_BASE = "https://www.googleapis.com/youtube/v3";
const NON_LATIN_RE = /[\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
const NON_EN_WORDS_RE = /\b(dios|jesucristo|oracion|oración|alabanza|predicacion|predicación|iglesia|espiritu|espíritu|senor|señor|biblia|evangelio|milagro|bendicion|bendición|panginoon|diyos|panalangin|simbahan|pag-ibig|buhay|sa iyo|ang diyos|hesukristo|mahal kita|deus|igreja|oração|louvor|pregação|dieu|prière|église|gott|gebet|kirche|español|espanol|tagalog|cebuano|bisaya|ilocano|português|français)\b/i;

const THEME_RULES = [
  ["prayer", /\b(pray|prayer|praying|intercede|intercession|amen)\b/i],
  ["worship", /\b(worship|praise|sing|song|chorus|hymn|hallelujah|acoustic|official video|music)\b/i],
  ["testimony", /\b(testimony|testimonies|saved my life|found jesus|came to christ|atheist|addiction|miracle|healed|healing)\b/i],
  ["deliverance", /\b(deliverance|demons?|spiritual warfare|freedom|set free|chains|stronghold|anointing)\b/i],
  ["forgive", /\b(forgive|forgiveness|mercy|grace|repent|repentance|guilt|shame)\b/i],
  ["peace", /\b(peace|anxiety|anxious|worry|worried|stress|fear|afraid|calm|rest|still)\b/i],
  ["comfort", /\b(comfort|grief|grieving|broken|heartbreak|lonely|depress|pain|hurt|tears|healing)\b/i],
  ["courage", /\b(courage|bold|strong|strength|battle|fight|stand|overcome|victory|warrior)\b/i],
  ["hope", /\b(hope|future|promise|new season|breakthrough|don't give up|never give up|purpose)\b/i],
  ["love", /\b(love|loves you|cross|calvary|gospel|salvation|savior|saved|jesus loves)\b/i],
  ["family", /\b(marriage|husband|wife|family|parent|children|kids|home|father|mother)\b/i],
  ["joy", /\b(joy|happy|rejoice|blessed|grateful|gratitude|thankful)\b/i],
  ["trust", /\b(trust|faith|believe|obey|obedience|wait on god|god's timing|plan)\b/i],
  ["bible", /\b(bible|scripture|psalm|proverbs|matthew|mark|luke|john|romans|genesis|verse)\b/i],
];

const THEME_VERSE = {
  love: "jn316", hope: "jer2911", peace: "php46", courage: "jos19", joy: "ps11824",
  forgive: "1jn19", prayer: "php46", trust: "prv35", comfort: "ps234", worship: "ps1004",
  family: "jos2415", testimony: "rev1211", bible: "ps119105", deliverance: "jn836", faith: "heb111"
};

export function isEnglishReel(title, desc, defLang, defAudioLang) {
  const lang = String(defAudioLang || defLang || "").toLowerCase();
  if (lang && !lang.startsWith("en")) return false;
  const text = String(title || "") + " " + String(desc || "").slice(0, 220);
  if (NON_LATIN_RE.test(text)) return false;
  if (NON_EN_WORDS_RE.test(title || "")) return false;
  return true;
}

export function classifyReelTheme(title, desc, fallback) {
  const txt = String(title || "") + " " + String(desc || "").slice(0, 200);
  for (const [theme, re] of THEME_RULES) {
    if (re.test(txt)) return theme;
  }
  return fallback || "faith";
}

export function normCreatorKey(name) {
  return String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 40);
}

export function expandPoolTuple(t) {
  const vid = t[0], author = t[1], channelId = t[2], handle = t[3] || "", title = t[4], dur = t[5] || 45, theme = t[6] || "faith", cat = t[7] || "ministry", likes = t[8] || 0;
  return {
    id: "rp_" + vid,
    provider: "youtube",
    vidId: vid,
    url: "https://www.youtube.com/shorts/" + vid,
    title,
    author,
    channelId,
    handle,
    authorUrl: handle ? ("https://www.youtube.com/" + handle) : ("https://www.youtube.com/channel/" + channelId),
    thumb: "https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg",
    theme,
    category: cat,
    durationSec: dur,
    vertical: true,
    channel: "main",
    src: "pool",
    likes,
    verse: { vid: THEME_VERSE[theme] || "jn316" },
    ts: 0,
  };
}

let _expandedSeed = null;
export function getSeedPoolReels() {
  if (!_expandedSeed) _expandedSeed = REELS_POOL_COMPACT.map(expandPoolTuple);
  return _expandedSeed;
}

export function parseTasteParam(raw) {
  const out = { cat: {}, ch: {} };
  if (!raw) return out;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    if (raw.cat && typeof raw.cat === "object") {
      for (const [k, v] of Object.entries(raw.cat)) {
        const n = Number(v);
        if (isFinite(n)) out.cat[String(k).toLowerCase().slice(0, 30)] = Math.max(-20, Math.min(40, n));
      }
    }
    if (raw.ch && typeof raw.ch === "object") {
      for (const [k, v] of Object.entries(raw.ch)) {
        const n = Number(v);
        if (isFinite(n)) out.ch[normCreatorKey(k)] = Math.max(-20, Math.min(40, n));
      }
    }
    return out;
  }
  const s = String(raw || "").trim();
  if (!s) return out;
  if (s.startsWith("{")) {
    try { return parseTasteParam(JSON.parse(s)); } catch { return out; }
  }
  /* compact format: cat:prayer=8,worship=5;ch:brandon lake=6 */
  for (const part of s.split(";")) {
    const [kind, rest] = part.split(":");
    if (!rest) continue;
    const target = kind === "ch" ? out.ch : (kind === "cat" ? out.cat : null);
    if (!target) continue;
    for (const pair of rest.split(",")) {
      const [k, v] = pair.split("=");
      const n = Number(v);
      if (k && isFinite(n)) target[kind === "ch" ? normCreatorKey(k) : String(k).toLowerCase().slice(0, 30)] = Math.max(-20, Math.min(40, n));
    }
  }
  return out;
}

export function isReelSafe(v) {
  if (!v || !v.vidId) return false;
  if (isAttackVideoObj(v)) return false;
  if (shortsFarmSpam(v.title, v.author)) return false;
  const combo = String(v.title || "") + " " + String(v.author || "");
  if (AI_SLOP_RE.test(combo) || AI_MUSIC_RE.test(combo) || SENSATIONAL_RE.test(String(v.title || ""))) return false;
  if (!isEnglishReel(v.title, "", "", "")) return false;
  if (isCuratedOut(v)) return false;   /* Build 1231c blocklist */
  return true;
}

function qualityScoreOf(v, qualityMap, intelBoosts) {
  let sc = 0;
  const id = v.id, vid = v.vidId;
  const q = (qualityMap && (qualityMap[id] || qualityMap[vid])) || null;
  if (Array.isArray(q)) {
    /* [quality 0..1, decayedViews] */
    sc += (q[0] - 0.45) * 12;
  } else if (q && typeof q === "object") {
    const views = Math.max(1, Number(q.views) || 0);
    sc += ((Number(q.completes) || 0) * 2 + (Number(q.helped) || 0) * 3.5 + (Number(q.shares) || 0) * 3 + (Number(q.saves) || 0) * 2 - (Number(q.skips) || 0) * 2.5) / views * 4;
  }
  if (intelBoosts) {
    if (intelBoosts.boost && (intelBoosts.boost[id] || intelBoosts.boost[vid])) sc += 5;
    if (intelBoosts.demote && (intelBoosts.demote[id] || intelBoosts.demote[vid])) sc -= 6;
  }
  /* light prior from verified engagement so cold-start still feels top-tier */
  if (v.likes > 0) sc += Math.min(3.5, Math.log10(v.likes + 1) * 0.7);
  return sc;
}

function tasteMatchOf(v, taste) {
  if (!taste) return 0;
  let sc = 0;
  const th = String(v.theme || "").toLowerCase();
  if (th && taste.cat && taste.cat[th]) sc += taste.cat[th] * 1.15;
  const cat = String(v.category || "").toLowerCase();
  if (cat && taste.cat && taste.cat[cat]) sc += taste.cat[cat] * 0.6;
  const ch = normCreatorKey(v.author);
  if (ch && taste.ch && taste.ch[ch]) sc += taste.ch[ch] * 1.45;
  return sc;
}

/* Deterministic-ish lightweight jitter so two refreshes don't feel identical */
function hashJitter(vidId, seed) {
  let h = (seed | 0) ^ 0x811c9dc5;
  const s = String(vidId || "");
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Pure ranking function for /watch/api/more and personalized feed building.
 * - Kids/Teen profiles NEVER get adult pool items (strict safe-lane separation).
 * - Filters out retired, attack, spam, AI-slop, non-English, and 7-day seen (unless in keepSet).
 * - Tall-first: vertical reels fill the feed; wide reels excluded by default.
 * - Mixes ~2 proven high-scorers : 1 fresh/exploratory item every 3 swipes, with creator & theme spacing.
 */
export function rankReelsForDevice(candidates, opts = {}) {
  const profile = String(opts.profile || "adult").toLowerCase();
  if (profile === "kids" || profile === "teen") {
    return { items: [], remainingUnseen: 0, tallAvailable: 0, wideAvailable: 0 };
  }
  const seenSet = opts.seenSet instanceof Set ? opts.seenSet : new Set(opts.seenSet || []);
  const keepSet = opts.keepSet instanceof Set ? opts.keepSet : new Set(opts.keepSet || []);
  const retiredSet = opts.retiredSet instanceof Set ? opts.retiredSet : new Set(opts.retiredSet || []);
  const taste = parseTasteParam(opts.taste);
  const qualityMap = opts.qualityMap || {};
  const intelBoosts = opts.intelBoosts || null;
  const lane = String(opts.lane || "foryou").toLowerCase();
  const limit = Math.max(1, Math.min(80, Number(opts.limit) || 24));
  const allowWide = !!opts.allowWide;
  const seed = Number.isFinite(opts.seed) ? opts.seed : Math.floor(Date.now() / 60000);

  const tall = [], wide = [];
  const dedup = new Set();

  for (const v of (candidates || [])) {
    if (!v || !v.vidId) continue;
    if (dedup.has(v.vidId)) continue;
    dedup.add(v.vidId);
    if (v.channel === "cartoons" || v.kids) continue;
    if (retiredSet.has(v.id) || retiredSet.has(v.vidId)) continue;
    const isSeen = seenSet.has(v.id) || seenSet.has(v.vidId);
    const isKept = keepSet.has(v.id) || keepSet.has(v.vidId);
    if (isSeen && !isKept) continue;
    if (!isReelSafe(v)) continue;
    if (lane && lane !== "foryou" && lane !== "trending") {
      const th = String(v.theme || "").toLowerCase();
      const cat = String(v.category || "").toLowerCase();
      if (th !== lane && cat !== lane && !String(v.title || "").toLowerCase().includes(lane)) continue;
    }
    const isVert = v.vertical !== false;
    if (isVert) tall.push(v);
    else if (allowWide) wide.push(v);
  }

  const eligible = tall.length >= limit ? tall : tall.concat(wide);
  const scored = eligible.map((v) => {
    const q = qualityScoreOf(v, qualityMap, intelBoosts);
    const tm = tasteMatchOf(v, taste);
    const j = hashJitter(v.vidId, seed);
    const total = q + tm + j * 0.6;
    const isExplore = (tm <= 0.5 && q < 3.5) || v.src === "live";
    return { v, q, tm, total, isExplore, j };
  });

  scored.sort((a, b) => b.total - a.total);

  /* Split into proven (top ~65%) and explore (rest, preferring non-disliked fresh items) */
  const splitAt = Math.max(4, Math.ceil(scored.length * 0.65));
  const provenPool = scored.slice(0, splitAt).map((x) => x.v);
  const explorePool = scored.slice(splitAt)
    .filter((x) => x.tm > -4)
    .sort((a, b) => ((b.v.src === "live" ? 2 : 0) + b.j) - ((a.v.src === "live" ? 2 : 0) + a.j))
    .map((x) => x.v);

  const pickWithSpacing = (pool, lastCh, lastTheme, prevTheme) => {
    if (!pool.length) return null;
    for (let i = 0; i < Math.min(pool.length, 15); i++) {
      const cand = pool[i];
      const ch = normCreatorKey(cand.author);
      const th = String(cand.theme || "");
      if (ch && ch === lastCh) continue;
      if (th && th === lastTheme && th === prevTheme) continue;
      pool.splice(i, 1);
      return cand;
    }
    return pool.shift();
  };

  /* 2 proven : 1 explore cadence */
  const out = [];
  let lastCh = "", lastTheme = "", prevTheme = "";
  while (out.length < limit && (provenPool.length || explorePool.length)) {
    const wantExplore = (out.length % 3 === 2);
    let pick = null;
    if (wantExplore && explorePool.length) {
      pick = pickWithSpacing(explorePool, lastCh, lastTheme, prevTheme);
    } else if (provenPool.length) {
      pick = pickWithSpacing(provenPool, lastCh, lastTheme, prevTheme);
    } else if (explorePool.length) {
      pick = pickWithSpacing(explorePool, lastCh, lastTheme, prevTheme);
    }
    if (!pick) break;
    out.push(pick);
    lastCh = normCreatorKey(pick.author);
    prevTheme = lastTheme;
    lastTheme = String(pick.theme || "");
  }

  return {
    items: out,
    remainingUnseen: Math.max(0, eligible.length - out.length),
    tallAvailable: tall.length,
    wideAvailable: wide.length,
  };
}

/**
 * Pure weekly retirement calculation:
 * Scores eligible Reels (views >= RETIRE_MIN_VIEWS) by:
 *   (completes * 2 + helped * 3.5 + shares * 3 + saves * 2 - skips * 2.5) / views
 * Retires the bottom 10% (capped so we never strip more than 10% of total pool).
 */
export function computeWeeklyReelRetirement(statsById, totalPoolSize, existingRetired = []) {
  const retiredSet = new Set(existingRetired || []);
  const eligible = [];
  for (const [id, c] of Object.entries(statsById || {})) {
    if (!c || retiredSet.has(id)) continue;
    const views = Number(c.views || c.v || 0);
    if (views < RETIRE_MIN_VIEWS) continue;
    const completes = Number(c.completes || c.c || 0);
    const helped = Number(c.helped || c.l || 0);
    const shares = Number(c.shares || c.h || 0);
    const saves = Number(c.saves || c.r || 0);
    const skips = Number(c.skips || c.k || 0);
    const score = (completes * 2.0 + helped * 3.5 + shares * 3.0 + saves * 2.0 - skips * 2.5) / views;
    eligible.push({ id, views, score });
  }
  if (eligible.length < 10) return { newlyRetired: [], allRetired: [...retiredSet], eligibleCount: eligible.length };
  eligible.sort((a, b) => a.score - b.score);
  const maxByEligible = Math.max(1, Math.floor(eligible.length * 0.10));
  const maxByPool = Math.max(1, Math.floor(Math.max(100, totalPoolSize || 1000) * 0.10));
  const cut = Math.min(maxByEligible, maxByPool);
  /* Only retire items with genuinely weak/negative scores */
  const newlyRetired = eligible.slice(0, cut).filter((x) => x.score < 0.25).map((x) => x.id);
  for (const id of newlyRetired) retiredSet.add(id);
  return { newlyRetired, allRetired: [...retiredSet], eligibleCount: eligible.length };
}

/* ---------- DO Storage helpers ---------- */
function todayKey(nowMs = Date.now()) {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export async function getQuotaState(st, nowMs = Date.now()) {
  const k = "rp:quota:" + todayKey(nowMs);
  const cur = (await st.get(k)) || { used: 0, refills: 0, updatedAt: nowMs };
  return { key: k, state: cur };
}

export async function consumeQuota(st, units, isRefill = false, nowMs = Date.now()) {
  const { key, state } = await getQuotaState(st, nowMs);
  state.used = (state.used || 0) + units;
  if (isRefill) state.refills = (state.refills || 0) + 1;
  state.updatedAt = nowMs;
  await st.put(key, state);
  return state;
}

export async function getDeviceSeen(st, did, nowMs = Date.now()) {
  if (!did || !/^[a-f0-9]{16,40}$/i.test(did)) return { seenSet: new Set(), keepSet: new Set() };
  const rec = await st.get("dseen:" + did);
  const seenSet = new Set(), keepSet = new Set();
  if (rec && rec.m) {
    for (const [id, ts] of Object.entries(rec.m)) {
      if (nowMs - Number(ts || 0) <= SEEN_TTL_MS) seenSet.add(id);
    }
  }
  if (rec && rec.k) {
    for (const id of Object.keys(rec.k)) keepSet.add(id);
  }
  return { seenSet, keepSet };
}

export async function updateDeviceSeen(st, did, seenIds = [], keepIds = [], nowMs = Date.now()) {
  if (!did || !/^[a-f0-9]{16,40}$/i.test(did)) return;
  const key = "dseen:" + did;
  const rec = (await st.get(key)) || { m: {}, k: {} };
  if (!rec.m || typeof rec.m !== "object") rec.m = {};
  if (!rec.k || typeof rec.k !== "object") rec.k = {};
  for (const id of (seenIds || []).slice(0, 200)) {
    const clean = String(id || "").slice(0, 40);
    if (clean) rec.m[clean] = nowMs;
  }
  for (const id of (keepIds || []).slice(0, 100)) {
    const clean = String(id || "").slice(0, 40);
    if (clean) rec.k[clean] = 1;
  }
  /* Prune >7 days and cap at MAX_DEVICE_SEEN */
  const entries = Object.entries(rec.m).filter(([, ts]) => nowMs - Number(ts || 0) <= SEEN_TTL_MS);
  if (entries.length > MAX_DEVICE_SEEN) {
    entries.sort((a, b) => Number(b[1]) - Number(a[1]));
    rec.m = Object.fromEntries(entries.slice(0, MAX_DEVICE_SEEN));
  } else {
    rec.m = Object.fromEntries(entries);
  }
  await st.put(key, rec);
}

export async function getLiveCachedReels(st) {
  const arr = (await st.get("rp:live")) || [];
  return Array.isArray(arr) ? arr : [];
}

export async function getRetiredSet(st) {
  const rec = await st.get("rp:retired");
  const ids = (rec && Array.isArray(rec.ids)) ? rec.ids : [];
  return new Set(ids);
}

async function ytApiFetch(env, endpoint, params) {
  if (!hasYtApiKey(env)) return null;
  const qs = new URLSearchParams(params);
  qs.set("key", env.YOUTUBE_API_KEY.trim());
  try {
    const r = await fetch(YT_API_BASE + "/" + endpoint + "?" + qs.toString(), { headers: { Accept: "application/json" } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function verifyShortOembed(vidId) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/" + encodeURIComponent(vidId) + "&format=json");
    if (!r.ok) return { ok: false, vertical: false };
    const j = await r.json();
    const w = Number(j.width) || 0, h = Number(j.height) || 0;
    return { ok: true, vertical: h > w };
  } catch {
    return { ok: false, vertical: false };
  }
}

/**
 * Quota-protected on-the-fly refill from trusted official Christian channels.
 * Uses cheap UUSH playlistItems.list (1 unit/ch) + videos.list (1 unit per 50) + free oEmbed check.
 * Caches verified vertical English Shorts in DO (rp:live) for all users.
 */
export async function refillTrustedChannelsLive(env, st, opts = {}) {
  if (!hasYtApiKey(env)) return { added: [], quotaUsed: 0, skipped: "no_api_key" };
  const nowMs = opts.nowMs || Date.now();
  const { state: qState } = await getQuotaState(st, nowMs);
  if ((qState.used || 0) >= DAILY_LIVE_REFILL_QUOTA_CAP) {
    return { added: [], quotaUsed: 0, skipped: "quota_cap" };
  }

  const taste = parseTasteParam(opts.taste);
  const maxChannels = Math.min(6, Math.max(1, Number(opts.maxChannels) || 4));
  const chMeta = (await st.get("rp:chmeta")) || {};
  const liveCache = await getLiveCachedReels(st);
  const knownIds = new Set(REELS_POOL_COMPACT.map((t) => t[0]));
  for (const r of liveCache) if (r && r.vidId) knownIds.add(r.vidId);

  /* Score trusted channels by taste match + staleness (skipping channels refreshed within cooldown) */
  const rankedCh = TRUSTED_REEL_CHANNELS
    .filter((c) => c && c.id && (nowMs - (chMeta[c.id] || 0) >= CHANNEL_REFILL_COOLDOWN_MS || opts.ignoreCooldown))
    .map((c) => {
      let sc = 0;
      if (taste.cat && taste.cat[c.defaultTheme]) sc += taste.cat[c.defaultTheme] * 1.2;
      if (taste.ch && taste.ch[normCreatorKey(c.name)]) sc += taste.ch[normCreatorKey(c.name)] * 1.5;
      const ageHours = Math.min(72, (nowMs - (chMeta[c.id] || 0)) / 3600000);
      sc += ageHours * 0.1;
      return { c, sc };
    })
    .sort((a, b) => b.sc - a.sc)
    .slice(0, maxChannels)
    .map((x) => x.c);

  if (!rankedCh.length) return { added: [], quotaUsed: 0, skipped: "cooldown" };

  let units = 0;
  const candById = new Map();
  for (const ch of rankedCh) {
    chMeta[ch.id] = nowMs;
    const uush = "UUSH" + ch.id.slice(2);
    const data = await ytApiFetch(env, "playlistItems", { part: "contentDetails", playlistId: uush, maxResults: "20" });
    units += 1;
    const items = (data && Array.isArray(data.items)) ? data.items : [];
    for (const it of items) {
      const vid = it.contentDetails && it.contentDetails.videoId;
      if (vid && /^[\w-]{11}$/.test(vid) && !knownIds.has(vid) && !candById.has(vid)) {
        candById.set(vid, ch);
      }
    }
  }

  const newIds = [...candById.keys()].slice(0, 50);
  const added = [];
  if (newIds.length) {
    const vData = await ytApiFetch(env, "videos", { part: "snippet,contentDetails,status,statistics", id: newIds.join(",") });
    units += 1;
    const items = (vData && Array.isArray(vData.items)) ? vData.items : [];
    const passed = [];
    for (const it of items) {
      const sn = it.snippet || {}, cd = it.contentDetails || {}, status = it.status || {}, stats = it.statistics || {};
      if (status.embeddable !== true || status.privacyStatus !== "public" || status.uploadStatus !== "processed") continue;
      if (sn.liveBroadcastContent !== "none" || (cd.contentRating && cd.contentRating.ytRating)) continue;
      if (isBlockedVid(it.id)) continue;   /* Build 1231c blocklist */
      const dur = parseIsoDuration(cd.duration);
      if (dur < 5 || dur > 180) continue;
      const ch = candById.get(it.id);
      const title = String(sn.title || "").trim().slice(0, 160);
      const author = String(sn.channelTitle || (ch && ch.name) || "").trim().slice(0, 80);
      if (!isEnglishReel(title, sn.description, sn.defaultLanguage, sn.defaultAudioLanguage)) continue;
      const obj = {
        id: "rp_" + it.id,
        provider: "youtube",
        vidId: it.id,
        url: "https://www.youtube.com/shorts/" + it.id,
        title: cleanTitle(title),
        author,
        channelId: sn.channelId || (ch && ch.id) || "",
        handle: (ch && ch.handle) || "",
        authorUrl: (ch && ch.handle) ? ("https://www.youtube.com/" + ch.handle) : ("https://www.youtube.com/channel/" + (sn.channelId || "")),
        thumb: "https://i.ytimg.com/vi/" + it.id + "/hqdefault.jpg",
        theme: classifyReelTheme(title, sn.description, ch && ch.defaultTheme),
        category: (ch && ch.category) || "ministry",
        durationSec: dur,
        vertical: true,
        channel: "main",
        src: "live",
        likes: parseInt(stats.likeCount || "0", 10) || 0,
        verse: { vid: THEME_VERSE[classifyReelTheme(title, sn.description, ch && ch.defaultTheme)] || "jn316" },
        ts: nowMs,
      };
      if (!isReelSafe(obj)) continue;
      passed.push(obj);
    }

    /* Verify oEmbed /shorts/ (200 + height > width) in small parallel batches */
    const checked = await Promise.all(passed.slice(0, 20).map(async (obj) => {
      const oe = await verifyShortOembed(obj.vidId);
      return (oe.ok && oe.vertical) ? obj : null;
    }));
    for (const obj of checked) if (obj) added.push(obj);
  }

  await st.put("rp:chmeta", chMeta);
  await consumeQuota(st, units, true, nowMs);

  if (added.length) {
    const merged = added.concat(liveCache).slice(0, MAX_LIVE_CACHE);
    await st.put("rp:live", merged);
  }
  return { added, quotaUsed: units, channelsChecked: rankedCh.length };
}

export async function runWeeklyReelRetirement(st, nowMs = Date.now()) {
  const prev = (await st.get("rp:retired")) || { ids: [], lastRunAt: 0 };
  if (prev.lastRunAt && (nowMs - prev.lastRunAt) < WEEKLY_RETIRE_MS) {
    return { ran: false, retiredCount: (prev.ids || []).length };
  }
  const stats = {};
  for (const [k, c] of await st.list({ prefix: "lq:" })) {
    stats[k.slice(3)] = c;
  }
  const liveCache = await getLiveCachedReels(st);
  const totalPool = REELS_POOL_COMPACT.length + liveCache.length;
  const res = computeWeeklyReelRetirement(stats, totalPool, prev.ids || []);
  await st.put("rp:retired", { ids: res.allRetired, lastRunAt: nowMs, lastNewlyRetired: res.newlyRetired.length });
  return { ran: true, newlyRetired: res.newlyRetired.length, retiredCount: res.allRetired.length };
}

export { REELS_POOL_META, TRUSTED_REEL_CHANNELS };
