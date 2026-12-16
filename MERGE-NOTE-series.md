# JesusReels: Series tab (Netflix-style) merge note

Built in the isolated copy /workspace/jr-series (branch "series", baseline 0efe58f). Nothing deployed, nothing pushed. /workspace/tampo was not touched.
Patch: /workspace/jr-series/series.patch  (apply in /workspace/tampo with "git apply --3way series.patch" after build 1.0.9 lands)

New host: all new code/notes use https://jr.vumda.workers.dev (package com.vumda.jr). The old tampo-live host stays in CSP so nothing breaks during the switch.

## 1. New files (copy as-is)
| File | What |
|---|---|
| app/series.js | Series tab: hero, Continue Watching, rows, detail page, full-screen series player (swipe-up = next, auto-next, resume, 3-s "Next episode" countdown with Play now / Cancel), feed "Episode N of M" pill |
| app/series.css | Navy #0d1f45 + gold styling, skeletons, 360px media query |
| app/series-seed.json | Bundled catalog (57 general-audience series), so the tab works offline/first launch |
| live-worker/src/series.js | /watch/api/series API, cron refresh (playlist RSS -> faith gate -> oEmbed -> auto-order) and discovery (trusted-channel playlists + 1 search/run, AI judge) |
| live-worker/src/series-lib.js | Pure helpers: auto episode/Bible ordering, YouTube playlist HTML/RSS parsers, row list |
| live-worker/src/series-seed.js | Same seed for the worker (64 series incl. 7 kids-tagged) |
| live-worker/test/series-order.test.mjs | node live-worker/test/series-order.test.mjs (ordering tests) |
| SERIES-LIST.md | Every seeded series: row, title, channel, episodes, order, ages, playlist URL |
| tools/series/* | Seed builder (build-seed.mjs + candidates.json), verify-report.json, screenshot runner |

## 2. app/index.html (5 edits)
1. CSP connect-src: add "https://jr.vumda.workers.dev wss://jr.vumda.workers.dev" (frame-src already allows youtube-nocookie).
2. After the app.css link: <link rel="stylesheet" href="series.css">
3. Before the DISCOVER section: <section class="view" id="v-series"><div id="seriesBody"></div></section>
4. Tab bar, right after the Reels button: <button data-tab="series"><span class="ic">🎬</span><span data-s="tSeries"></span></button>
5. After <script src="watch.js"><\/script>: <script src="series.js"><\/script>

## 3. app/app.js (switchTab, right after the Watch.enter line)
    if(prev==="series"&&id!=="series"&&window.Series) Series.leave();
    if(id==="series"&&window.Series) Series.enter();
series.js registers its own "tSeries" string and wraps Watch.videoSlide for the pill, so no other app.js/watch.js changes are needed.

## 4. Worker
live-worker/src/index.js:
- import: import { handleSeriesApi, runSeriesCron, seriesAdmin } from "./series.js";
- const SERIES_CRON = "30 1,7,13,19 * * *";
- inside the /watch/api/ router: if (op === "series" || op.startsWith("series/")) return handleSeriesApi(req, env, url, op, h, json, ctx);
- inside the admin watch router: if (sub.startsWith("series/")) return json(await seriesAdmin(env, sub.slice(7), body || {}, req.method), 200);
- top of scheduled(): if (event.cron === SERIES_CRON) { ctx.waitUntil(runSeriesCron(env, event).catch(() => {})); return; }
live-worker/src/watch.js (WatchHub DO): two ops "series/get" and "series/put" inserted just before if (op === "feed") { (stores ser:* keys).
live-worker/wrangler.toml: crons = ["0 2,8,14,20 * * *", "30 1,7,13,19 * * *"]  (Series cron runs 30 min before ingest = 09:30/15:30/21:30/03:30 Manila). Free plan allows 5 cron triggers per account; this uses 2.

## 5. API
- GET /watch/api/series  -> {rows, hero, series[]} (cards). Cached in the DO + 600 s edge cache.
- GET /watch/api/series?audience=kids -> kids-tagged catalog (for the future kids app; never shown in JesusReels).
- GET /watch/api/series/<id> -> full series with ordered episodes.
- Admin (Bearer ADMIN_TOKEN): POST /admin/watch/series/refresh, /series/discover, GET /series/list, POST /series/set {id, hidden|row|ages|order:"auto"|"playlist"|"reverse"}, /series/channels.
Budgets per run: <=40 subrequests, <=10 AI calls, <=2 new series. AI faith gate = same aiGate/keywordGate as Shorts ingest, plus a series judge (pass, row, audience, ages, English, quality >= 6, search finds >= 8).

## 6. Ordering (automatic, also for discovered series)
Episode markers (S1E2, Episode/Ep/Part/Session/Lesson/Day/#N) on >=60% of titles -> episode order; else Bible references on >=60% -> Genesis..Revelation (chapter:verse); else "Part N"; else the playlist owner's order. Override per series with admin set order.

## 7. Feed link (steering 3)
- A feed clip whose video id is an episode of a seeded series gets a gold "Episode N of M ▶" pill; tap -> full-screen series mode starting at that episode; swipe up = next; X (or Back) returns to the feed at the same clip.
- Optional swipe-left on a pill clip also opens series mode (trivial, included).
- Continue Watching = first row on Series; per-episode progress in localStorage (jr_series_last, jr_series_prog). No accounts.
- Ending an episode shows a 3-s "Next episode" countdown with Play now / Cancel.
Caveat: the pill shows only when a feed clip is a seeded episode. To make pills common, add the vertical-drama channels (Endless Stories by Eve UCHf0eefFgbqvCOQo7M6-eXA) to the trusted Shorts ingest list.

## 8. After merging
- Bump the app version (new tab). Update app/config.js BASE to https://jr.vumda.workers.dev when the worker move is done (series.js uses apiUrl()/APP.BASE).
- After deploy, run POST /admin/watch/series/refresh once so Workers AI re-gates the seed (the seed was checked by hand + keywords + oEmbed; no AI calls from the box).
- Screenshots: /workspace/jr-series/shots/ (390x844 and 360x780).
