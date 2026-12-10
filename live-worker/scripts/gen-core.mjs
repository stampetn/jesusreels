// Generates src/core.js from ../app/data.js (single source of truth for Bible data + Buddy reply logic),
// src/lessons.js from ../app/lessons.json, and src/pages/privacy.js from ../store/privacy.html.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const data = readFileSync(join(root, "app", "data.js"), "utf8");
const names = [...data.matchAll(/^(?:var|function)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
const uniq = [...new Set(names)];
writeFileSync(join(here, "..", "src", "core.js"), "// AUTO-GENERATED from app/data.js - do not edit by hand.\n/* eslint-disable */\n" + data + "\nexport { " + uniq.join(", ") + " };\n");
console.log("core.js written:", uniq.length, "exports");
const lj = join(root, "app", "lessons.json");
if (existsSync(lj)) { const L = JSON.parse(readFileSync(lj, "utf8")); writeFileSync(join(here, "..", "src", "lessons.js"), "// AUTO-GENERATED from app/lessons.json\nexport const LESSONS = " + JSON.stringify(L) + ";\n"); console.log("lessons.js written"); }
const toons = JSON.parse(readFileSync(join(root, "app", "cartoons.json"), "utf8"));
writeFileSync(join(here, "..", "src", "cartoons.js"), "// AUTO-GENERATED from app/cartoons.json (oEmbed-verified official channels)\nexport const CARTOON_OFFICIAL = " + JSON.stringify(toons.official) + ";\nexport const CARTOONS = " + JSON.stringify((toons.userVideos || []).concat(toons.videos)) + ";\n");
console.log("cartoons.js written:", toons.videos.length);
const priv = readFileSync(join(root, "store", "privacy.html"), "utf8");
writeFileSync(join(here, "..", "src", "pages", "privacy.js"), "// AUTO-GENERATED from store/privacy.html\nexport const PRIVACY_HTML = " + JSON.stringify(priv) + ";\n");
console.log("privacy.js written");
const adm = readFileSync(join(here, "..", "src", "pages", "admin.html"), "utf8");
writeFileSync(join(here, "..", "src", "pages", "admin.js"), "// AUTO-GENERATED from src/pages/admin.html\nexport const ADMIN_HTML = " + JSON.stringify(adm) + ";\n");
console.log("admin.js written");
