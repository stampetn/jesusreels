/* filipino.js - TA-69 (?v=1218x): Full Filipino Pack automatic refresh on the free 6-hour Cloudflare crons.
 * Pulls the latest uploads (free YouTube RSS, playlistItems fallback) from verified official PH channels, guards each candidate
 * (attack.js, AI slop/music filters, embeddable + public + not region-blocked in US/PH via videos.list, oEmbed 200, 16:9),
 * and stores accepted NEW items in the WatchHub DO under "filipino:pack". The app merges them into:
 *   - Filipino Real-Life Stories (Adult Series shelf only, shelfOnly)
 *   - Tagalog Worship (Music tab, Adult & Teen)
 *   - Superbook Tagalog (Kids Series only)
 *   - PH Sunday replays (Live tab, allowlisted churches, full Sunday services only)
 */
import { isAttackOrDramaVideo } from "./attack.js";
import { AI_MUSIC_RE, AI_SLOP_RE } from "./ingest.js";
import { hasYtApiKey, ytVideosBatch } from "./ytapi.js";
import { FAKE_RERUN_LIVE_RE } from "./livechurches.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";
export const FILIPINO_KEY = "filipino:pack";

export const FILIPINO_SOURCES = {
  stories: [{ id: "UCdNOvV39P0nKauDRmzBFBTQ", name: "CBN Asia" }],
  music: [
    { id: "UCJwUUYlyEL4RwhpSaWV9EaA", name: "Victory Worship" },
    { id: "UCtc2DGnw1jdvLoV1v7aZXUA", name: "Malayang Pilipino" },
    { id: "UC-41daFrBBou8CAoaa7_6Ig", name: "Papuri! Singers", titleMust: /papuri/i }
  ],
  superbook: [{ id: "UCqUO3pkzFFe9vm3bhWKoawQ", name: "Batang Superbook" }],
  churches: [
    { id: "UCF1Wrrlls2ioQyn5WG-_nIQ", name: "Christ's Commission Fellowship (CCF)" },
    { id: "UC5U5wofi9KAbuJmJ4miUjPw", name: "The Feast (Feast TV)" }
  ]
};

/* Seed IDs already shipped in app/filipino-pack.json + app/dramas-movies.json (never re-add). */
const SEED_IDS = new Set("gxUFfs1CAb0 ELBHPh8fDw0 _Jl4oGjcouQ N0E8tXST-4E -_cDuCTbSQQ jmWJn9jmFbA jBKNi5wq3YU rKnMOD9jWMQ 5-ZawsLNvCc FsDYsGXPVds _aid9Xfaj4Y LCPAeb6_WiU hmuxJNsH4d0 mnRRjY8bFAE 5vrBSdkNuIw eQ1A5hMxKXM C-8Eb5FQrSk iC4feti0wB0 UOwQoiXFJDM g7uxpPOKJIA aiMTyxL7JxM WEkN1wv3KFQ SxLpymAhN60 Atawt9QFTE8 U6LBVrrZmEQ".split(" "));

