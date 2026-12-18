/* livechurches.js - Zero-quota Live Church discovery + "Live Event -> Finished Replay -> Auto-Sliced Series + Shorts" pipeline.
 * 100% free on Cloudflare Workers:
 *   - GET /watch/api/live-churches (5-min edge cache, zero YouTube API key): discovers real local churches streaming live right now,
 *     and records top real church/event video IDs in WatchHub DO under "live:tracked" (capped at 30).
 *   - Every 6-hour cron: processTrackedReplays() probes up to 5 tracked live IDs (older than 2h); once a live stream finishes
 *     and becomes a replay VOD (>= 5 min), it auto-slices it into a fresh multi-part JesusReels Series (skipping pre-service
 *     countdown/announcements on >= 25 min services) and publishes it straight to the Series + Reels clips feed. */

import { AI_MUSIC_RE, AI_SLOP_RE, keywordGate, pickVerse } from "./ingest.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";

const LIVE_QUERIES = [
  "church service live",
  "sunday church live",
  "christian worship night live",
  "christian concert live"
];

/* Exclude 24/7 lo-fi music radio, news, politics, gaming, sports, Catholic/secular radio spam, AI music farms */
export const NON_CHURCH_LIVE_RE = /\b(24\/7|24x7|lo-?fi|beats to|study music|sleep music|relaxing music|ambient|chill beats|soaking music|background music|piano music|instrumental music|instrumentals|radio station|christian radio|live news|breaking news|fox news|cnn|msnbc|politics?|election|trump|biden|gaming|minecraft|fortnite|roblox|nfl|nba|soccer|football|crypto|bitcoin|stock market|webcam|traffic cam|weather cam|cat cam|dog cam|asmr|karaoke|nonstop|meditation music|healing frequencies|432 ?hz|528 ?hz|binaural|suno|udio|top \d+ christian|best (morning |evening )?worship songs|songs with lyrics|worship playlist|non-?stop worship|continuous worship|worship mix 202\d|morning worship songs 202\d|christian music playlist|enchanting peaceful|mercy worship|light of worship)\b/i;

const CHURCH_SIGNAL_RE = /\b(church|fellowship|chapel|ministry|ministries|baptist|bible|gospel|pastor|sermon|sunday|worship|worship night|praise night|concert|live set|festival|service|revival|prayer|christian|calvary|assembly|tabernacle|cathedral|parish|presbyterian|methodist|lutheran|pentecostal|apostolic|evangelical|jesus|christ)\b/i;

function decodeEntities(s) {
  return String(s || "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}

function txt(x) {
  if (!x) return "";
  if (typeof x === "string") return x;
  return x.simpleText || (Array.isArray(x.runs) ? x.runs.map((r) => r.text || "").join("") : "");
}

async function doCall(env, path, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do/" + path.replace(/^\//, ""), {
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined
  }));
  try { return await r.json(); } catch { return {}; }
}

function isRealChurchLive(item) {
  const hay = (item.title || "") + " " + (item.author || "");
  if (!item.id || !/^[\w-]{11}$/.test(item.id)) return false;
  if (AI_MUSIC_RE.test(hay) || AI_SLOP_RE.test(hay)) return false;
  if (NON_CHURCH_LIVE_RE.test(hay)) return false;
  if (!CHURCH_SIGNAL_RE.test(hay)) return false;
  return true;
}

function parseViewers(s) {
  const m = String(s || "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([kKmM])?/);
  if (!m) return 0;
  const n = parseFloat(m[1]) || 0;
  if (m[2] === "k" || m[2] === "K") return Math.round(n * 1000);
  if (m[2] === "m" || m[2] === "M") return Math.round(n * 1000000);
  return Math.round(n);
}

/* Parse active LIVE videoRenderers from YouTube search HTML (&sp=EgJAAQ%3D%3D = Live filter) */
export function parseLiveSearchHtml(html) {
  const m = String(html || "").match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!m) return [];
  let d;
  try { d = JSON.parse(m[1]); } catch { return []; }
  const out = [], seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (const x of o) walk(x); return; }
    if (o.videoRenderer) {
      const v = o.videoRenderer;
      const id = v.videoId;
      if (id && !seen.has(id)) {
        const badges = (v.badges || []).map((b) => b?.metadataBadgeRenderer?.style || b?.metadataBadgeRenderer?.label || "").join(" ");
        const overlays = (v.thumbnailOverlays || []).map((t) => t?.thumbnailOverlayTimeStatusRenderer?.style || "").join(" ");
        const viewStr = txt(v.viewCountText);
        const hasLen = !!txt(v.lengthText);
        const isLive = (/LIVE/i.test(badges) || /LIVE/i.test(overlays) || /watching/i.test(viewStr)) && !hasLen;
        if (isLive) {
          seen.add(id);
          const title = decodeEntities(txt(v.title)).slice(0, 160);
          const author = decodeEntities(txt(v.ownerText) || txt(v.longBylineText)).slice(0, 80);
          const channelId = v.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || "";
          const viewers = parseViewers(viewStr);
          out.push({ id, title, author, channelId, viewers, thumb: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg" });
        }
      }
    }
    for (const k in o) walk(o[k]);
  };
  walk(d);
  return out;
}

