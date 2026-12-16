// Builds live-worker/src/series-seed.js + app/series-seed.json from candidates.json.
// Verifies every playlist from public pages: owner matches the official channel, each episode is playable and embeddable
// (oEmbed 200, the same check the Worker's submit flow uses), titles pass the reject-keyword gate. No API key used.
import fs from "node:fs";
import { parsePlaylistHtml, orderEpisodes, thumb } from "../../live-worker/src/series-lib.js";
const UA = { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "Accept-Language": "en-US,en;q=0.9" };
const REJECT_RE = /\b(merch|shop now|pre[- ]?order|tickets?|tour dates?|link in bio|giveaway|discount|trump|biden|election|politic\w*|gossip|drama|dating|sexy|nsfw|prank|nephilim|satanic|illuminati|psychics?|witchcraft|occult|horror|scary|terrifying|creepy|exposed|casino|betting|drunk|trailer|teaser|behind the scenes|bloopers?|now streaming|official trailer|promo|coming soon|announcement|announcing)\b/i;
/* Faith dramas: drama, romance and dating themes are expected; still reject fear-bait, occult and promo titles */
const DRAMA_REJECT_RE = /\b(hell|ritual|cursed|sexy|nsfw|nephilim|satanic|illuminati|witchcraft|occult|horror|terrifying|creepy|trailer|teaser|promo|coming soon|behind the scenes|bloopers?|quotes|compilation|giveaway|merch)\b/i;
const cands = JSON.parse(fs.readFileSync(new URL("./candidates.json", import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 3) { for (let i = 0; i < tries; i++) { try { const r = await fetch(url, { headers: UA }); if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue; } return r; } catch { await sleep(1000); } } return { status: 0, text: async () => "" }; }
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }
const report = []; const series = [];
for (const c of cands) {
  const r = await get("https://www.youtube.com/playlist?list=" + c.list);
  const p = parsePlaylistHtml(await r.text());
  const rep = { id: c.id, list: c.list, status: r.status, owner: p.owner, found: p.items.length, ok: false, notes: [] };
  if (!p.items.length) { rep.notes.push("no items / playlist missing"); report.push(rep); console.log("SKIP", c.id, rep.notes); continue; }
  if (!new RegExp(c.owner, "i").test(p.owner)) rep.notes.push("owner mismatch: " + p.owner);
  const checked = await pool(p.items, 8, async (it) => {
    if (!it.playable) return Object.assign(it, { why: "unplayable" });
    if (c.include && !new RegExp(c.include, "i").test(it.t)) return Object.assign(it, { why: "not_in_series" });
    if (c.exclude && new RegExp(c.exclude, "i").test(it.t)) return Object.assign(it, { why: "not_in_series" });
    /* parts of a film can be short; only Shorts-tagged items are dropped from regular (non-vertical) series */
    if (!c.vertical && /#shorts?\b/i.test(it.t)) return Object.assign(it, { why: "short_clip" });
    if ((c.row === "dramas" ? DRAMA_REJECT_RE : REJECT_RE).test(it.t)) return Object.assign(it, { why: "reject_kw" });
    if (/^\[(Private|Deleted) video\]$/.test(it.t)) return Object.assign(it, { why: "private" });
    const o = await get("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + it.v));
    if (o.status !== 200) return Object.assign(it, { why: "oembed_" + o.status });
    const j = await o.json().catch(() => ({}));
    it.ch = j.author_name || "";
    return it;
  });
  const good = checked.filter((x) => !x.why);
  const dropped = checked.filter((x) => x.why);
  if (dropped.length) { rep.notes.push("dropped " + dropped.length + ": " + [...new Set(dropped.map((d) => d.why))].join(",")); rep.droppedTitles = dropped.filter((d) => d.why !== "not_in_series").map((d) => d.why + ": " + d.t.slice(0, 70)); }
  const foreign = good.filter((x) => x.ch && !new RegExp(c.owner, "i").test(x.ch));
  if (foreign.length) rep.uploaders = [...new Set(foreign.map((x) => x.ch))];
  if (foreign.length) rep.notes.push(foreign.length + " episodes from other channels: " + [...new Set(foreign.map((x) => x.ch))].slice(0, 3).join(","));
  const ord = orderEpisodes(good.map((x) => ({ v: x.v, t: x.t, d: x.d, pos: x.pos })), c.order || "auto");
  rep.kept = good.length; rep.orderBy = ord.by; rep.first = ord.episodes.slice(0, 3).map((e) => e.t); rep.last = ord.episodes.slice(-2).map((e) => e.t);
  rep.ok = good.length >= 3 && !rep.notes.some((n) => n.startsWith("owner mismatch"));
  report.push(rep);
  if (!rep.ok) { console.log("FAIL", c.id, rep.notes.join(" | ")); continue; }
  const eps = ord.episodes.map((e) => ({ v: e.v, t: e.t.slice(0, 120), d: e.d }));
  /* playlist curated by one channel but every episode uploaded by another (e.g. Free Faith Films -> Vision Video): credit the uploader */
  const authors = [...new Set(good.map((x) => x.ch).filter(Boolean))];
  const uploader = authors.length === 1 && authors[0] !== p.owner ? authors[0] : "";
  const upId = uploader ? (good.find((x) => x.chId) || {}).chId || "" : "";
  series.push({ id: c.id, list: c.list, title: c.title || p.title, channel: uploader || p.owner, channelId: uploader ? upId : p.ownerId, curator: uploader ? p.owner : undefined, row: c.row, ages: c.ages, audience: c.audience, lang: "en", vertical: !!c.vertical,
    desc: (p.desc || "").replace(/\s+/g, " ").trim().slice(0, 400), poster: thumb(eps[0].v), order: c.order || "auto", orderBy: ord.by, episodes: eps,
    source: "seed", gate: { pass: true, by: "curated+keywords+oembed", checkedAt: new Date().toISOString().slice(0, 10) } });
  console.log("OK", c.id, good.length + "/" + p.items.length, ord.by, "|", rep.first[0]?.slice(0, 60));
}
const now = Date.now();
series.forEach((s) => { s.addedAt = now; s.updatedAt = now; });
const seed = { v: 1, builtAt: new Date().toISOString(), series };
fs.writeFileSync(new URL("./verify-report.json", import.meta.url), JSON.stringify(report, null, 1));
fs.writeFileSync(new URL("../../app/series-seed.json", import.meta.url), JSON.stringify({ v: 1, builtAt: seed.builtAt, series: series.filter((s) => s.audience !== "kids") }));
fs.writeFileSync(new URL("../../live-worker/src/series-seed.js", import.meta.url), "/* Generated by tools/series/build-seed.mjs - verified official, embeddable playlists. Do not edit by hand. */\nexport const SERIES_SEED = " + JSON.stringify(seed) + ";\n");
console.log("series", series.length, "general", series.filter((s) => s.audience !== "kids").length, "kids", series.filter((s) => s.audience === "kids").length);
