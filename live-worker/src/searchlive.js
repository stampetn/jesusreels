/* searchlive.js - Build 9 search upgrade (Dec 16 2026).
 * Ranking helpers + on-demand ingest: when the stored library has few good matches for a search, look up YouTube Shorts
 * for that search, run every candidate through the per-clip gate (keyword rules + AI gate), store the passing ones with
 * search keys, and return. Searches never end empty: related faith videos fill the rest. */
import { isAttackVideoObj, isAttackOrDramaVideo } from "./attack.js";   /* TA-55: no attack / callout / drama videos */
import { keywordGate, aiGate, pickVerse, norm, SENSATIONAL_RE, shortsFarmSpam, AI_MUSIC_RE, isBlockedNonChristian } from "./ingest.js";
import { hasYtApiKey, ytSearchHybrid, ytVideosBatch } from "./ytapi.js";

/* ---------- text ---------- */
export function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      let c = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c = Math.min(c, prev[j - 1] + 1); /* transposition */
      cur.push(c);
    }
    prev = cur;
  }
  return prev[n];
}
/* Distinct real words that are close in spelling must never be treated as typos of each other. */
const DISTINCT = [[/^christians?$|^christianity$/, /^christmas$|^xmas$/], [/^easter$/, /^eastern$|^easters$/], [/^angel$/, /^angle$/]];
export function distinctWords(a, b) { return DISTINCT.some(([x, y]) => (x.test(a) && y.test(b)) || (y.test(a) && x.test(b))); }
export function fuzzyEq(a, b) {
  if (a === b) return true;
  if (distinctWords(a, b)) return false;
  const L = Math.min(a.length, b.length);
  if (L < 4) return false;
  const d = lev(a, b);
  return d <= 1 || (L >= 7 && d <= 2);
}
const stem = (w) => w.replace(/(ies)$/, "y").replace(/(es|s)$/, "");

