/* TA-85 (?b=1223b): self-learning Intel loop.
 * Runs on the existing free 6-hour crons (no new cron, no bot routine). Reads anonymous aggregate Intel from the WatchHub DO,
 * keeps a rolling learned state with time decay, optionally asks Workers AI (small model, max 1 call per UTC day) for a short
 * owner note, and writes ONLY bounded ranking adjustments:
 *   - per-video learned boost / demote lists (merged into GET /watch/api/intel/boosts, which the app already applies)
 *   - qualityW: multiplier for the learned-quality term in the Reels score (0.75..1.25)
 *   - seriesW:  multiplier for the Intel boost/demote effect on Series Shorts order (0.5..1.5)
 * It never changes code, content policy, language defaults, Kids isolation, the Live allowlist or the no-attack-video rule,
 * and never adds content: it only re-weights ids that viewers already engaged with and that are already served. */

export const LEARN_DEFAULTS = Object.freeze({ qualityW: 1, seriesW: 1 });
const HALF_LIFE_MS = 7 * 86400000;
const MIN_GAP_MS = 50 * 60000;
const AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
const AI_MAX_PER_DAY = 3;   /* owner: AI decides the improvements; cheap cap of 3 Workers AI calls per UTC day */
const AI_TIMEOUT_MS = 12000;
const MAX_ADJ = 60;
export const RETIRE_RUNS = 3;   /* TA-86: demoted in 3 runs in a row (~12-18 h on the 6 h crons) -> retired from Reels */

const n = (x) => (typeof x === "number" && isFinite(x) ? x : 0);
const r3 = (x) => Math.round(x * 1000) / 1000;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const dayKey = (t) => new Date(t).toISOString().slice(0, 10);
const EVS = ["visit", "play", "complete", "skip", "share", "helped", "search", "first_play", "play_err", "js_err", "party_join"];

function median(a) { if (!a || !a.length) return 0; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }

/* Delta of a counter map vs the previous snapshot (counter resets -> take current value). */
function deltaMap(cur, prev) { const o = {}; for (const k of Object.keys(cur || {})) { const c = n(cur[k]), p = n(prev && prev[k]); const d = c >= p ? c - p : c; if (d > 0) o[k] = d; } return o; }

