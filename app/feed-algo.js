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
  /* Watch-driven ranking: watch time, completes and rewatches matter most; taps (like/save/share) are secondary. */
  var WEIGHTS = { watch: 1.3, complete: 1.2, rewatch: 1.0, like: 0.5, save: 0.7, takeaway: 0.6, share: 0.6, skip: -1.4 };
  var ACTIONS = Object.keys(WEIGHTS);
  var WATCH_FULL_SECS = 45;
  var HALF_LIFE_DAYS = 14, PRIOR = 0.2, PRIOR_N = 2;
  var MIX = { personalized: 0.7, growth: 0.2, fresh: 0.1 };
  var DAY = 86400000;
  var COLD_SIGNALS = 12;
  var COLD_TOPICS = ["salvation", "prayer", "faith"];   /* gentle Jesus-centered start for new users */
  function decay(ts, now) { return Math.pow(0.5, Math.max(0, now - (ts || now)) / (HALF_LIFE_DAYS * DAY)); }
  function emptyProfile() { return { v: 2, topics: {}, creators: {}, seen: {}, blocked: {}, fav: {}, signals: 0, watch: 0, updated: 0 }; }
  function bucket(map, key) { if (!map[key]) map[key] = { n: 0, a: {}, ts: 0 }; return map[key]; }
  function decayBucket(b, now) { var f = decay(b.ts || now, now); if (f < 1) { b.n *= f; ACTIONS.forEach(function (k) { if (b.a[k]) b.a[k] *= f; }); } b.ts = now; }
  /* Record one signal. ev = { action, topics:[], creator, id, now } */
  function record(p, ev) {
    p = p || emptyProfile(); var now = ev.now || Date.now(); var act = ev.action;
    if (ev.id && (act === "view" || act === "complete" || act === "skip")) { p.seen[ev.id] = { ts: now, n: ((p.seen[ev.id] || {}).n || 0) + 1, done: act === "complete" || !!(p.seen[ev.id] || {}).done }; }
    if (ev.id && (act === "view" || act === "complete" || act === "skip")) pruneSeen(p);
    if (act === "watch") {   /* ev.secs = seconds watched on this video; capped so one long video can't dominate */
      var frac = Math.max(0, Math.min(1, (ev.secs || 0) / WATCH_FULL_SECS)); if (frac <= 0) return p;
      (ev.topics || []).forEach(function (t) { var b = bucket(p.topics, t); decayBucket(b, now); b.n += frac; b.a.watch = (b.a.watch || 0) + frac; });
      if (ev.creator) { var c = bucket(p.creators, ev.creator); decayBucket(c, now); c.n += frac; c.a.watch = (c.a.watch || 0) + frac; }
      p.watch = (p.watch || 0) + frac; p.updated = now; return p;
    }
    if (ACTIONS.indexOf(act) < 0) return p;
    var w = act === "skip" ? 0.5 : 1;
    (ev.topics || []).forEach(function (t) { var b = bucket(p.topics, t); decayBucket(b, now); b.n += w; b.a[act] = (b.a[act] || 0) + 1; });
    if (ev.creator) { var c = bucket(p.creators, ev.creator); decayBucket(c, now); c.n += w; c.a[act] = (c.a[act] || 0) + 1; }
    p.signals++; p.updated = now; return pruneSeen(p);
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
    var cold = Math.max(0, 1 - ((p.signals || 0) + (p.watch || 0)) / COLD_SIGNALS);   /* 1 = brand-new user, 0 = enough history */
    if (cold > 0) {
      var q = item.quality; if (typeof q === "number") s += cold * 0.4 * Math.max(0, Math.min(1, q));
      var core = (item.topics || []).some(function (t) { return COLD_TOPICS.indexOf(t) >= 0; }); if (core) s += cold * 0.25;
      if (item.verse || item.vid) s += cold * 0.1;
    }
    /* Learning feed: blend the on-device interest score with the anonymous global quality (completion, share, replay minus fast skips).
     * Global weight ~30%; new clips with few global views get an exploration bonus (about 70/30 explore), shrinking as views grow. */
    if (item.gq && typeof item.gq[0] === "number") {
      var gq = Math.max(0, Math.min(1, item.gq[0])), gn = Math.max(0, +item.gq[1] || 0);
      s = 0.7 * s + 0.3 * (gq - 0.4) * 2;
      s += 0.25 * Math.sqrt(Math.log(2 + gn * 0 + 20) / (1 + gn)) * 0.6;
    } else if (item.gq === null && popular) {
      s += 0.08;   /* never measured globally: small fair-test boost */
    }
    var pop = popular && popular[item.id]; if (pop) s += (0.15 + cold * 0.45) * Math.min(1, Math.log(1 + (pop.completes || 0) + 0.5 * (pop.views || 0)) / Math.log(50));
    if (pop && pop.boosts) s += 0.22 * Math.min(1, Math.log(1 + pop.boosts) / Math.log(80));   /* Dec 17: community Amen boosts */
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
      var sameC = it.creator && (a.creator === it.creator || b.creator === it.creator);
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
    return unseenFirst(first.concat(diversify(out)), p, now, assigned);
  }
  /* Build 9: unseen-first ordering, applied to For You, Kingdom Swipe and Discover (all use rank()).
   * Unseen videos keep their ranked order. Seen videos are recycled only after all unseen ones, oldest-seen first.
   * A video seen within the last ~30 swipes is pushed to the very end. No duplicates. Parent assignments stay first. */
  var RECENT_SWIPES = 30, SEEN_CAP = 2000;
  function unseenFirst(list, p, now, assigned) {
    p = p || emptyProfile(); var seen = p.seen || {};
    var recent = Object.keys(seen).map(function (id) { return { id: id, ts: seen[id].ts || 0 }; }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, RECENT_SWIPES);
    var recentSet = {}; recent.forEach(function (x) { recentSet[x.id] = 1; });
    var head = [], unseen = [], old = [], late = [], dup = {};
    list.forEach(function (it) {
      if (dup[it.id]) return; dup[it.id] = 1;
      if (assigned && assigned.indexOf(it.id) >= 0) { head.push(it); return; }
      var sn = seen[it.id];
      if (!sn) unseen.push(it);
      else if (recentSet[it.id]) late.push(it);
      else old.push(it);
    });
    var byOld = function (a, b) { return ((seen[a.id] || {}).ts || 0) - ((seen[b.id] || {}).ts || 0); };
    old.sort(byOld); late.sort(byOld);
    return head.concat(unseen, old, late);
  }
  function pruneSeen(p) {
    if (!p || !p.seen) return p; var ids = Object.keys(p.seen);
    if (ids.length > SEEN_CAP) { ids.sort(function (a, b) { return (p.seen[b].ts || 0) - (p.seen[a].ts || 0); }); ids.slice(SEEN_CAP).forEach(function (id) { delete p.seen[id]; }); }
    return p;
  }
  function reset() { return emptyProfile(); }
  var api = { WEIGHTS: WEIGHTS, MIX: MIX, emptyProfile: emptyProfile, record: record, predict: predict, score: score, filterCandidates: filterCandidates, diversify: diversify, unseenFirst: unseenFirst, pruneSeen: pruneSeen, growthTopics: growthTopics, rank: rank, reset: reset };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FeedAlgo = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
