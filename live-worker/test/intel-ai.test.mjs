import assert from "node:assert/strict";
import { validateAIDecision, runIntelLearn } from "../src/intellearn.js";

const served = { goodVid00001: "Good testimony", badVid000002: "Skipped clip", amenOnly00001: "Prayed-for clip" };

/* validation */
assert.equal(validateAIDecision(null, served, {}), null);
assert.equal(validateAIDecision({ boost: "x", demote: [] }, served, {}), null);
assert.equal(validateAIDecision({ boost: [{ id: "notServed999" }], demote: [] }, served, {}), null, "unknown ids rejected -> null");
let d = validateAIDecision({ boost: [{ id: "goodVid00001", strength: 9 }, { id: "amenOnly00001", strength: 2 }, "evil"], demote: [{ id: "goodVid00001" }, { id: "badVid000002", strength: 3 }], qualityW: 5, seriesW: -3, reason: "<b>moved</b> people" }, served, { qualityW: 1, seriesW: 1 });
assert.deepEqual(d.boost.map((x) => x.id), ["goodVid00001", "amenOnly00001"]);
assert.equal(d.boost[0].strength, 3, "strength bounded to 3");
assert.deepEqual(d.demote.map((x) => x.id), ["badVid000002"], "no id in both lists");
assert.equal(d.weights.qualityW, 1.15, "weight step limited");
assert.equal(d.weights.seriesW, 0.85);
assert.ok(!d.reason.includes("<"));

/* runIntelLearn with mocked DO + AI */
function mkEnv(ai) {
  const store = { state: null, log: [], input: { ok: true, today: { day: "2026-12-23", events: { play: 80, complete: 12, skip: 30 } },
    vids: { goodVid00001: { views: 20, completes: 9, skips: 1, shares: 1, helped: 2 }, badVid000002: { views: 30, completes: 0, skips: 20 } }, moved: { amenOnly00001: { amen: 5, pray: 1 } }, served } };
  const WATCH = { idFromName: () => "g", get: () => ({ fetch: async (req) => {
    const op = new URL(req.url).pathname.slice(1); const b = req.method === "POST" ? await req.json() : {};
    let out = {};
    if (op === "intel/learn-state") out = { ok: true, state: store.state };
    else if (op === "intel/learn-input") out = store.input;
    else if (op === "intel/learn-save") { store.state = b.state; out = { ok: true }; }
    else if (op === "intel/learn-log-add") { store.log.unshift(b.entry); out = { ok: true }; }
    else if (op === "learn/get") out = { ok: true, q: {} };
    return new Response(JSON.stringify(out));
  } }) };
  return { env: { WATCH, AI: ai }, store };
}
const aiReply = (obj) => ({ run: async () => ({ response: JSON.stringify(obj) }) });

// AI path
let { env, store } = mkEnv(aiReply({ boost: [{ id: "amenOnly00001", strength: 3 }, { id: "goodVid00001", strength: 2 }, { id: "madeUpId00000", strength: 3 }], demote: [{ id: "badVid000002", strength: 2 }], qualityW: 1.1, seriesW: 1.2, reason: "Amen/Pray and finishes show these moved viewers." }));
let r = await runIntelLearn(env, { force: true });
assert.equal(r.decidedBy, "ai"); assert.deepEqual(store.state.boost, ["amenOnly00001", "goodVid00001"], "AI order kept, unknown id dropped");
assert.deepEqual(store.state.demote, ["badVid000002"]);
assert.equal(store.log.length, 1); assert.equal(store.log[0].decidedBy, "ai"); assert.ok(store.log[0].boost[0].title === "Prayed-for clip");
console.log("AI path:", JSON.stringify({ decidedBy: r.decidedBy, boost: store.state.boost, demote: store.state.demote, weights: store.state.weights, log: store.log[0] }));

// fallback: invalid output
({ env, store } = mkEnv(aiReply({ hello: "world" })));
r = await runIntelLearn(env, { force: true });
assert.equal(r.decidedBy, "rules"); assert.equal(r.aiStatus, "invalid_output"); assert.ok(store.state.boost.includes("goodVid00001"));
console.log("fallback invalid:", JSON.stringify({ decidedBy: r.decidedBy, aiStatus: r.aiStatus, boost: store.state.boost, demote: store.state.demote }));

// fallback: AI throws
({ env, store } = mkEnv({ run: async () => { throw new Error("boom"); } }));
r = await runIntelLearn(env, { force: true });
assert.equal(r.decidedBy, "rules"); assert.equal(r.aiStatus, "error"); assert.equal(store.log[0].decidedBy, "rules");
console.log("fallback error:", JSON.stringify({ decidedBy: r.decidedBy, aiStatus: r.aiStatus }));

// fallback: timeout
({ env, store } = mkEnv({ run: () => new Promise(() => {}) }));
r = await runIntelLearn(env, { force: true });
assert.equal(r.decidedBy, "rules"); assert.equal(r.aiStatus, "timeout");
console.log("fallback timeout:", JSON.stringify({ decidedBy: r.decidedBy, aiStatus: r.aiStatus }));

// no AI binding
({ env, store } = mkEnv(undefined));
r = await runIntelLearn(env, { force: true });
assert.equal(r.decidedBy, "rules"); assert.equal(r.aiStatus, "no_ai_binding");
console.log("fallback no binding ok");
console.log("intel-ai tests ok");
