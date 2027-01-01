/* curation.js - Build 1231c: improvement-pass blocklist, default-English guard, Togi cap, title cleanup.
 * Applied when serving (feed, more/refill, search, creator, trends) and when the refill/ingest stores new pool items,
 * so removed videos cannot come back through the crons or the live refill. */

import { BLOCKED_ATTACK_VIDS } from "./attack.js";
export const BLOCKED_1231C = new Set([
  /* 19 broken feed videos (deleted/private or region-blocked in US/PH) */
  "e5e881d36dc2", "bHG55eM-Q3w", "d5816ca187de", "Sffx1q3kW88", "96d20b9a45bd", "7FPmc8L_IQE", "e04c044d4a89", "H-4fQ2HWLzg",
  "a370ac7d604b", "sbz_JaK3PNg", "45845d950e7e", "RN4ezNJVTQk", "06b98ba5bab9", "R6aDUhe9fIg", "52af74af645a", "KuBuO-Fv4C0",
  "81853a6fb785", "MIyIXOFFFRo", "d8cf9dfdd87c", "DFcq-aIrIug", "aaadb5e05cd9", "1KlGGx9Zjyc", "dd42adc7bc71", "4MA4drHuzbo",
  "cadece91e9c6", "F3GuYkgIsdE", "921a89d6480f", "UfmFPSZd7B0", "0c2e158e277c", "XGndrBqgfLY", "baf28cea1453", "Vrpdjjmd9_M",
  "82ea7b6b4244", "mhOEJrtTjHY", "1b1634a2c207", "6cnBGeE2OSQ", "4440e7a96760", "mH5J2HzvCr4",
  /* 3 broken approved-pool videos */
  "bbd24bfecdde", "zdU4_bMwkDk", "08456438984c", "M6CO3JX8MlE", "f5101937ea7e", "dwt9mIkl7rQ",
  /* deleted kids video, US-blocked music track */
  "wxhFR0TCUvI", "2ZjUTnbxAFQ",
  /* 5 Spanish video-game streams from a different channel named "Crowder" */
  "2b537b3ef168", "rxkLQ_oWAIY", "4097107ce949", "9HWz4G6mCVM", "a9efeeb977da", "VoNep8CFpUE", "6b49bbb0c0c4", "vY5k9MiiNcg", "83a7615858e9", "kCgJ-oqSRc4",
  /* 3 AI-labeled videos */
  "731f425b38c4", "46FAdAEw0fg", "c29d27a79ab2", "EOt_Db8AGEI", "b120b9cc5466", "OpHBZJAYqNw",
  /* Jan 1 2027: older Joel Cauley uploads (before the latest 200) that are debate, politics, culture-war or callout/exposed clips */
  "-6PpxlytTG0", "-VAmqeugiTY", "-jD8WTNYC8g", "041p2ToZBK4", "12G5uQm_Ia4", "1_CHZnO9aNo", "2JtJAi74tBM", "2YQd-UduNKc", "2eoJO8E1DsI", "2ogcDjrJo0I", "3WU6qVhebRQ", "3_K0wkNpHzQ",
  "3xTE2WxUy_4", "41ng8GonQ-s", "4JdaoRyn860", "4SnOCjcFY9s", "4pSFu_OM-fA", "58-FjlrXuOI", "5RM0NijUVaY", "5X_kLi6cg7c", "60XR4Ay6PiI", "6MtRLJRbcOM", "6przt_yrjkc", "7vemOiO92x8",
  "8PJhs3Yufjc", "9GalH7BvJlo", "9PVAahwEc_Q", "9rhIN2joTXc", "9uEeIUif-dk", "A6bGeSEYvyY", "AfvrSAi3m2Y", "C-CMhZOyMSQ", "C1nlVW_MPHo", "C9zL5vhebRE", "CKpyResDFkY", "CYW4kEyvxxo",
  "CiUOyGPV4bQ", "D94pA2Ch2Ks", "E6NtOETQv3U", "E6svq8W9nWM", "EE7BsikZQIk", "EGpBJkUgpzw", "EvfxiEyMqfc", "F4J2su8WSjY", "FkNp0jFJ0WA", "FmBeeTpnea8", "FrKK_qp5EVo", "FtnBCqzjm0k",
  "GB-tE8qLwNA", "GXP2Czv0mE4", "H24FbDj631E", "H9e4IEUhEfM", "Hkrfs3t9lZw", "HmafpwBdtBs", "I-p4Qri8Kwc", "I-sf9dRUcmM", "I4tBvoVrzuc", "IU9ZnREPMvs", "IYdST_xaXG8", "JCU9oCQgCJE",
  "KEJzRtUHqAA", "KK8fuBY5ZY8", "KbN02Mw-eH0", "KpvMk4PzBgs", "L2YC1aKl6nk", "Lcvylihkdj8", "MEENicudDiE", "Mm9rUnUc5AY", "N8MDwrg9hWg", "NB2OlR1DnSE", "NHnBKDDDv2w", "NP-rRwVPeDU",
  "OgLDve0ABpA", "QLs3yqTFwe8", "Qj1PhZ3Hmrc", "R-fUz-xn8wE", "RVyXOsH4gGg", "RYFWMUqC6DE", "ST7XIg7cdqE", "SdqcgGasE9g", "SnbonI3m2wQ", "SpJZyIvPPFs", "SsmwwWucYNY", "T1AeYWcjDk0",
  "TBXJ38VaBMo", "TVYcP8ePqNI", "Takn7mzHrlU", "TkoWawS5ztI", "Tt1BAzU-Axk", "TtTnAWjtR6I", "U7ruijAq29c", "UBtPDkzANqU", "UWKbPvSVo3A", "VKh8oj90qss", "W1StTlo2BM4", "W7SmEUnrEMo",
  "WmWCNVFG0EQ", "WyqGIMMG2ss", "X3xxBgIuijo", "XLUp6PEJte8", "XQVTnUl5YFY", "ZMh4uPLWcYY", "ZSwSWaqVZU0", "_Vp12dTzOuQ", "_oSyCVLzAN8", "_sqQvblRJ9I", "_vCzSzMiW6k", "aRQgWx7z_fo",
  "adXG3-CshQo", "bLPZMeM7eyI", "bU_cXWCU0x8", "bZ_0uYSPODI", "bfDxUc2lWls", "ce705sB8v68", "cv1xhoNx0N0", "dSVN2A7k71s", "e3rvTvanvcU", "esP_m6KgclI", "f12_5C_nxkk", "fA4JkF3B_LE",
  "faUZg8EN0R8", "fjHKISjkeF8", "gRhjj-Zf0II", "iZXGzAQ9fN4", "ic40_BT3pF8", "ig1hJa-e1zM", "jxFpYLhE3eY", "k0gezIEsl2Y", "k7enUoxMuyA", "kJcICWCOcaQ", "kNugI85v3oE", "koFeAAT9p3M",
  "kr3LTNAP1jk", "lXjsF7JG6vk", "lyH8cxdgb5k", "mh9VCHMjxGY", "nLzr2uHwnoM", "ngjHi2rFK0Q", "ns5GMTpGOn8", "nt-9Jhng4HA", "o6O92MpgbLQ", "oQpPujhAN18", "p2NOHGtMOM4", "psn8QMH44Uw",
  "q38jDepkk3E", "qiJxVmtS4sg", "quOTOCsxi5Y", "rAzdB1avhxg", "rkcGP_Ek3EE", "sFU7uBwFf68", "seJdlnG7MNg", "sgUPEqT_cT4", "skcE8fduFQc", "sqIu32qWT08", "ssqDqY9hEKU", "stOkOknNYYc",
  "t1sFSb4Hn5A", "t8V_EBX3kcw", "tn-CPqAU0wA", "tpPkr5qOIRU", "twM0pBSVLVw", "uFszJ5uVX0M", "uJN6xN1IOj0", "uV99Xzf56Bc", "v1r6TAQJato", "vuSUutsrMvQ", "w0g1t458v74", "wQT_TBVhh7A",
  "wQoYrNOgRuI", "wYJ__UwrGjM", "weCSmPtnQoM", "x8ngayZpOnE", "xBiQ7Al50lQ", "xOxNmVIueZA", "x_DahGuhyFs", "y2KRFF_0gWc", "ybCBGzMCq2w", "znTN1ulNgCw", "oNKAZJdgp88", "2PfbbdqBKKY",
  "w-FcrStS7Ak", "uGnKkWW0kto", "SUTa-ArQFfo", "2daXq13ogZA", "F4J1fiG93HU", "BbTUBHu1Avo", "meijFJ8IV9A", "V_0VBEXiHtI", "xD_bYrELOTE", "4qlIJsCwFGI", "wrH6ExH0aZQ", "7oJV8em_ne0",
  "yBj5QalLQI0", "G_OyS75HXFE",
  /* Jan 1 2027: Joel Cauley uploads skipped by review (debate/politics/culture-war, spam tags, long-form, off-topic) */
  "5dZQPnmNJZ8", "aOumnoCkznI", "8Z-Qr56wAz8", "p11QuOe2t7c", "GiR056ZSOW0", "sMfSb-PbOBE", "ThZEHKsfkhY", "fnMlaji9bR8", "8DSrm49OvJg", "i1fauIzozOg", "hX-d3fjrHtY", "XsqOuJQdlsw", "y3hi0U7bgCM", "FmOUrA-qs7Q", "YXTeJ4ZzRI4", "dHyJMUBbDNI", "cnOs3tBko6s", "UcFm4PxRSuQ", "fSYTqaETW5U", "8UE6tN4HDhQ", "t3Oz8iqZpd0", "mIVC3XZFf3c", "pOx5m1YWD8Q", "__X2npOW1go", "iFT6UrHHhRU", "OUo_VBrRqKQ", "gEKhSm4f2Gs", "LJKzXlgn2sY", "mdynssouWxI", "ttdpYYQ5GP4", "jpd85ZmPl4I", "VsSY2vTLPKY", "bZHWxwRbifk", "Hx-aMvSnD84", "gLlToXVrGQs", "aEbCyhXQtaE", "GEy5r7UOg7c", "ZpMAyagTta0", "fGhzP_IdMpI", "pyO0E__CC-4", "YnVXwmAAxGQ", "lf3mmvk6YDk", "CMM3R4iEWro", "Ms3S6euW9M4", "Kx98K38HhqY", "zNk5Od2Umyk", "xfIOI442s3k", "2fPyAiyYUj4", "ORwbeh3uFOE", "CwOGtsMfSak", "V7QppBwUEAQ", "OUeHI9kcK9w", "jKVw-l0TfeA", "Tk5-uHxzNaE", "sOGwdjrgQ3Q", "KcYXqOivMbw", "JNPWRIdyPOs", "gcRXAFgRV-U", "91zqED2SmU8", "jk5WpZV8dgw", "13zFe3vonvM", "j_N0bGPzmX4", "eqAZkBEZnMs", "PNmlpW6XQo4", "cLatBEue7jA", "rPGKULLBF0Y", "JKoyCyhvICE", "CqfJ73bGPYM", "NP06uqktS4M", "mvkZBl-V0WY", "aOcflf2TfMY", "niIIYrTLkw0", "wiPNGjzVCCM", "eVAv0FDHSRw", "rU1jEk04qF8", "w5yuZg8fMZY", "qm5gAjtJLCM", "rScDhICTosc", "ZpghTe-XAT0", "ojypqtSF5jU", "fecRK2EzLi4", "bo812fc63Ak", "2HOJ6cz8MSI", "NQeCHf-K27Y", "s917Tp50Agk", "FvY2CfcC6W4",
  /* 2 political-angle Greg Laurie replays */
  "rp_IOj9kYrPUtU", "IOj9kYrPUtU", "rp_f2aWolwgXCw", "f2aWolwgXCw"
]);

