#!/usr/bin/env bash
# Render covers.html to public/works/covers/<id>.webp (720×480, transparent). Needs Google Chrome and ffmpeg.
# Run from web/:  bash scripts/covers/render.sh
set -euo pipefail
cd "$(dirname "$0")"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p ../../public/works/covers
for id in case-studies shipped-apps toolbox; do
  "$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=720,480 \
    --default-background-color=00000000 --allow-file-access-from-files \
    --user-data-dir="$tmp/profile" --screenshot="$tmp/$id.png" "file://$PWD/covers.html?c=$id" >/dev/null 2>&1
  ffmpeg -y -loglevel error -i "$tmp/$id.png" -c:v libwebp -quality 85 "../../public/works/covers/$id.webp"
  echo "wrote public/works/covers/$id.webp"
done
