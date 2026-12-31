/* Build 1231k: Ultra-cheap automatic Creator Index (Catalog + free YouTube RSS + 1-time permanent channelId/displayName lookup). */
import { isAttackVideoObj } from "./attack.js";
import { isCuratedOut, cleanTitle } from "./curation.js";
import { AI_MUSIC_RE } from "./ingest.js";

const RSS_TTL_MS = 8 * 3600 * 1000; /* 8h TTL (6-12h window) */
const NON_EN_RE = /[\u0400-\u04ff\u0600-\u06ff\u0900-\u097f\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/;
const NON_EN_WORDS = /\b(predica|predicaci[oó]n|alabanza|adoraci[oó]n|iglesia|evangelio|oraci[oó]n|louvor|prega[cç][aã]o|tagalog|bisaya|cebuano)\b/i;

export function normCreatorKey(s) {
  return String(s || "").trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function prettyCreatorName(raw) {
  let s = String(raw || "").trim().replace(/^@+/, "");
  if (!s) return "";
  if (!/\s/.test(s) && /[a-z][A-Z]/.test(s)) s = s.replace(/([a-z])([A-Z])/g, "$1 $2");
  return s;
}

function isAllowedCreatorVideo(item) {
  if (!item || !item.v || !/^[\w-]{11}$/.test(item.v)) return false;
  const t = String(item.t || "");
  const a = String(item.a || "");
  if (NON_EN_RE.test(t) || NON_EN_WORDS.test(t)) return false;
  if (AI_MUSIC_RE && (AI_MUSIC_RE.test(a) || AI_MUSIC_RE.test(t))) return false;
  if (isAttackVideoObj({ title: t, author: a })) return false;
  if (isCuratedOut({ title: t, author: a })) return false;
  return true;
}

function decodeXml(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/* Free YouTube public RSS feed: 0 API quota! Returns up to 15 latest uploads + official channel display name. */
export async function fetchChannelRss(channelId) {
  if (!/^UC[\w-]{22}$/.test(channelId || "")) return null;
  try {
    const res = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(channelId), {
      headers: { "User-Agent": "JesusReels/1.0 (+https://jesusreels.com)" },
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const chTitleM = /<title>([^<]+)<\/title>/.exec(xml);
    const displayName = chTitleM ? decodeXml(chTitleM[1]).trim() : "";
    const videos = [];
    const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
    let m;
    while ((m = entryRe.exec(xml))) {
      const e = m[1];
      const vm = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e);
      if (!vm) continue;
      const tm = /<title>([\s\S]*?)<\/title>/.exec(e);
      const pm = /<published>([^<]+)<\/published>/.exec(e);
      const am = /<author>[\s\S]*?<name>([^<]+)<\/name>/.exec(e);
      const item = {
        v: vm[1],
        t: cleanTitle(decodeXml(tm ? tm[1] : "").trim()),
        a: decodeXml(am ? am[1] : displayName).trim(),
        ts: pm ? (Date.parse(pm[1]) || 0) : 0,
      };
      if (isAllowedCreatorVideo(item)) videos.push(item);
    }
    return { displayName, videos };
  } catch {
    return null;
  }
}

/* One-time cheap YouTube Data API resolution (1 unit) to permanently map creator -> { channelId, displayName } */
async function resolveChannelOnce(chQuery, sampleVid, env) {
  const key = env && env.YOUTUBE_API_KEY;
  if (!key) return null;
  try {
    if (/^UC[\w-]{22}$/.test(chQuery)) {
      const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&id=" + encodeURIComponent(chQuery) + "&key=" + encodeURIComponent(key));
      const d = r.ok ? await r.json() : null;
      const it = d && d.items && d.items[0];
      if (it && it.id) return { channelId: it.id, displayName: (it.snippet && it.snippet.title) || chQuery, quota: 1 };
    }
    if (sampleVid && /^[\w-]{11}$/.test(sampleVid)) {
      const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet&id=" + encodeURIComponent(sampleVid) + "&key=" + encodeURIComponent(key));
      const d = r.ok ? await r.json() : null;
      const it = d && d.items && d.items[0];
      if (it && it.snippet && it.snippet.channelId) {
        return { channelId: it.snippet.channelId, displayName: it.snippet.channelTitle || prettyCreatorName(chQuery), quota: 1 };
      }
    }
    const handle = String(chQuery || "").trim().replace(/^@+/, "").replace(/\s+/g, "");
    if (handle) {
      const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&forHandle=" + encodeURIComponent(handle) + "&key=" + encodeURIComponent(key));
      const d = r.ok ? await r.json() : null;
      const it = d && d.items && d.items[0];
      if (it && it.id) return { channelId: it.id, displayName: (it.snippet && it.snippet.title) || prettyCreatorName(chQuery), quota: 1 };
    }
  } catch {}
  return null;
}

export async function handleCreatorLookup(chParam, sampleVid, env, st, catalogItems) {
  const raw = String(chParam || "").trim();
  const key = normCreatorKey(raw);
  if (!key) return { ok: false, error: "missing_ch" };

  /* 1. Build zero-cost matches from our own catalog */
  const catMatches = [];
  const seen = new Set();
  for (const x of (catalogItems || [])) {
    const ax = normCreatorKey(x.author || x.a || x.channel || "");
    if (!ax || (ax !== key && !ax.includes(key) && !key.includes(ax))) continue;
    const v = x.vidId || x.v || x.id;
    if (!v || !/^[\w-]{11}$/.test(v) || seen.has(v)) continue;
    const item = { v, t: cleanTitle(x.title || x.t || ""), a: x.author || x.a || raw, ts: Number(x.ts || x.addedAt || 0) || 0 };
    if (isAllowedCreatorVideo(item)) { seen.add(v); catMatches.push(item); }
  }
  const bestSampleVid = (sampleVid && /^[\w-]{11}$/.test(sampleVid)) ? sampleVid : (catMatches[0] ? catMatches[0].v : "");

  /* 2. Check DO cache */
  const storeKey = "creator:" + key;
  let rec = await st.get(storeKey);
  const now = Date.now();
  if (rec && rec.videos && rec.videos.length && (now - (rec.rssUpdatedAt || 0)) < RSS_TTL_MS) {
    return { ok: true, displayName: rec.displayName || prettyCreatorName(raw), channelId: rec.channelId || "", videos: rec.videos.slice(0, 30), cached: true };
  }

  /* 3. Resolve channelId + displayName ONCE permanently (1 unit) if we don't have it yet */
  let channelId = (rec && rec.channelId) || (/^UC[\w-]{22}$/.test(raw) ? raw : "");
  let displayName = (rec && rec.displayName) || prettyCreatorName(raw);
  if (!channelId) {
    const resolved = await resolveChannelOnce(raw, bestSampleVid, env);
    if (resolved) {
      channelId = resolved.channelId;
      if (resolved.displayName) displayName = resolved.displayName;
    }
  }

  /* 4. Fetch fresh uploads via FREE YouTube RSS (0 API quota!) */
  let rssVids = [];
  if (channelId) {
    const rss = await fetchChannelRss(channelId);
    if (rss) {
      if (rss.displayName) displayName = rss.displayName;
      rssVids = rss.videos || [];
    }
  }

  /* 5. Merge RSS + catalog (newest first, deduped, up to 30) */
  const merged = [];
  const seenM = new Set();
  for (const x of rssVids.concat(catMatches)) {
    if (!x || !x.v || seenM.has(x.v)) continue;
    seenM.add(x.v);
    merged.push({ v: x.v, t: x.t, a: displayName, ts: x.ts || 0 });
  }
  merged.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const finalVids = merged.slice(0, 30);

  const nextRec = { key, displayName, channelId, sampleVid: bestSampleVid, videos: finalVids, rssUpdatedAt: now };
  await st.put(storeKey, nextRec);
  const meta = (await st.get("creator_index_meta")) || { keys: [] };
  if (!meta.keys.includes(key)) {
    meta.keys.push(key);
    meta.updatedAt = now;
    await st.put("creator_index_meta", meta);
  }
  return { ok: true, displayName, channelId, videos: finalVids, cached: false };
}

/* Cron batch refresh: groups catalog creators at 0 cost, resolves up to 50 new channelIds in 1 batched videos.list call (1 unit total!), then refreshes up to 15 creators via FREE YouTube RSS (0 units!). */
export async function refreshCreatorIndexCron(env, st, catalogItems, maxRss = 15) {
  const byKey = new Map();
  for (const x of (catalogItems || [])) {
    const name = String(x.author || x.a || x.channel || "").trim();
    const k = normCreatorKey(name);
    const v = x.vidId || x.v || x.id;
    if (!k || !v || !/^[\w-]{11}$/.test(v)) continue;
    if (!byKey.has(k)) byKey.set(k, { key: k, name, sampleVid: v, items: [] });
    const g = byKey.get(k);
    if (g.items.length < 30) {
      const item = { v, t: cleanTitle(x.title || x.t || ""), a: name, ts: Number(x.ts || x.addedAt || 0) || 0 };
      if (isAllowedCreatorVideo(item)) g.items.push(item);
    }
  }

  const now = Date.now();
  const needResolve = [];
  const needRss = [];
  const allKeys = [...byKey.keys()];
  const meta = (await st.get("creator_index_meta")) || { keys: [] };
  const metaSet = new Set(meta.keys || []);

  for (const k of allKeys) {
    metaSet.add(k);
    const rec = await st.get("creator:" + k);
    const g = byKey.get(k);
    if (!rec) {
      await st.put("creator:" + k, { key: k, displayName: prettyCreatorName(g.name), channelId: "", sampleVid: g.sampleVid, videos: g.items, rssUpdatedAt: 0 });
      needResolve.push(g);
    } else if (!rec.channelId && g.sampleVid) {
      needResolve.push(g);
    } else if (rec.channelId && (now - (rec.rssUpdatedAt || 0)) >= RSS_TTL_MS) {
      needRss.push({ rec, g });
    }
  }

  let quotaUsed = 0;
  if (needResolve.length && env && env.YOUTUBE_API_KEY) {
    const batch = needResolve.slice(0, 50);
    const ids = batch.map(g => g.sampleVid).join(",");
    try {
      const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet&id=" + encodeURIComponent(ids) + "&key=" + encodeURIComponent(env.YOUTUBE_API_KEY));
      quotaUsed += 1;
      const d = r.ok ? await r.json() : null;
      const byVid = new Map();
      for (const it of ((d && d.items) || [])) {
        if (it.id && it.snippet && it.snippet.channelId) byVid.set(it.id, { channelId: it.snippet.channelId, displayName: it.snippet.channelTitle });
      }
      for (const g of batch) {
        const hit = byVid.get(g.sampleVid);
        if (!hit) continue;
        const rec = (await st.get("creator:" + g.key)) || { key: g.key, videos: g.items };
        rec.channelId = hit.channelId;
        if (hit.displayName) rec.displayName = hit.displayName;
        await st.put("creator:" + g.key, rec);
        needRss.push({ rec, g });
      }
    } catch {}
  }

  let rssRefreshed = 0;
  for (const { rec, g } of needRss.slice(0, maxRss)) {
    const rss = await fetchChannelRss(rec.channelId);
    if (rss) {
      if (rss.displayName) rec.displayName = rss.displayName;
      const seen = new Set();
      const merged = [];
      for (const x of (rss.videos || []).concat(g ? g.items : [], rec.videos || [])) {
        if (!x || !x.v || seen.has(x.v)) continue;
        seen.add(x.v);
        merged.push({ v: x.v, t: x.t, a: rec.displayName, ts: x.ts || 0 });
      }
      merged.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      rec.videos = merged.slice(0, 30);
      rec.rssUpdatedAt = Date.now();
      await st.put("creator:" + rec.key, rec);
      rssRefreshed++;
    }
    await new Promise(r => setTimeout(r, 120));
  }

  meta.keys = [...metaSet];
  meta.updatedAt = Date.now();
  meta.lastCron = { totalCreators: meta.keys.length, resolvedBatch: Math.min(needResolve.length, 50), rssRefreshed, quotaUsed };
  await st.put("creator_index_meta", meta);
  return meta.lastCron;
}