/* Query plans: how to look for a search on YouTube, and which candidates may belong to it. */
export const PLANS = {
  togi: { yt: ["togi jesus testimony", "togi baptism bryce crawford", "togi gives his life to jesus"], need: /\btogi\b/i,
    block: /\b(gambl\w*|bet|bets|betting|casino|funny|prank|edit|motivation|expose[sd]?|devil|hell|overdose|drake|gym|money)\b/i },
  enoch: { yt: ["enoch walked with god bible", "enoch bible story genesis 5", "enoch hebrews 11"], need: /\benoch\b/i,
    block: /\b(book of enoch|lost book|banned|hidden|secret\w*|nephilim|giants?|watchers|fallen angels?|7 heavens|seven heavens|10 heavens|non[- ]human|gnostic|conspiracy|end times|mystery|never died secret)\b/i },
  animated: { yt: ["animated bible story shorts", "superbook bible story shorts", "bibleproject animation shorts", "king of kings animated shorts"],
    need: /\b(animat\w*|cartoon\w*|bible stor\w*|bible|superbook|veggietales|bibleproject|king of kings)\b/i,
    block: /\b(anime|pokemon|ranking|tier list|reaction|scary|terrifying|horror|evil|giants?|dragon|removed from the bible|ai generated|seedance|sora)\b/i },
  noah: { yt: ["noah's ark bible story animated shorts", "noah bible story shorts"], need: /\bnoah\b/i, block: /\b(nephilim|giants?|conspiracy|scary)\b/i },
  david: { yt: ["david and goliath bible story animated shorts", "david and goliath shorts"], need: /\b(david|goliath)\b/i, block: /\b(scary|conspiracy)\b/i },
  prayer: { yt: ["prayer jesus shorts", "how to pray christian shorts", "praying to god shorts"], need: /\b(pray\w*|prayer)\b/i },
  christmas: { yt: ["christmas jesus birth shorts", "christmas christian shorts"], need: /\b(christmas|birth|nativity|manger|born)\b/i },
  worship: { yt: ["worship jesus shorts", "christian worship song shorts"], need: /\b(worship|praise|hallelujah)\b/i },
  deliverance: { yt: ["jesus sets free testimony shorts", "freedom in christ deliverance shorts", "baptism new life jesus shorts"], need: /\b(deliver\w*|free\w*|addict\w*|baptis\w*|testimon\w*|jesus)\b/i,
    block: /\b(demonic|possession|possessed|horror|scary|exorcis\w*|terrifying)\b/i },
  baptism: { yt: ["baptism jesus shorts", "baptized testimony shorts"], need: /\bbaptis\w*/i },
  jesus: { yt: ["jesus shorts", "who is jesus shorts"], need: /\b(jesus|christ)\b/i },
};
const ANIM_Q = /\b(animated?|animation|cartoon\w*|bible stor(y|ies)|bible stories for kids)\b/;
export function planFor(q) {
  const n = norm(q);
  if (/\btogi\b/.test(n)) return "togi";
  if (/\benoch\b/.test(n)) return "enoch";
  if (ANIM_Q.test(n)) return "animated";
  if (/\bnoah\b/.test(n)) return "noah";
  if (/\b(david and goliath|goliath)\b/.test(n)) return "david";
  if (/\bdeliver\w*/.test(n)) return "deliverance";
  if (/\bbaptis\w*/.test(n)) return "baptism";
  if (/\bpray\w*/.test(n)) return "prayer";
  if (/\bchristmas\b/.test(n)) return "christmas";
  if (/\bworship\b/.test(n)) return "worship";
  if (/^jesus( christ)?$/.test(n)) return "jesus";
  return null;
}
export const SENSATIONAL_EXTRA = /\b(banned|hidden secrets?|they don't want you to know|exposed|shocking|terrifying|scary|horror|demonic possession|nephilim|giants conspiracy)\b/i;
export const AI_JUNK = /\b(ai[- ]generated|made with ai|seedance|sora|midjourney|#ai\b|a\.i\.)\b/i;

/* ---------- YouTube Shorts search (public results page, Shorts filter) ---------- */
function decodeEntities(s) { return String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">"); }
export async function ytShortsSearch(q, pageUrl) {
  const u = pageUrl || ("https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&sp=EgIQCQ%253D%253D&hl=en");
  const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "en-US,en;q=0.9" } });
  if (!r.ok) return [];
  const s = await r.text();
  const m = s.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!m) return [];
  let d; try { d = JSON.parse(m[1]); } catch { return []; }
  const out = [], seen = new Set();
  const txt = (x) => !x ? "" : (x.simpleText || (x.runs || []).map((r) => r.text || "").join(""));
  const walk = (o) => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (const x of o) walk(x); return; }
    if (o.shortsLockupViewModel) {
      const v = o.shortsLockupViewModel;
      const vid = v?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || String(v.entityId || "").slice(-11);
      const title = decodeEntities(v?.overlayMetadata?.primaryText?.content || v?.accessibilityText || "");
      if (/^[\w-]{11}$/.test(vid) && !seen.has(vid)) { seen.add(vid); out.push({ vidId: vid, title: title.slice(0, 160) }); }
    }
    if (o.videoRenderer) {
      const v = o.videoRenderer; const len = txt(v.lengthText);
      const secs = len.split(":").reduce((a, x) => a * 60 + (+x || 0), 0);
      if (v.videoId && secs && secs <= 180 && !seen.has(v.videoId)) { seen.add(v.videoId); out.push({ vidId: v.videoId, title: decodeEntities(txt(v.title)).slice(0, 160), creator: txt(v.ownerText) }); }
    }
    for (const k in o) walk(o[k]);
  };
  walk(d);
  return out;
}
async function oembedOf(id) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/shorts/" + id));
    if (!r.ok) return null;
    const j = await r.json();
    return { title: String(j.title || ""), creator: String(j.author_name || ""), authorUrl: String(j.author_url || "") };
  } catch { return null; }
}

async function doCall(env, path, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do" + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }));
  try { return await r.json(); } catch { return {}; }
}

