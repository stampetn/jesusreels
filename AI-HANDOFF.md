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
