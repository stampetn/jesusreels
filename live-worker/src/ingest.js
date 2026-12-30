
/* ingest.js - Phase 2: auto-ingest Shorts from trusted official YouTube channels + faith-intent search.
 * The trusted-channel list is INTERNAL: it lives in the WatchHub Durable Object (key "cfg:trusted"), loaded through the
 * admin API (POST /admin/api/watch/trusted). It is never committed to git and never sent to the app. */
import { askChain } from "./providers.js";
import * as C from "./core.js";
import { probeReplayVideo, sliceReplayIntoSeries, processTrackedReplays, discoverLiveChurches } from "./livechurches.js";
import { hasYtApiKey, ytVideosBatch } from "./ytapi.js";
import { addAutoSlicedSeries, promoteVolunteerChurch } from "./series.js";
import { isAttackVideoObj, isAttackOrDramaVideo } from "./attack.js";   /* TA-55: no attack / callout / drama videos */

/* TA-44 (?v=1218e): Verified official Bible Story channels rotated in the free 6-hour Cloudflare cron */
export const BIBLE_STORY_CHANNELS = [
  { id: "UCVfwlh9XpX2Y_tQfjeln9QA", name: "BibleProject", handle: "@bibleproject", kids: false },
  { id: "UCBXOFnNTULFaAnj24PAeblg", name: "The Chosen", handle: "@TheChosenSeries", kids: false },
  { id: "UC9myjR0mb_wMEgOfdZHh__A", name: "LUMO Project", handle: "@LUMOProject", kids: false },
  { id: "UCmkgg5el8Fg3IX_baZyfSaQ", name: "Superbook", handle: "@superbooktv", kids: true },
  { id: "UCEbM1vIWVubIANRR54YuS0g", name: "Saddleback Kids", handle: "@SaddlebackKids", kids: true },
  { id: "UC_oVYDT613F6viE3JENV-Yg", name: "Minno - Bible Stories for Kids", handle: "@minnokids", kids: true },
  { id: "UChddokv0fxIN3BS-KZpxFfA", name: "VeggieTales Official", handle: "@veggietales", kids: true },
  { id: "UCiM9mWNxTWpKY-V9Eb9TfkA", name: "The Beginners Bible", handle: "@thebeginnersbible", kids: true }
];
export const BLOCKED_VOL_RE = /rhymesandpraisekids|echoes\s+of\s+his\s+word\s+bible/i;

/* ---------- text helpers ---------- */
export function norm(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9:\s]/g, " ").replace(/\s+/g, " ").trim();
}
function decodeXml(s) {
  return String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}

/* ---------- RSS ---------- */
export function parseRss(xml, ch) {
  const out = [];
  for (const e of String(xml).split("<entry>").slice(1)) {
    const vid = (e.match(/<yt:videoId>([^<]+)/) || [])[1];
    if (!vid) continue;
    const link = (e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || "";
    const title = decodeXml((e.match(/<title>([^<]*)/) || [])[1] || "");
    const desc = decodeXml((e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1] || "");
    const published = (e.match(/<published>([^<]+)/) || [])[1] || "";
    out.push({ vidId: vid, short: link.includes("/shorts/"), title: title.slice(0, 160), desc: desc.slice(0, 700), published, creator: ch.name, channelId: ch.id });
  }
  return out;
}
export async function fetchChannelRss(ch) {
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(ch.id), { headers: { "User-Agent": "Mozilla/5.0 JesusReels" } });
  if (!r.ok) return { ok: false, status: r.status, items: [] };
  return { ok: true, items: parseRss(await r.text(), ch) };
}

/* ---------- Bible-and-Jesus gate ---------- */
const REJECT_RE = /\b(merch|shop now|store|pre[- ]?order|tickets?|tour dates?|link in bio|giveaway|discount|sale|trump|biden|harris|election|politic\w*|democrat\w*|republican\w*|liberal\w*|conservative\w*|culture war|woke|gossip|drama|dating|girlfriend|boyfriend|romance|sexy|nsfw|onlyfans|prank|reaction to|nephilim|diddy|satanic|satanism|illuminati|psychics?|witchcraft|witch|occult|horror|scary|terrifying|creepy|exposed|celebrity|celebrities|hollywood|kardashian|gambl\w*|casino|betting|party|parties|drugs?|weed|drunk|vape|vaping)\b/i;
/* Sensational / fear-bait / celebrity-gossip titles are skipped even from trusted channels. Judge the CLIP, not the channel. */
export const SENSATIONAL_RE = /\b(nephilim|diddy|satanic|satanism|illuminati|psychics?|witchcraft|occult|horror|scary|terrifying|creepy|exposed|gossip)\b/i;
const FAITH_RE = /\b(jesus|christ|god|lord|bible|biblical|scripture|gospel|pray\w*|worship|faith|holy spirit|savior|saviour|cross|church|psalm\w*|yahweh|messiah|grace|heaven|praise\w*|hosanna|hallelujah|amen|bless\w*|grateful)\b/i;

function stripCreator(title, creator) {
  let t = String(title || "").trim();
  const names = String(creator || "").split("/").map((x) => x.trim().toLowerCase()).filter((x) => x.length > 2);
  for (const sep of ["|", " - ", "–", "—"]) {
    const i = t.lastIndexOf(sep);
    if (i <= 0) continue;
    const tail = t.slice(i + sep.length).trim().toLowerCase();
    if (tail && names.some((c) => c === tail || c.startsWith(tail) || tail.startsWith(c))) return t.slice(0, i).trim();
  }
  return t;
}
/* Dec 17f: Shorts spam-farm gate. Rejects hashtag-stuffed titles, #viral/#trending/#fyp, ALL-CAPS emoji-spam titles and generic farm channel names. */
export const SPAM_PURGE = new Set(["8ca5ecef30a0", "105ce5688f49", "514f43a2a97d", "aed128764c04"]);
const FARM_CHANNEL_RE = /\b(usa shorts|crazy vip|yt shorts|shorts usa|all in one shorts|fact shorts|viral shorts)\b/i;
/* Dec 17g precision: normal faith hashtags (#bible #christian #faith #shorts) are fine, even 4-5 of them (Sean McDowell, Minno,
 * Jason Wilson Ministries). Blocked: spam tags (#viral #trending #fyp #shortsfeed #ytshorts ...), 6+ hashtags, ALL-CAPS emoji+hashtag clickbait, farm channels. */