/* Non-English videos moved out of default English Reels into opt-in language packs (app/filipino-pack.json). */
export const NON_EN_DEFAULT = new Set([
  "009adeb39a9e", "E4Qi8KHL3kg", "030268a14c3b", "DwiQTqbrkV4", "fd245af8cf7e", "CHrN-FEpq4c", "0ff23f53d16f", "TVvAeTa2E-k",
  "23f010fb5ed1", "z6z06KnuadQ", "444e46b8e374", "LdCRkdmQRKs", "5c27ea759f70", "zirLPlM5A7M", "d25d57e5b099", "hf63N2SczkM",
  "e2c80f5690bd", "xLXFL_Y1uYg", "f81a5c473392", "pDt-R8VMWXg",
  "c1dc0b9309c7", "IF4aAJ-sgYg",
  "d7f5b3888726", "L0w7BgMUDro", "d5c3444b2264", "5cg5GdArzUU", "8d6e8fee913f", "EHULlKEOZ94", "0f34b3967df0", "02j3GDdn0Jw",
  "3ea1528da077", "KhNXc9dhmY0", "a9f1d3e098b4", "gb28SPjipIs", "b8629c3deceb", "PAsK75IMeCs",
  "b46bf0045bca", "j--_EuZTKyQ",
  /* review item whose title is French */
  "306379f03502", "S6Sx2YAqQfA"
]);

