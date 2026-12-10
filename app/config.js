/* ===== ONE place for the app name and server URLs (rename the app here in a minute) ===== */
var APP = {
  NAME: "JesusReels",                                   /* brand name: change here + android capacitor.config.json appName */
  TAGLINE: ["Grow with Jesus, one small step a day", "Lumago kay Jesus, isang maliit na hakbang araw-araw"],
  PACKAGE: "com.vumda.tampo",
  BASE: "https://tampo-live.vumda.workers.dev",   /* Cloudflare Worker (workers.dev) */
  SUPPORT: "support@vumda.com",
  VERSION: "1.0.8",
  FEED_BUDDY_CARDS: false,   /* Buddy quiz/verse/game cards between Reels videos: OFF (kept for a future Trivia Room). Set true to bring them back. */
  VERSION_CODE: 8,                                  /* Android versionCode of this build (scripts/ship-test.sh bumps it) */
  /* TEST BUILD ONLY: shows a "Preview JesusReels+" switch in the Shop so JesusReels+ features can be tried before the Play products exist.
     Set to false before the Play Store release. */
  PLUS_PREVIEW: true
};
(function(){
  try { var o = localStorage.getItem("tampo_base_override"); if (o && /^https?:\/\/[\w.:-]+$/.test(o)) APP.BASE = o; } catch (e) {}
  APP.WS = APP.BASE.replace(/^http/, "ws");
  APP.PRIVACY = APP.BASE + "/privacy";
  /* Saved language, read before the first render (TL default). */
  try { var l = localStorage.getItem("tampo_lang"); window.__TAMPO_LANG = l === "en" ? "en" : "tl"; } catch (e) { window.__TAMPO_LANG = "tl"; }
  document.documentElement.lang = window.__TAMPO_LANG === "en" ? "en" : "fil";
})();
