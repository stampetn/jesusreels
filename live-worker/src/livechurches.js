/* livechurches.js - Zero-quota Live Church discovery + "Live Event -> Finished Replay -> Auto-Sliced Series + Shorts" pipeline.
 * 100% free on Cloudflare Workers:
 *   - GET /watch/api/live-churches (5-min edge cache, zero YouTube API key): discovers real local churches streaming live right now,
 *     and records top real church/event video IDs in WatchHub DO under "live:tracked" (capped at 30).
 *   - Every 6-hour cron: processTrackedReplays() probes up to 5 tracked live IDs (older than 2h); once a live stream finishes
 *     and becomes a replay VOD (>= 5 min), it auto-slices it into a fresh multi-part JesusReels Series (skipping pre-service
 *     countdown/announcements on >= 25 min services) and publishes it straight to the Series + Reels clips feed. */

import { AI_MUSIC_RE, AI_SLOP_RE, keywordGate, pickVerse } from "./ingest.js";
import { hasYtApiKey, ytVideosBatch, ytPlaylistLatest } from "./ytapi.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";

/* Curated, verified high-production English/US & global churches and ministries (Spotlighted / Featured Live tier) */
export const VERIFIED_LIVE_CHURCHES = [
  { id: "UCIQqvZbHSwX0yKNVK1MyYjQ", name: "Elevation Church", handle: "@elevationchurch" },
  { id: "UCoDt562cJaageYU-LYKt4Pw", name: "Life.Church", handle: "@life.church" },
  { id: "UCzT4tQfAZEsm_yMql_10dpg", name: "Passion City Church", handle: "@passioncitychurch" },
  { id: "UCp9pxqv-oMY1a6axT6mHcew", name: "Harvest Christian Fellowship", handle: "@GregLaurie" },
  { id: "UCgS2kskDIvTyzKKJzkhivxw", name: "Cornerstone Chapel", handle: "@cornerstonechpl" },
  { id: "UC9xyH73AqOOckOIJzCCxVkg", name: "Calvary Chapel Chino Hills", handle: "@CalvaryChapelChinoHills" },
  { id: "UCYv-siSKd3Gn9IsliO95gIw", name: "Transformation Church", handle: "@wearetransformation" },
  { id: "UCkvTYtzvEDc7i0ATeWC-wHg", name: "Saddleback Church", handle: "@saddlebackchurch" },
  { id: "UCCXeH0YaG1FgC5a3Ueie-EA", name: "Bethel Church", handle: "@bethel_online" },
  { id: "UCNEjnooRRpudDeiHKKqWVNA", name: "Gateway Church", handle: "@gatewaychurchtv" },
  { id: "UCanf8eFDdZZhkfDmYGWdoAQ", name: "Fresh Life Church", handle: "@freshlifechurch" },
  { id: "UCKfYGS9fbZ7X5FCEpyZKGFw", name: "Red Rocks Church", handle: "@redrockschurchyt" },
  { id: "UCneKpMu9SFGlt2usTdAI75A", name: "Grace Community Church", handle: "@gracetoyou" },
  { id: "UCmfT0wt28Nlx22DU9cVgRyQ", name: "Mark Barclay Ministries", handle: "@marktbarclay" }
];