/* Togi cluster: keep the 2 strongest testimonies, hold the other 33 out of rotation. */
export const TOGI_KEEP = new Set(["742fedc8defb", "oIC9IylUdJ0", "87c0a5ea1231", "QwQ3rGbj50I"]);
export const TOGI_HOLD = new Set([
  "5217e09098bd", "Pe-aCWNQE8c", "0fc6d7c79c8a", "C5PBZhH4U60", "6deca6bb4764", "n2nqJVm2gsQ", "83df251a0c44", "pphWAhGxN58",
  "9f3d5a58b844", "4FwNMeDrlwk", "e017bbe1a571", "mPGbyIWVNdY", "dbdbd891d150", "O4zJM4vWsA4", "7a9c61a26117", "eBrkeBU1HGQ",
  "e2c4741a37b9", "ceeel1r_AJc", "ad2dae53d213", "X0bqORPu_uY", "c42acba341cb", "vKx7bNeGAYU", "74122d9339c8", "aPYrUSRwNyc",
  "1bc52dd04787", "H5hZnlqetQA", "c9056186bb95", "Mw-KjlvBjE0", "507c3e056b63", "aMbp9tRFyo4", "f32418439dfc", "jvDQPMaZA7Q",
  "ce0ffa2d8d8f", "cPlMO-cwl_w", "61a2b351b463", "GQf-50CpZIQ", "0c8a42168bac", "g6mw0RdfB0I", "3ea4a03769b5", "D7uvudX-iqQ",
  "f305f735882b", "1APHfQkQWqg", "4d653ada51b7", "znsUY3MdqXQ", "2592b4841fa9", "k8qL_wMITAc", "4df96238933c", "9LrtNs9AxO8",
  "5658ab2b6d6a", "kOsephmYslw", "64a96e69b746", "EWDlFM6bih8", "684cd3cdf607", "DH4XQtMsC2g", "69dbf9bf025f", "aabS6foPItg",
  "86db07315a98", "7r-pqbkOeEk", "8de3d92feade", "qUNNL1-9AIU", "9874f0475acc", "AjJQO6r6dqY", "d4a449e00154", "JelkaK8IjTc",
  "e049a30a10de", "fsADmZq346I"
]);

