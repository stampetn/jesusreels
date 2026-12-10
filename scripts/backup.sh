#!/usr/bin/env bash
# JesusReels DATA backup (not code).
# Exports, through the existing read-only admin ops of the tampo-live Worker:
#   - watch videos: approved (GET admin/feed) + pending/reported (GET admin/queue)
#   - stats (GET admin/stats)
#   - 30-day anonymous search-term summary (POST admin/searches {"days":30})
# plus the internal trusted-channel list (/workspace/tampo/curation/trusted-channels.md).
# Writes dated snapshots (snapshots/YYYY-MM-DD/) and latest/ in the private repo clone
# /workspace/jesusreels-backup, commits, pushes, and keeps 90 days of dated snapshots.
# The admin token is read from a file and given to curl as a header on stdin; it is never echoed.
# Idempotent: re-running on the same day replaces that day's snapshot; no commit if nothing changed.
# Exit codes: 0 = all exports ok and pushed; 1 = one or more exports failed (what was exported is still
# committed and pushed, failures are listed in the log and in manifest.json); 2 = setup/git/push error.
set -uo pipefail
umask 077

BASE_URL="${JR_BASE_URL:-https://tampo-live.vumda.workers.dev}"
TOKEN_FILE="${JR_TOKEN_FILE:-/workspace/tampo/keys/ADMIN-TOKEN.txt}"
TRUSTED="${JR_TRUSTED_FILE:-/workspace/tampo/curation/trusted-channels.md}"
REPO_DIR="${JR_BACKUP_DIR:-/workspace/jesusreels-backup}"
REPO_SLUG="${JR_BACKUP_REPO:-stampetn/jesusreels-backup}"
KEEP_DAYS="${JR_KEEP_DAYS:-90}"
DAY="$(TZ=Asia/Manila date +%F)"
STAMP="$(TZ=Asia/Manila date '+%F %H:%M:%S %Z')"

log()  { printf '[backup] %s\n' "$*"; }
warn() { printf '[backup] WARNING: %s\n' "$*" >&2; }
die()  { printf '[backup] ERROR: %s\n' "$*" >&2; exit 2; }

[ -r "$TOKEN_FILE" ] || die "admin token file not readable: $TOKEN_FILE"
command -v jq >/dev/null || die "jq is required"
command -v python3 >/dev/null || die "python3 is required"

if [ ! -d "$REPO_DIR/.git" ]; then
  log "cloning $REPO_SLUG into $REPO_DIR"
  gh repo clone "$REPO_SLUG" "$REPO_DIR" >/dev/null 2>&1 || die "could not clone $REPO_SLUG"
fi
cd "$REPO_DIR" || die "cannot cd $REPO_DIR"

# Safety: never push the trusted list to a repo that is not private.
VIS="$(gh repo view "$REPO_SLUG" --json visibility -q .visibility 2>/dev/null || echo UNKNOWN)"
[ "$VIS" = "PRIVATE" ] || die "$REPO_SLUG visibility is '$VIS' (must be PRIVATE); refusing to back up"

git pull --rebase --quiet origin main 2>/dev/null || true
git config user.name >/dev/null 2>&1 || git config user.name stampetn
git config user.email >/dev/null 2>&1 || git config user.email stampetn@users.noreply.github.com

WORK="$(mktemp -d)"; HDR="$WORK/hdr"
trap 'rm -rf "$WORK"' EXIT
{ printf 'Authorization: Bearer '; tr -d '\r\n' < "$TOKEN_FILE"; printf '\n'; } > "$HDR"

OK=(); FAILED=()

# fetch_op <name> <method> <path> <outfile> [json-body]
fetch_op() {
  local name="$1" method="$2" path="$3" out="$4" body="${5:-}" code
  if [ "$method" = "POST" ]; then
    code="$(curl -sS -m 60 -o "$out" -w '%{http_code}' -X POST -H @"$HDR" -H 'content-type: application/json' --data "$body" "$BASE_URL$path" 2>"$WORK/curl.err")" || code="000"
  else
    code="$(curl -sS -m 60 -o "$out" -w '%{http_code}' -H @"$HDR" "$BASE_URL$path" 2>"$WORK/curl.err")" || code="000"
  fi
  if [ "$code" != "200" ]; then
    warn "op '$name' ($method $path) failed: HTTP $code $(tr '\n' ' ' < "$WORK/curl.err" | cut -c1-200)"
    FAILED+=("$name (HTTP $code)"); rm -f "$out"; return 1
  fi
  if ! jq -e 'type == "object" and (has("error") | not)' "$out" >/dev/null 2>&1; then
    warn "op '$name' ($method $path) returned an unexpected or error body"
    FAILED+=("$name (bad body)"); rm -f "$out"; return 1
  fi
  OK+=("$name"); return 0
}