export const PH_LIVE_CHURCHES = [
  { id: "UCF1Wrrlls2ioQyn5WG-_nIQ", name: "Christ's Commission Fellowship (CCF)", handle: "@ccfmaintv", ph: true },
  { id: "UC5U5wofi9KAbuJmJ4miUjPw", name: "The Feast (Feast TV)", handle: "@feasttvofficial", ph: true }
];
const EN_SUNDAY_SEED = [
  { id: "4y3de2UjxuY", title: "Bethel Church Service | Kris Vallotton Sermon | Worship with Haley Kennedy, Aubree Archibeck", author: "Bethel Church", channelId: "UCCXeH0YaG1FgC5a3Ueie-EA", published: "2026-12-14T04:49:54Z", durationSec: 9756 },
  { id: "qdo0p40xf5s", title: "Bethel Church Service | Hayley Braun Sermon | Worship with David Funk, Eliza Osborne", author: "Bethel Church", channelId: "UCCXeH0YaG1FgC5a3Ueie-EA", published: "2026-12-13T20:48:37Z", durationSec: 8075 },
  { id: "INWVA2GTAHU", title: "Bethel Church Service | Kris Vallotton Sermon | Worship with Peter Mattis, Leah Valenzuela", author: "Bethel Church", channelId: "UCCXeH0YaG1FgC5a3Ueie-EA", published: "2026-12-06T20:46:56Z", durationSec: 8012 }
];
/* TA-71 (?v=1218z): verified Bradford Church Cebu (Cebuano Worship) + Knox UMC PH (Ilocano Worship Service) full Sunday services (seed; the 6-hour cron adds newer ones). */
const DIALECT_SUNDAY_SEED = [{"id": "YWJ8m7i6Je8", "title": "PART 3: The VICTORY PROCLAIMED l Cebuano Worship l December 13, 2026, 10:15AM", "author": "Bradford Church Cebu", "channelId": "UCgNWS4cVfBUHAcwWKMcGaDA", "published": "2026-12-13T00:00:00Z", "durationSec": 6733, "dialect": "bisaya", "label": "Cebuano", "ph": true}, {"id": "vzbvNwmEYo8", "title": "PART 2. THE VICTORY PROPHESIED l Cebuano Worship l December 6, 2026, 10:15AM", "author": "Bradford Church Cebu", "channelId": "UCgNWS4cVfBUHAcwWKMcGaDA", "published": "2026-12-06T00:00:00Z", "durationSec": 7274, "dialect": "bisaya", "label": "Cebuano", "ph": true}, {"id": "Frva_WOaXzg", "title": "PART 1. THE VICTORY OF CHRISTMAS PROMISED l Cebuano Worship l November 29, 2026, 10:15AM", "author": "Bradford Church Cebu", "channelId": "UCgNWS4cVfBUHAcwWKMcGaDA", "published": "2026-11-29T00:00:00Z", "durationSec": 8469, "dialect": "bisaya", "label": "Cebuano", "ph": true}, {"id": "kgdWtC1fftE", "title": "PART 3: REJOICE IN CHRIST ABOVE ALL l Cebuano Worship l November 15, 2026, 10:15AM", "author": "Bradford Church Cebu", "channelId": "UCgNWS4cVfBUHAcwWKMcGaDA", "published": "2026-11-15T00:00:00Z", "durationSec": 7536, "dialect": "bisaya", "label": "Cebuano", "ph": true}, {"id": "A9Zd9BdWa1A", "title": "ILOCANO WORSHIP SERVICE | DECEMBER 13, 2026 | SUNDAY | 7:00 AM", "author": "Knox UMC PH", "channelId": "UCc5dwkO5318h26Jw8GLJ8LQ", "published": "2026-12-13T00:00:00Z", "durationSec": 6748, "dialect": "ilocano", "label": "Ilocano", "ph": true}, {"id": "w8-wIyJ9u2g", "title": "ILOCANO WORSHIP SERVICE | DECEMBER 6, 2026 | SUNDAY | 7:00 AM", "author": "Knox UMC PH", "channelId": "UCc5dwkO5318h26Jw8GLJ8LQ", "published": "2026-12-06T00:00:00Z", "durationSec": 6964, "dialect": "ilocano", "label": "Ilocano", "ph": true}, {"id": "n13DsV3xQpg", "title": "ILOCANO WORSHIP SERVICE | NOVEMBER 29, 2026 | SUNDAY | 7:00 AM", "author": "Knox UMC PH", "channelId": "UCc5dwkO5318h26Jw8GLJ8LQ", "published": "2026-11-29T00:00:00Z", "durationSec": 7497, "dialect": "ilocano", "label": "Ilocano", "ph": true}];
const PH_SUNDAY_SEED = [
  { id: "sNhv3eHrS6M", title: "Be Ready For His Coming | Paul Tan-Chi | December 13, 2026", author: "Christ's Commission Fellowship (CCF)", channelId: "UCF1Wrrlls2ioQyn5WG-_nIQ", published: "2026-12-13T00:00:00Z", durationSec: 3480 },
  { id: "4p0sksDZIFc", title: "The Feast | 9:00 AM | 13 December 2026", author: "The Feast (Feast TV)", channelId: "UC5U5wofi9KAbuJmJ4miUjPw", published: "2026-12-13T00:00:00Z", durationSec: 10886 }
];