/* On-demand ingest for one search. Returns counts. Throttled per query by the DO (sq:<q>). */
export async function ingestForSearch(env, q, opts = {}) {
  const key = planFor(q);
  const n = norm(q);
  const plan = key ? PLANS[key] : null;
  const queries = plan ? plan.yt : [n + " jesus christian shorts", n + " bible shorts"];
  const lists = await Promise.all(queries.map((x) => ytShortsSearch(x).catch(() => [])));
  const cands = [], seen = new Set();
  const maxLen = Math.max(...lists.map((l) => l.length), 0);
  for (let i = 0; i < maxLen; i++) for (const l of lists) { const c = l[i]; if (c && !seen.has(c.vidId)) { seen.add(c.vidId); cands.push(c); } }
  const chk = await doCall(env, "/ingest/check", { ids: cands.map((c) => c.vidId) });
  const known = new Set(chk.seen || []);
  const fresh = cands.filter((c) => !known.has(c.vidId)).slice(0, opts.maxCheck || 14);
  /* fill channel + clean title via oEmbed (also confirms the video is embeddable) */
  const metas = await Promise.all(fresh.map((c) => oembedOf(c.vidId)));
  const decisions = [];
  const todo = [];
  fresh.forEach((c, i) => {
    const m = metas[i];
    if (!m) { decisions.push({ vidId: c.vidId, title: c.title, creator: c.creator || "", pass: false, reason: "not_embeddable", topics: [] }); return; }
    const it = { vidId: c.vidId, title: m.title || c.title, desc: "", creator: m.creator || c.creator || "" };
    const hay = it.title;
    if (plan && plan.need && !plan.need.test(hay)) { decisions.push(Object.assign({}, it, { pass: false, reason: "off_topic_for_search", topics: [], skipMark: true })); return; }
    if (plan && plan.block && plan.block.test(hay)) { decisions.push(Object.assign({}, it, { pass: false, reason: "sensational_or_offtopic", topics: [] })); return; }
    if (isAttackOrDramaVideo(it.title, it.creator, "", it.vidId)) { decisions.push(Object.assign({}, it, { pass: false, reason: "attack_or_drama", topics: [] })); return; }   /* TA-55 */
    if (isBlockedNonChristian({ title: it.title, desc: it.desc || "", creator: it.creator })) { decisions.push(Object.assign({}, it, { pass: false, reason: "non_christian_blocked", topics: [] })); return; }
    const chVerified = OFFICIAL_MUSIC_CH.test(String(it.creator || "")) || /\b(church|ministries|ministry|pastor|gospel|bible|jesus|christ|worship|chapel|fellowship|christian|superbook|veggietales|saddleback|crossroads|bibleproject|elevation|hillsong|bethel|passion|maverick city|craig groeschel|life\.church|billy graham|joyce meyer|tony evans|john piper|desiring god|gotquestions|spoken gospel|refuge ranch|ct townsend|rodney howard|eric.*briones)\b/i.test(String(it.creator || ""));
    if (!chVerified) { decisions.push(Object.assign({}, it, { pass: false, reason: "unverified_channel", topics: [] })); return; }
    if (SENSATIONAL_RE.test(hay) || SENSATIONAL_EXTRA.test(hay) || AI_JUNK.test(hay) || AI_MUSIC_RE.test(hay + " " + it.creator)) { decisions.push(Object.assign({}, it, { pass: false, reason: "sensational_or_ai", topics: [] })); return; }
    const k = keywordGate(it.title, it.desc, it.creator);
    if (k.pass === false) { decisions.push(Object.assign({}, it, { pass: false, reason: k.reason, topics: [] })); return; }
    todo.push(it);
  });
  const gated = await Promise.all(todo.map(async (it) => {
    const g = await aiGate(env, it);
    return Object.assign({}, it, { pass: !!g.pass, topics: g.topics || [], reason: g.reason, by: g.by });
  }));
  for (const g of gated) { g.verse = pickVerse(g.topics); decisions.push(g); }
  const keys = [n].concat(key ? [key] : []);
  const kids = key === "animated" || key === "noah" || key === "david";
  const saved = await doCall(env, "/ingest/commit", { decisions: decisions.filter((d) => !d.skipMark).map((d) => Object.assign({}, d, { kids: kids && /superbook|bible ?project|saddleback|minno|veggie|gizmo|king of kings|angel/i.test(d.creator + " " + d.title) ? true : kids, searchKeys: keys })), perCreatorDay: 25, searchIngest: true });
  await doCall(env, "/search/mark", { q: n, found: cands.length, added: (saved.added || []).length });
  return { key, candidates: cands.length, checked: decisions.length, saved };
}

