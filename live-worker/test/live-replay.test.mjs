import assert from "node:assert/strict";
import { sliceReplayIntoSeries, parseWatchPageMeta, processTrackedReplays, NON_CHURCH_LIVE_RE } from "../src/livechurches.js";

/* 1. 45-minute finished church live replay -> skips first 4 min (240s), slices 10 x 80s parts */
const longService = sliceReplayIntoSeries({
  id: "AbCdEfGh123",
  title: "Sunday Morning Worship Service | Grace Bible Church LIVE",
  author: "Grace Bible Church",
  durationSec: 2700,
  published: "2026-12-18T10:00:00Z",
  sourceKind: "live-replay"
}, { minDurationSec: 300 });

assert.ok(longService, "45-min service should slice");
assert.equal(longService.id, "lr-abcdefgh123");
assert.equal(longService.source, "clip-series");
assert.equal(longService.row, "new");
assert.equal(longService.autoSliced, true);
assert.equal(longService.episodes.length, 10);
assert.ok(longService.episodes[0].start >= 240, "skips first 4 min countdown on >=25m service");
for (const ep of longService.episodes) {
  assert.equal(ep.end - ep.start, 80, "each part is 80s");
  assert.ok(ep.verse && ep.verse.length > 3, "each part has a verse ref");
}
assert.ok(!/\bLIVE\b/.test(longService.title), "strips LIVE suffix from series title");

/* 2. 7-minute ministry teaching upload -> skips first 15s, slices 4 x 80s parts */
const shortTeaching = sliceReplayIntoSeries({
  id: "XyZ12345678",
  title: "Finding Peace in Jesus During Anxiety",
  author: "Calvary Chapel",
  durationSec: 420,
  sourceKind: "fresh-upload"
}, { minDurationSec: 240 });

assert.ok(shortTeaching, "7-min teaching should slice");
assert.equal(shortTeaching.id, "auto-xyz12345678");
assert.equal(shortTeaching.episodes[0].start, 15);
assert.ok(shortTeaching.episodes.length >= 4 && shortTeaching.episodes.length <= 6);

/* 3. Too-short replay (< 5 min) rejected */
assert.equal(sliceReplayIntoSeries({ id: "Short123456", title: "Test", author: "Church", durationSec: 180 }, { minDurationSec: 300 }), null);

/* 4. parseWatchPageMeta detects live vs finished replay */
const liveHtml = '<html>"playabilityStatus":{"status":"OK"},"isLiveNow":true,"lengthSeconds":"0","videoDetails":{"title":"Sunday Live","author":"Hope Church","channelId":"UC1234567890123456789012"}</html>' + "x".repeat(600);
const mLive = parseWatchPageMeta(liveHtml, "LiveId12345");
assert.equal(mLive.isLiveNow, true);
assert.equal(mLive.finished, false);

const vodHtml = '<html>"playabilityStatus":{"status":"OK"},"lengthSeconds":"3120","videoDetails":{"title":"Sunday Sermon Replay","author":"Hope Church","channelId":"UC1234567890123456789012"},"publishDate":"2026-12-18"</html>' + "x".repeat(600);
const mVod = parseWatchPageMeta(vodHtml, "VodId123456");
assert.equal(mVod.isLiveNow, false);
assert.equal(mVod.finished, true);
assert.equal(mVod.durationSec, 3120);
assert.equal(mVod.title, "Sunday Sermon Replay");

/* 5. Non-church live spam rejected */
assert.equal(NON_CHURCH_LIVE_RE.test("24/7 Lo-Fi Beats to Study and Relax"), true);
assert.equal(NON_CHURCH_LIVE_RE.test("Grace Community Church Sunday Service"), false);

/* 6. End-to-end processTrackedReplays with mock WatchHub DO */
const now = Date.now();
let doState = {
  tracked: [
    { id: "DoneChurch1", title: "Sunday Worship & Sermon", author: "First Baptist Church", seenAt: now - 3 * 3600000 },
    { id: "StillLive01", title: "Revival Night Live", author: "Harvest Chapel", seenAt: now - 3 * 3600000 },
    { id: "TooRecent01", title: "Just Started Service", author: "Cornerstone Church", seenAt: now - 15 * 60000 },
    { id: "LofiSpam001", title: "24/7 Lo-Fi Christian Chill Beats", author: "Suno AI Radio", seenAt: now - 4 * 3600000 }
  ],
  done: []
};
const mockEnv = {
  WATCH: {
    idFromName: () => "global",
    get: () => ({
      fetch: async (req) => {
        const u = new URL(req.url);
        const body = req.method === "POST" ? await req.json() : {};
        if (u.pathname === "/live/state") return new Response(JSON.stringify({ ok: true, tracked: doState.tracked, done: doState.done }));
        if (u.pathname === "/live/update") { doState.tracked = body.tracked; doState.done = body.done; return new Response(JSON.stringify({ ok: true })); }
        return new Response(JSON.stringify({ ok: true }));
      }
    })
  }
};
const savedSeries = [];
const mockProbe = async (id) => {
  if (id === "DoneChurch1") return { ok: true, id, isLiveNow: false, finished: true, durationSec: 2400, title: "Sunday Worship & Sermon: Trusting Jesus", author: "First Baptist Church", channelId: "UCaaaaaaaaaaaaaaaaaaaaaa", published: "2026-12-18" };
  if (id === "StillLive01") return { ok: true, id, isLiveNow: true, finished: false, durationSec: 0, title: "Revival Night Live", author: "Harvest Chapel" };
  if (id === "LofiSpam001") return { ok: true, id, isLiveNow: false, finished: true, durationSec: 3600, title: "24/7 Lo-Fi Christian Chill Beats", author: "Suno AI Radio" };
  return { ok: false, id };
};

const run1 = await processTrackedReplays(mockEnv, async (_env, s) => { savedSeries.push(s); }, { probeFn: mockProbe });
assert.equal(run1.results.checked, 3, "checks the 3 due items (>2h old), skips TooRecent01");
assert.equal(run1.results.sliced.length, 1, "slices DoneChurch1");
assert.equal(savedSeries.length, 1);
assert.equal(savedSeries[0].id, "lr-donechurch1");
assert.equal(savedSeries[0].episodes.length, 10);
assert.equal(run1.results.stillLive.length, 1, "keeps StillLive01 in tracked");
assert.equal(run1.results.skipped.length, 1, "filters LofiSpam001");
assert.ok(doState.done.includes("DoneChurch1") && doState.done.includes("LofiSpam001"), "marks processed in live:done");
assert.deepEqual(doState.tracked.map((x) => x.id), ["StillLive01", "TooRecent01"], "retains stillLive + tooRecent only");

/* Re-running immediately should NOT duplicate DoneChurch1 */
const run2 = await processTrackedReplays(mockEnv, async (_env, s) => { savedSeries.push(s); }, { probeFn: mockProbe });
assert.equal(run2.results.sliced.length, 0);
assert.equal(savedSeries.length, 1);

console.log("live-replay.test.mjs: ALL 6 SUITES PASSED");
