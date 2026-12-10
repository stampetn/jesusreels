// Unit tests for the on-device Buddy Watch feed algorithm. Run: node app/test/feed-algo.test.mjs
import { createRequire } from "node:module";
const F = createRequire(import.meta.url)("../feed-algo.js");
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + (x || ""))); };
const now = Date.now(), DAY = 86400000;
const V = (id, topics, creator, extra) => Object.assign({ id, topics, creator: creator || "c_" + id, ts: now }, extra || {});
const items = [V("a", ["prayer"], "X"), V("b", ["prayer"], "X"), V("c", ["prayer"], "Y"), V("d", ["courage"], "Z"), V("e", ["kindness"], "W"), V("f", ["worship"], "Q"), V("g", ["salvation"], "R"), V("h", ["heroes"], "S"), V("i", ["giving"], "T"), V("j", ["faith"], "U")];

// profile learns from signals
let p = F.emptyProfile();
for (let i = 0; i < 5; i++) p = F.record(p, { action: "complete", topics: ["prayer"], creator: "X", id: "a", now });
for (let i = 0; i < 4; i++) p = F.record(p, { action: "skip", topics: ["worship"], creator: "Q", id: "f", now });
const order = F.rank(items, { profile: p, now }).map((x) => x.id);
ok("liked topic/creator ranks above skipped topic", order.indexOf("b") < order.indexOf("f"), order.join(","));
// decay: old signals fade
let p2 = F.emptyProfile();
p2 = F.record(p2, { action: "complete", topics: ["worship"], creator: "Q", now: now - 120 * DAY });
p2 = F.record(p2, { action: "complete", topics: ["courage"], creator: "Z", now });
const o2 = F.rank([V("d", ["courage"], "Z"), V("f", ["worship"], "Q")], { profile: p2, now }).map((x) => x.id);
ok("time decay: recent interest beats old interest", o2[0] === "d", o2.join(","));
// parent hard filter
const o3 = F.rank(items, { profile: p, parentTopics: ["courage", "kindness"], now }).map((x) => x.id);
ok("Parent Mode topics are a hard filter", o3.length === 2 && o3.includes("d") && o3.includes("e"), o3.join(","));
// pins + assignment first
const pinned = [V("pin1", ["worship"], "O", { pinned: true, pinOrder: 0 })];
const o4 = F.rank(items.concat(pinned), { profile: p, assignedIds: ["h"], now }).map((x) => x.id);
ok("assignment then pinned owner videos come first", o4[0] === "h" && o4[1] === "pin1", o4.join(","));
const o5 = F.rank(items.concat(pinned), { profile: p, assignedIds: ["h"], parentTopics: ["prayer"], now }).map((x) => x.id);
ok("parent filter also applies to pins/assignments (hard)", !o5.includes("pin1") && !o5.includes("h"), o5.join(","));
// diversity
const many = [V("p1", ["prayer"], "A"), V("p2", ["prayer"], "B"), V("p3", ["prayer"], "C"), V("p4", ["prayer"], "D"), V("k1", ["kindness"], "E"), V("k2", ["courage"], "F")];
const o6 = F.rank(many, { profile: F.emptyProfile(), now });
let bad = 0; for (let i = 2; i < o6.length; i++) { const t = o6[i].topics[0]; if (o6[i - 1].topics[0] === t && o6[i - 2].topics[0] === t) bad++; }
ok("diversity: no more than 2 of the same topic in a row", bad === 0, o6.map((x) => x.id).join(","));
// no duplicates, nothing lost
const o7 = F.rank(items, { profile: p, now }).map((x) => x.id);
ok("every candidate appears exactly once", o7.length === items.length && new Set(o7).size === items.length);
// growth topics include current lesson topics
const g = F.growthTopics(p, { lessonTopics: ["giving"], allTopics: ["prayer", "worship", "giving", "heroes"] }, now);
ok("growth topics include the lesson the user is on", g.includes("giving"));
// blocked
p.blocked = { b: 1 };
ok("blocked videos are filtered", !F.rank(items, { profile: p, now }).some((x) => x.id === "b"));
// reset
ok("reset returns an empty profile", Object.keys(F.reset().topics).length === 0);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
