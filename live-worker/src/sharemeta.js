/* TA-89: metadata for shared /app/?v=<id> links whose video is not in the app catalog.
 * Title/channel & state: YouTube watch page (videoDetails + playabilityStatus), with Innertube /youtubei/v1/player fallback
 * when edge IPs hit a consent/empty watch page, plus YouTube oEmbed (which omits title/author for upcoming lives).
 * State:
 *   upcoming    scheduled live / premiere that has not started (LIVE_STREAM_OFFLINE or isUpcoming)
 *   live        streaming now
 *   ok          normal playable video
 *   unavailable removed / private / not embeddable
 *   unknown     could not tell (network, consent page) -> the app behaves as before
 * Never invents a title. Edge-cached briefly. */

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";

async function getText(url, ms) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", "Cookie": "SOCS=CAI; CONSENT=YES+cb" },
      signal: ac.signal
    });
    return { status: r.status, text: r.ok ? await r.text() : "" };
  } catch { return { status: 0, text: "" }; }
  finally { clearTimeout(tm); }
}

async function getPlayer(id, ms) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
      body: JSON.stringify({ videoId: id, context: { client: { clientName: "WEB", clientVersion: "2.20241201.00.00", hl: "en", gl: "US" } } }),
      signal: ac.signal
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
  finally { clearTimeout(tm); }
}

const unesc = (x) => { if (!x) return ""; try { return JSON.parse('"' + x + '"'); } catch { return x; } };

export function parseShareMeta(html, id) {
  const s = String(html || "");
  const out = { id, title: "", author: "", state: "unknown", startAt: null };
  if (s.length < 500) return out;
  const vd = s.match(/"videoDetails"\s*:\s*\{([\s\S]{0,6000}?)\}/);
  const block = vd ? vd[1] : "";
  const tm = block.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/) || s.match(/<meta name="title" content="([^"]*)"/);
  const am = block.match(/"author"\s*:\s*"((?:[^"\\]|\\.)*)"/) || s.match(/"ownerChannelName"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  out.title = unesc(tm ? tm[1] : "").slice(0, 160);
  out.author = unesc(am ? am[1] : "").slice(0, 80);
  const status = (s.match(/"playabilityStatus"\s*:\s*\{\s*"status"\s*:\s*"([^"]+)"/) || [])[1] || "";
  const upcoming = /"isUpcoming"\s*:\s*true/.test(s);
  const liveNow = /"isLiveNow"\s*:\s*true/.test(s) || /"isLive"\s*:\s*true/.test(s);
  const embedBlocked = /"playableInEmbed"\s*:\s*false/.test(s);
  const st = s.match(/"scheduledStartTime"\s*:\s*"(\d{9,11})"/);
  if (st) out.startAt = new Date(parseInt(st[1], 10) * 1000).toISOString();
  else { const iso = s.match(/"liveBroadcastDetails"\s*:\s*\{[^}]*"startTimestamp"\s*:\s*"([^"]+)"/); if (iso && !isNaN(Date.parse(iso[1]))) out.startAt = new Date(iso[1]).toISOString(); }
  if (status === "LIVE_STREAM_OFFLINE" || (upcoming && !liveNow)) out.state = "upcoming";
  else if (liveNow) out.state = "live";
  else if (status === "OK") out.state = embedBlocked ? "unavailable" : "ok";
  else if (status === "ERROR" || status === "UNPLAYABLE" || status === "LOGIN_REQUIRED") out.state = embedBlocked || status !== "LOGIN_REQUIRED" ? "unavailable" : "unknown";
  if (out.state !== "upcoming") out.startAt = null;
  return out;
}

export async function shareMeta(id) {
  const [w, o] = await Promise.all([
    getText("https://www.youtube.com/watch?v=" + encodeURIComponent(id) + "&hl=en", 5000),
    getText("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id), 3000)
  ]);
  const m = parseShareMeta(w.text, id);
  if (m.state === "unknown" || !m.title) {
    const pj = await getPlayer(id, 3500);
    if (pj) {
      const ps = pj.playabilityStatus || {};
      const vd = pj.videoDetails || {};
      const lbd = (pj.microformat && pj.microformat.playerMicroformatRenderer && pj.microformat.playerMicroformatRenderer.liveBroadcastDetails) || {};
      if (!m.title && vd.title) m.title = String(vd.title).slice(0, 160);
      if (!m.author && vd.author) m.author = String(vd.author).slice(0, 80);
      const sched = ps.liveStreamability && ps.liveStreamability.liveStreamabilityRenderer && ps.liveStreamability.liveStreamabilityRenderer.offlineSlate && ps.liveStreamability.liveStreamabilityRenderer.offlineSlate.liveStreamOfflineSlateRenderer && ps.liveStreamability.liveStreamabilityRenderer.offlineSlate.liveStreamOfflineSlateRenderer.scheduledStartTime;
      if (ps.status === "LIVE_STREAM_OFFLINE" || (vd.isUpcoming && !lbd.isLiveNow)) {
        m.state = "upcoming";
        if (sched && /^\d{9,11}$/.test(String(sched))) m.startAt = new Date(parseInt(String(sched), 10) * 1000).toISOString();
        else if (lbd.startTimestamp && !isNaN(Date.parse(lbd.startTimestamp))) m.startAt = new Date(lbd.startTimestamp).toISOString();
      } else if (lbd.isLiveNow || vd.isLive) {
        m.state = "live";
        m.startAt = null;
      } else if (ps.playableInEmbed === false || ps.status === "ERROR") {
        m.state = "unavailable";
        m.startAt = null;
      } else if (ps.status === "OK") {
        m.state = "ok";
        m.startAt = null;
      }
    }
  }
  if (o.status === 200 && o.text) {
    try {
      const oj = JSON.parse(o.text);
      if (!m.title && oj.title) m.title = String(oj.title).slice(0, 160);
      if (!m.author && oj.author_name) m.author = String(oj.author_name).slice(0, 80);
      if (m.state === "unknown" && oj.title) m.state = "ok";
    } catch {}
  } else if ((o.status === 404 || o.status === 401 || o.status === 400) && m.state === "unknown") {
    m.state = "unavailable";
  }
  m.ok = true;
  return m;
}
