#!/usr/bin/env python3
"""Automatic weekly church sermon clipper for JesusReels.

Watches church/ministry YouTube channels through their FREE RSS feeds
(https://www.youtube.com/feeds/videos.xml?channel_id=...; zero YouTube Data API quota), finds new long-form
uploads, and turns each one into a clip-series with pipeline/clip_series.py (one Gemini call per sermon,
captions only, nothing is downloaded).

  python3 pipeline/auto_clip_churches.py --dry-run            # list candidates, clip nothing
  python3 pipeline/auto_clip_churches.py                      # clip up to --max-per-run new sermons
  python3 pipeline/auto_clip_churches.py --publish            # ...and merge the series into clip-records.json
  python3 pipeline/auto_clip_churches.py --channel York       # only channels whose name/handle contains "York"

Scale notes
- RSS: 1 small request per channel, paced by --sleep (default 2.5 s). 1,000 channels ~= 45 min/week of polite fetching.
- Each candidate gets one yt-dlp metadata check (duration + playable_in_embed) and one oEmbed check, paced the same way.
  Videos found too short / not embeddable / Shorts are remembered in state so they are never re-checked.
- Clipping is capped by --max-per-run (default 5); the rest wait for the next run (cron it hourly or daily).
- State: state/clipped_videos.json {videoId: {status, channel, title, at, seriesId, parts, reason}}.

Publish target: clip-records.json (drop-in Series records). Pushing to the live JesusReels app is a separate
deploy step in the app repo (see STEP4-INTEGRATION.md) and is intentionally not done from here.
"""
import argparse, datetime as dt, json, os, re, subprocess, sys, time, urllib.request, urllib.error
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, "church_channels.json")
STATE = os.path.join(ROOT, "state", "clipped_videos.json")
RECORDS = os.path.join(ROOT, "clip-records.json")
CLIPPER = os.path.join(ROOT, "pipeline", "clip_series.py")
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "media": "http://search.yahoo.com/mrss/"}
UA = {"User-Agent": "Mozilla/5.0 (JesusReels clip watcher; +https://jesusreels)", "Accept-Language": "en-US,en;q=0.8"}
SKIP_TITLE_RE = re.compile(r"\b(#shorts?|trailer|teaser|promo|announcement|livestream starts|countdown|pre-?service|worship (?:set|only)|music video|lyric video)\b", re.I)

def log(*a): print(*a, flush=True)

def http_get(url, timeout=25, tries=3):
    delay = 5
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and k + 1 < tries:
                time.sleep(delay); delay *= 3; continue       # polite backoff, never hammer YouTube
            return e.code, b""
        except Exception:
            if k + 1 < tries: time.sleep(delay); delay *= 3; continue
            return 0, b""
    return 0, b""

def load_json(path, default):
    try: return json.load(open(path, encoding="utf-8"))
    except Exception: return default

