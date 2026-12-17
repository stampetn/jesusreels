/* series-lib.js - pure helpers for the Netflix-style Series screen (no I/O, no env).
 * Used by the Worker (series.js) and by the seed builder (tools/series/build-seed.mjs), so the order a viewer sees is
 * computed the same way everywhere. */

/* ---------- Bible books, canonical order (Catholic canon, which contains the Protestant one in the same order) ---------- */
const BOOKS = [
  ["Genesis", "Gen"], ["Exodus", "Exod?"], ["Leviticus", "Lev"], ["Numbers"], ["Deuteronomy", "Deut"], ["Joshua"], ["Judges"], ["Ruth"],
  ["1 Samuel", "1 Sam", "I Samuel", "First Samuel"], ["2 Samuel", "2 Sam", "II Samuel", "Second Samuel"], ["1 Kings", "I Kings", "First Kings"], ["2 Kings", "II Kings", "Second Kings"],
  ["1 Chronicles", "I Chronicles"], ["2 Chronicles", "II Chronicles"], ["Ezra"], ["Nehemiah"], ["Tobit"], ["Judith"], ["Esther"], ["1 Maccabees"], ["2 Maccabees"],
  ["Job"], ["Psalms?", "Psalter"], ["Proverbs"], ["Ecclesiastes", "Qoheleth"], ["Song of Songs", "Song of Solomon"], ["Wisdom of Solomon", "Wisdom"], ["Sirach", "Ecclesiasticus"],
  ["Isaiah"], ["Jeremiah"], ["Lamentations"], ["Baruch"], ["Ezekiel"], ["Daniel"], ["Hosea"], ["Joel"], ["Amos"], ["Obadiah"], ["Jonah"], ["Micah"], ["Nahum"], ["Habakkuk"], ["Zephaniah"], ["Haggai"], ["Zechariah"], ["Malachi"],
  ["Matthew", "Matt"], ["Mark"], ["Luke"], ["John"], ["Acts"], ["Romans"], ["1 Corinthians", "I Corinthians"], ["2 Corinthians", "II Corinthians"], ["Galatians"], ["Ephesians"], ["Philippians"], ["Colossians"],
  ["1 Thessalonians", "I Thessalonians"], ["2 Thessalonians", "II Thessalonians"], ["1 Timothy", "I Timothy"], ["2 Timothy", "II Timothy"], ["Titus"], ["Philemon"], ["Hebrews"], ["James"],
  ["1 Peter", "I Peter"], ["2 Peter", "II Peter"], ["1 John", "I John"], ["2 John", "II John"], ["3 John", "III John"], ["Jude"], ["Revelation", "Apocalypse"]
];
/* Case-sensitive on purpose: "Job", "Mark", "Acts", "Numbers", "Judges" are only books when capitalised. Longer names first so
 * "1 John" wins over "John" and "Song of Songs" over "Song". */
const BOOK_ALTS = [];
BOOKS.forEach((names, idx) => names.forEach((n) => BOOK_ALTS.push({ idx, src: n.replace(/ /g, "\\s+") })));
BOOK_ALTS.sort((a, b) => b.src.length - a.src.length);
const BOOK_RE = new RegExp("(?:^|[^A-Za-z0-9])(" + BOOK_ALTS.map((b) => b.src).join("|") + ")(?![A-Za-z])", "g");
const BOOK_TESTS = BOOK_ALTS.map((b) => ({ idx: b.idx, re: new RegExp("^" + b.src + "$") }));