fetch_op feed     GET  /admin/api/watch/feed     "$WORK/watch-feed.json"  || true
fetch_op queue    GET  /admin/api/watch/queue    "$WORK/watch-queue.json" || true
fetch_op stats    GET  /admin/api/watch/stats    "$WORK/watch-stats.json" || true
fetch_op searches POST /admin/api/watch/searches "$WORK/watch-searches-30d.json" '{"days":30}' || true

SNAP="$REPO_DIR/snapshots/$DAY"; LATEST="$REPO_DIR/latest"
mkdir -p "$SNAP" "$LATEST"

# Fresh copy -> snapshot + latest. Failed op -> keep previous latest copy (manifest marks it stale).
for f in watch-feed.json watch-queue.json watch-stats.json watch-searches-30d.json; do
  if [ -f "$WORK/$f" ]; then
    cp "$WORK/$f" "$SNAP/$f"; cp "$WORK/$f" "$LATEST/$f"
  elif [ -f "$LATEST/$f" ]; then
    cp "$LATEST/$f" "$SNAP/$f"; warn "$f: export failed; snapshot carries the previous latest copy (stale)"
  fi
done

if [ -r "$TRUSTED" ]; then
  cp "$TRUSTED" "$SNAP/trusted-channels.md"; cp "$TRUSTED" "$LATEST/trusted-channels.md"; OK+=("trusted-channels")
else
  warn "trusted-channels file not readable: $TRUSTED"; FAILED+=("trusted-channels (missing)")
  [ -f "$LATEST/trusted-channels.md" ] && cp "$LATEST/trusted-channels.md" "$SNAP/trusted-channels.md"
fi

# Merged video list + manifest (counts, failed ops, coverage gaps)
OKJ="$(printf '%s\n' "${OK[@]:-}" | jq -R . | jq -sc 'map(select(length>0))')"
FAILJ="$(printf '%s\n' "${FAILED[@]:-}" | jq -R . | jq -sc 'map(select(length>0))')"
python3 - "$SNAP" "$LATEST" "$DAY" "$STAMP" "$OKJ" "$FAILJ" <<'PY'
import json, os, sys, shutil
snap, latest, day, stamp, okj, failj = sys.argv[1:7]
ok, failed = json.loads(okj), json.loads(failj)
def load(name):
    try:
        with open(os.path.join(snap, name)) as fh: return json.load(fh)
    except Exception: return None
feed, queue, stats, searches = (load(n) for n in ("watch-feed.json", "watch-queue.json", "watch-stats.json", "watch-searches-30d.json"))
stale = [n for n, op in (("watch-feed.json", "feed"), ("watch-queue.json", "queue"), ("watch-stats.json", "stats"), ("watch-searches-30d.json", "searches"))
         if any(f.startswith(op + " ") for f in failed)]
vids = {}
for v in (feed or {}).get("videos", []): vids[v.get("id")] = v
for k in ("pending", "reported"):
    for v in (queue or {}).get(k, []): vids.setdefault(v.get("id"), v)
by_status = {}
for v in vids.values():
    s = v.get("status", "unknown"); by_status[s] = by_status.get(s, 0) + 1
def dump(name, obj, dirs=(snap, latest)):
    # Write compact JSON, reusing the previous formatting (indent) so re-runs with unchanged data are byte-identical.
    text = json.dumps(obj, separators=(",", ":"), ensure_ascii=False)
    for d in dirs:
        p = os.path.join(d, name)
        try:
            with open(p) as fh: prev = fh.read()
            pj = json.loads(prev)
            if "\n" in prev.strip():
                text_d = json.dumps(obj, indent=2, ensure_ascii=False) + "\n"
            else:
                text_d = text + ("\n" if prev.endswith("\n") else "")
            if pj == obj: text_d = prev
        except Exception:
            text_d = text + "\n"
        with open(p, "w") as fh: fh.write(text_d)
if feed is not None or queue is not None:
    dump("watch-videos-all.json", {
        "snapshotDay": day,
        "sources": ["admin/feed (approved)", "admin/queue (pending, reported)"],
        "counts": by_status, "total": len(vids),
        "videos": sorted(vids.values(), key=lambda v: (v.get("status", ""), -(v.get("approvedAt") or v.get("ts") or 0)))})
elif os.path.exists(os.path.join(latest, "watch-videos-all.json")):
    shutil.copy(os.path.join(latest, "watch-videos-all.json"), os.path.join(snap, "watch-videos-all.json"))
