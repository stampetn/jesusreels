#!/usr/bin/env bash
# Stages live-worker/assets-dist from the built APK + the app bundle.   scripts/stage-assets.sh <apk> <versionName> <versionCode> "<notes>"
# The APK is stored as ~1.5 MB parts (/_dl/apk.partN.bin) because the Cloudflare connector can only push small uploads; the Worker
# streams the parts back as ONE file at /get/jesusreels.apk (Content-Length = apkSize in version.json).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APK="$1"; VNAME="$2"; VCODE="$3"; NOTES="${4:-test build}"
D="$ROOT/live-worker/assets-dist"; rm -rf "$D"; mkdir -p "$D/_dl" "$D/app"
split -b 1500000 -d -a 2 "$APK" "$D/_dl/apk.part"
for f in "$D"/_dl/apk.part[0-9][0-9]; do mv "$f" "$f.bin"; done
PARTS=$(ls "$D"/_dl/apk.part*.bin | wc -l); SIZE=$(stat -c %s "$APK")
node -e 'const [vn,vc,notes,dir,parts,size]=process.argv.slice(1);require("fs").writeFileSync(dir+"/_dl/version.json",JSON.stringify({versionName:vn,versionCode:+vc,date:new Date().toISOString(),notes,apkParts:+parts,apkSize:+size},null,1))' "$VNAME" "$VCODE" "$NOTES" "$D" "$PARTS" "$SIZE"
cp -r "$ROOT/app/." "$D/app/"; rm -rf "$D/app/test"
echo "staged assets-dist: apk $SIZE bytes in $PARTS parts, app bundle $(find "$D/app" -type f | wc -l) files"
