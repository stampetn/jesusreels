import assert from "node:assert/strict";
import { buildPulse, pickDailySpotlight, BIBLE_SPOTLIGHTS } from "../src/pulse.js";
import { ingestBibleStoryChannels, promoteTrustedVolunteers, BIBLE_STORY_CHANNELS } from "../src/ingest.js";

/* --- Suite 1: /watch/api/pulse & daily rotation --- */
{
  const t1 = Date.UTC(2026, 11, 18, 0, 0, 0);
  const t2 = Date.UTC(2026, 11, 18, 6, 0, 0);
  const s1 = pickDailySpotlight(t1);
  const s2 = pickDailySpotlight(t2);
  assert.ok(s1.sid && s1.title && s1.verse, "spotlight has sid, title, verse");
  assert.notEqual(s1.slot, s2.slot, "spotlight rotates every 6h UTC");
  assert.equal(BIBLE_SPOTLIGHTS.length >= 6, true, "has multiple rotating Bible spotlights");

  const mockEnv = {
    WATCH: {
      idFromName: () => "global",
      get: () => ({
        fetch: async (req) => {
          const u = new URL(req.url);
          if (u.pathname === "/pulse/data") {
            return new Response(JSON.stringify({
              ok: true,
              activeNow: 14,
              partiesCount: 2,
              topParty: { id: "ABC123", videoId: "GQI72THyO5I", title: "Genesis Watch Party", viewers: 7, hostName: "Mark" },
              rising: [
                { id: "vidA", score: 15.5, helped: 4, completes: 3, shares: 1, views: 9 },
                { id: "vidB", score: 8.0, helped: 2, completes: 1, shares: 0, views: 5 }
              ]
            }));
          }
          return new Response(JSON.stringify({ ok: true }));
        }
      })
    }
  };

  const pulse = await buildPulse(mockEnv, {
    nowMs: t1,
    liveData: {
      streams: [
        { id: "LiveCh12345", title: "Friday Worship Night LIVE", author: "Grace Church", viewers: 312 }
      ]
    },
    freshSeries: [
      { id: "auto-abc12345678", title: "Walking in Peace", channel: "BibleProject", count: 5, sourceKind: "bible-story" }
    ]
  });

  assert.equal(pulse.ok, true);
  assert.equal(pulse.activeNow, 14);
  assert.equal(pulse.parties.count, 2);
  assert.equal(pulse.parties.top.id, "ABC123");
  assert.equal(pulse.live.count, 1);
  assert.equal(pulse.live.top.id, "LiveCh12345");
  assert.equal(pulse.rising.length, 2);
  assert.equal(pulse.rising[0].id, "vidA");
  assert.equal(pulse.freshSeries.length, 1);
  assert.equal(pulse.spotlight.sid, s1.sid);
  console.log("PASS Suite 1: /watch/api/pulse & daily Bible Story spotlight rotation");
}

