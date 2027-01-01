/* TV analytics only. Country is supplied by the Worker from request.cf.country.
 * Never use these aggregates to choose language or change content. */
const FIELDS = ["tunes", "seconds", "mins", "flipIn", "flipOut", "leaves", "skips", "amens", "shares"];
const LIMITS = { tunes: 20, seconds: 3600, mins: 60, flipIn: 20, flipOut: 20, leaves: 20, skips: 20, amens: 50, shares: 20 };
const GROUPS = ["PH", "US", "Other"];

function empty() {
  const o = {};
  for (const k of FIELDS) o[k] = 0;
  return o;
}
function num(v, k) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const capped = Math.min(LIMITS[k], n);
  return k === "seconds" ? Math.round(capped * 1000) / 1000 : Math.floor(capped);
}
function group(country) {
  return country === "PH" || country === "US" ? country : "Other";
}
function countries() {
  return { PH: empty(), US: empty(), Other: empty() };
}
function normalize(r) {
  const o = empty();
  for (const k of FIELDS) o[k] = Number(r && r[k]) || 0;
  if (r && r.seconds == null) o.seconds = o.mins * 60;
  return o;
}
function add(to, from) {
  for (const k of FIELDS) to[k] += Number(from[k]) || 0;
}
function finish(c) {
  c.seconds = Math.round(c.seconds * 1000) / 1000;
  c.mins = +(c.seconds / 60).toFixed(2);
  return c;
}
function finishChannel(c) {
  finish(c);
  for (const g of GROUPS) finish(c.countries[g]);
  c.avgMinsPerTune = c.tunes > 0 ? +(c.mins / c.tunes).toFixed(2) : 0;
  c.skipRate = c.tunes > 0 ? +(c.skips / c.tunes).toFixed(2) : 0;
  return c;
}

export async function recordTvStats(st, b) {
  if (b && b.qa) return { ok: true, ignored: true };
  const events = Array.isArray(b && b.events) ? b.events : (b && b.ch ? [b] : []);
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const dayKey = "tvstat:day:" + day;
  const country = typeof (b && b.country) === "string" && /^[A-Z0-9]{2}$/.test(b.country) ? b.country : "XX";
  const g = group(country);

  const write = async (store) => {
    const dayMap = (await store.get(dayKey)) || {};
    let updated = 0;
    for (const ev of events.slice(0, 40)) {
      if (!ev || typeof ev !== "object") continue;
      const ch = String(ev.ch || "").trim().slice(0, 20);
      if (!ch || !/^[A-Za-z0-9_-]+$/.test(ch) || ch === "__proto__" || ch === "constructor" || ch === "prototype") continue;

      let cur = Object.prototype.hasOwnProperty.call(dayMap, ch) ? dayMap[ch] : null;
      if (!cur) {
        cur = { ch, name: String(ev.name || "").slice(0, 80), ...empty(), countries: countries(), byCountryCode: {} };
      } else {
        ensureCountries(cur);
      }
      if (ev.name && !cur.name) cur.name = String(ev.name).slice(0, 80);
      const delta = empty();
      for (const k of FIELDS) delta[k] = num(ev[k], k);
      if (ev.seconds == null) delta.seconds = delta.mins * 60;
      delta.mins = delta.seconds / 60;
      add(cur, delta);
      add(cur.countries[g], delta);
      if (!cur.byCountryCode || typeof cur.byCountryCode !== "object") cur.byCountryCode = {};
      const code = Object.prototype.hasOwnProperty.call(cur.byCountryCode, country) || Object.keys(cur.byCountryCode).length < 250 ? country : "XX";
      if (!Object.prototype.hasOwnProperty.call(cur.byCountryCode, code)) cur.byCountryCode[code] = empty();
      add(cur.byCountryCode[code], delta);
      dayMap[ch] = cur;
      updated++;
    }
    if (updated) await store.put(dayKey, dayMap);
    return { ok: true, updated };
  };
  return typeof st.transaction === "function" ? st.transaction(write) : write(st);
}

function ensureCountries(c) {
  const base = normalize(c);
  for (const k of FIELDS) c[k] = base[k];
  const cs = countries();
  for (const g of GROUPS) if (c.countries && c.countries[g]) add(cs[g], normalize(c.countries[g]));
  /* Older records have no country. Include their remainder in Other so the groups add up to the total. */
  for (const k of FIELDS) {
    const known = cs.PH[k] + cs.US[k] + cs.Other[k];
    if (base[k] - known > 0.000001) cs.Other[k] += base[k] - known;
  }
  c.countries = cs;
  return c;
}

function aggregate(maps, days, now) {
  const totals = {};
  const countryTotals = countries();
  for (let i = 0; i < days; i++) {
    const dayMap = maps[i];
    if (!dayMap) continue;
    for (const ch of Object.keys(dayMap)) {
      if (ch === "__proto__" || ch === "constructor" || ch === "prototype") continue;
      const r = ensureCountries({ ...dayMap[ch] });
      if (!totals[ch]) totals[ch] = { ch, name: dayMap[ch].name || ("CH " + ch), ...empty(), countries: countries(), byCountryCode: {} };
      const c = totals[ch];
      if (dayMap[ch].name && c.name.startsWith("CH ")) c.name = dayMap[ch].name;
      add(c, r);
      for (const g of GROUPS) {
        add(c.countries[g], r.countries[g]);
        add(countryTotals[g], r.countries[g]);
      }
      const codes = dayMap[ch].byCountryCode || {};
      for (const code of Object.keys(codes)) {
        if (!/^[A-Z0-9]{2}$/.test(code)) continue;
        if (!c.byCountryCode[code]) c.byCountryCode[code] = empty();
        add(c.byCountryCode[code], normalize(codes[code]));
      }
    }
  }
  const channels = Object.values(totals).map(c => {
    for (const code of Object.keys(c.byCountryCode)) finish(c.byCountryCode[code]);
    return finishChannel(c);
  });
  for (const g of GROUPS) finish(countryTotals[g]);
  return {
    days,
    from: new Date(now - (days - 1) * 86400000).toISOString().slice(0, 10),
    to: new Date(now).toISOString().slice(0, 10),
    timezone: "UTC",
    channels,
    countries: countryTotals
  };
}

export async function readTvStats(st, requested) {
  const days = Math.max(1, Math.min(90, parseInt(requested || "7", 10) || 7));
  const now = Date.now();
  const count = Math.max(days, 30);
  const keys = Array.from({ length: count }, (_, i) => "tvstat:day:" + new Date(now - i * 86400000).toISOString().slice(0, 10));
  let maps;
  if (typeof st.get === "function") {
    try {
      const many = await st.get(keys);
      if (many && typeof many.get === "function") maps = keys.map(k => many.get(k));
    } catch (e) { /* Fall back to individual reads below. */ }
  }
  if (!maps) maps = await Promise.all(keys.map(k => st.get(k)));
  const selected = aggregate(maps, days, now);
  const rankedByAvgMinsPerTune = [...selected.channels].sort((a, b) => b.avgMinsPerTune - a.avgMinsPerTune || b.mins - a.mins || b.tunes - a.tunes);
  return {
    ok: true,
    ...selected,
    rankedByAvgMinsPerTune,
    periods: {
      "7d": days === 7 ? selected : aggregate(maps, 7, now),
      "30d": days === 30 ? selected : aggregate(maps, 30, now)
    }
  };
}
