/* trending.js - Build 9: "Trending searches" chips. Blends anonymous search-log terms, popular themes and seasonal Christian terms.
 * Every term passes the faith gate: partisan / unsafe terms are dropped; mapped intents become their faith label's search word. */
const DEFAULTS = ["Jesus", "prayer", "worship", "Christmas", "animated Bible", "Bible stories", "healing", "deliverance", "salvation"];
const TL = { "Jesus": "Jesus", "prayer": "panalangin", "worship": "pagsamba", "Christmas": "Pasko", "healing": "pagpapagaling", "deliverance": "pagpapalaya", "salvation": "kaligtasan", "Bible stories": "mga kuwento sa Bibliya", "Advent": "Adbiyento", "Easter": "Pasko ng Pagkabuhay", "Lent": "Kuwaresma", "Holy Week": "Mahal na Araw", "faith": "pananampalataya", "hope": "pag-asa", "peace": "kapayapaan", "love": "pag-ibig", "forgiveness": "kapatawaran", "kindness": "kabaitan", "courage": "lakas ng loob", "trust": "tiwala", "comfort": "kaaliwan", "joy": "kagalakan" };
const UNSAFE = /\b(trump|biden|harris|obama|election|politic\w*|democrat\w*|republican\w*|porn\w*|sex\w*|nude\w*|kill\w*|suicide|terror\w*|drugs?)\b|https?:|www\./i;
const FAITH_OK = /^[a-z0-9 ':-]{2,40}$/i;
export function seasonal(d) {
  const m = d.getUTCMonth() + 1, day = d.getUTCDate();
  if (m === 12 || (m === 11 && day >= 20)) return ["Christmas", "Advent"];
  if (m === 3 || m === 4) return ["Easter", "Holy Week", "Lent"];
  if (m === 1 && day <= 6) return ["Christmas"];
  return [];
}
export function buildTrending(data, manilaNow) {
  const out = [], seen = new Set();
  const add = (term, source) => {
    term = String(term || "").trim();
    if (/\b(trump|biden|harris|obama|president|election|politic\w*)\b/i.test(term)) term = "prayer";   /* partisan terms map to their faith intent: praying for leaders */
    if (!term || !FAITH_OK.test(term) || UNSAFE.test(term)) return;
    const k = term.toLowerCase();
    if (seen.has(k) || out.length >= 8) return;
    seen.add(k);
    out.push({ term, tl: TL[term] || TL[k] || term, source });
  };
  seasonal(manilaNow).forEach((t) => add(t, "seasonal"));
  (data.terms || []).forEach((x) => add(x.term, "searches"));
  (data.themes || []).forEach((x) => add(x.theme, "popular"));
  ["animated Bible", "Bible stories"].forEach((t) => add(t, "featured"));
  DEFAULTS.forEach((t) => add(t, "default"));
  return { ok: true, updated: new Date().toISOString(), chips: out.slice(0, 8) };
}
