import test from "node:test";
import assert from "node:assert/strict";
import {
  getSeedPoolReels,
  rankReelsForDevice,
  computeWeeklyReelRetirement,
  parseTasteParam,
  updateDeviceSeen,
  getDeviceSeen,
  getQuotaState,
  consumeQuota,
  isReelSafe,
  SEEN_TTL_MS,
  TRUSTED_REEL_CHANNELS,
} from "../src/reels-pool.js";

function mockStorage() {
  const map = new Map();
  return {
    async get(k) { return map.get(k); },
    async put(k, v) { map.set(k, structuredClone(v)); },
    async delete(k) { map.delete(k); },
    async list({ prefix = "" } = {}) {
      const out = new Map();
      for (const [k, v] of map.entries()) if (k.startsWith(prefix)) out.set(k, v);
      return out;
    }
  };
}

test("seed pool has 1,000+ verified tall English Christian Shorts across 50+ channels", () => {
  const seed = getSeedPoolReels();
  assert.ok(seed.length >= 1000, "Expected >= 1000 reels, got " + seed.length);
  assert.ok(TRUSTED_REEL_CHANNELS.length >= 50, "Expected >= 50 vetted channels");
  const channels = new Set(seed.map((r) => r.channelId));
  assert.ok(channels.size >= 50, "Expected >= 50 active channels, got " + channels.size);
  for (const r of seed) {
    assert.equal(r.vertical, true);
    assert.equal(r.channel, "main");
    assert.ok(isReelSafe(r), "Unsafe reel in seed: " + r.vidId + " " + r.title);
  }
});

test("Kids and Teen profiles never receive adult pool reels", () => {
  const seed = getSeedPoolReels().slice(0, 50);
  const kids = rankReelsForDevice(seed, { profile: "kids", limit: 20 });
  const teen = rankReelsForDevice(seed, { profile: "teen", limit: 20 });
  assert.equal(kids.items.length, 0);
  assert.equal(teen.items.length, 0);
});

test("7-day seen hides reels except helped/shared keepSet", () => {
  const seed = getSeedPoolReels().slice(0, 30);
  const seen = new Set(seed.slice(0, 20).map((r) => r.vidId));
  const keep = new Set([seed[0].vidId, seed[1].vidId]);
  const res = rankReelsForDevice(seed, { profile: "adult", seenSet: seen, keepSet: keep, limit: 30, seed: 42 });
  const ids = new Set(res.items.map((r) => r.vidId));
  assert.ok(ids.has(seed[0].vidId), "Helped/shared reel should be allowed back");
  assert.ok(ids.has(seed[1].vidId), "Helped/shared reel should be allowed back");
  for (let i = 2; i < 20; i++) {
    assert.ok(!ids.has(seed[i].vidId), "Seen reel without keep should be hidden: " + seed[i].vidId);
  }
  assert.equal(res.items.length, 12); // 10 unseen + 2 kept
});

test("tall-first excludes wide videos by default in Reels", () => {
  const tall = getSeedPoolReels().slice(0, 5);
  const wide = { id: "w1", vidId: "wide0000001", title: "Wide Sermon Video", author: "Life.Church", theme: "hope", vertical: false, channel: "main" };
  const res = rankReelsForDevice([wide, ...tall], { profile: "adult", limit: 10, seed: 7 });
  assert.equal(res.items.length, 5);
  assert.ok(res.items.every((r) => r.vertical === true));
});

test("personalization ranks liked theme & creator above skipped and spaces creators", () => {
  const sample = [
    { id: "r1", vidId: "vid00000001", title: "Morning Prayer for Peace", author: "Brandon Lake", theme: "prayer", vertical: true, channel: "main", likes: 500 },
    { id: "r2", vidId: "vid00000002", title: "Prayer Changes Everything", author: "Phil Wickham", theme: "prayer", vertical: true, channel: "main", likes: 400 },
    { id: "r3", vidId: "vid00000003", title: "Prayer in the Storm", author: "Brandon Lake", theme: "prayer", vertical: true, channel: "main", likes: 450 },
    { id: "r4", vidId: "vid00000004", title: "Bible Timeline Study", author: "BibleProject", theme: "bible", vertical: true, channel: "main", likes: 900 },
    { id: "r5", vidId: "vid00000005", title: "Genesis Overview", author: "Spoken Gospel", theme: "bible", vertical: true, channel: "main", likes: 800 },
    { id: "r6", vidId: "vid00000006", title: "Worship Live", author: "Bethel Music", theme: "worship", vertical: true, channel: "main", likes: 600 },
  ];
  const taste = parseTasteParam("cat:prayer=15,bible=-10;ch:brandon lake=10");
  const res = rankReelsForDevice(sample, { profile: "adult", taste, limit: 6, seed: 1 });
  assert.equal(res.items[0].theme, "prayer");
  assert.equal(res.items[0].author, "Brandon Lake");
  /* Creator spacing: second item should NOT be Brandon Lake back-to-back */
  assert.notEqual(res.items[1].author, "Brandon Lake");
});

test("weekly retirement retires bottom 10% low-scoring reels and protects high-scoring ones", () => {
  const stats = {};
  for (let i = 0; i < 20; i++) {
    stats["vid_" + i] = i < 2
      ? { v: 20, c: 1, l: 0, h: 0, r: 0, k: 18 }   // heavily skipped, low completion
      : { v: 20, c: 14, l: 5, h: 3, r: 4, k: 1 };  // strong moving clips
  }
  const res = computeWeeklyReelRetirement(stats, 1000, []);
  assert.deepEqual(res.newlyRetired.sort(), ["vid_0", "vid_1"]);
  assert.equal(res.allRetired.length, 2);
});

test("DO device seen expires after 7 days and preserves keepSet", async () => {
  const st = mockStorage();
  const did = "0123456789abcdef0123456789abcdef";
  const t0 = 1_700_000_000_000;
  await updateDeviceSeen(st, did, ["oldVid1", "keepVid1"], ["keepVid1"], t0);
  await updateDeviceSeen(st, did, ["freshVid1"], [], t0 + SEEN_TTL_MS + 1000);
  const got = await getDeviceSeen(st, did, t0 + SEEN_TTL_MS + 2000);
  assert.ok(!got.seenSet.has("oldVid1"), "Old seen entry should expire after 7 days");
  assert.ok(got.seenSet.has("freshVid1"), "Fresh seen entry should stay");
  assert.ok(got.keepSet.has("keepVid1"), "Helped/shared keep entry should stay");
});

test("DO quota counter tracks daily usage", async () => {
  const st = mockStorage();
  const nowMs = Date.UTC(2026, 11, 30, 12, 0, 0);
  await consumeQuota(st, 6, true, nowMs);
  await consumeQuota(st, 5, true, nowMs);
  const { state } = await getQuotaState(st, nowMs);
  assert.equal(state.used, 11);
  assert.equal(state.refills, 2);
});