export function computeLearn(prev, input, now) {
  prev = prev && typeof prev === "object" ? prev : {};
  const dt = prev.lastRun ? Math.max(0, now - prev.lastRun) : 0;
  const f = prev.lastRun ? Math.pow(0.5, dt / HALF_LIFE_MS) : 1;
  const today = input.today || {};
  const sameDay = prev.snap && prev.snap.day === today.day;
  const prevEv = sameDay ? prev.snap.events || {} : {};
  const dEv = deltaMap(today.events || {}, prevEv);

  /* rolling event totals (decayed) */
  const roll = {};
  for (const e of EVS) roll[e] = r3(n(prev.roll && prev.roll[e]) * f + n(dEv[e]));

  /* rolling per-video counters (decayed) + delta */
  const vids = {};
  for (const [id, c] of Object.entries(prev.vids || {})) {
    const o = {}; for (const k of ["views", "completes", "skips", "shares", "helped", "amen", "pray"]) o[k] = n(c[k]) * f;
    vids[id] = o;
  }
  const snapVids = {};
  for (const [id, c] of Object.entries(input.vids || {})) {
    if (!/^[A-Za-z0-9_:.-]{2,60}$/.test(id)) continue;
    const mv = (input.moved && input.moved[id]) || {};
    const cur = { views: n(c.views), completes: n(c.completes), skips: n(c.skips), shares: n(c.shares), helped: n(c.helped), amen: n(mv.amen), pray: n(mv.pray) };
    snapVids[id] = cur;
    const pc = (prev.snap && prev.snap.vids && prev.snap.vids[id]) || {};
    const d = {}; let any = false;
    for (const k of Object.keys(cur)) { const p = n(pc[k]); d[k] = cur[k] >= p ? cur[k] - p : cur[k]; if (d[k] > 0) any = true; }
    if (!any) continue;
    const o = vids[id] || (vids[id] = { views: 0, completes: 0, skips: 0, shares: 0, helped: 0, amen: 0, pray: 0 });
    for (const k of Object.keys(cur)) o[k] += d[k];
  }
  for (const [id, mv] of Object.entries(input.moved || {})) {
    if (!/^[A-Za-z0-9_:.-]{2,60}$/.test(id) || (input.vids && input.vids[id])) continue;
    const pm = (prev.snap && prev.snap.moved && prev.snap.moved[id]) || {};
    const da = n(mv.amen) >= n(pm.amen) ? n(mv.amen) - n(pm.amen) : n(mv.amen), dp = n(mv.pray) >= n(pm.pray) ? n(mv.pray) - n(pm.pray) : n(mv.pray);
    if (da <= 0 && dp <= 0) continue;
    const o = vids[id] || (vids[id] = { views: 0, completes: 0, skips: 0, shares: 0, helped: 0, amen: 0, pray: 0 });
    o.amen = n(o.amen) + Math.max(0, da); o.pray = n(o.pray) + Math.max(0, dp);
  }
  /* bound stored videos: keep the 400 with most decayed activity */
  const act = (o) => o.views + o.completes + o.skips + o.shares + o.helped + n(o.amen) + n(o.pray);
  const vk = Object.keys(vids);
  if (vk.length > 400) { vk.sort((a, b) => act(vids[b]) - act(vids[a])).slice(400).forEach((k) => delete vids[k]); }
  for (const id of Object.keys(vids)) for (const k of Object.keys(vids[id])) vids[id][k] = r3(vids[id][k]);

  /* rolling platform / country / mode visit counts (today's deltas) */
  const rollGroups = {};
  for (const g of ["byPlatform", "byCountry", "byMode"]) {
    const base = {}; for (const [k, v] of Object.entries((prev.groups && prev.groups[g]) || {})) base[k] = n(v) * f;
    const d = deltaMap(today[g] || {}, sameDay ? (prev.snap && prev.snap[g]) || {} : {});
    for (const [k, v] of Object.entries(d)) if (/^[A-Za-z]{2,8}$/.test(k)) base[k] = n(base[k]) + v;
    for (const k of Object.keys(base)) base[k] = r3(base[k]);
    rollGroups[g] = base;
  }

  /* startup speed + errors: use the 7-day telemetry already aggregated by intel/summary */
  const tel = input.telemetry7d || {};
  const startup = { medianMs: n(tel.medianMs), p90Ms: n(tel.p90Ms), n: n(tel.firstPlayCount), slow8s: n(tel.slow8sCount), playErrs: n(tel.playErrsTotal), jsErrs: n(tel.jsErrsTotal),
    byPlatform: Object.fromEntries(Object.entries(tel.byPlatform || {}).slice(0, 4).map(([k, v]) => [k, { n: n(v.n), medianMs: n(v.medianMs), playErrs: n(v.playErrs), jsErrs: n(v.jsErrs) }])) };
  if (!startup.medianMs && today.perf && Array.isArray(today.perf.fp)) startup.medianMs = median(today.perf.fp);

  /* rates over rolling plays */
  const plays = roll.play || 0;
  const compRate = plays > 0 ? roll.complete / plays : 0;
  const skipRate = plays > 0 ? roll.skip / plays : 0;
  const engageRate = plays > 0 ? (roll.share + roll.helped) / plays : 0;

  /* learned per-video adjustments (smoothed; need real evidence) */
  const scored = Object.entries(vids).map(([id, c]) => {
    /* evidence count rounded: time decay shrinks whole counts (4 -> 3.98) and must not push a clip under the minimum */
    const vr = Math.round(Math.max(c.views, c.completes + c.skips));
    /* "Clips need to move people": finishes, shares, "helped", Amen and Pray are the moved signals; quick skips count against. Subject/topic is not used. */
    const movedN = c.completes + c.shares + c.helped + n(c.amen) + n(c.pray);
    const v = vr;
    const comp = (c.completes + 0.8) / (v + 3), skip = (c.skips + 0.6) / (v + 3);
    const s = (c.completes * 2 + c.helped * 3 + c.shares * 2.5 + n(c.amen) * 1.5 + n(c.pray) * 2 - c.skips * 1.5) * (Math.max(v, movedN) / (Math.max(v, movedN) + 3));
    return { id, v, comp, skip, moved: movedN, s: r3(s) };
  });
  const boost = scored.filter((x) => x.s >= 1.5 && (x.v >= 3 || x.moved >= 2) && (x.comp >= 0.15 || x.moved >= 2)).sort((a, b) => b.s - a.s).slice(0, MAX_ADJ).map((x) => x.id);
  const bset = new Set(boost);
  const demote = scored.filter((x) => !bset.has(x.id) && x.v >= 4 && x.s <= -2 && x.skip >= 0.3).sort((a, b) => a.s - b.s).slice(0, MAX_ADJ).map((x) => x.id);

  /* bounded weight nudges: move at most 0.05 per run toward a target derived from behaviour */
  const pw = prev.weights || {};
  let qTarget = 1, sTarget = 1;
  if (plays >= 40) {
    if (skipRate > 0.35 && skipRate > compRate * 1.5) { qTarget = 1.2; sTarget = 1.3; }       /* people skip a lot: trust learned quality more */
    else if (compRate >= 0.25 && skipRate < 0.2) { qTarget = 0.9; sTarget = 0.9; }             /* healthy watching: allow more variety */
  }
  const step = (cur, target, lo, hi) => r3(clamp(n(cur) || 1, lo, hi) + clamp(target - (n(cur) || 1), -0.05, 0.05));
  const weights = { qualityW: clamp(step(pw.qualityW, qTarget, 0.75, 1.25), 0.75, 1.25), seriesW: clamp(step(pw.seriesW, sTarget, 0.5, 1.5), 0.5, 1.5) };

  /* deterministic plain-language findings (owner-facing only) */
  const notes = [];
  const pct = (x) => Math.round(x * 100) + "%";
  if (plays > 0) notes.push("Rolling plays " + Math.round(plays) + ": completion " + pct(compRate) + ", quick skips " + pct(skipRate) + ", shares+helped " + pct(engageRate) + ".");
  if (startup.medianMs) notes.push("Startup median " + (startup.medianMs / 1000).toFixed(1) + "s (p90 " + (startup.p90Ms / 1000).toFixed(1) + "s, " + startup.n + " first plays, 7d); slow >8s: " + startup.slow8s + ".");
  if (startup.playErrs || startup.jsErrs) notes.push("Errors (7d): playback " + startup.playErrs + ", app " + startup.jsErrs + ".");
  const sp = Object.entries(startup.byPlatform).filter(([, v]) => v.n >= 3).sort((a, b) => b[1].medianMs - a[1].medianMs);
  if (sp.length >= 2 && sp[0][1].medianMs > sp[sp.length - 1][1].medianMs * 1.5) notes.push("Slowest startup platform: " + sp[0][0] + " (" + (sp[0][1].medianMs / 1000).toFixed(1) + "s median).");
  notes.push("Learned lists: " + boost.length + " boosted, " + demote.length + " demoted. Weights: quality x" + weights.qualityW + ", Series Intel x" + weights.seriesW + ".");
  const searches = Object.entries(today.searches || {}).sort((a, b) => n(b[1]) - n(a[1])).slice(0, 5).map(([q, c]) => String(q).slice(0, 40) + " (" + n(c) + ")");
  if (searches.length) notes.push("Top searches today: " + searches.join(", ") + ".");

  const movedSnap = {}; for (const [id, mv] of Object.entries(input.moved || {}).slice(0, 800)) movedSnap[id] = { amen: n(mv.amen), pray: n(mv.pray) };
  const snapVidsTrim = {};
  Object.entries(snapVids).sort((a, b) => (b[1].views + b[1].skips) - (a[1].views + a[1].skips)).slice(0, 650).forEach(([id, c]) => { snapVidsTrim[id] = c; });

  return {
    v: 1, runs: n(prev.runs) + 1, lastRun: now, updatedAt: new Date(now).toISOString(),
    roll, groups: rollGroups, vids, startup,
    rates: { plays: r3(plays), completion: r3(compRate), skip: r3(skipRate), engage: r3(engageRate) },
    weights, boost, demote, notes: notes.slice(0, 8),
    ai: prev.ai || null, aiDay: prev.aiDay || "", aiCalls: n(prev.aiCalls),
    snap: { day: today.day || dayKey(now), events: today.events || {}, byPlatform: today.byPlatform || {}, byCountry: today.byCountry || {}, byMode: today.byMode || {}, vids: snapVidsTrim, moved: movedSnap },
    history: [...(Array.isArray(prev.history) ? prev.history : []), { at: new Date(now).toISOString(), plays: r3(plays), completion: r3(compRate), skip: r3(skipRate), q: weights.qualityW, s: weights.seriesW, b: boost.length, d: demote.length }].slice(-28)
  };
}

