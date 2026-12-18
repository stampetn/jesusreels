/* ytapi.js - Quota-smart YouTube Data API v3 helper with automatic free fallback.
 * Stays well under the 10,000 free units/day quota:
 *   - videos.list:        1 unit for up to 50 video IDs
 *   - playlistItems.list: 1 unit per channel uploads playlist (UC... -> UU...)
 *   - search.list:        100 units (used sparingly, edge-cached 60 min)
 * Never logs or exposes env.YOUTUBE_API_KEY. Returns null on missing key / quota / network error. */

const YT_API_BASE = "https://www.googleapis.com/youtube/v3";

export function parseIsoDuration(iso) {
  const m = String(iso || "").match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  return (parseInt(m[1] || "0", 10) * 3600) + (parseInt(m[2] || "0", 10) * 60) + parseInt(m[3] || "0", 10);
}

export function hasYtApiKey(env) {
  return !!(env && typeof env.YOUTUBE_API_KEY === "string" && env.YOUTUBE_API_KEY.trim().length > 10);
}

async function ytGet(env, endpoint, params) {
  if (!hasYtApiKey(env)) return null;
  const qs = new URLSearchParams(params);
  qs.set("key", env.YOUTUBE_API_KEY.trim());
  try {
    const r = await fetch(YT_API_BASE + "/" + endpoint + "?" + qs.toString(), {
      headers: { "Accept": "application/json" }
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

/* Batch-fetch up to 50 video IDs per 1 quota unit */
export async function ytVideosBatch(env, ids) {
  if (!hasYtApiKey(env) || !Array.isArray(ids) || !ids.length) return null;
  const clean = [...new Set(ids.filter((id) => /^[\w-]{11}$/.test(String(id || ""))))];
  if (!clean.length) return new Map();
  const out = new Map();
  for (let i = 0; i < clean.length; i += 50) {
    const chunk = clean.slice(i, i + 50);
    const data = await ytGet(env, "videos", {
      part: "snippet,contentDetails,liveStreamingDetails,status",
      id: chunk.join(",")
    });
    if (!data || !Array.isArray(data.items)) return i === 0 ? null : out;
    for (const it of data.items) {
      const sn = it.snippet || {};
      const cd = it.contentDetails || {};
      const ls = it.liveStreamingDetails || {};
      const st = it.status || {};
      const isLiveNow = sn.liveBroadcastContent === "live" || (!!ls.actualStartTime && !ls.actualEndTime);
      const viewers = ls.concurrentViewers ? parseInt(ls.concurrentViewers, 10) || 0 : 0;
      out.set(it.id, {
        id: it.id,
        title: String(sn.title || "").slice(0, 160),
        author: String(sn.channelTitle || "").slice(0, 80),
        channelId: String(sn.channelId || ""),
        publishedAt: String(sn.publishedAt || ""),
        durationSec: parseIsoDuration(cd.duration),
        liveBroadcastContent: String(sn.liveBroadcastContent || "none"),
        isLiveNow,
        concurrentViewers: viewers,
        actualStartTime: ls.actualStartTime || "",
        actualEndTime: ls.actualEndTime || "",
        embeddable: st.embeddable !== false && st.privacyStatus !== "private",
        thumb: "https://i.ytimg.com/vi/" + it.id + "/mqdefault.jpg"
      });
    }
  }
  return out;
}

/* Fetch latest uploads from a channel's uploads playlist (UC... -> UU...) for 1 quota unit */
export async function ytPlaylistLatest(env, channelId, maxResults = 8) {
  if (!hasYtApiKey(env) || !/^UC[\w-]{22}$/.test(String(channelId || ""))) return null;
  const uploadsId = "UU" + channelId.slice(2);
  const data = await ytGet(env, "playlistItems", {
    part: "snippet,contentDetails",
    playlistId: uploadsId,
    maxResults: String(Math.max(1, Math.min(20, maxResults | 0)))
  });
  if (!data || !Array.isArray(data.items)) return null;
  const out = [];
  for (const it of data.items) {
    const sn = it.snippet || {};
    const cd = it.contentDetails || {};
    const id = cd.videoId || (sn.resourceId && sn.resourceId.videoId) || "";
    if (!/^[\w-]{11}$/.test(id)) continue;
    out.push({
      id,
      title: String(sn.title || "").slice(0, 160),
      author: String(sn.videoOwnerChannelTitle || sn.channelTitle || "").slice(0, 80),
      channelId: String(sn.videoOwnerChannelId || sn.channelId || channelId),
      publishedAt: String(cd.videoPublishedAt || sn.publishedAt || ""),
      thumb: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg"
    });
  }
  return out;
}

/* Hybrid search.list (100 units — caller MUST edge-cache for 30-60 min!) */
export async function ytSearchHybrid(env, q, opts = {}) {
  if (!hasYtApiKey(env)) return null;
  const params = {
    part: "snippet",
    type: "video",
    q: String(q || "").slice(0, 100),
    maxResults: String(Math.max(1, Math.min(20, opts.maxResults || 12))),
    safeSearch: "strict",
    relevanceLanguage: "en",
    videoEmbeddable: "true"
  };
  if (opts.videoDuration) params.videoDuration = opts.videoDuration;
  if (opts.eventType) params.eventType = opts.eventType;
  const data = await ytGet(env, "search", params);
  if (!data || !Array.isArray(data.items)) return null;
  const out = [];
  for (const it of data.items) {
    const id = it && it.id && it.id.videoId;
    const sn = it && it.snippet || {};
    if (!/^[\w-]{11}$/.test(String(id || ""))) continue;
    out.push({
      vidId: id,
      title: String(sn.title || "").slice(0, 160),
      creator: String(sn.channelTitle || "").slice(0, 80),
      channelId: String(sn.channelId || ""),
      publishedAt: String(sn.publishedAt || "")
    });
  }
  return out;
}
