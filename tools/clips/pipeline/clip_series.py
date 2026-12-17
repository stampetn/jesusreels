#!/usr/bin/env python3
"""JesusReels clip-series pipeline (v5: cold-open hooks, varied beats, open-loop endings, clean titles, plain playback).

v5 over v4:
  * cold-open hooks : start on the gripping sentence/question/testimony line; leading throat-clearing sentences
                      ("um, so, anyway, like I was saying...") are skipped at word level.
  * varied beats    : each part is a "hook" beat (35-55 s) or an "arc" beat (60-90 s) so a series has rhythm.
  * open-loop ends  : endings scored for a strong emotional/spiritual landing; weak tails (amen / let's pray /
                      next week / thank you) are penalised.
  * clean titles    : 4-7 words, sentence-honest, no ALL-CAPS, emoji, hashtags or clickbait words.
  * plain playback  : output is only sentence-aligned start/end on the official embed; no overlay/effect fields.


Turns ANY long Christian YouTube video (sermon, testimony, Bible movie, talk, homily, Bible study)
into an in-app short series: "Part 1, Part 2, ..." played through the official YouTube embed with
start/end (https://www.youtube.com/embed/<id>?start=S&end=E). Never downloads or re-uploads video:
only metadata and caption tracks (text) are fetched.

Steps
  1. verify  : yt-dlp metadata (exists, embeddable, duration, captions available) + oEmbed
  2. captions: yt-dlp --skip-download subtitle download (manual English preferred, else auto)
  3. segment : timed caption lines -> pause/punctuation units -> candidate moments 30-90 s,
               snapped to unit boundaries, scored with local heuristics
  4. pick    : optional ONE Gemini call per video (--ai) that chooses/refines among candidates,
               titles them and gates them against the JesusReels core test; heuristics otherwise
  5. gate    : local keyword gate (politics, fear-bait, occult, nephilim, "banned book", promos...)
  6. write   : clip-series JSON (+ Series-screen compatible "episodes")

Usage
  python3 pipeline/clip_series.py VIDEO_ID [VIDEO_ID ...] [--ai] [--max-parts 10] [--out out]
"""
import argparse, json, math, os, re, subprocess, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAPS = os.path.join(ROOT, "caps")
MIN_S, MAX_S = 35, 90          # v5: overall bounds; each part uses its beat range below
BEATS = {"hook": (35, 55), "arc": (60, 90)}   # v5: punchy hooks vs deeper story arcs
SCORE_MIN = 7                   # v4: AI hook_score AND impact_score must both be >= 7
LEAD_IN, TAIL_PAD, PAUSE_GAP = 0.25, 0.40, 0.35
YTDLP = ["yt-dlp", "--no-update", "--skip-download"]

# ---------------- gates (mirrors live-worker/src/ingest.js keyword gate, plus clip-series rules) ----------------
REJECT_RE = re.compile(r"\b(merch|shop now|pre[- ]?order|tickets?|tour dates?|link in bio|giveaway|discount|trump|biden|harris|election|politic\w*|democrat\w*|republican\w*|liberal\w*|conservative\w*|culture war|woke|gossip|sexy|nsfw|onlyfans|prank|nephilim|illuminati|psychics?|witchcraft|occult|horror|scary|terrifying|creepy|exposed|gambl\w*|casino|subscribe to (?:my|our) channel|patreon)\b", re.I)
ENOCH_BAD_RE = re.compile(r"\b(book of enoch|banned book|enoch (?:was )?(?:taken|shown) (?:to|through) heaven'?s? secrets|watchers|giants)\b", re.I)
FEAR_RE = re.compile(r"\b(hellfire|burn in hell|damned forever|end of the world is (?:here|coming)|mark of the beast|antichrist)\b", re.I)
PROMO_RE = re.compile(r"\b(subscribe|like and share|hit the bell|donate|donation|partner with|offer(?:ing)? envelope|1-?800|call (?:us|the number)|write to us|website|www\.|\.com|comments below|in the description)\b", re.I)
INTRO_RE = re.compile(r"\b(from our archives|billy graham classics|welcome to|thank you for (?:joining|watching)|announcer|theme music)\b", re.I)
FAITH_RE = re.compile(r"\b(jesus|christ|god|lord|bible|biblical|scripture|gospel|pray\w*|worship|faith|holy spirit|savior|saviour|cross|church|psalm\w*|yahweh|messiah|grace|heaven|praise\w*|hosanna|hallelujah|amen|bless\w*|forgiv\w*|sin|saved?|salvation|eternal life|repent\w*|believe)\b", re.I)
JESUS_RE = re.compile(r"\b(jesus|christ|savior|saviour|messiah|lord jesus|son of god|the cross|calvary|resurrection|risen)\b", re.I)
HOOK_RE = re.compile(r"^(imagine|have you ever|let me tell you|i want to tell you|there (?:was|is) a|one day|when i|i was|i remember|the bible says|jesus said|jesus says|scripture says|the lord said|paul (?:said|says|wrote)|do you know|did you know|why|what|how|who)\b", re.I)
CONT_START = re.compile(r"^(and|but|so|because|or|then|that|which|who|it|this|these|those|he|she|they|him|them|there|also|well|yeah|yes|no|okay|right|uh|um|now|for|of|to|in|with|as|if)\b", re.I)

ANNOUNCE_RE = re.compile(r"\b(give (?:here )?(?:today )?(?:and |or )?online|you can (?:always )?give|text to give|tith(?:e|ing) envelope|offering (?:time|baskets?|envelopes?|today)|we(?:'re| are) (?:going to|gonna) take (?:up )?(?:an|the|our) offering|announcements?|sign[- ]?up (?:sheet|today|online|in the lobby)|register (?:today|online|at)|in the lobby|connect card|next (?:sunday|week) we|this (?:wednesday|thursday|friday|saturday) (?:night|at)|potluck|parking lot|nursery|kids'? (?:church|ministry) (?:check|is)|turn to (?:your|the person)|say (?:hi|hello) to (?:your|the person)|go ahead and (?:be seated|grab a seat|sit down)|you may be seated|good morning,? (?:everybody|everyone|church)|welcome (?:everybody|everyone|to york)|mute your phone|livestream(?:ing)? family|like and subscribe)\b", re.I)

def announce_hit(text):
    m = ANNOUNCE_RE.search(text or "")
    return m.group(0) if m else None

def gate_text(text):
    if REJECT_RE.search(text): return False, "reject_keyword"
    if ENOCH_BAD_RE.search(text): return False, "enoch_nonbible"
    if FEAR_RE.search(text): return False, "fear_bait"
    if not FAITH_RE.search(text): return False, "no_faith_words"
    return True, "ok"

# ---------------- fetch ----------------
def run(cmd, timeout=180):
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)

