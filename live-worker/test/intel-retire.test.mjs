
import assert from "node:assert/strict";
import { runIntelLearn, publicLearned } from "../src/intellearn.js";
const served = { goodVid00001: "Good testimony", badVid000002: "Skipped clip" };
const store = { state: null, log: [], input: { ok: true, today: { day: "2026-12-23", events: { play: 80, complete: 12, skip: 30 } },
  vids: { goodVid00001: { views: 20, completes: 9, skips: 1, shares: 1, helped: 2 }, badVid000002: { views: 30, completes: 0, skips: 20 } }, moved: {}, served } };
const WATCH = { idFromName: () => "g", get: () => ({ fetch: async (req) => {
  const op = new URL(req.url).pathname.slice(1); const b = req.method === "POST" ? await req.json() : {};
  let out = {};
  if (op === "intel/learn-state") out = { ok: true, state: store.state };
  else if (op === "intel/learn-input") out = store.input;
  else if (op === "intel/learn-save") { store.state = b.state; out = { ok: true }; }
  else if (op === "intel/learn-log-add") { store.log.unshift(b.entry); out = { ok: true }; }
  return new Response(JSON.stringify(out));
} }) };
const env = { WATCH };
const res = [];
for (let i = 0; i < 4; i++) { await runIntelLearn(env, { force: true }); res.push({ run: i + 1, demote: store.state.demote, streak: store.state.demoteStreak, retire: store.state.retire }); }
console.log(JSON.stringify(res));
assert.deepEqual(res[0].retire, [], "run 1: demoted only");
assert.deepEqual(res[1].retire, [], "run 2: demoted only");
assert.deepEqual(res[2].retire, ["badVid000002"], "run 3: retired from Reels");
assert.ok(!res[3].retire.includes("goodVid00001"));
assert.deepEqual(publicLearned(store.state).retire, ["badVid000002"]);
/* clip recovers: leaves demote list -> streak reset, no longer retired */
store.input = JSON.parse(JSON.stringify(store.input)); store.input.vids.badVid000002 = { views: 60, completes: 40, skips: 1, shares: 5, helped: 5 };
for (let i = 0; i < 3; i++) await runIntelLearn(env, { force: true });
console.log(JSON.stringify({ demote: store.state.demote, retire: store.state.retire }));
console.log("retire tests ok");
