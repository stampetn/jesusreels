# AI-HANDOFF: start here

JesusReels (working package name kept as \`com.vumda.tampo\`) is a free, **13+** Christian app that families may also use. It is Bible-based and **Jesus-centered**, ecumenical with a Catholic-friendly touch, has **no ads**, and never shows **fake users, messages or counts**. The mascot **Buddy** is a helper who always points to Jesus and **never speaks as Jesus** (John 3:30). Video feature: **Buddy Watch**, tagline "Watch with a purpose." The cartoons channel is **Kingdom Swipe: Bible cartoons**. The feelings check-in is the **Tampo Meter** (the name "Tampo" here is a feeling word, not the app name).

## Folder map
| Path | What it is |
|---|---|
| \`app/\` | The app itself (plain HTML/CSS/JS, no bundler). \`config.js\` holds \`APP.NAME\`, \`APP.VERSION\`, \`APP.VERSION_CODE\`, \`APP.PLUS_PREVIEW\`. Bible data (WEB + Ang Dating Biblia 1905, public domain) in \`app/bible/\`. |
| \`app/feed-algo.js\` | On-device "For You" ranking (design borrowed from xai-org/x-algorithm, Apache-2.0). Pure module, has unit tests. |
| \`app/topics.js\` | Parent Mode topics, assignments, Walk with Jesus (journal, notes, streak). |
| \`live-worker/\` | One Cloudflare Worker **tampo-live** (Durable Objects: ROOM, CIRCLE, WATCH). \`src/providers.js\` = AI chain. Pages: landing, privacy, admin, \`/get\`. |
| \`android-app/\` | Capacitor 8 Android project. Its \`www/\` is generated from \`app/\` by cap sync. |
| \`scripts/\` | \`ship-test.sh\` (bump, build, sign, stage, deploy), \`stage-assets.sh\`. |
| \`live-worker/scripts/\` | \`gen-core.mjs\` (generates Worker copies of app data), cartoon verification, plus-pack lessons. |
| \`store/\` | Play listing text, data safety, in-app products, graphics. Store release is on hold until the owner says the app is good. |
| \`keys/\` | **NOT IN THIS REPO.** Keystore, keystore info, ADMIN_TOKEN. Never commit. |

## Run things locally
\`\`\`bash
# feed algorithm unit tests
node app/test/feed-algo.test.mjs

# local Worker (http://127.0.0.1:8787); needs live-worker/.dev.vars (see .dev.vars.example)
cd live-worker && npm install && npm run dev

# Worker protocol tests (need the local Worker running)
cd live-worker && node test/protocol.test.mjs && node test/circle-watch.test.mjs

# static app preview (http://127.0.0.1:8793)
cd app && python3 -m http.server 8793
\`\`\`

## Shipping a test build: \`scripts/ship-test.sh "what changed"\`
1. Bumps \`versionCode\` (Android \`build.gradle\` + \`app/config.js\`).
2. Syntax-checks all JS, runs \`gen-core.mjs\`, syncs \`app/\` into Android, builds and signs the release APK with the same upload keystore, and verifies that the signing certificate equals \`tampo-1.0.0.apk\`.
3. Stages \`live-worker/assets-dist/\`: the web preview (\`/app/\`) and the APK split into small parts plus \`version.json\` (served at \`/get\` and \`/get/jesusreels.apk\`).
4. Deploys only if \`CLOUDFLARE_API_TOKEN\` (+ \`CLOUDFLARE_ACCOUNT_ID\`) is set; otherwise it stops after staging and the deploy is done through the Cloudflare connector.

Live URLs (workers.dev only):
- Web preview: https://tampo-live.vumda.workers.dev/app/
- Download page: https://tampo-live.vumda.workers.dev/get
- APK: https://tampo-live.vumda.workers.dev/get/jesusreels.apk
- Version info: https://tampo-live.vumda.workers.dev/get/version.json

The Android app checks \`version.json\` on launch and shows a gentle "New test version available" banner.

## AI for Buddy reactions
Provider chain in \`live-worker/src/providers.js\`, free first, paid last: Cloudflare Workers AI (\`AI\` binding) → \`GROQ_API_KEY\` → \`SAMBANOVA_API_KEY\` → \`OPENROUTER_API_KEY\` → \`GEMINI_API_KEY\` → \`XAI_API_KEY\` (paid) → ready-made lines. Generated once per approved video and cached. Clients never call AI.

## Hard rules
1. **\`applicationId\` \`com.vumda.tampo\` never changes.** The Worker name \`tampo-live\` and the upload keystore stay the same.
2. **Never commit keys or secrets** (\`keys/\`, \`*.jks\`, \`keystore.properties\`, \`.dev.vars\`, \`.env*\`) or APK/AAB/zip build output.
3. **\`APP.PLUS_PREVIEW\` must be \`false\` before any store release.**
4. **No DNS or route changes** on vumda.com, 1vum.com, vum1.com or vumxx.com. Deploy only \`tampo-live\` on workers.dev, with no custom domains.
5. Stay on the **Cloudflare free plan**. Stop if anything needs payment.
6. No ads. Core lessons, verses, comfort, prayer journal and basic Parent Mode stay free. No fake activity.
7. Watch is a curated feed of official embeds only (YouTube-nocookie, TikTok, Facebook). No downloading or re-hosting. Community submissions stay pending until a moderator approves them.
8. The Bible text must stay public-domain (WEB, ADB 1905).

## Working with several AIs
Only **one AI should edit at a time**. Pull before you start, keep changes small, commit with a clear message, push to \`main\`, and say what you changed so the next AI can pick up. If two AIs need to work together, split by folder (for example app UI vs Worker).


## Anonymous search-term log (curation gaps), added build 6
- App: when a search in Discover settles (1.5 s after typing), it POSTs ONLY { term: lowercase, trimmed, max 60 chars, results: true/false } to POST /watch/api/searchlog. No device id, no user id. The device keeps its own list (jr_slog) so each term is sent once per day.
- Bad terms (profanity from the moderation.js lists, sexual, violent, hateful; plus URLs, gibberish, very long strings) show a gentle message ("Let's look for something that blesses you...") and are never logged.
- Worker (live-worker/src/index.js): per-IP limit 30 per 10 min. It builds a daily salted hash of the IP (ipk) only for dedupe; the hash sits in a 1-day bucket and cannot be linked across days.
- WatchHub DO (live-worker/src/watch.js): daily buckets sl:<YYYY-MM-DD Manila>:<term> = {n, z}; pruned after 30 days.
- Admin (Bearer ADMIN_TOKEN): GET https://tampo-live.vumda.workers.dev/admin/api/watch/searches (optional ?days=7, max 30).
  Response: { "ok": true, "days": 7, "from": "YYYY-MM-DD", "terms": [{ "term", "count", "zeroResults", "noResults" }], "gaps": [terms with mostly zero results] }
- Not shown anywhere in the app UI.

## Current names (Dec 17, 2026)
- Android package / applicationId: `com.vumda.jr` (was `com.vumda.tampo`). New upload key from build 9 on.
- Live Worker: **jr** at https://jr.vumda.workers.dev (web app `/app/`, download `/get`, share links `/v/<id>`). `tampo-live.vumda.workers.dev` stays up and redirects (301) to the same path on jr.
- Releases: https://github.com/stampetn/jesusreels/releases

## Build 10 (1.0.10) sound and feed fixes
- Cause of "no sound" in 1.0.9: the sound fallback treated "not reported playing yet after 3.5 s" as blocked autoplay, muted the video and turned sound off for the session. Also, a shared-link video that had been preloaded without autoplay and never became ready stayed frozen, then hit the same fallback.
- New sound design: no top-left sound icon. Sound on by default in the app. Tap the video = pause/play. Mute/unmute is in the ... menu. Volume-up unmutes. A small muted badge (top left) shows only while muted; tapping it unmutes.
- **YouTube API compliance:** do NOT put an overlay or tap layer over the YouTube iframe, and do not set `pointer-events:none` on it. YouTube's rules forbid covering or blocking the embedded player, its logo/branding, or its ads. Taps on the video go to the player itself; our controls sit outside the player chrome. If a layer is ever needed, limit it to areas outside the player chrome and disable it whenever an ad is playing.
- YouTube embed uses `controls=0&disablekb=1` (the YouTube logo watermark still shows).
- Feed stability: viewed history is immutable. Re-rank only touches slides after max(active+3, last viewed+1). The background refresh only appends new videos and never re-renders the feed.

## Build 11 (1.0.11) installed-app sound
- Owner: in installed 1.0.10 sound failed / played ~1 s then cut; mobile browser OK (muted start + badge tap).
- App now starts muted with the "Tap for sound" badge; badge tap = unlock (unMute + setVolume 100 + playVideo inside the gesture). Sound stays on for the session.
- MainActivity.onResume no longer calls requestFocus(): the activity's own audio-focus request could make the WebView's media focus request report AUDIOFOCUS_LOSS, and JRAudio.focusLost pauses + mutes. Calls/background still pause via onPause/onStop.
- Diagnostics: POST https://jr.vumda.workers.dev/api/diag (anonymous, batched). Read: GET https://jr.vumda.workers.dev/admin/api/diag with Authorization: Bearer ADMIN_TOKEN (jr forwards internally to tampo-live, which holds the secret). Last ~500 events kept ~2 days in WatchHub.
- jr worker has no assets of its own; it serves /app from tampo-live via OLD. Do not upload a jr version with the ASSETS binding (error 10305). Without ASSETS, the old fallback fetched /app/index.html, which 307s to /app/ (redirect loop). Fixed: on redirect, refetch the directory path /app/.
- APK 1.0.11 SHA-256 7c35838f50fc40e2b51730174aaec18497cfe39b70620cd4584222d12ef09bb5.

## Series tab + learning feed (Dec 17)
- Series tab merged from /workspace/jr-series/series.patch (index.html and watch.js merged by hand). The Stranger is hidden (seed hidden flag + admin block). /watch/api/series: 56 general series, kids excluded (7 in ?audience=kids).
- Endless Stories by Eve (UCHf0eefFgbqvCOQo7M6-eXA) added to the private trusted Shorts ingest list (57 channels). Other vertical-drama channels not added (not verified).
- Learning feed: app batches anonymous events to POST /watch/api/signals (view, watch %, complete, skip <2 s, replay, share, like, series episode start/complete). WatchHub stores decayed per-video counters lq:<id> and per-series ls:<id> (14-day half-life), one batched write per flush. Feed response includes lq {id: [quality, views]}. Client blend: 70% on-device score + 30% global quality, plus an exploration bonus that shrinks with views. Series rows/hero are reordered by series completion. Admin stats: GET /admin/api/learn (Bearer ADMIN_TOKEN; jr forwards to tampo-live).
- Cron schedules: GET schedules for tampo-live returns none, and adding crons fails with the account Free limit of 5 cron triggers. Check before relying on the daily ingest / series cron.

## Build 12 (1.0.12) full screen, Picture-in-Picture, Series thumbnails (Dec 17)
- Full screen: `app/fullscreen.js` + `fullscreen.css`. Button in the feed's right action column (below More) and in the ... menu; Series player has a button in its top bar, left of Close. Uses the Fullscreen API (+ webkit fallbacks) and tries `screen.orientation.lock("landscape")` for landscape videos. If fullscreen is refused or cancelled (iPhone Safari, Capacitor WebView cancels custom-view fullscreen) or a landscape video stays on a portrait screen, it switches to CSS full screen and rotates the container 90 degrees. Exit: "Exit full screen" pill, Back button/gesture (history entry; only leaves full screen). Nothing is moved or reloaded, so playback and sound continue. Our controls are hidden while full screen.
- Android PiP (1.0.12): manifest `supportsPictureInPicture=true` (configChanges already covered). `MainActivity.onUserLeaveHint` enters PiP if the web app reports a playing video through the `JRNative.setPlayback(playing, landscape)` bridge (from `app/pip.js`); 16:9 landscape, 9:16 Shorts. `onPause` does not pause while in PiP; `onStop` always pauses (PiP closed, screen locked, hidden). `onPictureInPictureModeChanged` calls `JRPip.set(...)`, which toggles `body.pip-mode` (only the active video shows) and skips visibility pauses while in PiP.
- Series thumbnails: `img()` steps down maxresdefault -> sddefault -> hqdefault -> mqdefault when the image errors or loads as YouTube's 120x90 placeholder; the hero also tries episode 2. Player posters use `posterBg()`.
- Cron triggers on tampo-live: `0 2,8,14,20 * * *` (Shorts ingest) and `30 1,7,13,19 * * *` (Series refresh).
- APK 1.0.12 SHA-256 fae729c8fb48a32eec3818c21b7bd2faacc57b7fbe3263ffc8672bc396ec0cae.

## Build 13 (1.0.13) phone Back button + no Series countdown (Dec 17)
- `app/back.js` defines `window.jrHandleBack()`: full screen -> exit; open sheet / full overlay / Bible reader / search -> close; Series player -> close; Series detail -> close; other tab -> Reels; on Reels: first Back shows "Press back again to exit" (2 s), second Back within 2 s returns false. In mobile browsers one guard history entry makes browser Back follow the same steps.
- `MainActivity` registers an `OnBackPressedCallback` (manifest `enableOnBackInvokedCallback=true`) that calls `jrHandleBack()` and only moves the app to the background when it returns false.
- Series player: the 3-second "Next episode" countdown overlay is removed. When an episode or clip-series part ends (ENDED or clip `end`), it advances straight to the next one; on the last one it stops cleanly.
- APK 1.0.13 SHA-256 df13a761497083f36be49632de7b1011de279c669e2b2157b5bd06bdf5b785f1.

## Clip-series v4: best moments, clean cuts, self-cleaning feed promotion (Dec 17)
- Clip engine lives in `tools/clips/` (working copy: /workspace/jr-clips). `clip_series.py --ai`: one Gemini call per sermon scores every candidate (hook_score + impact_score 1-10; keep only both >= 7, max 8), marks one `best_clip`, adds `bible_verse` + `topic_tags`, hard-rejects announcements / greetings / offering plugs / filler. Cuts snap to word-timed caption pauses: start on a real sentence start (capital after . ? ! or a >= 0.35 s pause), end on . ? ! with the last word whole; 35-80 s; integer start/end chosen so the embed never clips the first or last word.
- `auto_clip_churches.py` watches `church_channels.json` (York Christian Fellowship first) through free YouTube RSS (no API quota): last 14 days, >= 15 min, embeddable, not already in `state/clipped_videos.json`; `--dry-run`, `--max-per-run 5`, `--publish` (merges into clip-records.json; the app seed still has to be updated + deployed).
- Episodes now carry `cid` ("clip:<videoId>:<start>-<end>", the learning id), `q` (AI score), `tags`, `best`. Series player sends view / complete / skip (< 2 s) / replay / watch for parts; the main feed sends the usual signals (view, skip, complete, share, like, replay) under the same id.
- `GET /watch/api/series/clips` (series.js `rankClips`): each series' best part + any part with >= 5 decayed views and quality >= 0.55; parts with >= 5 views and fast-skip rate >= 45 % (or quality < 0.30) sink out. Max 2 per series, 16 total, edge-cached 10 min. WatchHub `learn/get` returns [quality, views, skipRate].
- Main Reels feed (`Watch.mixClips`): promoted parts are slotted after 4, then every 6-7 videos (not in Parent Mode / cartoons / search). They play through the embed with start/end, loop inside the part, and show a gold "Part N of M ▶" pill in the caption (outside the player chrome) that opens the series at that part. Hearts on parts stay on the device (no server video record) but still send the like signal.
- Catalog cache now carries `seedV` (seed builtAt + clipsAt) and rebuilds when the seed changes.
- Deploy (no APK): same esbuild bundle to BOTH workers: tampo-live (assets + DO code) and jr (API handler; no ASSETS binding, serves /app via OLD). Installed APKs get the new York parts and the clips API now, but the feed pill + part signals need the next APK (bundled www).

## Dec 17 (web-only, ?v=1217c): Amen Boost, Jesus mode, Reels-tab pause, Report v2, ministry Share, Series control strip
- Amen Boost (watch.js `Watch.boostTap` / `Watch.faithTray`): tap the heart up to 7x per clip (floating gold icons on the right rail, +1..+7 pill, haptics, halo at 7x); hold 450 ms = tray (Amen / Praying / Fire Word / Peace). Batched POST /watch/api/boost {did,id,n,k} (650 ms debounce, flushed on swipe/hide). WatchHub keys `bu:<id>:<uid>` (cap 7) and `bst:<id>` {n,k}; feed returns `boosts` and merges them into `popular[id].boosts`; feed-algo adds up to +0.22.
- Reels tab tapped while on Reels toggles pause/play (`Watch.tabTogglePlay`; tab shows a gold pulse + "Paused").
- Report: 6 one-tap reasons (av, broken, offtopic, spam, inappropriate, other) + optional note (240), stored on v.reports[].note; 3 reporters still auto-hide.
- Share: native share with warm text + https://jr.vumda.workers.dev/app/?v=<id> (clip parts: ?series=&part=); fallback sheet (Copy link, WhatsApp, Messenger, SMS). app.js shareText also falls back to this sheet.
- Series player: control strip under the player (-10s / Play-Pause / +10s, 40px scrub hitbox, 6px gold track + knob, drag tooltip). Series tab: daily encouragement verse banner.
- church_channels.json: +12 verified RSS channels (PH/Tagalog, Spanish, small US churches).
\n## Build 14 (1.0.14, ?v=1217d) Dec 17\n- Discover tab removed: nav = Reels | Series | Bible | Me. switchTab maps "discover" -> "watch"; Watch.openSearch opens the top-bar search (Watch.openFind).\n- Reels control strip #wctl (watch.js, replaces Build 9 #wprog): -10s / Play-Pause / +10s, 40px scrub hitbox (.srp-track/.srp-rail/.srp-knob from series.css), time label. #wfeed ends 58px above the nav so the strip is never over the player. Hidden in PiP and full screen. Watch.ctlSync keeps the Play/Pause icon right.\n- Haptics off: Watch.hap and the Series hap are no-ops; no navigator.vibrate anywhere.\n- One player at a time: switchTab closes Series.player; Watch.activateFrame does nothing unless curTab==="watch" and no Series player; Watch.enter resumes the active reel.\n- Series embed: controls=0&rel=0&iv_load_policy=3&fs=0&disablekb=1 (our own strip controls it via postMessage; no iframe reloads on pause/seek).\n- MainActivity.leaveApp (Back with nothing left) enters PiP first if a video is playing.\n- Deploy: assets upload session + PUT tampo-live (assets jwt, keep_bindings); jr gets the same esbuild bundle (keep_bindings).\n- APK 1.0.14 SHA-256 2a9a1aab8b0a1b5487229cf4e9d1e3462e783c2b6044ef9ffdd281af14d2ecec.\n
## TA-20 + TA-21 (?v=1217i, web-only, no APK) Dec 17
- TA-21: Cityview Church clip series `clip-ubozqify8ym` ("God Is Building His Church", 9 parts, featured) merged into live-worker/src/series-seed.js + app/series-seed.json (clipsAt bumped; catalog key SEED_V + "|m3"). Seed merge only adds the new id, so stored series, Amens and My List counts are untouched.
- TA-20 rolling trends: WatchHub.trBump() keeps tiny buckets trh:<hour> (25 h) and trd:<day> (8 days) of { id: [amens, saves, completions] } (max 400 ids each, pruned on the first write of each hour). Fed by: boost (Reel Amen), react amen, sboost (series Amen + My List), learn/put complete / like / save, and series done events. ids: Reel id, clip part id clip:<v>:<s>-<e>, or s:<seriesId>.
- GET /watch/api/trends -> { daily:[...], weekly:[...] } (series.js trendsData/handleTrendsApi, 2 min edge cache). score = amens + 2*saves + completions + AI boost (clip q/featured/best, series featured/new, Reel learned quality). Community items first; AI picks fill to 12 (Today: newest church clip series first; This Week: highest-hook parts, moved past Today's top 6). Max 2 parts per series.
- /watch/api/feed adds hot (24h) / hotw (7d) Reel ids; app Watch.promoteHot puts up to 2 unseen ones at slots 2 and 4 (after pins, different creators). series/clips rankClips adds a 24h trend lift (+ hot flag); mixClips puts the first clip after 3 Reels when it is hot or featured (else 4).
- App: app/trends.js (JRTrends): Series rows "🔥 Trending Today" / "📈 Top This Week" under Just Added (See all sheet), Search "Browse" chips, tiny caption tag on promoted Reels (never over the player). Back closes the sheet (back.js). Clip opens the Series player at that part; series opens detail; Reel opens or is spliced into the feed.


## TA-25 mock-v1 (web-only, no APK) Dec 17: full redesigned test app at /app/mock/ + community votes
- Live test URL: https://jr.vumda.workers.dev/app/mock/?v=mock1 (the live /app/ build is untouched). Files: app/mock/index.html, mock.css, mock.js (self-contained, reads /watch/api/feed, series, series/<id>, series/clips, trends, votes, vote, boost).
- Family profiles: "Who's watching?" picker on launch (Dad, Mom, Kids (7) with KIDS badge, + Add Profile modal: name, icon, color, Kid Mode). Per-profile localStorage jrm_p_<id> (taste weights, lane, history, up/down, hidden, saved, amens). Parent PIN jrm_pin (default 1234, change in Dad/Mom Profile tab). Kids: avatar tap = PIN pad, 2 s hold = picker. If the last profile was Kids, adult cards in the launch picker are PIN-locked.
- Kid Mode: kid-safe filter (cartoons channel / kid keywords, mature keyword block) + kids Series catalog parts (?audience=kids); kid lanes For You, Bible Stories, Animations, Heroes, Worship, Peace.
- One unified player: vertical snap feed; Series cards (Series tab, Vibe shelf, Search) open the same player in series mode with a peeled Series Lane strip (no detail page). Part end (YT ENDED or clip end) -> "Up Next · Part N" pill, auto-advance in 1.2 s (Skip / Replay). Standalone Reels loop. Poster stays under the iframe until playerState 1; soft-kill (mute+pause, destroy after 350 ms). Pause on visibilitychange. No overlays on the player, no navigator.vibrate.
- Ranking: hard block (mhOEJrtTjHY + dead-thumb/onError ids remembered in jrm_dead, edit/quote farms, clickbait titles); tier 1 churches/pastors/known ministries + clips + net>=2; tier 3 generic farms / hashtag spam / net<0 placed after the main list; clips woven at slot 3 then every 3-4, round-robin by church; Pick Your Next Vibe shelf after every 11 Reels.
- Backend: POST /watch/api/vote {did[:profileId], id, dir 1|-1|0} -> WatchHub vv:<id>:<voter>, vt:<id> {up,down}; GET /watch/api/votes -> { scores, hidden } (hidden: down>=3 or down>=2 && net<0). Upvotes lift trBump amens (first 25 only), downvotes take it back. Deployed to tampo-live (assets + DO) and jr (API, /app via OLD); crons unchanged.

## TA-27 (Dec 17, ?v=1217m + mock-v3, web-only, no APK)
- Live /app/: APP.JESUS_AI=false (config.js). No Talk to Buddy AI chat button, openChat() is a no-op, Watch.bubble drops AI-written takeaways (verse only). multi.js M.spam hard-purges AI-generated content (standalone AI token, #ai*, ai-generated, sora/kling/veo/midjourney, chatgpt, deepfake...).
- /app/mock/ mock-v3: Bible Adventure Map removed (bible-map.js/.css gone) -> 4 tabs Reels | Series | Search | Profile. verses.js (JRVerses): verse per clip + WEB reader helpers (../bible/en/<CODE>.json). The verse line opens a clean chapter reader (#reader: highlighted verse, Prev/Next across books, Aa size, X resumes video).
- ONE persistent YT.Player (#ytHost in #main, never re-parented because moving an iframe reloads it). It is laid over the active .vbox and follows the swipe; each Reel/part = loadVideoById({videoId,startSeconds,endSeconds}); poster shows until PLAYING for that video id. Host has pointer-events:none, so swipes reach the feed and a tap on the video reveals the controls. 90 ms swipe settle, stall watchdog (playVideo at 2 s, one re-load at 5 s).
- Gold control bar #ctl (-10 / play-pause / +10 / range scrub / time / full screen / PiP) sits at the bottom of the slide (never on the iframe). It auto-hides 3 s after playing; a tap on the video, caption or gold hairline (#ctlHair) brings it back. Full screen: requestFullscreen(documentElement) + body.fs-mode CSS fallback + landscape lock for Series parts. PiP: body.pip-mode draggable mini player that keeps playing over Series/Search/Profile; tap it or the expand button to go back, X stops it.
- Deploy: assets upload session (10 changed files) + PUT tampo-live with the same TA-25 bundle (/workspace/ta25-mock/index.js), assets binding + keep_bindings; crons unchanged.

## TA-30 (Dec 17, ?v=1217n, web-only, no APK): mock-v3 promoted to the main /app/
- /app/index.html is now the unified-player app (was /app/mock/): app/jr-main.js + jr-main.css + verses.js (+ config.js, live-update.js). Old /app/ files (app.js, watch.js, series.js, ...) stay on disk but are no longer loaded. /app/mock/ is a redirect to /app/ (query + hash kept, ?v=mockN dropped).
- APK 1.0.14 live-update: index.html lists only same-folder js/css (iframe_api is external), so live-update.js caches them as before. Inside the APK (origin https://localhost) the API base is APP.BASE (https://jr.vumda.workers.dev); on workers.dev it is same-origin.
- Full screen = the whole app shell (old fullscreen.js pattern): body.fs-mode/jr-fs-on hides top bar, tabs, Series lane, rail and caption; #views fills the screen; the scroll-snap feed stays live so a normal vertical swipe changes Reels/parts and the one persistent player follows the active slide (never re-muted). History entry {jrfs:1} (Back exits full screen). 16:9 parts: screen.orientation.lock("landscape"), else body.jr-fs-rot rotates the player 90 degrees. Arrow/PageUp/PageDown keys also move (fsSwipe).
- Android PiP bridge (ported from pip.js): JRNative.setPlayback(playing, landscape) every 500 ms + on state/slide change; window.JRPip.set(on) toggles body.native-pip-mode (only the player shows); the hidden-page pause is skipped while JRPip.on; leaving PiP while hidden pauses. The draggable in-app mini player (body.pip-mode) is unchanged. window.jrHandleBack (reader, full screen, modal, Series, tab -> Reels, double Back to exit) and window.JRDeepLink.open(id) + ?v= / ?series=&part= share links.
- Search: instant local matches + live GET /watch/api/search?q= (server + live Christian YouTube results), endless pages (&page=1..8) via IntersectionObserver, kids filter + AI-slop/blocklist applied; POST searchlog.
- Add a Channel or Preacher (Search tab button + Profile row, adults only): frosted modal -> POST /watch/api/church-submit {url, name, note, type church|preacher, src, hp}. Client + server validation (YouTube @handle / channel / c / user / video / shorts / live). Server: per-isolate 5/h IP limit, persistent daily caps (8 new per hashed IP, 150 total, key churchrl), dedupe by channel/video key, optional note/type stored. {dry:true} validates and resolves but stores nothing (used by tests).
- Caption clearance: --cap 150px + 52px bottom padding so the title never sits under the gold control bar.
- Blocklist: @rhymesandpraisekids (author/title regex) + video rT2KmD4dxOI.
- Series parts and Reels clips use the seed episode verse (e.verse ref); the verse text is filled from bible/en on screen (fillVerses).
- Series: "Who Is Passion for Prison?" (clip-yodytnlag4a, 12 parts, TA-29) appended to both seeds, clipsAt 2026-12-17T09:20:00Z, catalog key |m4. York stays featured.
- Deploy: assets upload session (7 changed files) + PUT tampo-live (assets + DO classes) and PUT jr (API handler, OLD service) with the same wrangler --dry-run bundle; non-secret bindings resent from current settings + keep_bindings secret_text/secret_key; crons unchanged.

## TA-28 (Dec 17, ?v=1217o, web-only, no APK): Tier 1 channels + Report video + More from this creator + Volume-Up + donate link
- Tier 1: 9 owner-approved channels (@RichardLorenzoJr-RROC, @RROC-International, @RLJPreaches, @RLJEvangelism, @LetsChopItUpRichPodcast, @RichardLorenzoJrEspañol, @RichardLorenzoJrMusic, @thesupernaturallifedanieladams, @apostlekathrynkrick UC47753MdlT_J-5Gw8ARqa8Q). live-worker/src/tier1-seed.js (TIER1.ver t1-1217o-67): WatchHub.seed() adds all 67 verified Shorts once (src "tier1", handle/authorUrl/verse set, no perCreatorDay cap) and merges the channels into cfg:trusted. tools/clips/church_channels.json has them as tier 1. Client T1_AUTH matches them. ingest/commit now stores d.handle.
- Kathryn Krick: 8 teaching Shorts only (healing/deliverance/"set free"/medical-proof clips not ingested), each oEmbed 200, thumb 200, embeddable, WEB verse.
- Series: "Blessings on the Battlefield" (clip-ajhu9frjib4, RROC International, 11 parts, featured, lead Part 8) appended to both seeds, clipsAt 2026-12-17T10:30:00Z, catalog key |m5. York stays featured.
- Blocklist: SLOP_CH + "Echoes of His Word" (YouTube AI label).
- Reels right rail ⋯ (More): sheet with "More from <creator>" + "Report video" (7 reasons + optional note -> POST /watch/api/report {did,id,reason,note}; hidden locally; window.JRM_RP_DRY skips the POST for tests). Creator name in the caption is a button -> "More from this creator" frosted grid sheet (D.reels + D.clips + feed, same author); tapping a card opens them in the unified player (openList).
- Android Volume-Up: MainActivity calls JRAudio.volumeUp(); jr-main.js defines window.JRAudio.volumeUp and window.Watch.volumeUp (unmute + play the active player).
- Add a Channel: optional checkbox "I own or represent this channel and give JesusReels permission to share clips on social media with credit." + optional credit handle/email (120). church-submit stores socialMediaPermission, socialMediaPermissionAt (ISO), permissionContact; duplicate merge only upgrades false -> true.
- Donations: series.donate (https only) on clip-yodytnlag4a (passionforprison.org, Passion For Prison Inc, EIN 57-1184543). Series detail API passes it through (cache key &b=1217o). Client: Series lane row (sr-donate-btn + caption, body.series-donate, lane 126px) and a caption pill .cap-donate (CSS-only jrDonatePulse 20s, off with prefers-reduced-motion). External link only, no in-app perks or billing.
- Deploy: assets upload session + PUT tampo-live (assets + DO) and PUT jr (OLD service) with the same wrangler --dry-run bundle; bindings resent + keep_bindings secret_text/secret_key; crons unchanged (tampo-live only).

## Build 15 (1.0.15, ?v=1217s) Dec 17
- Android 12+ auto-enter Picture-in-Picture (setAutoEnterEnabled(playing), seamless resize, 9:16/16:9) updated from JRNative.setPlayback and onResume: swipe Home / switch apps shrinks the playing video into a floating window like Prime Video. New JRNative.enterPip(): in-app PiP button in the APK pops straight out into the OS PiP window (browsers keep the in-app mini player). onUserLeaveHint/leaveApp fallback kept for Android 8-11; onStop still pauses when PiP is closed or screen locked.
- Web: pipState counts a loaded, unpaused video (Reels + Series clips); play/pause button reports to native immediately.
- APK 1.0.15 SHA-256 3afccbc58a53cda230818005a8e77b1d3d224e52faffd581e48de516fbf7cd6a (11,224,793 bytes), same signing cert as 1.0.14.