async function fetchLiveQuery(q) {
  try {
    const u = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&sp=EgJAAQ%3D%3D&hl=en";
    const r = await fetch(u, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" } });
    if (!r.ok) return [];
    return parseLiveSearchHtml(await r.text());
  } catch {
    return [];
  }
}

async function checkSubmittedChurchLive(sub) {
  try {
    const base = sub.channelId
      ? "https://www.youtube.com/channel/" + encodeURIComponent(sub.channelId) + "/live"
      : (sub.handle ? "https://www.youtube.com/" + encodeURIComponent(sub.handle) + "/live" : "");
    if (!base) return null;
    const r = await fetch(base, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }, redirect: "follow" });
    if (!r.ok) return null;
    const html = await r.text();
    if (!/"isLiveNow"\s*:\s*true/.test(html)) return null;
    const id = (html.match(/"videoId"\s*:\s*"([\w-]{11})"/) || [])[1];
    if (!id) return null;
    const title = decodeEntities((html.match(/"title"\s*:\s*"([^"]{2,160})"/) || [])[1] || sub.name || "Live Church Service");
    const author = decodeEntities((html.match(/"author"\s*:\s*"([^"]{2,80})"/) || [])[1] || sub.name || "");
    return { id, title, author, channelId: sub.channelId || "", viewers: 0, submitted: true, thumb: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg" };
  } catch {
    return null;
  }
}

export async function discoverLiveChurches(env, opts = {}) {
  /* Check submitted churches first (up to 3 to stay lean on subrequests) */
  let subLive = [];
  try {
    const sr = await doCall(env, "series/get", { keys: ["churchsubs"] });
    const subs = Array.isArray(sr?.values?.churchsubs) ? sr.values.churchsubs.slice(0, 3) : [];
    if (subs.length) {
      const checked = await Promise.all(subs.map(checkSubmittedChurchLive));
      subLive = checked.filter(Boolean);
    }
  } catch {}

  /* Zero-quota YouTube live search across 3 rotating church queries */
  const queries = opts.queries || LIVE_QUERIES;
  const lists = await Promise.all(queries.map(fetchLiveQuery));

  const merged = [], seen = new Set();
  for (const it of subLive) {
    if (it && it.id && !seen.has(it.id) && isRealChurchLive(it)) { seen.add(it.id); merged.push(it); }
  }
  for (const list of lists) {
    for (const it of list) {
      if (it && it.id && !seen.has(it.id) && isRealChurchLive(it)) { seen.add(it.id); merged.push(it); }
    }
  }

  /* Prioritize real local/community churches (submitted first, then reasonable local viewer counts 5-1500 ahead of mega-broadcasts) */
  merged.sort((a, b) => {
    if (a.submitted !== b.submitted) return a.submitted ? -1 : 1;
    const localScore = (x) => (x.viewers >= 5 && x.viewers <= 1500 ? 2 : (x.viewers > 0 ? 1 : 0));
    return localScore(b) - localScore(a);
  });

  const live = merged.slice(0, 16);

  /* Record top real church/event live IDs into WatchHub DO for the Live -> Replay -> Auto-Sliced Series pipeline */
  if (live.length && env && env.WATCH && !opts.skipTrack) {
    try {
      await doCall(env, "live/track", {
        items: live.slice(0, 10).map((x) => ({
          id: x.id,
          title: x.title,
          author: x.author,
          channelId: x.channelId || "",
          seenAt: Date.now()
        }))
      });
    } catch {}
  }

  return { ok: true, updatedAt: Date.now(), count: live.length, live };
}

/* ---------- Replay probe (zero API quota): detect if a video / former live stream is now a playable VOD replay ---------- */
export function parseWatchPageMeta(html, id) {
  const s = String(html || "");
  if (!s || s.length < 500) return { ok: false, id, reason: "empty" };
  const isLiveNow = /"isLiveNow"\s*:\s*true/.test(s);
  const status = (s.match(/"playabilityStatus"\s*:\s*\{\s*"status"\s*:\s*"([^"]+)"/) || [])[1] || "";
  const playableInEmbed = !/"playableInEmbed"\s*:\s*false/.test(s);
  const lenMatch = s.match(/"lengthSeconds"\s*:\s*"(\d+)"/);
  const durationSec = lenMatch ? parseInt(lenMatch[1], 10) : 0;
  const titleMatch = s.match(/"videoDetails"\s*:\s*\{[^}]*?"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  const authorMatch = s.match(/"videoDetails"\s*:\s*\{[^}]*?"author"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  const chMatch = s.match(/"videoDetails"\s*:\s*\{[^}]*?"channelId"\s*:\s*"(UC[\w-]{22})"/);
  const pubMatch = s.match(/"publishDate"\s*:\s*"([^"]+)"/) || s.match(/"uploadDate"\s*:\s*"([^"]+)"/);

  const unesc = (x) => {
    if (!x) return "";
    try { return JSON.parse('"' + x + '"'); } catch { return decodeEntities(x); }
  };

  const title = unesc(titleMatch ? titleMatch[1] : "").slice(0, 160);
  const author = unesc(authorMatch ? authorMatch[1] : "").slice(0, 80);
  const channelId = chMatch ? chMatch[1] : "";
  const published = pubMatch ? pubMatch[1] : new Date().toISOString();
  const playable = status === "OK" && playableInEmbed;
  const finished = !isLiveNow && playable && durationSec > 0;

  return { ok: true, id, isLiveNow, finished, playable, status, durationSec, title, author, channelId, published };
}

export async function probeReplayVideo(videoId) {
  if (!/^[\w-]{11}$/.test(String(videoId || ""))) return { ok: false, id: videoId, reason: "bad_id" };
  try {
    const r = await fetch("https://www.youtube.com/watch?v=" + encodeURIComponent(videoId) + "&hl=en", {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }
    });
    if (!r.ok) return { ok: false, id: videoId, reason: "http_" + r.status };
    return parseWatchPageMeta(await r.text(), videoId);
  } catch (e) {
    return { ok: false, id: videoId, reason: String(e && e.message || e).slice(0, 60) };
  }
}

/* ---------- Deterministic Best-Moments Trim & Auto-Slicing ----------
 * Turns any finished church live replay (>= 5 min) or fresh full-length ministry upload (>= 4 min)
 * into a clean multi-part JesusReels clip-series with 75-90s continuous parts (80s target). */
export function sliceReplayIntoSeries(meta, opts = {}) {
  const minDur = opts.minDurationSec || 240;
  const dur = Math.floor(Number(meta && meta.durationSec) || 0);
  if (!meta || !/^[\w-]{11}$/.test(String(meta.id || "")) || dur < minDur) return null;

  /* Best-moments trim rule: skip pre-service countdown/announcements on long >= 25 min church services */
  let trimStart = 15, trimEnd = 15;
  if (dur >= 1500) { trimStart = 240; trimEnd = 60; }      /* >= 25 min service: skip first 4 min, last 1 min */
  else if (dur >= 600) { trimStart = 45; trimEnd = 30; }   /* 10-25 min teaching: skip first 45s, last 30s */

  const usableStart = Math.min(trimStart, Math.max(0, dur - 120));
  const usableEnd = Math.max(usableStart + 80, dur - trimEnd);
  const span = usableEnd - usableStart;
  if (span < 75) return null;

  const partLen = 80; /* clean 80s continuous parts (right in the 75-90s sweet spot) */
  const maxParts = dur >= 1500 ? 10 : 8;
  const rawCount = Math.max(2, Math.floor(span / partLen));
  const partCount = Math.min(maxParts, rawCount);

  /* Distribute parts evenly across the trimmed message so a 45-min sermon gives a full arc, while a 6-min video is back-to-back */
  const step = partCount > 1 ? Math.floor((span - partLen) / (partCount - 1)) : 0;

  const titleClean = String(meta.title || "Church Service").replace(/\s*\|\s*LIVE.*$/i, "").replace(/\bLIVE\b\s*[:\-–—]?\s*/i, "").trim().slice(0, 90) || "Church Service";
  const authorClean = String(meta.author || "Local Church").trim().slice(0, 60) || "Local Church";
  const topics = Array.isArray(meta.topics) && meta.topics.length ? meta.topics : ["faith", "jesus", "prayer"];
  const verseObj = pickVerse(topics);
  const verseRef = (verseObj && verseObj.ref) || "Psalm 119:105";

  const episodes = [];
  for (let i = 0; i < partCount; i++) {
    const start = Math.round(usableStart + i * step);
    const end = Math.min(dur, start + partLen);
    if (end - start < 45) continue;
    episodes.push({
      v: meta.id,
      cid: "auto:" + meta.id + ":" + start + "-" + end,
      start,
      end,
      t: "Part " + (episodes.length + 1) + ": " + titleClean,
      verse: verseRef,
      tags: topics.slice(0, 4),
      best: episodes.length === 0,
      q: episodes.length === 0 ? 8.3 : 7.8
    });
  }
  if (episodes.length < 2) return null;

  const prefix = meta.sourceKind === "live-replay" ? "lr-" : "auto-";
  const sid = prefix + meta.id.toLowerCase();
  const now = Date.now();
  return {
    id: sid,
    title: titleClean,
    channel: authorClean,
    channelId: meta.channelId || "",
    source: "clip-series",
    autoSliced: true,
    sourceKind: meta.sourceKind || "upload",
    row: "new",
    audience: "general",
    ages: "all",
    poster: "https://i.ytimg.com/vi/" + meta.id + "/hqdefault.jpg",
    published: meta.published || new Date(now).toISOString(),
    addedAt: now,
    updatedAt: now,
    count: episodes.length,
    episodes
  };
}

/* ---------- Cron worker: process tracked live events that have finished and become replay VODs ---------- */
export async function processTrackedReplays(env, saveAutoSeriesFn, opts = {}) {
  const minAgeMs = opts.minAgeMs != null ? opts.minAgeMs : 2 * 3600000; /* wait ~2h for live service to finish */
  const maxCheck = opts.maxCheck || 5;
  const probeFn = opts.probeFn || probeReplayVideo;

  const state = await doCall(env, "live/state", {});
  const tracked = Array.isArray(state.tracked) ? state.tracked.slice() : [];
  const doneSet = new Set(Array.isArray(state.done) ? state.done : []);
  const now = Date.now();

  const due = tracked.filter((x) => x && x.id && !doneSet.has(x.id) && (now - (x.seenAt || 0)) >= minAgeMs).slice(0, maxCheck);
  const results = { checked: due.length, sliced: [], stillLive: [], skipped: [] };
  if (!due.length) return { ok: true, trackedCount: tracked.length, results };

  const removeIds = new Set();
  for (const item of due) {
    const meta = await probeFn(item.id);
    if (!meta || !meta.ok) {
      /* Transient error: keep for retry unless older than 36h */
      if (now - (item.seenAt || 0) > 36 * 3600000) { removeIds.add(item.id); doneSet.add(item.id); results.skipped.push({ id: item.id, reason: "expired" }); }
      continue;
    }
    if (meta.isLiveNow) {
      if (now - (item.seenAt || 0) > 36 * 3600000) { removeIds.add(item.id); doneSet.add(item.id); results.skipped.push({ id: item.id, reason: "24_7_stream" }); }
      else results.stillLive.push(item.id);
      continue;
    }
    /* Stream finished! */
    removeIds.add(item.id);
    doneSet.add(item.id);

    const title = meta.title || item.title || "";
    const author = meta.author || item.author || "";
    const hay = title + " " + author;
    if (!meta.finished || meta.durationSec < 300 || AI_MUSIC_RE.test(hay) || AI_SLOP_RE.test(hay) || NON_CHURCH_LIVE_RE.test(hay)) {
      results.skipped.push({ id: item.id, reason: !meta.finished ? "not_playable" : (meta.durationSec < 300 ? "too_short" : "filtered") });
      continue;
    }
    const kg = keywordGate(title, "", author);
    if (kg.pass === false) {
      results.skipped.push({ id: item.id, reason: "keyword_" + kg.reason });
      continue;
    }
    const series = sliceReplayIntoSeries({
      id: item.id,
      title,
      author,
      channelId: meta.channelId || item.channelId || "",
      durationSec: meta.durationSec,
      published: meta.published,
      topics: kg.topics && kg.topics.length ? kg.topics : ["faith", "church", "jesus"],
      sourceKind: "live-replay"
    }, { minDurationSec: 300 });

    if (!series) {
      results.skipped.push({ id: item.id, reason: "slice_failed" });
      continue;
    }
    if (typeof saveAutoSeriesFn === "function") {
      await saveAutoSeriesFn(env, series);
    }
    results.sliced.push({ id: item.id, sid: series.id, title: series.title, parts: series.episodes.length, durationSec: meta.durationSec });
  }

  const nextTracked = tracked.filter((x) => x && x.id && !removeIds.has(x.id)).slice(0, 30);
  const nextDone = Array.from(doneSet).slice(-400);
  await doCall(env, "live/update", { tracked: nextTracked, done: nextDone });

  return { ok: true, trackedCount: nextTracked.length, results };
}
