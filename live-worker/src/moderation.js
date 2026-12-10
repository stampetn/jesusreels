/**
 * Tampo Healing Room - server-side text moderation (EN + Tagalog/Taglish).
 * Pure functions, no I/O, so they are easy to unit-test.
 */

/* Leetspeak + accent folding so "g@g0", "pvt4ng 1na", "fÜck" are still caught. */
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "|": "l", "+": "t" };
export function fold(s) {
  return String(s || "")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[01345784@$!|+]/g, (c) => LEET[c] || c);
}

/* Profanity + slurs. Each entry is a regex source applied to folded text with letter-boundaries.
   Repeated letters are tolerated (fuuuck) by the (x)+ form. Keep this list server-side only. */
const BAD_EN = [
  "f+u+c+k+\\w*", "f+u+k+", "f+c+k+", "m+o+t+h+e+r+f+\\w*", "s+h+i+t+\\w*", "b+i+t+c+h+\\w*", "a+s+s+h+o+l+e+\\w*", "b+a+s+t+a+r+d+\\w*",
  "d+i+c+k+(?:head)?s?", "p+u+s+s+y+", "c+u+n+t+s?", "s+l+u+t+s?", "w+h+o+r+e+s?", "n+i+g+g+(?:e+r+|a+)s?", "f+a+g+(?:g+o+t+)?s?",
  "r+e+t+a+r+d+(?:e+d)?s?", "k+y+s+", "kill\\s*your\\s*self", "dumbass", "jackass", "wtf", "stfu"
];
const BAD_TL = [
  "p+u+t+a+n+g?\\s*i+n+a+\\w*", "p+u+t+a+\\w*", "t+a+n+g+\\s*i+n+a+\\w*", "t+a+n+g+i+n+a+\\w*", "t+a+n+i+n+a+", "g+a+g+o+\\w*", "g+a+g+a+",
  "t+a+r+a+n+t+a+d+[oa]+", "u+l+[ou]+l+", "b+o+b+o+\\w*", "t+a+n+g+a+", "p+a+k+y+u+", "p+a+k+s+h+e+t+", "p+u+n+y+e+t+a+",
  "l+e+c+h+e+", "k+u+p+a+l+", "b+u+r+a+t+", "t+i+t+i+", "p+u+k+e+", "p+e+k+p+e+k+", "k+a+n+t+o+t+\\w*", "j+a+k+o+l+\\w*",
  "h+i+n+d+o+t+\\w*", "p+o+k+p+o+k+", "s+i+r+a+\\s*u+l+o+", "h+a+y+o+p+\\s*k+a+", "b+w+i+s+e+t+", "i+n+u+t+i+l+", "e+n+g+o+t+", "u+l+a+g+a+"
];
const BAD_RE = new RegExp("(?<![a-z])(?:" + BAD_EN.concat(BAD_TL).join("|") + ")(?![a-z])", "gi");

/* Words that make a nickname unacceptable (impersonation). */
const RESERVED = /(?<![a-z])(buddy|tampo\s*buddy|admin|moderator|mod|official|jesus|god|diyos|panginoon|system|tampo\s*app)(?![a-z])/i;

/* Links, e-mails, handles and phone numbers. */
const URL_RE = /(?:https?:\/\/|www\.|\b[a-z0-9-]{2,}\s*(?:\.|\[\.\]|\(dot\)|\sdot\s)\s*(?:com|net|org|ph|io|co|me|ly|gg|app|xyz|info|biz|link|site|online|shop|tk|to|tv|be|gl)\b|\b(?:bit\.ly|t\.me|wa\.me|fb\.me|m\.me|discord\.gg)\b)/i;
const EMAIL_RE = /[a-z0-9._%+-]+\s*(?:@|\(at\)|\[at\])\s*[a-z0-9-]+\s*(?:\.|\(dot\))\s*[a-z]{2,}/i;
const PHONE_RE = /(?:\+?63|0)\s*9\d{2}[\s.-]*\d{3}[\s.-]*\d{4}|(?:\d[\s.-]?){8,}/;
const HANDLE_RE = /(?:^|\s)@(?!buddy\b)[a-z0-9_.]{3,}/i;

export function findBlocked(text) {
  const s = String(text || "");
  if (URL_RE.test(s)) return "link";
  if (EMAIL_RE.test(s)) return "email";
  if (PHONE_RE.test(s)) return "phone";
  return null;
}