/* Dec 17: live Christian YouTube results for a search with few local matches. Public results page, browser UA, cached 1 h. No AI, no API quota. */
const LIVE_FAITH = /\b(jesus|christ|christian\w*|god|bible|biblical|pastor|church|faith|pray\w*|gospel|lord|holy|worship|sermon|amen|catholic|scripture)\b/i;
const LIVE_BAD = /\b(porn\w*|nude|naked|sex\w*|onlyfans|nsfw|hentai|xxx|horny)\b/i;
/* Dec 17g: always blended + endless. page 0 = "<q> christian" + "<q> christian shorts"; each next page asks YouTube two more
 * Christian variations of the same query (worship song, sermon, testimony, prayer, bible, gospel, church, praise, devotional ...). */
/* note: YouTube's Shorts filter often returns NOTHING for "<q> christian ..." queries, so variations use faith words that do return Shorts */
/* TA-39 (?v=1217y): Music/genre searches query regular YouTube for REAL official Christian artist/label music videos (not Shorts, which are flooded with Suno AI music farms). */
export const MUSIC_QUERY_RE = /^(?:christian\s+)?(?:music|songs?|band|worship(?:\s+(?:songs?|music))?|metal|heavy\s+metal|christian\s+metal|rock|hard\s*rock|hardrock|punk|dance|edm|electronic|house|hip\s*hop|hiphop|rap|pop|acoustic|folk|gospel)(?:\s+(?:music|songs?))?$/i;
export const ARTIST_QUERY_RE = /^(?:skillet|thousand foot krutch|tfk|disciple|demon ?hunter|stryper|p\.?o\.?d|flyleaf|switchfoot|needtobreathe|third day|capital kings|forrest frank|toby ?mac|tauren wells|gawvi|lecrae|hulvey|brandon lake|phil wickham|josiah queen|elevation worship|lauren daigle|crowder|hillsong|bethel music|casting crowns|mercyme|chris tomlin|andy mineo|social club misfits|petra|newsboys|audio ?adrenaline|kutless|hawk nelson|pillar|project 86|august burns red|wolves at the gate|fit for a king|oh sleeper|jesus culture|maverick city|passion|kari jobe|for king (?:and|&) country|sidewalk prophets|jeremy camp|matthew west|zach williams|anne wilson|cody carnes|chandler moore|naomi raine|family force 5|kj-?52|red band|skillet band)$/i;
export const COOKING_OFFTOPIC_RE = /\b(cast[- ]?iron|frying pan|cook(?:ing|ed|s)?|recipe|steak|chicken|bacon|egg|pasta|garlic|butter|saut[eé]|kitchen|chef|dinner|breakfast|lunch|bake|roast|pan[- ]?seared|seasoning a|omelet|hashbrown|potato|air ?fryer|grill(?:ed|ing)?|skillet (?:meal|dinner|breakfast|cookie|brownie|pizza|pasta|chicken|steak|beef|pork|shrimp|potatoes|veggies|recipes?))\b/i;
const MUSIC_SIGNAL_RE = /\b(music|songs?|band|rock|metal|worship|concert|album|lyrics?|vevo|official video|official audio|john cooper|christian|jesus|christ|god|gospel|praise|hymn)\b/i;
export const OFFICIAL_MUSIC_CH = /skillet|thousand foot|\btfk\b|disciple|demon ?hunter|stryper|\bp\.?o\.?d\b|flyleaf|switchfoot|needtobreathe|third day|capital kings|forrest frank|toby ?mac|tauren wells|gawvi|lecrae|\bhulvey\b|brandon lake|phil wickham|josiah queen|elevation|lauren daigle|crowder|hillsong|bethel|casting crowns|mercyme|chris tomlin|andy mineo|social club|petra|newsboys|audio ?adren|kutless|hawk nelson|pillar|project 86|august burns|wolves at the gate|fit for a king|oh sleeper|jesus culture|maverick|passion|kari jobe|for king|sidewalk prophets|jeremy camp|matthew west|zach williams|anne wilson|cody carnes|chandler moore|naomi raine|family force|\bnf\b|kj-?52|reach records|solid state|tooth & nail|gotee|provident|capitol cmg|essential|sparrow|word entertainment|centricty|centricity|vevo|\btopic\b|red - topic|redvevo|redmusic/i;
const MUSIC_JUNK_RE = /\b(ai[- ]?generated|suno|udio|karaoke|instrumental cover|type beat|nightcore|slowed|reverb|8d audio|metal detecting|detectorist|roblox|minecraft|gaming|reaction|podcast|interview|is it a sin|kpop|metallica|judas priest|kid rock|bon jovi|michael jackson|god of war|rock crawl|hard rock cafe)\b/i;