async function doCall(env, op, body) {
  const stub = env.WATCH.get(env.WATCH.idFromName("global"));
  const r = await stub.fetch(new Request("https://do/" + op, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined));
  return r.json();
}

const AI_LIST_MAX = 30;

/* Known = ids already served: approved Watch reels (internal id + YouTube id) and promoted Series Shorts (YouTube id + clip id). */
export async function servedCatalog(env, input) {
  const served = Object.assign({}, (input && input.served) || {});
  try {
    const { promotedClips } = await import("./series.js");
    const pc = await promotedClips(env, "adult");
    for (const c of (pc && pc.clips) || []) { const t = String(c.t || "").slice(0, 90); if (c.v) served[c.v] = t; if (c.id) served[c.id] = t; }
  } catch {}
  return served;
}

function clipStatsForAI(state, served) {
  const rows = Object.entries(state.vids || {}).filter(([id]) => served[id] != null).map(([id, c]) => ({
    id, title: String(served[id] || "").slice(0, 60), views: Math.round(n(c.views) * 10) / 10, completes: Math.round(n(c.completes) * 10) / 10, skips: Math.round(n(c.skips) * 10) / 10,
    shares: Math.round(n(c.shares) * 10) / 10, helped: Math.round(n(c.helped) * 10) / 10, amen: Math.round(n(c.amen) * 10) / 10, pray: Math.round(n(c.pray) * 10) / 10,
    moved: c.completes * 2 + c.helped * 3 + c.shares * 2.5 + n(c.amen) * 1.5 + n(c.pray) * 2
  }));
  const top = rows.slice().sort((a, b) => b.moved - a.moved).slice(0, 30);
  const skipped = rows.slice().sort((a, b) => b.skips - a.skips).filter((r) => !top.includes(r)).slice(0, 15);
  const busy = rows.slice().sort((a, b) => b.views - a.views).filter((r) => !top.includes(r) && !skipped.includes(r)).slice(0, 10);
  return [...top, ...skipped, ...busy].map(({ moved, ...r }) => r);
}