export const SPAM_TAG_RE = /#(viral\w*|trending\w*|fyp\w*|foryou\w*|shortsfeed|ytshorts|youtubeshorts|shortvideo|shortsviral|viralvideo|explore\w*|tiktok\w*)\b/i;
/* Dec 17g: AI-generated Jesus "slop" (owner: "I love Jesus but I don't want AI, I want shorts from their church video") */
export const AI_SLOP_RE = /(#ai\b|#aiart\w*|#aivideo\w*|#aigenerated|#aijesus|\bai[- ]generated\b|\bai jesus\b|\bjesus ai\b|\bsora\b|midjourney|runway ?ai|kling ?ai|\bveo ?3\b|\bai animation\b|\bai art\b|made with ai|\bai video\b)/i;
/* TA-39 (?v=1217y): zero AI-generated Christian music channels (Suno/Udio/AI Bible rock, metal, EDM, rap, pop farms). Real official artists & labels only. */
export const AI_MUSIC_RE = /(verse in the chorus|epic bible rock|bible goes 1980s|od[eé] bible|·\s*od[eé]\b|kingdom beats|eversung|healing is everything|scripturescape|first faith|\brap bible\b|neon selah|bible in melodies|gospel party playlist|drops for christ|\bnylite\b|hip hop hosanna|psalms to your face|holy ghost rock|dance zion|kingdom culture collective|hymns & harmony with elijah|urbanbeatsmusic|brightfaithradio|chart toppers of zion|every chapter pop|oil & honey|golden hour bars|loud faith radio|riddim & redemption|rust belt revival|loud grace|grace under distortion|\bsuno\b|\budio\b|\bai[- ]?(christian|worship|metal|rock|edm|music|songs?|rap|pop|gospel|hymns?|beats)\b|\b(christian|worship|bible) ai (music|songs?|rock|metal|edm)\b|\bbible in (pop|rap|rock|metal|edm|cinematic)\b|made the whole bible into (rap|rock|metal|edm|pop))/i;
export function shortsFarmSpam(title, author) {
  const t = String(title || "");
  if (AI_SLOP_RE.test(t + " " + String(author || "")) || AI_MUSIC_RE.test(t + " " + String(author || ""))) return true;
  if ((t.match(/#[^\s#]+/g) || []).length >= 6) return true;
  if (SPAM_TAG_RE.test(t)) return true;
  if (FARM_CHANNEL_RE.test(String(author || ""))) return true;
  const letters = t.replace(/[^A-Za-z]/g, "");
  const emoji = (t.match(/\p{Extended_Pictographic}/gu) || []).length;
  if (letters.length >= 6 && letters === letters.toUpperCase() && emoji >= 1 && /#/.test(t)) return true;
  return false;
}
/* Build 1230e: block non-Christian artists, secular EDM/rave/techno, AI slop farms, non-English farms, and attack channels */
export const BLOCKED_NON_CHRISTIAN_RE = /\b(gui brazil|adnan rashid|fabiosa|lifehacks|easy drawing|eternal ai vision|repent or perish|empiremind|untold historia|ancient atoms|aaj ka vachan|secretos b[ií]blicos|r[eé]cits bibliques|cri d'epaphras|lynnspamming|dhufvjr|fabbits|clipistry|pambinedits|ayeebestie|bible mythbusters|christian blankets|kathlenferraz|maria murillo|eduardo enrique|elison desefer|serioussamwich|suno ai|udio ai|ai bible|original mix|yearmix|techno mix|hardstyle mix)\b/i;
export const BLOCKED_AUTHORS_EXACT = new Set([
  "gui brazil", "adnan rashid", "fabiosa best lifehacks", "easy drawing umang",
  "eternal ai vision", "repent or perish!", "empiremind quotes", "untold historia ph",
  "ancient atoms accelerated", "aaj ka vachan", "secretos bíblicos",
  "christeo | récits bibliques animés", "cri d'epaphras", "cri d'epaphras worship",
  "agart", "lynnspamming", "dhufvjr stevheh", "fabbits", "clipistrytv",
  "pambinedits", "ayeebestie", "bible mythbusters", "christian blankets",
  "kathlenferraz", "maria murillo", "eduardo enrique", "elison desefer",
  "epic world", "pieces of my heart", "gitte", "serioussamwich", "austin huang",
  "𝕍𝕋𝕙𝕚𝕘𝕙𝕝𝕚𝕘𝕙𝕥𝕤"
]);
export function isBlockedNonChristian(v) {
  if (!v) return false;
  const author = String(v.author || v.creator || "").trim().toLowerCase();
  if (BLOCKED_AUTHORS_EXACT.has(author)) return true;
  const hay = (String(v.title || "") + " " + String(v.desc || "") + " " + author + " " + String(v.handle || "")).trim();
  return BLOCKED_NON_CHRISTIAN_RE.test(hay);
}
export function christianContentGate(title, desc, creator) {
  if (isBlockedNonChristian({ title, desc, creator })) return { pass: false, reason: "non_christian_or_blocked" };
  return keywordGate(title, desc, creator);
}

export function keywordGate(title, desc, creator) {
  title = stripCreator(title, creator);
  const t = title + " " + desc;
  if (isBlockedNonChristian({ title, desc, creator })) return { pass: false, reason: "non_christian_or_blocked" };
  if (REJECT_RE.test(title)) return { pass: false, reason: "reject_keyword" };
  if (shortsFarmSpam(title, creator)) return { pass: false, reason: "shorts_farm_spam" };
  if (FAITH_RE.test(t)) return { pass: true, reason: "faith_keyword" };
  return { pass: null, reason: "unclear" };
}

const VERSE_IDS = () => Object.keys(C.V || {});
export function pickVerse(topics) {
  const map = { prayer: "jas516", worship: "ps305", peace: "php48", anxiety: "mt1128", hope: "jer313", comfort: "ps3418", love: "jn316", leaders: "jn316", nations: "ps139", courage: "isa4110", trust: "pr35", forgiveness: "col313", joy: "ps11824", salvation: "jn316", faith: "jn316", cartoons: "mt1914", kindness: "eph431" };
  const ids = VERSE_IDS();
  for (const t of topics || []) { const v = map[t]; if (v && ids.includes(v)) return v; }
  return ids.includes("jn316") ? "jn316" : ids[0];
}

const GATE_SYS = "TOP CRITERION: pass ONLY clips that lead viewers TOWARD Jesus and strengthen faith. Judge what the CLIP ITSELF says and its overall message, not the poster\'s caption, title framing or the person\'s later mood. Honest doubt or struggle is OK when the clip as a whole points toward Jesus (for example a clip saying \"if I have nothing but I have God, I have everything\" passes even if it was reposted with a caption saying the faith is lukewarm). Skip only clips whose overall message pulls people away from faith (for example deconversion, mocking faith, or despair without hope), even from trusted or popular people. A testimony of struggle is fine when it points back to Jesus. " + "You review YouTube Shorts for JesusReels, a Bible-based, Jesus-centered Christian video app (ecumenical, Catholic-friendly). " +
  "Decide if the video is CLEARLY about Jesus, the Bible, prayer, worship or Christian faith and uplifting. " +
  "Reject: promos, merch, ticket/tour ads, link-in-bio, politics or politicians, culture war, gossip, celebrity gossip, drama, romance/dating, mature or sexual content, explicit lyrics, mockery or parody of faith, sensational or scary fear-bait (e.g. Nephilim, satanic, psychic, horror-style exorcism), negativity, debates attacking others, and anything not clearly Christian. " +
  "Judge the CLIP, not the channel: a mainstream or secular artist's genuine Christian moment (a famous singer performing a hymn or gospel song, a celebrity sharing faith in Jesus, a testimony on a talk show) PASSES if the clip itself is clearly about Jesus, God or faith and is clean. Their non-faith content does not pass. " +
  "Deliverance and spiritual-freedom clips pass only when they are hopeful and Jesus-centered (Jesus setting people free, prayer, freedom from addiction or fear, baptism, testimony); skip frightening or sensational ones. " +
  "Also choose 1-3 topics from: salvation, prayer, worship, faith, peace, hope, comfort, love, courage, trust, forgiveness, joy, kindness, obedience, bible heroes, cartoons. " +
  "Reply ONLY JSON: {\"pass\":true|false,\"topics\":[...],\"reason\":\"short\"}";

export async function aiGate(env, item) {
  const user = "Title: " + item.title + "\nDescription: " + String(item.desc || "").slice(0, 500) + "\nChannel: " + item.creator;
  const r = await askChain(env, { system: GATE_SYS, user, maxOut: 120, validate: (x) => (x && typeof x.pass === "boolean" ? x : null) });
  if (r.ok) return { pass: r.value.pass, topics: Array.isArray(r.value.topics) ? r.value.topics.map(norm).filter(Boolean).slice(0, 3) : [], reason: String(r.value.reason || "").slice(0, 80), by: r.provider };
  const k = keywordGate(item.title, item.desc, item.creator);
  return { pass: k.pass === true, topics: [], reason: "ai_unavailable_" + k.reason, by: "keywords" };
}

/* ---------- faith-intent mapper for search ---------- */
export const FAITH_INTENTS = [
  { k: "leaders", re: /\b(trump|biden|harris|obama|president|politic\w*|election|government|leader\w*|nation\w*|senator|congress)\b/, label: { en: "Praying for leaders", tl: "Panalangin para sa mga pinuno" }, topics: ["prayer", "faith"], verses: ["1 Timothy 2:1-2", "Romans 13:1", "Daniel 2:21"] },
  { k: "anxiety", re: /\b(anxiety|anxious|worry|worried|stress\w*|fear|afraid|panic|overthink\w*|takot|alala|kabado)\b/, label: { en: "Peace over worry and fear", tl: "Kapayapaan sa gitna ng pag-aalala" }, topics: ["peace", "trust", "courage"], verses: ["Matthew 11:28", "Philippians 4:6-7", "Isaiah 41:10"] },
  { k: "sad", re: /\b(sad|depress\w*|depresion|lonely|alone|cry\w*|hurt|pain|hopeless|broken|lungkot|malungkot)\b/, label: { en: "Comfort and hope", tl: "Kaaliwan at pag-asa" }, topics: ["comfort", "hope"], verses: ["Psalm 34:18", "Psalm 23"] },
  { k: "breakup", re: /\b(breakup|break up|divorce\w*|heartbreak|heartbroken|ex boyfriend|ex girlfriend|rejection)\b/, label: { en: "Healing a broken heart", tl: "Paghilom ng pusong nasaktan" }, topics: ["comfort", "hope", "love"], verses: ["Psalm 147:3", "Psalm 34:18"] },
  { k: "money", re: /\b(money|rich|wealth|poor|debt|bills|job|work|career|salary|pera|utang)\b/, label: { en: "Trusting God with money and work", tl: "Pagtitiwala sa Diyos sa pera at trabaho" }, topics: ["trust", "giving", "faith"], verses: ["Matthew 6:31-33", "Philippians 4:19"] },
  { k: "love", re: /\b(love|loving|relationship|marriage|taylorswift|taylor swift|crush)\b/, label: { en: "God's love", tl: "Pag-ibig ng Diyos" }, topics: ["love"], verses: ["John 3:16", "1 Corinthians 13:4-7"] },
  { k: "sports", re: /\b(basketball|sports?|football|soccer|nba|pba|game|gaming|video game|minecraft|roblox)\b/, label: { en: "Running the race with Jesus", tl: "Takbo ng buhay kasama si Jesus" }, topics: ["courage", "faith", "joy"], verses: ["Hebrews 12:1-2", "1 Corinthians 9:24"] },
  { k: "identity", re: /\b(gay|lesbian|lgbt\w*|queer|trans\w*|identity|who am i)\b/, label: { en: "God's love for every person", tl: "Pag-ibig ng Diyos sa bawat tao" }, topics: ["love", "salvation"], verses: ["John 3:16", "Psalm 139:14"] },
  { k: "death", re: /\b(death|died|dying|grief|grieve|funeral|loss|lost someone|heaven|eternity|namatay|kamatayan)\b/, label: { en: "Hope of eternal life", tl: "Pag-asa ng buhay na walang hanggan" }, topics: ["hope", "comfort", "salvation"], verses: ["John 11:25-26", "Revelation 21:4"] },
  { k: "forgive", re: /\b(forgiv\w*|sorry|guilt|ashamed|patawad)\b/, label: { en: "Forgiveness", tl: "Pagpapatawad" }, topics: ["forgiveness"], verses: ["Colossians 3:13", "1 John 1:9"] },
  { k: "pray", re: /\b(pray\w*|dasal|panalangin)\b/, label: { en: "Prayer", tl: "Panalangin" }, topics: ["prayer"], verses: ["James 5:16"] },
  { k: "deliverance", re: /\b(deliver\w*|freedom|free from|addict\w*|bondage|stronghold\w*|set free)\b/, label: { en: "Jesus sets people free", tl: "Si Jesus ang nagpapalaya" }, topics: ["salvation", "freedom", "prayer", "hope"], verses: ["John 8:36", "Luke 4:18", "Mark 5"] },
  { k: "worship", re: /\b(worship|praise|song|music|sing)\b/, label: { en: "Worship", tl: "Pagsamba" }, topics: ["worship"], verses: ["Psalm 95:1"] }
];
export const SYNONYMS = { kids: ["children", "cartoons", "superbook"], children: ["kids", "cartoons"], cartoon: ["cartoons", "animation"], christmas: ["birth", "nativity"], easter: ["resurrection", "risen"], mary: ["mary", "mother"], angel: ["angels"] };

export function staticIntent(q) {
  const n = norm(q);
  for (const f of FAITH_INTENTS) if (f.re.test(n)) return { key: f.k, label: f.label, topics: f.topics, verses: f.verses, by: "static" };
  return null;
}

const INTENT_SYS = "You map a user's search in JesusReels (a Bible-based, Jesus-centered Christian video app) to a gentle faith intent. " +
  "The query can be a person, celebrity, politics, money, sports, an emotion, slang or a typo. Never judge the user. " +
  "Pick 1-3 topics from: salvation, prayer, worship, faith, peace, hope, comfort, love, courage, trust, forgiveness, joy, kindness, obedience, bible heroes, cartoons. " +
  "Give a short gentle English label (max 6 words) like 'Praying for leaders', and 1-3 Bible verse references. " +
  "Reply ONLY JSON: {\"label\":\"...\",\"topics\":[...],\"verses\":[...]}";

export async function aiIntent(env, q) {
  const r = await askChain(env, { system: INTENT_SYS, user: "Search: " + String(q).slice(0, 60), maxOut: 120, validate: (x) => (x && typeof x.label === "string" && Array.isArray(x.topics) ? x : null) });
  if (!r.ok) return null;
  return { key: "ai", label: { en: r.value.label.slice(0, 60), tl: r.value.label.slice(0, 60) }, topics: r.value.topics.map(norm).filter(Boolean).slice(0, 3), verses: (r.value.verses || []).map((v) => String(v).slice(0, 40)).slice(0, 3), by: r.provider };
}

/* fuzzy: small edit distance */
export function edit1(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || a.length < 4) return false;
  let i = 0, k = 0, edits = 0;
  while (i < a.length && k < b.length) {
    if (a[i] === b[k]) { i++; k++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) k++; else { i++; k++; }
  }
  return edits + (a.length - i) + (b.length - k) <= 1;
}

/* ---------- orchestration (Worker side; cron + admin "run now") ---------- */
export const KIDS_LEARNING_CHANNELS = [
  "Numberblocks", "Art for Kids Hub", "Peekaboo Kidz", "Scratch Garden",
  "Nat Geo Kids", "Homeschool Pop", "SciShow Kids", "Mystery Science",
  "Crash Course Kids", "Khan Academy Kids"
];
export const KIDS_CHANNELS = [
  "Superbook", "Listener Kids", "Minno - Bible Stories for Kids", "Minno Kids",
  "Saddleback Kids", "VeggieTales Official", "The Beginners Bible", "LifeKids",
  "Crossroads Kids' Club", "The Chosen Adventures", "Douglas Talks", "Adventures In Odyssey",
  "Little Lights", "Holy Sprouts", "Jingle Jacqui", "Chosen Kids", "God's Greenhouse",
  "Good News Guys", "Little Acorns", "Ms. Faith", "Sunday School with Ms Janika",
  ...KIDS_LEARNING_CHANNELS
];
export const KIDS_CRON_CHANNELS = [{"id": "UCmkgg5el8Fg3IX_baZyfSaQ", "name": "Superbook", "handle": "@superbooktv", "kids": true, "kidsKind": "faith"}, {"id": "UCewxcWJd20P0dzo-Fk0xWdg", "name": "Listener Kids", "handle": "@listenerkids", "kids": true, "kidsKind": "faith"}, {"id": "UC_oVYDT613F6viE3JENV-Yg", "name": "Minno - Bible Stories for Kids", "handle": "@minnokids", "kids": true, "kidsKind": "faith"}, {"id": "UCEbM1vIWVubIANRR54YuS0g", "name": "Saddleback Kids", "handle": "@saddlebackkids", "kids": true, "kidsKind": "faith"}, {"id": "UChddokv0fxIN3BS-KZpxFfA", "name": "VeggieTales Official", "handle": "@veggietales", "kids": true, "kidsKind": "faith"}, {"id": "UCiM9mWNxTWpKY-V9Eb9TfkA", "name": "The Beginners Bible", "handle": "@thebeginnersbible", "kids": true, "kidsKind": "faith"}, {"id": "UCcGvV66gr1IItGbbBodqc7A", "name": "LifeKids", "handle": "@lclifekids", "kids": true, "kidsKind": "faith"}, {"id": "UCmMySSzKknjgAVVCOPXu_qg", "name": "Crossroads Kids' Club", "handle": "@crdschurchkc", "kids": true, "kidsKind": "faith"}, {"id": "UCWQOeG4L65AjHsSOAs_H3YA", "name": "The Chosen Adventures", "handle": "@thechosenadventures", "kids": true, "kidsKind": "faith"}, {"id": "UCFTaZnlUliKe1MT8VRLRfTw", "name": "Douglas Talks", "handle": "@douglastalks", "kids": true, "kidsKind": "faith"}, {"id": "UCQmzYMUoxUsBqgHY4tPtxjw", "name": "Adventures In Odyssey", "handle": "@adventuresinodysseyofficial", "kids": true, "kidsKind": "faith"}, {"id": "UCbUvDWwtWgSSKwcyIfAn7EQ", "name": "Little Lights — Christian Toddler Learning", "handle": "@watchlittlelights", "kids": true, "kidsKind": "faith"}, {"id": "UClBtBR6O7Gsmpja7Sj97xKg", "name": "Holy Sprouts, Ms. Amy: Christian Toddler Learning", "handle": "@holysprouts", "kids": true, "kidsKind": "faith"}, {"id": "UCSyd4i9tyddBEd1TWPJjcjQ", "name": "Jingle Jacqui - Christian Learning for Kids", "handle": "@jinglejacquikids", "kids": true, "kidsKind": "faith"}, {"id": "UClr4rj31fB-O1s3SRGjUCQg", "name": "Chosen Kids - Christian Education & Fun ", "handle": "@chosenkids", "kids": true, "kidsKind": "faith"}, {"id": "UCgAzAcruf90Es8lhnj4-3_Q", "name": "God's Greenhouse | Bible Songs for Kids (by Minno)", "handle": "@godsgreenhousebiblesongs", "kids": true, "kidsKind": "faith"}, {"id": "UCtmFp04dn440gFbhCxYtJlQ", "name": "Good News Guys", "handle": "@thegoodnewsguys", "kids": true, "kidsKind": "faith"}, {"id": "UCKNROndjqnd-l_sERcg39bw", "name": "Little Acorns Christian Toddler Learning", "handle": "@littleacorns_mslettie", "kids": true, "kidsKind": "faith"}, {"id": "UC-hPHnipKionfhccX7AewCw", "name": "Ms. Faith - Christian Toddler Learning", "handle": "@msfaithkids", "kids": true, "kidsKind": "faith"}, {"id": "UCHUC02312XEUHc9sZ5ZfFHw", "name": "Sunday School with Ms Janika ", "handle": "@msjanika", "kids": true, "kidsKind": "faith"}, {"id": "UCPlwvN0w4qFSP1FllALB92w", "name": "Numberblocks", "handle": "@numberblocks", "kids": true, "kidsKind": "learning"}, {"id": "UC5XMF3Inoi8R9nSI8ChOsdQ", "name": "Art for Kids Hub", "handle": "@artforkidshub", "kids": true, "kidsKind": "learning"}, {"id": "UCxlJ45KjG4XVcQ_hd8j227A", "name": "Peekaboo Kidz", "handle": "@peekaboo_kidz", "kids": true, "kidsKind": "learning"}, {"id": "UC8NFs-VWUsyuq4zaYVVMgCQ", "name": "Scratch Garden", "handle": "@scratchgarden", "kids": true, "kidsKind": "learning"}, {"id": "UCXVCgDuD_QCkI7gTKU7-tpg", "name": "Nat Geo Kids", "handle": "@natgeokids", "kids": true, "kidsKind": "learning"}, {"id": "UCfPyVJEBD7Di1YYjTdS2v8g", "name": "Homeschool Pop", "handle": "@homeschoolpop", "kids": true, "kidsKind": "learning"}, {"id": "UCRFIPG2u1DxKLNuE3y2SjHA", "name": "SciShow Kids", "handle": "@scishowkids", "kids": true, "kidsKind": "learning"}, {"id": "UCPRCRM3JKm3sw55lB_427qg", "name": "Mystery Science", "handle": "@mysterysci", "kids": true, "kidsKind": "learning"}, {"id": "UCONtPx56PSebXJOxbFv-2jQ", "name": "Crash Course Kids", "handle": "@crashcoursekids", "kids": true, "kidsKind": "learning"}, {"id": "UC2ri4rEb8abnNwXvTjg5ARw", "name": "Khan Academy Kids", "handle": "@khanacademykids", "kids": true, "kidsKind": "learning"}];
export const TEEN_CHANNELS = [
  { id: "UCRijo3ddMTht_IHyNSNXpNQ", name: "Dude Perfect", handle: "@dudeperfect" },
  { id: "UCVfwlh9XpX2Y_tQfjeln9QA", name: "BibleProject", handle: "@bibleproject" },
  { id: "UCBXOFnNTULFaAnj24PAeblg", name: "The Chosen", handle: "@thechosenseries" },
  { id: "UCLtNLP4wxWCVUv8bSgIfNvw", name: "Forrest Frank", handle: "@hiforrest", music: true },
  { id: "UCeqMRt_qlZOAfQ_fDxc0D4g", name: "for KING + COUNTRY", handle: "@forkingandcountry", music: true },
  { id: "UCxuwb_eErNh6okiCGhIf7ww", name: "Lecrae", handle: "@lecraeofficial", music: true },
  { id: "UCl_X3EjSITWnwFVsq0hUvew", name: "TobyMac", handle: "@tobymacmusic", music: true },
  { id: "UCUvrv1Ox5rRwzG-SHCN7zrg", name: "Brandon Lake", handle: "@brandonlakeofficial", music: true },
  { id: "UCTsRTfwxwj4_ep_MNM17lqg", name: "Impact Video Ministries", handle: "@impactvideoministries" },
  { id: "UCsh-HOmo0Fk_5uq1kut8dWw", name: "Passion Music", handle: "@passionmusic", music: true },
  { id: "UCl298kDkGWHc4MTjmSu4BAQ", name: "Tauren Wells", handle: "@taurenwellsmusic", music: true },
  { id: "UCwqcxRCuUxVMQ3Cxn3P2T3Q", name: "Bryce Crawford", handle: "@thebrycecrawford" },
  { id: "UCKr-liguaGWMf3f94eQXsug", name: "Give Me An Answer with Stuart & Cliffe Knechtle", handle: "@givemeananswer" },
  { id: "UCKPq4gV4VztdRwGOBRYkP6A", name: "Josiah Queen", handle: "@josiahqueenmusic", music: true },
  { id: "UCl2vodgsQPqVhbZNGNyjUiQ", name: "Sadie Robertson Huff", handle: "@sadierobertson" },
  { id: "UCQkkUENA70kTn495yEj6TwQ", name: "ELEVATION RHYTHM", handle: "@elevationrhythm", music: true },
  { id: "UCSElgBsypNDYOTRWBo1sNRA", name: "Hulvey", handle: "@hulvey", music: true },
  { id: "UCLmpl4oo00sMvNv9N3H7Vew", name: "KB", handle: "@kb_hga", music: true },
  { id: "UC5ft8HAMIhEb6CJzNq2XY-Q", name: "Switch Youth", handle: "@switchyouth" },
  { id: "UCFOwIsXQ-MN3MkYIagbfPNw", name: "Spoken Gospel", handle: "@spokengospel" }
];
export const OFFICIAL_MUSIC_CH_RE = /\b(skillet|tobymac|forrest frank|brandon lake|elevation worship|lecrae|reach records|phil wickham|lauren daigle|crowder|thousand foot krutch|disciple|demon hunter|capital kings|hulvey|kb|red|p\.o\.d\.|family force 5|lz7|matthew parker|neon feather|rave jesus|vevo|capitol cmg|provident|gotee|tooth & nail|solid state)\b/i;
const PER_CREATOR_DAY = 4;
const MAX_AI_PER_RUN = 8;
const CHANNELS_PER_RUN = 8;
const MAX_SLICE_PER_RUN = 3;

async function doCall(env, path, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do" + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }));
  try { return await r.json(); } catch { return {}; }
}

function isOfficialMusicChannel(ch) {
  return !!(ch && (ch.music || OFFICIAL_MUSIC_CH_RE.test(String(ch.name || ""))));
}

/* TA-41 (?v=1218b): Freshness-first 6-hour Cloudflare cron ("Leading From The Front").
 * - Rotates 8 trusted channels per run, sorting RSS newest-first by published timestamp.
 * - Adult/Teen ministry channels: skips recycled /shorts/; probes newest full-length uploads (>= 4 min) and auto-slices them into fresh JesusReels Series + Shorts.
 * - Official Christian Music channels (strictly gated by !AI_MUSIC_RE): pulls newest full-length official music releases into the feed.
 * - Kids channels: stays strictly kid-safe.
 * - Also advances the Live Event -> Finished Replay -> Auto-Sliced Series pipeline (up to 5 tracked live streams per run). */
export async function runIngest(env, opts = {}) {
  const cfg = await doCall(env, "/ingest/plan", { channels: opts.channels || CHANNELS_PER_RUN, reset: !!opts.reset });
  const slot6 = Math.floor(Date.now() / (6 * 3600000));
  const rotKids = [KIDS_CRON_CHANNELS[(slot6 * 2) % KIDS_CRON_CHANNELS.length], KIDS_CRON_CHANNELS[(slot6 * 2 + 1) % KIDS_CRON_CHANNELS.length]];
  const rotTeen = [TEEN_CHANNELS[(slot6 * 2) % TEEN_CHANNELS.length], TEEN_CHANNELS[(slot6 * 2 + 1) % TEEN_CHANNELS.length]];
  const seenCh = new Set((cfg.channels || []).map((c) => c.id));
  const chans = (cfg.channels || []).concat(rotKids.concat(rotTeen).filter((c) => c && c.id && !seenCh.has(c.id)));
  if (!chans.length) return { ok: false, error: "no_trusted_channels", hint: "load via admin POST /admin/api/watch/trusted" };
  const fetched = await Promise.all(chans.map(async (c) => Object.assign({ ch: c }, await fetchChannelRss(c))));

  const musicAndKids = [];
  const fullUploads = [];
  const rss = [];
  for (const f of fetched) {
    const sorted = (f.items || []).slice().sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0));
    const isMusic = isOfficialMusicChannel(f.ch);
    rss.push({ name: f.ch.name, ok: f.ok, entries: sorted.length, music: isMusic, kids: !!f.ch.kids });
    for (const it of sorted) {
      if (AI_MUSIC_RE.test(it.title + " " + it.creator)) continue;
      if (isAttackOrDramaVideo(it.title, it.creator, it.channelId, it.vidId)) continue;   /* TA-55 */
      if (f.ch.kids) {
        if (it.short) musicAndKids.push(Object.assign(it, { kids: true }));
      } else if (isMusic) {
        /* Official Christian Music: prefer newest full-length official music videos (skip short promos) */
        if (!it.short) musicAndKids.push(Object.assign(it, { kids: false, music: true }));
      } else {
        /* Ministry / Sermon / Teen channels: skip recycled /shorts/; take newest full-length uploads to auto-slice */
        if (!it.short) fullUploads.push(Object.assign(it, { kids: false }));
      }
    }
  }

  /* 1. Fresh official Music + Kids items */
  const chk = await doCall(env, "/ingest/check", { ids: musicAndKids.map((s) => s.vidId).concat(fullUploads.map((u) => u.vidId)) });
  const seen = new Set(chk.seen || []);
  const freshItems = musicAndKids.filter((s) => !seen.has(s.vidId)).sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0));
  const batch = freshItems.slice(0, opts.maxAi || MAX_AI_PER_RUN);
  const decisions = [];
  for (const it of batch) {
    const k = keywordGate(it.title, it.desc, it.creator);
    let g;
    if (k.pass === false) g = { pass: false, topics: [], reason: k.reason, by: "keywords" };
    else if (it.music && !AI_MUSIC_RE.test(it.title + " " + it.creator)) g = { pass: true, topics: ["worship", "music"], reason: "official_music", by: "music_trusted" };
    else g = await aiGate(env, it);
    const kidsKind = it.kids ? (KIDS_LEARNING_CHANNELS.some((n) => String(it.creator || "").toLowerCase().includes(n.toLowerCase())) ? "learning" : "faith") : undefined;
    decisions.push({ vidId: it.vidId, title: it.title, creator: it.creator, kids: it.kids, kidsKind, music: !!it.music, published: it.published, pass: !!g.pass, topics: g.topics, reason: g.reason, by: g.by, verse: pickVerse(g.topics) });
  }
  const saved = await doCall(env, "/ingest/commit", { decisions, dryRun: !!opts.dryRun, perCreatorDay: PER_CREATOR_DAY });

  /* 2. Auto-slice newest full-length ministry/teaching uploads (>= 4 min) into fresh JesusReels Series */
  const freshUploads = fullUploads.filter((u) => !seen.has(u.vidId)).sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0)).slice(0, opts.maxSlice || MAX_SLICE_PER_RUN);
  const slicedUploads = [];
  for (const u of freshUploads) {
    const k = keywordGate(u.title, u.desc, u.creator);
    if (k.pass === false) continue;
    const meta = await probeReplayVideo(u.vidId);
    if (!meta || !meta.finished || meta.durationSec < 240) continue;
    const series = sliceReplayIntoSeries({
      id: u.vidId,
      title: meta.title || u.title,
      author: meta.author || u.creator,
      channelId: u.channelId || meta.channelId || "",
      durationSec: meta.durationSec,
      published: u.published || meta.published,
      topics: k.topics && k.topics.length ? k.topics : ["faith", "jesus", "bible"],
      sourceKind: "fresh-upload"
    }, { minDurationSec: 240 });
    if (series && !opts.dryRun) {
      await addAutoSlicedSeries(env, series);
      await doCall(env, "/ingest/commit", { decisions: [{ vidId: u.vidId, title: u.title, creator: u.creator, pass: false, reason: "sliced_to_series" }], dryRun: false, perCreatorDay: PER_CREATOR_DAY }).catch(() => {});
      slicedUploads.push({ id: u.vidId, sid: series.id, title: series.title, parts: series.episodes.length, durationSec: meta.durationSec });
    }
  }

  /* 3. Live Event -> Finished Replay -> Auto-Sliced Series pipeline */
  let liveReplays = null;
  if (!opts.dryRun && !opts.skipLive) {
    try {
      liveReplays = await processTrackedReplays(env, addAutoSlicedSeries, { maxCheck: 5 });
      if (liveReplays && liveReplays.trackedCount === 0) {
        await discoverLiveChurches(env, { queries: ["church service live", "sunday church live"] }).catch(() => {});
      }
    } catch (e) {
      liveReplays = { ok: false, error: String(e && e.message || e).slice(0, 80) };
    }
  }

  /* 4. TA-44 (?v=1218e): Rotate verified Bible Story channels & auto-slice full-length uploads (>= 4 min) */
  let bibleStories = [];
  if (!opts.skipBibleStories) {
    try {
      bibleStories = await ingestBibleStoryChannels(env, opts);
    } catch (e) {
      bibleStories = [{ ok: false, error: String(e && e.message || e).slice(0, 80) }];
    }
  }

  /* 5. TA-44 (?v=1218e): Auto-promote trusted volunteer submissions (unknown channels stay pending) */
  let volunteersPromoted = null;
  if (!opts.skipVolunteers) {
    try {
      volunteersPromoted = await promoteTrustedVolunteers(env, opts);
    } catch (e) {
      volunteersPromoted = { ok: false, error: String(e && e.message || e).slice(0, 80) };
    }
  }

  return { ok: true, channels: chans.map((c) => c.name), rss, unseen: freshItems.length, checked: decisions.length, decisions, saved, slicedUploads, liveReplays, bibleStories, volunteersPromoted, cursor: cfg.cursor, total: cfg.total };
}