const STORY_RE = /(700 club asia|testimon|#tscatestimonies|tanikala)/i;
const STORY_FULL_RE = /(full movie|full episode|story)/i;
const NOT_STORY_RE = /(trailer|teaser|clip|invite|thanks you|thanking|behind|official trailer|message|pray|tips|quick questions|get to know|recap|sneak)/i;
const MUSIC_SKIP_RE = /(paano|how to|tutorial|lesson|musician|gear|tips|sped up|8d audio|karaoke|instrumental|teaser|behind|tutorial|shorts|#shorts|update|out now|days to go|pre-save|blooper|conversation|devotional|devo|reaction|playlist|medley|album)/i;
const SB_FULL_RE = /superbook.*tagalog|tagalog.*superbook/i;
const SB_SKIP_RE = /(clip|trailer|recap|craft|song|jam|shorts|english|bisaya)/i;
const MONTH = "(january|february|march|april|may|june|july|august|september|october|november|december)";

function decodeEntities(s) {
  return String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

async function doCall(env, path, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do/" + path.replace(/^\//, ""), { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }));
  try { return await r.json(); } catch { return {}; }
}

async function latestUploads(env, ch) {
  try {
    let r = null;
    for (let a = 0; a < 3; a++) {   /* YouTube RSS intermittently answers 5xx from Workers; retry */
      r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + ch.id + (a ? "&r=" + a : ""), { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" } });
      if (r.ok) break;
    }
    if (r && r.ok) {
      const xml = await r.text();
      const items = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
        const e = m[1];
        return { v: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1], t: decodeEntities((e.match(/<title>([^<]+)<\/title>/) || [])[1] || ""), published: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || "", shorts: /\/shorts\//.test(e) };
      }).filter((x) => x.v);
      if (items.length) return { ok: true, via: "rss", items };
    }
  } catch {}
  if (hasYtApiKey(env)) {
    try {
      const r = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?" + new URLSearchParams({ part: "snippet,contentDetails", playlistId: "UU" + ch.id.slice(2), maxResults: "20", key: env.YOUTUBE_API_KEY || "" }));
      if (r.ok) {
        const d = await r.json();
        return { ok: true, via: "playlistItems", items: (d.items || []).map((it) => ({ v: (it.contentDetails && it.contentDetails.videoId) || (it.snippet.resourceId && it.snippet.resourceId.videoId), t: it.snippet.title || "", published: (it.contentDetails && it.contentDetails.videoPublishedAt) || it.snippet.publishedAt || "" })).filter((x) => x.v) };
      }
    } catch {}
  }
  return { ok: false, via: "none", items: [] };
}

async function oembedOk(v) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + v), { headers: { "User-Agent": UA } });
    if (!r.ok) return false;
    const j = await r.json();
    return !j.height || j.width >= j.height;   /* 16:9 landscape */
  } catch { return false; }
}

function laneOf(lane, ch, it) {
  const t = it.t || "";
  if (it.shorts) return false;
  if (isAttackOrDramaVideo(t, ch.name, ch.id, it.v)) return false;
  if (AI_SLOP_RE.test(t) || AI_MUSIC_RE.test(t)) return false;
  if (FAKE_RERUN_LIVE_RE.test(t)) return false;
  if (lane === "stories") return STORY_RE.test(t) && STORY_FULL_RE.test(t) && !NOT_STORY_RE.test(t);
  if (lane === "music") return !MUSIC_SKIP_RE.test(t) && (!ch.titleMust || ch.titleMust.test(t));
  if (lane === "superbook") return SB_FULL_RE.test(t) && /full|official hd/i.test(t) && !SB_SKIP_RE.test(t);
  if (lane === "churches") {
    if (/run through|pray o|fast track|truth stories|podcast|talk \d|special talk|conference|kids|reflection|devotional/i.test(t)) return false;
    if (ch.id === "UC5U5wofi9KAbuJmJ4miUjPw") return /^the feast\s*\|/i.test(t);
    return t.split("|").length >= 3 && new RegExp(MONTH + "\\s+\\d{1,2},?\\s+20\\d\\d\\s*$", "i").test(t.trim());
  }
  return false;
}

const MIN_SEC = { stories: 300, music: 120, superbook: 600, churches: 2700 };
const CAP = { stories: 12, music: 16, superbook: 12, churches: 6 };