async function askAIDecision(env, state, served) {
  const clips = clipStatsForAI(state, served);
  if (!clips.length) return { ok: false, why: "no_clip_stats" };
  const sys = "You tune ranking for JesusReels, a Christian short-video app. Goal: clips that MOVE people. Judge mainly by viewer response: finishes (completes), shares, \"helped\", Amen and Pray. Quick skips count against a clip. The title/topic is only a light hint, never the reason to boost. " +
    "Decide which clips to boost or demote and how strongly. Reply ONLY with compact JSON: {\"boost\":[{\"id\":\"...\",\"strength\":1-3}],\"demote\":[{\"id\":\"...\",\"strength\":1-3}],\"qualityW\":0.75-1.25,\"seriesW\":0.5-1.5,\"reason\":\"one or two short sentences\"}. " +
    "Use only ids from the list. Max 30 per list. strength 3 = strongest. You cannot add content or change anything else.";
  const user = JSON.stringify({ totals: state.rates, currentWeights: state.weights, clips });
  const run = env.AI.run(AI_MODEL, { messages: [{ role: "system", content: sys }, { role: "user", content: user.slice(0, 9000) }], max_tokens: 900, temperature: 0.2 });
  const res = await Promise.race([run, new Promise((r) => setTimeout(() => r(null), AI_TIMEOUT_MS))]);
  if (!res) return { ok: false, why: "timeout" };
  let txt = typeof res === "string" ? res : (res.response && typeof res.response === "object" ? JSON.stringify(res.response) : String(res.response || ""));
  const m = txt.match(/\{[\s\S]*\}/); if (!m) return { ok: false, why: "no_json" };
  try { return { ok: true, json: JSON.parse(m[0]) }; } catch { return { ok: false, why: "bad_json" }; }
}

/* Strict validation: known served ids only, bounded sizes, strength 1..3, weights inside bounds and moving at most 0.15 per run.
 * Returns null when the answer is unusable (-> fallback rules). */