/* TA-44 (?v=1218e): Auto-slice full-length uploads from verified Bible Story channels */
export async function ingestBibleStoryChannels(env, opts = {}) {
  const slot = Math.floor((opts.nowMs || Date.now()) / (6 * 3600000));
  const pool = opts.channels || BIBLE_STORY_CHANNELS;
  const pickCount = Math.min(opts.bibleChannelCount || 2, pool.length);
  const picked = [];
  for (let i = 0; i < pickCount; i++) picked.push(pool[(slot * pickCount + i) % pool.length]);

  const fetchRss = opts.fetchRss || fetchChannelRss;
  const probe = opts.probe || probeReplayVideo;
  const saveSer = opts.saveSeries || addAutoSlicedSeries;
  const raw = [];
  for (const ch of picked) {
    const r = await fetchRss(ch).catch(() => ({ ok: false, items: [] }));
    for (const it of (r.items || [])) {
      if (!it.short) raw.push(Object.assign({}, it, { kids: !!ch.kids, handle: ch.handle || "" }));
    }
  }
  if (!raw.length) return [];
  const chk = await doCall(env, "/ingest/check", { ids: raw.map((x) => x.vidId) });
  const seen = new Set((chk && chk.seen) || []);
  const fresh = raw.filter((x) => !seen.has(x.vidId)).sort((a, b) => (Date.parse(b.published || "") || 0) - (Date.parse(a.published || "") || 0)).slice(0, opts.maxBibleSlice || 2);
  const sliced = [];
  const apiMetaMap = hasYtApiKey(env) ? await ytVideosBatch(env, fresh.map((u) => u.vidId)).catch(() => null) : null;
  for (const u of fresh) {
    const checkText = [u.title, u.creator, u.handle].join(" ");
    if (AI_MUSIC_RE.test(checkText) || BLOCKED_VOL_RE.test(checkText)) continue;
    if (isAttackOrDramaVideo(u.title, u.creator, u.channelId, u.vidId)) continue;   /* TA-55 */
    const k = keywordGate(u.title, u.desc, u.creator);
    if (k.pass === false) continue;
    const am = apiMetaMap && apiMetaMap.get(u.vidId);
    const meta = am ? { ok: true, id: u.vidId, finished: !am.isLiveNow && am.embeddable && am.durationSec > 0, playable: am.embeddable, durationSec: am.durationSec, title: am.title || u.title, author: am.author || u.creator, channelId: am.channelId || u.channelId || "", published: am.publishedAt || u.published } : await probe(u.vidId);
    if (!meta || !meta.finished || meta.durationSec < 240) continue;
    const ser = sliceReplayIntoSeries({
      id: u.vidId,
      title: meta.title || u.title,
      author: meta.author || u.creator,
      channelId: u.channelId || meta.channelId || "",
      durationSec: meta.durationSec,
      published: u.published || meta.published,
      topics: ["bible", "bible stories", "jesus", "faith"],
      sourceKind: "bible-story"
    }, { minDurationSec: 240 });
    if (!ser) continue;
    ser.row = u.kids ? "kids_bible_stories" : "bible_stories";
    ser.audience = u.kids ? "kids" : "adult_teen";
    ser.addedAt = Date.now();
    if (!opts.dryRun) {
      await saveSer(env, ser);
      await doCall(env, "/ingest/commit", {
        decisions: [{ vidId: u.vidId, title: u.title, creator: u.creator, kids: !!u.kids, pass: false, reason: "sliced_bible_story" }],
        dryRun: false, perCreatorDay: 6
      }).catch(() => {});
    }
    sliced.push({ id: u.vidId, sid: ser.id, title: ser.title, channel: u.creator, kids: !!u.kids, parts: ser.episodes.length });
  }
  return sliced;
}

