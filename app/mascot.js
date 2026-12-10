/* ===== Buddy mascot + skins ===== */
var MASCOT_PATHS = '<path d="M398 100 C398 148 393 180 388 214" stroke="url(#tgE1)"/><path d="M617 76 C603 112 580 138 577 188" stroke="url(#tgE2)"/><path d="M222 394 C246 424 288 462 332 458 C392 455 448 420 520 405 C566 396 604 398 644 382 C676 370 698 352 710 327" stroke="url(#tgS)"/>';
var MASCOT = '<svg viewBox="188 44 548 446" role="img" aria-label="Buddy"><g fill="none" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">' + MASCOT_PATHS + '</g></svg>';
/* Skins: background tint + a small accessory. Level skins are free rewards; skin_* are optional Buddy Shop items. */
var SKINS = {
  "default":     { bg: "#ffffff", acc: "",    lab: ["Classic", "Klasiko"] },
  lvl_dove:      { bg: "#eef6ff", acc: "🕊️", lab: ["Dove", "Kalapati"], level: 3 },
  lvl_shepherd:  { bg: "#f3ffe9", acc: "🐑", lab: ["Shepherd", "Pastol"], level: 5 },
  lvl_sunrise:   { bg: "#fff2df", acc: "🌅", lab: ["Sunrise", "Bukang-liwayway"], level: 8 },
  lvl_crown:     { bg: "#fff8d6", acc: "👑", lab: ["Crown of Life", "Korona ng Buhay"], level: 12 },
  simbang:       { bg: "#fff1e0", acc: "⭐", lab: ["Simbang Gabi star", "Bituin ng Simbang Gabi"] },
  advent:        { bg: "#f1e8ff", acc: "🕯️", lab: ["Advent candle", "Kandila ng Adbiyento"] },
  skin_christmas:{ bg: "#ffe9e9", acc: "🎄", lab: ["Christmas", "Pasko"] },
  skin_fire:     { bg: "#fff0e2", acc: "🔥", lab: ["Holy Spirit fire", "Apoy ng Espiritu"] },
  skin_ice:      { bg: "#e6f9ff", acc: "❄️", lab: ["Peace ice", "Yelo ng kapayapaan"] },
  skin_golden:   { bg: "#fff6cc", acc: "✨", lab: ["Golden", "Ginto"] }
};
function skinSvg(id) {
  var s = SKINS[id] || SKINS["default"];
  return '<svg viewBox="0 0 100 100" role="img" aria-label="Buddy"><circle cx="50" cy="50" r="50" fill="' + s.bg + '"/><svg x="8" y="12" width="84" height="70" viewBox="188 44 548 446"><g fill="none" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">' + MASCOT_PATHS + '</g></svg>' + (s.acc ? '<text x="78" y="30" font-size="26" text-anchor="middle">' + s.acc + '</text>' : '') + '</svg>';
}
function currentSkin() { try { var c = JSON.parse(localStorage.getItem("tampo_cos") || "{}"); return c.skin || "default"; } catch (e) { return "default"; } }
function mascotInto(n) { n.innerHTML = skinSvg(currentSkin()); }