def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    json.dump(data, open(tmp, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    os.replace(tmp, path)

def fetch_rss(channel_id):
    st, body = http_get("https://www.youtube.com/feeds/videos.xml?channel_id=" + channel_id)
    if st != 200 or not body: return None, "rss_http_%s" % st
    try: root = ET.fromstring(body)
    except ET.ParseError: return None, "rss_parse"
    out = []
    for e in root.findall("a:entry", NS):
        vid = (e.findtext("yt:videoId", "", NS) or "").strip()
        link = e.find("a:link", NS)
        href = link.get("href", "") if link is not None else ""
        views = e.find("media:group/media:community/media:statistics", NS)
        out.append({"videoId": vid, "title": (e.findtext("a:title", "", NS) or "").strip(), "published": e.findtext("a:published", "", NS),
                    "isShort": "/shorts/" in href, "views": int(views.get("views", 0)) if views is not None else None})
    return out, "ok"

def check_video(vid):
    """Duration + embeddability with one yt-dlp metadata call (no download) and one oEmbed call."""
    p = subprocess.run(["yt-dlp", "--no-update", "--skip-download", "--no-warnings", "--print",
                        "%(duration)s|%(playable_in_embed)s|%(live_status)s|%(availability)s", "--", vid],
                       capture_output=True, text=True, timeout=120)
    line = (p.stdout or "").strip().splitlines()[-1:] or [""]
    parts = line[0].split("|")
    if p.returncode != 0 or len(parts) < 4: return {"ok": False, "reason": "metadata_unavailable"}
    try: dur = int(float(parts[0]))
    except Exception: dur = 0
    oe, _ = http_get("https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=" + vid, tries=1)
    return {"ok": True, "duration": dur, "embeddable": parts[1] == "True" and oe == 200, "live": parts[2], "availability": parts[3], "oembed": oe}

def parse_ts(s):
    try: return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception: return None

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="list candidates (with duration/embed checks), clip nothing, write no state")
    ap.add_argument("--publish", action="store_true", help="merge finished series into clip-records.json")
    ap.add_argument("--max-per-run", type=int, default=None)
    ap.add_argument("--days", type=int, default=None, help="lookback window (default from config, 14)")
    ap.add_argument("--sleep", type=float, default=None, help="seconds between YouTube requests")
    ap.add_argument("--channel", default="", help="substring filter on channel name/handle")
    ap.add_argument("--no-checks", action="store_true", help="dry-run: skip the per-video yt-dlp/oEmbed check")
    ap.add_argument("--out", default=os.path.join(ROOT, "out-auto"))
    a = ap.parse_args()

    cfg = load_json(CFG, {}); d = cfg.get("defaults", {})
    days = a.days or d.get("lookbackDays", 14)
    max_run = a.max_per_run if a.max_per_run is not None else d.get("maxPerRun", 5)
    pause = a.sleep if a.sleep is not None else d.get("sleepSeconds", 2.5)
    state = load_json(STATE, {"v": 1, "videos": {}})
    seen = state.setdefault("videos", {})
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)
    chans = [c for c in cfg.get("channels", []) if c.get("enabled", True)
             and (not a.channel or a.channel.lower() in (c["name"] + " " + c.get("handle", "")).lower())]
    log("[auto-clip] %d channels, lookback %dd, max %d/run, sleep %.1fs%s" % (len(chans), days, max_run, pause, " (DRY RUN)" if a.dry_run else ""))

    cands, errors, stats = [], [], {"feeds": 0, "entries": 0, "recent": 0, "already": 0, "shorts": 0, "title_skip": 0}
    for c in chans:
        items, st = fetch_rss(c["channelId"])
        time.sleep(pause)
        if items is None:
            errors.append("%s: %s" % (c["name"], st)); log("  ! %-38s %s" % (c["name"][:38], st)); continue
        stats["feeds"] += 1; stats["entries"] += len(items)
        recent = [i for i in items if (parse_ts(i["published"]) or cutoff) > cutoff]
        stats["recent"] += len(recent)
        new = []
        for i in recent:
            if i["videoId"] in seen: stats["already"] += 1; continue
            if i["isShort"]: stats["shorts"] += 1; continue
            if SKIP_TITLE_RE.search(i["title"]): stats["title_skip"] += 1; continue
            i["channel"] = c["name"]; i["channelId"] = c["channelId"]; i["minMinutes"] = c.get("minMinutes", d.get("minMinutes", 15))
            i["featured"] = bool(c.get("featured")); new.append(i)
        log("  - %-38s rss=%2d recent=%2d new=%d" % (c["name"][:38], len(items), len(recent), len(new)))
        cands += new

    # featured churches first, then oldest first so nothing starves
    cands.sort(key=lambda i: (not i["featured"], i["published"]))
    log("[auto-clip] %d new candidate uploads in the last %d days" % (len(cands), days))
    ready, checked = [], 0
    for i in cands:
        if a.dry_run and a.no_checks:
            ready.append(i); continue
        if len(ready) >= max_run and not a.dry_run: break
        chk = check_video(i["videoId"]); checked += 1
        time.sleep(pause)
        i["check"] = chk
        reason = None
        if not chk["ok"]: reason = chk["reason"]
        elif chk["live"] in ("is_live", "is_upcoming"): reason = "live_or_upcoming"   # re-check next run
        elif chk["duration"] < i["minMinutes"] * 60: reason = "too_short_%dmin" % (chk["duration"] // 60)
        elif not chk["embeddable"]: reason = "not_embeddable"
        mark = "OK " if not reason else "skip"
        log("    %s %s  %-60s %3s min  %s" % (mark, i["videoId"], (i["channel"] + ": " + i["title"])[:60], chk.get("duration", 0) // 60 if chk["ok"] else "?", reason or ""))
        if reason:
            if not a.dry_run and reason not in ("live_or_upcoming", "metadata_unavailable"):
                seen[i["videoId"]] = {"status": "skipped", "reason": reason, "channel": i["channel"], "title": i["title"], "at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
            continue
        ready.append(i)

    if a.dry_run:
        log("[auto-clip] DRY RUN: %d would be clipped now (max %d/run): %s" % (min(len(ready), max_run), max_run,
            ", ".join("%s (%s)" % (r["videoId"], r["channel"]) for r in ready[:max_run]) or "none"))
        log("[auto-clip] stats %s, checked=%d, errors=%d %s" % (json.dumps(stats), checked, len(errors), errors))
        return 1 if errors else 0

    done = []
    for i in ready[:max_run]:
        log("[clip] %s %s" % (i["videoId"], i["title"]))
        p = subprocess.run([sys.executable, CLIPPER, i["videoId"], "--ai", "--row", d.get("row", "clips"), "--out", a.out],
                           capture_output=True, text=True, timeout=900)
        run = load_json(os.path.join(a.out, "run-%s.json" % i["videoId"]), {})
        s = run.get("series")
        if s and s.get("parts"):
            seen[i["videoId"]] = {"status": "clipped", "channel": i["channel"], "title": i["title"], "seriesId": s["seriesId"],
                                  "parts": len(s["parts"]), "bestClip": s.get("bestClip"), "at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
            done.append(s); log("   -> %d parts" % len(s["parts"]))
        else:
            err = run.get("error") or ("no_parts" if s else "clipper_failed_%d" % p.returncode)
            seen[i["videoId"]] = {"status": "failed", "reason": err, "channel": i["channel"], "title": i["title"], "at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
            log("   -> %s" % err)
        save_json(STATE, state)
        time.sleep(pause)
    save_json(STATE, state)

    if a.publish and done:
        recs = load_json(RECORDS, [])
        byid = {r["id"]: k for k, r in enumerate(recs)}
        for s in done:
            rec = s["seriesRecord"]
            if rec["id"] in byid: recs[byid[rec["id"]]] = rec
            else: recs.insert(0, rec)
        save_json(RECORDS, recs)
        log("[publish] %d series merged into %s (deploy the app to make them live)" % (len(done), os.path.relpath(RECORDS, ROOT)))
    log("[auto-clip] clipped %d, candidates left for next run %d" % (len(done), max(0, len(ready) - max_run)))
    return 0

if __name__ == "__main__":
    sys.exit(main())
