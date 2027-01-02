/* ===== ONE place for the app name and server URLs (rename the app here in a minute) ===== */
var APP = {
  NAME: "JesusTV.app",                                   /* brand name: change here + android capacitor.config.json appName */
  TAGLINE: ["Grow with Jesus, one small step a day", "Lumago kay Jesus, isang maliit na hakbang araw-araw"],
  PACKAGE: "com.vumda.jr",
  BASE: "https://jesusreels.com",   /* Cloudflare Worker (workers.dev) */
  SUPPORT: "support@vumda.com",
  VERSION: "1.0.20",
  HEALING_ROOM: false,   /* TA-22 (Dec 17): Healing Room hidden from the UI for now. Set true (and nothing else) to bring it back; backend HealingRoom DO untouched. */
  FEED_BUDDY_CARDS: false,
  JESUS_AI: false,   /* TA-27 (Dec 17, owner): "Jesus AI" removed. No AI chat (Talk to Buddy / /ai), no AI-written takeaways on videos, AI-generated videos purged. Set true to bring the chat back. */   /* Buddy quiz/verse/game cards between Reels videos: OFF (kept for a future Trivia Room). Set true to bring them back. */
  VERSION_CODE: 20,                                  /* Android versionCode of this build (scripts/ship-test.sh bumps it) */
  /* TEST BUILD ONLY: shows a "Preview JesusReels+" switch in the Shop so JesusReels+ features can be tried before the Play products exist.
     Set to false before the Play Store release. */
  PLUS_PREVIEW: false
};
(function(){
  try { var o = localStorage.getItem("jr_base_override"); if (o && /^https:\/\/(jesusreels\.com|www\.jesusreels\.com|jr\.vumda\.workers\.dev|tampo-live\.vumda\.workers\.dev)\/?$/.test(o)) APP.BASE = o.replace(/\/$/, "");   /* TA-50: allowlisted hosts only */ } catch (e) {}
  APP.WS = APP.BASE.replace(/^http/, "ws");
  APP.PRIVACY = APP.BASE + "/privacy";
  /* English only (owner, Dec 16 2026): no Tagalog UI, no saved-language or device-locale switch. */
  window.__JR_LANG = "en";
  document.documentElement.lang = "en";
  try { localStorage.removeItem("jr_lang"); } catch (e) {}
})();
/* TA-22: Healing Room hidden for now (APP.HEALING_ROOM=false). Old Healing Room links (?room=, ?tab=room, #room) fall back to Reels. */
(function(){ if(APP.HEALING_ROOM){ document.documentElement.classList.add("jr-room-on"); return; }
  try{ var q=new URLSearchParams(location.search), h=(location.hash||"").toLowerCase();
    if(q.has("room")||q.get("tab")==="room"||q.get("view")==="room"||h==="#room"||h.indexOf("#room")===0||h==="#/room"){ q.delete("room"); if(q.get("tab")==="room") q.delete("tab"); if(q.get("view")==="room") q.delete("view");
      var qs=q.toString(); history.replaceState(history.state, "", location.pathname+(qs?"?"+qs:"")); } }catch(e){} })();
/* Build 1224c: storage keys renamed tampo_* -> jr_*. Copies any saved tampo_* value to its jr_* key once (old key kept),
   and keeps both names in sync, so profiles, settings, reactions and circle data saved before the rename are never lost. */
(function () {
  try {
    var P = Storage.prototype, g = P.getItem, s = P.setItem, rm = P.removeItem;
    var toNew = function (k) { return "jr_" + k.slice(6); }, toOld = function (k) { return "tampo_" + k.slice(3); };
    var ls = window.localStorage;
    var ks = []; for (var i = 0; i < ls.length; i++) ks.push(ls.key(i));
    ks.forEach(function (k) { if (k && k.indexOf("tampo_") === 0 && g.call(ls, toNew(k)) === null) s.call(ls, toNew(k), g.call(ls, k)); });
    ls.getItem = function (k) {
      k = String(k); var v = g.call(this, k);
      if (v === null && k.indexOf("jr_") === 0) v = g.call(this, toOld(k));
      else if (v === null && k.indexOf("tampo_") === 0) v = g.call(this, toNew(k));
      return v;
    };
    ls.setItem = function (k, v) {
      k = String(k); s.call(this, k, v);
      try { if (k.indexOf("jr_") === 0) s.call(this, toOld(k), v); else if (k.indexOf("tampo_") === 0) s.call(this, toNew(k), v); } catch (e) {}
    };
    ls.removeItem = function (k) {
      k = String(k); rm.call(this, k);
      try { if (k.indexOf("jr_") === 0) rm.call(this, toOld(k)); else if (k.indexOf("tampo_") === 0) rm.call(this, toNew(k)); } catch (e) {}
    };
  } catch (e) {}
})();