export async function refreshFilipinoPack(env, opts = {}) {
  const started = Date.now();
  const prev = (await doCall(env, "series/get", { keys: [FILIPINO_KEY] }))?.values?.[FILIPINO_KEY] || {};
  const pack = { stories: prev.stories || [], music: prev.music || [], superbook: prev.superbook || [], churches: prev.churches || [] };
  const known = new Set([...SEED_IDS, ...[].concat(pack.stories, pack.music, pack.superbook, pack.churches).map((x) => x.v)]);
  const log = [];
  const cands = [];
  for (const lane of ["stories", "music", "superbook", "churches"]) {
    for (const ch of FILIPINO_SOURCES[lane]) {
      const up = await latestUploads(env, ch);
      let pass = 0;
      for (const it of up.items) {
        if (known.has(it.v) || cands.some((c) => c.it.v === it.v)) continue;
        if (!laneOf(lane, ch, it)) continue;
        pass++;
        cands.push({ lane, ch, it });
      }
      log.push({ lane, channel: ch.name, ok: up.ok, via: up.via, entries: up.items.length, candidates: pass });
    }
  }
  const meta = cands.length && hasYtApiKey(env) ? await ytVideosBatch(env, cands.map((c) => c.it.v)) : null;
  const added = { stories: 0, music: 0, superbook: 0, churches: 0 };
  const rejected = [];
  for (const c of cands) {
    const m = meta ? meta.get(c.it.v) : null;
    if (meta && (!m || !m.embeddable || m.isLiveNow)) { rejected.push({ v: c.it.v, why: "not_embeddable_or_missing" }); continue; }
    if (m && (m.durationSec || 0) < MIN_SEC[c.lane]) { rejected.push({ v: c.it.v, why: "too_short" }); continue; }
    if (!(await oembedOk(c.it.v))) { rejected.push({ v: c.it.v, why: "oembed_or_aspect" }); continue; }
    const title = (m && m.title) || c.it.t;
    const base = { v: c.it.v, published: (m && m.publishedAt) || c.it.published, durationSec: m ? m.durationSec : undefined, addedAt: Date.now(), cron: true };
    if (c.lane === "stories") pack.stories.unshift(Object.assign(base, { title: title.replace(/^CBN Asia\s*\|\s*/i, "").replace(/\s*\|.*$/, "").slice(0, 90), fullTitle: title, channel: "CBN Asia", summary: "A real-life Filipino story of faith from CBN Asia." }));
    else if (c.lane === "music") pack.music.unshift(Object.assign(base, { t: title, a: c.ch.name }));
    else if (c.lane === "superbook") pack.superbook.unshift(Object.assign(base, { t: title.replace(/^Batang Superbook\s*\|\s*/i, "").slice(0, 90) }));
    else pack.churches.unshift(Object.assign(base, { title, author: c.ch.name, channelId: c.ch.id, replay: true, verified: true, featured: true, ph: true, thumb: "https://i.ytimg.com/vi/" + c.it.v + "/mqdefault.jpg" }));
    added[c.lane]++;
  }
  const chByLane = { stories: FILIPINO_SOURCES.stories[0], superbook: FILIPINO_SOURCES.superbook[0] };
  const keep = (lane, x) => {
    const t = x.t || x.fullTitle || x.title || "";
    let ch = chByLane[lane] || FILIPINO_SOURCES[lane].find((c) => c.name === x.a || c.name === x.author || c.id === x.channelId) || FILIPINO_SOURCES[lane][0];
    if (lane === "music" && /papuri/i.test(t)) ch = FILIPINO_SOURCES.music[2];
    return laneOf(lane, ch, { v: x.v, t: t }) && !(x.durationSec && x.durationSec < MIN_SEC[lane]);
  };
  const normT = (x) => String(x.t || x.title || "").toLowerCase().replace(/\s*[-|]\s*(victory worship|dakila ep).*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
  for (const k of Object.keys(CAP)) {
    const seenT = new Set();
    pack[k] = pack[k].filter((x) => keep(k, x)).filter((x) => { const n = normT(x); if (seenT.has(n)) return false; seenT.add(n); return true; }).slice(0, CAP[k]);
  }
  pack.updatedAt = Date.now();
  pack.runs = (prev.runs || 0) + 1;
  pack.lastLog = log;
  await doCall(env, "series/put", { entries: { [FILIPINO_KEY]: pack } });
  return { ok: true, ms: Date.now() - started, apiMeta: !!meta, channels: log, candidates: cands.length, added, rejected, stored: { stories: pack.stories.length, music: pack.music.length, superbook: pack.superbook.length, churches: pack.churches.length }, updatedAt: pack.updatedAt, runs: pack.runs };
}

export async function getFilipinoPack(env) {
  const p = (await doCall(env, "series/get", { keys: [FILIPINO_KEY] }))?.values?.[FILIPINO_KEY] || null;
  if (!p) return { ok: true, stories: [], music: [], superbook: [], churches: [], dialects: { bisaya: [], ilocano: [], kapampangan: [] }, superbookBisaya: [], dialectChurches: [], updatedAt: 0, runs: 0 };
  return { ok: true, stories: p.stories || [], music: p.music || [], superbook: p.superbook || [], churches: p.churches || [], dialects: p.dialects || { bisaya: [], ilocano: [], kapampangan: [] }, superbookBisaya: p.superbookBisaya || [], dialectChurches: p.dialectChurches || [], updatedAt: p.updatedAt || 0, runs: p.runs || 0, lastLog: p.lastLog || [], dialectRuns: p.dialectRuns || 0, dialectLog: p.dialectLog || [] };
}

/* TA-71 (?v=1218z): Philippine dialects refresh (Bisaya, Ilocano) on the same free 6-hour crons.
 * Rotates through the verified official dialect channels (DIALECT_CHANNELS_PER_RUN per run to stay inside the subrequest budget),
 * applies lane/dialect title filters, attack + AI filters, duration minimums and oEmbed (public, embeddable, 16:9),
 * and stores accepted NEW items inside the same "filipino:pack" DO entry. The app merges them only into the World / PH views. */
export const DIALECT_SOURCES = [
  { id: "UCqUO3pkzFFe9vm3bhWKoawQ", name: "Batang Superbook", lane: "superbookBisaya", dialect: "bisaya" },
  { id: "UCgNWS4cVfBUHAcwWKMcGaDA", name: "Bradford Church Cebu", lane: "dialectChurches", dialect: "bisaya", label: "Cebuano" },
  { id: "UCc5dwkO5318h26Jw8GLJ8LQ", name: "Knox UMC PH", lane: "dialectChurches", dialect: "ilocano", label: "Ilocano" },
  { id: "UC2EftQi7PELsgW8t-BbJ6VQ", name: "ANCLA Gospel Music Singers", lane: "music", dialect: "ilocano" },
  { id: "UCXUX0KGuACRZSHYTHvpr_aQ", name: "Influence Worship", lane: "music", dialect: "bisaya" },
  { id: "UCqa1gAGRBMaSPrW7u5axYYg", name: "All For Jesus Worship", lane: "music", dialect: "bisaya" },
  { id: "UCg0REhzWIAkq3PcoDMit1Dg", name: "MJ Flores TV", lane: "music", dialect: "bisaya" },
  { id: "UCIB6drSHpnmL2C7J8l0g8RA", name: "New Heights Music", lane: "music", dialect: "bisaya" },
  { id: "UC2QPQpAq31gzT2K4L1FI0Og", name: "Simba'ng Bisaya", lane: "music", dialect: "bisaya" }
];
const DIALECT_SEED_IDS = new Set("Xrn2AfbsjiE ymSCStjNf8I ChU_fnqdbDA b0tfxd97N0Q iFJP4jul2ok be1y_BkoKgQ mZOchE-7lOE ZG5fW_pXe9A JNJqnRI9d50 3PlATfABOlQ XtR3MNLVfO0 vkM4RtoG3A0 kYCEpBg-8KM q-IgEXaj1NQ sGIasifou84 EhhWxHfre94 iwh05pfUzhA P5GVx6JKtNg T4dd3MjdI0U aNUGcLrSCMY oV-3rVJJJ_k ns3WBd3doMw x4Qy1OR2APs PnVTqqgcLik hr-9w8bfV3M hkfLCbdzfFw efiF-H25sLE lBtozwkfO38 dw9z_kF01zY 1RSjtYkBORc PbeZgaMMxZU MPIOlpWRd3o nIrsRD0kv40 rXbekDrEs20 TL1OiHvJzug ERrOtkRP9HU abtDbkHbMrY lr4IaB6km6U RDFxtei-olI qhIfoLRhvuo cJl97wrmmUs disaliFtH-U CyyPLUU53Ek zpYPAmr_4rc 6yV7W7Xmnts scgVZv30nB4 u3XpfjzsPWQ aXuhqccQz7w 1W5hZBc-KIs 8ESt3mHlAmQ Sv8rNUjDtrg HQ7N2fooDK4 hHwjetATtlY Eed8dU_SR2c 3YaRPMJbU20 KzgyPsUnFtg 4e-nRcMEgP8 CTEeN4vs8Z0 7_uU3AlO2Z0 _Alotrv4LzU x9hVYe66N10 aKnOz2NKbwM BbSiTPWYKOU xRrxqcZnOJs 3tRCxl8HkXw jQXfec05W2I MiatB_S4YNs IxD50A2cNRg KPaNSMXooz8 ZaE5HPY6Aoc UmVsw4doDP4 cuK8x6c7c0g P6XqcwtVrDY hgUU9fPE4pM 7f7HN1eBkNw duvd4Qy2SlQ oSwEfSZC61E 3urHkF10MVo N-jiyKwGuk8 mRjpG-wfWGU AE9rrV07EA0 55GGSlUeoNA SnMO0mSOF6o 2C-s-e8toJE 9sS_xIvNymE d6ie6uiGyK4 06u9WJHA4Ng hhBNbMhSVDE Hr_mvjq_xhg xdXou7xnlFo tfn9AnkFkkE dTCdXOVIz9M YHj_kf5ED5E LhnqH59K5jc 4pE0OxY1xds kul2xy7fFTg qXGibuj6OLc q_kJbNdN4wQ U5GWaBcD0D8 0T4bZFF1L7I Gbqwla_6AdQ zliu5IxaU_I r1AjNUVFsR8 n8MNIhNvoUE EuDAO8qAtvQ x26FwV8isX0 W_bAgl8qsm4 tyoFC6C9pTw 177kAtnWwi8 YWJ8m7i6Je8 vzbvNwmEYo8 Frva_WOaXzg kgdWtC1fftE A9Zd9BdWa1A w8-wIyJ9u2g n13DsV3xQpg UkcvRy3rZTk pljUUQ0tB8w uId5r1PZz5k".split(" "));
const DIALECT_CHANNELS_PER_RUN = 4;
const DIA_SKIP_RE = /(karaoke|instrumental|minus one|cover|reaction|shorts|#shorts|teaser|trailer|lyric breakdown|tutorial|behind the scenes|podcast|vlog|dance practice|challenge)/i;
const TAGALOG_HINT_RE = /\b(tagalog|filipino)\b|\(tagalog version\)/i;
function dialectLaneOk(ch, it) {
  const t = it.t || "";
  if (it.shorts || DIA_SKIP_RE.test(t)) return false;
  if (isAttackOrDramaVideo(t, ch.name, ch.id, it.v)) return false;
  if (AI_SLOP_RE.test(t) || AI_MUSIC_RE.test(t) || FAKE_RERUN_LIVE_RE.test(t)) return false;
  if (ch.lane === "superbookBisaya") return /superbook/i.test(t) && /bisaya/i.test(t) && /full/i.test(t);
  if (ch.lane === "dialectChurches") return ch.dialect === "bisaya" ? /cebuano worship/i.test(t) : /ilocano worship service/i.test(t);
  if (ch.lane === "music") return !MUSIC_SKIP_RE.test(t) && !TAGALOG_HINT_RE.test(t);
  return false;
}
const DIA_MIN = { superbookBisaya: 600, dialectChurches: 2700, music: 150 };
const DIA_CAP = { superbookBisaya: 8, dialectChurches: 8, music: 24 };

export async function refreshDialectPack(env) {
  const started = Date.now();
  const prev = (await doCall(env, "series/get", { keys: [FILIPINO_KEY] }))?.values?.[FILIPINO_KEY] || {};
  const dia = { bisaya: [], ilocano: [], kapampangan: [] };
  for (const k of Object.keys(dia)) dia[k] = ((prev.dialects && prev.dialects[k]) || []).slice();
  const sbB = (prev.superbookBisaya || []).slice(), chD = (prev.dialectChurches || []).slice();
  const known = new Set([...DIALECT_SEED_IDS, ...SEED_IDS, ...[].concat(dia.bisaya, dia.ilocano, dia.kapampangan, sbB, chD).map((x) => x.v || x.id)]);
  const runs = (prev.dialectRuns || 0);
  const start = (runs * DIALECT_CHANNELS_PER_RUN) % DIALECT_SOURCES.length;
  const todo = [];
  for (let i = 0; i < DIALECT_CHANNELS_PER_RUN; i++) todo.push(DIALECT_SOURCES[(start + i) % DIALECT_SOURCES.length]);
  const log = [], cands = [];
  for (const ch of todo) {
    const up = await latestUploads(env, ch);
    let pass = 0;
    for (const it of up.items) {
      if (known.has(it.v) || cands.some((c) => c.it.v === it.v)) continue;
      if (!dialectLaneOk(ch, it)) continue;
      pass++; cands.push({ ch, it });
    }
    log.push({ lane: ch.lane, dialect: ch.dialect, channel: ch.name, ok: up.ok, via: up.via, entries: up.items.length, candidates: pass });
  }
  const meta = cands.length && hasYtApiKey(env) ? await ytVideosBatch(env, cands.map((c) => c.it.v)) : null;
  const added = { music: 0, superbookBisaya: 0, dialectChurches: 0 };
  let oe = 0;
  for (const c of cands) {
    if (oe >= 10) break;
    const m = meta ? meta.get(c.it.v) : null;
    if (meta && (!m || !m.embeddable || m.isLiveNow)) continue;
    if (m && (m.durationSec || 0) < DIA_MIN[c.ch.lane]) continue;
    oe++;
    if (!(await oembedOk(c.it.v))) continue;
    const title = (m && m.title) || c.it.t;
    if (!dialectLaneOk(c.ch, { t: title })) continue;
    const base = { v: c.it.v, published: (m && m.publishedAt) || c.it.published, durationSec: m ? m.durationSec : undefined, addedAt: Date.now(), cron: true };
    if (c.ch.lane === "music") { dia[c.ch.dialect].unshift(Object.assign(base, { t: title.slice(0, 90), a: c.ch.name })); added.music++; }
    else if (c.ch.lane === "superbookBisaya") { sbB.unshift(Object.assign(base, { t: title.slice(0, 90) })); added.superbookBisaya++; }
    else { chD.unshift(Object.assign(base, { id: c.it.v, title, author: c.ch.name, channelId: c.ch.id, dialect: c.ch.dialect, label: c.ch.label, replay: true, verified: true, ph: true })); added.dialectChurches++; }
  }
  const next = Object.assign({}, prev, {
    dialects: { bisaya: dia.bisaya.slice(0, DIA_CAP.music), ilocano: dia.ilocano.slice(0, DIA_CAP.music), kapampangan: dia.kapampangan.slice(0, DIA_CAP.music) },
    superbookBisaya: sbB.slice(0, DIA_CAP.superbookBisaya),
    dialectChurches: chD.slice(0, DIA_CAP.dialectChurches),
    dialectRuns: runs + 1, dialectLog: log, dialectUpdatedAt: Date.now()
  });
  await doCall(env, "series/put", { entries: { [FILIPINO_KEY]: next } });
  return { ok: true, ms: Date.now() - started, channels: log, added, stored: { bisaya: next.dialects.bisaya.length, ilocano: next.dialects.ilocano.length, superbookBisaya: next.superbookBisaya.length, dialectChurches: next.dialectChurches.length } };
}