export function validateAIDecision(out, served, prevWeights) {
  if (!out || typeof out !== "object" || Array.isArray(out)) return null;
  if (!Array.isArray(out.boost) || !Array.isArray(out.demote)) return null;
  const known = (id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(served, id);
  const pick = (arr) => {
    const seen = new Set(), res = [];
    for (const x of arr.slice(0, 100)) {
      const id = typeof x === "string" ? x : (x && typeof x.id === "string" ? x.id : null);
      if (!id || !known(id) || seen.has(id)) continue;
      let st = typeof x === "object" && x ? Number(x.strength) : 2; if (!isFinite(st)) st = 2; st = Math.max(1, Math.min(3, Math.round(st)));
      seen.add(id); res.push({ id, strength: st });
    }
    return res.sort((a, b) => b.strength - a.strength).slice(0, AI_LIST_MAX);
  };
  const boost = pick(out.boost);
  const bset = new Set(boost.map((x) => x.id));
  const demote = pick(out.demote).filter((x) => !bset.has(x.id));
  if (!boost.length && !demote.length) return null;
  const pw = prevWeights || {};
  const w = (val, prev, lo, hi) => { const p = clamp(n(prev) || 1, lo, hi); const v = Number(val); if (!isFinite(v)) return p; return r3(clamp(clamp(v, lo, hi), p - 0.15, p + 0.15)); };
  const weights = { qualityW: w(out.qualityW, pw.qualityW, 0.75, 1.25), seriesW: w(out.seriesW, pw.seriesW, 0.5, 1.5) };
  const reason = typeof out.reason === "string" ? out.reason.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 400) : "";
  return { boost, demote, weights, reason };
}

