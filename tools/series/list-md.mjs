import { SERIES_SEED } from "../../live-worker/src/series-seed.js";
import fs from "node:fs";
const rows = {}; let md = "# Seeded series (verified " + SERIES_SEED.builtAt.slice(0, 10) + ")\n\nEvery playlist below was read from its public YouTube page, its owner checked against the official channel, and every episode checked as embeddable (oEmbed 200). Kids-only series are kept for the future kids' app and are never shown in JesusReels.\n\n| Row | Title | Channel | Episodes | Order | Ages | Audience | Playlist |\n|---|---|---|---|---|---|---|---|\n";
for (const s of SERIES_SEED.series) { const k = s.row + (s.audience === "kids" ? " (kids)" : ""); rows[k] = (rows[k] || 0) + 1;
  md += "| " + s.row + " | " + s.title.replace(/\|/g, "/") + " | " + s.channel + " | " + s.episodes.length + " | " + s.orderBy + " | " + (s.ages === "all" ? "All ages" : "13+") + " | " + s.audience + (s.vertical ? " (vertical)" : "") + " | https://www.youtube.com/playlist?list=" + s.list + " |\n"; }
fs.writeFileSync(new URL("../../SERIES-LIST.md", import.meta.url), md);
console.log(rows);
for (const s of SERIES_SEED.series.filter((s) => s.row === "dramas")) console.log(s.title, "|", s.channel, "| https://www.youtube.com/channel/" + s.channelId, "|", s.episodes.length);