const MAX_REPLAY_AGE_MS = 30 * 86400000;
const MIN_REPLAY_DURATION_SEC = 1200; /* 20+ minutes: real full Sunday services/sermons only */
const REPLAY_SKIP_RE = /(?:#shorts\b|\bshorts?\b|\bpromo\b|\btrailer\b|\bteaser\b|\blimited time offer\b|\bdvd\b|\bpopup\b|\bpop-?up\b|\bhighlight\b|\bclip\b|\bannouncement\b|\bwelcome video\b|\binvite\b|\b20(?:0[5-9]|1\d|2[0-3])\b)/i;

function isRecentEnough(iso) {
  const ts = Date.parse(String(iso || ""));
  if (!ts || Number.isNaN(ts)) return false;
  return (Date.now() - ts) <= MAX_REPLAY_AGE_MS && (Date.now() - ts) >= -86400000;
}

const VERIFIED_IDS = new Set(VERIFIED_LIVE_CHURCHES.map((c) => c.id));

const MORE_LIVE_QUERIES = [
  "church service live",
  "christian worship night live"
];

/* Exclude fake/rerun/recorded/24-7 streams, offering-ticker reruns, lo-fi radio, news, politics, gaming, AI music farms */
export const FAKE_RERUN_LIVE_RE = /(?:\blive\s+recorded\b|\brecorded\s+(?:service|live|stream|broadcast|sermon)\b|\bpre-?recorded\b|\bre-?broadcast(?:ing)?\b|\b24\s*\/\s*7\b|\b24x7\b|\b24\s*hours?\b|\b24\s*hrs?\b|\bnon-?stop\b|\bloop(?:ed|ing)?\b|\bre-?run\b|\breplay\s+stream\b|\bm-?pesa\b|\blipa\s+na\b|\bpaybill\b|\btill\s+number\b|\bworld\s+evangelism\s+tv\b|\boffering\s+ticker\b|\bseed\s+sowing\b|\bgcash\b|\bcash\s*app\b|\bencore\s+(?:service|broadcast)\b|\bprophet(?:ess)?\b.*\b(?:deliverance|fire|m-?pesa|paybill)\b)/i;

export const NON_CHURCH_LIVE_RE = /\b(24\/7|24x7|24 hours?|24hrs?|lo-?fi|beats to|study music|sleep music|relaxing music|ambient|chill beats|soaking music|background music|piano music|instrumental music|instrumentals|radio station|christian radio|live news|breaking news|fox news|cnn|msnbc|politics?|election|trump|biden|gaming|minecraft|fortnite|roblox|nfl|nba|soccer|football|crypto|bitcoin|stock market|webcam|traffic cam|weather cam|cat cam|dog cam|asmr|karaoke|non-?stop|nonstop|meditation music|healing frequencies|432 ?hz|528 ?hz|binaural|suno|udio|top \d+ christian|best (morning |evening )?worship songs|songs with lyrics|worship playlist|non-?stop worship|continuous worship|worship mix 202\d|morning worship songs 202\d|christian music playlist|enchanting peaceful|mercy worship|light of worship|soaking worship|gentle piano|instrumental worship|crackling fireplace|fireplace sounds|cozy christmas|warfare worship|worship songs for prayer|daily warfare|calm my soul|quiet presence|soulful worship|midnight prayer loop|healing prayer music)\b/i;

/* Keep Live strictly English/global (exclude non-English / Tagalog / Filipino / Spanish / Portuguese / French-only titles) */
const NON_ENGLISH_LIVE_RE = /\b(tagalog|filipino|pinoy|pilipinas|philippines|manila|cebu|davao|iglesia|panginoon|diyos|simbahan|misa|en vivo|culto ao vivo|ao vivo|iglesia en vivo|predicacion|directo|culte en direct|messe en direct)\b/i;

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

export function isRealChurchLive(item) {
  const hay = (item.title || "") + " " + (item.author || "");
  if (!item.id || !/^[\w-]{11}$/.test(item.id)) return false;
  if (AI_MUSIC_RE.test(hay) || AI_SLOP_RE.test(hay)) return false;
  if (FAKE_RERUN_LIVE_RE.test(hay) || NON_CHURCH_LIVE_RE.test(hay)) return false;
  if (NON_ENGLISH_LIVE_RE.test(hay)) return false;
  /* Require mostly ASCII/English characters so non-English foreign broadcasts don't slip in */
  const letters = hay.replace(/[^\p{L}]/gu, "");
  const ascii = hay.replace(/[^a-zA-Z]/g, "");
  if (letters.length > 6 && ascii.length / letters.length < 0.75) return false;
  if (!item.verified && !CHURCH_SIGNAL_RE.test(hay)) return false;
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
          out.push({ id, title, author, channelId, viewers, featured: VERIFIED_IDS.has(channelId), verified: VERIFIED_IDS.has(channelId), thumb: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg" });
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

async function checkChurchLive(ch) {
  try {
    const cid = ch.id || ch.channelId || "";
    const base = cid
      ? "https://www.youtube.com/channel/" + encodeURIComponent(cid) + "/live"
      : (ch.handle ? "https://www.youtube.com/" + encodeURIComponent(ch.handle) + "/live" : "");
    if (!base) return null;
    const r = await fetch(base, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }, redirect: "follow" });
    if (!r.ok) return null;
    const html = await r.text();
    if (!/"isLiveNow"\s*:\s*true/.test(html)) return null;
    const id = (html.match(/"videoId"\s*:\s*"([\w-]{11})"/) || [])[1];
    if (!id) return null;
    const title = decodeEntities((html.match(/"title"\s*:\s*"([^"]{2,160})"/) || [])[1] || ch.name || "Live Church Service");
    const author = ch.name || decodeEntities((html.match(/"author"\s*:\s*"([^"]{2,80})"/) || [])[1] || "");
    const vcMatch = html.match(/"concurrentViewers"\s*:\s*"(\d+)"/) || html.match(/"viewCount"\s*:\s*"(\d+)"/);
    const viewers = vcMatch ? parseInt(vcMatch[1], 10) : 0;
    const item = { id, title, author, channelId: cid, viewers, featured: true, verified: true, submitted: !!ch.submitted, thumb: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg" };
    return isRealChurchLive(item) ? item : null;
  } catch {
    return null;
  }
}

async function fetchLatestVerifiedReplay(ch, env) {
  const cands = [];
  /* Hybrid API v3 path: cheap playlistItems.list (1 unit) when key is available */
  if (hasYtApiKey(env)) {
    const items = await ytPlaylistLatest(env, ch.id, 10);
    if (items && items.length) {
      for (const it of items) {
        if (!it.id || !it.title) continue;
        if (!isRecentEnough(it.publishedAt)) continue;
        if (REPLAY_SKIP_RE.test(it.title) || FAKE_RERUN_LIVE_RE.test(it.title) || NON_ENGLISH_LIVE_RE.test(it.title)) continue;
        cands.push({
          id: it.id,
          title: it.title,
          author: ch.name,
          channelId: ch.id,
          published: it.publishedAt,
          replay: true,
          featured: true,
          verified: true,
          thumb: "https://i.ytimg.com/vi/" + it.id + "/mqdefault.jpg"
        });
      }
      return cands;
    }
  }
  /* Free RSS fallback: strictly require published within last 30 days + skip promos/shorts/clips */
  try {
    const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(ch.id), {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }
    });
    if (!r.ok) return [];
    const xml = await r.text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 10);
    for (const m of entries) {
      const e = m[1];
      const link = (e.match(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/) || [])[1] || "";
      if (/\/shorts\//i.test(link)) continue; /* TA-64: skip YouTube Shorts so we get real Sunday services */
      const id = (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
      const title = decodeEntities((e.match(/<title>([^<]+)<\/title>/) || [])[1] || "").slice(0, 140);
      const published = (e.match(/<published>([^<]+)<\/published>/) || [])[1] || "";
      if (!id || !title) continue;
      if (!isRecentEnough(published)) continue;
      if (REPLAY_SKIP_RE.test(title) || FAKE_RERUN_LIVE_RE.test(title) || NON_ENGLISH_LIVE_RE.test(title)) continue;
      cands.push({
        id,
        title,
        author: ch.name,
        channelId: ch.id,
        published,
        replay: true,
        featured: true,
        verified: true,
        thumb: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg"
      });
    }
    return cands;
  } catch {
    return [];
  }
}

export async function discoverLiveChurches(env, opts = {}) {
  /* Tier 1 (Spotlighted / Featured Live): check our curated verified high-production English/US & global churches + submitted churches */
  let subs = [];
  try {
    if (env && env.WATCH) {
      const sr = await doCall(env, "series/get", { keys: ["churchsubs"] });
      subs = Array.isArray(sr?.values?.churchsubs) ? sr.values.churchsubs.slice(0, 2).map((s) => Object.assign({ submitted: true }, s)) : [];
    }
  } catch {}

  /* Stay well within Workers subrequest cap: check 10 verified churches for live status, 6 for latest Sunday replays, + 2 secondary live queries */
  const slot = Math.floor(Date.now() / (15 * 60000));
  const rotatedVerified = VERIFIED_LIVE_CHURCHES.slice(slot % VERIFIED_LIVE_CHURCHES.length)
    .concat(VERIFIED_LIVE_CHURCHES.slice(0, slot % VERIFIED_LIVE_CHURCHES.length));
  /* TA-64: Strictly allowlist-only Live (verified churches + approved submitted churches; zero unverified YouTube search streams) */
  const liveTargets = subs.concat(rotatedVerified.slice(0, 10));
  const replayTargets = rotatedVerified.slice(0, 12);

  const useApi = hasYtApiKey(env);
  const [verifiedChecked, replayCandLists] = await Promise.all([
    Promise.all(liveTargets.map(checkChurchLive)),
    Promise.all(replayTargets.map((ch) => fetchLatestVerifiedReplay(ch, env)))
  ]);

  /* Collect strictly allowlisted live candidates */
  const rawFeatured = [], rawMore = [], seenLive = new Set();
  for (const it of verifiedChecked) {
    if (it && it.id && !seenLive.has(it.id) && isRealChurchLive(it)) {
      seenLive.add(it.id);
      rawFeatured.push(it);
    }
  }

  /* Gather top 3 recent replay candidates per verified church so duration filtering finds a true >= 20 min Sunday service */
  const replayPool = [];
  for (const list of replayCandLists) {
    if (Array.isArray(list)) {
      for (const c of list.slice(0, 6)) replayPool.push(c);
    }
  }

  let featured = rawFeatured, moreLive = rawMore, replays = [];
  if (useApi) {
    /* ONE batched videos.list call (1 quota unit for up to 50 IDs!) verifies live status, real viewers, and replay duration */
    const allIds = [...new Set(
      rawFeatured.map((x) => x.id)
        .concat(rawMore.map((x) => x.id))
        .concat(replayPool.map((x) => x.id))
    )].slice(0, 80);
    const metaMap = await ytVideosBatch(env, allIds);
    if (metaMap) {
      const enrichLive = (it) => {
        const m = metaMap.get(it.id);
        if (!m || !m.isLiveNow || !m.embeddable || m.actualEndTime) return null;
        return Object.assign({}, it, {
          title: m.title || it.title,
          viewers: m.concurrentViewers || it.viewers || 0,
          actualStartTime: m.actualStartTime || "",
          thumb: "https://i.ytimg.com/vi/" + it.id + "/mqdefault.jpg",
          apiVerified: true
        });
      };
      featured = rawFeatured.map(enrichLive).filter(Boolean);
      moreLive = rawMore.map(enrichLive).filter(Boolean);
      const seenCh = new Set(), seenRep = new Set(featured.concat(moreLive).map((x) => x.id));
      for (const c of replayPool) {
        if (seenCh.has(c.channelId) || seenRep.has(c.id)) continue;
        const m = metaMap.get(c.id);
        if (!m || !m.embeddable || m.isLiveNow) continue;
        if (!isRecentEnough(m.publishedAt || c.published)) continue;
        if ((m.durationSec || 0) < MIN_REPLAY_DURATION_SEC) continue;
        seenCh.add(c.channelId);
        seenRep.add(c.id);
        replays.push(Object.assign({}, c, {
          title: m.title || c.title,
          published: m.publishedAt || c.published,
          durationSec: m.durationSec,
          thumb: "https://i.ytimg.com/vi/" + c.id + "/mqdefault.jpg",
          apiVerified: true
        }));
      }
    }
  }

  /* TA-64: Free fallback for replays when API key is absent (or returned null):
   * RSS already filtered out /shorts/ and promos; verify each verified church's latest non-Short upload via YouTube oEmbed
   * (confirms public, embeddable, and 16:9 landscape; never bot-blocked on Cloudflare Workers). */
  if (!replays.length && replayPool.length) {
    const byChurch = new Map();
    for (const c of replayPool) {
      if (!byChurch.has(c.channelId)) byChurch.set(c.channelId, []);
      byChurch.get(c.channelId).push(c);
    }
    const oembedCheck = async (vid) => {
      try {
        const r = await fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + vid) + "&format=json", { headers: { "User-Agent": UA } });
        if (!r.ok) return null;
        const j = await r.json();
        return { ok: true, width: j.width || 0, height: j.height || 0, title: j.title || "" };
      } catch { return null; }
    };
    const firstBatch = [...byChurch.values()].map((arr) => arr[0]).slice(0, 10);
    const checked = await Promise.all(firstBatch.map((c) => oembedCheck(c.id)));
    const seenRep = new Set(featured.map((x) => x.id));
    for (let i = 0; i < firstBatch.length; i++) {
      const c = firstBatch[i], oe = checked[i];
      if (!c || seenRep.has(c.id)) continue;
      if (oe && oe.ok && (!oe.height || oe.width >= oe.height)) {
        seenRep.add(c.id);
        replays.push(Object.assign({}, c, { title: oe.title || c.title, verified: true, replay: true }));
      }
    }
    /* Sort newest Sunday service first */
    replays.sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0));
  }

  featured.sort((a, b) => (b.viewers | 0) - (a.viewers | 0));
  moreLive.sort((a, b) => (b.viewers | 0) - (a.viewers | 0));

  const featuredOut = featured.slice(0, 12);
  const moreOut = moreLive.slice(0, 12);
  /* TA-69 (?v=1218x): verified Philippine churches (allowlist only): CCF + The Feast full Sunday services.
     Seed replays below were verified (embeddable, public, US+PH, oEmbed 200, >= 45 min). The 6-hour cron adds newer ones. */
  let phReplays = PH_SUNDAY_SEED.slice();
  try {
    if (env && env.WATCH) {
      const fp = await doCall(env, "series/get", { keys: ["filipino:pack"] });
      const cronPh = fp?.values?.["filipino:pack"]?.churches;
      if (Array.isArray(cronPh) && cronPh.length) phReplays = cronPh.concat(phReplays);
    }
  } catch {}
  const phSeen = new Set(replays.map((x) => x.id));
  const phOut = [];
  for (const x of phReplays) {
    if (!x || !x.id || phSeen.has(x.id) || FAKE_RERUN_LIVE_RE.test(x.title || "")) continue;
    phSeen.add(x.id); phOut.push(Object.assign({ replay: true, verified: true, featured: true, ph: true, thumb: "https://i.ytimg.com/vi/" + x.id + "/mqdefault.jpg" }, x, { id: x.id }));
  }
  phOut.sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0));
  for (const x of DIALECT_SUNDAY_SEED) {   /* TA-71 */
    if (!x || !x.id || phSeen.has(x.id) || FAKE_RERUN_LIVE_RE.test(x.title || "")) continue;
    phSeen.add(x.id); phOut.push(Object.assign({ replay: true, verified: true, featured: true, ph: true, thumb: "https://i.ytimg.com/vi/" + x.id + "/mqdefault.jpg" }, x));
  }
  phOut.sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0));
  /* TA-71 (?v=1218z): English Sunday fallback. When YouTube RSS is down for the US/global allowlist, keep default Live English-first
     with verified full Bethel Church Sunday services (embeddable, public, oEmbed 200, 2h+ full services) instead of an empty list. */
  const enSeed = replays.length ? [] : EN_SUNDAY_SEED.map((x) => Object.assign({ replay: true, verified: true, featured: true, seedFallback: true, thumb: "https://i.ytimg.com/vi/" + x.id + "/mqdefault.jpg" }, x)).filter((x) => isRecentEnough(x.published));
  const replaysOut = phOut.slice(0, 8).concat(replays.length ? replays : enSeed).slice(0, 20);

  /* Record top real live IDs into WatchHub DO for the Live -> Replay -> Auto-Sliced Series pipeline */
  const trackPool = featuredOut.concat(moreOut).slice(0, 10);
  if (trackPool.length && env && env.WATCH && !opts.skipTrack) {
    try {
      await doCall(env, "live/track", {
        items: trackPool.map((x) => ({
          id: x.id,
          title: x.title,
          author: x.author,
          channelId: x.channelId || "",
          seenAt: Date.now()
        }))
      });
    } catch {}
  }

  return {
    ok: true,
    apiMode: useApi ? "hybrid_v3" : "free_fallback",
    updatedAt: Date.now(),
    count: featuredOut.length,
    live: featuredOut,
    featured: featuredOut,
    moreLive: moreOut,
    replays: replaysOut
  };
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
    poster: "https://i.ytimg.com/vi/" + meta.id + "/mqdefault.jpg",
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