/** Bible position of a title: { book, ch, vs } or null. "Overview: Genesis Ch. 12-50" -> {book:0, ch:12, vs:0}. */
export function biblePos(title) {
  let t = String(title || "");
  /* ALL-CAPS titles ("LUMO-GOSPEL OF MATTHEW CHAPTER 1:1-17"): title-case them so the case-sensitive book match still works */
  const letters = t.replace(/[^A-Za-z]/g, ""); if (letters.length > 6 && letters === letters.toUpperCase()) t = t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  BOOK_RE.lastIndex = 0;
  let m;
  while ((m = BOOK_RE.exec(t))) {
    const name = m[1];
    const hit = BOOK_TESTS.find((b) => b.re.test(name));
    if (!hit) continue;
    const rest = t.slice(m.index + m[0].length);
    const cv = rest.match(/^[\s,:.-]*(?:ch(?:apters?|s)?\.?\s*)?(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?/i);
    return { book: hit.idx, ch: cv ? +cv[1] : 0, vs: cv && cv[2] ? +cv[2] : 0 };
  }
  return null;
}

const WORDNUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const num = (s) => (s == null ? NaN : /^\d+$/.test(s) ? +s : WORDNUM[String(s).toLowerCase()] || NaN);
const NW = "(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";

/** Episode number of a title: { s, e, strong } or null. Strong markers: S2E3, "Season 2 Episode 3", "Episode 4", "Ep. 4",
 * "Session 3", "Lesson 5", "Day 12", "Chapter 9", "#7", "4." at the start. "Part 2" is a weak marker (it often numbers the
 * parts of one book or topic, e.g. "Genesis Part 2"), used as a tie-break or when nothing stronger exists. */
export function episodePos(title) {
  const t = String(title || "");
  let m = t.match(/\bS(\d{1,2})\s*[:.\-]?\s*E(?:p(?:isode)?)?\s*(\d{1,3})\b/i);
  if (m) return { s: +m[1], e: +m[2], strong: true };
  m = t.match(new RegExp("\\bseason\\s+" + NW + "\\b[^0-9]{0,24}?\\b(?:episodes?|ep\\.?)\\s*#?\\s*" + NW + "\\b", "i"));
  if (m) return { s: num(m[1]), e: num(m[2]), strong: true };
  const season = () => { const x = t.match(new RegExp("\\bseason\\s+" + NW + "\\b", "i")); return x ? num(x[1]) || 0 : 0; };
  m = t.match(new RegExp("\\b(?:episodes?|ep\\.?|eps|session|lesson|chapter|day|week|talk|study)\\s*#?\\s*" + NW + "\\b", "i"));
  if (m && !isNaN(num(m[1]))) return { s: season(), e: num(m[1]), strong: true };
  m = t.match(/(?:^|\s)#(\d{1,3})\b/);
  if (m) return { s: season(), e: +m[1], strong: true };
  m = t.match(/^\s*(\d{1,3})\s*[.:)\-–|]\s+\S/);
  if (m) return { s: season(), e: +m[1], strong: true };
  m = t.match(new RegExp("\\b(?:part|pt\\.?|film|video)\\s*#?\\s*" + NW + "\\b", "i"));
  if (m && !isNaN(num(m[1]))) return { s: season(), e: num(m[1]), strong: false };
  return null;
}
const partOf = (t) => { const m = String(t || "").match(new RegExp("\\b(?:part|pt\\.?)\\s*#?\\s*" + NW + "\\b", "i")); return m ? num(m[1]) || 0 : 0; };

/** Decide how a series should be ordered and return the ordered episodes plus the strategy used.
 *  episodes: [{ v, t, pos? }] where pos is the playlist position (0-based; the owner's own order).
 *  mode: "auto" (default) | "episode" | "bible" | "part" | "playlist" | "reverse" (newest-first source, e.g. an upload feed).
 *  "auto": strong episode numbers on 60%+ of titles -> season/episode; else Bible references on 60%+ -> canonical
 *  book/chapter/verse (then "Part N"); else "Part N" on 60%+ -> part; else the playlist owner's order. Titles without a key
 *  inherit the key of the item before them in playlist order, so intros and recaps stay next to the episode they belong to. */
export function orderEpisodes(episodes, mode = "auto") {
  const eps = (episodes || []).map((e, i) => Object.assign({}, e, { pos: typeof e.pos === "number" ? e.pos : i }));
  eps.sort((x, y) => x.pos - y.pos);
  if (mode === "reverse") return { by: "reverse", episodes: eps.reverse() };
  const n = eps.length || 1;
  const ep = eps.map((e) => episodePos(e.t));
  const bb = eps.map((e) => biblePos(e.t));
  const strong = ep.map((k) => (k && k.strong ? k : null));
  const weak = ep.map((k) => (k && !k.strong ? k : null));
  const cov = (arr) => arr.filter(Boolean).length / n;
  const distinct = (arr) => { const ks = arr.filter(Boolean); return new Set(ks.map((k) => k.s * 1000 + k.e)).size >= Math.max(2, ks.length * 0.7); };
  let by = mode;
  if (mode === "auto") by = cov(strong) >= 0.6 && distinct(strong) ? "episode" : cov(bb) >= 0.6 ? "bible" : cov(weak) >= 0.6 && distinct(weak) ? "part" : "playlist";
  if (by === "playlist") return { by, episodes: eps };
  const keys = by === "episode" ? strong.map((k, i) => (k ? [k.s, k.e] : ep[i] && mode === "episode" ? [ep[i].s, ep[i].e] : null))
    : by === "part" ? ep.map((k) => (k ? [k.s, k.e] : null))
    : bb.map((k, i) => (k ? [k.book, k.ch, k.vs, partOf(eps[i].t)] : null));
  let last = null;
  const withKey = eps.map((e, i) => { if (keys[i]) last = keys[i]; return { e, k: keys[i] || (last ? last.concat([0.5]) : [-1]), i }; });
  withKey.sort((x, y) => { for (let j = 0; j < Math.max(x.k.length, y.k.length); j++) { const d = (x.k[j] || 0) - (y.k[j] || 0); if (d) return d; } return x.i - y.i; });
  return { by, episodes: withKey.map((x) => x.e) };
}

/* ---------- YouTube parsing without an API key (regex, cheap on Worker CPU) ---------- */
function unesc(s) {
  try { return JSON.parse('"' + s + '"'); } catch { return s; }
}
function decodeXml(s) {
  return String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}
/* YouTube page lists come as "lockupViewModel" blocks (2025+ layout; older pages used playlistVideoRenderer). Each block
 * carries contentImage (duration badge), metadata (title, channel) and then contentId/contentType. */
function lockups(h) {
  const parts = String(h || "").split('"lockupViewModel":{').slice(1);
  return parts.map((seg) => {
    const id = seg.match(/"contentId":"([\w-]+)","contentType":"(LOCKUP_CONTENT_TYPE_\w+)"/);
    if (!id) return null;
    const title = seg.match(/"lockupMetadataViewModel":\{"title":\{"content":"((?:[^"\\]|\\.)*)"/);
    const dur = seg.match(/"thumbnailBadgeViewModel":\{"text":"(\d{1,2}(?::\d{2}){1,2})"/);
    const count = seg.match(/"thumbnailBadgeViewModel":\{(?:"icon":\{[^]*?\},)?"text":"(\d[\d,]*) (?:videos|episodes|lessons)"/);
    const ch = seg.match(/"a11yLabel":"Go to channel ((?:[^"\\]|\\.)*)"[^]*?"browseId":"(UC[\w-]{22})"/) || seg.match(/"metadataParts":\[\{"text":\{"content":"((?:[^"\\]|\\.)*)","commandRuns":[^]*?"browseId":"(UC[\w-]{22})"/);
    return { id: id[1], type: id[2].replace("LOCKUP_CONTENT_TYPE_", ""), title: title ? unesc(title[1]) : "", dur: dur ? dur[1].split(":").reduce((a, x) => a * 60 + +x, 0) : 0, count: count ? +count[1].replace(/,/g, "") : 0, ch: ch ? unesc(ch[1]) : "", chId: ch ? ch[2] : "" };
  }).filter(Boolean);
}
/** youtube.com/playlist?list=... page -> { title, desc, owner, ownerId, items:[{ v, t, d, pos, playable }] } (first ~100 items). */
export function parsePlaylistHtml(html) {
  const h = String(html || "");
  const out = { title: "", desc: "", owner: "", ownerId: "", items: [] };
  const md = h.match(/"playlistMetadataRenderer":\{"title":"((?:[^"\\]|\\.)*)"(?:,"description":"((?:[^"\\]|\\.)*)")?/);
  if (md) { out.title = unesc(md[1]); out.desc = md[2] ? unesc(md[2]) : ""; }
  const owner = h.match(/"videoOwnerRenderer":\{[^]*?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"[^]*?"browseId":"(UC[\w-]{22})"/);
  if (owner) { out.owner = unesc(owner[1]).replace(/^by\s+/i, ""); out.ownerId = owner[2]; }
  const seen = new Set();
  for (const l of lockups(h)) {
    if (l.type !== "VIDEO" || seen.has(l.id) || !/^[\w-]{11}$/.test(l.id)) continue; seen.add(l.id);
    out.items.push({ v: l.id, t: l.title, d: l.dur, pos: out.items.length, playable: !/^\[(Private|Deleted) video\]$/i.test(l.title), ch: l.ch, chId: l.chId });
  }
  /* Shorts playlists (vertical micro-dramas) use "shortsLockupViewModel" blocks: no duration, vertical: true */
  for (const seg of h.split('"shortsLockupViewModel":{').slice(1)) {
    const v = (seg.match(/"reelWatchEndpoint":\{"videoId":"([\w-]{11})"/) || seg.match(/"videoId":"([\w-]{11})"/) || [])[1];
    if (!v || seen.has(v)) continue; seen.add(v);
    const t = (seg.match(/"overlayMetadata":\{"primaryText":\{"content":"((?:[^"\\]|\\.)*)"/) || [])[1];
    out.items.push({ v, t: t ? unesc(t) : "", d: 0, pos: out.items.length, playable: true, vertical: true });
  }
  if (!out.items.length) { /* older layout */
    const re = /"playlistVideoRenderer":\{"videoId":"([\w-]{11})"/g; let m;
    while ((m = re.exec(h))) {
      const v = m[1]; if (seen.has(v)) continue; seen.add(v);
      const chunk = h.slice(m.index, m.index + 6000);
      const t = (chunk.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/) || chunk.match(/"title":\{"simpleText":"((?:[^"\\]|\\.)*)"/) || [])[1];
      const d = (chunk.match(/"lengthSeconds":"(\d+)"/) || [])[1];
      out.items.push({ v, t: t ? unesc(t) : "", d: d ? +d : 0, pos: out.items.length, playable: !/"isPlayable":false/.test(chunk.slice(0, 3000)) });
    }
  }
  if (!out.owner && out.items[0]) { out.owner = out.items[0].ch || ""; out.ownerId = out.items[0].chId || ""; }
  return out;
}
/** youtube.com/channel/<id>/playlists page -> [{ list, title, count }] */
export function parseChannelPlaylistsHtml(html) {
  const out = []; const seen = new Set();
  for (const l of lockups(html)) if (l.type === "PLAYLIST" && /^PL[\w-]{16,40}$/.test(l.id) && !seen.has(l.id)) { seen.add(l.id); out.push({ list: l.id, title: l.title, count: l.count }); }
  return out;
}
/** feeds/videos.xml?playlist_id=... (newest 15) -> [{ v, t, desc, published }] */
export function parsePlaylistRss(xml) {
  const out = [];
  for (const e of String(xml || "").split("<entry>").slice(1)) {
    const v = (e.match(/<yt:videoId>([^<]+)/) || [])[1]; if (!v) continue;
    out.push({ v, t: decodeXml((e.match(/<title>([^<]*)/) || [])[1] || "").slice(0, 160), desc: decodeXml((e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1] || "").slice(0, 600), published: (e.match(/<published>([^<]+)/) || [])[1] || "" });
  }
  return out;
}

/* ---------- catalog shape ---------- */
export const ROWS = [
  { key: "continue", title: "Continue Watching", local: true },
  { key: "new", title: "New This Week", computed: true },
  { key: "clips", title: "Sermon Clips & Short Series", computed: true },
  { key: "dramas", title: "Faith Dramas" },
  { key: "jesus", title: "Jesus' Life" },
  { key: "animated", title: "Animated Bible" },
  { key: "stories", title: "Bible Stories" },
  { key: "worship", title: "Worship Nights" },
  { key: "testimonies", title: "Testimonies" },
  { key: "saints", title: "Saints & Heroes of Faith" },
  { key: "teaching", title: "Bible Teaching" }
];
export const ROW_KEYS = ROWS.filter((r) => !r.local && !r.computed).map((r) => r.key);
export const thumb = (v, q = "hqdefault") => "https://i.ytimg.com/vi/" + v + "/" + q + ".jpg";
export function slug(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48); }
/** Public, light card for the catalog (no episode list). */
export function card(s) {
  return { id: s.id, title: s.title, channel: s.channel, curator: s.curator || undefined, row: s.row, ages: s.ages, count: (s.episodes || []).length || s.count || 0, poster: s.poster || (s.episodes && s.episodes[0] ? thumb(s.episodes[0].v) : ""), desc: String(s.desc || "").slice(0, 240), vertical: !!s.vertical, updatedAt: s.updatedAt || 0, addedAt: s.addedAt || 0, by: s.orderBy || "playlist", list: s.list, channelId: s.channelId || undefined, source: s.source === "clip-series" ? "clip-series" : undefined, featured: s.featured ? true : undefined, verses: (() => { const o = []; for (const e of s.episodes || []) { const v = String(e.verse || e.bible_verse || "").trim(); if (v && !o.includes(v)) o.push(v); if (o.length >= 6) break; } return o.length ? o : undefined; })(), website: s.website || undefined, sourceUrl: s.sourceUrl || undefined };
}