/* --- Suite 2: Trusted Volunteer auto-promotion (unknown stays pending, blocked/AI rejected) --- */
{
  const queue = [
    {
      id: "vol-trusted-vid",
      kind: "video",
      status: "trusted",
      vidId: "TrUsTeD1234",
      url: "https://www.youtube.com/watch?v=TrUsTeD1234",
      title: "Finding Hope in Jesus During Storms",
      author: "Calvary Chapel",
      category: "Adult",
      name: "Pastor Dan"
    },
    {
      id: "vol-trusted-church",
      kind: "church",
      status: "trusted",
      vidId: null,
      channelHandle: "@GraceChurchOfficial",
      url: "https://www.youtube.com/@GraceChurchOfficial",
      title: "",
      author: "Grace Church Official",
      category: "Live Church",
      name: "Sister Joy"
    },
    {
      id: "vol-unknown-pending",
      kind: "video",
      status: "pending",
      vidId: "UnKnOwN1234",
      url: "https://www.youtube.com/watch?v=UnKnOwN1234",
      title: "My New Channel Sermon",
      author: "Unknown New Channel",
      category: "Adult",
      name: "Guest"
    },
    {
      id: "vol-blocked-ai",
      kind: "video",
      status: "trusted",
      vidId: "AiSlOp12345",
      url: "https://www.youtube.com/watch?v=AiSlOp12345",
      title: "Suno AI Bible Rock Anthem",
      author: "Echoes of His Word Bible",
      category: "Music",
      name: "Spammer"
    },
    {
      id: "vol-blocked-kids",
      kind: "video",
      status: "trusted",
      vidId: "RhYmEs12345",
      url: "https://www.youtube.com/watch?v=RhYmEs12345",
      title: "Kids Bible Song",
      author: "@rhymesandpraisekids",
      category: "Kids",
      name: "Spammer2"
    }
  ];

  const savedSeries = [];
  const savedChurches = [];
  const committed = [];

  const mockEnv = {
    WATCH: {
      idFromName: () => "global",
      get: () => ({
        fetch: async (req) => {
          const u = new URL(req.url);
          const b = req.method === "POST" ? await req.json() : {};
          if (u.pathname === "/volunteer/trusted-pending") {
            return new Response(JSON.stringify({ ok: true, items: queue.filter((x) => x.status === "trusted") }));
          }
          if (u.pathname === "/volunteer/mark") {
            const it = queue.find((x) => x.id === b.id);
            if (it) {
              it.status = b.status;
              if (b.sharedBy) it.sharedBy = b.sharedBy;
              if (b.seriesId) it.seriesId = b.seriesId;
              if (b.reason) it.promoteReason = b.reason;
            }
            return new Response(JSON.stringify({ ok: true, item: it }));
          }
          if (u.pathname === "/ingest/commit") {
            committed.push(...(b.decisions || []));
            return new Response(JSON.stringify({ ok: true, added: b.decisions || [] }));
          }
          return new Response(JSON.stringify({ ok: true }));
        }
      })
    }
  };

  const out = await promoteTrustedVolunteers(mockEnv, {
    probe: async (vidId) => ({
      finished: true,
      durationSec: 620,
      title: "Finding Hope in Jesus During Storms",
      author: "Calvary Chapel",
      channelId: "UC1234567890123456789012",
      published: "2026-12-18T08:00:00Z"
    }),
    saveSeries: async (_env, ser) => { savedSeries.push(ser); return { ok: true }; },
    saveChurch: async (_env, entry) => { savedChurches.push(entry); return { ok: true }; }
  });

  assert.equal(out.ok, true);
  assert.equal(out.promoted.length, 2, "promotes trusted video + trusted church");
  assert.equal(out.rejected.length, 2, "rejects Echoes of His Word Bible & @rhymesandpraisekids");

  assert.equal(queue.find((x) => x.id === "vol-trusted-vid").status, "live");
  assert.equal(queue.find((x) => x.id === "vol-trusted-vid").sharedBy, "Pastor Dan");
  assert.equal(savedSeries.length, 1, "long trusted video auto-sliced into Series");
  assert.equal(savedSeries[0].sharedBy, "Pastor Dan");
  assert.equal(committed.length, 1, "trusted video committed to live feed");
  assert.equal(committed[0].sharedBy, "Pastor Dan");

  assert.equal(queue.find((x) => x.id === "vol-trusted-church").status, "live");
  assert.equal(savedChurches.length, 1, "trusted church added to ser:churchsubs");

  assert.equal(queue.find((x) => x.id === "vol-unknown-pending").status, "pending", "unknown channel stays pending");
  assert.equal(queue.find((x) => x.id === "vol-blocked-ai").status, "rejected", "blocked AI channel rejected");
  assert.equal(queue.find((x) => x.id === "vol-blocked-kids").status, "rejected", "@rhymesandpraisekids rejected");
  console.log("PASS Suite 2: Trusted Volunteer auto-promotion & safety gates");
}

/* --- Suite 3: Verified Bible Story channels auto-slice into Series + Shorts --- */
{
  assert.equal(BIBLE_STORY_CHANNELS.length, 4);
  assert.ok(BIBLE_STORY_CHANNELS.some((c) => c.name === "BibleProject" && !c.kids));
  assert.ok(BIBLE_STORY_CHANNELS.some((c) => c.name === "Saddleback Kids" && c.kids));

  const slicedSeries = [];
  const mockEnv = {
    WATCH: {
      idFromName: () => "global",
      get: () => ({
        fetch: async (req) => {
          const u = new URL(req.url);
          if (u.pathname === "/ingest/check") return new Response(JSON.stringify({ seen: [] }));
          if (u.pathname === "/ingest/commit") return new Response(JSON.stringify({ ok: true }));
          return new Response(JSON.stringify({ ok: true }));
        }
      })
    }
  };

  const out = await ingestBibleStoryChannels(mockEnv, {
    channels: [
      BIBLE_STORY_CHANNELS[0], // BibleProject (adult_teen)
      BIBLE_STORY_CHANNELS[3], // Saddleback Kids (kids)
    ],
    bibleChannelCount: 2,
    maxBibleSlice: 2,
    fetchRss: async (ch) => ({
      ok: true,
      items: [
        {
          vidId: ch.kids ? "KdBiBlE1234" : "BpBiBlE1234",
          short: false,
          title: ch.kids ? "David and Goliath Bible Story for Kids" : "Book of Isaiah Bible Summary",
          desc: "Bible story teaching about God and Jesus",
          published: "2026-12-18T10:00:00Z",
          creator: ch.name,
          channelId: ch.id
        }
      ]
    }),
    probe: async (vidId) => ({
      finished: true,
      durationSec: 480,
      title: vidId === "KdBiBlE1234" ? "David and Goliath Bible Story for Kids" : "Book of Isaiah Bible Summary",
      author: vidId === "KdBiBlE1234" ? "Saddleback Kids" : "BibleProject",
      published: "2026-12-18T10:00:00Z"
    }),
    saveSeries: async (_env, ser) => { slicedSeries.push(ser); return { ok: true }; }
  });

  assert.equal(out.length, 2, "slices both adult and kids Bible story uploads");
  const adultSer = slicedSeries.find((s) => s.audience === "adult_teen");
  const kidsSer = slicedSeries.find((s) => s.audience === "kids");
  assert.ok(adultSer && adultSer.row === "bible_stories" && adultSer.episodes.length >= 4);
  assert.ok(kidsSer && kidsSer.row === "kids_bible_stories" && kidsSer.episodes.length >= 4);
  console.log("PASS Suite 3: Bible Story channels auto-slice into Adult/Teen & Kids Series");
}

console.log("phase2-pulse-cron.test.mjs: ALL 3 SUITES PASSED");
