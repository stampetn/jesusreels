import assert from "node:assert/strict";
import { computeLearn, publicLearned } from "../src/intellearn.js";

const t0 = Date.UTC(2026, 11, 23, 0, 0, 0);
const input1 = { today: { day: "2026-12-23", events: { play: 100, complete: 10, skip: 50, share: 2, helped: 3, search: 4 }, byPlatform: { android: 40, web: 20 }, byCountry: { PH: 55 }, byMode: { adult: 50 }, searches: { prayer: 3 } },
  vids: { goodVid00001: { views: 20, completes: 9, skips: 1, shares: 1, helped: 2 }, badVid000002: { views: 30, completes: 0, skips: 20 }, smallVid00003: { views: 2, completes: 0, skips: 2 } },
  telemetry7d: { medianMs: 3000, p90Ms: 7000, firstPlayCount: 10 } };

let s = computeLearn(null, input1, t0);
assert.equal(s.runs, 1);
assert.equal(s.roll.play, 100);
assert.ok(s.boost.includes("goodVid00001"), "good video boosted");
assert.ok(s.demote.includes("badVid000002"), "skipped video demoted");
assert.ok(!s.demote.includes("smallVid00003"), "low-evidence video untouched");
assert.ok(s.weights.qualityW >= 0.75 && s.weights.qualityW <= 1.25);
assert.ok(s.notes.length >= 2);

/* same counters again: no double counting */
let s2 = computeLearn(s, input1, t0 + 6 * 3600000);
assert.equal(Math.round(s2.roll.play), Math.round(100 * Math.pow(0.5, 6 / (7 * 24))));
assert.ok(s2.vids.goodVid00001.views < s.vids.goodVid00001.views, "decay applied");

/* new events arrive */
const input3 = JSON.parse(JSON.stringify(input1)); input3.today.events.play = 130;
let s3 = computeLearn(s2, input3, t0 + 12 * 3600000);
assert.ok(s3.roll.play > s2.roll.play * 0.9 && s3.roll.play < s2.roll.play + 30.01);

/* weights bounded over many runs */
let sx = s3; for (let i = 0; i < 200; i++) sx = computeLearn(sx, input3, t0 + (13 + i) * 3600000);
assert.ok(sx.weights.qualityW <= 1.25 && sx.weights.qualityW >= 0.75);
assert.ok(sx.weights.seriesW <= 1.5 && sx.weights.seriesW >= 0.5);
assert.ok(sx.history.length <= 28);

const pub = publicLearned(s);
assert.deepEqual(Object.keys(pub).sort(), ["boost", "demote", "qualityW", "retire", "seriesW", "updatedAt"]);
assert.equal(publicLearned(null), null);
console.log("intel-learn tests ok", JSON.stringify({ weights: s.weights, boost: s.boost, demote: s.demote, notes: s.notes }));
{
  const inp = JSON.parse(JSON.stringify(input1));
  inp.moved = { amenOnly00001: { amen: 6, pray: 2 } };
  const a = computeLearn(null, inp, t0);
  assert.ok(a.boost.includes("amenOnly00001"), "Amen/Pray-only clip boosted by moved signals");
  const a2 = computeLearn(a, inp, t0 + 6 * 3600000);
  assert.ok(a2.vids.amenOnly00001.amen < a.vids.amenOnly00001.amen && a2.vids.amenOnly00001.amen > a.vids.amenOnly00001.amen * 0.9, "amen decays, not double counted");
  console.log("amen/pray test ok", a.boost);
}
{
  /* decay must not drop a 4-skip clip under the demote minimum on the next 6-hour run */
  const inp = { today: { day: "2026-12-23", events: { play: 20 } }, vids: { fourSkip0001: { views: 4, completes: 0, skips: 4 } } };
  const a = computeLearn(null, inp, t0);
  assert.ok(a.demote.includes("fourSkip0001"), "4-skip clip demoted");
  const b = computeLearn(a, inp, t0 + 6 * 3600000);
  assert.ok(b.demote.includes("fourSkip0001"), "still demoted after 6h decay");
  console.log("decay threshold test ok");
}
