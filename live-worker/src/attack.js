/* attack.js - TA-55 (Dec 19 2026): owner rule "We don't want attack videos on platform".
 * Zero attack / drama / callout / "exposed" / heresy-hunter / "why I don't listen to [church or worship band]"
 * / reaction hit-piece videos anywhere on JesusReels (feed, search, creator sheets, ingest, crons, volunteer adds).
 * Scoped on purpose: uplifting sermons, testimonies ("Why I left atheism for Jesus", healing from church hurt),
 * spiritual-warfare / deliverance teaching, "called out BY God", Bible teaching about false teachers (unless it
 * names a church, pastor or worship band), official worship artists' own videos and apologetics stay allowed. */

export const BLOCKED_ATTACK_CHANNEL_IDS = new Set(["UCQpxD8vZ9HK-fyphmrxDzSw"]);
export const BLOCKED_ATTACK_CHANNEL_RE = /real\s*talk\s*with\s*jordan\s*riley/i;
export const BLOCKED_ATTACK_VIDS = new Set(["7dDpDjqMOf0"]);

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'").replace(/\s+/g, " ").trim();

/* Churches, pastors, worship bands and Christian leaders a hit-piece usually targets */
const NAMES = "elevation|bethel|hillsong|jesus culture|maverick city|brandon lake|furtick|todd white|todd bentley|osteen|kenneth copeland|copeland|joyce mey[eo]r?s?|t\\.?d\\.? jakes|bill johnson|kari jobe|john hagee|hagee|allen parr|craig groeschel|groeschel|robert morris|carl lentz|benny hinn|chris oyakhilome|pastor chris|north point|bolaji idowu|rich wilkerson";
const TGT = "(?:churches|church|pastors?|preachers?|priests?|popes?|ministr(?:y|ies)|worship|bands?|artists?|singers?|songs?|music|ccm|leaders?|apostles?|prophets?|bishops?|christians?|christianity|denominations?|congregations?|megachurch(?:es)?|" + NAMES + ")";
const R = (src, flags = "i") => new RegExp(src.replace(/NAMES/g, NAMES).replace(/TGT/g, TGT), flags);

const LEFT_GOOD_RE = R("\\bwhy i left .{0,40}\\bfor (?:jesus|christ|god)\\b|\\bwhy i left .{0,30}\\b(?:and|then) (?:found|met|chose|followed) (?:jesus|christ|god)\\b|\\bwhy i left (?:the |my )?(?:atheis\\w*|new age|witch\\w*|wicca|occult|islam|muslim\\w*|satanis\\w*|cults?|gangs?|drugs?|addiction|sin\\w*|darkness|the world|fame|hollywood)\\b");
const NAMED_RE = R("\\b(?:NAMES)\\b");

