/* pulse.js - TA-44 (?v=1218e): Free, 5-min edge-cached "Live & Trending Today" daily pulse aggregator */
import { discoverLiveChurches } from "./livechurches.js";
import { latestAutoSlicedSeries } from "./series.js";

export const BIBLE_SPOTLIGHTS = [
  { sid: "bs-creation-exodus", part: 0, title: "Creation, Fall & Noah's Ark", channel: "BibleProject", verse: "Genesis 1:1", tag: "Old Testament" },
  { sid: "bs-ot-heroes", part: 0, title: "David & Goliath", channel: "BibleProject", verse: "1 Samuel 17:45", tag: "OT Heroes" },
  { sid: "bs-gospels-jesus", part: 0, title: "The Life of Jesus · Gospel of Luke", channel: "BibleProject", verse: "Luke 2:11", tag: "The Gospels" },
  { sid: "bs-ot-heroes", part: 2, title: "Daniel in the Lions' Den", channel: "BibleProject", verse: "Daniel 6:22", tag: "Faith Under Fire" },
  { sid: "bs-acts-revelation", part: 0, title: "Acts: The Birth of the Church", channel: "BibleProject", verse: "Acts 1:8", tag: "Early Church" },
  { sid: "bs-creation-exodus", part: 2, title: "Exodus: God Delivers His People", channel: "BibleProject", verse: "Exodus 14:14", tag: "Deliverance" },
  { sid: "bs-gospels-jesus", part: 2, title: "Jesus Calls His Disciples", channel: "The Chosen", verse: "Matthew 4:19", tag: "The Gospels" },
  { sid: "bs-acts-revelation", part: 3, title: "Revelation: All Things Made New", channel: "BibleProject", verse: "Revelation 21:5", tag: "Hope & Victory" }
];

export function pickDailySpotlight(nowMs = Date.now()) {
  const slot = Math.floor(nowMs / (6 * 3600000));
  const item = BIBLE_SPOTLIGHTS[Math.abs(slot) % BIBLE_SPOTLIGHTS.length];
  return Object.assign({ slot }, item);
}

export async function buildPulse(env, opts = {}) {
  const nowMs = opts.nowMs || Date.now();
  const stub = env && env.WATCH ? env.WATCH.get(env.WATCH.idFromName("global")) : null;

  const [doPulse, liveData, freshSeries] = await Promise.all([
    stub
      ? stub.fetch(new Request("https://do/pulse/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }))
          .then((r) => r.json()).catch(() => ({}))
      : Promise.resolve({}),
    opts.liveData ? Promise.resolve(opts.liveData) : discoverLiveChurches(env).catch(() => ({ streams: [] })),
    opts.freshSeries ? Promise.resolve(opts.freshSeries) : latestAutoSlicedSeries(env, 6).catch(() => [])
  ]);

  const streams = Array.isArray(liveData && liveData.live) ? liveData.live : (Array.isArray(liveData && liveData.streams) ? liveData.streams : []);
  const topLive = streams.length ? {
    id: streams[0].id,
    title: streams[0].title || "Live Church Service",
    author: streams[0].author || "Local Church",
    viewers: streams[0].viewers | 0,
    thumb: streams[0].thumb || ("https://i.ytimg.com/vi/" + streams[0].id + "/hqdefault.jpg")
  } : null;

  const spotlight = pickDailySpotlight(nowMs);
  return {
    ok: true,
    activeNow: doPulse.activeNow | 0,
    parties: {
      count: doPulse.partiesCount | 0,
      top: doPulse.topParty || null
    },
    live: {
      count: streams.length,
      top: topLive
    },
    rising: Array.isArray(doPulse.rising) ? doPulse.rising.slice(0, 6) : [],
    freshSeries: Array.isArray(freshSeries) ? freshSeries.slice(0, 6) : [],
    spotlight,
    updatedAt: new Date(nowMs).toISOString()
  };
}