/* TA-44 (?v=1218e): Auto-promote trusted volunteer submissions inside the 6h cron (keeps unknown channels pending) */
export async function promoteTrustedVolunteers(env, opts = {}) {
  const probe = opts.probe || probeReplayVideo;
  const saveSer = opts.saveSeries || addAutoSlicedSeries;
  const saveChurch = opts.saveChurch || promoteVolunteerChurch;
  const res = await doCall(env, "/volunteer/trusted-pending", {});
  const items = (res && Array.isArray(res.items)) ? res.items.slice(0, opts.maxVolunteers || 4) : [];
  const promoted = [], rejected = [];
  for (const entry of items) {
    if (entry.status !== "trusted") continue;
    const checkText = [entry.title, entry.author, entry.authorUrl, entry.channelHandle, entry.url].join(" ");
    if (isAttackOrDramaVideo(entry.title, [entry.author, entry.channelHandle].filter(Boolean).join(" "), entry.channelId, entry.vidId)) {
      if (!opts.dryRun) await doCall(env, "/volunteer/mark", { id: entry.id, status: "rejected", reason: "attack_or_drama" });
      rejected.push({ id: entry.id, reason: "attack_or_drama" });
      continue;
    }   /* TA-55 */
    if (AI_MUSIC_RE.test(checkText) || BLOCKED_VOL_RE.test(checkText)) {
      if (!opts.dryRun) await doCall(env, "/volunteer/mark", { id: entry.id, status: "rejected", reason: "blocked_or_ai" });
      rejected.push({ id: entry.id, reason: "blocked_or_ai" });
      continue;
    }
    const kg = entry.title ? keywordGate(entry.title, entry.note || "", entry.author || "") : { pass: true, topics: ["faith", "jesus"] };
    if (kg.pass === false) {
      if (!opts.dryRun) await doCall(env, "/volunteer/mark", { id: entry.id, status: "rejected", reason: kg.reason || "keyword_gate" });
      rejected.push({ id: entry.id, reason: kg.reason || "keyword_gate" });
      continue;
    }
    const sharedBy = entry.name || "Volunteer";
    let seriesId = "";
    if (entry.kind === "church" && !entry.vidId) {
      if (!opts.dryRun) await saveChurch(env, entry);
      if (!opts.dryRun) await doCall(env, "/volunteer/mark", { id: entry.id, status: "live", sharedBy });
      promoted.push({ id: entry.id, kind: "church", author: entry.author, sharedBy });
      continue;
    }
    if (entry.vidId) {
      const meta = await probe(entry.vidId).catch(() => null);
      if (meta && meta.finished && meta.durationSec >= 240) {
        const ser = sliceReplayIntoSeries({
          id: entry.vidId,
          title: meta.title || entry.title || "Community Teaching",
          author: meta.author || entry.author || "Ministry",
          channelId: meta.channelId || "",
          durationSec: meta.durationSec,
          published: meta.published || new Date().toISOString(),
          topics: (kg.topics && kg.topics.length) ? kg.topics : ["faith", "jesus"],
          sourceKind: "volunteer"
        }, { minDurationSec: 240 });
        if (ser) {
          ser.sharedBy = sharedBy;
          ser.addedAt = Date.now();
          seriesId = ser.id;
          if (!opts.dryRun) await saveSer(env, ser);
        }
      }
      if (!opts.dryRun) {
        if (entry.kind === "church") await saveChurch(env, entry);
        await doCall(env, "/ingest/commit", {
          decisions: [{
            vidId: entry.vidId,
            title: (meta && meta.title) || entry.title || "Community Video",
            creator: (meta && meta.author) || entry.author || "Ministry",
            handle: entry.channelHandle || "",
            verse: entry.verseRef || "",
            topics: (kg.topics && kg.topics.length) ? kg.topics : ["faith", "jesus"],
            kids: entry.category === "Kids",
            sharedBy,
            pass: true
          }],
          dryRun: false,
          perCreatorDay: 6
        });
        await doCall(env, "/volunteer/mark", { id: entry.id, status: "live", sharedBy, seriesId });
      }
      promoted.push({ id: entry.id, kind: entry.kind, vidId: entry.vidId, seriesId, sharedBy });
    }
  }
  return { ok: true, checked: items.length, promoted, rejected };
}

