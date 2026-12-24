# Play Store steps (only you can do these)
1. **Back up the upload keystore** `keys/tampo-upload.jks` and `keys/KEYSTORE-INFO.txt` somewhere safe and offline (e.g. two places). If you lose it, you can't update the app. They are NOT in the kit zip.
2. **Create support@vumda.com** in Cloudflare Email Routing (forward to your inbox). It is a placeholder in the app, privacy page and listing. I did not set up email routing or DNS.
3. **Play Console** (one-time US$25 developer account): Create app > name "JesusReels: Christian Video & Bible" > App, Free.
4. **App content:** privacy policy URL https://jesusreels.com/privacy; Ads: No; Target audience 13+ (13–15, 16–17, 18+), **don't opt into Families**; Content rating questionnaire (user-generated content: yes, moderated; no violence); Data safety from DATA-SAFETY.md; News app: No.
5. **Store listing:** text from LISTING-EN.md and LISTING-FIL.md; graphics/feature-graphic-en.png (1024×500); icon 512×512 from android-app/assets/icon-only.png; phone screenshots from screenshots/en and screenshots/tl (1080×2160).
6. **Products:** create the IDs in IN-APP-PRODUCTS.md (subscription base plan id `monthly`).
7. **Testing:** Internal testing track > upload the latest JesusReels release build (the old `release/tampo-1.0.0.apk` is outdated) > add testers' Gmail > share the opt-in link. New personal accounts need a closed test with 12+ testers for 14 days before production.
8. **Play App Signing:** accept (Google holds the app signing key; your keystore is the upload key).
9. Optional later: `XAI_API_KEY` secret (Buddy AI reactions/replies, capped at AI_DAILY_MAX=50 calls/day) and `PLAY_SA_JSON` (purchase verification). Add them with `npx wrangler secret put` or in the Cloudflare dashboard > Workers > tampo-live > Settings > Variables.
10. Have a native speaker review the TL lesson text and tagline; re-check the owner-picked Facebook videos (one mentions a GoFundMe; we don't link it).
