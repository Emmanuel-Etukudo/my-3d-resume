#!/usr/bin/env bash
# Render lockscreen.html to public/images/screens/hero.webp (720×1412). Needs Google Chrome and ffmpeg.
# Run from web/:  bash scripts/lockscreen/render.sh
set -euo pipefail
cd "$(dirname "$0")"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=720,1412 \
  --user-data-dir="$tmp/profile" --screenshot="$tmp/lock.png" "file://$PWD/lockscreen.html" >/dev/null 2>&1
ffmpeg -y -loglevel error -i "$tmp/lock.png" -c:v libwebp -quality 85 ../../public/images/screens/hero.webp
echo "wrote public/images/screens/hero.webp"
