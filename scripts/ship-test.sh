#!/usr/bin/env bash
# One command to ship a test build:  scripts/ship-test.sh "what changed"
#  1. bumps versionCode (android build.gradle + app/config.js VERSION_CODE)
#  2. syncs the app into the Android project, builds + signs the release APK with the SAME upload keystore, verifies it
#  3. writes assets-dist/_dl/jesusreels.apk + version.json and refreshes the web preview (assets-dist/app = same bundle)
#  4. redeploys the Worker (tampo-live) with the new static assets:
#       - if CLOUDFLARE_API_TOKEN (+ CLOUDFLARE_ACCOUNT_ID) is set, runs "wrangler deploy" itself;
#       - otherwise it stops after staging and says so (this box has no Cloudflare login; the agent deploys the staged folder through the Cloudflare connector).
# Live URLs after deploy:  /get (page)  /get/jesusreels.apk  /get/version.json  /app/ (web preview)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NOTES="${1:-test build}"
export ANDROID_HOME="${ANDROID_HOME:-/workspace/android-sdk}" ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-/workspace/android-sdk}"
export PATH="$ANDROID_HOME/jdk/bin:$PATH"
GRADLE="$ROOT/android-app/android/app/build.gradle"
CUR=$(grep -E '^\s*versionCode' "$GRADLE" | grep -Eo '[0-9]+' | head -1)
NEW=$((CUR+1))
VNAME="1.0.$NEW"   # versionName follows the build number so Android app info shows a new version each build
sed -i -E "s/versionName \"[^\"]+\"/versionName \"$VNAME\"/" "$GRADLE"
sed -i -E "s/VERSION: \"[^\"]+\"/VERSION: \"$VNAME\"/" "$ROOT/app/config.js"
echo "== versionCode $CUR -> $NEW (versionName $VNAME)"
sed -i -E "s/versionCode [0-9]+/versionCode $NEW/" "$GRADLE"
sed -i -E "s/VERSION_CODE: [0-9]+/VERSION_CODE: $NEW/" "$ROOT/app/config.js"
echo "== syntax check"; for f in "$ROOT"/app/*.js "$ROOT"/live-worker/src/*.js; do node --check "$f"; done
echo "== worker core"; (cd "$ROOT/live-worker" && node scripts/gen-core.mjs >/dev/null)
echo "== sync app -> android"; rm -rf "$ROOT/android-app/www"; mkdir -p "$ROOT/android-app/www"; cp -r "$ROOT/app/." "$ROOT/android-app/www/"; rm -rf "$ROOT/android-app/www/test"
(cd "$ROOT/android-app" && npx cap sync android >/tmp/ship-capsync.log 2>&1)
echo "== gradle assembleRelease"; (cd "$ROOT/android-app/android" && ./gradlew assembleRelease --no-daemon -q >/tmp/ship-gradle.log 2>&1) || { tail -30 /tmp/ship-gradle.log; exit 1; }
APK="$ROOT/android-app/android/app/build/outputs/apk/release/app-release.apk"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* | tail -1)"
echo "== verify"; "$BT/apksigner" verify "$APK"
"$BT/aapt2" dump badging "$APK" | grep -E "^package: " | grep -q "versionCode='$NEW'" || { echo "versionCode mismatch"; exit 1; }
FP=$("$BT/apksigner" verify --print-certs "$APK" | grep 'SHA-256' | head -1 | awk '{print $NF}')
OLD=$("$BT/apksigner" verify --print-certs "$ROOT/release/tampo-1.0.0.apk" | grep 'SHA-256' | head -1 | awk '{print $NF}')
[ "$FP" = "$OLD" ] || { echo "SIGNING CERT DIFFERS from tampo-1.0.0.apk: installs over old versions would fail"; exit 1; }
OUT="$ROOT/release/jesusreels-$VNAME-test$NEW.apk"; cp "$APK" "$OUT"; cp "$APK" "$ROOT/release/jesusreels-$VNAME-test.apk"
echo "== stage assets-dist"
"$ROOT/scripts/stage-assets.sh" "$APK" "$VNAME" "$NEW" "$NOTES"
echo "staged: $OUT ($(du -h "$OUT" | cut -f1))"
if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then
  echo "== wrangler deploy"; (cd "$ROOT/live-worker" && npx wrangler deploy)
else
  echo "!! CLOUDFLARE_API_TOKEN not set: staged only. Ask the agent to deploy live-worker/assets-dist, or export CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID and run: (cd live-worker && npx wrangler deploy)"
fi
echo "== done: https://tampo-live.vumda.workers.dev/get  (version.json now says versionCode $NEW)"