export async function ytMusicSearch(q) {
  const u = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&hl=en";
  const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "en-US,en;q=0.9" } });
  if (!r.ok) return [];
  const s = await r.text();
  const m = s.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!m) return [];
  let d; try { d = JSON.parse(m[1]); } catch { return []; }
  const out = [], seen = new Set();
  const txt = (x) => !x ? "" : (x.simpleText || (x.runs || []).map((r) => r.text || "").join(""));
  const walk = (o) => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (const x of o) walk(x); return; }
    if (o.videoRenderer) {
      const v = o.videoRenderer;
      const len = txt(v.lengthText);
      const secs = len.split(":").reduce((a, x) => a * 60 + (+x || 0), 0);
      const creator = decodeEntities(txt(v.ownerText));
      if (v.videoId && /^[\w-]{11}$/.test(v.videoId) && secs >= 60 && secs <= 540 && creator && !seen.has(v.videoId)) {
        seen.add(v.videoId);
        out.push({ vidId: v.videoId, title: decodeEntities(txt(v.title)).slice(0, 160), creator });
      }
    }
    for (const k in o) walk(o[k]);
  };
  walk(d);
  return out;
}

function musicQueriesFor(q, page) {
  const m = String(q || "").toLowerCase();
  const banks = {
    metal: [
      ["Demon Hunter official music video", "Stryper Disciple official music video"],
      ["Wolves at the Gate Fit for a King official music video", "August Burns Red Oh Sleeper official video"],
      ["Skillet RED Thousand Foot Krutch official music video", "Pillar Project 86 official music video"]
    ],
    rock: [
      ["Skillet RED Thousand Foot Krutch official music video", "Flyleaf Switchfoot NEEDTOBREATHE official music video"],
      ["Third Day Disciple Kutless official music video", "P.O.D. Newsboys Casting Crowns official music video"],
      ["christian rock official music video", "Pillar Hawk Nelson Audio Adrenaline official video"]
    ],
    dance: [
      ["Capital Kings official music video", "GAWVI official music video"],
      ["Forrest Frank TobyMac official music video", "Tauren Wells Andy Mineo official music video"],
      ["Family Force 5 Lecrae official music video", "christian edm dance official music video"]
    ],
    hiphop: [
      ["Lecrae Hulvey Reach Records official music video", "GAWVI Andy Mineo official music video"],
      ["Social Club Misfits KB official music video", "Forrest Frank TobyMac official music video"],
      ["christian hip hop rap official music video", "NF KJ-52 official music video"]
    ],
    pop: [
      ["Forrest Frank TobyMac Tauren Wells official music video", "Lauren Daigle Josiah Queen official music video"],
      ["Crowder Anne Wilson Jeremy Camp official music video", "for KING COUNTRY Matthew West official music video"]
    ],
    worship: [
      ["Brandon Lake Phil Wickham official music video", "Elevation Worship Lauren Daigle official music video"],
      ["Josiah Queen Crowder Maverick City Music official video", "Bethel Music Hillsong Worship official music video"]
    ]
  };
  let key = "worship";
  if (/metal/.test(m)) key = "metal";
  else if (/rock|punk/.test(m)) key = "rock";
  else if (/dance|edm|electronic|house/.test(m)) key = "dance";
  else if (/hip ?hop|rap/.test(m)) key = "hiphop";
  else if (/\bpop\b/.test(m)) key = "pop";
  const list = banks[key];
  return list[page % list.length] || [];
}

