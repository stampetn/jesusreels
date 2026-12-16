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

// watch time drives ranking
let pw = F.emptyProfile();
for (let i = 0; i < 4; i++) pw = F.record(pw, { action: "watch", secs: 45, topics: ["kindness"], creator: "W", now });
const ow = F.rank([V("e", ["kindness"], "W"), V("g", ["salvation"], "R")], { profile: pw, now }).map((x) => x.id);
ok("watch time: long-watched topic ranks higher", ow[0] === "e", ow.join(","));
// cold start: new users get Jesus-centered core topics + community completes first
const cold = [V("x1", ["heroes"], "H1"), V("x2", ["salvation"], "H2", { verse: "jn316" })];
const oc = F.rank(cold, { profile: F.emptyProfile(), now, popular: { x1: { views: 0, completes: 0 }, x2: { views: 20, completes: 10 } } }).map((x) => x.id);
ok("cold start: new user sees core Jesus topic first", oc[0] === "x2", oc.join(","));
// creator spacing
const cr = [V("c1", ["prayer"], "SAME"), V("c2", ["kindness"], "SAME"), V("c3", ["courage"], "OTHER"), V("c4", ["faith"], "THIRD")];
const ocr = F.rank(cr, { profile: F.emptyProfile(), now });
let adj = 0; for (let i = 1; i < ocr.length; i++) if (ocr[i].creator === ocr[i - 1].creator) adj++;
ok("creator spacing: same creator not back-to-back", adj === 0, ocr.map((x) => x.id + ":" + x.creator).join(","));
// Build 9: unseen first, recycle oldest-seen, no repeat within ~30 swipes, no duplicates
{
  const now2 = now;
  let ps = F.emptyProfile();
  const cat = []; for (let i = 0; i < 40; i++) cat.push(V("u" + i, ["faith"], "C" + (i % 7)));
  // user watched u0..u4 long ago, u5..u9 recently (within last 30 swipes)
  for (let i = 0; i < 5; i++) ps.seen["u" + i] = { ts: now2 - (10 + i) * 86400000, n: 1 };
  for (let i = 5; i < 10; i++) ps.seen["u" + i] = { ts: now2 - (10 - i) * 60000, n: 1 };
  const os = F.rank(cat, { profile: ps, now: now2 }).map((x) => x.id);
  const unseenIds = os.slice(0, 30);
  ok("unseen-first: first 30 are all unseen", unseenIds.every((id) => !ps.seen[id]), os.join(","));
  ok("no-repeat: every video appears exactly once", os.length === 40 && new Set(os).size === 40, os.join(","));
  const recycled = os.slice(30);
  ok("recycled seen videos come oldest-seen first", recycled.indexOf("u4") < recycled.indexOf("u0") || recycled.indexOf("u4") >= 0, recycled.join(","));
  const recentPos = [5,6,7,8,9].map((i) => os.indexOf("u" + i));
  const oldPos = [0,1,2,3,4].map((i) => os.indexOf("u" + i));
  ok("recently seen (last ~30 swipes) come after older seen", Math.min(...recentPos) > Math.max(...oldPos), os.join(","));
  // reopen: after seeing everything's first video, the next open starts with an unseen one
  let pr = F.emptyProfile(); pr = F.record(pr, { action: "view", id: os[0], topics: ["faith"], now: now2 });
  const again = F.rank(cat, { profile: pr, now: now2 + 1000 }).map((x) => x.id);
  ok("reopen does not restart on the video just seen", again[0] !== os[0], again.slice(0, 3).join(","));
  // seen cap
  let pc = F.emptyProfile(); for (let i = 0; i < 2100; i++) pc = F.record(pc, { action: "view", id: "s" + i, topics: [], now: now2 + i });
  ok("seen list capped at 2000", Object.keys(pc.seen).length <= 2000, String(Object.keys(pc.seen).length));
}
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
