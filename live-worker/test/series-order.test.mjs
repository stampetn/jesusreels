import assert from "node:assert/strict";
import { orderEpisodes, biblePos, episodePos, parsePlaylistRss } from "../src/series-lib.js";
const ids = (r) => r.episodes.map((e) => e.t);
// 1) Torah: mixed "Episode N" and "Part N" -> Bible order with parts
let r = orderEpisodes([
  { t: "The Book of Exodus - Part 2" }, { t: "The Main Message of the Book of Genesis • Part 2 • Torah Series (Episode 2)" }, { t: "The Book of Deuteronomy" },
  { t: "The Book of Exodus - Part 1" }, { t: "Avoiding the Book of Leviticus?" }, { t: "What Happened on Israel's Journey" }, { t: "The Main Message of the Book of Genesis • Part 1 • Torah Series (Episode 1)" }]);
assert.equal(r.by, "bible");
assert.deepEqual(ids(r).map((t) => t.slice(0, 30)), ["The Main Message of the Book of", "The Main Message of the Book of", "The Book of Exodus - Part 1", "The Book of Exodus - Part 2", "Avoiding the Book of Leviticus?", "What Happened on Israel's Journ", "The Book of Deuteronomy"].map((t) => t.slice(0, 30)));
// 2) upload-ordered episodes -> by episode number
r = orderEpisodes([{ t: "Ep. 3: Light" }, { t: "Episode 10 - End" }, { t: "Episode 1 - Start" }, { t: "Episode 2" }]);
assert.equal(r.by, "episode"); assert.deepEqual(ids(r), ["Episode 1 - Start", "Episode 2", "Ep. 3: Light", "Episode 10 - End"]);
// 3) S/E with seasons
r = orderEpisodes([{ t: "The Chosen S2E1" }, { t: "The Chosen S1E8" }, { t: "The Chosen S1E1" }]);
assert.deepEqual(ids(r), ["The Chosen S1E1", "The Chosen S1E8", "The Chosen S2E1"]);
// 4) Gospel passages in shuffled order -> canonical chapter:verse
r = orderEpisodes([{ t: "Mark 2:1-12 Jesus heals a paralytic" }, { t: "Mark 1:9-11 The baptism of Jesus" }, { t: "Mark 1:1-8 John the Baptist" }, { t: "Mark 10:46 Bartimaeus" }]);
assert.equal(r.by, "bible"); assert.deepEqual(ids(r).map((t) => t.split(" ")[1]), ["1:1-8", "1:9-11", "2:1-12", "10:46"]);
// 5) OT overview, books shuffled, 1/2 Samuel and John vs 1 John
assert.equal(biblePos("Overview: 1 Samuel").book, biblePos("Overview: Ruth").book + 1);
assert.ok(biblePos("Overview: 1 John").book > biblePos("Overview: John").book);
assert.equal(biblePos("Overview: Genesis Ch. 12-50").ch, 12);
assert.equal(biblePos("Got a new job today"), null);
// 6) worship album -> playlist order kept
r = orderEpisodes([{ t: "Graves Into Gardens (Live)" }, { t: "Psalm 23 (Live)" }, { t: "Same God (Live)" }, { t: "Jireh (Live)" }]);
assert.equal(r.by, "playlist"); assert.equal(ids(r)[0], "Graves Into Gardens (Live)");
// 7) explicit override + reverse
assert.equal(orderEpisodes([{ t: "a" }, { t: "b" }], "reverse").episodes[0].t, "b");
assert.equal(episodePos("Season Two Episode Three").e, 3);
assert.equal(parsePlaylistRss('<feed><entry><yt:videoId>abcdefghijk</yt:videoId><title>Hi &amp; you</title><published>2026-12-01</published></entry></feed>')[0].t, "Hi & you");
console.log("series-order tests: all passed");