/* [pattern, optional allow-exception] */
const RULES = [
  /* "Why I don't listen to Elevation Worship" and "don't / stop listening to <church|pastor|band>" */
  [R("\\bwhy (?:i|we) (?:don't|dont|do not|no longer|stopped|won't|will not|never) (?:listen|listening) to\\b"), R("\\bwhy (?:i|we) (?:don't|dont|do not|no longer) (?:listen|listening) to (?:the |my )?(?:devil|satan|enemy|fear|lies|doubt|doubts|negative|haters|condemnation|world)\\b")],
  [R("\\b(?:don't|dont|do not|stop|never|shouldn't|should not) (?:listen|listening) to (?:songs (?:written )?by )?(?:TGT)\\b")],
  [R("\\bshould (?:christians|churches|we|you) (?:sing|listen to|use|play)\\b.{0,50}\\b(?:TGT)\\b")],
  [R("\\bwe (?:do not|don't|dont) (?:use|sing|play) (?:TGT)\\b")],
  [R("\\bpastors safe to listen to\\b")],
  /* leaving the church / Christianity, deconstruction */
  [R("\\b(?:why|here's why|how) (?:i|we) (?:left|quit) (?:the |my )?(?:TGT)\\b|\\bleft (?:the |my )?church\\b|\\bleaving (?:the )?(?:church|christianity)\\b|\\bleave (?:the )?church\\b|\\bleft christianity\\b|\\bleaving christianity\\b|\\bwhy (?:i'm|i am) (?:no longer|not) (?:a |an )?christian\\b|\\bex-?(?:vangelical|evangelical|christian)s?\\b"), LEFT_GOOD_RE],
  [R("\\bdeconstruct\\w*\\b")],
  /* exposed / exposing a church, pastor, worship band */
  [R("\\b(?:exposed|exposing|exposes)\\b.{0,60}\\b(?:TGT)\\b|\\b(?:TGT)\\b.{0,60}\\b(?:exposed|exposing|exposes)\\b|\\bexposé\\b"), R("\\b(?:new age|ayahuasca|occult|witch\\w*|freemason\\w*|free ?mason\\w*|satan\\w*|devil|cult)\\b|\\bexposing (?:wounds|the veil)\\b|\\bexpos\\w* (?:the )?lies?\\b")],
  [R("\\btruth about (?:the |this |that )?(?:TGT)\\b")],
  /* false-teacher / heresy hunters: block when aimed at a named church / pastor / band, or "exposed" framing */
  [R("\\bfalse (?:teachers?|prophets?|apostles?|pastors?|christians?|church(?:es)?)\\b"), R("^(?!.*\\b(?:NAMES|exposed|exposing|worst|popular|avoid these|called out|calls out)\\b).*")],
  [R("\bheresy\b|\bheretic\w*\b|\bfake (?:teachers?|pastors?|prophets?)\b"), R("^(?!.*\b(?:NAMES|exposed|exposing)\b).*")],
  [R("\\bcall(?:s|ed|ing)?[- ]out\\b|\\bcall[- ]?outs?\\b"), R("\\bcalled out,? (?:to|by|of) (?:god|jesus|the lord|christ|him|comfort|darkness)\\b|\\bcall(?:ed|ing)? out to (?:god|jesus|the lord|him)\\b|\\bcalled out of\\b|\\bcalled out assembly\\b|\\bcalled out with\\b|\\bsamuel called out\\b|\\bepisode of called out\\b|^(?!.*\\b(?:pastor|church|NAMES)\\b).*\\bcalled out\\b(?!.*\\b(?:pastor|church|NAMES)\\b)")],
  [R("\\b(?:NAMES)\\b.{0,30}\\b(?:says?|said) (?:something )?demonic\\b|\\b(?:demonic|satanic)\\b.{0,20}\\b(?:NAMES)\\b|\\b(?:NAMES)\\b.{0,30}\\b(?:is|are) (?:demonic|satanic)\\b")],
  [R("\\bbeware of (?:the )?(?:TGT)\\b"), R("\\bbeware of (?:the )?false (?:prophets?|teachers?)\\b(?!.*\\b(?:NAMES)\\b)")],
  [R("\\bavoid (?:this |these )?(?:TGT)\\b|\\breasons to avoid\\b|\\bif your pastors? does this\\b")],
  [R("\\bis .{1,40}\\ba cult\\b|\\bcult (?:leader|alert|exposed)\\b")],
  [R("\b(?:apostasy|apostate) of (?:NAMES)\b|\b(?:church(?:es)?|denominations?) (?:is |are )?apostate\b|\bapostate\w*\s+(?:christian\s+)?denominations?\b|\bapostate church\b")],
  [R("\\bwol(?:f|ves) in sheep'?s? clothing\\b.{0,40}\\b(?:NAMES)\\b|\\b(?:NAMES)\\b.{0,30}\\bwol(?:f|ves) in sheep")],
  /* reaction hit-pieces and takedowns of named pastors */
  [R("\\breact(?:s|ing|ion)? to\\b.{0,50}\\b(?:TGT|sermon)\\b"), R("\\b(?:crowd|disciples?|pharisees|people|peter|mary|woman|children|kids) reacts?\\b")],
  [R("#christianreacts\\b")],
  [R("#(?:reaction|reacts)\\b"), R("^(?!.*\\b(?:NAMES|pastor|church hurt|exposed|exposing)\\b).*")],
  [R("\\b(?:NAMES)\\b.{0,40}\\b(?:loses|lost) (?:his|her|their) mind\\b|\\b(?:NAMES)\\b.{0,40}\\b(?:mocks?|mocked) god\\b|\\bshould end (?:NAMES)(?:'s)? career\\b|\\b(?:NAMES)\\b.{0,30}\\b(?:banned|mocks|god almighty)\\b|\\bscripture is not about us,? (?:NAMES)\\b|\\b(?:NAMES)\\b said this about god\\b")],
  /* TA-55b: named-leader takedowns + reaction-channel callouts ("X is Evil #reaction", "Watch out for X's lies") */
  [R("\\bshould end (?:\\w+ ){0,2}(?:NAMES)(?:'s)? career\\b|\\bscripture is not about us,? (?:\\w+ )?\\w*\\b.{0,0}|\\b(?:NAMES)\\b.{0,40}\\b(?:recibe criticas|deny|denies|denied) the trinity\\b|\\b(?:pastor|megachurch|minister)\\b.{0,40}\\bcompares?\\b.{0,40}\\b(?:cocaine|drugs?|weed)\\b|\\bfalse teaching from\\b")],
  [R("#(?:reaction|christianreaction|christianreacts)\\b"), R("^(?!.*(?:\\b(?:is|are) evil\\b|\\bwatch out for\\b|\\bis (?:very )?dangerous\\b|\\blies\\b|\\bheretic|\\bfalse\\b)).*")],
  /* drama / criticism aimed at worship bands, churches, pastors */
  [R("\\b(?:misleading|misleads|mislead) (?:christians|the church|believers)\\b|\\b(?:hidden )?(?:dangers?|problems?) (?:of|with) (?:modern |contemporary |popular )?(?:worship|christian music)\\b|\\bnot for real christians\\b|\\b(?:TGT)\\b.{0,50}\\b(?:stark warning|views drops?|scandals?|controvers\\w*|recibe cr\\w*ticas|critic\\w*)\\b|\\bsecret about\\b.{0,40}\\b(?:TGT)\\b|\\bclowns\\b.{0,60}\\b(?:TGT)\\b|\\bshocking teaching by\\b|\\bthis (?:\x22)?\s*pastor(?:\x22)?\s*said what\\b|\\bthis is what these churches are doing\\b|\\bcounterculture\\b.{0,40}\\b(?:NAMES)\\b|\\b(?:NAMES)\\b.{0,40}\\bcounterculture\\b")],
  [R("\\bchurch drama\\b|\\bchurch gossip gone wrong\\b|\\b(?:pastor|church|bishop)\\b.{0,30}\\b(?:scandal|controversy)\\b|\\b(?:scandal|controversy)\\b.{0,40}\\b(?:church|pastor|NAMES)\\b")],
];

export function isAttackOrDramaVideo(title, channelName, channelId, vidId) {
  const ch = norm(channelName);
  if (channelId && BLOCKED_ATTACK_CHANNEL_IDS.has(String(channelId))) return true;
  if (BLOCKED_ATTACK_CHANNEL_RE.test(ch)) return true;
  if (vidId && BLOCKED_ATTACK_VIDS.has(String(vidId).replace(/^yt_/, ""))) return true;
  const t = norm(title);
  if (!t) return false;
  for (const [re, allow] of RULES) {
    if (!re.test(t)) continue;
    if (allow && allow.test(t)) continue;
    return true;
  }
  return false;
}

/* Convenience for video objects from any source (stored, live YouTube, series parts). */
export function isAttackVideoObj(v) {
  if (!v) return false;
  const ch = [v.author, v.creator, v.channelName, v.handle, typeof v.channel === "string" && v.channel !== "main" && v.channel !== "cartoons" ? v.channel : ""].filter(Boolean).join(" ");
  return isAttackOrDramaVideo(v.title || v.t, ch, v.channelId || "", v.vidId || v.v || v.id || "");
}
