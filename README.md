# JesusReels

**100% Free, Ad-Free Christian Video, Worship Music, Live Church & Family App**

Live Web App: **[https://jesusreels.com/app/](https://jesusreels.com/app/)**  
Health Check: `https://jesusreels.com/health`

## What Is JesusReels?
JesusReels is a Christ-centered, family-safe streaming app built for **Adults, Teens, and Kids** — completely free with zero ads and zero paywalls.

- **Reels:** Uplifting Christian Shorts, sliced sermon highlights, testimonies, and worship chorus clips — strictly filtered to exclude drama, attack, or heresy-hunter content.
- **Series:** Multi-part Christian sermons, Bible studies, testimonies, animated Bible stories, and cinematic faith series with seamless episode playback.
- **Music:** 100% real, official Christian artists and labels across Worship, Christian Rock/Metal, Hip-Hop, Pop, Dance/EDM, Workout, and Kids playlists.
- **Live & Sunday Services:** Strictly allowlisted, verified churches streaming live plus their latest Sunday service replays.
- **Kids Mode & Teen Mode:** Dedicated, isolated Kids feed (Christian animated Bible stories & wholesome learning) and curated Teen catalog, with one-tap Screen Lock and optional Parent PIN.
- **Search & In-App Bible:** Live Christian search paired with topic Scripture cards and a built-in World English Bible chapter reader.

## Architecture
- **Frontend (`app/`):** Fast, single-shell vanilla HTML/CSS/JS web app (also bundled via Capacitor for the Android app). Works across Android, iPhone (iOS Safari), and Desktop browsers with one universal link (`https://jesusreels.com/app/`).
- **Backend (`live-worker/`):** Cloudflare Workers + Durable Objects (`WatchHub`, `HealingRoom`, `FamilyCircle`) + free 6-hour scheduled crons for fresh channel rotation, live church discovery, and Sunday service replays.
- **Android (`android-app/`):** Capacitor Android wrapper (APK updates only needed when native Android code changes; web updates ship instantly).

## Local Checks
```bash
node --check app/jr-main.js
node --check live-worker/src/index.js
```
