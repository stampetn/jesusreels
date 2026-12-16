// Clip-level gate keyword checks (owner rules, Dec 16 2026). AI gate prompt is checked for the clip-not-channel rule.
import { keywordGate, staticIntent } from "../src/ingest.js";
import fs from "node:fs";
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + (x || ""))); };
const cases = [
  ["Nephilim giants found? The truth they hid", "Example Trusted Channel", false],
  ["Diddy party secrets exposed", "Example Trusted Channel", false],
  ["He walked into a Satanic church...", "Example Trusted Channel", false],
  ["Psychic reads stranger, then meets Jesus", "Someone", false],
  ["Jesus sets the demon-possessed man free | Mark 5", "Example Trusted Channel", true],
  ["Baptism Sunday: new life in Christ!", "Example Trusted Channel", true],
];
for (const [t, c, want] of cases) { const k = keywordGate(t, "", c); const got = k.pass !== false; ok((want ? "keep: " : "skip: ") + t, got === want, JSON.stringify(k)); }
const src = fs.readFileSync(new URL("../src/ingest.js", import.meta.url), "utf8");
ok("AI prompt: judge the clip, not the channel (secular artist's hymn/gospel moment OK)", /Judge the CLIP, not the channel/.test(src) && /hymn or gospel song/.test(src));
ok("AI prompt: reject explicit lyrics, mockery, parody", /explicit lyrics/.test(src) && /mockery or parody/.test(src));
const d = staticIntent("deliverance");
ok("search 'deliverance' maps to Jesus sets people free", d && d.key === "deliverance" && d.verses.includes("John 8:36"), JSON.stringify(d));
// Owner case: secular band clip. Keyword stage must not reject on the artist; the AI judges the clip (description carries the Bible story).
const mc = keywordGate("Metallica - Creeping Death (Official)", "The story of the Passover and the firstborn of Egypt, Exodus 12.", "Metallica");
ok("Metallica 'Creeping Death' with Exodus/Passover story is not rejected by keywords", mc.pass !== false, JSON.stringify(mc));
const mn = keywordGate("Metallica - Enter Sandman (Official)", "Official music video.", "Metallica");
ok("Metallica non-faith song has no faith keyword (left to AI, not auto-passed)", mn.pass !== true, JSON.stringify(mn));
const hymn = keywordGate("Beyonce sings 'Oh Happy Day' gospel hymn", "Live performance praising the Lord.", "Beyonce");
ok("secular artist performing a gospel hymn passes keyword stage", hymn.pass === true, JSON.stringify(hymn));
ok("AI prompt top criterion: toward Jesus / strengthen faith; skip lukewarm, deconversion, despair", /GATE_SYS = "TOP CRITERION: pass ONLY clips that lead viewers TOWARD Jesus/.test(src) && /lukewarm/.test(src) && /deconversion/.test(src) && /testimony of struggle is fine when it points back to Jesus/.test(src));
for (const [t, want] of [["TOGI Is Christian Now #God #Jesus #HolySpirit", true], ["Togi hits the casino again, insane gambling win", false], ["Togi party night gone wild", false], ["Togi on drugs at the club", false]]) { const k = keywordGate(t, "", "BryceForChrist"); ok((want ? "keep: " : "skip: ") + t, (k.pass !== false) === want, JSON.stringify(k)); }
ok("AI prompt: judge the clip itself, not the caption; honest struggle OK if it points to Jesus (Togi car clip example)", /Judge what the CLIP ITSELF says/.test(src) && /not the poster/.test(src) && /if I have nothing but I have God, I have everything/.test(src) && /Skip only clips whose overall message pulls people away/.test(src));
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
