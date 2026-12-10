# In-app products (create in Play Console > Monetize > Products)
Product IDs must match exactly; the app reads prices from Google Play (the fallback prices below show only on web/dev).

| Product ID | Type | Suggested price (PHP) | What it gives |
|---|---|---|---|
| skin_christmas | One-time (non-consumable) | ₱49 | Christmas Buddy skin |
| skin_fire | One-time | ₱49 | Holy Spirit fire Buddy skin |
| skin_ice | One-time | ₱49 | Peace ice Buddy skin |
| skin_golden | One-time | ₱79 | Golden Buddy skin |
| stickers_hope | One-time | ₱39 | Hope sticker pack (Healing Room) |
| stickers_love | One-time | ₱39 | Love sticker pack |
| namecolor_pack1 | One-time | ₱49 | Name colors in the Healing Room |
| tip_25 / tip_50 / tip_100 | One-time, **consumable** | ₱25 / ₱50 / ₱100 | Thank-you tip: candle in the room, 💝 badge for a day |
| tampo_plus_monthly | Subscription, **base plan id `monthly`** | ₱99/month | Supporter badge, Advent Buddy skin, AI Buddy replies (when enabled), new paths |

Free and never paywalled: all lessons, verses, the Bible reader, Buddy Watch, comfort, Family Circle and Safe Mode. Level skins (Dove L3, Shepherd L5, Sunrise L8, Crown L12) are earned, and the Simbang Gabi skin is free Dec 16–24.
Purchase verification: optional. Add the `PLAY_SA_JSON` secret (service account with Play Developer API access) to verify tokens server-side; until then cosmetics are trusted on-device only (cosmetic, low risk).