/* ---------- faith search (Worker side) ---------- */
export async function faithIntent(env, q) {
  const n = norm(q);
  const cached = await doCall(env, "/intent/get", { q: n });
  if (cached && cached.intent) return Object.assign({}, cached.intent, { cached: true });
  let st = staticIntent(n);
  if (!st) { /* typo tolerance: each query word vs intent keywords, up to 1 edit (2 for long words) */
    const words = n.split(" ").filter((w) => w.length >= 4);
    outer: for (const f of FAITH_INTENTS) {
      const keys = (f.re.source.match(/[a-z]{4,}/g) || []).map((k) => k.replace(/w$/, ""));
      for (const w of words) for (const k of keys) if (editDist(w, k) <= (Math.min(w.length, k.length) >= 6 ? 2 : 1)) { st = { key: f.k, label: f.label, topics: f.topics, verses: f.verses, by: "static_fuzzy" }; break outer; }
    }
  }
  if (st) { await doCall(env, "/intent/put", { q: n, intent: st }); return st; }
  const ai = await aiIntent(env, n);
  if (ai) { await doCall(env, "/intent/put", { q: n, intent: ai }); return ai; }
  return { key: "default", label: { en: "Jesus and the Bible", tl: "Si Jesus at ang Biblia" }, topics: ["salvation", "faith", "hope"], verses: ["John 3:16"], by: "default" };
}

export function editDist(a, b) {
  const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