def fetch_meta(vid):
    p = run(YTDLP + ["-J", "--", vid])
    if p.returncode != 0 or not p.stdout.strip():
        return None
    d = json.loads(p.stdout)
    try:
        code = urllib.request.urlopen(urllib.request.Request(
            "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=%s&format=json" % vid,
            headers={"User-Agent": "Mozilla/5.0"}), timeout=20).status
    except Exception as e:
        code = getattr(e, "code", 0)
    channel = d.get("channel") or d.get("uploader")
    if not channel:
        try:
            channel = json.load(urllib.request.urlopen(urllib.request.Request(
                "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=%s&format=json" % vid,
                headers={"User-Agent": "Mozilla/5.0"}), timeout=20)).get("author_name")
        except Exception:
            channel = None
    subs = d.get("subtitles") or {}
    auto = d.get("automatic_captions") or {}
    return {
        "id": d["id"], "title": d.get("title"), "channel": channel, "channelId": d.get("channel_id"),
        "duration": d.get("duration") or 0, "embeddable": bool(d.get("playable_in_embed")), "language": d.get("language"),
        "uploadDate": d.get("upload_date"), "description": d.get("description") or "", "oembed": code,
        "manualEn": [k for k in subs if k == "en" or k.startswith("en-") and not k.startswith("en-orig")],
        "autoEn": [k for k in auto if k in ("en", "en-orig")],
    }

def fetch_caps(vid, meta):
    os.makedirs(CAPS, exist_ok=True)
    if meta["manualEn"]:
        langs, kind = "en," + ",".join(meta["manualEn"]), "manual"
    else:
        langs, kind = "en-orig,en", "auto"
    run(YTDLP + ["--write-subs", "--write-auto-subs", "--sub-langs", langs, "--sub-format", "json3",
                 "-o", os.path.join(CAPS, "%(id)s.%(ext)s"), "--", vid])
    order = []
    if kind == "manual":
        order = [os.path.join(CAPS, "%s.%s.json3" % (vid, k)) for k in meta["manualEn"]] + [os.path.join(CAPS, vid + ".en.json3")]
    order += [os.path.join(CAPS, vid + ".en.json3"), os.path.join(CAPS, vid + ".en-orig.json3")]
    for f in order:
        if os.path.exists(f) and os.path.getsize(f) > 100:
            manual = kind == "manual" and not f.endswith("en-orig.json3")
            return f, ("manual" if manual else "auto")
    return None, None

# ---------------- caption parsing ----------------
def load_lines(path):
    d = json.load(open(path, encoding="utf-8"))
    lines = []
    for e in d.get("events", []):
        segs = e.get("segs")
        if not segs: continue
        txt = "".join(s.get("utf8", "") for s in segs).replace("\n", " ").strip()
        if not txt: continue
        st = e.get("tStartMs", 0) / 1000.0
        en = st + e.get("dDurationMs", 0) / 1000.0
        # word timings when present (auto captions)
        words = []
        for s in segs:
            w = s.get("utf8", "").strip()
            if w: words.append((st + (s.get("tOffsetMs") or 0) / 1000.0, w))
        lines.append({"s": st, "e": en, "t": txt, "w": words})
    lines.sort(key=lambda x: x["s"])
    # fix line ends: a line ends when the next begins (durations overlap in rolling captions)
    for i, l in enumerate(lines):
        if i + 1 < len(lines): l["e"] = max(l["s"] + 0.3, min(l["e"], lines[i + 1]["s"]))
    return lines

def build_units(lines):
    """Units = caption lines, merged so that a unit ends at sentence punctuation or a pause >= 0.8 s."""
    units = []
    cur = None
    for i, l in enumerate(lines):
        gap_next = (lines[i + 1]["s"] - l["e"]) if i + 1 < len(lines) else 99
        if cur is None:
            cur = {"s": l["s"], "e": l["e"], "t": l["t"]}
        else:
            cur["t"] += " " + l["t"]; cur["e"] = l["e"]
        ends_sentence = bool(re.search(r"[.?!][\"”’')\]]*$", l["t"]))
        speaker_next = i + 1 < len(lines) and lines[i + 1]["t"].startswith(">>")
        if ends_sentence or gap_next >= 0.8 or speaker_next or (cur["e"] - cur["s"]) > 14:
            units.append(cur); cur = None
    if cur: units.append(cur)
    for u in units:
        u["t"] = re.sub(r"\s+", " ", u["t"]).strip()
    return units

# ---------------- candidates ----------------
def score_window(units, i, j, dur_total):
    text = " ".join(u["t"] for u in units[i:j + 1])
    dur = units[j]["e"] - units[i]["s"]
    ok, why = gate_text(text)
    if not ok: return None, why
    words = max(1, len(text.split()))
    faith = len(FAITH_RE.findall(text)); jesus = len(JESUS_RE.findall(text))
    sc = 0.0
    sc += min(faith / words * 100, 6) * 0.6
    sc += min(jesus, 5) * 1.2
    first = re.sub(r"^>>\s*", "", units[i]["t"]).strip()
    if HOOK_RE.search(first): sc += 1.5
    if CONT_START.search(first) and not HOOK_RE.search(first): sc -= 2.0
    if first[:1].isupper() or first[:1] in "\"“": sc += 0.5
    last = units[j]["t"].strip()
    if re.search(r"[.?!][\"”’')\]]*$", last): sc += 1.5
    elif re.search(r"[,;:]$", last): sc -= 1.0
    if re.search(r"\b(amen|praise god|thank you jesus|in jesus'? name)\W*$", last, re.I): sc += 0.5
    # sweet spot 45-75 s
    sc += 1.0 - abs(dur - 60) / 30.0
    if PROMO_RE.search(text): sc -= 4.0
    if INTRO_RE.search(text): sc -= 3.0
    if units[i]["s"] < 20: sc -= 2.0
    if re.search(r"\[(?:music|applause|singing)\]|♪", text, re.I): sc -= 1.5
    # very low speech density (music, silence)
    if words / max(dur, 1) < 1.2: sc -= 2.0
    return sc, "ok"

def candidates(units, dur_total):
    out = []
    n = len(units)
    for i in range(n):
        for j in range(i, n):
            dur = units[j]["e"] - units[i]["s"]
            if dur < MIN_S: continue
            if dur > MAX_S: break
            sc, why = score_window(units, i, j, dur_total)
            if sc is None: continue
            out.append({"i": i, "j": j, "start": units[i]["s"], "end": units[j]["e"], "score": sc})
    return out