/* Mask profanity in the ORIGINAL text, using positions found in the folded text (same length per char). */
export function maskBad(text) {
  const orig = String(text || "");
  const chars = Array.from(orig);
  if (chars.length !== orig.length) {
    /* astral chars (emoji) shift indexes; fold per code point to keep alignment */
  }
  const foldedChars = chars.map((c) => { const f = fold(c); return f.length === 1 ? f : (f[0] || c); });
  const folded = foldedChars.join("");
  let hit = false;
  const out = chars.slice();
  folded.replace(BAD_RE, (m, ...rest) => {
    const idx = rest[rest.length - 2];
    hit = true;
    for (let i = idx + 1; i < idx + m.length; i++) if (/\S/.test(out[i])) out[i] = "*";
    return m;
  });
  return { text: out.join(""), masked: hit };
}
export function hasBad(text) { return maskBad(text).masked; }

export function cleanText(s, max) {
  return String(s || "")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\n{3,}/g, "\n\n").replace(/[ \t]{3,}/g, "  ")
    .trim().slice(0, max);
}

export function validateNick(raw) {
  const nick = cleanText(raw, 40).replace(/\s+/g, " ");
  if (nick.length < 3 || nick.length > 20) return { ok: false, code: "nick_length" };
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(nick)) return { ok: false, code: "nick_chars" };
  if (hasBad(nick) || RESERVED.test(fold(nick))) return { ok: false, code: "nick_bad" };
  if (findBlocked(nick) || /\d{5,}/.test(nick)) return { ok: false, code: "nick_bad" };
  return { ok: true, nick };
}

/* Duplicate-spam key: lowercase, letters only, collapsed repeats. */
export function dupKey(s) { return String(s || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").replace(/(.)\1+/g, "$1").slice(0, 120); }

/* ---------- Heavy-post (venting / complaining / blaming / gossip) heuristics ---------- */
const NEG = [
  "hate", "annoying", "annoyed", "sucks", "unfair", "useless", "worst", "stupid", "idiot", "disgusting", "liar", "fake", "selfish",
  "toxic", "can't stand", "cant stand", "sick of", "fed up", "so done", "pathetic", "ugh", "always late", "never listens", "ruined",
  "nakakainis", "kainis", "inis na inis", "nakakabwisit", "badtrip", "bad trip", "sawang sawa", "sawa na", "walang kwenta", "walang kuwenta",
  "pangit ugali", "pangit ng ugali", "plastik", "plastic", "sinungaling", "manloloko", "traydor", "taksil", "walang hiya", "walanghiya",
  "nakakasuka", "nakakairita", "irita", "suklam", "kadiri", "ayoko na sa", "galit na galit", "pikon", "selfish", "walang utang na loob"
];
const BLAME = [
  /\b(?:my|our)\s+(?:husband|wife|bf|gf|boyfriend|girlfriend|partner|ex|boss|manager|mom|mother|dad|father|mother[- ]in[- ]law|in[- ]laws?|sister|brother|friend|bestfriend|coworker|co-worker|officemate|neighbou?r|teacher|classmate|pastor|landlord)\b/i,
  /\b(?:she|he|they|her|him|them)\s+(?:always|never|is so|are so|keeps?|ruined|doesn'?t care|don'?t care|lied)\b/i,
  /\b(?:it'?s|its)\s+(?:all\s+)?(?:his|her|their)\s+fault\b/i,
  /\bbecause of (?:him|her|them)\b/i,
  /\b(?:asawa|jowa|nanay|tatay|biyenan|byenan|amo|boss|kapatid|kaibigan|bestfriend|katrabaho|kapitbahay|ex)\s+(?:ko|namin)\b/i,
  /\b(?:siya|sila)\s+(?:kasi|talaga|lagi|palagi|na naman)\b/i,
  /\bkasalanan\s+(?:niya|nila|nya|nla)\b/i,
  /\bdahil\s+sa\s+(?:kanya|kaniya|kanila)\b/i,
  /\b(?:si|sina|kay|kina)\s+[A-Z][a-z]{2,}/,
  /\b(?:chismis|tsismis|chika|marites|did you hear|alam niyo ba|alam nyo ba)\b/i
];
export function heavyScore(text) {
  const s = " " + String(text || "").toLowerCase() + " ";
  let n = 0;
  for (const w of NEG) if (s.includes(w)) n++;
  const raw = String(text || "");
  for (const re of BLAME) if (re.test(raw)) n += 1.5;
  if (/!{3,}/.test(raw)) n += 0.5;
  if (raw.length > 20 && raw.replace(/[^A-Z]/g, "").length > raw.replace(/[^a-zA-Z]/g, "").length * 0.6) n += 0.5;
  return n;
}
/* "heavy" = looks like venting, blaming or gossip (posted, but Buddy redirects kindly). */
export function isHeavy(text) { return heavyScore(text) >= 2; }