const GAME_PROMO_RE = /\b(can you find jesus|find jesus in|spot jesus|hidden jesus|blessen|codeinfaith games)\b/i;
export function isCuratedOut(v) {
  if (!v) return false;
  if (GAME_PROMO_RE.test((v.title || "") + " " + (v.author || ""))) return true;
  const id = String(v.id || ""), vid = String(v.vidId || v.v || "");
  return BLOCKED_1231C.has(id) || (vid && BLOCKED_1231C.has(vid)) || NON_EN_DEFAULT.has(id) || (vid && NON_EN_DEFAULT.has(vid)) || TOGI_HOLD.has(id) || (vid && TOGI_HOLD.has(vid));
}
export function isBlockedVid(vid) { return !!vid && BLOCKED_1231C.has(String(vid)); }
export function dropCurated(arr) { return Array.isArray(arr) ? arr.filter((v) => !isCuratedOut(v)) : arr; }

/* ---------- title cleanup (display + ingest) ---------- */
const SMALL = new Set(["a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "for", "with", "at", "by", "from", "is", "as", "vs"]);
const KEEP_UPPER = new Set(["KJV", "NIV", "ESV", "NKJV", "NLT", "NASB", "AMP", "TV", "USA", "US", "UK", "II", "III", "IV", "VI", "VII", "VIII", "IX", "BT", "HD", "DJ", "CCM", "OT", "NT"]);
const SACRED = { god: "God", gods: "God's", jesus: "Jesus", "jesus's": "Jesus's", christ: "Christ", "christ's": "Christ's", lord: "Lord", "lord's": "Lord's", holy: "Holy", spirit: "Spirit", bible: "Bible", biblical: "Biblical", christmas: "Christmas", gospel: "Gospel", savior: "Savior", messiah: "Messiah", father: "Father" };

function capWord(w, first) {
  const bare = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’]+$/gu, "");
  if (KEEP_UPPER.has(bare)) return w;
  if (bare.length >= 2 && bare.length <= 3 && bare === bare.toUpperCase() && /\p{L}/u.test(bare) && !SMALL.has(bare.toLowerCase()) && !/^(THE|AND|FOR|YOU|WHO|BUT|NOT|ALL|HIS|OUR|ARE|WAS|HAS|HAD|CAN|MAY|OUT|NOW|WAY|DAY|MAN|SON|ONE|TWO|SEE|GET|LET|SAY|WHY|HOW|DID|ITS|SHE|HER|HIM|USE|OWN|YET|TOO|ANY|NEW|OLD|BIG|TOP|END|JOY|SIN|WAR|RUN|GOD|NO|ME|MY|WE|US|IT|BE|DO|GO|SO|IF|OR|ON|IN|TO|OF|AT|BY|UP|OH|HE|AS|IS|AM|AN)$/.test(bare)) return w;
  let lw = w.toLowerCase();
  lw = lw.replace(/\p{L}[\p{L}'’]*/gu, (m) => (SACRED[m] ? SACRED[m] : m));
  if (!first && SMALL.has(bare.toLowerCase())) return lw;
  return lw.replace(/\p{L}/u, (c) => c.toUpperCase());
}

export function cleanTitle(raw) {
  let t = String(raw == null ? "" : raw);
  const orig = t;
  t = t.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => { try { return ch.normalize("NFKC"); } catch (e) { return ch; } });
  t = t.replace(/^\s*(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)?title\s*:\s*/iu, "");
  /* hashtags (keep "#2106"-style episode numbers) */
  t = t.replace(/#[^\s#|,)\]]+/gu, (m, off, s) => { if (/^#\d+$/.test(m)) return m; const prev = off > 0 ? s[off - 1] : ""; return prev && !/\s/.test(prev) && /[\p{L}\p{N}\p{Extended_Pictographic}\uFE0F.!?:)\]'"]/u.test(prev) ? "" : ""; });
  t = t.replace(/\(\s*\)|\[\s*\]/g, "");
  /* repeated "ft. X" suffix */
  const ft = t.match(/\bft\.?\s+([\w.&' ]+?)\s*(?:\(|$)/i);
  if (ft) {
    const name = ft[1].trim();
    const re = new RegExp("\\bft\\.?\\s+" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
    let n = 0;
    t = t.replace(re, (m) => (++n > 1 ? "" : m));
    t = t.replace(/\s{2,}(?=\()/g, " ");
  }
  /* ALL CAPS -> title case (only when the title is mostly capitals) */
  const letters = t.replace(/[^\p{L}]/gu, "");
  const upper = letters.replace(/[^\p{Lu}]/gu, "");
  const capsWords = (t.match(/\b\p{Lu}[\p{Lu}'’]{2,}\b/gu) || []).length;
  if (letters.length >= 6 && (upper.length / letters.length >= 0.8 || (capsWords >= 3 && upper.length / letters.length >= 0.5))) {
    let first = true;
    t = t.split(/(\s+)/).map((w) => {
      if (/^\s+$/.test(w) || !w) return w;
      const parts = w.split(/([|:\-\u2013\u2014])/);
      const out = parts.map((p) => { if (!p || /^[|:\-\u2013\u2014]$/.test(p)) { if (p) first = true; return p; } const r = capWord(p, first); if (/\p{L}/u.test(p)) first = false; return r; });
      return out.join("");
    }).join("");
    t = t.replace(/([.!?]\s+)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
  }
  /* emoji spam: keep at most 2 emoji */
  let emo = 0;
  t = t.replace(/(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu, (m) => (++emo > 3 ? "" : m));
  t = t.replace(/\s{2,}/g, " ").replace(/\s+([|,.!?])/g, (m, p) => (p === "|" ? " |" : p)).replace(/[\s|\-\u2013\u2014,:;]+$/u, "").replace(/^[\s|\-\u2013\u2014,:;]+/u, "").trim();
  return t || orig;
}

/* Jan 1 2027: ids that must never play from a direct ?v= link or appear in search, for every creator.
 * Covers the curation blocklist (BLOCKED_1231C, incl. the Joel Cauley review skips) and the blocked attack videos.
 * Language-pack and Togi-hold ids are NOT included (those are rotation choices, not blocked content). */
export function isDirectLinkBlocked(vid) {
  const id = String(vid || "").trim();
  if (!id) return false;
  return BLOCKED_1231C.has(id) || BLOCKED_ATTACK_VIDS.has(id);
}
export const DIRECT_LINK_FALLBACK_ID = "Sffx1q3kW88";   /* a removed video: the app already shows its normal "This video isn't available on JesusReels right now." state, and swiping continues into Reels */
export function directLinkGuardJs() {
  const ids = [...BLOCKED_1231C, ...BLOCKED_ATTACK_VIDS].filter((x) => /^[A-Za-z0-9_-]{11}$/.test(x));
  return "(function(){try{var B=new Set(" + JSON.stringify(ids) + ");" +
    "var q=new URLSearchParams(location.search),v=q.get('v');if(!v)return;" +
    "var m=v.match(/^(?:(?:replay|live|yt|ms|vid|clip):)?([A-Za-z0-9_-]{11})$/i)||v.match(/:([A-Za-z0-9_-]{11})$/);var id=m?m[1]:v;" +
    "if(!B.has(id)&&!B.has(v))return;" +
    "q.set('v'," + JSON.stringify(DIRECT_LINK_FALLBACK_ID) + ");" +
    "history.replaceState(history.state,'',location.pathname+'?'+q.toString()+location.hash);" +
    "}catch(e){}})();\n";
}