def pick_heuristic(cands, dur_total, max_parts):
    target = max(3, min(max_parts, int(dur_total // 240) + 2))
    chosen = []
    for c in sorted(cands, key=lambda c: -c["score"]):
        if len(chosen) >= target: break
        if any(not (c["end"] + 5 <= x["start"] or c["start"] >= x["end"] + 5) for x in chosen): continue
        chosen.append(c)
    chosen.sort(key=lambda c: c["start"])
    return chosen

# ---------------- AI (one call per video) ----------------
AI_LOG = os.path.join(ROOT, "out", "ai-calls.log")

def fmt_ts(s):
    s = int(s); return "%d:%02d:%02d" % (s // 3600, (s % 3600) // 60, s % 60) if s >= 3600 else "%d:%02d" % (s // 60, s % 60)

def outline(units, step=12):
    """Compact timestamped outline: one line per ~step seconds."""
    lines, cur, st = [], [], None
    for u in units:
        if st is None: st = u["s"]
        cur.append(u["t"])
        if u["e"] - st >= step:
            lines.append("[%d] %s" % (int(st), " ".join(cur))); cur, st = [], None
    if cur: lines.append("[%d] %s" % (int(st or 0), " ".join(cur)))
    return "\n".join(lines)



AI_SYS = """You are the clip editor for JesusReels (a free, Jesus-centered, Bible-based, Catholic-friendly, 13+ Christian shorts app). From a long sermon/talk transcript you pick ONLY the gripping, high-retention moments that people would watch to the end and share. Each picked moment plays as "Part 1, 2, 3..." through the official YouTube embed (start/end only; nothing is downloaded).

WHAT A KILLER CLIP NEEDS
1. HOOK in the first 3 seconds: the first sentence must grab attention on its own - a bold question, a surprising contrast or claim, the vivid start of a story ("When I was 19..."), or a clear relatable pain point ("Some of you are exhausted..."). Never start with "And/So/But/Because", a pronoun with no clear referent, a greeting, or the middle of a sentence.
2. ONE complete, self-contained thought, of exactly one of these kinds:
   - "story": a memorable illustration/story with its point landing,
   - "turning_point": an emotional or spiritual turning point / breakthrough,
   - "takeaway": a punchy practical takeaway a viewer can live out this week.
   It must make full sense with zero context and END on the landing line (the punchline / application), never mid-thought.
3. Points TOWARD Jesus and strengthens faith (honest struggle is fine if the moment as a whole points to Jesus).
4. PACING (v5): each clip is one of two beats, and a series should MIX them (never all the same length):
   - "hook": 35-55 s, one punchy truth, question or line that lands fast;
   - "arc": 60-90 s, a deeper story/testimony arc with setup, turn and landing.
   Aim for roughly half hooks and half arcs, alternating where the content allows.
5. COLD OPEN (v5): start ON the gripping sentence itself - the question, the bold claim, the first line of the testimony. Skip throat-clearing ("um", "so", "anyway", "like I was saying", "okay", "let me just say") even if it is part of the same thought.
6. OPEN-LOOP ENDING (v5): end on a strong emotional or spiritual beat (the landing line, a promise of God, a turning point) that makes the viewer want the next part. Never end on "amen", "let's pray", "all right", "next week" or a dangling set-up.

HARD REJECT (never pick, never let a clip touch these): announcements, greetings/welcome/banter, housekeeping, offering/giving/tithing plugs ("you can give online"), event/sign-up plugs, "turn to your neighbor", slow transitions ("let's move on", "where was I"), reading long passages with no point, repetitive filler, crowd-work, music/worship-only stretches, prayer lists, politics, attacks on other churches, denominational disputes, fear-bait, occult/Nephilim/"banned book of Enoch" (Enoch = the Bible's Enoch only), and anything confusing out of context.

QUALITY OVER QUANTITY
- Score every candidate honestly: hook_score 1-10 (how strongly the first 3 seconds grab a scrolling viewer) and impact_score 1-10 (how memorable/moving/useful the whole clip is). Be strict: a 7 means "I would genuinely stop scrolling for this".
- Return up to 10 candidates; we keep only clips with BOTH scores >= 7. A typical sermon has 5-8 killer clips - do NOT pad with weak ones. If only 3 are great, return 3 great ones.
- Mark exactly ONE clip "best_clip": true - the single strongest one, used to promote the series in the main feed.
- Clips must not overlap. List them in time order.

PER CLIP ALSO EXTRACT (from the transcript only, never invent):
- bible_verse: the main Bible reference actually quoted/taught in that moment (e.g. "Luke 10:37"), else "".
- topic_tags: 1-4 short lowercase life/faith topics (e.g. ["compassion","slowing down"], ["anxiety"], ["forgiveness"], ["marriage"], ["grief"]).
- title: 4-7 words, honest and specific, curiosity-building but no clickbait, no ALL CAPS, no emoji, no hashtags, no "Part N".
- beat: "hook" or "arc" (must match the clip length).
- hook: the exact opening sentence (as spoken).

CUT POINTS
Timestamps in the outline are seconds from the start in [brackets]. startQuote: copy EXACTLY the first 5-8 words of the hook sentence as written in the outline (the start of a NEW sentence). endQuote: copy EXACTLY the last 5-8 words of the landing sentence (the end of a FINISHED sentence; include the final word of the punchline).

Return ONLY JSON:
{"parts":[{"start":<sec>,"end":<sec>,"startQuote":"...","endQuote":"...","hook":"...","title":"...","kind":"story|turning_point|takeaway","beat":"hook|arc","hook_score":<1-10>,"impact_score":<1-10>,"best_clip":false,"bible_verse":"","topic_tags":["..."],"why":"short"}], "rejectedNote":"what you skipped and why, short"}"""

def gemini(system, user, model="gemini-flash-latest"):
    key = os.environ.get("GEMINI_API_KEY")
    if not key: return None, "no_key"
    body = {"systemInstruction": {"parts": [{"text": system}]}, "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json", "maxOutputTokens": 8192,
                                 "thinkingConfig": {"thinkingBudget": 2048}}}
    req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model,
                                 data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
    with open(AI_LOG, "a") as f: f.write("%s gemini %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), model))
    try:
        r = json.load(urllib.request.urlopen(req, timeout=180))
        txt = "".join(p.get("text", "") for p in r["candidates"][0]["content"]["parts"] if not p.get("thought"))
        return json.loads(txt), "ok"
    except urllib.error.HTTPError as e:
        return None, "http_%d" % e.code
    except Exception as e:
        return None, "err_" + type(e).__name__

def snap(units, s, e):
    """Snap AI start/end to unit boundaries; then fix length into 30-90 s."""
    i = min(range(len(units)), key=lambda k: abs(units[k]["s"] - s))
    j = min(range(len(units)), key=lambda k: abs(units[k]["e"] - e))
    if j < i: j = i
    # extend if too short
    while units[j]["e"] - units[i]["s"] < MIN_S and j + 1 < len(units): j += 1
    while units[j]["e"] - units[i]["s"] < MIN_S and i > 0: i -= 1
    # shrink if too long: trim from the end, keeping >= MIN_S
    while units[j]["e"] - units[i]["s"] > MAX_S and j > i and units[j - 1]["e"] - units[i]["s"] >= MIN_S: j -= 1
    return i, j



# ---------------- quote alignment (AI startQuote/endQuote -> exact caption time) ----------------
def _norm_words(t):
    return re.findall(r"[a-z0-9']+", (t or "").lower().replace("\u2019", "'"))

def word_stream(lines):
    ws = []
    for li, l in enumerate(lines):
        if l.get("w") and len(l["w"]) > 1:
            for k, (t, w) in enumerate(l["w"]):
                for tok in _norm_words(w): ws.append((tok, t, li))
        else:
            toks = _norm_words(l["t"])
            for k, tok in enumerate(toks):
                ws.append((tok, l["s"] + (l["e"] - l["s"]) * k / max(1, len(toks)), li))
    return ws

def find_quote(ws, quote, near, window=45, want="start"):
    q = _norm_words(quote)
    if len(q) < 3: return None
    best = None
    for i in range(len(ws)):
        t = ws[i][1]
        if t < near - window or t > near + window: continue
        m = 0
        for k in range(len(q)):
            if i + k < len(ws) and ws[i + k][0] == q[k]: m += 1
        score = m / len(q)
        if score >= 0.7:
            cost = -score * 10 + abs(t - near) / 20.0
            if best is None or cost < best[0]: best = (cost, i, score)
    return best

def align_quotes(lines, ws, c, S, E):
    info = {}
    sq, eq = c.get("startQuote"), c.get("endQuote")
    if sq:
        hit = find_quote(ws, sq, S)
        if hit:
            _, i, sc = hit
            S2 = ws[i][1]
            if abs(S2 - S) <= 20: S = S2; info["startQuote"] = round(sc, 2)
    if eq:
        q = _norm_words(eq)
        hit = find_quote(ws, eq, E)
        if hit:
            _, i, sc = hit
            j = min(len(ws) - 1, i + len(q) - 1)
            li = ws[j][2]
            # end of the caption line holding the last quoted word; for word-timed captions use next word time
            if lines[li].get("w") and len(lines[li]["w"]) > 1 and j + 1 < len(ws):
                E2 = max(ws[j][1] + 0.4, min(ws[j + 1][1], lines[li]["e"]))
            else:
                E2 = lines[li]["e"]
            if abs(E2 - E) <= 20: E = E2; info["endQuote"] = round(sc, 2)
    return S, E, info

# ---------------- boundary refinement (caption lines) ----------------
FILLER_RE = re.compile(r"^(>>\s*)*(\[(?:music|laughter|applause|clears throat)\]\s*|(?:mhm|mm+|yeah|okay|ok|right|um+|uh+|wow|hm+)\b[\s.,!?]*)+$", re.I)
END_PUNCT = re.compile(r"[.?!][\"”’')\]]*$")

# ---------------- v4: word-level pause / sentence-boundary snapping ----------------
FILLER_WORD_RE = re.compile(r"^(?:\[[^\]]*\]|um+|uh+|mhm|mm+|hm+|ah+|er+|>>)$", re.I)
CONT_WORDS = set("and but so because or then that which who it this these those he she they him them there also well yeah yes no okay ok right uh um now for of to in with as if".split())

def _est_dur(raw):
    n = len(re.sub(r"[^A-Za-z0-9]", "", raw))
    return min(0.7, max(0.18, 0.07 * n + 0.12))

def word_list(lines):
    """Flat list of spoken words with start time, estimated end time and raw text (punctuation kept).
    json3 auto captions carry per-word offsets; manual captions are spread evenly across the line."""
    W = []
    for li, l in enumerate(lines):
        if l.get("w") and len(l["w"]) >= 1:
            toks = [(t, w) for t, w in l["w"]]
        else:
            ws = l["t"].split()
            toks = [(l["s"] + (l["e"] - l["s"]) * k / max(1, len(ws)), w) for k, w in enumerate(ws)]
        for t, w in toks:
            for piece in w.split():
                W.append({"s": t, "raw": piece, "li": li})
    W.sort(key=lambda x: x["s"])
    for k, w in enumerate(W):
        nxt = W[k + 1]["s"] if k + 1 < len(W) else w["s"] + 1.0
        w["e"] = min(max(w["s"] + 0.08, nxt), w["s"] + _est_dur(w["raw"]))
        w["gap"] = (nxt - w["e"]) if k + 1 < len(W) else 9.0     # silence after this word
    return W

def _bare(raw):
    return re.sub(r"[^a-z']", "", raw.lower().replace("\u2019", "'"))

def boundaries(W, punctuated):
    """Indices b where a new sentence / spoken thought begins at word W[b] (b>0)."""
    out = {}
    for b in range(1, len(W)):
        prev, cur = W[b - 1], W[b]
        punct = bool(END_PUNCT.search(prev["raw"])) or bool(re.match(r"^\[[^\]]*\]$", prev["raw"]))
        pause = prev["gap"] >= PAUSE_GAP
        speaker = cur["raw"].startswith(">>")
        if punct or pause or speaker:
            out[b] = {"punct": punct, "pause": round(prev["gap"], 2), "speaker": speaker}
    return out

def _start_pen(W, b, info, punctuated):
    w = _bare(W[b]["raw"])
    pen = 0.0
    if punctuated and not info["punct"] and not info["speaker"]: pen += 4.0      # pause inside a sentence = mid-clause
    if not punctuated and not info["pause"] >= 0.6 and not info["speaker"]: pen += 2.0
    if w in CONT_WORDS: pen += 3.0                                               # "And/So/But..." needs context
    if FILLER_WORD_RE.match(W[b]["raw"].strip(".,!?")): pen += 6.0
    if punctuated and W[b]["raw"][:1].islower(): pen += 3.0
    two = " ".join(_bare(w["raw"]) for w in W[b:b + 3])
    if re.match(r"^(all right|alright|okay|ok so|you know|here it is|i mean|anyway|well|let me|let's see|where was i)", two): pen += 3.0
    k = b; n = 0                                                                 # a 1-3 word opening sentence is a weak hook
    while k < len(W) and n < 6:
        n += 1
        if END_PUNCT.search(W[k]["raw"]): break
        k += 1
    if n <= 3: pen += 2.5
    six = " ".join(_bare(w["raw"]) for w in W[b:b + 6])
    if THROAT_RE.match(six): pen += 4.0                                          # v5: throat-clearing opener
    if COLD_OPEN_RE.match(six): pen -= 2.5                                       # v5: gripping cold open
    k2 = b
    while k2 < min(len(W), b + 22) and not END_PUNCT.search(W[k2]["raw"]): k2 += 1
    if k2 < len(W) and W[k2]["raw"].rstrip("\"\u201d\u2019')").endswith("?") and k2 - b >= 3: pen -= 1.5   # v5: opens on a real question
    return pen

def _end_pen(W, b, info, punctuated):
    last = W[b - 1]["raw"]
    pen = 0.0
    if punctuated and not info["punct"]: pen += 5.0                              # never end mid-sentence
    if re.search(r"[,;:]$", last): pen += 3.0
    if _bare(last) in ("and", "but", "so", "the", "a", "to", "of", "that", "because"): pen += 6.0
    if FILLER_WORD_RE.match(last.strip(".,!?")): pen += 2.0
    k = b - 2; n = 1                                                             # last sentence = from previous . ? !
    while k >= 0 and n < 7 and not END_PUNCT.search(W[k]["raw"]): n += 1; k -= 1
    tail = " ".join(_bare(w["raw"]) for w in W[b - n:b])
    if n <= 4 and last.rstrip("\"”’')").endswith("?"): pen += 4.0              # "You know what?" = lead-in, the punchline is cut
    if re.match(r"^(all right|alright|amen|okay|ok|right|yeah|come on|so)$", tail): pen += 3.0
    last_sent = " ".join(w["raw"] for w in W[max(0, b - n):b])
    if END_WEAK_RE.search(last_sent): pen += 4.0                                  # v5: weak tail
    if SETUP_END_RE.search(last_sent) or last.endswith(":"): pen += 5.0          # v5: dangling set-up ("notice ... verse 11")
    elif OPEN_LOOP_RE.search(last_sent) or LANDING_RE.search(last_sent) or JESUS_RE.search(last_sent): pen -= 2.0    # v5: strong landing
    elif FAITH_RE.search(last_sent) or last.rstrip("\"\u201d\u2019')").endswith("!"): pen -= 1.0
    if n >= 5 and last.rstrip("\"\u201d\u2019')").endswith("?"): pen -= 1.0      # v5: rhetorical open loop
    return pen

def _int_start(W, b):
    """Integer second for the YouTube embed start (the player floors): 0.25 s lead-in, never into the previous word."""
    first = W[b]["s"]; prev_end = W[b - 1]["e"] if b > 0 else 0.0
    S = int(math.floor(first - 0.05))
    bleed = max(0.0, prev_end - S)            # seconds of the previous sentence we would hear
    return S, bleed

def _int_end(W, b):
    """Integer end second (embed end=E, app pauses at E-0.3): keep the final word whole, stop before the next one."""
    last_end = W[b - 1]["e"]; nxt = W[b]["s"] if b < len(W) else last_end + 5
    E = int(math.ceil(last_end + 0.3))
    cut = max(0.0, last_end - (E - 0.3))       # never > 0 by construction
    bleed = max(0.0, (E - 0.2) - nxt)          # next sentence we would hear
    return E, bleed + cut * 10


# ---------------- v5: cold opens, open-loop endings, clean titles ----------------
THROAT_RE = re.compile(r"^(?:so+|anyway|anyways|like i (?:was saying|said)|as i (?:was saying|said)|where was i|okay|ok|all right|alright|um+|uh+|well|now|you know|i mean|let me (?:just )?(?:say|tell you|read|pray|share)|let's (?:see|go|pray|look)|so yeah|and so|but anyway|moving on|real quick|first of all|good morning|hello|hi|hey|thank you|thanks|check this out|this is so (?:cool|good|great)|isn't that (?:cool|crazy|interesting)|here's where i (?:need|want) to|i hope (?:it|that)|some guys do|interesting|look at this|you guys)\b", re.I)
COLD_OPEN_RE = re.compile(r"^(?:imagine|have you ever|what if|here's the thing|the truth is|nobody|most people|some of you|i was|i had|i remember|i never|i used to|when i|my (?:doctor|mom|dad|mother|father|wife|husband|son|daughter|friend)|the doctor|one day|there was|god (?:told|said|spoke|showed)|jesus (?:said|says)|the bible says|do you know|did you know|why|what|how|who|you are|you're not|never|don't)\b", re.I)
END_WEAK_RE = re.compile(r"\b(?:amen|let's pray|let us pray|turn (?:with me|to)|go ahead and|we'll (?:talk|get to|look at)|next week|any questions|thank you(?: so much)?|you can be seated|bow (?:your|our) heads|all right|okay|what do you think(?: about that)?|interesting)(?:\s+[\w']+){0,2}\W*$", re.I)
OPEN_LOOP_RE = re.compile(r"\b(?:and that's when|but god|everything changed|i'll never forget|here's why|that's not the end|and he (?:did|was)|he is (?:a person|faithful|good|with you|there)|you are (?:loved|not alone|his)|he will|he's not done|jesus (?:loves|is)|in jesus'? name)\b", re.I)
SETUP_END_RE = re.compile(r"\b(?:notice|look at|let me show you|i want to show you|turn (?:to|with me)|(?:in )?verse \d+|here's (?:what|the)|watch this|listen to this|the next (?:verse|thing|point)|i'm going to|we're going to|let's look)\b", re.I)
LANDING_RE = re.compile(r"\b(?:that's the (?:real thing|point|gospel|good news|stuff)|ought to|how (?:we|you|i) live|never (?:leave|forsake)|is with you|loves you|set (?:you|me) free|you are (?:forgiven|free)|changed (?:my|your) life)\b", re.I)
CLICKBAIT_RE = re.compile(r"\b(?:shocking|insane|you won'?t believe|must watch|mind[- ]?blowing|unbelievable|viral|fyp|crazy|epic|exposed|watch till the end|wait for it)\b", re.I)
SMALL = set("a an and as at but by for in of on or the to vs with from".split())
EMOJI_RE = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]")

def clean_title(t, fallback_text=""):
    """v5: 4-7 word, honest, non-clickbait title. No ALL-CAPS, emoji, hashtags or 'Part N'."""
    t = EMOJI_RE.sub("", str(t or ""))
    t = re.sub(r"#\w+", "", t)
    t = re.sub(r"^part\s*\d+\s*[:.\-\u2013]\s*", "", t, flags=re.I)
    t = CLICKBAIT_RE.sub("", t)
    t = re.sub(r"[!]{1,}", "", t)
    t = re.sub(r"\s+", " ", t).strip(" -:|.,;")
    words = t.split()
    if len(words) < 2 and fallback_text:
        return clean_title(heuristic_title(fallback_text))
    if len(words) > 7:
        words = words[:7]
        while len(words) > 4 and words[-1].lower().strip(",:;") in SMALL | {"is", "are", "was", "your", "our", "my", "his", "her", "their"}:
            words.pop()
    out = []
    for k, w in enumerate(words):
        core = re.sub(r"[^A-Za-z]", "", w)
        if len(core) > 3 and core.isupper() and core not in ("LORD", "YHWH"):   # de-shout ALL-CAPS words (keep LORD)
            w = w.lower()
        if k == 0 or (w.lower() not in SMALL):
            w = w[:1].upper() + w[1:]
        out.append(w)
    return " ".join(out).strip(" ,;:")

def _sentence_end(W, a, b):
    """Index just past the first sentence that starts at a (capped at b)."""
    k = a
    while k < b and not END_PUNCT.search(W[k]["raw"]): k += 1
    return min(k + 1, b)

def cold_open(W, B, a, b, lo):
    """v5: skip up to two leading throat-clearing sentences so the clip opens on the gripping line."""
    for _ in range(2):
        k = _sentence_end(W, a, b)
        first = " ".join(_bare(w["raw"]) for w in W[a:k])
        n = k - a
        throat = bool(THROAT_RE.match(first)) and n <= 12 and not COLD_OPEN_RE.match(" ".join(_bare(w["raw"]) for w in W[a + 1:k]))
        stub = n <= 3 and not W[k - 1]["raw"].rstrip("\"\u201d\u2019')").endswith("?") and not COLD_OPEN_RE.match(first)   # "I I didn't."
        throat = throat or stub
        filler = all(FILLER_WORD_RE.match(w["raw"].strip(".,!?")) or _bare(w["raw"]) in TRUE_FILLER for w in W[a:k])
        if not (throat or filler): break
        nb = next((x for x in range(k, b) if x in B), None)
        if nb is None or W[b - 1]["e"] - W[nb]["s"] < lo - 3: break
        a = nb
    return a

def landing_trim(W, B, a, b, floor=30):
    """v5: drop up to two weak trailing sentences ("Interesting. We'll talk more.") so the part ends on its landing."""
    for _ in range(2):
        k = b - 2
        while k > a and not END_PUNCT.search(W[k]["raw"]): k -= 1
        if k <= a: break
        last_sent = " ".join(w["raw"] for w in W[k + 1:b])
        weak = bool(END_WEAK_RE.search(last_sent)) or bool(SETUP_END_RE.search(last_sent)) or \
               (b - (k + 1) <= 2 and not JESUS_RE.search(last_sent) and not FAITH_RE.search(last_sent))
        if not weak or (k + 1) not in B or W[k]["e"] - W[a]["s"] < floor: break
        b = k + 1
    return b

def beat_for(c):
    """v5: 'hook' (35-55 s) or 'arc' (60-90 s) from the AI beat/kind, else from the target length."""
    bt = str(c.get("beat", "") or "").lower()
    if bt in BEATS: return bt
    kind = str(c.get("kind", "") or "").lower()
    span = float(c["end"]) - float(c["start"])
    if kind in ("story", "turning_point", "testimony") and span >= 52: return "arc"
    if kind == "takeaway" and span <= 62: return "hook"
    return "hook" if span < 58 else "arc"

LEAD_FILLER = set("all right alright okay ok so um uh well yeah but and hey he now".split())
TRUE_FILLER = set("right alright okay ok um uh hey yeah well".split())

def snap_to_pauses(W, B, S, E, punctuated, prev_end=None, lo=None, hi=None, ws_=0.6, we_=0.5):
    """Choose the (start boundary, end boundary) pair closest to the AI/heuristic target [S, E] that starts a new
    sentence after a pause and ends on a finished sentence, 35-80 s long, preferring cuts that also fit whole seconds."""
    lo = MIN_S if lo is None else lo; hi = MAX_S if hi is None else hi
    for win in (10, 25, 45):
        starts = [b for b in B if S - win <= W[b]["s"] <= S + win * 0.8 and (prev_end is None or W[b]["s"] - LEAD_IN > prev_end + 0.3)]
        ends = [b for b in B if E - win <= W[b - 1]["e"] <= E + win]
        if punctuated:   # hard rule: start on a real sentence start (Capital after . ? ! or a speaker change), end on . ? !
            hs = [b for b in starts if (B[b]["punct"] or B[b]["speaker"]) and not W[b]["raw"][:1].islower()]
            he = [b for b in ends if B[b]["punct"]]
            if hs and he: starts, ends = hs, he
        best = None
        for a in starts:
            sp = _start_pen(W, a, B[a], punctuated)
            Si, sbleed = _int_start(W, a)
            for b in ends:
                if b <= a: continue
                dur = W[b - 1]["e"] - W[a]["s"]
                if dur < lo - 4 or dur > hi: continue          # v5: up to 4 s under the beat floor if it buys a clean landing
                ep = _end_pen(W, b, B[b], punctuated)
                Ei, ebleed = _int_end(W, b)
                if FILLER_WORD_RE.match(W[a]["raw"]): continue
                cost = abs(W[a]["s"] - S) * ws_ + abs(W[b - 1]["e"] - E) * we_ + sp + ep + sbleed * 3 + ebleed * 3 + max(0.0, lo - dur) * 0.6
                if best is None or cost < best[0]: best = (cost, a, b)
        if best: break
    if not best: return None
    _, a, b = best
    # drop a leading verbal-filler run ("All right, but hey, how many..." -> "how many...") when it contains real filler
    k, saw = a, False
    while k < b - 8 and _bare(W[k]["raw"]) in LEAD_FILLER and k - a < 4:
        saw = saw or _bare(W[k]["raw"]) in TRUE_FILLER
        k += 1
    if saw and k > a and W[b - 1]["e"] - W[k]["s"] >= MIN_S - 5: a = k
    a0 = a
    a = cold_open(W, B, a, b, lo)                                            # v5
    b = landing_trim(W, B, a, b)                                             # v5
    first, last = W[a], W[b - 1]
    prev_end_w = W[a - 1]["e"] if a > 0 else 0.0
    nxt = W[b]["s"] if b < len(W) else last["e"] + 5
    sf = max(first["s"] - LEAD_IN, min(first["s"], prev_end_w + 0.05))   # 0.25 s lead-in, clamped after the previous word
    ef = min(last["e"] + TAIL_PAD, max(last["e"], nxt - 0.05))          # 0.4 s tail, clamped before the next word
    Si, _ = _int_start(W, a); Ei, _ = _int_end(W, b)
    return {"a": a, "b": b, "startF": round(sf, 2), "endF": round(ef, 2), "start": Si, "end": Ei,
            "startBleed": round(_int_start(W, a)[1], 2), "endBleed": round(_int_end(W, b)[1], 2),
            "openLine": " ".join(w["raw"] for w in W[a:a + 14]), "closeLine": " ".join(w["raw"] for w in W[max(a, b - 14):b]),
            "text": " ".join(w["raw"] for w in W[a:b]), "coldOpenSkipped": " ".join(w["raw"] for w in W[a0:a])}

def _clean(t):
    return re.sub(r"^>>\s*", "", t or "").strip()

def line_starts_sentence(lines, k, caps_case):
    if k <= 0: return True
    prev = lines[k - 1]
    if END_PUNCT.search(prev["t"]): return True
    gap = lines[k]["s"] - prev["e"]
    cur = _clean(lines[k]["t"])
    if gap >= 0.7: return True
    if lines[k]["t"].startswith(">>") and not lines[k - 1]["t"].startswith(">>"): return True
    if caps_case:
        return bool(cur[:1].isupper()) and not CONT_START.search(cur)
    return not CONT_START.search(cur)

def refine_bounds(lines, S, E, caps_case, prev_end=None):
    idx = lambda t, key: min(range(len(lines)), key=lambda k: abs(lines[k][key] - t))
    a = idx(S, "s"); b = idx(E, "e")
    if b < a: b = a
    best = None
    for k in range(max(0, a - 6), min(len(lines), a + 5)):
        st = lines[k]["s"]
        if st < S - 10 or st > S + 6: continue
        if prev_end is not None and st < prev_end + 0.5: continue
        good = line_starts_sentence(lines, k, caps_case) and not FILLER_RE.match(lines[k]["t"].strip())
        cost = abs(st - S) + (0 if good else 8) + (1.5 if st > S else 0)
        if best is None or cost < best[0]: best = (cost, k)
    if best: a = best[1]
    while a < b and FILLER_RE.match(lines[a]["t"].strip()): a += 1
    best = None
    for k in range(max(a, b - 4), min(len(lines), b + 7)):
        en = lines[k]["e"]
        if en < E - 5 or en > E + 10: continue
        nxt_gap = (lines[k + 1]["s"] - en) if k + 1 < len(lines) else 9
        good = bool(END_PUNCT.search(lines[k]["t"])) or nxt_gap >= 0.7 or (k + 1 < len(lines) and line_starts_sentence(lines, k + 1, caps_case))
        if FILLER_RE.match(lines[k]["t"].strip()): good = False
        cost = abs(en - E) + (0 if good else 8) + (1.0 if en < E else 0)
        if best is None or cost < best[0]: best = (cost, k)
    if best: b = best[1]
    while b > a and FILLER_RE.match(lines[b]["t"].strip()): b -= 1
    S2, E2 = lines[a]["s"], lines[b]["e"]
    if E2 - S2 < MIN_S:
        k = b
        while k + 1 < len(lines) and lines[k]["e"] - S2 < MIN_S + 1: k += 1
        if lines[k]["e"] - S2 <= MAX_S: E2 = lines[k]["e"]; b = k
    if E2 - S2 < MIN_S - 0.5 or E2 - S2 > MAX_S + 1.5:
        return S, E
    return S2, E2

# ---------------- titles (heuristic fallback) ----------------
STOP = set("the a an and or but of to in on at for with is are was were be been it this that i you he she we they my your his our their me him them so as by from not do does did have has had will would can could just there what who which when then than very all".split())
def heuristic_title(text):
    sents = re.split(r"(?<=[.?!])\s+", text)
    best = max(sents, key=lambda s: (len(JESUS_RE.findall(s)) * 2 + len(FAITH_RE.findall(s)), -len(s)))
    best = re.split(r"[,;:]", best)[0] if len(re.split(r"[,;:]", best)[0].split()) >= 4 else best   # v5: first clause
    ws = [w for w in re.findall(r"[A-Za-z'’-]+", best)]
    while ws and ws[0].lower() in {"and", "but", "so", "because", "or", "then", "well", "yeah", "okay", "ok", "um", "uh", "now", "also", "while"} and len(ws) > 5: ws.pop(0)   # v5: no "But/And/While..." openers
    ws = ws[:7]
    while len(ws) > 4 and ws[-1].lower() in SMALL | {"that", "it", "every", "when", "my", "your", "is", "are", "was", "i", "we", "you", "this", "these", "be", "not"}: ws.pop()
    t = " ".join(ws).strip()
    t = t[:1].upper() + t[1:].lower() if t.isupper() or True else t
    return t or "Moment"

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:40]

def clean_video_title(t):
    t = (t or "").strip()
    segs = [x.strip() for x in re.split(r"\s+\|\s+", t) if x.strip()]
    if len(segs) > 1:
        keep = [x for x in segs[1:] if not re.search(r"classic sermon|official|\bHD\b|\b4K\b|full movie|^english$", x, re.I)]
        t = " | ".join([segs[0]] + keep) if keep and len(segs[0]) < 25 else segs[0]
    t = re.sub(r"\s*\((?:HD|4K|Official[^)]*)\)", "", t, flags=re.I)
    return t.strip(" -|")

# ---------------- main ----------------
def process(vid, args):
    meta = fetch_meta(vid)
    if not meta:
        return {"videoId": vid, "error": "not_found_or_unavailable"}
    res = {"videoId": vid, "meta": {k: meta[k] for k in meta if k != "description"}}
    if not meta["embeddable"]:
        res["error"] = "not_embeddable"; return res
    if meta["duration"] < 4 * 60:
        res["error"] = "too_short_for_series"; return res
    path, kind = fetch_caps(vid, meta)
    if not path:
        res["error"] = "no_english_captions"; return res
    lines = load_lines(path)
    units = build_units(lines)
    res["captions"] = {"kind": kind, "file": os.path.relpath(path, ROOT), "lines": len(lines), "units": len(units)}
    cands = candidates(units, meta["duration"])
    res["candidates"] = len(cands)
    heur = pick_heuristic(cands, meta["duration"], args.max_parts)
    picks, method, ai_note = None, "heuristic", ""
    if args.ai:
        user = ("Video: %s\nChannel: %s\nDuration: %s\nReturn up to 10 candidates; we keep only hook_score>=7 AND impact_score>=7 (usually 5-8).\n\n"
                "Heuristic candidate windows (start-end sec, for reference only): %s\n\nTranscript outline:\n%s" % (
            meta["title"], meta["channel"], fmt_ts(meta["duration"]),
            ", ".join("%d-%d" % (c["start"], c["end"]) for c in sorted(heur, key=lambda c: c["start"])), outline(units)))
        cache = os.path.join(a_out_dir(args), "ai-cache", vid + ".v5.json")
        if getattr(args, "reuse_ai", False) and os.path.exists(cache):
            ans, st = json.load(open(cache)), "cached"
        else:
            ans, st = gemini(AI_SYS, user)
            if ans:
                os.makedirs(os.path.dirname(cache), exist_ok=True); json.dump(ans, open(cache, "w"), indent=1)
        res["ai"] = st
        if isinstance(ans, list): ans = {"parts": ans}
        res["aiRaw"] = ans
        if ans and isinstance(ans.get("parts"), list):
            picks = []; ai_note = str(ans.get("rejectedNote", ""))[:300]
            for p in ans["parts"]:
                try: s, e = float(p["start"]), float(p["end"])
                except Exception: continue
                def _sc(k):
                    try: return max(0, min(10, int(round(float(p.get(k, 0))))))
                    except Exception: return 0
                tags = p.get("topic_tags") or []
                if isinstance(tags, str): tags = [tags]
                picks.append({"start": s, "end": e, "title": str(p.get("title", "")).strip(),
                              "verse": str(p.get("bible_verse", p.get("verse", "")) or "").strip(),
                              "why": str(p.get("why", ""))[:160], "aiSpan": [s, e], "kind": str(p.get("kind", "") or ""),
                              "hook": str(p.get("hook", "") or "")[:200],
                              "hook_score": _sc("hook_score"), "impact_score": _sc("impact_score"), "aiBest": bool(p.get("best_clip")),
                              "topic_tags": [re.sub(r"\s+", " ", str(t)).strip().lower()[:24] for t in tags if str(t).strip()][:4],
                              "startQuote": str(p.get("startQuote", "") or ""), "endQuote": str(p.get("endQuote", "") or ""),
                              "beat": str(p.get("beat", "") or "")})
            picks.sort(key=lambda c: c["start"])
            method = "gemini-v5+coldopen+beat-snap"
    if not picks:
        picks = [dict(c) for c in heur]
        for c in picks: c["hook_score"] = c["impact_score"] = None
    letters = "".join(ch for l in lines for ch in l["t"] if ch.isalpha())
    allcaps = bool(letters) and sum(1 for ch in letters if ch.isupper()) > 0.8 * len(letters)
    punctuated = (not allcaps) and (sum(1 for l in lines if re.search(r"[.?!]", l["t"])) > len(lines) * 0.15)
    W = word_list(lines); B = boundaries(W, punctuated)
    ws = word_stream(lines)
    res["captions"]["punctuated"] = punctuated; res["captions"]["words"] = len(W); res["captions"]["boundaries"] = len(B)
    # quality filter, quote alignment, pause snapping, gates, overlap
    parts, dropped = [], []
    for c in picks:
        if c.get("hook_score") is not None and (c["hook_score"] < SCORE_MIN or c["impact_score"] < SCORE_MIN):
            dropped.append({"start": int(c["start"]), "title": c.get("title"), "reason": "score_%s/%s" % (c["hook_score"], c["impact_score"])}); continue
        S0, E0 = c["start"], c["end"]
        if c.get("startQuote") or c.get("endQuote"):
            S0, E0, info = align_quotes(lines, ws, c, S0, E0); c["quoteAlign"] = info
        prev_end = parts[-1]["endF"] if parts else None
        qa = c.get("quoteAlign") or {}
        # the AI's hook sentence is the point of the clip: when its start quote aligned, prefer lengthening the end
        # v5: an explicit AI beat ("hook"/"arc") sets the snap range; without one the part is only labelled by length
        sn = None
        if str(c.get("beat", "")).lower() in BEATS:
            lo, hi = BEATS[str(c["beat"]).lower()]
            sn = snap_to_pauses(W, B, S0, E0, punctuated, prev_end=prev_end, lo=lo, hi=hi,
                                ws_=1.2 if "startQuote" in qa else 0.6, we_=0.8 if "endQuote" in qa else 0.5)
        # v5: also snap in the full 35-90 s window; pacing never beats a clean cold open / landing
        full = snap_to_pauses(W, B, S0, E0, punctuated, prev_end=prev_end,
                              ws_=1.2 if "startQuote" in qa else 0.6, we_=0.8 if "endQuote" in qa else 0.5)
        def _q(x):
            return _start_pen(W, x["a"], B.get(x["a"], {"punct": True, "pause": 1, "speaker": False}), punctuated) + \
                   _end_pen(W, x["b"], B.get(x["b"], {"punct": True, "pause": 1, "speaker": False}), punctuated)
        if full and (not sn or _q(full) + 1.5 < _q(sn)): sn = full
        if sn: c["beat"] = "hook" if (sn["endF"] - sn["startF"]) < 58 else "arc"
        if not sn:
            dropped.append({"start": int(S0), "title": c.get("title"), "reason": "no_clean_boundary"}); continue
        text = sn["text"]
        ok, why = gate_text(text)
        if not ok and why == "no_faith_words" and (c.get("verse") or JESUS_RE.search(c.get("title", ""))):
            ok, why = (not REJECT_RE.search(text)), "reject_keyword"
        hit = announce_hit(text)
        if ok and hit: ok, why = False, "announcement:" + hit
        if not ok: dropped.append({"start": sn["start"], "title": c.get("title"), "reason": why}); continue
        if parts and sn["start"] < parts[-1]["end"]:
            dropped.append({"start": sn["start"], "title": c.get("title"), "reason": "overlap"}); continue
        c.update(sn); c["aiTarget"] = [round(S0, 1), round(E0, 1)]
        parts.append(c)
    # keep the best 8 at most (quality first), then restore story order
    if len(parts) > min(8, args.max_parts):
        keep = sorted(parts, key=lambda c: -((c.get("hook_score") or 0) + (c.get("impact_score") or 0)))[:min(8, args.max_parts)]
        for c in parts:
            if c not in keep: dropped.append({"start": c["start"], "title": c.get("title"), "reason": "over_cap"})
        parts = sorted(keep, key=lambda c: c["start"])
    # exactly one best_clip: AI's pick if it survived, else the highest combined score
    if parts:
        cand = [c for c in parts if c.get("aiBest")] or parts
        best = max(cand, key=lambda c: ((c.get("hook_score") or 0) + (c.get("impact_score") or 0), c.get("hook_score") or 0))
        for c in parts: c["best_clip"] = c is best
    series_title = clean_video_title(meta["title"])
    out_parts, eps = [], []
    for n, c in enumerate(parts, 1):
        S, E = c["start"], c["end"]
        title = clean_title(c.get("title") or heuristic_title(c["text"]), c["text"])   # v5
        full = "Part %d: %s" % (n, title)
        p = {"n": n, "title": full, "start": S, "end": E, "verse": c.get("verse", ""), "bible_verse": c.get("verse", ""),
             "topic_tags": c.get("topic_tags", []), "hook_score": c.get("hook_score"), "impact_score": c.get("impact_score"),
             "best_clip": bool(c.get("best_clip")), "kind": c.get("kind", ""),
             "startPrecise": c["startF"], "endPrecise": c["endF"], "clipId": "clip:%s:%d-%d" % (vid, S, E),
             "beat": c.get("beat", ""), "coldOpenSkipped": c.get("coldOpenSkipped", "")}
        p["embed"] = "https://www.youtube.com/embed/%s?start=%d&end=%d" % (vid, S, E)
        p["watch"] = "https://www.youtube.com/watch?v=%s&t=%ds" % (vid, S)
        if c.get("why"): p["why"] = c["why"]
        p["openLine"], p["closeLine"] = c["openLine"], c["closeLine"]
        p["cut"] = {"startBleed": c["startBleed"], "endBleed": c["endBleed"], "aiTarget": c.get("aiTarget"), "quoteAlign": c.get("quoteAlign")}
        p["excerpt"] = c["text"][:400]
        out_parts.append(p)
        ep = {"v": vid, "t": full, "d": E - S, "start": S, "end": E, "cid": p["clipId"]}
        if p["verse"]: ep["verse"] = p["verse"]
        if p["topic_tags"]: ep["tags"] = p["topic_tags"]
        if p["hook_score"] is not None: ep["q"] = round((p["hook_score"] + p["impact_score"]) / 2.0, 1)
        if p["best_clip"]: ep["best"] = True
        eps.append(ep)
    sid = "clip-" + vid.lower().replace("_", "-")
    sid = re.sub(r"[^a-z0-9-]", "-", sid)[:48]
    series = {
        "seriesId": sid, "id": sid, "kind": "clip-series",
        "title": series_title, "sourceVideoId": vid, "sourceTitle": meta["title"], "channel": meta["channel"], "channelId": meta["channelId"],
        "sourceDuration": meta["duration"], "sourceUrl": "https://www.youtube.com/watch?v=" + vid,
        "parts": out_parts,
        # Series-screen compatible record (same fields as app/series-seed.json entries)
        "seriesRecord": {
            "id": sid, "list": "", "title": series_title, "channel": meta["channel"], "channelId": meta["channelId"],
            "row": args.row or "teaching", "ages": "13", "audience": "general", "lang": "en", "vertical": False,
            "desc": "Short parts from “%s” by %s, played from the official YouTube video." % (meta["title"], meta["channel"]),
            "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid, "order": "fixed", "orderBy": "clip", "source": "clip-series",
            "clip": {"videoId": vid, "duration": meta["duration"]},
            "episodes": eps,
        },
        "bestClip": next((p["n"] for p in out_parts if p["best_clip"]), None),
        "rhythm": [p["beat"] for p in out_parts],
        "pipeline": {"version": 5, "playback": "plain-embed (start/end only, no overlays/effects)", "beats": BEATS, "method": method, "captions": kind, "scoreMin": SCORE_MIN, "candidates": len(cands), "dropped": dropped, "aiNote": ai_note},
    }
    res["series"] = series
    return res

def a_out_dir(args):
    return getattr(args, "out", None) or os.path.join(ROOT, "out")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+")
    ap.add_argument("--ai", action="store_true", help="one Gemini call per video (needs GEMINI_API_KEY)")
    ap.add_argument("--max-parts", type=int, default=10)
    ap.add_argument("--row", default="")
    ap.add_argument("--out", default=os.path.join(ROOT, "out"))
    ap.add_argument("--reuse-ai", action="store_true", help="reuse cached AI answers in <out>/ai-cache (no new AI calls)")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    allser = []
    for v in a.videos:
        m = re.search(r"(?:v=|youtu\.be/|embed/|shorts/)?([A-Za-z0-9_-]{11})", v)
        vid = m.group(1) if m else v
        r = process(vid, a)
        json.dump(r, open(os.path.join(a.out, "run-%s.json" % vid), "w"), indent=1, ensure_ascii=False)
        if "series" in r:
            s = r["series"]; allser.append(s)
            json.dump(s, open(os.path.join(a.out, s["seriesId"] + ".json"), "w"), indent=1, ensure_ascii=False)
            print("%s | %s | %s | %s | parts=%d | %s" % (vid, s["title"], s["channel"], r["captions"]["kind"], len(s["parts"]), s["pipeline"]["method"]))
            for p in s["parts"]:
                print("   %s%s  %s-%s (%ds)  hook=%s impact=%s  %s %s" % ("★ " if p.get("best_clip") else "", p["title"], fmt_ts(p["start"]), fmt_ts(p["end"]), p["end"] - p["start"], p.get("hook_score"), p.get("impact_score"), p.get("verse", ""), p.get("topic_tags", [])))
        else:
            print("%s | ERROR %s" % (vid, r.get("error")))
    json.dump({"v": 1, "kind": "clip-series-batch", "builtAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "series": allser},
              open(os.path.join(a.out, "clip-series.json"), "w"), indent=1, ensure_ascii=False)

if __name__ == "__main__":
    main()