const LIVE_VARIANTS = ["jesus", "god", "worship song", "bible", "prayer", "gospel", "sermon", "testimony", "church", "praise", "faith", "bible verse", "pastor", "hymn", "revival", "devotional", "christian", "holy spirit"];
export async function liveChristianSearch(q, ctx, page, env) {
  q = String(q || "").trim().toLowerCase().slice(0, 60); if (!q) return [];
  page = Math.max(0, Math.min(8, page | 0));
  const qClean = q.replace(/[^a-z0-9\s&.]/g, " ").replace(/\s+/g, " ").trim();
  const isMus = MUSIC_QUERY_RE.test(qClean);
  const isArtist = !isMus && ARTIST_QUERY_RE.test(qClean);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const ck = new Request("https://jr-live-search.cache/v6?q=" + encodeURIComponent(q) + "&p=" + page + (hasYtApiKey(env) ? "&v3=1" : ""));
  if (cache) { try { const hit = await cache.match(ck); if (hit) return await hit.json(); } catch {} }
  /* Hybrid YouTube Data API v3 path (cached 60 min so quota stays tiny; auto-falls back to free scraper on miss/quota) */
  if (hasYtApiKey(env) && page === 0) {
    try {
      const apiQuery = isMus ? (musicQueriesFor(q, 0)[0] || (q + " official christian music video")) : isArtist ? (q + " christian official music video") : (q + " christian jesus");
      const raw = await ytSearchHybrid(env, apiQuery, { maxResults: 15, videoDuration: isMus ? "medium" : undefined });
      if (raw && raw.length) {
        const meta = await ytVideosBatch(env, raw.map((x) => x.vidId));
        const apiOut = [], apiSeen = new Set();
        for (const c of raw) {
          if (!c.vidId || apiSeen.has(c.vidId)) continue;
          const m = meta && meta.get(c.vidId);
          if (m && !m.embeddable) continue;
          const title = (m && m.title) || c.title || "";
          const creator = String((m && m.author) || c.creator || "").trim();
          if (!creator) continue;
          const hay = title + " " + creator;
          if (LIVE_BAD.test(hay) || SENSATIONAL_RE.test(hay) || AI_JUNK.test(hay) || AI_MUSIC_RE.test(hay) || COOKING_OFFTOPIC_RE.test(hay)) continue;
          if (isAttackOrDramaVideo(title, creator, m && m.channelId, c.vidId)) continue;   /* TA-55 */
          if (isMus || isArtist) {
            if (MUSIC_JUNK_RE.test(hay)) continue;
            if (!OFFICIAL_MUSIC_CH.test(creator) && !OFFICIAL_MUSIC_CH.test(title) && !MUSIC_SIGNAL_RE.test(hay)) continue;
          } else {
            if (!LIVE_FAITH.test(hay)) continue;
          }
          apiSeen.add(c.vidId);
          apiOut.push({
            id: "yt_" + c.vidId, provider: "youtube", vidId: c.vidId,
            url: "https://www.youtube.com/watch?v=" + c.vidId,
            title, author: creator, handle: "", authorUrl: "",
            thumb: "https://i.ytimg.com/vi/" + c.vidId + "/mqdefault.jpg",
            channel: "main", pinned: false, verse: null,
            rx: { amen: 0, pray: 0, bless: 0, heart: 0 }, live: true, match: true, ts: 0, apiV3: true
          });
        }
        if (apiOut.length >= 4) {
          const res = apiOut.slice(0, 30);
          if (cache) {
            const put = cache.put(ck, new Response(JSON.stringify(res), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } }));
            if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
          }
          return res;
        }
      }
    } catch {}
  }
  if (isMus || isArtist) {
    const qs = isArtist
      ? (page === 0 ? [q + " official music video", q + " christian music band"] : [q + " live worship music", q + " official audio song"])
      : musicQueriesFor(q, page);
    const lists = await Promise.all(qs.map((x) => ytMusicSearch(x).catch(() => [])));
    const seen = new Set(), out = [];
    const n = Math.max(...lists.map((l) => l.length), 0);
    for (let i = 0; i < n; i++) for (const l of lists) {
      const c = l[i]; if (!c || seen.has(c.vidId)) continue; seen.add(c.vidId);
      const hay = (c.title || "") + " " + (c.creator || "");
      if (LIVE_BAD.test(hay) || AI_JUNK.test(hay) || AI_MUSIC_RE.test(hay) || MUSIC_JUNK_RE.test(hay)) continue;
      if (isAttackOrDramaVideo(c.title, c.creator, "", c.vidId)) continue;   /* TA-55 */
      if (shortsFarmSpam(c.title, c.creator)) continue;
      const cr = String(c.creator || "").trim();
      if (!cr || COOKING_OFFTOPIC_RE.test(hay)) continue;
      if (isMus && !OFFICIAL_MUSIC_CH.test(cr)) continue; /* 100% real official artist/label YouTube accounts */
      if (isArtist && !OFFICIAL_MUSIC_CH.test(hay) && !MUSIC_SIGNAL_RE.test(hay)) continue;
      out.push({ id: "yt_" + c.vidId, provider: "youtube", vidId: c.vidId, url: "https://www.youtube.com/watch?v=" + c.vidId, title: c.title || "", author: c.creator || "", handle: "", authorUrl: "",
        thumb: "https://i.ytimg.com/vi/" + c.vidId + "/mqdefault.jpg", channel: "main", pinned: false, verse: null, rx: { amen: 0, pray: 0, bless: 0, heart: 0 }, live: true, match: true, ts: 0 });
    }
    const res = out.slice(0, 30);
    if (cache) { const put = cache.put(ck, new Response(JSON.stringify(res), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + (res.length ? 3600 : 300) } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put; }
    return res;
  }
  const vs = page === 0 ? (/deliver/.test(q) ? ["", "prayer", "testimony"] : ["", "jesus", "god"]) : LIVE_VARIANTS.slice(page * 2, page * 2 + 2);
  if (!vs.length) return [];
  const qs = vs.map((v) => (!v ? q : q.split(/\s+/).every((w) => v.includes(w)) ? v : q + " " + v));
  const lists = await Promise.all(qs.map((x) => ytShortsSearch(x).catch(() => [])));
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  const seen = new Set(), out = [];
  const n = Math.max(...lists.map((l) => l.length), 0);
  for (let i = 0; i < n; i++) for (const l of lists) {
    const c = l[i]; if (!c || seen.has(c.vidId)) continue; seen.add(c.vidId);
    const cr = String(c.creator || "").trim();
    if (!cr) continue;
    const hay = (c.title || "") + " " + cr;
    if (LIVE_BAD.test(hay) || AI_JUNK.test(hay) || COOKING_OFFTOPIC_RE.test(hay)) continue;
    if (shortsFarmSpam(c.title, c.creator)) continue;
    if (isAttackOrDramaVideo(c.title, c.creator, "", c.vidId)) continue;   /* TA-55 */
    const low = hay.toLowerCase();
    if (!words.every((w) => low.includes(w))) continue;          /* must really be about the query */
    if (!LIVE_FAITH.test(hay)) continue;                         /* must be Christian / faith content */
    out.push({ id: "yt_" + c.vidId, provider: "youtube", vidId: c.vidId, url: "https://www.youtube.com/shorts/" + c.vidId, title: c.title || "", author: c.creator || "", handle: "", authorUrl: "",
      thumb: "https://i.ytimg.com/vi/" + c.vidId + "/mqdefault.jpg", channel: "main", pinned: false, verse: null, rx: { amen: 0, pray: 0, bless: 0, heart: 0 }, live: true, match: true, ts: 0 });
  }
  const res = out.slice(0, 40);
  if (cache) { const put = cache.put(ck, new Response(JSON.stringify(res), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + (res.length ? 3600 : 300) } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put; }
  return res;
}
/* Dec 17g: "Related & More from @Creator". Topic of a video from its title (faith topics first), for related live results. */
const TOPICS = ["baptism", "baptized", "testimony", "worship", "prayer", "healing", "salvation", "deliverance", "forgiveness", "grace", "faith", "hope", "love", "anxiety", "fear", "peace", "holy spirit", "cross", "resurrection", "heaven", "marriage", "family", "repentance", "revival", "miracle", "gospel", "bible", "sermon", "jesus"];
export function topicOf(title) {
  const t = String(title || "").toLowerCase();
  for (const k of TOPICS) if (t.includes(k)) return k === "baptized" ? "baptism" : k;
  const tag = (t.match(/#([a-z]{4,20})/) || [])[1];
  return tag && !/^(shorts?|christian|viral|fyp|youtube)$/.test(tag) ? tag : "jesus";
}
export async function creatorLive(name, ctx, channelId, handle) {
  name = String(name || "").trim().slice(0, 60); if (name.length < 2) return [];
  const hd = String(handle || "").replace(/^@/, "") || name.replace(/\s+/g, "");
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const ck = new Request("https://jr-live-search.cache/creator2?n=" + encodeURIComponent(name.toLowerCase()) + "&c=" + encodeURIComponent(channelId || ""));
  if (cache) { try { const hit = await cache.match(ck); if (hit) return await hit.json(); } catch {} }
  const norm = (x) => String(x || "").toLowerCase().replace(/^@/, "").replace(/[^\p{L}\p{N}]/gu, "");
  const nn = norm(name);
  /* the creator's own Shorts tab (official channel page; every item is theirs) */
  const page = /^UC[\w-]{22}$/.test(String(channelId || "")) ? "https://www.youtube.com/channel/" + channelId + "/shorts?hl=en" : (/^[\w.-]{3,40}$/.test(hd) ? "https://www.youtube.com/@" + encodeURIComponent(hd) + "/shorts?hl=en" : "");
  const list = page ? await ytShortsSearch("", page).catch(() => []) : [];
  const out = [];
  for (const c of list) {
    c.creator = c.creator || name;
    if (LIVE_BAD.test(c.title || "") || shortsFarmSpam(c.title, c.creator)) continue;
    if (isAttackOrDramaVideo(c.title, c.creator || name, channelId, c.vidId)) continue;   /* TA-55 */
    out.push({ id: "yt_" + c.vidId, provider: "youtube", vidId: c.vidId, url: "https://www.youtube.com/shorts/" + c.vidId, title: c.title || "", author: c.creator || name, handle: "", authorUrl: "",
      thumb: "https://i.ytimg.com/vi/" + c.vidId + "/mqdefault.jpg", channel: "main", pinned: false, verse: null, rx: { amen: 0, pray: 0, bless: 0, heart: 0 }, live: true, ts: 0 });
  }
  const res = out.slice(0, 20);
  if (cache) { const put = cache.put(ck, new Response(JSON.stringify(res), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } })); if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put; }
  return res;
}