stat_counts = (stats or {}).get("counts", {})
missing = {s: n - by_status.get(s, 0) for s, n in stat_counts.items() if n > by_status.get(s, 0)}
manifest = {
  "snapshotDay": day,
  "opsOk": ok, "opsFailed": failed, "staleFiles": stale,
  "exported": {
    "videosExported": len(vids), "videosByStatus": by_status,
    "statsCountsByStatus": stat_counts,
    "searchTerms30d": len((searches or {}).get("terms", [])),
    "searchDays": (searches or {}).get("days"),
    "trustedChannelsFile": os.path.exists(os.path.join(snap, "trusted-channels.md")),
  },
  "notCovered": {
    "videosNotReachableByStatus": missing,
    "note": "The Worker has no export op. admin/feed returns approved videos; admin/queue returns pending + reported. Rejected and removed videos cannot be listed through the existing read ops. statsCountsByStatus (from admin/stats) shows how many exist per status.",
    "otherData": "Not readable through existing read ops: popularity counters (pop:), reaction counts (rx:), Buddy takeaways (only hidden/reported via admin/takeaways), Healing Room and Family Circle data. Moderators are readable (admin/moderators) but not included."
  }
}
if failed:
    dump("manifest.json", manifest, dirs=(snap,))   # failed run: record it in today's snapshot, keep latest/manifest.json from the last good state
else:
    dump("manifest.json", manifest)
print("[backup] exported: " + json.dumps(manifest["exported"]))
PY
[ $? -eq 0 ] || { warn "merge/manifest step failed"; FAILED+=("manifest"); }

if [ ! -f "$REPO_DIR/README.md" ]; then
cat > "$REPO_DIR/README.md" <<'EOF'
# JesusReels data backup (PRIVATE)

Daily snapshots of the JesusReels app **data** (the code is in the public repo stampetn/jesusreels).

- `snapshots/YYYY-MM-DD/` dated snapshots, 90 days kept (Manila date)
- `latest/` the most recent copy of each file

| File | Source |
|---|---|
| `watch-feed.json` | `GET /admin/api/watch/feed` (approved videos) |
| `watch-queue.json` | `GET /admin/api/watch/queue` (pending + reported) |
| `watch-videos-all.json` | merged, de-duplicated list of the videos above |
| `watch-stats.json` | `GET /admin/api/watch/stats` |
| `watch-searches-30d.json` | `POST /admin/api/watch/searches` with body `{"days":30}` |
| `trusted-channels.md` | internal trusted-channel list (keep this repo private) |
| `manifest.json` | counts, which ops succeeded or failed, what is not covered |

Not covered: rejected and removed videos (no read op lists them), popularity and reaction counters, takeaways, Healing Room and Family Circle data.
Never stored here: admin token, keystore, any keys.

Run: `bash /workspace/tampo/scripts/backup.sh`
EOF
fi

# retention: keep KEEP_DAYS dated snapshots
cutoff="$(TZ=Asia/Manila date -d "$DAY -$KEEP_DAYS days" +%F)"
for d in snapshots/*/; do
  [ -d "$d" ] || continue
  n="$(basename "$d")"
  if [[ "$n" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] && [[ "$n" < "$cutoff" ]]; then
    log "pruning old snapshot $n (older than $cutoff)"; rm -rf -- "$d"
  fi
done

# secret scan before commit
TOK="$(tr -d '\r\n' < "$TOKEN_FILE")"
if [ -n "$TOK" ] && grep -rqF --exclude-dir=.git -- "$TOK" "$REPO_DIR"; then
  die "the admin token was found inside $REPO_DIR; aborting before commit"
fi
if find "$REPO_DIR" -path "$REPO_DIR/.git" -prune -o \( -iname '*.jks' -o -iname '*.keystore' -o -iname 'ADMIN-TOKEN*' -o -iname 'KEYSTORE-INFO*' -o -iname '.dev.vars' -o -iname '.env*' \) -print | grep -q .; then
  die "a key/keystore-like file is inside the backup repo; aborting before commit"
fi

git add -A
if git diff --cached --quiet; then
  log "no changes since last backup; nothing to commit"
else
  git commit --quiet -m "Data backup $DAY ($STAMP)" || die "git commit failed"
fi
BRANCH="$(git symbolic-ref --short HEAD 2>/dev/null || echo main)"
if ! git push --quiet -u origin "$BRANCH" 2>"$WORK/push.err"; then
  warn "git push failed: $(tr '\n' ' ' < "$WORK/push.err" | sed 's#//[^@]*@#//***@#g' | cut -c1-300)"; exit 2
fi
LOCAL="$(git rev-parse HEAD)"; REMOTE="$(git ls-remote origin "refs/heads/$BRANCH" | cut -f1)"
if [ "$LOCAL" = "$REMOTE" ]; then log "pushed: $BRANCH ${LOCAL:0:10} matches remote"; else warn "remote $BRANCH (${REMOTE:0:10}) differs from local (${LOCAL:0:10})"; exit 2; fi

if [ ${#FAILED[@]} -gt 0 ]; then
  warn "backup finished, but these exports failed: ${FAILED[*]}"
  exit 1
fi
log "backup complete: all exports ok (${OK[*]})"
exit 0
