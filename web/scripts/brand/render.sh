#!/usr/bin/env bash
# Render brand.html into the social card and favicons. Needs Google Chrome and ffmpeg.
# Run from web/:  bash scripts/brand/render.sh
#   public/og.png             1200×630 Open Graph / Twitter card
#   public/favicon.ico        16 + 32 px (legacy /favicon.ico requests)
#   public/favicon-32.png     tab icon
#   public/apple-touch-icon.png  180×180 (iOS home screen; opaque background)
set -euo pipefail
cd "$(dirname "$0")"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT=../../public
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
shot() { # $1 = view, $2 = WxH, $3 = output png
  "$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size="$2" \
    --default-background-color=00000000 --allow-file-access-from-files --user-data-dir="$tmp/profile" \
    --screenshot="$3" "file://$PWD/brand.html?v=$1" >/dev/null 2>&1
}
shot og 1200,630 "$tmp/og.png"
shot icon 512,512 "$tmp/icon.png"
ffmpeg -y -loglevel error -i "$tmp/og.png" -pred mixed "$OUT/og.png"
ffmpeg -y -loglevel error -i "$tmp/icon.png" -vf scale=32:32:flags=lanczos "$OUT/favicon-32.png"
ffmpeg -y -loglevel error -i "$tmp/icon.png" -vf scale=16:16:flags=lanczos "$tmp/icon-16.png"
ffmpeg -y -loglevel error -i "$tmp/icon-16.png" -i "$OUT/favicon-32.png" -map 0 -map 1 "$OUT/favicon.ico"
# iOS fills transparency with black: put the disc on the navy background
ffmpeg -y -loglevel error -f lavfi -i color=c=0x0d1321:s=180x180 -i "$tmp/icon.png" \
  -filter_complex "[1]scale=152:152:flags=lanczos[d];[0][d]overlay=14:14" -frames:v 1 "$OUT/apple-touch-icon.png"
ls -l "$OUT/og.png" "$OUT/favicon.ico" "$OUT/favicon-32.png" "$OUT/apple-touch-icon.png" | awk '{print $5, $9}'