export async function runIntelLearn(env, opts = {}) {
  const now = Date.now();
  const prev = (await doCall(env, "intel/learn-state")) || {};
  const state0 = prev.state || null;
  if (!opts.force && state0 && state0.lastRun && now - state0.lastRun < MIN_GAP_MS) return { ok: true, skipped: "recent" };
  const input = await doCall(env, "intel/learn-input");
  if (!input || !input.ok) return { ok: false, error: "no_input" };
  const next = computeLearn(state0, input, now);   /* rule-based result = fallback */
  const ruleBoost = next.boost.slice(), ruleDemote = next.demote.slice(), ruleW = Object.assign({}, next.weights);
  const served = await servedCatalog(env, input);
  const today = dayKey(now);
  if (next.aiDay !== today) { next.aiDay = today; next.aiCalls = 0; }
  let decidedBy = "rules", reason = "", aiStatus = "not_called";
  const aiReady = env.AI && typeof env.AI.run === "function";
  if (!aiReady) aiStatus = "no_ai_binding";
  else if (next.aiCalls >= AI_MAX_PER_DAY && !opts.force) {
    aiStatus = "daily_cap_reached";
    /* keep the last valid AI decision while it is fresh (under 24 h), instead of flipping back to rules between calls */
    const la = state0 && state0.lastAI;
    if (la && now - la.at < 86400000) {
      const b = la.boost.filter((id) => served[id] != null), d = la.demote.filter((id) => served[id] != null && !b.includes(id));
      if (b.length || d.length) { next.boost = b; next.demote = d; next.weights = la.weights; decidedBy = "ai_kept"; reason = la.reason || ""; }
    }
  } else {
    next.aiCalls++;
    let r = null;
    try { r = opts.aiMock ? await opts.aiMock() : await askAIDecision(env, next, served); } catch (e) { r = { ok: false, why: "error" }; }
    const dec = r && r.ok ? validateAIDecision(r.json, served, state0 && state0.weights) : null;
    if (dec) {
      next.boost = dec.boost.map((x) => x.id); next.demote = dec.demote.map((x) => x.id); next.weights = dec.weights;
      next.strength = { boost: Object.fromEntries(dec.boost.map((x) => [x.id, x.strength])), demote: Object.fromEntries(dec.demote.map((x) => [x.id, x.strength])) };
      decidedBy = "ai"; reason = dec.reason; aiStatus = "ok";
      next.lastAI = { at: now, boost: next.boost, demote: next.demote, weights: next.weights, reason };
      if (reason) next.ai = { at: next.updatedAt, text: reason, model: AI_MODEL };
    } else { aiStatus = r && r.ok ? "invalid_output" : ((r && r.why) || "error"); }
  }
  if (decidedBy === "rules") {
    /* fallback: rules, limited to ids already served when the catalog is known */
    const hasCat = Object.keys(served).length > 0;
    next.boost = ruleBoost.filter((id) => !hasCat || served[id] != null); next.demote = ruleDemote.filter((id) => !hasCat || served[id] != null); next.weights = ruleW;
    delete next.strength;
  }
  next.decidedBy = decidedBy;
  /* TA-89: playback failures per video. A served video with >= 3 real failures (removed, private, embed-blocked) and at least as many
   * failures as plays is demoted and retired from Reels right away, and kept out of the boost list. Scheduled lives that have not
   * started ("upcoming") are never counted as failures, so a church stream is not pushed down before it begins. Live lists are not
   * touched by retire (Reels only). Failures older than 14 days are ignored. */
  const brokenNow = [];
  try {
    const perr = input.perr || {}, vmIn = input.vids || {};
    for (const [id, row] of Object.entries(perr)) {
      if (!/^[A-Za-z0-9_:.-]{2,60}$/.test(id) || !row) continue;
      if (row.ts && now - row.ts > 14 * 86400000) continue;
      const errs = n(row.errs); if (errs < 3) continue;
      const views = n(vmIn[id] && vmIn[id].views);
      if (errs < views) continue;
      brokenNow.push(id);
    }
  } catch {}
  next.broken = brokenNow.slice(0, MAX_ADJ);
  if (brokenNow.length) {
    const bs = new Set(brokenNow);
    next.boost = (next.boost || []).filter((id) => !bs.has(id));
    next.demote = [...brokenNow, ...(next.demote || []).filter((id) => !bs.has(id))].slice(0, MAX_ADJ);
  }
  /* TA-86 items 1 + 8: continual replacement. A clip demoted in RETIRE_RUNS learning runs in a row (still weak after being moved later)
   * is retired from Reels only; its full Series stays available. It comes back if it leaves the demote list. Boosted clips fill the freed slots. */
  try {
    const streak = {}, prevStreak = (state0 && state0.demoteStreak) || {};
    const dFinal = Array.isArray(next.demote) ? next.demote : [];
    dFinal.forEach((id) => { streak[id] = Math.min(99, (prevStreak[id] | 0) + 1); });
    next.demoteStreak = streak;
    next.retire = dFinal.filter((id) => streak[id] >= RETIRE_RUNS).slice(0, MAX_ADJ);
    if (brokenNow.length) next.retire = [...new Set([...brokenNow, ...next.retire])].slice(0, MAX_ADJ);   /* TA-89 */
  } catch { next.retire = []; }
  await doCall(env, "intel/learn-save", { state: next });
  const title = (id) => String(served[id] || "").slice(0, 90);
  const st = next.strength || {};
  try {
    await doCall(env, "intel/learn-log-add", { entry: {
      at: next.updatedAt, run: next.runs, decidedBy, aiStatus, aiCallsToday: next.aiCalls,
      boost: next.boost.slice(0, 30).map((id) => ({ id, title: title(id), strength: (st.boost && st.boost[id]) || null })),
      demote: next.demote.slice(0, 30).map((id) => ({ id, title: title(id), strength: (st.demote && st.demote[id]) || null })),
      weights: next.weights, reason, rates: next.rates, broken: (next.broken || []).slice(0, 30).map((id) => ({ id, title: title(id) })), startup: { medianMs: next.startup.medianMs, playErrs: next.startup.playErrs, jsErrs: next.startup.jsErrs }
    } });
  } catch {}
  return { ok: true, runs: next.runs, decidedBy, aiStatus, boost: next.boost.length, demote: next.demote.length, weights: next.weights };
}

/* Public part of the learned state: only ranking data the app needs (no notes, no AI text, no metrics). */
export function publicLearned(state) {
  if (!state || typeof state !== "object" || !state.lastRun) return null;
  const w = state.weights || {};
  return { boost: Array.isArray(state.boost) ? state.boost.slice(0, MAX_ADJ) : [], demote: Array.isArray(state.demote) ? state.demote.slice(0, MAX_ADJ) : [],
    retire: Array.isArray(state.retire) ? state.retire.slice(0, MAX_ADJ) : [],
    qualityW: clamp(n(w.qualityW) || 1, 0.75, 1.25), seriesW: clamp(n(w.seriesW) || 1, 0.5, 1.5), updatedAt: state.updatedAt || null };
}
