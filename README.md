# Tampo (working name; brand in `app/config.js` → `APP.NAME`)
Jesus-centered, Bible-based app for everyone 13+, with families welcome. It is free with no ads. The core features are **Buddy Watch** ("Watch with a purpose."), lessons, an in-app Bible, Family Circle and the Healing Room.

## Live
- Worker: https://tampo-live.vumda.workers.dev (Cloudflare account vumda, workers.dev only, no custom domains or DNS)
- Pages served by the Worker: `/`, `/privacy`, `/rules`, `/admin` (Bearer token in `keys/ADMIN-TOKEN.txt`), `/c/<CODE>` (circle invites)
- APIs: `/room/main/ws`, `/circle/<CODE>/ws`, `/circle/api/*`, `/watch/api/feed|mine|submit|report|social|react|takeaway|treport`, `/admin/api/*`, `/ai` (503 until `XAI_API_KEY` exists)

## Layout
- `app/`: the web app (Capacitor webDir source). The scripts load in this order: config, data, mascot, app, bible, learn, watch, circle, shop, room, onboard, boot.
  - `lessons.json` (52 lessons) is built from `content/*.py` by `content/build.py`.
  - `cartoons.json` holds the starter feed: the owner's picks (`userVideos`, pinned on top) plus official channel seeds, each with a verse and a question (`review:true`).
  - `bible/en|tl/<BOOK>.json` holds WEB and Ang Dating Biblia 1905, both public domain. They are lazy-loaded per book.
- `live-worker/`: the Cloudflare Worker with the Durable Objects HealingRoom, FamilyCircle and WatchHub (SQLite, free plan).
  - `node scripts/gen-core.mjs` regenerates `src/core.js`, `lessons.js`, `cartoons.js` and the pages.
  - `node scripts/import-user-videos.mjs` adds new links from `../user-videos.txt`.
  - `node scripts/verify-cartoons.mjs` re-verifies every seed (oEmbed or the FB plugin).
  - Tests: `node test/protocol.test.mjs` and `node test/circle-watch.test.mjs` run against `wrangler dev`. `node test/live-smoke.mjs` runs against the live Worker.
- `android-app/`: the Capacitor 8 project.
  - It includes `@capgo/native-purchases`, `@capacitor/browser` and `@capgo/capacitor-share-target`, plus a SEND text/plain intent filter.
  - To build: `rm -rf www && cp -r ../app www && rm -rf www/content && npx cap sync android && cd android && ./gradlew bundleRelease assembleRelease`.
- `release/`: `tampo-1.0.0.aab` and `tampo-1.0.0.apk` (signed with the upload key).
- `store/`: the store kit (listings, screenshots, graphics, privacy, products, data safety, steps).
- `keys/`: the keystore and admin token. **Never share or zip these.**

## Cost (stays on free plans)
- Cloudflare **Workers Free** plan: 100k requests/day, with SQLite-backed Durable Objects included on Free. No paid features are enabled.
- **AI is one call per approved video**, never per viewer. On approval, WatchHub asks Grok once for Buddy's reaction (EN+TL), caches it by video id, and shows it to everyone.
  - A daily cap `AI_DAILY_MAX` (default 50) applies.
  - With no `XAI_API_KEY`, nothing is called: Buddy uses the curator's verse and question, or the theme verse.
  - Clients never call AI directly for videos.
- Videos are official embeds (YouTube nocookie, TikTok player, Facebook video plugin), so hosting and bandwidth cost nothing.
- The Bible text ships inside the app, so it costs no server bandwidth.
