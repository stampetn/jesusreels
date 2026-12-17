# JesusReels clip engine (v5)

Copied from the working folder /workspace/jr-clips. v4 adds best-moment scoring (hook/impact >= 7, best_clip, bible_verse, topic_tags), pause/sentence-boundary snapping (35-80 s) and the RSS church watcher pipeline/auto_clip_churches.py + church_channels.json. See AI-HANDOFF.md section Clip-series v4. Needs yt-dlp, and GEMINI_API_KEY in the environment (never commit keys).

# JesusReels clip-series prototype (isolated copy)

Turns ANY long Christian YouTube video (sermon, testimony, Bible movie, talk, homily, Bible study, conference)
into an in-app "Part 1, 2, 3..." series. Playback is the official YouTube embed with start/end:
https://www.youtube.com/embed/<videoId>?start=<S>&end=<E>
Nothing is downloaded or re-uploaded: only metadata (yt-dlp -J) and caption text (yt-dlp --skip-download) are fetched.
The creator keeps the view.

## Run
    python3 pipeline/clip_series.py <videoId|url> [...]            # heuristics only, no AI
    python3 pipeline/clip_series.py --ai <videoId> [...]           # + ONE Gemini call per video (GEMINI_API_KEY env)
    python3 pipeline/clip_series.py --ai --reuse-ai <videoId> ...  # reuse cached AI answers (out/ai-cache), no new calls
Options: --max-parts N (default 10), --row <series row key>, --out <dir>

Outputs (out/):
- clip-<videoid>.json     one clip-series per video
- clip-series.json        batch: {v, kind:"clip-series-batch", series:[...]}
- run-<videoid>.json      full run log (metadata, caption kind, AI status, raw AI answer)
- SPOTCHECK.md            tables of parts with timestamps and embed URLs
- heuristic/              earlier heuristics-only run, for comparison

## Data shape (matches /workspace/jr-series app/series-seed.json)
{
  "seriesId": "clip-zbkxkpilcfk",          // also "id"; fits the worker's /^[a-z0-9-]{2,48}$/
  "kind": "clip-series",
  "title": "The Holy Spirit and You",
  "sourceVideoId": "zbKXkpiLcfk",
  "channel": "Billy Graham Evangelistic Association", "channelId": "UC...",
  "parts": [ { "n": 1, "title": "Part 1: The Promise of the Comforter", "start": 28, "end": 87,
               "verse": "John 14:16", "embed": "https://www.youtube.com/embed/zbKXkpiLcfk?start=28&end=87" } ],
  "seriesRecord": {                         // drop-in Series-screen record
     "id", "list": "", "title", "channel", "channelId", "row", "ages": "13", "audience": "general",
     "lang": "en", "vertical": false, "desc", "poster", "order": "fixed", "orderBy": "clip", "source": "clip-series",
     "clip": { "videoId", "duration" },
     "episodes": [ { "v": "zbKXkpiLcfk", "t": "Part 1: ...", "d": 59, "start": 28, "end": 87, "verse": "John 14:16" } ]
  }
}
episodes[] keeps the existing {v, t, d} fields and adds start/end (seconds). d = end - start (clip length).

## Pipeline
1. Verify: exists, embeddable (playable_in_embed + oEmbed 200), longer than 4 min, English captions exist.
2. Captions: manual English if available, else auto (en-orig/en). Parsed from json3 with word timings when present.
3. Segment: caption lines -> units (sentence punctuation or pauses); candidate 30-90 s windows scored by local
   heuristics (faith/Jesus words, clean start, finished ending, promo/intro/music penalties, keyword reject list).
4. AI (optional): one Gemini call (gemini-flash-latest) gets a timestamped outline (~1 line / 12 s) and returns parts
   with startQuote/endQuote; quotes are aligned to exact caption words; length forced into 30-90 s; story order.
5. Gate: keyword reject list (politics, occult, nephilim, fear-bait, promos), non-Bible Enoch rule, faith-word check.
6. Write JSON.

## Files
- pipeline/clip_series.py        the pipeline
- tools_channel_shorts.sh        counts Shorts on a channel's Shorts tab (used for the untapped-sources list)
- shorts-scan.txt                raw scan results
- REPORT.md                      quality note, clipper promo plan, untapped sources, merge note

## Clip Engine v5 (TA-15, 2026-12-17)
pipeline/clip_series.py is now v5 (v4 kept as pipeline/clip_series.v4.py). Same CLI, same output schema; AI cache files are <out>/ai-cache/<id>.v5.json.
- Cold-open hooks: start penalty for throat-clearing openers (so / anyway / like I was saying / okay / check this out...), bonus for
  gripping openers (questions, "I was...", "When I...", "What if...", testimony lines); cold_open() skips up to two leading
  throat-clearing or 1-3 word stub sentences at word level.
- Varied beats: each part is a "hook" (35-55 s) or an "arc" (60-90 s). The AI prompt asks for a mix; an explicit AI beat sets the
  snap range, but a cleaner cold open / landing in the full 35-90 s window wins (pacing never beats a clean cut). series.rhythm lists the beats.
- Open-loop endings: end penalty for weak tails (amen, let's pray, next week, we'll talk more, what do you think) and dangling set-ups
  ("notice... in verse 11", "let me show you"); bonus for strong spiritual landings. landing_trim() drops weak trailing sentences.
- Clean titles: clean_title() forces 4-7 words, removes emoji, hashtags, ALL-CAPS shouting (keeps LORD), clickbait words, "Part N".
- Plain playback: output is only sentence-aligned start/end on the official embed; no overlay/effect fields (pipeline.playback says so).
Offline re-run from cached metadata + local captions (no yt-dlp): python3 /workspace/jr-clips/ta15/run_v5_offline.py --ai --reuse-ai --out DIR <ids>
Theme Series (cross-creator playlists): python3 /workspace/jr-clips/ta15/build_theme_series.py -> /workspace/jr-clips/ta15/theme-series-records.json
