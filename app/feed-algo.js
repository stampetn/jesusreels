/* feed-algo.js - private, purpose-driven "For You" for Buddy Watch.
 * Design credit: borrows the DESIGN (not the models) of X's open-source For You algorithm (github.com/xai-org/x-algorithm, Apache-2.0):
 *   candidate sources -> filtering -> scoring (weighted sum of action probabilities) -> diversity/ordering.
 * No ML model and no server profile: the predicted probability of each action (complete, rewatch, like, save, takeaway, share, skip)
 * is estimated ON THIS DEVICE from the user's own per-topic and per-creator history, with time decay. Stored in localStorage only.
 * The server only receives anonymous aggregate counts per video (views, completes) used as a small "Popular" boost.
 * Mix: ~70% personalized, ~20% growth topics (topics of the lesson the user is on + topics seen least), ~10% fresh approved videos.
 * Parent Mode topics are a HARD filter before scoring. Parent pins / "Today's assignment" always come first. */
(function (root) {
  "use strict";
  var WEIGHTS = { complete: 1.0, rewatch: 0.8, like: 0.6, save: 0.9, takeaway: 0.7, share: 0.8, skip: -1.2 };
  var ACTIONS = Object.keys(WEIGHTS);
  var HALF_LIFE_DAYS = 14, PRIOR = 0.2, PRIOR_N = 2;
  var MIX = { personalized: 0.7, growth: 0.2, fresh: 0.1 };
  var DAY = 86400000;
  function decay(ts, now) { return Math.pow(0.5, Math.max(0, now - (ts || now)) / (HALF_LIFE_DAYS * DAY)); }
  function emptyProfile() { return { v: 1, topics: {}, creators: {}, seen: {}, blocked: {}, fav: {}, signals: 0, updated: 0 }; }
  function bucket(map, key) { if (!map[key]) map[key] = { n: 0, a: {}, ts: 0 }; return map[key]; }
  function decayBucket(b, now) { var f = decay(b.ts || now, now); if (f < 1) { b.n *= f; ACTIONS.forEach(function (k) { if (b.a[k]) b.a[k] *= f; }); } b.ts = now; }
  /* Record one signal. ev = { action, topics:[], creator, id, now } */
  function record(p, ev) {
    p = p || emptyProfile(); var now = ev.now || Date.now(); var act = ev.action;
    if (ev.id && (act === "view" || act === "complete" || act === "skip")) { p.seen[ev.id] = { ts: now, n: ((p.seen[ev.id] || {}).n || 0) + 1, done: act === "complete" || !!(p.seen[ev.id] || {}).done }; }
    if (ACTIONS.indexOf(act) < 0) return p;
    var w = act === "skip" ? 0.5 : 1;
    (ev.topics || []).forEach(function (t) { var b = bucket(p.topics, t); decayBucket(b, now); b.n += w; b.a[act] = (b.a[act] || 0) + 1; });
    if (ev.creator) { var c = bucket(p.creators, ev.creator); decayBucket(c, now); c.n += w; c.a[act] = (c.a[act] || 0) + 1; }
    p.signals++; p.updated = now; return p;
  }
  /* Smoothed probability of an action in one bucket (Laplace-style prior). */
  function prob(b, act, now) {
    if (!b) return PRIOR;
    var f = decay(b.ts || now, now), n = b.n * f, a = (b.a[act] || 0) * f;
    return (a + PRIOR * PRIOR_N) / (n + PRIOR_N);
  }
  function predict(p, item, now) {
    var ts = item.topics || [], out = {};
    ACTIONS.forEach(function (k) {
      var sum = 0, cnt = 0;
      ts.forEach(function (t) { sum += prob(p.topics[t], k, now); cnt++; });
      var tp = cnt ? sum / cnt : PRIOR;
      var cp = item.creator ? prob(p.creators[item.creator], k, now) : PRIOR;
      out[k] = item.creator ? 0.6 * tp + 0.4 * cp : tp;
    });
    return out;
  }
  function score(p, item, now, popular) {
    var pr = predict(p, item, now), s = 0;
    ACTIONS.forEach(function (k) { s += WEIGHTS[k] * pr[k]; });
    if (item.creator && p.fav && p.fav[item.creator]) s += 0.3;             /* in-network: favorite creators */
    var sn = p.seen && p.seen[item.id];
    if (sn) { var age = (now - sn.ts) / DAY; s -= sn.done ? (age < 3 ? 0.6 : 0.25) : (age < 1 ? 0.2 : 0); }   /* already seen: push back, don't drop (small catalog) */
    var pop = popular && popular[item.id]; if (pop) s += 0.15 * Math.min(1, Math.log(1 + (pop.completes || 0) + 0.5 * (pop.views || 0)) / Math.log(50));
    return s;
  }
  /* ---------- filtering stage (before ranking) ---------- */
  function filterCandidates(items, o) {
    var p = o.profile || emptyProfile(), allowed = o.parentTopics && o.parentTopics.length ? o.parentTopics : null;
    return items.filter(function (it) {
      if (p.blocked && p.blocked[it.id]) return false;
      if (allowed && !(it.topics || []).some(function (t) { return allowed.indexOf(t) >= 0; })) return false;   /* HARD parent filter */
      if (o.channel === "cartoons" && it.channel !== "cartoons") return false;
      return true;
    });
  }
  function affinityTopic(p, t, now) { var b = p.topics[t]; if (!b) return 0; var f = decay(b.ts || now, now); var pos = 0; ["complete", "rewatch", "like", "save", "takeaway", "share"].forEach(function (k) { pos += (b.a[k] || 0) * f; }); return pos - (b.a.skip || 0) * f; }
  /* Growth topics: topics of the current lesson + the topics the user has engaged with least. */
  function growthTopics(p, o, now) {
    var all = (o.allTopics || []).slice(), g = [];
    (o.lessonTopics || []).forEach(function (t) { if (g.indexOf(t) < 0) g.push(t); });
    all.sort(function (a, b) { return affinityTopic(p, a, now) - affinityTopic(p, b, now); });
    all.forEach(function (t) { if (g.length < 4 && g.indexOf(t) < 0) g.push(t); });
    var allowed = o.parentTopics && o.parentTopics.length ? o.parentTopics : null;
    return allowed ? g.filter(function (t) { return allowed.indexOf(t) >= 0; }) : g;
  }
  /* ---------- diversity pass: max 2 same topic / creator in a row ---------- */
  function diversify(list) {
    var out = [], rest = list.slice();
    function ok(it) {
      if (out.length < 2) return true;
      var a = out[out.length - 1], b = out[out.length - 2];
      var sameT = (it.topics || []).some(function (t) { return (a.topics || []).indexOf(t) >= 0 && (b.topics || []).indexOf(t) >= 0; });
      var sameC = it.creator && a.creator === it.creator && b.creator === it.creator;
      return !sameT && !sameC;
    }
    while (rest.length) {
      var i = 0; while (i < rest.length && !ok(rest[i])) i++;
      if (i >= rest.length) i = 0;              /* nothing satisfies the rule: take the best remaining */
      out.push(rest.splice(i, 1)[0]);
    }
    return out;
  }
  /* rank(items, opts) -> ordered list of items.
   * opts: { profile, parentTopics, assignedIds, pinnedFirst (bool), popular:{id:{views,completes}}, lessonTopics, allTopics, channel, now, seed } */
  function rank(items, o) {
    o = o || {}; var now = o.now || Date.now(), p = o.profile || emptyProfile();
    var cands = filterCandidates(items, { profile: p, parentTopics: o.parentTopics, channel: o.channel });
    var assigned = o.assignedIds || [];
    var first = [], pool = [];
    cands.forEach(function (it) { if (assigned.indexOf(it.id) >= 0) first.push(it); else if (o.pinnedFirst !== false && it.pinned) first.push(it); else pool.push(it); });
    first.sort(function (a, b) { var ia = assigned.indexOf(a.id), ib = assigned.indexOf(b.id); if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); return (a.pinOrder || 0) - (b.pinOrder || 0); });
    var scored = pool.map(function (it) { return { it: it, s: score(p, it, now, o.popular) }; });
    var personalized = scored.slice().sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.it; });
    var growth = growthTopics(p, o, now);
    var growthList = scored.filter(function (x) { return (x.it.topics || []).some(function (t) { return growth.indexOf(t) >= 0; }); }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.it; });
    var freshList = pool.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    var out = [], used = {};
    var take = function (list) { for (var i = 0; i < list.length; i++) if (!used[list[i].id]) { used[list[i].id] = 1; out.push(list[i]); return true; } return false; };
    /* interleave by the 70/20/10 mix using cumulative quotas */
    var n = pool.length, k = 0;
    while (out.length < n) {
      k++;
      var wantGrowth = Math.round(k * (MIX.personalized + MIX.growth)) - Math.round((k - 1) * (MIX.personalized + MIX.growth)) > Math.round(k * MIX.personalized) - Math.round((k - 1) * MIX.personalized);
      var wantFresh = Math.round(k * 1) - Math.round((k - 1) * 1) > Math.round(k * (MIX.personalized + MIX.growth)) - Math.round((k - 1) * (MIX.personalized + MIX.growth));
      if (wantFresh && take(freshList)) continue;
      if (wantGrowth && take(growthList)) continue;
      if (!take(personalized)) break;
    }
    return first.concat(diversify(out));
  }
  function reset() { return emptyProfile(); }
  var api = { WEIGHTS: WEIGHTS, MIX: MIX, emptyProfile: emptyProfile, record: record, predict: predict, score: score, filterCandidates: filterCandidates, diversify: diversify, growthTopics: growthTopics, rank: rank, reset: reset };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FeedAlgo = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
